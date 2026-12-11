import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays } from '../src/lib/calc.ts';
import type { Profile } from '../src/lib/db.ts';
import * as plan from '../src/lib/plan.ts';

const profile: Profile = {
  id: 'me', name: 'Sample', sex: 'male', birthDate: '1996-06-15', heightCm: 175, activity: 'light',
  experience: 'intermediate', goal: 'lose', focus: ['fat loss'], startDate: '2026-10-01', startKg: 88, targetKg: 76,
  rateKgPerWeek: 0.45, stepsTarget: 8000,
  diet: { week: ['nonveg', 'veg', 'nonveg', 'nonveg', 'nonveg', 'veg', 'nonveg'], eggs: true, dairy: true, chicken: true, fish: true,
    mutton: false, allergies: [], dislikes: ['karela'], cuisine: ['North Indian'], mealsPerDay: 5 },
  training: { daysPerWeek: 4, minutesPerSession: 60, gym: true, home: false, equipment: [], focusAreas: [], limitations: '' },
  createdAt: '2026-10-01T08:00:00Z',
};

test('age counts the birthday only once it has passed', () => {
  assert.equal(plan.ageOn('1996-06-15', '2026-06-14'), 29);
  assert.equal(plan.ageOn('1996-06-15', '2026-06-15'), 30);
  assert.equal(plan.ageOn('2000-02-29', '2027-02-28'), 26);
});

test('daily targets come from the engine, with a 10k step floor', () => {
  const t = plan.dailyTargets(profile, 88, '2026-10-01');
  assert.equal(t.bmr, 1829);
  assert.equal(t.kcal, 2020);
  assert.equal(t.macros.proteinG, 140);
  assert.equal(t.waterMl, 3100);
  assert.equal(t.steps, 10_000); // asked for 8,000
});

test('current weight is the latest weigh-in on or before the date, else the start', () => {
  const w = [{ date: '2026-12-09', kg: 84.8 }, { date: '2026-12-10', kg: 84.4 }, { date: '2026-12-12', kg: 84.0 }];
  assert.deepEqual(plan.currentWeight(profile, w, '2026-12-10'), { kg: 84.4, measured: true, date: '2026-12-10' });
  assert.deepEqual(plan.currentWeight(profile, [], '2026-12-10'), { kg: 88, measured: false, date: '2026-10-01' });
});

test('journey: plan line, observed rate and a projected ETA that moves with the data', () => {
  // weekly weigh-ins losing 0.35 kg/week
  const w = Array.from({ length: 11 }, (_, i) => ({ date: addDays('2026-10-01', i * 7), kg: +(88 - 0.35 * i).toFixed(2) }));
  const j = plan.journey(profile, w, '2026-12-10');
  assert.equal(j.plan[0].kg, 88);
  assert.equal(j.plan.at(-1)!.kg, 76);
  assert.ok(Math.abs(j.observedRate! + 0.35) < 1e-9);
  assert.ok(j.projectedEta && j.planEta && j.projectedEta.date > j.planEta.date, 'slower than plan → later date');
  assert.ok(j.changeKg < 0 && j.remainingKg < 0);
});

test('journey has no projection until there is enough data', () => {
  const j = plan.journey(profile, [{ date: '2026-12-10', kg: 84.4 }], '2026-12-10');
  assert.equal(j.observedRate, null);
  assert.equal(j.projectedEta, null);
  assert.ok(j.planEta);
});

test('body estimate prefers a measured body-fat value and labels it', () => {
  const m = { date: '2026-12-01', cm: { waist: 94.5, neck: 39.5 } };
  const est = plan.bodyEstimate(profile, m, 85);
  assert.equal(est.measured, false);
  assert.ok(Math.abs(est.bodyFatPct! - 22.75) < 0.05);
  const meas = plan.bodyEstimate(profile, { ...m, bodyFatPct: 21 }, 85);
  assert.equal(meas.measured, true);
  assert.equal(meas.bodyFatPct, 21);
  assert.equal(plan.bodyEstimate(profile, { date: '2026-12-01', cm: {} }, 85).bodyFatPct, null);
});
