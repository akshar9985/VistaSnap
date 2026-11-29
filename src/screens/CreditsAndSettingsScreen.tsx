import React from 'react';
import { Alert, ScrollView, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useVistaStore } from '../context/VistaStore';
import { CREDIT_PACKS } from '../types/models';
import { VistaTheme } from '../theme/theme';

export const CreditsAndSettingsScreen: React.FC = () => {
  const { state, purchaseCreditPack, toggleProSubscription, updateAgentBranding, updateCloudAI, updatePreferences } = useVistaStore();

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Credits & Account</Text>
        <Text style={styles.headerSub}>Shoot free • Only pay for photos you keep</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.walletCard}>
          <View>
            <Text style={styles.walletLabel}>AVAILABLE CREDITS (NEVER EXPIRE)</Text>
            <Text style={styles.walletBalance}>{state.creditsBalance}</Text>
            <Text style={styles.walletHint}>1 credit = 1 full-resolution watermark-free HDR photo</Text>
          </View>
          <Ionicons name="flash" size={38} color="#7DD3FC" />
        </View>

        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>VistaSnap Pro Plan — $9.99/mo</Text>
              <Text style={styles.cardSub}>Includes 25 rollover credits every month, unlimited Motion Video exports & Property Websites.</Text>
            </View>
            {state.isProSubscriber && <Text style={styles.activeBadge}>ACTIVE</Text>}
          </View>
          <TouchableOpacity
            style={[styles.proBtn, state.isProSubscriber && { backgroundColor: VistaTheme.colors.surfaceMuted }]}
            onPress={() => {
              toggleProSubscription();
              Alert.alert(state.isProSubscriber ? 'Pro Plan Paused' : 'Welcome to VistaSnap Pro!', state.isProSubscriber ? 'Your unused rollover credits remain in your wallet.' : 'Added 25 monthly rollover credits.');
            }}
          >
            <Text style={[styles.proBtnText, state.isProSubscriber && { color: VistaTheme.colors.textPrimary }]}>
              {state.isProSubscriber ? 'Manage / Cancel Pro Plan' : 'Activate VistaSnap Pro ($9.99/mo)'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Pay-As-You-Go Credit Packs</Text>
          {CREDIT_PACKS.map((pack) => (
            <TouchableOpacity key={pack.id} style={styles.packRow} onPress={() => { purchaseCreditPack(pack); Alert.alert('Credits Added', `+${pack.credits} credits added.`); }}>
              <View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={styles.packName}>{pack.credits} Credits — {pack.name}</Text>
                  {pack.badge && <Text style={styles.packBadge}>{pack.badge}</Text>}
                </View>
                <Text style={styles.packMeta}>${pack.perPhotoUSD.toFixed(2)} per HD photo</Text>
              </View>
              <View style={styles.pricePill}><Text style={styles.pricePillText}>${pack.priceUSD.toFixed(2)}</Text></View>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Agent & Brokerage Branding</Text>
          <TextInput style={styles.input} placeholder="Agent Name" value={state.agentBranding.agentName} onChangeText={(v) => updateAgentBranding({ agentName: v })} placeholderTextColor="#94A3B8" />
          <TextInput style={styles.input} placeholder="Brokerage Name" value={state.agentBranding.brokerageName} onChangeText={(v) => updateAgentBranding({ brokerageName: v })} placeholderTextColor="#94A3B8" />
          <TextInput style={styles.input} placeholder="Phone Number" value={state.agentBranding.phone} onChangeText={(v) => updateAgentBranding({ phone: v })} placeholderTextColor="#94A3B8" />
          <TextInput style={styles.input} placeholder="Contact Email" value={state.agentBranding.email} onChangeText={(v) => updateAgentBranding({ email: v })} keyboardType="email-address" autoCapitalize="none" placeholderTextColor="#94A3B8" />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Camera Preferences</Text>
          <View style={styles.toggleRow}><Text style={styles.toggleLabel}>Electronic Spirit Level</Text><Switch value={state.autoLevelGuide} onValueChange={(v) => updatePreferences({ autoLevelGuide: v })} trackColor={{ true: VistaTheme.colors.primary }} /></View>
          <View style={styles.toggleRow}><Text style={styles.toggleLabel}>Architectural Framing Grid</Text><Switch value={state.captureGridEnabled} onValueChange={(v) => updatePreferences({ captureGridEnabled: v })} trackColor={{ true: VistaTheme.colors.primary }} /></View>
          <View style={styles.toggleRow}><Text style={styles.toggleLabel}>Haptic Shutter Feedback</Text><Switch value={state.hapticsEnabled} onValueChange={(v) => updatePreferences({ hapticsEnabled: v })} trackColor={{ true: VistaTheme.colors.primary }} /></View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Privacy & Cloud AI Backend</Text>
          <View style={styles.toggleRow}><Text style={styles.toggleLabel}>Consent to Encrypted Cloud AI Uploads</Text><Switch value={state.cloudAI.consentGranted} onValueChange={(v) => updateCloudAI({ consentGranted: v })} trackColor={{ true: VistaTheme.colors.primary }} /></View>
          <View style={styles.toggleRow}><Text style={styles.toggleLabel}>Strict Opt-Out of AI Model Training</Text><Switch value={state.cloudAI.optOutTraining} onValueChange={(v) => updateCloudAI({ optOutTraining: v })} trackColor={{ true: VistaTheme.colors.primary }} /></View>
          <TextInput style={styles.input} placeholder="HTTPS Brokerage AI Backend URL" value={state.cloudAI.backendBaseUrl} onChangeText={(v) => updateCloudAI({ backendBaseUrl: v })} autoCapitalize="none" placeholderTextColor="#94A3B8" />
          <TextInput style={styles.input} placeholder="Backend Bearer Token" value={state.cloudAI.apiToken} onChangeText={(v) => updateCloudAI({ apiToken: v })} secureTextEntry autoCapitalize="none" placeholderTextColor="#94A3B8" />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Recent Credit Ledger</Text>
          {state.transactions.slice(0, 6).map((tx) => (
            <View key={tx.id} style={styles.txRow}>
              <Text style={styles.txReason} numberOfLines={1}>{tx.reason}</Text>
              <Text style={[styles.txDelta, { color: tx.delta >= 0 ? VistaTheme.colors.success : VistaTheme.colors.textPrimary }]}>{tx.delta >= 0 ? `+${tx.delta}` : tx.delta}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: VistaTheme.colors.background },
  header: { backgroundColor: '#FFFFFF', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: VistaTheme.colors.border },
  headerTitle: { fontSize: 19, fontWeight: '800', color: VistaTheme.colors.textPrimary },
  headerSub: { fontSize: 12, color: VistaTheme.colors.textSecondary },
  content: { padding: 14, gap: 14, paddingBottom: 34 },
  walletCard: { backgroundColor: '#0C4A6E', borderRadius: 18, padding: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  walletLabel: { color: '#BAE6FD', fontSize: 10, fontWeight: '800', letterSpacing: 0.9 },
  walletBalance: { color: '#FFFFFF', fontSize: 38, fontWeight: '900', marginVertical: 2 },
  walletHint: { color: '#E0F2FE', fontSize: 12 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 15, gap: 10, ...VistaTheme.shadow.card },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  cardTitle: { fontSize: 15, fontWeight: '800', color: VistaTheme.colors.textPrimary },
  cardSub: { fontSize: 12, color: VistaTheme.colors.textSecondary, lineHeight: 18 },
  activeBadge: { backgroundColor: VistaTheme.colors.successLight, color: VistaTheme.colors.success, fontSize: 10, fontWeight: '800', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  proBtn: { backgroundColor: VistaTheme.colors.primary, paddingVertical: 13, borderRadius: 12, alignItems: 'center' },
  proBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
  packRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12, borderRadius: 12, backgroundColor: VistaTheme.colors.background, borderWidth: 1, borderColor: VistaTheme.colors.border },
  packName: { fontSize: 13, fontWeight: '800', color: VistaTheme.colors.textPrimary },
  packBadge: { fontSize: 9, fontWeight: '800', color: VistaTheme.colors.primaryDark, backgroundColor: VistaTheme.colors.primaryLight, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999 },
  packMeta: { fontSize: 11, color: VistaTheme.colors.textSecondary, marginTop: 2 },
  pricePill: { backgroundColor: VistaTheme.colors.primary, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
  pricePillText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
  input: { backgroundColor: VistaTheme.colors.background, borderWidth: 1, borderColor: VistaTheme.colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, color: VistaTheme.colors.textPrimary },
  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 3 },
  toggleLabel: { fontSize: 13, fontWeight: '600', color: VistaTheme.colors.textPrimary, flex: 1 },
  txRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: VistaTheme.colors.surfaceMuted },
  txReason: { fontSize: 12, color: VistaTheme.colors.textSecondary, flex: 1, paddingRight: 10 },
  txDelta: { fontSize: 13, fontWeight: '800' },
});
