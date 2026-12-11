// Backup file format and validation. Pure (no IndexedDB) so it can be unit-tested; db.ts does the reading/writing.
import { daysBetween } from './calc.ts';

export interface BackupFile {
  app: 'habito';
  schemaVersion: number;
  exportedAt: string;
  tables: Record<string, Record<string, unknown>[]>;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Rows each table must have, keyed by its primary key field. */
const KEY: Record<string, string> = { profile: 'id', weighIns: 'date', measurements: 'date', dayLogs: 'date', foodLogs: 'date', dayPlans: 'date', sets: 'date', activities: 'date', events: 'date' };

export type Validation = { ok: true; file: BackupFile } | { ok: false; error: string };

export function validateBackup(raw: unknown, currentVersion: number): Validation {
  if (typeof raw !== 'object' || raw === null) return { ok: false, error: 'This file is not a Habito backup (not JSON).' };
  const f = raw as Partial<BackupFile>;
  if (f.app !== 'habito') return { ok: false, error: 'This file is not a Habito backup.' };
  if (typeof f.schemaVersion !== 'number' || f.schemaVersion < 1)
    return { ok: false, error: 'The backup has no valid version number.' };
  if (f.schemaVersion > currentVersion)
    return { ok: false, error: `The backup is from a newer Habito (v${f.schemaVersion}). Update the app, then restore.` };
  if (typeof f.tables !== 'object' || f.tables === null) return { ok: false, error: 'The backup has no data tables.' };
  for (const [name, rows] of Object.entries(f.tables)) {
    const key = KEY[name];
    if (!key) return { ok: false, error: `Unknown table "${name}" in the backup.` };
    if (!Array.isArray(rows)) return { ok: false, error: `Table "${name}" is not a list.` };
    for (const [i, row] of rows.entries()) {
      if (typeof row !== 'object' || row === null || !(key in row))
        return { ok: false, error: `Row ${i + 1} of "${name}" has no ${key}.` };
      const k = (row as Record<string, unknown>)[key];
      if (key === 'date' && (typeof k !== 'string' || !ISO_DATE.test(k)))
        return { ok: false, error: `Row ${i + 1} of "${name}" has an invalid date.` };
    }
  }
  if ((f.tables.profile?.length ?? 0) > 1) return { ok: false, error: 'The backup has more than one profile.' };
  return { ok: true, file: f as BackupFile };
}

/** CSV with a header row; values containing commas, quotes or newlines are quoted. Nested objects are flattened a.b. */
export function toCsv(rows: Record<string, unknown>[]): string {
  const flat = rows.map((r) => flatten(r));
  const cols = [...new Set(flat.flatMap((r) => Object.keys(r)))];
  const cell = (v: unknown) => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  return [cols.join(','), ...flat.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\n');
}

function flatten(obj: Record<string, unknown>, prefix = ''): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) Object.assign(out, flatten(v as Record<string, unknown>, key));
    else out[key] = Array.isArray(v) ? v.join('; ') : v;
  }
  return out;
}

/**
 * All data lives on this one device, so a lost phone loses everything. Remind once there is a week of data with no
 * backup, then every 30 days after the last one, unless the user asked to be reminded later.
 */
export function backupDue(o: { today: string; startDate: string; lastBackup: string | null; snoozedUntil: string | null }): boolean {
  if (o.snoozedUntil && o.today < o.snoozedUntil) return false;
  return o.lastBackup ? daysBetween(o.lastBackup, o.today) >= 30 : daysBetween(o.startDate, o.today) >= 7;
}
