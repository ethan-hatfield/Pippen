import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, SectionList, TextInput, Button, Alert } from 'react-native';
import { colors } from '../theme/colors';
import {
  generateTrainingPlan,
  RaceDistance,
  TrainingPlan,
} from '../lib/trainingPlan';

const DISTANCES: RaceDistance[] = ['5k', '10k', 'half', 'full'];

export default function TrainingPlanScreen() {
  const [goalDistance, setGoalDistance] = useState<RaceDistance>('half');
  const [raceDate, setRaceDate] = useState('2027-05-01');
  const [currentWeeklyMileage, setCurrentWeeklyMileage] = useState('15');
  const [daysPerWeek, setDaysPerWeek] = useState('4');
  const [plan, setPlan] = useState<TrainingPlan | null>(null);

  function handleGenerate() {
    try {
      const generated = generateTrainingPlan({
        goalDistance,
        raceDate,
        currentWeeklyMileage: Number(currentWeeklyMileage) || 0,
        longestRecentRun: Number(currentWeeklyMileage) / 4 || 3,
        daysPerWeek: Number(daysPerWeek) || 3,
        experience: 'intermediate',
      });
      setPlan(generated);
      // TODO: persist to Supabase `training_plans` table once auth/profile
      // wiring is in place — insert { user_id, goal_distance, race_date,
      // plan_json: generated }.
    } catch (e) {
      Alert.alert('Can’t build that plan', (e as Error).message);
    }
  }

  const sections = useMemo(() => {
    if (!plan) return [];
    return plan.weeks.map((week) => ({
      title: `Week ${week.weekNumber} — ${week.phase} · ${week.totalMileage} mi`,
      data: week.runs.filter((r) => r.type !== 'rest'),
    }));
  }, [plan]);

  return (
    <View style={styles.container}>
      {!plan ? (
        <View style={styles.form}>
          <Text style={styles.label}>Goal race</Text>
          <View style={styles.pillRow}>
            {DISTANCES.map((d) => (
              <Text
                key={d}
                onPress={() => setGoalDistance(d)}
                style={[styles.pill, goalDistance === d && styles.pillActive]}
              >
                {d.toUpperCase()}
              </Text>
            ))}
          </View>

          <Text style={styles.label}>Race date (YYYY-MM-DD)</Text>
          <TextInput style={styles.input} value={raceDate} onChangeText={setRaceDate} />

          <Text style={styles.label}>Current weekly mileage</Text>
          <TextInput
            style={styles.input}
            value={currentWeeklyMileage}
            onChangeText={setCurrentWeeklyMileage}
            keyboardType="numeric"
          />

          <Text style={styles.label}>Days per week you can train</Text>
          <TextInput
            style={styles.input}
            value={daysPerWeek}
            onChangeText={setDaysPerWeek}
            keyboardType="numeric"
          />

          <Button title="Generate plan" color={colors.forestGreen} onPress={handleGenerate} />
        </View>
      ) : (
        <>
          <Button title="Start over" color={colors.navy} onPress={() => setPlan(null)} />
          <SectionList
            sections={sections}
            keyExtractor={(item, idx) => `${item.dayIndex}-${idx}`}
            renderSectionHeader={({ section }) => (
              <Text style={styles.sectionHeader}>{section.title}</Text>
            )}
            renderItem={({ item }) => (
              <View style={styles.runRow}>
                <Text style={styles.runType}>{item.type}</Text>
                <Text style={styles.runDesc}>
                  {item.distance} mi — {item.description}
                </Text>
              </View>
            )}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  form: { padding: 16 },
  label: { marginTop: 14, marginBottom: 6, color: colors.textPrimary, fontWeight: '600' },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 10,
    backgroundColor: colors.card,
  },
  pillRow: { flexDirection: 'row', gap: 8 },
  pill: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.textSecondary,
    overflow: 'hidden',
  },
  pillActive: {
    backgroundColor: colors.forestGreen,
    borderColor: colors.forestGreen,
    color: colors.white,
  },
  sectionHeader: {
    backgroundColor: colors.navy,
    color: colors.white,
    padding: 10,
    fontWeight: '600',
  },
  runRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.card,
  },
  runType: { fontWeight: '600', textTransform: 'capitalize', color: colors.forestGreen },
  runDesc: { color: colors.textSecondary, flexShrink: 1, marginLeft: 12 },
});
