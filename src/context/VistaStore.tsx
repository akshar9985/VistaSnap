import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AgentBranding,
  AIDisclosureEntry,
  CloudAIConfig,
  CREDIT_COSTS,
  CreditPack,
  DEFAULT_PHOTO_EDITS,
  ListingPhoto,
  PhotoEditState,
  PropertyListing,
  RoomTag,
  VistaAppState,
} from '../types/models';
import { slugifyAddress } from '../services/websiteGenerator';

const STORAGE_KEY = '@vistasnap_app_state_v1';

const INITIAL_STATE: VistaAppState = {
  creditsBalance: 3,
  isProSubscriber: false,
  listings: [],
  activeListingId: null,
  activePhotoId: null,
  agentBranding: { agentName: '', brokerageName: '', phone: '', email: '', website: '', tagline: 'Brighter Photos. Faster Sales.' },
  transactions: [{ id: 'tx_welcome', delta: 3, reason: 'Welcome Trial Credits', timestamp: new Date().toISOString() }],
  cloudAI: { consentGranted: false, backendBaseUrl: '', apiToken: '', optOutTraining: true },
  autoLevelGuide: true,
  captureGridEnabled: true,
  hapticsEnabled: true,
  defaultLens: '0.5x',
};

interface VistaContextValue {
  state: VistaAppState;
  isHydrated: boolean;
  activeListing: PropertyListing | null;
  activePhoto: ListingPhoto | null;
  createListing: (input: { address: string; cityProvince: string; price: string; bedrooms: string; bathrooms: string; squareFeet: string; mlsNumber: string; description: string }) => PropertyListing;
  selectListing: (listingId: string) => void;
  selectPhoto: (photoId: string | null) => void;
  addPhotoToListing: (listingId: string, photo: Omit<ListingPhoto, 'id' | 'listingId' | 'capturedAt' | 'isUnlocked' | 'edits' | 'disclosures'>) => ListingPhoto;
  updatePhotoEdits: (listingId: string, photoId: string, patch: Partial<PhotoEditState>) => void;
  updatePhotoRoomTag: (listingId: string, photoId: string, roomTag: RoomTag) => void;
  setHeroPhoto: (listingId: string, photoId: string) => void;
  deletePhoto: (listingId: string, photoId: string) => void;
  unlockPhotoWithCredit: (listingId: string, photoId: string) => { ok: boolean; error?: string };
  applyDisclosureAndUri: (listingId: string, photoId: string, newUri: string, disclosure: Omit<AIDisclosureEntry, 'id' | 'appliedAt'>, creditCost: number) => { ok: boolean; error?: string };
  spendCredits: (amount: number, reason: string) => { ok: boolean; error?: string };
  purchaseCreditPack: (pack: CreditPack) => void;
  toggleProSubscription: () => void;
  updateListingWebsiteMeta: (listingId: string, theme: PropertyListing['websiteTheme'], htmlPath: string) => void;
  updateAgentBranding: (patch: Partial<AgentBranding>) => void;
  updateCloudAI: (patch: Partial<CloudAIConfig>) => void;
  updatePreferences: (patch: Partial<Pick<VistaAppState, 'autoLevelGuide' | 'captureGridEnabled' | 'hapticsEnabled' | 'defaultLens'>>) => void;
}

const VistaContext = createContext<VistaContextValue | null>(null);

