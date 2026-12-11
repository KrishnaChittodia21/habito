// Training engine: weekly split, what to do today, how hard, and calories from activity without double counting.
// Pure: pages pass logged data in.
import { activityKcal, addDays } from './calc.ts';
import type { Profile } from './db.ts';
import { EXERCISES, type Equip, type Exercise, type Limitation, type Pattern } from './exercises.ts';

// ---- the week

const SPLITS: Record<number, string[]> = {
  1: ['Full body A'],
  2: ['Full body A', 'Full body B'],
  3: ['Full body A', 'Full body B', 'Full body C'],
  4: ['Upper A', 'Lower A', 'Upper B', 'Lower B'],
  5: ['Upper', 'Lower', 'Push', 'Pull', 'Legs'],
  6: ['Push A', 'Pull A', 'Legs A', 'Push B', 'Pull B', 'Legs B'],
  7: ['Push A', 'Pull A', 'Legs A', 'Push B', 'Pull B', 'Legs B'],
};
/** Which weekdays (Mon = 0) get a session, spread so hard days rarely stack. */
const PLACEMENT: Record<number, number[]> = {
  1: [2], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5],
};
/** Patterns in priority order: big lifts first; time limits cut from the end. */
const TEMPLATE: Record<string, Pattern[]> = {
  'Full body': ['squat', 'push-h', 'pull-h', 'hinge', 'push-v', 'pull-v', 'lunge', 'core'],
  Upper: ['push-h', 'pull-h', 'push-v', 'pull-v', 'raise', 'curl', 'triceps', 'core'],
  Lower: ['squat', 'hinge', 'lunge', 'glute', 'calf', 'core'],
  Push: ['push-h', 'push-v', 'push-h', 'raise', 'triceps', 'core'],
  Pull: ['pull-v', 'pull-h', 'pull-h', 'raise', 'curl', 'core'],
  Legs: ['squat', 'hinge', 'lunge', 'glute', 'calf', 'core'],
};
const FOCUS: Record<string, Pattern[]> = {
  Chest: ['push-h'], Back: ['pull-h', 'pull-v'], Shoulders: ['push-v', 'raise'], Arms: ['curl', 'triceps'],
  Core: ['core'], Glutes: ['glute', 'hinge'], Legs: ['squat', 'lunge'],
};
const EQUIP: Record<string, Equip> = {
  Dumbbells: 'dumbbell', Barbell: 'barbell', Machines: 'machine', Cables: 'cable', 'Pull-up bar': 'pullup', 'Resistance bands': 'band', Kettlebell: 'kettlebell',
};
const ALL_EQUIP: Equip[] = ['dumbbell', 'barbell', 'machine', 'cable', 'pullup', 'band', 'kettlebell'];

export const PATTERN_LABEL: Record<Pattern, string> = {
  squat: 'squat', hinge: 'hip hinge', lunge: 'lunge', glute: 'glutes', calf: 'calves', 'push-h': 'chest press', 'push-v': 'overhead press',
  'pull-h': 'row', 'pull-v': 'pulldown', curl: 'biceps', triceps: 'triceps', raise: 'shoulder raise', core: 'core',
};

/** Limitations typed in onboarding, read as the body areas Habito protects. */
export function limitationsFrom(text: string): Limitation[] {
  const t = text.toLowerCase();
  const out: Limitation[] = [];
  if (/knee|acl|meniscus|patell/.test(t)) out.push('knee');
  if (/back|spine|disc|sciatica|lumbar/.test(t)) out.push('back');
  if (/shoulder|rotator/.test(t)) out.push('shoulder');
  if (/wrist|carpal/.test(t)) out.push('wrist');
  return out;
}

export interface Setup { equipment: Equip[]; bench: boolean; maxLevel: 1 | 2 | 3; limits: Limitation[] }

export function setupFor(p: Profile): Setup {
  const gym = p.training.gym; // gym members are assumed to have the usual kit; home uses only what they listed
  return {
    equipment: gym ? ALL_EQUIP : p.training.equipment.map((e) => EQUIP[e]).filter(Boolean),
    bench: gym,
    maxLevel: p.experience === 'beginner' ? 1 : p.experience === 'intermediate' ? 2 : 3,
    limits: limitationsFrom(p.training.limitations),
  };
}

