// Habito calculation engine. Pure functions, no I/O. Formulas and their sources are documented in CALCULATIONS.md.
// Units: kg, cm, kcal, grams, ml, ISO dates (YYYY-MM-DD).

export type Sex = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'very' | 'extra';
export type Goal = 'lose' | 'gain' | 'maintain' | 'recomp';

export const ACTIVITY_MULTIPLIER: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  very: 1.725,
  extra: 1.9,
};

/** Energy in 1 kg of body-weight change (common approximation; real tissue varies). */
export const KCAL_PER_KG = 7700;
/** Owner requirement: never plan fewer daily steps than this. */
export const MIN_STEPS = 10_000;

const round = (n: number, step = 1) => Math.round(n / step) * step;

export function bmi(weightKg: number, heightCm: number): number {
  const m = heightCm / 100;
  return weightKg / (m * m);
}

/** Mifflin-St Jeor (1990). */
export function bmr(p: { sex: Sex; weightKg: number; heightCm: number; ageYears: number }): number {
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.ageYears;
  return base + (p.sex === 'male' ? 5 : -161);
}

export function tdee(bmrKcal: number, level: ActivityLevel): number {
  return bmrKcal * ACTIVITY_MULTIPLIER[level];
}

/** Floors below which Habito won't plan intake without medical supervision. */
export const MIN_KCAL: Record<Sex, number> = { male: 1500, female: 1200 };
/** Safest common ceiling for loss: 1% of body weight per week. */
export const MAX_LOSS_PCT_PER_WEEK = 0.01;
/** Lean-gain ceiling: 0.5% of body weight per week. */
export const MAX_GAIN_PCT_PER_WEEK = 0.005;

export interface CalorieTarget {
  kcal: number;
  /** negative = deficit, positive = surplus, per day */
  delta: number;
  /** kg/week actually planned after safety limits (negative = loss) */
  rateKgPerWeek: number;
  /** why the plan differs from what was asked, if it does */
  adjustments: string[];
}

/**
 * Daily calorie target for a goal and a requested weekly rate (kg/week, positive number).
 * Clamps the rate to safe limits and the result to the sex-specific floor.
 */
export function calorieTarget(p: {
  tdeeKcal: number;
  bmrKcal: number;
  sex: Sex;
  weightKg: number;
  goal: Goal;
  rateKgPerWeek: number;
}): CalorieTarget {
  const adjustments: string[] = [];
  let rate = Math.abs(p.rateKgPerWeek);
  if (p.goal === 'maintain' || p.goal === 'recomp') rate = 0;
  if (p.goal === 'lose') {
    const max = p.weightKg * MAX_LOSS_PCT_PER_WEEK;
    if (rate > max) {
      adjustments.push(`Rate capped at ${max.toFixed(2)} kg/week (1% of body weight).`);
      rate = max;
    }
  }
  if (p.goal === 'gain') {
    const max = p.weightKg * MAX_GAIN_PCT_PER_WEEK;
    if (rate > max) {
      adjustments.push(`Rate capped at ${max.toFixed(2)} kg/week to keep the gain lean.`);
      rate = max;
    }
  }
  const sign = p.goal === 'lose' ? -1 : p.goal === 'gain' ? 1 : 0;
  let delta = (sign * rate * KCAL_PER_KG) / 7;
  let kcal = p.tdeeKcal + delta;
  const floor = Math.max(MIN_KCAL[p.sex], round(p.bmrKcal, 1));
  if (kcal < floor) {
    adjustments.push(`Target raised to ${round(floor, 5)} kcal: Habito won't plan below your BMR or ${MIN_KCAL[p.sex]} kcal.`);
    kcal = floor;
    delta = kcal - p.tdeeKcal;
    rate = Math.abs((delta * 7) / KCAL_PER_KG);
  }
  return { kcal: round(kcal, 5), delta: round(delta), rateKgPerWeek: sign * rate, adjustments };
}

export interface Macros {
  proteinG: number;
  carbsG: number;
  fatG: number;
  fibreG: number;
}

/**
 * Protein by body weight (1.6 g/kg while losing or recomping, 1.8 g/kg while gaining, 1.4 g/kg otherwise),
 * fat 25% of energy (never under 0.6 g/kg), carbs fill the rest, fibre 14 g per 1,000 kcal.
 */
export function macros(p: { kcal: number; weightKg: number; goal: Goal }): Macros {
  const perKg = p.goal === 'gain' ? 1.8 : p.goal === 'maintain' ? 1.4 : 1.6;
  const proteinG = round(p.weightKg * perKg, 5);
  const fatG = Math.max(round((p.kcal * 0.25) / 9), round(p.weightKg * 0.6));
  const carbsG = Math.max(0, round((p.kcal - proteinG * 4 - fatG * 9) / 4));
  const fibreG = round((p.kcal / 1000) * 14);
  return { proteinG, carbsG, fatG, fibreG };
}

