// Weekly review and achievements. Consistency is rewarded, never weight lost: the scale is not fully in anyone's control
// week to week, showing up is. Pure: pages pass data in.
import { addDays } from './calc.ts';
import type { DayLog, FoodLog, SetLog, WeighIn } from './db.ts';

export interface ReviewInput {
  weekStart: string;
  today: string;
  stepsTarget: number;
  /** planned training dates in this week */
  plannedTraining: string[];
  /** each day's calorie and protein target, as the app showed it */
  targets: Record<string, { kcal: number; proteinG: number }>;
  dayLogs: DayLog[];
  foodLogs: FoodLog[];
  sets: SetLog[];
  weighIns: WeighIn[];
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function weekReview(r: ReviewInput) {
  const dates = Array.from({ length: 7 }, (_, i) => addDays(r.weekStart, i)).filter((d) => d <= r.today);
  const inWeek = (d: string) => dates.includes(d);

  const eaten = new Map<string, { kcal: number; proteinG: number }>();
  for (const f of r.foodLogs.filter((f) => inWeek(f.date))) {
    const e = eaten.get(f.date) ?? { kcal: 0, proteinG: 0 };
    eaten.set(f.date, { kcal: e.kcal + f.kcal, proteinG: e.proteinG + f.proteinG });
  }
  const foodDays = [...eaten.keys()];
  const near = foodDays.filter((d) => r.targets[d] && Math.abs(eaten.get(d)!.kcal - r.targets[d].kcal) <= r.targets[d].kcal * 0.1);
  const proteinOk = foodDays.filter((d) => r.targets[d] && eaten.get(d)!.proteinG >= r.targets[d].proteinG * 0.9);

  const steps = r.dayLogs.filter((l) => inWeek(l.date) && l.steps != null);
  const weekSets = r.sets.filter((s) => inWeek(s.date));
  const trainedDays = new Set(weekSets.map((s) => s.date));
  const planned = r.plannedTraining.filter(inWeek);

  const wAvg = (from: string) => mean(r.weighIns.filter((w) => w.date >= from && w.date <= addDays(from, 6) && w.date <= r.today).map((w) => w.kg));
  const weight = wAvg(r.weekStart), prevWeight = wAvg(addDays(r.weekStart, -7));

  const food = {
    daysLogged: foodDays.length,
    nearTarget: near.length,
    proteinDays: proteinOk.length,
    avgKcal: mean(foodDays.map((d) => eaten.get(d)!.kcal)),
    avgTarget: mean(foodDays.filter((d) => r.targets[d]).map((d) => r.targets[d].kcal)),
  };
  const stepsOut = { daysLogged: steps.length, hitDays: steps.filter((l) => l.steps! >= r.stepsTarget).length, avg: mean(steps.map((l) => l.steps!)), target: r.stepsTarget };
  const training = {
    planned: planned.length,
    done: planned.filter((d) => trainedDays.has(d)).length,
    extra: [...trainedDays].filter((d) => !planned.includes(d)).length,
    sets: weekSets.length,
    volumeKg: weekSets.reduce((a, s) => a + (s.kg ?? 0) * (s.reps ?? 0), 0),
  };

  // what went well and one or two things to try next: plain rules, no judgement
  const wins: string[] = [], next: string[] = [];
  const fullWeek = dates.length === 7;
  if (training.planned && training.done === training.planned) wins.push(`Every planned session done (${training.done} of ${training.planned}).`);
  else if (training.planned && fullWeek) next.push(`${training.done} of ${training.planned} sessions done. If the plan is too much, fewer days in Profile is a fine choice.`);
  if (stepsOut.hitDays >= 5) wins.push(`${stepsOut.hitDays} days at ${r.stepsTarget.toLocaleString('en-IN')} steps or more.`);
  else if (stepsOut.daysLogged >= 3) next.push(`Steps target reached on ${stepsOut.hitDays} of ${stepsOut.daysLogged} logged days. A 15-minute walk after dinner is about 1,500 steps.`);
  if (food.daysLogged >= 5) wins.push(`Food logged on ${food.daysLogged} days.`);
  if (food.daysLogged >= 3 && food.nearTarget >= food.daysLogged * 0.7) wins.push(`Calories within 10% of target on ${food.nearTarget} of ${food.daysLogged} logged days.`);
  if (food.daysLogged >= 3 && food.proteinDays < food.daysLogged / 2) next.push(`Protein reached on ${food.proteinDays} of ${food.daysLogged} logged days. Dal, paneer, curd, eggs or chicken in one more meal closes most of the gap.`);
  if (food.daysLogged < 3 && dates.length >= 5) next.push('Food logged on fewer than 3 days, so the calorie picture is incomplete. Rough logging still helps.');

  const change = weight != null && prevWeight != null ? weight - prevWeight : null;
  return { days: dates.length, food, steps: stepsOut, training, weight: { avg: weight, prevAvg: prevWeight, change }, wins, next };
}
export type WeekReview = ReturnType<typeof weekReview>;

/** Sets, training days and average steps for each of the last `weeks` weeks (oldest first), for the history chart. */
export function weeklyHistory(o: { lastWeekStart: string; weeks: number; sets: SetLog[]; dayLogs: DayLog[] }) {
  return Array.from({ length: o.weeks }, (_, i) => {
    const start = addDays(o.lastWeekStart, -7 * (o.weeks - 1 - i));
    const end = addDays(start, 6);
    const inW = (d: string) => d >= start && d <= end;
    const sets = o.sets.filter((s) => inW(s.date));
    const steps = o.dayLogs.filter((l) => inW(l.date) && l.steps != null).map((l) => l.steps!);
    return { weekStart: start, sets: sets.length, trainingDays: new Set(sets.map((s) => s.date)).size, avgSteps: mean(steps) };
  });
}

/** Runs of consecutive logged days: the current one (today not logged yet doesn't break it), the best, and when a run first reached 7. */
export function streak(loggedDates: Iterable<string>, today: string) {
  const set = new Set([...loggedDates].filter((d) => d <= today));
  let current = 0;
  for (let d = set.has(today) ? today : addDays(today, -1); set.has(d); d = addDays(d, -1)) current++;
  let best = 0, run = 0, prev = '', sevenOn: string | null = null;
  for (const d of [...set].sort()) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    if (run === 7 && !sevenOn) sevenOn = d;
    prev = d;
  }
  return { current, best, sevenOn };
}