export const canDo = (e: Exercise, s: Setup) =>
  (e.needs.length === 0 || e.needs.some((n) => s.equipment.includes(n))) && (!e.bench || s.bench) && e.level <= s.maxLevel && !e.avoid.some((a) => s.limits.includes(a));

export interface Prescription { exercise: Exercise; sets: number; reps: [number, number]; unit: 'reps' | 'sec'; restSec: number; /** set when swapped in: the planned exercise id */ planned?: string }
export interface Session { name: string; minutes: number; items: Prescription[]; skipped: { pattern: Pattern; reason: string }[] }
export interface TrainingDay { date: string; kind: 'train' | 'rest' | 'recovery'; session: Session | null }

export function prescribe(e: Exercise, p: Profile): Prescription {
  const strength = p.focus.includes('Strength'), endurance = p.focus.includes('Endurance');
  const beginner = p.experience === 'beginner', advanced = p.experience === 'advanced';
  if (e.timed) return { exercise: e, sets: 3, reps: beginner ? [20, 30] : [30, 45], unit: 'sec', restSec: 45 };
  let sets = 3, reps: [number, number] = [10, 15], restSec = 75;
  if (e.compound) {
    [sets, reps, restSec] = strength && !beginner ? [4, [4, 6], 150] : beginner ? [3, [8, 12], 90] : [3, [6, 10], 120];
    if (advanced) sets += 1;
  }
  if (endurance) [reps, restSec] = [[12, 20], 60];
  return { exercise: e, sets, reps, unit: 'reps', restSec };
}

export function buildSession(p: Profile, name: string): Session {
  const base = name.replace(/ [A-C]$/, '');
  const variant = Math.max(0, 'ABC'.indexOf(name.at(-1)!));
  const s = setupFor(p);
  const count = Math.max(3, Math.min(8, Math.round(p.training.minutesPerSession / 11) + 1));
  const template = TEMPLATE[base];
  // keep the user's focus areas inside the time limit: swap them in for the last unfocused slots
  const focused = new Set(p.training.focusAreas.flatMap((a) => FOCUS[a] ?? []));
  const slots = template.slice(0, count);
  for (const f of template.slice(count).filter((x) => focused.has(x))) {
    let i = slots.length - 1;
    while (i >= 0 && focused.has(slots[i])) i--;
    if (i >= 0) slots[i] = f;
  }
  const items: Prescription[] = [];
  const skipped: Session['skipped'] = [];
  for (const pattern of slots) {
    const options = EXERCISES.filter((e) => e.pattern === pattern && canDo(e, s) && !items.some((x) => x.exercise.id === e.id))
      // loaded moves first (they can progress), then the hardest level the user is ready for
      .sort((a, b) => Number(b.needs.length > 0) - Number(a.needs.length > 0) || b.level - a.level);
    if (!options.length) {
      const blocked = EXERCISES.some((e) => e.pattern === pattern && e.avoid.some((a) => s.limits.includes(a)));
      skipped.push({ pattern, reason: blocked ? 'left out to protect your ' + s.limits.join(' and ') : 'needs equipment you have not listed' });
      continue;
    }
    items.push(prescribe(options[variant % options.length], p));
  }
  return { name, minutes: p.training.minutesPerSession, items, skipped };
}

/** Other moves for the same slot the user can do, not already in the session. */
export function swapOptions(p: Profile, rx: Prescription, session: Session): Exercise[] {
  const s = setupFor(p);
  return EXERCISES.filter((e) => e.pattern === rx.exercise.pattern && e.id !== rx.exercise.id && canDo(e, s) && !session.items.some((x) => x.exercise.id === e.id));
}

/** A session with this date's swaps applied (planned id → replacement id); unknown or unsafe ids are ignored. */
export function withSwaps(p: Profile, session: Session, swaps: Record<string, string> = {}): Session {
  const s = setupFor(p);
  const items = session.items.map((rx) => {
    const e = EXERCISES.find((x) => x.id === swaps[rx.exercise.id]);
    return e && canDo(e, s) ? { ...prescribe(e, p), planned: rx.exercise.id } : rx;
  });
  return { ...session, items };
}