/** 35 ml per kg, in ml rounded to 100 ml. A starting estimate; heat and training raise it. */
export function waterMl(weightKg: number): number {
  return round(weightKg * 35, 100);
}

/** US Navy circumference method (Hodgdon & Beckett 1984), metric form. Returns % body fat (estimate). */
export function navyBodyFat(p: { sex: Sex; heightCm: number; neckCm: number; waistCm: number; hipCm?: number }): number | null {
  const { log10 } = Math;
  if (p.sex === 'male') {
    if (p.waistCm <= p.neckCm) return null;
    return 495 / (1.0324 - 0.19077 * log10(p.waistCm - p.neckCm) + 0.15456 * log10(p.heightCm)) - 450;
  }
  if (p.hipCm == null || p.waistCm + p.hipCm <= p.neckCm) return null;
  return 495 / (1.29579 - 0.35004 * log10(p.waistCm + p.hipCm - p.neckCm) + 0.221 * log10(p.heightCm)) - 450;
}

export function waistToHeight(waistCm: number, heightCm: number): number {
  return waistCm / heightCm;
}

export function composition(weightKg: number, bodyFatPct: number) {
  const fatKg = (weightKg * bodyFatPct) / 100;
  return { fatKg, leanKg: weightKg - fatKg };
}

/** Net extra energy of an activity, so the resting energy already in TDEE isn't counted twice. kcal = (MET − 1) × kg × h. */
export function activityKcal(p: { met: number; weightKg: number; minutes: number }): number {
  return Math.max(0, (p.met - 1) * p.weightKg * (p.minutes / 60));
}

export function stepsTarget(requested?: number): number {
  return Math.max(MIN_STEPS, requested ?? MIN_STEPS);
}

// ---------- dates ----------

const DAY = 86_400_000;
export const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
export const toIso = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (iso: string, days: number) => toIso(new Date(toDate(iso).getTime() + days * DAY));
export const daysBetween = (a: string, b: string) => Math.round((toDate(b).getTime() - toDate(a).getTime()) / DAY);

export interface WeighIn {
  date: string;
  kg: number;
}

/** Least-squares slope over weigh-ins, in kg/week. Needs at least two days of data spanning ≥ 7 days. */
export function weightTrend(entries: WeighIn[]): number | null {
  if (entries.length < 2) return null;
  const t0 = entries[0].date;
  const xs = entries.map((e) => daysBetween(t0, e.date));
  if (Math.max(...xs) - Math.min(...xs) < 7) return null;
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = entries.reduce((a, e) => a + e.kg, 0) / n;
  let num = 0;
  let den = 0;
  xs.forEach((x, i) => {
    num += (x - mx) * (entries[i].kg - my);
    den += (x - mx) ** 2;
  });
  return den === 0 ? null : (num / den) * 7;
}

/** 7-day trailing average for each weigh-in date. */
export function movingAverage(entries: WeighIn[], days = 7): WeighIn[] {
  return entries.map((e) => {
    const win = entries.filter((x) => {
      const d = daysBetween(x.date, e.date);
      return d >= 0 && d < days;
    });
    return { date: e.date, kg: win.reduce((a, x) => a + x.kg, 0) / win.length };
  });
}

export interface Eta {
  date: string;
  weeks: number;
  /** range from ±25% on the rate: data is noisy and a single date would be false precision */
  earliest: string;
  latest: string;
}

/** When the target would be reached at a rate (kg/week, signed). Null if the rate doesn't move towards the target. */
export function eta(p: { fromDate: string; currentKg: number; targetKg: number; rateKgPerWeek: number }): Eta | null {
  const diff = p.targetKg - p.currentKg;
  if (diff === 0) return { date: p.fromDate, weeks: 0, earliest: p.fromDate, latest: p.fromDate };
  if (p.rateKgPerWeek === 0 || Math.sign(diff) !== Math.sign(p.rateKgPerWeek)) return null;
  const weeks = diff / p.rateKgPerWeek;
  const at = (w: number) => addDays(p.fromDate, Math.round(w * 7));
  return { date: at(weeks), weeks, earliest: at(weeks / 1.25), latest: at(weeks / 0.75) };
}

/** Weekly plan points from start to target at a signed rate. */
export function weeklyPlan(p: { startDate: string; startKg: number; targetKg: number; rateKgPerWeek: number }): WeighIn[] {
  const out: WeighIn[] = [{ date: p.startDate, kg: p.startKg }];
  if (p.rateKgPerWeek === 0) return out;
  const down = p.targetKg < p.startKg;
  for (let w = 1; w < 520; w++) {
    let kg = p.startKg + p.rateKgPerWeek * w;
    const done = down ? kg <= p.targetKg : kg >= p.targetKg;
    if (done) kg = p.targetKg;
    out.push({ date: addDays(p.startDate, w * 7), kg: round(kg, 0.01) });
    if (done) break;
  }
  return out;
}
