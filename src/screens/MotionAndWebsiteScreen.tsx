import React, { useEffect, useRef, useState } from 'react';
import { Alert, Animated, Platform, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useVistaStore } from '../context/VistaStore';
import { buildMotionVideoProject, calculateTotalReelDurationSeconds, getAspectDimensions, getKenBurnsKeyframes, serializeReelManifestJSON } from '../services/motionVideoEngine';
import { generatePropertyWebsiteHTML } from '../services/websiteGenerator';
import { CREDIT_COSTS, PropertyListing, VideoAspectRatio, VideoMusicMood } from '../types/models';
import { VistaTheme } from '../theme/theme';

const ASPECT_OPTIONS: VideoAspectRatio[] = ['9:16', '16:9', '1:1'];
const MUSIC_OPTIONS: { id: VideoMusicMood; label: string }[] = [
  { id: 'modernAcoustic', label: 'Modern Acoustic' },
  { id: 'luxuryPiano', label: 'Luxury Piano' },
  { id: 'upbeatPop', label: 'Upbeat Reels' },
  { id: 'none', label: 'Silent' },
];
const WEBSITE_THEMES: { id: PropertyListing['websiteTheme']; label: string }[] = [
  { id: 'modernLight', label: 'Modern Light' },
  { id: 'coastalBlue', label: 'Coastal Sky' },
  { id: 'editorialDark', label: 'Editorial Dark' },
];

