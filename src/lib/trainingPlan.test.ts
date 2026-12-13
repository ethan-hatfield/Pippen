import { generateTrainingPlan } from './trainingPlan';

describe('generateTrainingPlan', () => {
  it('builds a 16-week marathon plan that ramps, peaks, and tapers', () => {
    const plan = generateTrainingPlan({
      goalDistance: 'full',
      startDate: '2027-01-04',
      raceDate: '2027-04-26', // ~16 weeks out
      currentWeeklyMileage: 20,
      longestRecentRun: 8,
      daysPerWeek: 5,
      experience: 'intermediate',
    });

    expect(plan.totalWeeks).toBeGreaterThanOrEqual(12);

    const lastWeek = plan.weeks[plan.weeks.length - 1];
    expect(lastWeek.phase).toBe('race');
    const raceRun = lastWeek.runs.find((r) => r.type === 'race');
    expect(raceRun?.distance).toBeCloseTo(26.2, 1);

    // Mileage should generally trend up through the base/build phases.
    const buildWeeks = plan.weeks.filter((w) => w.phase === 'build');
    expect(buildWeeks.length).toBeGreaterThan(0);

    // No week should spike more than ~15% over the prior week (10% rule +
    // some slack for rounding/cutback recovery).
    for (let i = 1; i < plan.weeks.length - 1; i++) {
      const prev = plan.weeks[i - 1].totalMileage;
      const curr = plan.weeks[i].totalMileage;
      if (prev > 0) {
        expect(curr).toBeLessThanOrEqual(prev * 1.16);
      }
    }
  });

  it('rejects a timeline too short for the goal distance', () => {
    expect(() =>
      generateTrainingPlan({
        goalDistance: 'full',
        startDate: '2027-01-01',
        raceDate: '2027-01-22', // 3 weeks — way too short for a marathon
        currentWeeklyMileage: 15,
        longestRecentRun: 6,
        daysPerWeek: 4,
        experience: 'beginner',
      })
    ).toThrow(/needs at least/);
  });

  it('produces a sensible short 5k plan', () => {
    const plan = generateTrainingPlan({
      goalDistance: '5k',
      startDate: '2027-01-04',
      raceDate: '2027-02-01', // 4 weeks
      currentWeeklyMileage: 10,
      longestRecentRun: 4,
      daysPerWeek: 4,
      experience: 'beginner',
    });

    expect(plan.totalWeeks).toBe(4);
    expect(plan.weeks[plan.weeks.length - 1].phase).toBe('race');
  });

  it('respects daysPerWeek by leaving the rest of the week as rest days', () => {
    const plan = generateTrainingPlan({
      goalDistance: '10k',
      startDate: '2027-01-04',
      raceDate: '2027-03-01',
      currentWeeklyMileage: 12,
      longestRecentRun: 5,
      daysPerWeek: 3,
      experience: 'beginner',
    });

    const midWeek = plan.weeks[2];
    const restDays = midWeek.runs.filter((r) => r.type === 'rest').length;
    expect(restDays).toBeGreaterThanOrEqual(4);
  });
});
