/**
 * Training plan generation engine for Planning with Pippen.
 *
 * Given a runner's goal and current fitness, produces a week-by-week plan
 * of structured runs (easy, tempo, intervals, long run, rest), ramping
 * mileage safely (~10% rule) and tapering before race day.
 *
 * This module is intentionally framework-free (no React Native imports)
 * so it can be unit tested and reused by both the mobile app and any
 * future backend job that (re)generates plans.
 */

export type RaceDistance = '5k' | '10k' | 'half' | 'full';

export type RunType =
  | 'rest'
  | 'easy'
  | 'long'
  | 'tempo'
  | 'intervals'
  | 'race';

export type ExperienceLevel = 'beginner' | 'intermediate' | 'advanced';

export interface PlanInput {
  /** Race the runner is training for. */
  goalDistance: RaceDistance;
  /** ISO date (YYYY-MM-DD) of race day. */
  raceDate: string;
  /** ISO date (YYYY-MM-DD) to start the plan — defaults to today if omitted. */
  startDate?: string;
  /** Current average weekly mileage (miles). */
  currentWeeklyMileage: number;
  /** Longest run completed in the last 4 weeks (miles). */
  longestRecentRun: number;
  /** How many days per week the runner can train. */
  daysPerWeek: number;
  experience: ExperienceLevel;
}

export interface PlannedRun {
  dayIndex: number; // 0 = Monday ... 6 = Sunday
  type: RunType;
  /** Target distance in miles. 0 for rest days. */
  distance: number;
  description: string;
}

export interface PlanWeek {
  weekNumber: number; // 1-indexed
  startDate: string; // ISO date
  phase: 'base' | 'build' | 'peak' | 'taper' | 'race';
  totalMileage: number;
  runs: PlannedRun[];
}

export interface TrainingPlan {
  input: PlanInput;
  totalWeeks: number;
  weeks: PlanWeek[];
}

const RACE_DISTANCE_MILES: Record<RaceDistance, number> = {
  '5k': 3.1,
  '10k': 6.2,
  half: 13.1,
  full: 26.2,
};

// Minimum sensible plan length by race distance, so a 4-week-out full
// marathon request doesn't produce something dangerous.
const MIN_WEEKS: Record<RaceDistance, number> = {
  '5k': 4,
  '10k': 6,
  half: 8,
  full: 12,
};

const MAX_WEEKLY_INCREASE = 0.1; // the "10% rule"