export const MotionAndWebsiteScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { state, activeListing, spendCredits, updateListingWebsiteMeta } = useVistaStore();
  const [segment, setSegment] = useState<'motion' | 'website'>('motion');
  const [aspectRatio, setAspectRatio] = useState<VideoAspectRatio>('9:16');
  const [musicMood, setMusicMood] = useState<VideoMusicMood>('modernAcoustic');
  const [slideDuration, setSlideDuration] = useState(3.5);
  const [showIntro, setShowIntro] = useState(true);
  const [showOutro, setShowOutro] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentSlideIdx, setCurrentSlideIdx] = useState(0);
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const translateXAnim = useRef(new Animated.Value(0)).current;
  const [websiteTheme, setWebsiteTheme] = useState<PropertyListing['websiteTheme']>(activeListing?.websiteTheme ?? 'modernLight');
  const [lastExportedSitePath, setLastExportedSitePath] = useState<string | null>(activeListing?.websiteHtmlPath ?? null);

  const photos = activeListing?.photos ?? [];
  const motionProject = activeListing
    ? buildMotionVideoProject(activeListing.id, photos, { aspectRatio, musicMood, slideDurationSeconds: slideDuration, showAddressIntro: showIntro, showAgentOutro: showOutro })
    : null;

  useEffect(() => {
    if (!isPlaying || !motionProject || motionProject.slides.length === 0) return;
    const slide = motionProject.slides[currentSlideIdx % motionProject.slides.length];
    const kf = getKenBurnsKeyframes(slide.motion);
    scaleAnim.setValue(kf.startScale);
    translateXAnim.setValue(kf.startTranslateX);
    const anim = Animated.parallel([
      Animated.timing(scaleAnim, { toValue: kf.endScale, duration: slide.durationSeconds * 1000, useNativeDriver: true }),
      Animated.timing(translateXAnim, { toValue: kf.endTranslateX, duration: slide.durationSeconds * 1000, useNativeDriver: true }),
    ]);
    anim.start(({ finished }) => { if (finished) setCurrentSlideIdx((i) => (i + 1) % motionProject.slides.length); });
    return () => anim.stop();
  }, [isPlaying, currentSlideIdx, motionProject?.slides.length, slideDuration]);

  const handleExportMotionReel = async () => {
    if (!activeListing || !motionProject || motionProject.slides.length === 0) return;
    const cost = state.isProSubscriber ? 0 : CREDIT_COSTS.motionVideoExport;
    if (cost > 0) {
      const spent = spendCredits(cost, `Motion Reel Export (${activeListing.address})`);
      if (!spent.ok) {
        Alert.alert('Credits Needed', spent.error ?? 'Need 3 credits or VistaSnap Pro.', [
          { text: 'Get Credits', onPress: () => navigation.navigate('Credits') },
          { text: 'Cancel', style: 'cancel' },
        ]);
        return;
      }
    }
    try {
      const json = serializeReelManifestJSON(motionProject, activeListing.address, state.agentBranding.agentName || 'Listing Agent');
      if (Platform.OS === 'web') {
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `vistasnap_reel_${activeListing.websiteSlug}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        return;
      }
      const reelFile = new File(Paths.document, `vistasnap_reel_${activeListing.websiteSlug}.json`);
      reelFile.write(json);
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(reelFile.uri, { dialogTitle: 'Share VistaSnap Motion Reel Spec' });
      else Alert.alert('Motion Reel Exported', `Saved to ${reelFile.uri}`);
    } catch (err: any) {
      Alert.alert('Export Error', err?.message ?? 'Could not export motion reel.');
    }
  };

  const handleGeneratePropertyWebsite = async () => {
    if (!activeListing) return;
    try {
      const html = generatePropertyWebsiteHTML({ ...activeListing, websiteTheme }, state.agentBranding);
      if (Platform.OS === 'web') {
        const blob = new Blob([html], { type: 'text/html' });
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank');
        updateListingWebsiteMeta(activeListing.id, websiteTheme, `${activeListing.websiteSlug}.html`);
        setLastExportedSitePath(`${activeListing.websiteSlug}.html`);
        return;
      }
      const dir = new Directory(Paths.document, 'vistasnap_sites');
      dir.create({ intermediates: true, idempotent: true });
      const siteFile = new File(dir, `${activeListing.websiteSlug}.html`);
      siteFile.write(html);
      updateListingWebsiteMeta(activeListing.id, websiteTheme, siteFile.uri);
      setLastExportedSitePath(siteFile.uri);
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(siteFile.uri, { mimeType: 'text/html', dialogTitle: 'Share Dedicated Property Website' });
      else Alert.alert('Property Website Generated', `Saved to ${siteFile.uri}`);
    } catch (err: any) {
      Alert.alert('Website Error', err?.message ?? 'Could not build property website.');
    }
  };

  if (!activeListing) {
    return (
      <SafeAreaView style={styles.emptyWrap}>
        <Ionicons name="film-outline" size={48} color={VistaTheme.colors.primary} />
        <Text style={styles.emptyTitle}>Create a Listing First</Text>
        <Text style={styles.emptySub}>Capture property photos to automatically generate smooth listing Reels and dedicated property websites.</Text>
        <TouchableOpacity style={styles.primaryBtn} onPress={() => navigation.navigate('Camera')}>
          <Text style={styles.primaryBtnText}>Start Shooting</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const currentSlide = motionProject?.slides[currentSlideIdx % Math.max(1, photos.length)];

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Marketing Studio</Text>
        <View style={styles.segmentWrap}>
          <TouchableOpacity style={[styles.segBtn, segment === 'motion' && styles.segBtnActive]} onPress={() => setSegment('motion')}>
            <Text style={[styles.segText, segment === 'motion' && styles.segTextActive]}>Motion Video</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.segBtn, segment === 'website' && styles.segBtnActive]} onPress={() => setSegment('website')}>
            <Text style={[styles.segText, segment === 'website' && styles.segTextActive]}>Property Website</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {segment === 'motion' ? (
          <>
            <View style={styles.videoCard}>
              <View style={styles.playerBox}>
                {currentSlide ? (
                  <Animated.Image source={{ uri: currentSlide.uri }} style={[styles.playerImg, { transform: [{ scale: scaleAnim }, { translateX: translateXAnim }] }]} resizeMode="cover" />
                ) : (
                  <View style={styles.playerPlaceholder}>
                    <Ionicons name="videocam-outline" size={38} color="#94A3B8" />
                    <Text style={{ color: '#CBD5E1', fontSize: 13 }}>Capture at least 1 photo to preview Motion Video</Text>
                  </View>
                )}
                {showIntro && currentSlide && (
                  <View style={styles.videoTitleOverlay}>
                    <Text style={styles.videoAddress}>{activeListing.address}</Text>
                    <Text style={styles.videoSub}>{currentSlide.caption} • {getAspectDimensions(aspectRatio).label}</Text>
                  </View>
                )}
                <TouchableOpacity style={styles.playToggle} onPress={() => setIsPlaying((p) => !p)} disabled={photos.length === 0}>
                  <Ionicons name={isPlaying ? 'pause' : 'play'} size={22} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
              <View style={styles.playerMetaRow}>
                <Text style={styles.metaText}>{photos.length} Slides</Text>
                <Text style={styles.metaText}>Total: {motionProject ? calculateTotalReelDurationSeconds(motionProject) : 0}s</Text>
                <Text style={styles.metaText}>{aspectRatio}</Text>
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Video Format</Text>
              <View style={styles.chipRow}>
                {ASPECT_OPTIONS.map((r) => (
                  <TouchableOpacity key={r} style={[styles.chip, aspectRatio === r && styles.chipActive]} onPress={() => setAspectRatio(r)}>
                    <Text style={[styles.chipText, aspectRatio === r && { color: '#FFFFFF' }]}>{getAspectDimensions(r).label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={[styles.cardTitle, { marginTop: 8 }]}>Background Soundtrack Mood</Text>
              <View style={styles.chipRow}>
                {MUSIC_OPTIONS.map((m) => (
                  <TouchableOpacity key={m.id} style={[styles.chip, musicMood === m.id && styles.chipActive]} onPress={() => setMusicMood(m.id)}>
                    <Text style={[styles.chipText, musicMood === m.id && { color: '#FFFFFF' }]}>{m.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.toggleRow}><Text style={styles.toggleLabel}>Property Address Intro Card</Text><Switch value={showIntro} onValueChange={setShowIntro} trackColor={{ true: VistaTheme.colors.primary }} /></View>
              <View style={styles.toggleRow}><Text style={styles.toggleLabel}>Agent Contact Outro Card</Text><Switch value={showOutro} onValueChange={setShowOutro} trackColor={{ true: VistaTheme.colors.primary }} /></View>
              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>Slide Pace: {slideDuration.toFixed(1)}s / photo</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity style={styles.miniBtn} onPress={() => setSlideDuration((d) => Math.max(2, d - 0.5))}><Text style={styles.miniBtnText}>-</Text></TouchableOpacity>
                  <TouchableOpacity style={styles.miniBtn} onPress={() => setSlideDuration((d) => Math.min(6, d + 0.5))}><Text style={styles.miniBtnText}>+</Text></TouchableOpacity>
                </View>
              </View>
              <TouchableOpacity style={[styles.primaryBtn, photos.length === 0 && { opacity: 0.5 }]} onPress={handleExportMotionReel} disabled={photos.length === 0}>
                <Text style={styles.primaryBtnText}>{state.isProSubscriber ? 'Export Listing Motion Reel (Pro Included)' : `Export Listing Motion Reel (${CREDIT_COSTS.motionVideoExport} Credits)`}</Text>
              </TouchableOpacity>
            </View>
          </>
        ) : (
          <View style={styles.card}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={styles.cardTitle}>Dedicated Property Website</Text>
              <Text style={styles.proPill}>INCLUDED</Text>
            </View>
            <Text style={styles.cardSub}>Instantly generates a clean, mobile-responsive single-property showcase page with your HDR gallery, MLS specs, disclosure badges, and private showing CTA.</Text>
            <View style={styles.urlPreviewBox}>
              <Ionicons name="globe-outline" size={16} color={VistaTheme.colors.primary} />
              <Text style={styles.urlText} numberOfLines={1}>https://showcase.vistasnap.app/{activeListing.websiteSlug}</Text>
            </View>
            <Text style={[styles.cardTitle, { marginTop: 6 }]}>Website Theme</Text>
            <View style={styles.chipRow}>
              {WEBSITE_THEMES.map((t) => (
                <TouchableOpacity key={t.id} style={[styles.chip, websiteTheme === t.id && styles.chipActive]} onPress={() => setWebsiteTheme(t.id)}>
                  <Text style={[styles.chipText, websiteTheme === t.id && { color: '#FFFFFF' }]}>{t.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {lastExportedSitePath && <Text style={styles.savedNote}>Latest HTML generated cleanly</Text>}
            <TouchableOpacity style={styles.primaryBtn} onPress={handleGeneratePropertyWebsite}>
              <Text style={styles.primaryBtnText}>Generate & Share Property Website (HTML)</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: VistaTheme.colors.background },
  emptyWrap: { flex: 1, backgroundColor: VistaTheme.colors.background, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 12 },
  emptyTitle: { fontSize: 20, fontWeight: '800', color: VistaTheme.colors.textPrimary },
  emptySub: { fontSize: 14, color: VistaTheme.colors.textSecondary, textAlign: 'center' },
  header: { backgroundColor: '#FFFFFF', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: VistaTheme.colors.border, gap: 10 },
  headerTitle: { fontSize: 19, fontWeight: '800', color: VistaTheme.colors.textPrimary },
  segmentWrap: { flexDirection: 'row', backgroundColor: VistaTheme.colors.surfaceMuted, borderRadius: 12, padding: 3 },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  segBtnActive: { backgroundColor: '#FFFFFF', ...VistaTheme.shadow.card },
  segText: { fontSize: 13, fontWeight: '700', color: VistaTheme.colors.textSecondary },
  segTextActive: { color: VistaTheme.colors.primaryDark },
  content: { padding: 14, gap: 14, paddingBottom: 32 },
  videoCard: { backgroundColor: '#FFFFFF', borderRadius: 16, overflow: 'hidden', ...VistaTheme.shadow.card },
  playerBox: { height: 260, backgroundColor: '#0F172A', overflow: 'hidden', position: 'relative' },
  playerImg: { width: '100%', height: '100%' },
  playerPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  videoTitleOverlay: { position: 'absolute', left: 12, bottom: 12, backgroundColor: 'rgba(15,23,42,0.72)', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  videoAddress: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
  videoSub: { color: '#7DD3FC', fontSize: 11, fontWeight: '600' },
  playToggle: { position: 'absolute', right: 12, bottom: 12, width: 44, height: 44, borderRadius: 22, backgroundColor: VistaTheme.colors.primary, alignItems: 'center', justifyContent: 'center' },
  playerMetaRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 10, backgroundColor: VistaTheme.colors.surfaceMuted },
  metaText: { fontSize: 12, fontWeight: '700', color: VistaTheme.colors.textSecondary },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, gap: 10, ...VistaTheme.shadow.card },
  cardTitle: { fontSize: 15, fontWeight: '800', color: VistaTheme.colors.textPrimary },
  cardSub: { fontSize: 13, color: VistaTheme.colors.textSecondary, lineHeight: 19 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: VistaTheme.colors.surfaceMuted, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 },
  chipActive: { backgroundColor: VistaTheme.colors.primary },
  chipText: { fontSize: 12, fontWeight: '700', color: VistaTheme.colors.textPrimary },
  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
  toggleLabel: { fontSize: 13, fontWeight: '600', color: VistaTheme.colors.textPrimary },
  miniBtn: { width: 32, height: 32, borderRadius: 8, backgroundColor: VistaTheme.colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  miniBtnText: { fontSize: 16, fontWeight: '800', color: VistaTheme.colors.textPrimary },
  primaryBtn: { marginTop: 6, backgroundColor: VistaTheme.colors.primary, paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
  proPill: { fontSize: 10, fontWeight: '800', color: VistaTheme.colors.primaryDark, backgroundColor: VistaTheme.colors.primaryLight, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  urlPreviewBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: VistaTheme.colors.surfaceMuted, padding: 12, borderRadius: 10 },
  urlText: { fontSize: 12, fontWeight: '700', color: VistaTheme.colors.primaryDark, flex: 1 },
  savedNote: { fontSize: 11, color: VistaTheme.colors.success, fontWeight: '700' },
});
