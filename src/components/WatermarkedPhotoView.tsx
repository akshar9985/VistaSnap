import React from 'react';
import { Image, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ListingPhoto } from '../types/models';
import { computeVisualPreviewStyle } from '../services/hdrEngine';
import { VistaTheme } from '../theme/theme';

interface Props {
  photo: ListingPhoto;
  showOriginal?: boolean;
  style?: ViewStyle;
  compact?: boolean;
}

export const WatermarkedPhotoView: React.FC<Props> = ({ photo, showOriginal = false, style, compact = false }) => {
  const preview = computeVisualPreviewStyle(photo.edits);
  const displayUri = showOriginal ? photo.originalUri : photo.uri;

  return (
    <View style={[styles.container, style]}>
      <Image
        source={{ uri: displayUri }}
        style={[
          styles.image,
          !showOriginal && preview.rotationDeg !== 0
            ? { transform: [{ rotate: `${preview.rotationDeg}deg` }, { scale: 1.06 }] }
            : undefined,
        ]}
        resizeMode="cover"
      />
      {!showOriginal && photo.edits.blueSkyStyle !== 'none' && (
        <LinearGradient
          colors={[preview.skyGradientTop, preview.skyGradientMid, 'transparent']}
          locations={[0, 0.36, 0.62]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      )}
      {!showOriginal && preview.brightnessOverlayColor !== 'transparent' && (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: preview.brightnessOverlayColor }]} pointerEvents="none" />
      )}
      {!showOriginal && preview.warmthOverlayColor !== 'transparent' && (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: preview.warmthOverlayColor }]} pointerEvents="none" />
      )}
      {!showOriginal && photo.edits.lawnBoost > 0 && (
        <LinearGradient
          colors={['transparent', preview.lawnOverlayColor]}
          locations={[0.58, 1]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      )}
      {!photo.isUnlocked && (
        <View style={styles.watermarkLayer} pointerEvents="none">
          <View style={styles.watermarkRibbon}>
            <Text style={[styles.watermarkText, compact && styles.watermarkTextCompact]}>VISTASNAP PREVIEW</Text>
          </View>
        </View>
      )}
      {photo.disclosures.length > 0 && !compact && (
        <View style={styles.disclosureRow} pointerEvents="none">
          {photo.disclosures.slice(-2).map((d) => (
            <View key={d.id} style={styles.disclosureBadge}>
              <Text style={styles.disclosureText}>{d.label}</Text>
            </View>
          ))}
        </View>
      )}
      <View style={styles.topRightBadge} pointerEvents="none">
        <View style={[styles.statusPill, { backgroundColor: photo.isUnlocked ? VistaTheme.colors.success : 'rgba(15,23,42,0.72)' }]}>
          <Text style={styles.statusText}>{photo.isUnlocked ? 'HD UNLOCKED' : 'PREVIEW'}</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { overflow: 'hidden', backgroundColor: '#0F172A', position: 'relative' },
  image: { width: '100%', height: '100%' },
  watermarkLayer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  watermarkRibbon: { transform: [{ rotate: '-20deg' }], backgroundColor: 'rgba(15, 23, 42, 0.36)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.45)', paddingHorizontal: 14, paddingVertical: 5, borderRadius: 6 },
  watermarkText: { color: 'rgba(255,255,255,0.88)', fontSize: 13, fontWeight: '800', letterSpacing: 1.6 },
  watermarkTextCompact: { fontSize: 9, letterSpacing: 1 },
  disclosureRow: { position: 'absolute', bottom: 10, left: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  disclosureBadge: { backgroundColor: 'rgba(15, 23, 42, 0.78)', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  disclosureText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  topRightBadge: { position: 'absolute', top: 8, right: 8 },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  statusText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800', letterSpacing: 0.6 },
});