export function trainingWeek(p: Profile, weekStart: string): TrainingDay[] {
  const n = Math.min(7, Math.max(1, p.training.daysPerWeek));
  const names = SPLITS[n];
  const days = PLACEMENT[n];
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(weekStart, i);
    const k = days.indexOf(i);
    if (k >= 0) return { date, kind: 'train', session: buildSession(p, names[k]) };
    return { date, kind: n === 7 ? 'recovery' : 'rest', session: null };
  });
}

/** Next load: when every set reached the top of the range last time, add the smallest jump. */
export function progression(last: { reps: number; kg?: number }[], rx: Prescription): string | null {
  if (!last.length || rx.unit !== 'reps') return null;
  const top = last.every((s) => s.reps >= rx.reps[1]);
  const kg = Math.max(...last.map((s) => s.kg ?? 0));
  if (!top) return null;
  return kg > 0 ? `You hit ${rx.reps[1]} reps on every set. Try ${kg + 2.5} kg today.` : 'You hit the top of the range on every set. Add a weight, a band or a slower lowering.';
}

// ---- activity and calories

/** MET values from the 2011 Compendium of Physical Activities (Ainsworth et al.). Walking is left out: steps cover it. */
export const ACTIVITIES = [
  { id: 'running', name: 'Running (8 km/h)', met: 8.3 },
  { id: 'cycling', name: 'Cycling (16–19 km/h)', met: 6.8 },
  { id: 'swimming', name: 'Swimming (moderate)', met: 5.8 },
  { id: 'skipping', name: 'Skipping rope', met: 11.8 },
  { id: 'badminton', name: 'Badminton', met: 5.5 },
  { id: 'cricket', name: 'Cricket', met: 4.8 },
  { id: 'football', name: 'Football', met: 7 },
  { id: 'tennis', name: 'Tennis (singles)', met: 8 },
  { id: 'table-tennis', name: 'Table tennis', met: 4 },
  { id: 'yoga', name: 'Yoga (hatha)', met: 2.5 },
  { id: 'dance', name: 'Aerobic dance or Zumba', met: 7.3 },
  { id: 'stairs', name: 'Stair climbing', met: 4 },
  { id: 'hiking', name: 'Hiking', met: 6 },
  { id: 'elliptical', name: 'Elliptical', met: 5 },
] as const;
export type ActivityId = (typeof ACTIVITIES)[number]['id'];
export const STRENGTH_MET = 3.5; // resistance training, multiple exercises, 8–15 reps
const WALK_MET = 3.5, STEPS_PER_MIN = 100; // walking about 5 km/h

export const metOf = (id: string) => ACTIVITIES.find((a) => a.id === id)?.met ?? 0;
export const netKcal = (met: number, kg: number, minutes: number) => Math.round(activityKcal({ met, weightKg: kg, minutes }));

/**
 * Calories added to the day's target. Activity-level (TDEE) already covers daily life and steps, so only workouts and
 * sports count, net of resting burn, and only half of them: burn estimates run high and eating it all back stalls fat loss.
 */
export function activityAllowance(p: { kg: number; activities: { kcal: number }[]; strengthMinutes: number }): number {
  const total = p.activities.reduce((a, b) => a + b.kcal, 0) + netKcal(STRENGTH_MET, p.kg, p.strengthMinutes);
  return Math.round(total / 2 / 5) * 5;
}

/** Ways to burn the same net calories, shortest first: "can't walk today" or "no pool this week". */
export function alternatives(kcal: number, kg: number, except?: string) {
  if (kcal <= 0) return [];
  return ACTIVITIES.filter((a) => a.id !== except)
    .map((a) => ({ ...a, minutes: Math.ceil(kcal / ((a.met - 1) * kg / 60) / 5) * 5 }))
    .filter((a) => a.minutes <= 120)
    .sort((a, b) => a.minutes - b.minutes);
}

/** Net calories of the steps still to walk, at an ordinary pace. */
export function stepsKcal(steps: number, kg: number) {
  return netKcal(WALK_MET, kg, Math.max(0, steps) / STEPS_PER_MIN);
}
