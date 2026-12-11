import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays } from '../src/lib/calc.ts';
import type { FoodLog, Profile, SetLog } from '../src/lib/db.ts';
import { achievements, streak, weeklyHistory, weekReview } from '../src/lib/review.ts';
import { swapOptions, trainingWeek, withSwaps } from '../src/lib/training.ts';

const W = '2026-12-07'; // a Monday
const food = (date: string, kcal: number, proteinG: number): FoodLog => ({ date, slot: 'lunch', name: 'x', servings: 1, kcal, proteinG, carbsG: 0, fatG: 0, fibreG: 0 });
const set = (date: string, kg = 20, reps = 10): SetLog => ({ date, exerciseId: 'goblet-squat', set: 1, reps, kg });
const targets = Object.fromEntries(Array.from({ length: 7 }, (_, i) => [addDays(W, i), { kcal: 2000, proteinG: 140 }]));

test('week review counts what happened this week only, up to today', () => {
  const r = weekReview({
    weekStart: W, today: '2026-12-13', stepsTarget: 10_000, plannedTraining: [W, '2026-12-08', '2026-12-10', '2026-12-11'], targets,
    dayLogs: [10_500, 12_000, 8_000, 11_000, 10_000, 4_000].map((steps, i) => ({ date: addDays(W, i), steps })).concat({ date: '2026-12-01', steps: 20_000 }),
    foodLogs: [food(W, 1950, 150), food('2026-12-08', 2100, 145), food('2026-12-09', 2600, 90), food('2026-12-10', 1980, 80), food('2026-12-10', 0, 50), food('2026-12-14', 3000, 0)],
    sets: [set(W), set(W), set('2026-12-08'), set('2026-12-12'), set('2026-12-01')],
    weighIns: [{ date: '2026-12-01', kg: 88 }, { date: '2026-12-03', kg: 87.6 }, { date: W, kg: 87.4 }, { date: '2026-12-10', kg: 87.0 }],
  });
  assert.equal(r.days, 7);
  assert.deepEqual(r.food, { daysLogged: 4, nearTarget: 3, proteinDays: 3, avgKcal: (1950 + 2100 + 2600 + 1980) / 4, avgTarget: 2000 });
  assert.equal(r.steps.hitDays, 4);
  assert.deepEqual(r.training, { planned: 4, done: 2, extra: 1, sets: 4, volumeKg: 800 });
  assert.ok(Math.abs(r.weight.change! - (87.2 - 87.8)) < 1e-9);
  assert.ok(r.next.some((n) => n.startsWith('2 of 4 sessions')));
  assert.ok(r.wins.some((w) => w.startsWith('Calories within 10%')));
});

test('mid-week, sessions still to come are not nagged about', () => {
  const r = weekReview({ weekStart: W, today: '2026-12-09', stepsTarget: 10_000, plannedTraining: [W, '2026-12-10'], targets, dayLogs: [], foodLogs: [], sets: [set(W)], weighIns: [] });
  assert.equal(r.days, 3);
  assert.equal(r.training.planned, 1);
  assert.ok(r.wins.some((w) => w.startsWith('Every planned session')));
  assert.equal(r.weight.change, null);
});

test('streaks: today unlogged does not break the run; the 7-day mark is dated', () => {
  const days = Array.from({ length: 8 }, (_, i) => addDays('2026-12-01', i)); // 1–8 Dec
  assert.deepEqual(streak(days, '2026-12-09'), { current: 8, best: 8, sevenOn: '2026-12-07' });
  assert.equal(streak(days, '2026-12-10').current, 0);
  assert.equal(streak(['2026-12-01', '2026-12-03'], '2026-12-03').best, 1);
});

test('achievements reward showing up, with the date each was earned', () => {
  const a = achievements({
    stepsTarget: 10_000, today: '2026-12-11', measurementDates: ['2026-11-15', '2026-11-30', '2026-12-11'],
    dayLogs: Array.from({ length: 12 }, (_, i) => ({ date: addDays('2026-11-30', i), steps: i % 2 ? 12_000 : 6_000 })),
    foodLogs: [], sets: [set('2026-12-02')], weighIns: [{ date: '2026-12-01', kg: 88 }],
  });
  const get = (id: string) => a.find((x) => x.id === id)!;
  assert.equal(get('first-weigh').earnedOn, '2026-12-01');
  assert.equal(get('measure-2').earnedOn, '2026-12-11', 'first December measurement');
  assert.deepEqual([get('steps-10').progress, get('steps-10').earnedOn], [6, null]);
  assert.equal(get('streak-7').earnedOn, '2026-12-06', 'steps logged every day from 30 Nov');
  assert.ok(!a.some((x) => /kg|lost|weight/i.test(x.title + x.detail)), 'no badge for weight change');
});

test('weekly history buckets the last N weeks, oldest first', () => {
  const h = weeklyHistory({ lastWeekStart: W, weeks: 3, sets: [set('2026-11-23'), set(W), set(W), set('2026-12-09')], dayLogs: [{ date: '2026-11-30', steps: 9000 }, { date: '2026-12-01', steps: 11000 }] });
  assert.deepEqual(h.map((w) => [w.weekStart, w.sets, w.trainingDays, w.avgSteps]), [['2026-11-23', 1, 1, null], ['2026-11-30', 0, 0, 10000], [W, 3, 2, null]]);
});

test('swaps keep the slot, respect injuries, and ignore unknown ids', () => {
  const p = { experience: 'intermediate', goal: 'lose', focus: [], training: { daysPerWeek: 3, minutesPerSession: 45, gym: true, home: false, equipment: [], focusAreas: [], limitations: 'bad knee' } } as unknown as Profile;
  const session = trainingWeek(p, W).find((d) => d.session)!.session!;
  const rx = session.items[0];
  const opts = swapOptions(p, rx, session);
  assert.ok(opts.length > 0 && opts.every((e) => e.pattern === rx.exercise.pattern && !e.avoid.includes('knee')));
  const swapped = withSwaps(p, session, { [rx.exercise.id]: opts[0].id });
  assert.equal(swapped.items[0].exercise.id, opts[0].id);
  assert.equal(swapped.items[0].planned, rx.exercise.id);
  assert.equal(withSwaps(p, session, { [rx.exercise.id]: 'no-such-move' }).items[0].exercise.id, rx.exercise.id);
});
