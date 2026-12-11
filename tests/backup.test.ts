import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backupDue, toCsv, validateBackup } from '../src/lib/backup.ts';

const good = {
  app: 'habito',
  schemaVersion: 1,
  exportedAt: '2026-12-11T10:00:00.000Z',
  tables: { profile: [{ id: 'me', name: 'Sample' }], weighIns: [{ date: '2026-12-10', kg: 84.4 }], measurements: [], dayLogs: [] },
};

test('a well-formed backup validates', () => assert.equal(validateBackup(good, 1).ok, true));

test('rejects files that are not Habito backups', () => {
  for (const bad of [null, 'text', 42, { app: 'other' }, { ...good, schemaVersion: 0 }, { ...good, tables: null }]) {
    assert.equal(validateBackup(bad, 1).ok, false, JSON.stringify(bad));
  }
});

test('rejects a backup from a newer schema', () => {
  const r = validateBackup({ ...good, schemaVersion: 2 }, 1);
  assert.equal(r.ok, false);
  assert.match((r as { error: string }).error, /newer/);
});

test('rejects unknown tables, missing keys and bad dates', () => {
  assert.equal(validateBackup({ ...good, tables: { secrets: [] } }, 1).ok, false);
  assert.equal(validateBackup({ ...good, tables: { weighIns: [{ kg: 80 }] } }, 1).ok, false);
  assert.equal(validateBackup({ ...good, tables: { weighIns: [{ date: '10/12/2026', kg: 80 }] } }, 1).ok, false);
  assert.equal(validateBackup({ ...good, tables: { weighIns: 'x' } }, 1).ok, false);
  assert.equal(validateBackup({ ...good, tables: { profile: [{ id: 'me' }, { id: 'me' }] } }, 1).ok, false);
});

test('an older-schema backup is accepted (Dexie migrates it on restore)', () => assert.equal(validateBackup(good, 3).ok, true));

test('CSV flattens nested fields and quotes awkward values', () => {
  const csv = toCsv([
    { date: '2026-12-01', cm: { waist: 94.5, hip: 102 }, note: 'after "cheat", day' },
    { date: '2026-12-08', cm: { waist: 94 }, tags: ['a', 'b'] },
  ]);
  const [head, r1, r2] = csv.split('\n');
  assert.equal(head, 'date,cm.waist,cm.hip,note,tags');
  assert.equal(r1, '2026-12-01,94.5,102,"after ""cheat"", day",');
  assert.equal(r2, '2026-12-08,94,,,a; b');
});

test('backup reminder: after a first week, then every 30 days, quiet while snoozed', () => {
  const at = (today: string, lastBackup: string | null = null, snoozedUntil: string | null = null) => backupDue({ today, startDate: '2026-12-01', lastBackup, snoozedUntil });
  assert.equal(at('2026-12-07'), false, 'first week: nothing to lose yet');
  assert.equal(at('2026-12-08'), true);
  assert.equal(at('2026-12-30', '2026-12-01'), false);
  assert.equal(at('2026-12-31', '2026-12-01'), true);
  assert.equal(at('2026-12-31', '2026-12-01', '2027-01-07'), false, 'snoozed');
  assert.equal(at('2027-01-07', '2026-12-01', '2027-01-07'), true, 'snooze over');
});
