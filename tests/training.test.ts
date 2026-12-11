import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Profile } from '../src/lib/db.ts';
import { EXERCISES } from '../src/lib/exercises.ts';
import { dailyTargets } from '../src/lib/plan.ts';
import * as t from '../src/lib/training.ts';

const base: Profile = {
  id: 'me', name: 'Sample', sex: 'male', birthDate: '1996-06-15', heightCm: 175, activity: 'light',
  experience: 'intermediate', goal: 'lose', focus: [], startDate: '2026-10-01', startKg: 88, targetKg: 76,
  rateKgPerWeek: 0.5, stepsTarget: 10_000,
  diet: { week: ['nonveg', 'veg', 'nonveg', 'nonveg', 'nonveg', 'veg', 'nonveg'], eggs: true, dairy: true, chicken: true, fish: true,
    mutton: false, allergies: [], dislikes: [], cuisine: [], mealsPerDay: 5 },
  training: { daysPerWeek: 4, minutesPerSession: 60, gym: true, home: false, equipment: [], focusAreas: [], limitations: '' },
  createdAt: '2026-10-01T08:00:00Z',
};
const train = (o: Partial<Profile['training']>, p: Partial<Profile> = {}): Profile => ({ ...base, ...p, training: { ...base.training, ...o } });
const MON = '2026-12-07';
const sessions = (p: Profile) => t.trainingWeek(p, MON).filter((d) => d.session).map((d) => d.session!);
const all = (p: Profile) => sessions(p).flatMap((s) => s.items.map((i) => i.exercise));

test('exercise library: unique ids, cues and mistakes for every move', () => {
  assert.equal(new Set(EXERCISES.map((e) => e.id)).size, EXERCISES.length);
  for (const e of EXERCISES) assert.ok(e.cues.length >= 3 && e.mistakes.length >= 2, e.id);
});

test('the week has exactly as many sessions as training days, never two days in a row for 3 or fewer', () => {
  for (let n = 1; n <= 7; n++) {
    const week = t.trainingWeek(train({ daysPerWeek: n }), MON);
    assert.equal(week.length, 7);
    assert.equal(week.filter((d) => d.kind === 'train').length, Math.min(n, 6), `${n} days`);
    if (n === 7) assert.equal(week.filter((d) => d.kind === 'recovery').length, 1);
    if (n <= 3) week.forEach((d, i) => assert.ok(!(d.kind === 'train' && week[i + 1]?.kind === 'train'), `${n} days: back to back`));
  }
  assert.deepEqual(sessions(base).map((s) => s.name), ['Upper A', 'Lower A', 'Upper B', 'Lower B']);
});

test('session length follows the time available', () => {
  assert.equal(sessions(train({ minutesPerSession: 30 }))[0].items.length, 4);
  assert.equal(sessions(train({ minutesPerSession: 60 }))[0].items.length, 6);
  assert.equal(sessions(train({ minutesPerSession: 90 }))[0].items.length, 8);
});

test('home training only uses listed equipment and no bench', () => {
  const home = train({ gym: false, home: true, equipment: ['Dumbbells'] });
  for (const e of all(home)) {
    assert.ok(e.needs.length === 0 || e.needs.includes('dumbbell'), e.id);
    assert.ok(!e.bench, `${e.id} needs a bench`);
  }
  for (const e of all(train({ gym: false, home: true, equipment: [] }))) assert.deepEqual(e.needs, [], e.id);
});

test('limitations remove risky moves and say what was left out', () => {
  const p = train({ limitations: 'Lower-back pain and a dodgy left knee' });
  assert.deepEqual(t.limitationsFrom(p.training.limitations), ['knee', 'back']);
  for (const e of all(p)) assert.ok(!e.avoid.includes('knee') && !e.avoid.includes('back'), e.id);
  const sh = sessions(train({ limitations: 'shoulder impingement', gym: false, home: true, equipment: [] }));
  assert.ok(sh.some((s) => s.skipped.some((x) => x.pattern === 'push-v' && x.reason.includes('shoulder'))));
});

test('beginners get beginner moves; the A and B sessions differ', () => {
  for (const e of all({ ...base, experience: 'beginner' })) assert.equal(e.level, 1, e.id);
  const [a, , b] = sessions(base);
  assert.notDeepEqual(a.items.map((i) => i.exercise.id), b.items.map((i) => i.exercise.id));
});

test('focus areas survive a short session', () => {
  const s = sessions(train({ minutesPerSession: 30, focusAreas: ['Arms'] }))[0];
  assert.ok(s.items.some((i) => i.exercise.pattern === 'curl' || i.exercise.pattern === 'triceps'), s.items.map((i) => i.exercise.id).join());
});

test('rep schemes: strength focus is heavier, timed moves are in seconds', () => {
  const squat = EXERCISES.find((e) => e.id === 'back-squat')!;
  assert.deepEqual(t.prescribe(squat, { ...base, focus: ['Strength'] }).reps, [4, 6]);
  assert.deepEqual(t.prescribe(squat, base).reps, [6, 10]);
  assert.equal(t.prescribe(EXERCISES.find((e) => e.id === 'plank')!, base).unit, 'sec');
});

test('progression suggests more weight only when every set hit the top of the range', () => {
  const rx = t.prescribe(EXERCISES.find((e) => e.id === 'db-row')!, base); // 6–10
  assert.match(t.progression([{ reps: 10, kg: 20 }, { reps: 10, kg: 20 }, { reps: 10, kg: 20 }], rx)!, /22\.5 kg/);
  assert.equal(t.progression([{ reps: 10, kg: 20 }, { reps: 8, kg: 20 }], rx), null);
});

test('activity allowance: net burn, half of it, walking never added', () => {
  // cycling 30 min at 88 kg: (6.8 − 1) × 88 × 0.5 = 255 kcal net; 60 min lifting: 2.5 × 88 = 220
  assert.equal(t.netKcal(t.metOf('cycling'), 88, 30), 255);
  assert.equal(t.activityAllowance({ kg: 88, activities: [{ kcal: 255 }], strengthMinutes: 60 }), 240);
  assert.equal(t.activityAllowance({ kg: 88, activities: [], strengthMinutes: 0 }), 0);
  assert.ok(!t.ACTIVITIES.some((a) => /walk/i.test(a.name)));
  const day = dailyTargets(base, 88, MON, 240);
  assert.equal(day.kcal, 1965 + 240);
  assert.equal(day.activityKcal, 240);
});

test('cardio alternatives burn the same net calories, shortest first', () => {
  const alts = t.alternatives(255, 88, 'cycling');
  assert.ok(!alts.some((a) => a.id === 'cycling'));
  assert.equal(alts[0].id, 'skipping');
  for (const a of alts) assert.ok(t.netKcal(a.met, 88, a.minutes) >= 255, a.id);
  assert.ok(alts.every((a, i) => i === 0 || alts[i - 1].minutes <= a.minutes));
  assert.equal(t.stepsKcal(4000, 88), Math.round(2.5 * 88 * (40 / 60)));
});
