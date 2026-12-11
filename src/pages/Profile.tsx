// Profile: who the plan is for, theme, and full control of the local data (backup, restore, CSV, delete).
import { Download, FileSpreadsheet, Pencil, Trash2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { toCsv } from '../lib/backup.ts';
import { db, deleteAll, exportAll, restoreAll, type Profile as P } from '../lib/db.ts';
import { ageOn, localToday } from '../lib/plan.ts';
import { getTheme, setTheme, type ThemePref } from '../lib/prefs.ts';

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Profile({ profile }: { profile: P }) {
  const today = localToday();
  const [theme, setT] = useState<ThemePref>(getTheme());
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const backup = async () => {
    download(`habito-backup-${today}.json`, JSON.stringify(await exportAll(), null, 2), 'application/json');
    localStorage.setItem('habito.lastBackup', today);
    setMsg({ ok: true, text: 'Backup saved to your downloads. Keep it somewhere safe: it holds your health data.' });
  };
  const csv = async () => {
    const [w, m, d] = await Promise.all([db.weighIns.toArray(), db.measurements.toArray(), db.dayLogs.toArray()]);
    download(`habito-weighins-${today}.csv`, toCsv(w as never), 'text/csv');
    if (m.length) download(`habito-measurements-${today}.csv`, toCsv(m as never), 'text/csv');
    if (d.length) download(`habito-daylogs-${today}.csv`, toCsv(d as never), 'text/csv');
  };
  const restore = async (f: File) => {
    let raw: unknown;
    try {
      raw = JSON.parse(await f.text());
    } catch {
      return setMsg({ ok: false, text: "That file isn't valid JSON, so nothing was changed." });
    }
    if (!confirm('Restoring replaces everything currently in Habito on this device with the backup. Continue?')) return;
    const r = await restoreAll(raw);
    setMsg(r.ok ? { ok: true, text: 'Backup restored.' } : { ok: false, text: `${r.error} Nothing was changed.` });
  };
  const wipe = async () => {
    if (!confirm('Delete all Habito data on this device? This cannot be undone. Make a backup first if you might want it back.')) return;
    await deleteAll();
  };
  const lastBackup = localStorage.getItem('habito.lastBackup');

  return (
    <main className="screen">
      <header className="top mat">
        <div>
          <h1>{profile.name}</h1>
          <p className="sub" style={{ marginTop: 4 }}>{ageOn(profile.birthDate, today)} · {profile.heightCm} cm · {profile.sex === 'male' ? 'Male' : 'Female'}</p>
        </div>
        <Link className="btn sm" to="/edit-profile"><Pencil size={16} /> Edit</Link>
      </header>

      <section className="glass card stack mat" style={{ ['--i' as string]: 1 }}>
        <h3>Appearance</h3>
        <div className="seg" role="group" aria-label="Theme">
          {(['dark', 'light', 'system'] as ThemePref[]).map((t) => (
            <button key={t} type="button" aria-pressed={theme === t} onClick={() => { setTheme(t); setT(t); }}>{t[0].toUpperCase() + t.slice(1)}</button>
          ))}
        </div>
      </section>

      <section className="glass card stack ticks mat" style={{ ['--i' as string]: 2 }}>
        <h3>Your data</h3>
        <p className="sub">Everything Habito knows is stored only in this browser on this device. There is no account and no server. Clearing browser data or uninstalling removes it unless you have a backup.</p>
        <p className="mono muted">{lastBackup ? `Last backup ${lastBackup}` : 'No backup made yet'}</p>
        <button className="btn" onClick={backup}><Download size={18} /> Back up (JSON)</button>
        <button className="btn ghost" onClick={() => file.current?.click()}><Upload size={18} /> Restore from backup</button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) restore(f); }} />
        <button className="btn ghost" onClick={csv}><FileSpreadsheet size={18} /> Export history (CSV)</button>
        {msg && <p className={msg.ok ? 'note' : 'err'} role="status">{msg.text}</p>}
      </section>

      <section className="glass card stack mat" style={{ ['--i' as string]: 3 }}>
        <h3>About the numbers</h3>
        <p className="sub">Targets come from standard formulas (Mifflin-St Jeor, activity multipliers, the US Navy tape method). They are estimates, not measurements, and Habito is not medical advice. Talk to a doctor before big diet changes if you have a medical condition.</p>
      </section>

      <button className="btn danger mat" style={{ ['--i' as string]: 4 }} onClick={wipe}><Trash2 size={18} /> Delete all data</button>
    </main>
  );
}