export interface Achievement { id: string; title: string; detail: string; goal: number; progress: number; earnedOn: string | null }

/** Badges for showing up, earned on the day the goal was reached. */
export function achievements(o: { stepsTarget: number; dayLogs: DayLog[]; foodLogs: FoodLog[]; sets: SetLog[]; weighIns: WeighIn[]; measurementDates: string[]; today: string }): Achievement[] {
  const uniq = (xs: string[]) => [...new Set(xs)].sort();
  const food = uniq(o.foodLogs.map((f) => f.date));
  const stepDays = uniq(o.dayLogs.filter((l) => (l.steps ?? 0) >= o.stepsTarget).map((l) => l.date));
  const trainDays = uniq(o.sets.map((s) => s.date));
  const weighDays = uniq(o.weighIns.map((w) => w.date));
  // first measurement date in each month
  const months = [...new Map(uniq(o.measurementDates).reverse().map((d) => [d.slice(0, 7), d])).values()].sort();
  const s = streak(loggedDays(o), o.today);
  const by = (id: string, title: string, detail: string, goal: number, dates: string[]): Achievement =>
    ({ id, title, detail, goal, progress: Math.min(goal, dates.length), earnedOn: dates.length >= goal ? dates[goal - 1] : null });
  return [
    by('first-weigh', 'First check-in', 'Log a weigh-in', 1, weighDays),
    by('train-1', 'First session', 'Log a set', 1, trainDays),
    { id: 'streak-7', title: 'Seven straight', detail: 'Log something 7 days in a row', goal: 7, progress: Math.min(7, s.best), earnedOn: s.sevenOn },
    by('food-7', 'Eyes on the plate', 'Log food on 7 days', 7, food),
    by('steps-10', 'Ten thousand, ten times', `Reach ${o.stepsTarget.toLocaleString('en-IN')} steps on 10 days`, 10, stepDays),
    by('train-12', 'Twelve sessions', 'Train on 12 days', 12, trainDays),
    by('measure-2', 'Shape shift', 'Measure in two different months', 2, months),
    by('food-30', 'Kitchen habit', 'Log food on 30 days', 30, food),
    by('weigh-30', 'Steady scale', 'Weigh in on 30 days', 30, weighDays),
    by('steps-50', 'Walker', 'Reach your steps target on 50 days', 50, stepDays),
    by('sets-100', 'Hundred sets', 'Log 100 sets', 100, o.sets.map((x) => x.date).sort()),
  ];
}

/** Any day with something logged: food, steps, a weigh-in or a set. */
export const loggedDays = (o: { dayLogs: DayLog[]; foodLogs: FoodLog[]; sets: SetLog[]; weighIns: WeighIn[] }) =>
  new Set([...o.foodLogs.map((f) => f.date), ...o.dayLogs.filter((l) => l.steps != null).map((l) => l.date), ...o.sets.map((s) => s.date), ...o.weighIns.map((w) => w.date)]);
