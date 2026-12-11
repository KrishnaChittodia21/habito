import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays } from '../src/lib/calc.ts';
import type { Profile } from '../src/lib/db.ts';
import { FOODS } from '../src/lib/foods.ts';
import * as m from '../src/lib/meals.ts';

const base: Profile = {
  id: 'me', name: 'Sample', sex: 'male', birthDate: '1996-06-15', heightCm: 175, activity: 'light',
  experience: 'intermediate', goal: 'lose', focus: [], startDate: '2026-10-01', startKg: 88, targetKg: 76,
  rateKgPerWeek: 0.5, stepsTarget: 10_000,
  diet: { week: ['nonveg', 'veg', 'nonveg', 'nonveg', 'nonveg', 'veg', 'nonveg'], eggs: true, dairy: true, chicken: true, fish: true,
    mutton: false, allergies: [], dislikes: [], cuisine: ['North Indian'], mealsPerDay: 5 },
  training: { daysPerWeek: 4, minutesPerSession: 60, gym: true, home: false, equipment: [], focusAreas: [], limitations: '' },
  createdAt: '2026-10-01T08:00:00Z',
};
const target = { kcal: 1965, proteinG: 140 };
const MON = '2026-12-07', TUE = '2026-12-08';
const ids = (p: m.DayMealPlan) => p.meals.flatMap((x) => x.items.map((i) => i.food));
const withDiet = (d: Partial<Profile['diet']>): Profile => ({ ...base, diet: { ...base.diet, ...d } });
const fourWeeks = Array.from({ length: 28 }, (_, i) => addDays(MON, i));

test('every food is internally consistent: kcal ≈ 4P + 4C + 9F (catches typos in the dataset)', () => {
  for (const f of FOODS) {
    const atwater = 4 * f.proteinG + 4 * f.carbsG + 9 * f.fatG;
    assert.ok(Math.abs(atwater - f.kcal) / f.kcal < 0.12, `${f.id}: ${f.kcal} kcal vs ${atwater.toFixed(0)} from macros`);
    assert.ok(f.fibreG <= f.carbsG + 2, `${f.id}: fibre above carbs`);
  }
  assert.equal(new Set(FOODS.map((f) => f.id)).size, FOODS.length, 'ids are unique');
});

test('weekdays follow the food week, and a single-day override wins', () => {
  assert.equal(m.weekdayIndex(MON), 0);
  assert.equal(m.dietFor(base, MON), 'nonveg');
  assert.equal(m.dietFor(base, TUE), 'veg');
  assert.equal(m.dietFor(base, MON, 'veg'), 'veg');
});

test('veg days never contain meat or fish, over four weeks of plans', () => {
  for (const d of fourWeeks) {
    const p = m.planDay(base, d, target);
    if (p.diet === 'veg') for (const f of ids(p)) assert.ok(f.diet === 'veg' || f.diet === 'egg', `${d}: ${f.id}`);
  }
});

test('eggs, dairy, chicken, fish and mutton switches are respected', () => {
  const strict = withDiet({ eggs: false, dairy: false, fish: false, week: Array(7).fill('nonveg') as Profile['diet']['week'] });
  for (const d of fourWeeks)
    for (const f of ids(m.planDay(strict, d, target))) {
      assert.ok(!['egg', 'fish', 'mutton'].includes(f.diet), `${d}: ${f.id}`);
      assert.ok(!f.contains.includes('milk'), `${d}: ${f.id} has dairy`);
    }
});

test('allergies and dislikes are never planned, matched by name, other names and allergen', () => {
  const p = withDiet({ allergies: ['Peanuts', 'gluten'], dislikes: ['okra', 'paneer'] });
  for (const d of fourWeeks)
    for (const f of ids(m.planDay(p, d, target))) {
      assert.ok(!f.contains.includes('peanut') && !f.contains.includes('gluten'), `${d}: ${f.id}`);
      assert.notEqual(f.id, 'bhindi');
      assert.ok(!f.contains.includes('milk') || !/paneer/i.test(f.name), `${d}: ${f.id}`);
    }
  assert.equal(m.allowed(FOODS.find((f) => f.id === 'roti')!, m.rulesFor(p, 'veg')), false);
});

test('plans land close to the calorie target and keep protein up on non-veg days', () => {
  for (const d of fourWeeks) {
    const p = m.planDay(base, d, target);
    assert.ok(Math.abs(p.kcal - target.kcal) / target.kcal < 0.1, `${d}: ${p.kcal} kcal`);
    if (p.diet === 'nonveg') assert.ok(p.proteinG >= target.proteinG * 0.8, `${d}: ${p.proteinG} g protein`);
    assert.equal(p.meals.length, 5);
    for (const meal of p.meals) assert.ok(meal.items.length > 0, `${d} ${meal.slot} is empty`);
  }
});

test('lunch and dinner do not repeat the same dish', () => {
  for (const d of fourWeeks) {
    const p = m.planDay(base, d, target);
    const main = (s: string) => p.meals.find((x) => x.slot === s)!.items.filter((i) => ['protein', 'veg', 'meal'].includes(i.food.role)).map((i) => i.food.id);
    assert.deepEqual(main('lunch').filter((id) => main('dinner').includes(id)), [], d);
  }
});

test('plans are stable for a date, and a swap changes only that meal', () => {
  assert.deepEqual(m.planDay(base, MON, target), m.planDay(base, MON, target));
  const a = m.planDay(base, MON, target), b = m.planDay(base, MON, target, { swaps: { breakfast: 1 } });
  assert.notDeepEqual(a.meals[0].items, b.meals[0].items);
  assert.deepEqual(a.meals.find((x) => x.slot === 'lunch'), b.meals.find((x) => x.slot === 'lunch'));
});

test('meals per day sets the slots', () => {
  assert.deepEqual(m.planDay(withDiet({ mealsPerDay: 3 }), MON, target).meals.map((x) => x.slot), ['breakfast', 'lunch', 'dinner']);
  assert.equal(m.planDay(withDiet({ mealsPerDay: 7 }), MON, target).meals.length, 7);
});

test('a log row copies scaled nutrition', () => {
  const roti = FOODS.find((f) => f.id === 'roti')!;
  assert.deepEqual(m.logRow(MON, 'lunch', roti, 2), {
    date: MON, slot: 'lunch', foodId: 'roti', name: 'Roti', servings: 2, planned: false, kcal: 190, proteinG: 6.4, carbsG: 38, fatG: 1, fibreG: 6.6,
  });
});
