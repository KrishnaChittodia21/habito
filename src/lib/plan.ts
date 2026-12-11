// Turns a profile + logged data into the numbers every screen shows. Pure: screens pass data in, nothing is read here.
import * as c from './calc.ts';
import type { Measurement, Profile, WeighIn } from './db.ts';

export function ageOn(birthDate: string, onDate: string): number {
  const [by, bm, bd] = birthDate.split('-').map(Number);
  const [y, m, d] = onDate.split('-').map(Number);
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}

/** Latest weigh-in on or before a date, else the start weight. */
export function currentWeight(p: Profile, weighIns: WeighIn[], onDate: string): { kg: number; measured: boolean; date: string } {
  const past = weighIns.filter((w) => w.date <= onDate).sort((a, b) => a.date.localeCompare(b.date));
  const last = past.at(-1);
  return last ? { kg: last.kg, measured: true, date: last.date } : { kg: p.startKg, measured: false, date: p.startDate };
}

export interface DailyTargets {
  bmr: number;
  tdee: number;
  kcal: number;
  delta: number;
  rateKgPerWeek: number;
  adjustments: string[];
  macros: c.Macros;
  waterMl: number;
  steps: number;
}

export function dailyTargets(p: Profile, weightKg: number, onDate: string): DailyTargets {
  const bmr = c.bmr({ sex: p.sex, weightKg, heightCm: p.heightCm, ageYears: ageOn(p.birthDate, onDate) });
  const tdee = c.tdee(bmr, p.activity);
  const t = c.calorieTarget({ tdeeKcal: tdee, bmrKcal: bmr, sex: p.sex, weightKg, goal: p.goal, rateKgPerWeek: p.rateKgPerWeek });
  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    kcal: t.kcal,
    delta: t.delta,
    rateKgPerWeek: t.rateKgPerWeek,
    adjustments: t.adjustments,
    macros: c.macros({ kcal: t.kcal, weightKg, goal: p.goal }),
    waterMl: c.waterMl(weightKg),
    steps: c.stepsTarget(p.stepsTarget),
  };
}

export interface Journey {
  /** weekly plan line from the start date at the planned rate */
  plan: c.WeighIn[];
  /** 7-day moving average of the weigh-ins */
  smoothed: c.WeighIn[];
  /** observed kg/week from the last 28 days of weigh-ins, when there is enough data */
  observedRate: number | null;
  /** when the target would be reached at the planned rate, from the start */
  planEta: c.Eta | null;
  /** when the target would be reached at the observed rate, from today; null until there is a trend */
  projectedEta: c.Eta | null;
  changeKg: number;
  remainingKg: number;
}

export function journey(p: Profile, weighIns: WeighIn[], today: string): Journey {
  const sorted = [...weighIns].sort((a, b) => a.date.localeCompare(b.date));
  const start = dailyTargets(p, p.startKg, p.startDate);
  const plan = c.weeklyPlan({ startDate: p.startDate, startKg: p.startKg, targetKg: p.targetKg, rateKgPerWeek: start.rateKgPerWeek });
  const smoothed = c.movingAverage(sorted);
  const recent = sorted.filter((w) => c.daysBetween(w.date, today) < 28);
  const observedRate = c.weightTrend(recent);
  const now = smoothed.at(-1)?.kg ?? p.startKg;
  return {
    plan,
    smoothed,
    observedRate,
    planEta: c.eta({ fromDate: p.startDate, currentKg: p.startKg, targetKg: p.targetKg, rateKgPerWeek: start.rateKgPerWeek }),
    projectedEta: observedRate == null ? null : c.eta({ fromDate: today, currentKg: now, targetKg: p.targetKg, rateKgPerWeek: observedRate }),
    changeKg: now - p.startKg,
    remainingKg: p.targetKg - now,
  };
}

export interface BodyEstimate {
  date: string;
  bodyFatPct: number | null;
  /** true when the value came from the user (device/professional), false when Habito estimated it */
  measured: boolean;
  fatKg: number | null;
  leanKg: number | null;
  waistToHeight: number | null;
}

export function bodyEstimate(p: Profile, m: Measurement, weightKg: number): BodyEstimate {
  const { waist, neck, hip } = m.cm;
  const navy = waist && neck ? c.navyBodyFat({ sex: p.sex, heightCm: p.heightCm, neckCm: neck, waistCm: waist, hipCm: hip }) : null;
  const pct = m.bodyFatPct ?? navy;
  const comp = pct == null ? null : c.composition(weightKg, pct);
  return {
    date: m.date,
    bodyFatPct: pct,
    measured: m.bodyFatPct != null,
    fatKg: comp?.fatKg ?? null,
    leanKg: comp?.leanKg ?? null,
    waistToHeight: waist ? c.waistToHeight(waist, p.heightCm) : null,
  };
}

/** Today's date in the device's time zone (not UTC), as YYYY-MM-DD. */
export function localToday(d = new Date()): string {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60_000);
  return z.toISOString().slice(0, 10);
}