function daysBetween(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function toISODate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/**
 * Builds a full training plan. Throws if the timeline is too short to be
 * safe for the goal distance — callers should surface that to the user
 * rather than silently producing an aggressive plan.
 */
export function generateTrainingPlan(input: PlanInput): TrainingPlan {
  const start = input.startDate ? new Date(input.startDate) : new Date();
  const race = new Date(input.raceDate);
  const totalDays = daysBetween(start, race);

  if (totalDays < 7) {
    throw new Error('Race date must be at least a week after the start date.');
  }

  const totalWeeks = Math.max(1, Math.round(totalDays / 7));
  const minWeeks = MIN_WEEKS[input.goalDistance];

  if (totalWeeks < minWeeks) {
    throw new Error(
      `A ${input.goalDistance} plan needs at least ${minWeeks} weeks to build safely ` +
        `(you have ${totalWeeks}). Pick a later race date or a shorter distance.`
    );
  }

  const taperWeeks = input.goalDistance === 'full' ? 3 : input.goalDistance === 'half' ? 2 : 1;
  const peakMileage = computePeakMileage(input);

  const weeks: PlanWeek[] = [];
  let weekMileage = Math.max(input.currentWeeklyMileage, 10);
  let weekStart = start;

  for (let w = 1; w <= totalWeeks; w++) {
    const weeksRemaining = totalWeeks - w;
    const phase = classifyPhase(w, totalWeeks, taperWeeks);

    if (phase === 'taper') {
      // Step mileage down toward ~50% of peak by race week.
      const taperProgress = (taperWeeks - weeksRemaining) / taperWeeks;
      weekMileage = peakMileage * (1 - 0.5 * Math.min(taperProgress, 1));
    } else if (phase === 'race') {
      weekMileage = peakMileage * 0.3;
    } else {
      // Build phase: ramp toward peak, capped at +10%/week, with a cutback
      // every 4th week to reduce injury risk.
      const isCutbackWeek = w % 4 === 0;
      if (isCutbackWeek) {
        weekMileage = weekMileage * 0.8;
      } else {
        weekMileage = Math.min(peakMileage, weekMileage * (1 + MAX_WEEKLY_INCREASE));
      }
    }

    const runs = buildWeekRuns({
      phase,
      weeklyMileage: weekMileage,
      daysPerWeek: input.daysPerWeek,
      goalDistance: input.goalDistance,
      isRaceWeek: phase === 'race',
    });

    weeks.push({
      weekNumber: w,
      startDate: toISODate(weekStart),
      phase,
      totalMileage: Math.round(runs.reduce((sum, r) => sum + r.distance, 0) * 10) / 10,
      runs,
    });

    weekStart = addDays(weekStart, 7);
  }

  return { input, totalWeeks, weeks };
}

function computePeakMileage(input: PlanInput): number {
  const raceMiles = RACE_DISTANCE_MILES[input.goalDistance];
  const experienceMultiplier =
    input.experience === 'beginner' ? 2.2 : input.experience === 'intermediate' ? 2.8 : 3.4;
  const fromRace = raceMiles * experienceMultiplier;
  const fromCurrent = input.currentWeeklyMileage * 1.4;
  // Peak mileage is bounded by both where the runner is now and what the
  // race distance calls for, so a 5k request from a high-mileage runner
  // doesn't balloon, and a marathon request from a low base doesn't skip
  // the ramp entirely.
  return Math.max(15, Math.min(fromRace, fromCurrent === 0 ? fromRace : fromCurrent * 1.3));
}

function classifyPhase(
  week: number,
  totalWeeks: number,
  taperWeeks: number
): PlanWeek['phase'] {
  if (week === totalWeeks) return 'race';
  if (week > totalWeeks - taperWeeks) return 'taper';
  if (week <= Math.ceil(totalWeeks * 0.35)) return 'base';
  return 'build';
}

interface WeekRunsArgs {
  phase: PlanWeek['phase'];
  weeklyMileage: number;
  daysPerWeek: number;
  goalDistance: RaceDistance;
  isRaceWeek: boolean;
}

function buildWeekRuns({
  phase,
  weeklyMileage,
  daysPerWeek,
  goalDistance,
  isRaceWeek,
}: WeekRunsArgs): PlannedRun[] {
  const days = Math.max(3, Math.min(6, daysPerWeek));
  const runs: PlannedRun[] = new Array(7)
    .fill(null)
    .map((_, i) => ({ dayIndex: i, type: 'rest' as RunType, distance: 0, description: 'Rest day' }));

  if (isRaceWeek) {
    runs[5] = {
      dayIndex: 5,
      type: 'race',
      distance: RACE_DISTANCE_MILES[goalDistance],
      description: `Race day! Goal: ${goalDistance.toUpperCase()}`,
    };
    // A couple of short shakeout runs earlier in race week.
    runs[1] = { dayIndex: 1, type: 'easy', distance: 2, description: 'Easy shakeout run' };
    runs[3] = { dayIndex: 3, type: 'easy', distance: 2, description: 'Easy shakeout run' };
    return runs;
  }

  // Long run is always Saturday (index 5), roughly 30-40% of weekly mileage.
  const longRunPct = phase === 'base' ? 0.3 : 0.35;
  const longRun = Math.round(weeklyMileage * longRunPct);
  runs[5] = {
    dayIndex: 5,
    type: 'long',
    distance: longRun,
    description: `Long run — steady, conversational pace`,
  };

  const remainingMileage = weeklyMileage - longRun;
  const remainingRunDays = days - 1; // minus the long run

  if (remainingRunDays <= 0) {
    return runs;
  }

  // Schedule: Tue = quality (tempo/intervals), Wed/Thu/Fri/Mon = easy,
  // depending on how many days per week are available.
  const qualitySlot = phase === 'base' ? null : 1; // Tuesday, once out of base phase
  const easyDayIndices = [0, 2, 3, 4].slice(0, remainingRunDays - (qualitySlot !== null ? 1 : 0));

  let mileageLeft = remainingMileage;

  if (qualitySlot !== null) {
    const qualityType: RunType = phase === 'peak' || phase === 'build' ? 'tempo' : 'intervals';
    const qualityDistance = Math.max(3, Math.round(weeklyMileage * 0.15));
    runs[qualitySlot] = {
      dayIndex: qualitySlot,
      type: qualityType,
      distance: qualityDistance,
      description:
        qualityType === 'tempo'
          ? 'Tempo run — comfortably hard, sustained effort'
          : 'Interval workout — short hard reps with recovery jogs',
    };
    mileageLeft -= qualityDistance;
  }

  const perEasyDay = easyDayIndices.length > 0 ? Math.max(2, mileageLeft / easyDayIndices.length) : 0;
  for (const idx of easyDayIndices) {
    runs[idx] = {
      dayIndex: idx,
      type: 'easy',
      distance: Math.round(perEasyDay * 10) / 10,
      description: 'Easy run — relaxed, conversational pace',
    };
  }

  return runs;
}
