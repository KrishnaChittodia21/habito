// Local-only storage (IndexedDB through Dexie). Nothing here ever leaves the device.
// Schema changes: add a new db.version(n) block with an upgrade() when data must move. Never edit an old version.
import Dexie, { type EntityTable } from 'dexie';
import type { ActivityLevel, Goal, Sex } from './calc.ts';
import { validateBackup, type BackupFile } from './backup.ts';

export type DietDay = 'veg' | 'nonveg';
/** Index 0 = Monday … 6 = Sunday. */
export type WeekPattern = [DietDay, DietDay, DietDay, DietDay, DietDay, DietDay, DietDay];

export interface Profile {
  id: 'me';
  name: string;
  sex: Sex;
  birthDate: string;
  heightCm: number;
  activity: ActivityLevel;
  experience: 'beginner' | 'intermediate' | 'advanced';
  goal: Goal;
  focus: string[]; // e.g. fat loss, strength, endurance, plus custom goals
  startDate: string;
  startKg: number;
  targetKg: number;
  rateKgPerWeek: number; // requested, positive; the engine applies safety limits
  stepsTarget: number;
  diet: {
    week: WeekPattern;
    eggs: boolean;
    dairy: boolean;
    chicken: boolean;
    fish: boolean;
    mutton: boolean;
    allergies: string[];
    dislikes: string[];
    cuisine: string[];
    mealsPerDay: number;
    budgetInrPerDay?: number;
  };
  training: {
    daysPerWeek: number;
    minutesPerSession: number;
    gym: boolean;
    home: boolean;
    equipment: string[];
    focusAreas: string[];
    limitations: string;
  };
  createdAt: string;
}

export interface WeighIn {
  date: string;
  kg: number;
}

export type MeasurementKey =
  | 'waist' | 'abdomen' | 'chest' | 'neck' | 'shoulders' | 'hip'
  | 'biceps' | 'forearm' | 'thigh' | 'calf';

export interface Measurement {
  date: string;
  cm: Partial<Record<MeasurementKey, number>>;
  /** only when measured by a device or professional; otherwise Habito estimates it */
  bodyFatPct?: number;
}

export interface DayLog {
  date: string;
  steps?: number;
  waterMl?: number;
  sleepMin?: number;
  mood?: 1 | 2 | 3 | 4 | 5;
  energy?: 1 | 2 | 3 | 4 | 5;
  dayType?: 'normal' | 'rest' | 'holiday';
  note?: string;
}

/** One eaten food. Nutrition is copied in at logging time, so dataset updates never rewrite history. */
export interface FoodLog {
  id?: number;
  date: string;
  slot: string;
  foodId?: string;
  name: string;
  servings: number;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fibreG: number;
  /** logged from the meal plan rather than added by hand */
  planned?: boolean;
}

/** Only the user's changes to a generated day plan: the plan itself is recomputed. */
export interface DayPlan {
  date: string;
  /** this date only: veg instead of non-veg or the other way round */
  diet?: DietDay;
  /** per meal slot, how many times it was re-rolled */
  swaps?: Record<string, number>;
  /** this date only: planned exercise id → the one used instead (machine busy, felt wrong) */
  exercises?: Record<string, string>;
}

/** One logged set. */
export interface SetLog {
  id?: number;
  date: string;
  exerciseId: string;
  set: number;
  reps?: number;
  kg?: number;
  seconds?: number;
}

/** A sport or cardio session. `kcal` is the net estimate at logging time. */
export interface Activity {
  id?: number;
  date: string;
  type: string;
  minutes: number;
  kcal: number;
}

export type { PlanEvent } from './events.ts';

export const SCHEMA_VERSION = 4;

export const db = new Dexie('habito') as Dexie & {
  profile: EntityTable<Profile, 'id'>;
  weighIns: EntityTable<WeighIn, 'date'>;
  measurements: EntityTable<Measurement, 'date'>;
  dayLogs: EntityTable<DayLog, 'date'>;
  foodLogs: EntityTable<FoodLog, 'id'>;
  dayPlans: EntityTable<DayPlan, 'date'>;
  sets: EntityTable<SetLog, 'id'>;
  activities: EntityTable<Activity, 'id'>;
  events: EntityTable<import('./events.ts').PlanEvent, 'id'>;
};

db.version(1).stores({ profile: 'id', weighIns: 'date', measurements: 'date', dayLogs: 'date' });
db.version(2).stores({ foodLogs: '++id, date', dayPlans: 'date' });
db.version(3).stores({ sets: '++id, date, exerciseId', activities: '++id, date' });
db.version(4).stores({ events: '++id, date' });

export const TABLES = ['profile', 'weighIns', 'measurements', 'dayLogs', 'foodLogs', 'dayPlans', 'sets', 'activities', 'events'] as const;

/** What a day's training adds to its calorie target: logged activities, and whether any sets were logged. */
export async function dayTraining(date: string) {
  const [activities, sets] = await Promise.all([db.activities.where('date').equals(date).toArray(), db.sets.where('date').equals(date).count()]);
  return { activities, trained: sets > 0 };
}
export type TableName = (typeof TABLES)[number];

/** Read-modify-write of one day's log inside a transaction, so quick taps never overwrite each other. */
export function updateDay(date: string, change: (current: DayLog) => Partial<DayLog>) {
  return db.transaction('rw', db.dayLogs, async () => {
    const cur = (await db.dayLogs.get(date)) ?? { date };
    await db.dayLogs.put({ ...cur, ...change(cur), date });
  });
}

/** Read-modify-write of one date's plan overrides. */
export function updatePlan(date: string, change: (current: DayPlan) => Partial<DayPlan>) {
  return db.transaction('rw', db.dayPlans, async () => {
    const cur = (await db.dayPlans.get(date)) ?? { date };
    await db.dayPlans.put({ ...cur, ...change(cur), date });
  });
}

export async function exportAll(): Promise<BackupFile> {
  const tables: BackupFile['tables'] = {};
  for (const t of TABLES) tables[t] = (await db.table(t).toArray()) as Record<string, unknown>[];
  return { app: 'habito', schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), tables };
}

/** Replaces all local data with the backup, in one transaction: on any error nothing changes. */
export async function restoreAll(raw: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const v = validateBackup(raw, SCHEMA_VERSION);
  if (!v.ok) return v;
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      await db.table(t).clear();
      await db.table(t).bulkPut(v.file.tables[t] ?? []);
    }
  });
  return { ok: true };
}

export async function deleteAll(): Promise<void> {
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) await db.table(t).clear();
  });
}
