import React, { useState } from 'react';
import { Alert, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useVistaStore } from '../context/VistaStore';
import { WatermarkedPhotoView } from '../components/WatermarkedPhotoView';
import { VistaTheme } from '../theme/theme';

export const ListingsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { state, activeListing, createListing, selectListing, selectPhoto, setHeroPhoto, deletePhoto, unlockPhotoWithCredit } = useVistaStore();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [address, setAddress] = useState('');
  const [cityProvince, setCityProvince] = useState('');
  const [price, setPrice] = useState('');
  const [bedrooms, setBedrooms] = useState('3');
  const [bathrooms, setBathrooms] = useState('2');
  const [squareFeet, setSquareFeet] = useState('');
  const [mlsNumber, setMlsNumber] = useState('');
  const [description, setDescription] = useState('');

  const handleCreate = () => {
    if (!address.trim()) { Alert.alert('Address Required', 'Enter the property street address.'); return; }
    createListing({ address, cityProvince, price, bedrooms, bathrooms, squareFeet, mlsNumber, description });
    setAddress(''); setCityProvince(''); setPrice(''); setSquareFeet(''); setMlsNumber(''); setDescription('');
    setShowCreateModal(false);
  };

  const handleUnlockAll = () => {
    if (!activeListing) return;
    const locked = activeListing.photos.filter((p) => !p.isUnlocked);
    if (locked.length === 0) { Alert.alert('All Unlocked', 'Every photo in this listing is already unlocked in full HD.'); return; }
    if (state.creditsBalance < locked.length) {
      Alert.alert('More Credits Needed', `Requires ${locked.length} credits (balance: ${state.creditsBalance}).`, [
        { text: 'Get Credits', onPress: () => navigation.navigate('Credits') },
        { text: 'Cancel', style: 'cancel' },
      ]);
      return;
    }
    for (const p of locked) unlockPhotoWithCredit(activeListing.id, p.id);
    Alert.alert('Listing Unlocked!', `${locked.length} photos unlocked in watermark-free HD.`);
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>My Listings</Text>
          <Text style={styles.headerSub}>{state.listings.length} {state.listings.length === 1 ? 'Property' : 'Properties'}</Text>
        </View>
        <TouchableOpacity style={styles.addBtn} onPress={() => setShowCreateModal(true)}>
          <Ionicons name="add" size={18} color="#FFFFFF" />
          <Text style={styles.addBtnText}>New Listing</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {state.listings.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="home-outline" size={44} color={VistaTheme.colors.primary} />
            <Text style={styles.emptyTitle}>No Properties Yet</Text>
            <Text style={styles.emptySub}>Create your first listing to organize HDR room photos, unlock clean downloads, generate a Motion Video, and publish a Property Website.</Text>
            <TouchableOpacity style={styles.primaryBtn} onPress={() => setShowCreateModal(true)}>
              <Text style={styles.primaryBtnText}>Create Property Listing</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
              {state.listings.map((item) => {
                const selected = item.id === activeListing?.id;
                return (
                  <TouchableOpacity key={item.id} style={[styles.listingTab, selected && styles.listingTabActive]} onPress={() => selectListing(item.id)}>
                    <Text style={[styles.listingTabTitle, selected && { color: '#FFFFFF' }]} numberOfLines={1}>{item.address}</Text>
                    <Text style={[styles.listingTabMeta, selected && { color: '#E0F2FE' }]}>{item.photos.length} photos {item.mlsNumber ? `• #${item.mlsNumber}` : ''}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {activeListing && (
              <View style={styles.detailCard}>
                <Text style={styles.addressTitle}>{activeListing.address}</Text>
                <Text style={styles.addressSub}>{[activeListing.cityProvince, activeListing.price, activeListing.mlsNumber ? `MLS® ${activeListing.mlsNumber}` : ''].filter(Boolean).join(' • ') || 'Tap Shoot to capture HDR rooms'}</Text>
                <View style={styles.quickActionRow}>
                  <TouchableOpacity style={styles.quickPill} onPress={() => navigation.navigate('Camera')}><Ionicons name="camera" size={14} color={VistaTheme.colors.primary} /><Text style={styles.quickPillText}>Shoot HDR</Text></TouchableOpacity>
                  <TouchableOpacity style={styles.quickPill} onPress={handleUnlockAll}><Ionicons name="lock-open" size={14} color={VistaTheme.colors.success} /><Text style={styles.quickPillText}>Unlock All</Text></TouchableOpacity>
                  <TouchableOpacity style={styles.quickPill} onPress={() => navigation.navigate('MotionWeb')}><Ionicons name="globe" size={14} color={VistaTheme.colors.accent} /><Text style={styles.quickPillText}>Video & Site</Text></TouchableOpacity>
                </View>

                {activeListing.photos.length === 0 ? (
                  <Text style={styles.noPhotosNote}>No photos yet. Tap "Shoot HDR" above to capture rooms.</Text>
                ) : (
                  <View style={styles.photoGrid}>
                    {activeListing.photos.map((photo) => (
                      <TouchableOpacity
                        key={photo.id}
                        style={styles.gridItem}
                        onPress={() => { selectPhoto(photo.id); navigation.navigate('AIStudio'); }}
                        onLongPress={() => Alert.alert(photo.roomTag, 'Choose photo action', [
                          { text: 'Set as Cover Photo', onPress: () => setHeroPhoto(activeListing.id, photo.id) },
                          { text: 'Delete Photo', style: 'destructive', onPress: () => deletePhoto(activeListing.id, photo.id) },
                          { text: 'Cancel', style: 'cancel' },
                        ])}
                      >
                        <WatermarkedPhotoView photo={photo} compact style={styles.gridImage} />
                        <View style={styles.gridFooter}><Text style={styles.gridRoom} numberOfLines={1}>{photo.isHero ? '★ ' : ''}{photo.roomTag}</Text></View>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>
            )}
          </>
        )}
      </ScrollView>

      <Modal visible={showCreateModal} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.modalRoot}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setShowCreateModal(false)}><Text style={styles.modalCancel}>Cancel</Text></TouchableOpacity>
            <Text style={styles.modalTitle}>New Property Listing</Text>
            <TouchableOpacity onPress={handleCreate}><Text style={styles.modalSave}>Create</Text></TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.modalForm}>
            <TextInput style={styles.input} placeholder="Street Address *" value={address} onChangeText={setAddress} placeholderTextColor="#94A3B8" />
            <TextInput style={styles.input} placeholder="City, Province / State" value={cityProvince} onChangeText={setCityProvince} placeholderTextColor="#94A3B8" />
            <TextInput style={styles.input} placeholder="Listing Price (e.g., $849,000)" value={price} onChangeText={setPrice} placeholderTextColor="#94A3B8" />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TextInput style={[styles.input, { flex: 1 }]} placeholder="Beds" value={bedrooms} onChangeText={setBedrooms} keyboardType="numeric" placeholderTextColor="#94A3B8" />
              <TextInput style={[styles.input, { flex: 1 }]} placeholder="Baths" value={bathrooms} onChangeText={setBathrooms} keyboardType="numeric" placeholderTextColor="#94A3B8" />
              <TextInput style={[styles.input, { flex: 1 }]} placeholder="Sq Ft" value={squareFeet} onChangeText={setSquareFeet} keyboardType="numeric" placeholderTextColor="#94A3B8" />
            </View>
            <TextInput style={styles.input} placeholder="MLS® Number (Optional)" value={mlsNumber} onChangeText={setMlsNumber} placeholderTextColor="#94A3B8" />
            <TextInput style={[styles.input, { height: 96, textAlignVertical: 'top' }]} placeholder="Listing description..." value={description} onChangeText={setDescription} multiline placeholderTextColor="#94A3B8" />
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: VistaTheme.colors.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: VistaTheme.colors.border },
  headerTitle: { fontSize: 19, fontWeight: '800', color: VistaTheme.colors.textPrimary },
  headerSub: { fontSize: 12, color: VistaTheme.colors.textSecondary },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: VistaTheme.colors.primary, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999 },
  addBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  content: { padding: 14, gap: 14, paddingBottom: 30 },
  emptyCard: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 26, alignItems: 'center', gap: 10, ...VistaTheme.shadow.card },
  emptyTitle: { fontSize: 19, fontWeight: '800', color: VistaTheme.colors.textPrimary },
  emptySub: { fontSize: 13, color: VistaTheme.colors.textSecondary, textAlign: 'center', lineHeight: 19 },
  primaryBtn: { marginTop: 8, backgroundColor: VistaTheme.colors.primary, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12 },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  listingTab: { backgroundColor: '#FFFFFF', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, minWidth: 160, maxWidth: 220, borderWidth: 1, borderColor: VistaTheme.colors.border },
  listingTabActive: { backgroundColor: VistaTheme.colors.primary, borderColor: VistaTheme.colors.primary },
  listingTabTitle: { fontSize: 13, fontWeight: '800', color: VistaTheme.colors.textPrimary },
  listingTabMeta: { fontSize: 11, color: VistaTheme.colors.textSecondary, marginTop: 2 },
  detailCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, gap: 12, ...VistaTheme.shadow.card },
  addressTitle: { fontSize: 17, fontWeight: '800', color: VistaTheme.colors.textPrimary },
  addressSub: { fontSize: 12, color: VistaTheme.colors.textSecondary, marginTop: 2 },
  quickActionRow: { flexDirection: 'row', gap: 8 },
  quickPill: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, backgroundColor: VistaTheme.colors.surfaceMuted, paddingVertical: 9, borderRadius: 10 },
  quickPillText: { fontSize: 12, fontWeight: '700', color: VistaTheme.colors.textPrimary },
  noPhotosNote: { fontSize: 13, color: VistaTheme.colors.textMuted, textAlign: 'center', paddingVertical: 20 },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  gridItem: { width: '48%', backgroundColor: VistaTheme.colors.surfaceMuted, borderRadius: 12, overflow: 'hidden' },
  gridImage: { width: '100%', height: 112 },
  gridFooter: { padding: 8 },
  gridRoom: { fontSize: 12, fontWeight: '700', color: VistaTheme.colors.textPrimary },
  modalRoot: { flex: 1, backgroundColor: VistaTheme.colors.background },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: VistaTheme.colors.border },
  modalCancel: { fontSize: 15, color: VistaTheme.colors.textSecondary },
  modalTitle: { fontSize: 16, fontWeight: '800', color: VistaTheme.colors.textPrimary },
  modalSave: { fontSize: 15, fontWeight: '800', color: VistaTheme.colors.primary },
  modalForm: { padding: 16, gap: 12 },
  input: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: VistaTheme.colors.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: VistaTheme.colors.textPrimary },
});