export const VistaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<VistaAppState>(INITIAL_STATE);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) setState((prev) => ({ ...prev, ...(JSON.parse(raw) as Partial<VistaAppState>) }));
      })
      .catch(() => {})
      .finally(() => setIsHydrated(true));
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  }, [state, isHydrated]);

  const activeListing = state.listings.find((l) => l.id === state.activeListingId) ?? state.listings[0] ?? null;
  const activePhoto = activeListing?.photos.find((p) => p.id === state.activePhotoId) ?? activeListing?.photos[0] ?? null;

  const createListing = useCallback<VistaContextValue['createListing']>((input) => {
    const now = new Date().toISOString();
    const created: PropertyListing = {
      id: `prop_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      address: input.address.trim(),
      cityProvince: input.cityProvince.trim(),
      price: input.price.trim(),
      bedrooms: input.bedrooms.trim(),
      bathrooms: input.bathrooms.trim(),
      squareFeet: input.squareFeet.trim(),
      mlsNumber: input.mlsNumber.trim(),
      description: input.description.trim(),
      createdAt: now,
      updatedAt: now,
      photos: [],
      websiteSlug: slugifyAddress(input.address),
      websiteTheme: 'modernLight',
    };
    setState((prev) => ({ ...prev, listings: [created, ...prev.listings], activeListingId: created.id, activePhotoId: null }));
    return created;
  }, []);

  const selectListing = useCallback((listingId: string) => setState((prev) => ({ ...prev, activeListingId: listingId })), []);
  const selectPhoto = useCallback((photoId: string | null) => setState((prev) => ({ ...prev, activePhotoId: photoId })), []);

  const addPhotoToListing = useCallback<VistaContextValue['addPhotoToListing']>((listingId, photo) => {
    const created: ListingPhoto = {
      ...photo,
      id: `photo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      listingId,
      isUnlocked: false,
      capturedAt: new Date().toISOString(),
      edits: { ...DEFAULT_PHOTO_EDITS },
      disclosures: [],
    };
    setState((prev) => ({
      ...prev,
      activeListingId: listingId,
      activePhotoId: created.id,
      listings: prev.listings.map((l) =>
        l.id === listingId ? { ...l, updatedAt: new Date().toISOString(), photos: [...l.photos, { ...created, isHero: l.photos.length === 0 }] } : l
      ),
    }));
    return created;
  }, []);

  const updatePhotoEdits = useCallback<VistaContextValue['updatePhotoEdits']>((listingId, photoId, patch) => {
    setState((prev) => ({
      ...prev,
      listings: prev.listings.map((l) =>
        l.id === listingId ? { ...l, updatedAt: new Date().toISOString(), photos: l.photos.map((p) => (p.id === photoId ? { ...p, edits: { ...p.edits, ...patch } } : p)) } : l
      ),
    }));
  }, []);

  const updatePhotoRoomTag = useCallback<VistaContextValue['updatePhotoRoomTag']>((listingId, photoId, roomTag) => {
    setState((prev) => ({
      ...prev,
      listings: prev.listings.map((l) => (l.id === listingId ? { ...l, photos: l.photos.map((p) => (p.id === photoId ? { ...p, roomTag } : p)) } : l)),
    }));
  }, []);

  const setHeroPhoto = useCallback((listingId: string, photoId: string) => {
    setState((prev) => ({
      ...prev,
      listings: prev.listings.map((l) => (l.id === listingId ? { ...l, photos: l.photos.map((p) => ({ ...p, isHero: p.id === photoId })) } : l)),
    }));
  }, []);

  const deletePhoto = useCallback((listingId: string, photoId: string) => {
    setState((prev) => ({
      ...prev,
      activePhotoId: prev.activePhotoId === photoId ? null : prev.activePhotoId,
      listings: prev.listings.map((l) => (l.id === listingId ? { ...l, photos: l.photos.filter((p) => p.id !== photoId) } : l)),
    }));
  }, []);

  const unlockPhotoWithCredit = useCallback<VistaContextValue['unlockPhotoWithCredit']>(
    (listingId, photoId) => {
      const targetPhoto = state.listings.find((l) => l.id === listingId)?.photos.find((p) => p.id === photoId);
      if (!targetPhoto) return { ok: false, error: 'Photo not found.' };
      if (targetPhoto.isUnlocked) return { ok: true };
      if (state.creditsBalance < CREDIT_COSTS.unlockPhotoHD) return { ok: false, error: 'Insufficient credits.' };
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        creditsBalance: prev.creditsBalance - CREDIT_COSTS.unlockPhotoHD,
        transactions: [{ id: `tx_${Date.now()}`, delta: -CREDIT_COSTS.unlockPhotoHD, reason: `Unlocked HD Photo (${targetPhoto.roomTag})`, timestamp: now }, ...prev.transactions],
        listings: prev.listings.map((l) =>
          l.id === listingId ? { ...l, photos: l.photos.map((p) => (p.id === photoId ? { ...p, isUnlocked: true, unlockedAt: now } : p)) } : l
        ),
      }));
      return { ok: true };
    },
    [state.creditsBalance, state.listings]
  );

  const applyDisclosureAndUri = useCallback<VistaContextValue['applyDisclosureAndUri']>(
    (listingId, photoId, newUri, disclosure, creditCost) => {
      if (creditCost > 0 && state.creditsBalance < creditCost) return { ok: false, error: `Requires ${creditCost} credits.` };
      const now = new Date().toISOString();
      const record: AIDisclosureEntry = { ...disclosure, id: `disc_${Date.now()}`, appliedAt: now };
      setState((prev) => ({
        ...prev,
        creditsBalance: prev.creditsBalance - creditCost,
        transactions: creditCost > 0 ? [{ id: `tx_${Date.now()}`, delta: -creditCost, reason: `AI Studio: ${disclosure.label}`, timestamp: now }, ...prev.transactions] : prev.transactions,
        listings: prev.listings.map((l) =>
          l.id === listingId ? { ...l, photos: l.photos.map((p) => (p.id === photoId ? { ...p, uri: newUri, disclosures: [...p.disclosures, record] } : p)) } : l
        ),
      }));
      return { ok: true };
    },
    [state.creditsBalance]
  );

  const spendCredits = useCallback<VistaContextValue['spendCredits']>(
    (amount, reason) => {
      if (amount > 0 && state.creditsBalance < amount) return { ok: false, error: `Need ${amount} credits.` };
      setState((prev) => ({
        ...prev,
        creditsBalance: prev.creditsBalance - amount,
        transactions: [{ id: `tx_${Date.now()}`, delta: -amount, reason, timestamp: new Date().toISOString() }, ...prev.transactions],
      }));
      return { ok: true };
    },
    [state.creditsBalance]
  );

  const purchaseCreditPack = useCallback((pack: CreditPack) => {
    setState((prev) => ({
      ...prev,
      creditsBalance: prev.creditsBalance + pack.credits,
      transactions: [{ id: `tx_${Date.now()}`, delta: pack.credits, reason: `Purchased ${pack.name} ($${pack.priceUSD.toFixed(2)})`, timestamp: new Date().toISOString() }, ...prev.transactions],
    }));
  }, []);

  const toggleProSubscription = useCallback(() => {
    setState((prev) => {
      const activating = !prev.isProSubscriber;
      return {
        ...prev,
        isProSubscriber: activating,
        proRenewalDate: activating ? new Date(Date.now() + 30 * 86400 * 1000).toISOString() : undefined,
        creditsBalance: activating ? prev.creditsBalance + 25 : prev.creditsBalance,
        transactions: activating
          ? [{ id: `tx_${Date.now()}`, delta: 25, reason: 'VistaSnap Pro Monthly (+25 Rollover Credits)', timestamp: new Date().toISOString() }, ...prev.transactions]
          : prev.transactions,
      };
    });
  }, []);

  const updateListingWebsiteMeta = useCallback<VistaContextValue['updateListingWebsiteMeta']>((listingId, theme, htmlPath) => {
    setState((prev) => ({
      ...prev,
      listings: prev.listings.map((l) => (l.id === listingId ? { ...l, websiteTheme: theme, websiteHtmlPath: htmlPath, websitePublishedAt: new Date().toISOString() } : l)),
    }));
  }, []);

  const updateAgentBranding = useCallback((patch: Partial<AgentBranding>) => setState((prev) => ({ ...prev, agentBranding: { ...prev.agentBranding, ...patch } })), []);
  const updateCloudAI = useCallback((patch: Partial<CloudAIConfig>) => setState((prev) => ({ ...prev, cloudAI: { ...prev.cloudAI, ...patch } })), []);
  const updatePreferences = useCallback<VistaContextValue['updatePreferences']>((patch) => setState((prev) => ({ ...prev, ...patch })), []);

  return (
    <VistaContext.Provider
      value={{
        state, isHydrated, activeListing, activePhoto, createListing, selectListing, selectPhoto, addPhotoToListing,
        updatePhotoEdits, updatePhotoRoomTag, setHeroPhoto, deletePhoto, unlockPhotoWithCredit, applyDisclosureAndUri,
        spendCredits, purchaseCreditPack, toggleProSubscription, updateListingWebsiteMeta, updateAgentBranding, updateCloudAI, updatePreferences,
      }}
    >
      {children}
    </VistaContext.Provider>
  );
};

export function useVistaStore(): VistaContextValue {
  const ctx = useContext(VistaContext);
  if (!ctx) throw new Error('useVistaStore must be used inside VistaProvider');
  return ctx;
}
