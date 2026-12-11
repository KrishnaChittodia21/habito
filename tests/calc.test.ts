import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../src/lib/calc.ts';

const near = (a: number, b: number, tol = 0.05) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b}`);
const man = { sex: 'male' as const, weightKg: 88, heightCm: 175, ageYears: 30 };

test('BMI is weight over height squared', () => near(c.bmi(88, 175), 28.73, 0.01));

test('Mifflin-St Jeor BMR for both sexes', () => {
  near(c.bmr(man), 1828.75);
  near(c.bmr({ ...man, sex: 'female' }), 1662.75);
});

test('TDEE applies the activity multiplier', () => near(c.tdee(1828.75, 'light'), 2514.53, 0.01));

test('calorie target: 0.45 kg/week loss is a ~495 kcal deficit', () => {
  const t = c.calorieTarget({ tdeeKcal: 2514.53, bmrKcal: 1828.75, sex: 'male', weightKg: 88, goal: 'lose', rateKgPerWeek: 0.45 });
  assert.equal(t.kcal, 2020);
  assert.equal(t.delta, -495);
  assert.deepEqual(t.adjustments, []);
});

test('calorie target caps an unsafe loss rate at 1% of body weight', () => {
  const veryActive = c.tdee(1828.75, 'very');
  const t = c.calorieTarget({ tdeeKcal: veryActive, bmrKcal: 1828.75, sex: 'male', weightKg: 88, goal: 'lose', rateKgPerWeek: 1.5 });
  near(t.rateKgPerWeek, -0.88, 0.001);
  assert.equal(t.adjustments.length, 1);
});

test('when the capped rate would still go under BMR, BMR wins and the rate slows', () => {
  const t = c.calorieTarget({ tdeeKcal: 2514.53, bmrKcal: 1828.75, sex: 'male', weightKg: 88, goal: 'lose', rateKgPerWeek: 1.5 });
  assert.equal(t.kcal, 1830);
  assert.equal(t.adjustments.length, 2);
  near(t.rateKgPerWeek, -0.623, 0.001);
});

test('calorie target never goes below BMR or the sex floor', () => {
  const b = c.bmr({ sex: 'female', weightKg: 50, heightCm: 160, ageYears: 30 }); // 1189
  const t = c.calorieTarget({ tdeeKcal: c.tdee(b, 'sedentary'), bmrKcal: b, sex: 'female', weightKg: 50, goal: 'lose', rateKgPerWeek: 0.5 });
  assert.equal(t.kcal, 1200);
  assert.ok(t.adjustments.some((a) => a.includes('1200')));
  assert.ok(t.rateKgPerWeek < 0 && t.rateKgPerWeek > -0.5);
});

test('maintain and recomp plan no deficit', () => {
  for (const goal of ['maintain', 'recomp'] as const) {
    const t = c.calorieTarget({ tdeeKcal: 2500, bmrKcal: 1800, sex: 'male', weightKg: 80, goal, rateKgPerWeek: 0.5 });
    assert.equal(t.kcal, 2500);
    assert.equal(t.delta, 0);
  }
});

test('lean gain is capped at 0.5% of body weight per week', () => {
  const t = c.calorieTarget({ tdeeKcal: 2500, bmrKcal: 1700, sex: 'male', weightKg: 70, goal: 'gain', rateKgPerWeek: 1 });
  near(t.rateKgPerWeek, 0.35, 0.001);
  assert.ok(t.kcal > 2500);
});

test('macros add back up to the calorie target', () => {
  const m = c.macros({ kcal: 2020, weightKg: 88, goal: 'lose' });
  assert.deepEqual(m, { proteinG: 140, carbsG: 239, fatG: 56, fibreG: 28 });
  near(m.proteinG * 4 + m.carbsG * 4 + m.fatG * 9, 2020, 6);
});

test('fat never drops under 0.6 g/kg', () => {
  const m = c.macros({ kcal: 1500, weightKg: 110, goal: 'lose' });
  assert.equal(m.fatG, 66);
});

test('water is 35 ml/kg rounded to 100 ml', () => assert.equal(c.waterMl(88), 3100));

test('US Navy body fat, male and female', () => {
  near(c.navyBodyFat({ sex: 'male', heightCm: 175, neckCm: 40, waistCm: 98 })!, 24.74);
  near(c.navyBodyFat({ sex: 'male', heightCm: 175, neckCm: 39.5, waistCm: 94.5 })!, 22.75);
  const f = c.navyBodyFat({ sex: 'female', heightCm: 165, neckCm: 33, waistCm: 80, hipCm: 100 })!;
  assert.ok(f > 30 && f < 36, String(f));
  assert.equal(c.navyBodyFat({ sex: 'female', heightCm: 165, neckCm: 33, waistCm: 80 }), null);
  assert.equal(c.navyBodyFat({ sex: 'male', heightCm: 175, neckCm: 40, waistCm: 39 }), null);
});

test('waist-to-height and composition', () => {
  near(c.waistToHeight(98, 175), 0.56, 0.001);
  const comp = c.composition(88, 24.7);
  near(comp.fatKg, 21.74, 0.01);
  near(comp.leanKg, 66.26, 0.01);
});

test('activity energy is net of resting energy', () => {
  near(c.activityKcal({ met: 3.5, weightKg: 84.4, minutes: 25 }), 87.92, 0.01);
  assert.equal(c.activityKcal({ met: 0.9, weightKg: 80, minutes: 30 }), 0);
});

test('steps target never drops below 10,000', () => {
  assert.equal(c.stepsTarget(), 10_000);
  assert.equal(c.stepsTarget(6000), 10_000);
  assert.equal(c.stepsTarget(12_000), 12_000);
});

test('date helpers cross month and year boundaries', () => {
  assert.equal(c.addDays('2026-12-25', 10), '2027-01-04');
  assert.equal(c.daysBetween('2026-10-01', '2026-12-10'), 70);
  assert.equal(c.addDays('2028-02-28', 1), '2028-02-29');
});

test('weight trend is the least-squares slope per week', () => {
  const pts = Array.from({ length: 11 }, (_, i) => ({ date: c.addDays('2026-10-01', i * 7), kg: 88 - 0.4 * i }));
  near(c.weightTrend(pts)!, -0.4, 1e-9);
  assert.equal(c.weightTrend(pts.slice(0, 1)), null);
  assert.equal(c.weightTrend([{ date: '2026-10-01', kg: 88 }, { date: '2026-10-03', kg: 87 }]), null);
});

test('moving average uses a trailing 7-day window', () => {
  const pts = [80, 81, 82, 83, 84, 85, 86, 87].map((kg, i) => ({ date: c.addDays('2026-10-01', i), kg }));
  const ma = c.movingAverage(pts);
  assert.equal(ma[0].kg, 80);
  assert.equal(ma[7].kg, 84); // mean of 81..87
});

test('ETA moves with the observed rate and gives a range', () => {
  const e = c.eta({ fromDate: '2026-12-10', currentKg: 84.6, targetKg: 76, rateKgPerWeek: -0.34 })!;
  assert.equal(e.date, '2027-06-05');
  assert.ok(e.earliest < e.date && e.date < e.latest);
  assert.equal(c.eta({ fromDate: '2026-12-10', currentKg: 84.6, targetKg: 76, rateKgPerWeek: 0.1 }), null);
  assert.equal(c.eta({ fromDate: '2026-12-10', currentKg: 84.6, targetKg: 76, rateKgPerWeek: 0 }), null);
  assert.equal(c.eta({ fromDate: '2026-12-10', currentKg: 76, targetKg: 76, rateKgPerWeek: -0.3 })!.weeks, 0);
});

test('weekly plan ends exactly on the target', () => {
  const plan = c.weeklyPlan({ startDate: '2026-10-01', startKg: 88, targetKg: 76, rateKgPerWeek: -0.45 });
  assert.equal(plan.at(-1)!.kg, 76);
  assert.equal(plan.length, 28); // 26.7 weeks → week 27 hits target, plus the start point
  assert.equal(plan[1].kg, 87.55);
  const gain = c.weeklyPlan({ startDate: '2026-10-01', startKg: 60, targetKg: 62, rateKgPerWeek: 0.25 });
  assert.equal(gain.at(-1)!.kg, 62);
});
