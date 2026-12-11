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

export const SCHEMA_VERSION = 1;

export const db = new Dexie('habito') as Dexie & {
  profile: EntityTable<Profile, 'id'>;
  weighIns: EntityTable<WeighIn, 'date'>;
  measurements: EntityTable<Measurement, 'date'>;
  dayLogs: EntityTable<DayLog, 'date'>;
};

db.version(SCHEMA_VERSION).stores({
  profile: 'id',
  weighIns: 'date',
  measurements: 'date',
  dayLogs: 'date',
});

export const TABLES = ['profile', 'weighIns', 'measurements', 'dayLogs'] as const;
export type TableName = (typeof TABLES)[number];

/** Read-modify-write of one day's log inside a transaction, so quick taps never overwrite each other. */
export function updateDay(date: string, change: (current: DayLog) => Partial<DayLog>) {
  return db.transaction('rw', db.dayLogs, async () => {
    const cur = (await db.dayLogs.get(date)) ?? { date };
    await db.dayLogs.put({ ...cur, ...change(cur), date });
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
