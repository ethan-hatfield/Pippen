import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, RefreshControl } from 'react-native';
import { colors } from '../theme/colors';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/AuthContext';

interface RunRow {
  id: string;
  distance_miles: number;
  duration_seconds: number;
  started_at: string;
  source: 'manual' | 'strava';
  notes: string | null;
}

function formatPace(distanceMiles: number, durationSeconds: number): string {
  if (distanceMiles <= 0) return '--';
  const secPerMile = durationSeconds / distanceMiles;
  const min = Math.floor(secPerMile / 60);
  const sec = Math.round(secPerMile % 60);
  return `${min}:${sec.toString().padStart(2, '0')}/mi`;
}

export default function HomeScreen() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [runs, setRuns] = useState<RunRow[]>([]);
  const [weeklyMiles, setWeeklyMiles] = useState(0);
  const [loading, setLoading] = useState(true);

  async function loadRuns() {
    if (!userId) return;
    setLoading(true);
    const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
    const { data, error } = await supabase
      .from('runs')
      .select('*')
      // Friends' runs are readable too (see RLS), so keep this card to your own.
      .eq('user_id', userId)
      .gte('started_at', weekAgo)
      .order('started_at', { ascending: false });

    if (!error && data) {
      setRuns(data as RunRow[]);
      setWeeklyMiles(data.reduce((sum, r) => sum + r.distance_miles, 0));
    }
    setLoading(false);
  }

  useEffect(() => {
    loadRuns();
  }, [userId]);

  return (
    <View style={styles.container}>
      <View style={styles.summaryCard}>
        <Text style={styles.summaryLabel}>This week</Text>
        <Text style={styles.summaryValue}>{weeklyMiles.toFixed(1)} mi</Text>
      </View>

      <FlatList
        data={runs}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadRuns} />}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            No runs logged yet this week. Connect Strava in Profile to sync automatically.
          </Text>
        }
        renderItem={({ item }) => (
          <View style={styles.runRow}>
            <View>
              <Text style={styles.runDistance}>{item.distance_miles.toFixed(1)} mi</Text>
              <Text style={styles.runMeta}>
                {new Date(item.started_at).toLocaleDateString()} ·{' '}
                {formatPace(item.distance_miles, item.duration_seconds)}
              </Text>
            </View>
            <Text style={styles.runSource}>{item.source === 'strava' ? 'Strava' : 'Manual'}</Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: 16 },
  summaryCard: {
    backgroundColor: colors.navy,
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
  },
  summaryLabel: { color: colors.white, opacity: 0.8, fontSize: 14 },
  summaryValue: { color: colors.white, fontSize: 32, fontWeight: '700', marginTop: 4 },
  runRow: {
    backgroundColor: colors.card,
    borderRadius: 10,
    padding: 14,
    marginBottom: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  runDistance: { fontSize: 18, fontWeight: '600', color: colors.textPrimary },
  runMeta: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  runSource: { fontSize: 12, color: colors.forestGreen, fontWeight: '600' },
  emptyText: { textAlign: 'center', color: colors.textSecondary, marginTop: 40, paddingHorizontal: 20 },
});
