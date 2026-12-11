# Data model

IndexedDB database `habito` (Dexie, schema version 1). Dates are local calendar dates as `YYYY-MM-DD` strings.

| Table | Key | Holds |
|---|---|---|
| `profile` | `id` (always `'me'`) | Name, sex, birth date, height, activity, experience, goal, pace, steps target, start/target weight, `diet` (Mon–Sun veg/non-veg week, eggs/dairy/chicken/fish/mutton, allergies, dislikes, cuisines, meals per day, budget), `training` (days, minutes, gym/home, equipment, focus areas, limitations) |
| `weighIns` | `date` | `{ date, kg }`: one per day; a later entry the same day replaces it |
| `measurements` | `date` | `{ date, cm: { waist?, neck?, abdomen?, hip?, chest?, shoulders?, biceps?, forearm?, thigh?, calf? }, bodyFatPct? }`. `bodyFatPct` only when measured by DEXA/calipers/scale |
| `dayLogs` | `date` | `{ date, steps?, waterMl?, sleepMin?, mood?, energy?, dayType?, note? }` |

localStorage: `habito.theme` (`dark` / `light` / `system`), `habito.lastBackup` (date).

## Backup file

```json
{ "app": "habito", "schemaVersion": 1, "exportedAt": "<ISO time>", "tables": { "profile": [], "weighIns": [], "measurements": [], "dayLogs": [] } }
```

Restore validates first (right app, not a newer schema, known tables, keys present, valid dates, a single profile),
then replaces all tables in one transaction. An invalid file changes nothing.
Backups and CSV exports hold health data: they are git-ignored (`habito-backup-*.json`, `habito-*.csv`) and should never be committed.

**Schema changes** bump `SCHEMA_VERSION` in `db.ts`, add a Dexie `.version(n).upgrade()` step, and teach `validateBackup` to read older files.
