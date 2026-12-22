import React from 'react';
import { View, Text, Button, StyleSheet, Alert } from 'react-native';
import { colors } from '../theme/colors';
import { connectStrava } from '../lib/strava';
import { useAuth } from '../lib/AuthContext';

export default function ProfileScreen() {
  const { displayName, session, signOut } = useAuth();

  function confirmSignOut() {
    Alert.alert('Sign out?', 'You can sign back in any time.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => signOut() },
    ]);
  }

  async function handleConnectStrava() {
    const result = await connectStrava();
    if (result) {
      // TODO: send result.code to a Supabase Edge Function that exchanges
      // it for Strava access/refresh tokens using the client secret, then
      // stores them on the user's profile row.
      Alert.alert('Connected', 'Strava authorization received — token exchange not wired up yet.');
    } else {
      Alert.alert('Not connected', 'Strava authorization was cancelled or failed.');
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{displayName ?? 'Planning with Pippen'}</Text>
      <Text style={styles.subtitle}>{session?.user.email ?? 'Your running coach & training log'}</Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Strava</Text>
        <Text style={styles.cardBody}>
          Connect your Strava account so your runs sync automatically instead of logging them by
          hand.
        </Text>
        <Button title="Connect Strava" color={colors.forestGreen} onPress={handleConnectStrava} />
      </View>

      <View style={[styles.card, styles.spaced]}>
        <Button title="Sign out" color={colors.danger} onPress={confirmSignOut} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: 16 },
  title: { fontSize: 24, fontWeight: '700', color: colors.navy },
  subtitle: { fontSize: 14, color: colors.textSecondary, marginTop: 4, marginBottom: 24 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  cardTitle: { fontWeight: '700', color: colors.textPrimary, fontSize: 16 },
  cardBody: { color: colors.textSecondary },
  spaced: { marginTop: 16 },
});
