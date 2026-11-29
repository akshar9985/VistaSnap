import React, { useState } from 'react';
import { ActivityIndicator, Alert, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { useVistaStore } from '../context/VistaStore';
import { WatermarkedPhotoView } from '../components/WatermarkedPhotoView';
import { AI_STUDIO_TOOLS, AIStudioToolDescriptor, runCloudAIEnhancement } from '../services/aiStudioService';
import { BlueSkyStyle, CREDIT_COSTS } from '../types/models';
import { VistaTheme } from '../theme/theme';

const SKY_STYLES: { id: BlueSkyStyle; label: string; swatch: string }[] = [
  { id: 'none', label: 'Original', swatch: '#CBD5E1' },
  { id: 'clearSummer', label: 'Clear Blue', swatch: '#0284C7' },
  { id: 'softClouds', label: 'Soft Clouds', swatch: '#38BDF8' },
  { id: 'goldenHour', label: 'Golden Hour', swatch: '#F59E0B' },
  { id: 'twilightBlue', label: 'Blue Hour', swatch: '#1E3A8A' },
];

export const AIStudioScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { state, activeListing, activePhoto, selectPhoto, updatePhotoEdits, unlockPhotoWithCredit, applyDisclosureAndUri } = useVistaStore();
  const [showOriginal, setShowOriginal] = useState(false);
  const [selectedTool, setSelectedTool] = useState<AIStudioToolDescriptor>(AI_STUDIO_TOOLS[0]);
  const [stagingPrompt, setStagingPrompt] = useState('Modern bright Scandinavian living room furniture');
  const [isRunningAI, setIsRunningAI] = useState(false);

  const handleUnlockAndDownload = async () => {
    if (!activeListing || !activePhoto) return;
    if (!activePhoto.isUnlocked) {
      const res = unlockPhotoWithCredit(activeListing.id, activePhoto.id);
      if (!res.ok) {
        Alert.alert('Credits Required', res.error ?? 'Add credits to unlock full-resolution HD photos.', [
          { text: 'Get Credits', onPress: () => navigation.navigate('Credits') },
          { text: 'Cancel', style: 'cancel' },
        ]);
        return;
      }
    }

    try {
      if (Platform.OS === 'web') {
        const a = document.createElement('a');
        a.href = activePhoto.uri;
        a.download = `VistaSnap_${activePhoto.roomTag.replace(/\s+/g, '_')}_HD.jpg`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        Alert.alert('Downloaded in Full HD!', 'Clean, watermark-free real estate photo downloaded to your PC.');
        return;
      }
      const perm = await MediaLibrary.requestPermissionsAsync();
      if (perm.granted) {
        await MediaLibrary.saveToLibraryAsync(activePhoto.uri);
        Alert.alert('Saved in Full HD!', 'Clean, watermark-free real estate photo saved to your Photos library.');
      } else if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(activePhoto.uri);
      }
    } catch (err: any) {
      Alert.alert('Save Error', err?.message ?? 'Could not save photo.');
    }
  };

  const handleRunSelectedTool = async () => {
    if (!activeListing || !activePhoto) return;
    if (selectedTool.isOnDevice) {
      if (selectedTool.kind === 'blueSky') {
        updatePhotoEdits(activeListing.id, activePhoto.id, {
          blueSkyStyle: activePhoto.edits.blueSkyStyle === 'none' ? 'clearSummer' : activePhoto.edits.blueSkyStyle,
          blueSkyIntensity: 78,
        });
        applyDisclosureAndUri(activeListing.id, activePhoto.id, activePhoto.uri, { tool: 'blueSky', label: 'Blue Sky Enhanced', wasCloudProcessed: false }, 0);
        Alert.alert('Blue Sky Applied', 'Overcast sky replaced cleanly on-device.');
      } else if (selectedTool.kind === 'autoEnhance') {
        updatePhotoEdits(activeListing.id, activePhoto.id, { hdrStrength: 88, brightness: 14, windowRecovery: 80, warmth: 4 });
        Alert.alert('1-Tap Polish Applied', 'Balanced interior brightness, whites, and window highlights.');
      } else if (selectedTool.kind === 'lawnBoost') {
        updatePhotoEdits(activeListing.id, activePhoto.id, { lawnBoost: 68 });
        applyDisclosureAndUri(activeListing.id, activePhoto.id, activePhoto.uri, { tool: 'lawnBoost', label: 'Lawn Color Enhanced', wasCloudProcessed: false }, 0);
        Alert.alert('Lawn Enhanced', 'Boosted natural grass vibrancy on-device.');
      }
      return;
    }

    try {
      setIsRunningAI(true);
      const result = await runCloudAIEnhancement({ tool: selectedTool.kind, imageUri: activePhoto.uri, stylePrompt: stagingPrompt, config: state.cloudAI });
      const applied = applyDisclosureAndUri(activeListing.id, activePhoto.id, result.outputUri, { tool: selectedTool.kind, label: selectedTool.defaultDisclosureLabel, wasCloudProcessed: true }, selectedTool.creditCost);
      if (!applied.ok) Alert.alert('Credits Needed', applied.error ?? 'Add credits to save AI transformation.');
      else Alert.alert('AI Transformation Saved', result.note);
    } catch (err: any) {
      Alert.alert('Cloud AI Setup Required', err?.message ?? 'Check Credits & Account > Cloud AI.');
    } finally {
      setIsRunningAI(false);
    }
  };

  const adjustEdit = (key: 'brightness' | 'windowRecovery' | 'warmth' | 'straightenDegrees', delta: number, min: number, max: number) => {
    if (!activeListing || !activePhoto) return;
    updatePhotoEdits(activeListing.id, activePhoto.id, { [key]: Math.max(min, Math.min(max, activePhoto.edits[key] + delta)) });
  };

  if (!activeListing || !activePhoto) {
    return (
      <SafeAreaView style={styles.emptyWrap}>
        <Ionicons name="sparkles-outline" size={48} color={VistaTheme.colors.primary} />
        <Text style={styles.emptyTitle}>Your AI Studio is Ready</Text>
        <Text style={styles.emptySub}>Capture an HDR photo in Camera or import property photos to apply 1-Tap Blue Sky, Virtual Staging, and Decluttering.</Text>
        <TouchableOpacity style={styles.ctaBtn} onPress={() => navigation.navigate('Camera')}>
          <Text style={styles.ctaBtnText}>Open HDR Camera</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>AI Photo Studio</Text>
          <Text style={styles.headerSub}>{activeListing.address}</Text>
        </View>
        <TouchableOpacity style={styles.unlockBtn} onPress={handleUnlockAndDownload}>
          <Ionicons name={activePhoto.isUnlocked ? 'download-outline' : 'lock-open-outline'} size={15} color="#FFFFFF" />
          <Text style={styles.unlockBtnText}>{activePhoto.isUnlocked ? 'Save HD' : `Unlock HD (${CREDIT_COSTS.unlockPhotoHD} cr)`}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.canvasCard}>
          <WatermarkedPhotoView photo={activePhoto} showOriginal={showOriginal} style={styles.mainPhoto} />
          <TouchableOpacity style={styles.compareBtn} onPressIn={() => setShowOriginal(true)} onPressOut={() => setShowOriginal(false)}>
            <Ionicons name="eye-outline" size={14} color="#0F172A" />
            <Text style={styles.compareBtnText}>{showOriginal ? 'Showing Original' : 'Hold for Before'}</Text>
          </TouchableOpacity>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filmstrip}>
          {activeListing.photos.map((p) => (
            <TouchableOpacity key={p.id} onPress={() => selectPhoto(p.id)} style={[styles.thumbWrap, p.id === activePhoto.id && styles.thumbActive]}>
              <WatermarkedPhotoView photo={p} compact style={styles.thumbImg} />
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>1-Tap Blue Sky Replacement</Text>
            <Text style={styles.freeTag}>FREE PREVIEW</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {SKY_STYLES.map((sky) => {
              const active = activePhoto.edits.blueSkyStyle === sky.id;
              return (
                <TouchableOpacity key={sky.id} style={[styles.skyChip, active && styles.skyChipActive]} onPress={() => updatePhotoEdits(activeListing.id, activePhoto.id, { blueSkyStyle: sky.id, blueSkyIntensity: sky.id === 'none' ? 0 : 75 })}>
                  <View style={[styles.swatchDot, { backgroundColor: sky.swatch }]} />
                  <Text style={[styles.skyChipText, active && { color: VistaTheme.colors.primaryDark }]}>{sky.label}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Quick Light & Straighten</Text>
          <View style={styles.stepperGrid}>
            <QuickStepper label="Brightness" value={`${activePhoto.edits.brightness >= 0 ? '+' : ''}${activePhoto.edits.brightness}`} onMinus={() => adjustEdit('brightness', -6, -40, 40)} onPlus={() => adjustEdit('brightness', 6, -40, 40)} />
            <QuickStepper label="Window Pull" value={`${activePhoto.edits.windowRecovery}%`} onMinus={() => adjustEdit('windowRecovery', -10, 0, 100)} onPlus={() => adjustEdit('windowRecovery', 10, 0, 100)} />
            <QuickStepper label="Warmth" value={`${activePhoto.edits.warmth >= 0 ? '+' : ''}${activePhoto.edits.warmth}`} onMinus={() => adjustEdit('warmth', -6, -40, 40)} onPlus={() => adjustEdit('warmth', 6, -40, 40)} />
            <QuickStepper label="Straighten" value={`${activePhoto.edits.straightenDegrees}°`} onMinus={() => adjustEdit('straightenDegrees', -1, -8, 8)} onPlus={() => adjustEdit('straightenDegrees', 1, -8, 8)} />
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Exposio-Style AI Studio Tools</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {AI_STUDIO_TOOLS.map((tool) => {
              const selected = tool.kind === selectedTool.kind;
              return (
                <TouchableOpacity key={tool.kind} style={[styles.toolCard, selected && styles.toolCardActive]} onPress={() => setSelectedTool(tool)}>
                  <Ionicons name={tool.iconName as any} size={22} color={selected ? '#FFFFFF' : VistaTheme.colors.primary} />
                  <Text style={[styles.toolName, selected && { color: '#FFFFFF' }]} numberOfLines={1}>{tool.title}</Text>
                  <Text style={[styles.toolBadge, selected && { color: '#E0F2FE' }]}>{tool.isOnDevice ? 'ON-DEVICE' : `CLOUD • ${tool.creditCost} CR`}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          <Text style={styles.toolSubtitle}>{selectedTool.subtitle}</Text>
          {!selectedTool.isOnDevice && (
            <TextInput style={styles.promptInput} value={stagingPrompt} onChangeText={setStagingPrompt} placeholder="Staging or enhancement style" placeholderTextColor={VistaTheme.colors.textMuted} />
          )}
          <TouchableOpacity style={styles.applyAiBtn} onPress={handleRunSelectedTool} disabled={isRunningAI}>
            {isRunningAI ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.applyAiBtnText}>Apply {selectedTool.title}</Text>}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const QuickStepper: React.FC<{ label: string; value: string; onMinus: () => void; onPlus: () => void }> = ({ label, value, onMinus, onPlus }) => (
  <View style={styles.stepperItem}>
    <Text style={styles.stepperLabel}>{label}</Text>
    <View style={styles.stepperControls}>
      <TouchableOpacity style={styles.stepBtn} onPress={onMinus}><Ionicons name="remove" size={16} color={VistaTheme.colors.textPrimary} /></TouchableOpacity>
      <Text style={styles.stepperValue}>{value}</Text>
      <TouchableOpacity style={styles.stepBtn} onPress={onPlus}><Ionicons name="add" size={16} color={VistaTheme.colors.textPrimary} /></TouchableOpacity>
    </View>
  </View>
);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: VistaTheme.colors.background },
  emptyWrap: { flex: 1, backgroundColor: VistaTheme.colors.background, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 12 },
  emptyTitle: { fontSize: 21, fontWeight: '800', color: VistaTheme.colors.textPrimary },
  emptySub: { fontSize: 14, color: VistaTheme.colors.textSecondary, textAlign: 'center', lineHeight: 20 },
  ctaBtn: { marginTop: 8, backgroundColor: VistaTheme.colors.primary, paddingHorizontal: 22, paddingVertical: 13, borderRadius: 12 },
  ctaBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: VistaTheme.colors.border },
  headerTitle: { fontSize: 18, fontWeight: '800', color: VistaTheme.colors.textPrimary },
  headerSub: { fontSize: 12, color: VistaTheme.colors.textSecondary },
  unlockBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: VistaTheme.colors.primary, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999 },
  unlockBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  scrollContent: { padding: 14, gap: 14, paddingBottom: 32 },
  canvasCard: { backgroundColor: '#FFFFFF', borderRadius: 16, overflow: 'hidden', ...VistaTheme.shadow.card },
  mainPhoto: { width: '100%', height: 260 },
  compareBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, backgroundColor: VistaTheme.colors.surfaceMuted },
  compareBtnText: { fontSize: 12, fontWeight: '700', color: VistaTheme.colors.textPrimary },
  filmstrip: { gap: 8, paddingVertical: 2 },
  thumbWrap: { width: 72, height: 54, borderRadius: 10, overflow: 'hidden', borderWidth: 2, borderColor: 'transparent' },
  thumbActive: { borderColor: VistaTheme.colors.primary },
  thumbImg: { width: '100%', height: '100%' },
  sectionCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, gap: 10, ...VistaTheme.shadow.card },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: VistaTheme.colors.textPrimary },
  freeTag: { fontSize: 10, fontWeight: '800', color: VistaTheme.colors.success, backgroundColor: VistaTheme.colors.successLight, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  skyChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: VistaTheme.colors.surfaceMuted, borderWidth: 1, borderColor: VistaTheme.colors.border },
  skyChipActive: { backgroundColor: VistaTheme.colors.primaryLight, borderColor: VistaTheme.colors.primary },
  swatchDot: { width: 12, height: 12, borderRadius: 6 },
  skyChipText: { fontSize: 12, fontWeight: '700', color: VistaTheme.colors.textPrimary },
  stepperGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stepperItem: { width: '48%', backgroundColor: VistaTheme.colors.surfaceMuted, borderRadius: 12, padding: 10, gap: 6 },
  stepperLabel: { fontSize: 11, fontWeight: '700', color: VistaTheme.colors.textSecondary },
  stepperControls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepBtn: { width: 30, height: 30, borderRadius: 8, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  stepperValue: { fontSize: 13, fontWeight: '800', color: VistaTheme.colors.textPrimary },
  toolCard: { width: 144, backgroundColor: VistaTheme.colors.surfaceMuted, borderRadius: 14, padding: 12, gap: 6 },
  toolCardActive: { backgroundColor: VistaTheme.colors.primary },
  toolName: { fontSize: 13, fontWeight: '800', color: VistaTheme.colors.textPrimary },
  toolBadge: { fontSize: 9, fontWeight: '800', color: VistaTheme.colors.textSecondary },
  toolSubtitle: { fontSize: 12, color: VistaTheme.colors.textSecondary },
  promptInput: { borderWidth: 1, borderColor: VistaTheme.colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, color: VistaTheme.colors.textPrimary, backgroundColor: VistaTheme.colors.background },
  applyAiBtn: { backgroundColor: VistaTheme.colors.accent, paddingVertical: 13, borderRadius: 12, alignItems: 'center' },
  applyAiBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
});
