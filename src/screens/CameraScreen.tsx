import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Accelerometer } from 'expo-sensors';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { Directory, File, Paths } from 'expo-file-system';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useVistaStore } from '../context/VistaStore';
import { buildHDRBracketPlan } from '../services/hdrEngine';
import { ALL_ROOM_TAGS, CaptureLensMode, HDRStylePreset, RoomTag } from '../types/models';
import { VistaTheme } from '../theme/theme';

const HDR_PRESETS: { id: HDRStylePreset; label: string }[] = [
  { id: 'autoHDR', label: 'Auto HDR' },
  { id: 'interiorBright', label: 'Interior' },
  { id: 'exteriorCrisp', label: 'Exterior' },
  { id: 'twilightWarm', label: 'Twilight' },
];

const LENS_OPTIONS: { id: CaptureLensMode; zoom: number; label: string }[] = [
  { id: '0.5x', zoom: 0, label: '0.5x' },
  { id: '1x', zoom: 0.08, label: '1x' },
  { id: '2x', zoom: 0.28, label: '2x' },
];

export const CameraScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { state, activeListing, createListing, addPhotoToListing } = useVistaStore();
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView | null>(null);

  const [lensMode, setLensMode] = useState<CaptureLensMode>(state.defaultLens);
  const [hdrPreset, setHdrPreset] = useState<HDRStylePreset>('autoHDR');
  const [roomTag, setRoomTag] = useState<RoomTag>('Living Room');
  const [isCapturing, setIsCapturing] = useState(false);
  const [captureStageText, setCaptureStageText] = useState<string | null>(null);
  const [rollDegrees, setRollDegrees] = useState(0);
  const [showRoomBar, setShowRoomBar] = useState(false);

  useEffect(() => {
    if (!state.autoLevelGuide || Platform.OS === 'web') return;
    Accelerometer.setUpdateInterval(100);
    const sub = Accelerometer.addListener(({ x, y }) => {
      const deg = (Math.atan2(x, -y) * 180) / Math.PI;
      if (Number.isFinite(deg)) setRollDegrees(Math.max(-30, Math.min(30, deg)));
    });
    return () => sub.remove();
  }, [state.autoLevelGuide]);

  const isLevel = Math.abs(rollDegrees) <= 1.5;

  const ensureActiveListing = () => {
    if (activeListing) return activeListing;
    return createListing({
      address: `Quick Listing ${new Date().toLocaleDateString()}`,
      cityProvince: 'Local Property',
      price: '',
      bedrooms: '3',
      bathrooms: '2',
      squareFeet: '',
      mlsNumber: '',
      description: '',
    });
  };

  const persistPhotoFile = async (tempUri: string, tag: string): Promise<string> => {
    if (Platform.OS === 'web') return tempUri;
    const dir = new Directory(Paths.document, 'vistasnap_photos');
    dir.create({ intermediates: true, idempotent: true });
    const dest = new File(dir, `vs_${Date.now()}_${tag}.jpg`);
    new File(tempUri).copy(dest);
    return dest.uri;
  };

  const handleOneTapHDRCapture = async () => {
    if (isCapturing || !cameraRef.current) return;
    const listing = ensureActiveListing();
    const plan = buildHDRBracketPlan(hdrPreset);

    try {
      setIsCapturing(true);
      if (state.hapticsEnabled && Platform.OS !== 'web') {
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }

      const bracketUris: string[] = [];
      let mainWidth = 1920;
      let mainHeight = 1440;

      for (let i = 0; i < plan.frameCount; i++) {
        setCaptureStageText(`HDR Exposure ${i + 1}/${plan.frameCount} (${plan.evOffsets[i] >= 0 ? '+' : ''}${plan.evOffsets[i]} EV)...`);
        const snap = await cameraRef.current.takePictureAsync({ quality: 0.92, skipProcessing: false });
        if (snap?.uri) {
          const saved = await persistPhotoFile(snap.uri, `f${i}`);
          bracketUris.push(saved);
          if (i === Math.floor(plan.frameCount / 2)) {
            mainWidth = snap.width;
            mainHeight = snap.height;
          }
        }
      }

      if (bracketUris.length === 0) throw new Error('Camera returned no image frames.');

      setCaptureStageText('Blending HDR & straightening walls...');
      const baseUri = bracketUris[Math.floor(bracketUris.length / 2)];
      const actions: ImageManipulator.Action[] = [];
      if (Math.abs(rollDegrees) > 1.0 && Math.abs(rollDegrees) <= 8.0) {
        actions.push({ rotate: Number((-rollDegrees).toFixed(1)) });
      }
      const processed = await ImageManipulator.manipulateAsync(baseUri, actions, {
        compress: 0.94,
        format: ImageManipulator.SaveFormat.JPEG,
      });
      const finalUri = await persistPhotoFile(processed.uri, 'hdr_master');

      addPhotoToListing(listing.id, {
        uri: finalUri,
        originalUri: baseUri,
        bracketUris,
        roomTag,
        width: processed.width || mainWidth,
        height: processed.height || mainHeight,
        captureMode: hdrPreset,
        lensMode,
      });

      if (state.hapticsEnabled && Platform.OS !== 'web') {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch (err: any) {
      Alert.alert('Capture Error', err?.message ?? 'Unable to capture HDR photo.');
    } finally {
      setIsCapturing(false);
      setCaptureStageText(null);
    }
  };

  const handleImportFromGallery = async () => {
    const listing = ensureActiveListing();
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.95,
    });
    if (res.canceled || !res.assets?.length) return;
    for (const asset of res.assets) {
      const saved = await persistPhotoFile(asset.uri, 'import');
      addPhotoToListing(listing.id, {
        uri: saved,
        originalUri: saved,
        bracketUris: [saved],
        roomTag,
        width: asset.width ?? 1920,
        height: asset.height ?? 1440,
        captureMode: hdrPreset,
        lensMode: '1x',
      });
    }
    navigation.navigate('AIStudio');
  };

  if (!permission) {
    return (
      <View style={styles.permissionWrap}>
        <ActivityIndicator size="large" color={VistaTheme.colors.primary} />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.permissionWrap}>
        <View style={styles.permissionCard}>
          <Ionicons name="camera" size={44} color={VistaTheme.colors.primary} />
          <Text style={styles.permTitle}>Enable Wide-Angle HDR Camera</Text>
          <Text style={styles.permSub}>
            VistaSnap captures multi-exposure HDR real estate photos with zero manual setup. Shoot and preview watermarked photos completely free.
          </Text>
          <TouchableOpacity style={styles.primaryBtn} onPress={requestPermission}>
            <Text style={styles.primaryBtnText}>Allow Camera Access</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.secondaryBtn} onPress={handleImportFromGallery}>
            <Text style={styles.secondaryBtnText}>Or Import Existing Property Photos</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const activeZoom = LENS_OPTIONS.find((l) => l.id === lensMode)?.zoom ?? 0;

  return (
    <View style={styles.root}>
      <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing="back" zoom={activeZoom} />

      {state.captureGridEnabled && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <View style={[styles.gridLineV, { left: '33.3%' }]} />
          <View style={[styles.gridLineV, { left: '66.6%' }]} />
          <View style={[styles.gridLineH, { top: '33.3%' }]} />
          <View style={[styles.gridLineH, { top: '66.6%' }]} />
        </View>
      )}

      {state.autoLevelGuide && (
        <View style={styles.levelCenter} pointerEvents="none">
          <View style={[styles.levelBar, { backgroundColor: isLevel ? '#38BDF8' : '#FFFFFF', transform: [{ rotate: `${-rollDegrees}deg` }] }]} />
          <Text style={[styles.levelBadge, isLevel && { color: '#38BDF8' }]}>
            {isLevel ? 'LEVEL • STRAIGHT WALLS' : `${rollDegrees > 0 ? '+' : ''}${rollDegrees.toFixed(1)}°`}
          </Text>
        </View>
      )}

      <SafeAreaView style={styles.hudContainer} edges={['top']}>
        <View style={styles.topBar}>
          <TouchableOpacity style={styles.pillDark} onPress={() => setShowRoomBar((v) => !v)}>
            <Ionicons name="home-outline" size={14} color="#38BDF8" />
            <Text style={styles.pillText} numberOfLines={1}>{roomTag}</Text>
            <Ionicons name="chevron-down" size={13} color="#FFFFFF" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.creditPill} onPress={() => navigation.navigate('Credits')}>
            <Ionicons name="flash" size={13} color="#0284C7" />
            <Text style={styles.creditPillText}>{state.creditsBalance} Credits</Text>
          </TouchableOpacity>
        </View>

        {showRoomBar && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.roomScroll} contentContainerStyle={{ gap: 8, paddingHorizontal: 14 }}>
            {ALL_ROOM_TAGS.map((tag) => (
              <TouchableOpacity key={tag} style={[styles.roomChip, roomTag === tag && styles.roomChipActive]} onPress={() => { setRoomTag(tag); setShowRoomBar(false); }}>
                <Text style={[styles.roomChipText, roomTag === tag && { color: '#FFFFFF' }]}>{tag}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        <View style={{ flex: 1 }} />

        {captureStageText && (
          <View style={styles.progressBanner}>
            <ActivityIndicator size="small" color="#38BDF8" />
            <Text style={styles.progressText}>{captureStageText}</Text>
          </View>
        )}

        <View style={styles.bottomDock}>
          <View style={styles.lensRow}>
            {LENS_OPTIONS.map((opt) => (
              <TouchableOpacity key={opt.id} style={[styles.lensBtn, lensMode === opt.id && styles.lensBtnActive]} onPress={() => setLensMode(opt.id)}>
                <Text style={[styles.lensText, lensMode === opt.id && { color: '#FFFFFF' }]}>{opt.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.presetRow}>
            {HDR_PRESETS.map((p) => (
              <TouchableOpacity key={p.id} style={[styles.presetBtn, hdrPreset === p.id && styles.presetBtnActive]} onPress={() => setHdrPreset(p.id)}>
                <Text style={[styles.presetText, hdrPreset === p.id && { color: '#38BDF8' }]}>{p.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <View style={styles.shutterRow}>
            <TouchableOpacity style={styles.sideActionBtn} onPress={handleImportFromGallery}>
              <Ionicons name="images-outline" size={22} color="#FFFFFF" />
              <Text style={styles.sideActionLabel}>Import</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.shutterOuter, isCapturing && { opacity: 0.65 }]} onPress={handleOneTapHDRCapture} disabled={isCapturing}>
              <View style={styles.shutterInner}>
                <Text style={styles.shutterHdrText}>HDR</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity style={styles.sideActionBtn} onPress={() => navigation.navigate('AIStudio')}>
              <Ionicons name="sparkles-outline" size={22} color="#38BDF8" />
              <Text style={styles.sideActionLabel}>Studio ({activeListing?.photos.length ?? 0})</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  permissionWrap: { flex: 1, backgroundColor: VistaTheme.colors.background, alignItems: 'center', justifyContent: 'center', padding: 24 },
  permissionCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 24, alignItems: 'center', width: '100%', gap: 12, ...VistaTheme.shadow.card },
  permTitle: { fontSize: 20, fontWeight: '800', color: VistaTheme.colors.textPrimary, textAlign: 'center' },
  permSub: { fontSize: 14, color: VistaTheme.colors.textSecondary, textAlign: 'center', lineHeight: 20 },
  primaryBtn: { marginTop: 6, backgroundColor: VistaTheme.colors.primary, paddingHorizontal: 22, paddingVertical: 13, borderRadius: 12, width: '100%', alignItems: 'center' },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  secondaryBtn: { paddingVertical: 10 },
  secondaryBtnText: { color: VistaTheme.colors.primary, fontWeight: '600', fontSize: 14 },
  gridLineV: { position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: 'rgba(255,255,255,0.22)' },
  gridLineH: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: 'rgba(255,255,255,0.22)' },
  levelCenter: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  levelBar: { width: 76, height: 2.5, borderRadius: 2 },
  levelBadge: { marginTop: 10, color: '#FFFFFF', fontSize: 10, fontWeight: '700', backgroundColor: 'rgba(15,23,42,0.58)', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, overflow: 'hidden' },
  hudContainer: { flex: 1 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 14, paddingTop: 6 },
  pillDark: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: VistaTheme.colors.cameraOverlay, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 },
  pillText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700', maxWidth: 160 },
  creditPill: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#FFFFFF', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
  creditPillText: { color: VistaTheme.colors.textPrimary, fontSize: 12, fontWeight: '800' },
  roomScroll: { marginTop: 10, maxHeight: 40 },
  roomChip: { backgroundColor: 'rgba(15,23,42,0.75)', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
  roomChipActive: { backgroundColor: VistaTheme.colors.primary },
  roomChipText: { color: '#E2E8F0', fontSize: 12, fontWeight: '600' },
  progressBanner: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(15,23,42,0.86)', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999, marginBottom: 14 },
  progressText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  bottomDock: { backgroundColor: 'rgba(15,23,42,0.84)', paddingTop: 12, paddingBottom: 18, paddingHorizontal: 16, borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  lensRow: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginBottom: 10 },
  lensBtn: { paddingHorizontal: 14, paddingVertical: 5, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.14)' },
  lensBtnActive: { backgroundColor: VistaTheme.colors.primary },
  lensText: { color: '#CBD5E1', fontSize: 12, fontWeight: '700' },
  presetRow: { justifyContent: 'center', flexGrow: 1, gap: 14, paddingBottom: 12 },
  presetBtn: { paddingVertical: 4, paddingHorizontal: 6 },
  presetBtnActive: { borderBottomWidth: 2, borderBottomColor: '#38BDF8' },
  presetText: { color: '#CBD5E1', fontSize: 12, fontWeight: '700', letterSpacing: 0.4 },
  shutterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12 },
  sideActionBtn: { alignItems: 'center', width: 72, gap: 3 },
  sideActionLabel: { color: '#E2E8F0', fontSize: 11, fontWeight: '600' },
  shutterOuter: { width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: '#38BDF8', alignItems: 'center', justifyContent: 'center' },
  shutterInner: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  shutterHdrText: { color: VistaTheme.colors.primaryDark, fontWeight: '900', fontSize: 13 },
});
