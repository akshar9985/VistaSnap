export type RoomTag =
  | 'Front Exterior'
  | 'Living Room'
  | 'Kitchen'
  | 'Dining Room'
  | 'Primary Bedroom'
  | 'Bedroom'
  | 'Bathroom'
  | 'Backyard'
  | 'Basement'
  | 'Additional';

export const ALL_ROOM_TAGS: RoomTag[] = [
  'Front Exterior',
  'Living Room',
  'Kitchen',
  'Dining Room',
  'Primary Bedroom',
  'Bedroom',
  'Bathroom',
  'Backyard',
  'Basement',
  'Additional',
];

export type CaptureLensMode = '0.5x' | '1x' | '2x';
export type HDRStylePreset = 'autoHDR' | 'interiorBright' | 'exteriorCrisp' | 'twilightWarm';
export type BlueSkyStyle = 'none' | 'clearSummer' | 'softClouds' | 'goldenHour' | 'twilightBlue';
export type AIStudioToolKind = 'blueSky' | 'virtualStaging' | 'declutter' | 'twilightConvert' | 'lawnBoost' | 'autoEnhance';

export interface PhotoEditState {
  hdrStrength: number;
  brightness: number;
  windowRecovery: number;
  warmth: number;
  straightenDegrees: number;
  blueSkyStyle: BlueSkyStyle;
  blueSkyIntensity: number;
  lawnBoost: number;
}

export interface AIDisclosureEntry {
  id: string;
  tool: AIStudioToolKind;
  label: string;
  appliedAt: string;
  wasCloudProcessed: boolean;
}

export interface ListingPhoto {
  id: string;
  listingId: string;
  uri: string;
  originalUri: string;
  bracketUris: string[];
  roomTag: RoomTag;
  width: number;
  height: number;
  captureMode: HDRStylePreset;
  lensMode: CaptureLensMode;
  isUnlocked: boolean;
  unlockedAt?: string;
  capturedAt: string;
  edits: PhotoEditState;
  disclosures: AIDisclosureEntry[];
  isHero?: boolean;
}

export interface AgentBranding {
  agentName: string;
  brokerageName: string;
  phone: string;
  email: string;
  website: string;
  tagline: string;
}

export interface PropertyListing {
  id: string;
  address: string;
  cityProvince: string;
  price: string;
  bedrooms: string;
  bathrooms: string;
  squareFeet: string;
  mlsNumber: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  photos: ListingPhoto[];
  websiteSlug: string;
  websiteTheme: 'modernLight' | 'editorialDark' | 'coastalBlue';
  websitePublishedAt?: string;
  websiteHtmlPath?: string;
}

export type VideoAspectRatio = '9:16' | '16:9' | '1:1';
export type VideoMusicMood = 'modernAcoustic' | 'luxuryPiano' | 'upbeatPop' | 'none';
export type KenBurnsDirection = 'zoomIn' | 'zoomOut' | 'panLeft' | 'panRight';

export interface MotionSlide {
  photoId: string;
  uri: string;
  caption: string;
  durationSeconds: number;
  motion: KenBurnsDirection;
}

export interface MotionVideoProject {
  listingId: string;
  aspectRatio: VideoAspectRatio;
  musicMood: VideoMusicMood;
  slideDurationSeconds: number;
  showAddressIntro: boolean;
  showAgentOutro: boolean;
  slides: MotionSlide[];
}

export interface CreditPack {
  id: string;
  name: string;
  credits: number;
  priceUSD: number;
  perPhotoUSD: number;
  badge?: string;
}

export interface CreditTransaction {
  id: string;
  delta: number;
  reason: string;
  timestamp: string;
}

export interface CloudAIConfig {
  consentGranted: boolean;
  backendBaseUrl: string;
  apiToken: string;
  optOutTraining: boolean;
}

export interface VistaAppState {
  creditsBalance: number;
  isProSubscriber: boolean;
  proRenewalDate?: string;
  listings: PropertyListing[];
  activeListingId: string | null;
  activePhotoId: string | null;
  agentBranding: AgentBranding;
  transactions: CreditTransaction[];
  cloudAI: CloudAIConfig;
  autoLevelGuide: boolean;
  captureGridEnabled: boolean;
  hapticsEnabled: boolean;
  defaultLens: CaptureLensMode;
}

export const CREDIT_COSTS = {
  unlockPhotoHD: 1,
  aiVirtualStaging: 2,
  aiDeclutter: 2,
  aiTwilightConvert: 2,
  blueSkyUnlock: 1,
  motionVideoExport: 3,
} as const;

export const CREDIT_PACKS: CreditPack[] = [
  { id: 'pack_11', name: 'Starter Pack', credits: 11, priceUSD: 9.99, perPhotoUSD: 0.91 },
  { id: 'pack_45', name: 'Active Agent Pack', credits: 45, priceUSD: 39.99, perPhotoUSD: 0.89, badge: 'Popular' },
  { id: 'pack_120', name: 'Brokerage Volume Pack', credits: 120, priceUSD: 99.99, perPhotoUSD: 0.83, badge: 'Best Value' },
];

export const DEFAULT_PHOTO_EDITS: PhotoEditState = {
  hdrStrength: 75,
  brightness: 8,
  windowRecovery: 65,
  warmth: 0,
  straightenDegrees: 0,
  blueSkyStyle: 'none',
  blueSkyIntensity: 70,
  lawnBoost: 0,
};
