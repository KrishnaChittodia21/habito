import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, MIN_KCAL } from '../src/lib/calc.ts';
import type { Profile } from '../src/lib/db.ts';
import * as ev from '../src/lib/events.ts';
import { dayTarget, dailyTargets, girthFor } from '../src/lib/plan.ts';

const base: Profile = {
  id: 'me', name: 'Sample', sex: 'male', birthDate: '1996-06-15', heightCm: 175, activity: 'light',
  experience: 'intermediate', goal: 'lose', focus: [], startDate: '2026-10-01', startKg: 88, targetKg: 76,
  rateKgPerWeek: 0.5, stepsTarget: 10_000,
  diet: { week: ['nonveg', 'veg', 'nonveg', 'nonveg', 'nonveg', 'veg', 'nonveg'], eggs: true, dairy: true, chicken: true, fish: true,
    mutton: false, allergies: [], dislikes: [], cuisine: [], mealsPerDay: 5 },
  training: { daysPerWeek: 4, minutesPerSession: 60, gym: true, home: false, equipment: [], focusAreas: [], limitations: '' },
  createdAt: '2026-10-01T08:00:00Z',
};
const wedding: ev.PlanEvent = { date: '2026-12-19', name: 'Wedding', type: 'wedding', extraKcal: 1200, createdOn: '2026-12-11' };
const day = { kcal: 2500, tdee: 2800, floor: 1500 }; // plenty of room

test('an event is paid for over up to 3 days before and 2 after, skipping other events', () => {
  assert.deepEqual(ev.windowDays(wedding, [wedding]), ['2026-12-16', '2026-12-17', '2026-12-18', '2026-12-20', '2026-12-21']);
  const late = { ...wedding, createdOn: '2026-12-18' };
  assert.deepEqual(ev.windowDays(late, [late]), ['2026-12-18', '2026-12-20', '2026-12-21'], 'never before it was planned');
  const party = { ...wedding, date: '2026-12-17', name: 'Party', type: 'party' as const, extraKcal: 700 };
  assert.ok(!ev.windowDays(wedding, [wedding, party]).includes('2026-12-17'));
});

test('cuts are capped at 300 kcal a day and by room above the floor; the rest is reported', () => {
  assert.deepEqual(ev.eventCover(wedding, [wedding], 1000), { days: ev.windowDays(wedding, [wedding]), perDay: 240, covered: 1200, uncovered: 0 });
  const big = { ...wedding, extraKcal: 2500 };
  assert.equal(ev.eventCover(big, [big], 1000).perDay, ev.MAX_CUT);
  assert.equal(ev.eventCover(big, [big], 1000).uncovered, 1000);
  const tight = ev.eventCover(wedding, [wedding], 136);
  assert.equal(tight.perDay, 136);
  assert.equal(tight.uncovered, 1200 - 136 * 5);
  assert.equal(ev.delayDays(tight.uncovered, 550), 1);
});

test('day adjustments: extra on the day, cuts around it, a note the morning after', () => {
  assert.equal(ev.eventAdjustment([wedding], '2026-12-19', day).delta, 1200);
  assert.equal(ev.eventAdjustment([wedding], '2026-12-18', day).delta, -240);
  assert.equal(ev.eventAdjustment([wedding], '2026-12-15', day).delta, 0);
  const after = ev.eventAdjustment([wedding], '2026-12-20', day);
  assert.equal(after.after?.name, 'Wedding');
  assert.ok(after.notes.some((n) => n.includes('water and salt')));
});

test('trips eat at maintenance and are never used to pay for events', () => {
  const trip: ev.PlanEvent = { date: '2026-12-24', endDate: '2026-12-28', name: 'Goa', type: 'trip', extraKcal: 0, createdOn: '2026-12-11' };
  const a = ev.eventAdjustment([trip], '2026-12-26', day);
  assert.equal(a.delta, 300);
  assert.equal(a.trip?.name, 'Goa');
  const nye = { ...wedding, date: '2026-12-29', name: 'New Year', createdOn: '2026-12-11' };
  assert.ok(!ev.windowDays(nye, [trip, nye]).some((d) => d <= '2026-12-28'));
  assert.equal(ev.tripDays(trip), 5);
});

test('the calorie floor holds every day, even with events stacked', () => {
  const events: ev.PlanEvent[] = [
    wedding,
    { ...wedding, date: '2026-12-21', name: 'Reception', extraKcal: 1500 },
    { ...wedding, date: '2026-12-23', name: 'Party', type: 'party', extraKcal: 700 },
  ];
  const t0 = dailyTargets(base, 88, '2026-12-15');
  const floor = Math.max(t0.bmr, MIN_KCAL.male);
  for (let i = 0; i < 14; i++) {
    const d = addDays('2026-12-12', i);
    const t = dayTarget(base, 88, d, { activities: [], trained: false, events });
    assert.ok(t.kcal >= floor, `${d}: ${t.kcal} < ${floor}`);
  }
  // training on a cut day still adds its allowance on top
  const t = dayTarget(base, 88, '2026-12-18', { activities: [{ kcal: 300 }], trained: false, events: [wedding] });
  assert.equal(t.allowance, 150);
});

test('tape measurements shape the hologram relative to height, clamped', () => {
  assert.deepEqual(girthFor(175, { date: '2026-12-01', cm: { waist: 82.25, chest: 300 } }), { chest: 1.4, waist: 1 });
  assert.deepEqual(girthFor(175, { date: '2026-12-01', cm: { abdomen: 90 } }), { waist: 1.094 });
  assert.deepEqual(girthFor(175, null), {});
});
