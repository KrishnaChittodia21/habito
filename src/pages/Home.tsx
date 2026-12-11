// Home: the hologram body is the dashboard (designs/b-hologram) with today's numbers pinned to it, and liquid
// meters (designs/c-aurora) for intake and movement. Only logged data and labelled estimates appear here.
import { useLiveQuery } from 'dexie-react-hooks';
import { Droplet, Footprints, Plus, Scale } from 'lucide-react';
import { useState } from 'react';
import HoloStage from '../components/HoloStage.tsx';
import LiquidMeter from '../components/LiquidMeter.tsx';
import { db, updateDay, type DayLog, type Profile } from '../lib/db.ts';
import { bodyEstimate, currentWeight, dailyTargets, journey, localToday } from '../lib/plan.ts';

const fmt = (n: number, d = 0) => n.toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
const dateLabel = (iso: string, opts: Intl.DateTimeFormatOptions) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', opts);

export default function Home({ profile }: { profile: Profile }) {
  const today = localToday();
  const weighIns = useLiveQuery(() => db.weighIns.orderBy('date').toArray(), []);
  const log = useLiveQuery(async () => (await db.dayLogs.get(today)) ?? { date: today }, [today]);
  const lastMeasure = useLiveQuery(() => db.measurements.orderBy('date').last(), []);
  const [sheet, setSheet] = useState(false);
  if (!weighIns || !log) return <main className="screen" aria-busy="true" />;

  const w = currentWeight(profile, weighIns, today);
  const t = dailyTargets(profile, w.kg, today);
  const j = journey(profile, weighIns, today);
  const est = lastMeasure ? bodyEstimate(profile, lastMeasure, w.kg) : null;
  const weekday = (new Date(`${today}T00:00:00`).getDay() + 6) % 7; // Monday = 0
  const veg = profile.diet.week[weekday] === 'veg';
  const eatenKcal = 0; // food logging arrives with the Nutrition module
  const eatenProtein = 0;
  const steps = log.steps ?? 0;
  const water = log.waterMl ?? 0;
  const weighedToday = w.date === today && w.measured;

  const addWater = (ml: number) => updateDay(today, (d) => ({ waterMl: Math.max(0, (d.waterMl ?? 0) + ml) }));

  return (
    <main className="screen">
      <header className="top mat">
        <div>
          <h1>{dateLabel(today, { weekday: 'long' })}</h1>
          <p className="sub row" style={{ gap: 6, marginTop: 4 }}>
            <span className={`vegmark ${veg ? 'v' : 'nv'}`} aria-hidden="true" />
            {dateLabel(today, { day: 'numeric', month: 'short' })} · {veg ? 'Veg day' : 'Non-veg day'}
          </p>
        </div>
        <button className="btn sm" onClick={() => setSheet(true)}><Plus size={18} /> Log</button>
      </header>

      <HoloStage label={`Hologram of your body. Weight ${fmt(w.kg, 1)} kg, ${fmt(t.kcal - eatenKcal)} kcal left today.`}>
        <div className="hud glass ticks mat" style={{ ['--i' as string]: 2, left: 0, top: 8 }} data-part="chest">
          <div className="lab">{weighedToday ? 'WEIGHT · TODAY' : w.measured ? `WEIGHT · ${dateLabel(w.date, { day: 'numeric', month: 'short' }).toUpperCase()}` : 'WEIGHT · START'}</div>
          <div className="v">{fmt(w.kg, 1)}<small>kg</small></div>
          {Math.abs(j.changeKg) < 0.05 ? (
            <div className="mono muted">starting point</div>
          ) : (
            <div className={`mono ${j.changeKg < 0 ? 'down' : 'up'}`}>{j.changeKg < 0 ? '−' : '+'}{fmt(Math.abs(j.changeKg), 1)} kg since start</div>
          )}
        </div>
        {est?.bodyFatPct != null && (
          <div className="hud glass ticks mat" style={{ ['--i' as string]: 3, left: 0, top: 150 }} data-part="waist" {...(est.measured ? {} : { 'data-dashed': '' })}>
            <div className="lab">BODY FAT {est.measured ? '· MEASURED' : ''}</div>
            <div className="v"><span className={est.measured ? '' : 'est'}>{fmt(est.bodyFatPct, 1)}%</span></div>
            {!est.measured && <span className="tag">est. · Navy</span>}
          </div>
        )}
        <div className="hud glass ticks mat" style={{ ['--i' as string]: 4, right: 0, top: 8 }} data-part="belly">
          <div className="lab">ENERGY</div>
          <div className="v">{fmt(t.kcal - eatenKcal)}<small>kcal left</small></div>
        </div>
        <div className="hud glass ticks mat" style={{ ['--i' as string]: 5, right: 0, top: 104 }} data-part="arm">
          <div className="lab">PROTEIN</div>
          <div className="v">{fmt(t.macros.proteinG - eatenProtein)}<small>g left</small></div>
        </div>
        <div className="hud glass ticks mat" style={{ ['--i' as string]: 6, right: 0, top: 200 }} data-part="foot">
          <div className="lab">STEPS</div>
          <div className="v">{fmt(Math.max(0, t.steps - steps))}<small>to {fmt(t.steps / 1000)}k</small></div>
        </div>
      </HoloStage>

      <section className="glass card mat" style={{ ['--i' as string]: 7 }} aria-label="Today's intake and movement">
        <div className="meters">
          <LiquidMeter label="Calories" value={eatenKcal} max={t.kcal} shown={fmt(eatenKcal)} sub={`/${fmt(t.kcal)} kcal`} colors={['#FFD29A', '#FF8A3D']} glow="#FFB35C" />
          <LiquidMeter label="Protein" value={eatenProtein} max={t.macros.proteinG} shown={`${eatenProtein} g`} sub={`/${t.macros.proteinG} g`} colors={['#C9B8FF', '#7C5CFF']} glow="#A78BFA" />
          <LiquidMeter label="Water" value={water} max={t.waterMl} shown={`${fmt(water / 1000, 1)} L`} sub={`/${fmt(t.waterMl / 1000, 1)} L`} colors={['#A6F7FF', '#2A8CFF']} glow="#7EF0FF" />
          <LiquidMeter label="Steps" value={steps} max={t.steps} shown={fmt(steps)} sub={`/${fmt(t.steps)}`} colors={['#B8FFE0', '#1FBF8A']} glow="#5EF2B5" />
        </div>
        <div className="row" style={{ marginTop: 14 }}>
          <button className="btn sm ghost" style={{ flex: 1 }} onClick={() => addWater(250)}><Droplet size={16} /> +250 ml</button>
          <button className="btn sm ghost" style={{ flex: 1 }} onClick={() => setSheet(true)}><Footprints size={16} /> Steps</button>
          <button className="btn sm ghost" style={{ flex: 1 }} onClick={() => setSheet(true)}><Scale size={16} /> Weight</button>
        </div>
        <p className="sub" style={{ marginTop: 10 }}>Meals log into these meters once the Nutrition tab is built. Steps are entered by hand: Habito doesn't read your phone's step counter.</p>
      </section>

      {!weighedToday && (
        <button className="btn cta block mat" style={{ ['--i' as string]: 8 }} onClick={() => setSheet(true)}>
          <Scale size={18} /> Log this morning's weight
        </button>
      )}

      <section className="glass card stack mat" style={{ ['--i' as string]: 9 }}>
        <div className="spread"><h3>Journey</h3><span className="mono muted">{fmt(profile.startKg, 1)} → {fmt(profile.targetKg, 1)} kg</span></div>
        <div className="bar"><i style={{ ['--w' as string]: `${Math.max(0, Math.min(100, ((profile.startKg - (j.smoothed.at(-1)?.kg ?? profile.startKg)) / (profile.startKg - profile.targetKg)) * 100))}%` }} /></div>
        <p className="sub">
          {j.projectedEta ? (
            <>At your current {fmt(Math.abs(j.observedRate!), 2)} kg/week: <span className="proj">{dateLabel(j.projectedEta.date, { month: 'short', year: 'numeric' })}</span> <span className="tag proj">projected</span> (range {dateLabel(j.projectedEta.earliest, { month: 'short' })}–{dateLabel(j.projectedEta.latest, { month: 'short' })})</>
          ) : j.planEta && j.planEta.weeks > 0 ? (
            <>Planned arrival <span className="proj">{dateLabel(j.planEta.date, { month: 'short', year: 'numeric' })}</span> <span className="tag proj">projected</span>. A projection from your own trend appears after a week of weigh-ins.</>
          ) : (
            'Keep logging your weight to see your trend.'
          )}
        </p>
      </section>

      {sheet && <LogSheet log={log} weighedKg={weighedToday ? w.kg : undefined} onClose={() => setSheet(false)} />}
    </main>
  );
}

function LogSheet({ log, weighedKg, onClose }: { log: DayLog; weighedKg?: number; onClose: () => void }) {
  const [kg, setKg] = useState(weighedKg?.toString() ?? '');
  const [steps, setSteps] = useState(log.steps?.toString() ?? '');
  const [water, setWater] = useState(log.waterMl?.toString() ?? '');
  const [sleep, setSleep] = useState(log.sleepMin ? (log.sleepMin / 60).toString() : '');
  const [error, setError] = useState('');
  const num = (s: string) => (s.trim() === '' ? undefined : Number(s));

  const save = async () => {
    const k = num(kg), st = num(steps), wa = num(water), sl = num(sleep);
    if (k != null && !(k >= 30 && k <= 250)) return setError('Weight should be between 30 and 250 kg.');
    if (st != null && !(st >= 0 && st <= 100_000)) return setError('Steps should be between 0 and 100,000.');
    if (wa != null && !(wa >= 0 && wa <= 10_000)) return setError('Water should be between 0 and 10,000 ml.');
    if (sl != null && !(sl >= 0 && sl <= 24)) return setError('Sleep should be between 0 and 24 hours.');
    await db.transaction('rw', db.dayLogs, db.weighIns, async () => {
      await updateDay(log.date, () => ({ steps: st, waterMl: wa, sleepMin: sl == null ? undefined : Math.round(sl * 60) }));
      if (k != null) await db.weighIns.put({ date: log.date, kg: k });
    });
    onClose();
  };

  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Log today">
        <div className="grab" />
        <h2>Log today</h2>
        <div className="grid2" style={{ marginTop: 14 }}>
          <label className="field"><span>Weight (kg)</span><input className="input" type="number" inputMode="decimal" step="0.1" value={kg} onChange={(e) => setKg(e.target.value)} autoFocus /></label>
          <label className="field"><span>Steps</span><input className="input" type="number" inputMode="numeric" value={steps} onChange={(e) => setSteps(e.target.value)} /></label>
          <label className="field"><span>Water (ml)</span><input className="input" type="number" inputMode="numeric" step="50" value={water} onChange={(e) => setWater(e.target.value)} /></label>
          <label className="field"><span>Sleep (hours)</span><input className="input" type="number" inputMode="decimal" step="0.25" value={sleep} onChange={(e) => setSleep(e.target.value)} /></label>
        </div>
        <p className="sub" style={{ marginTop: 10 }}>Weigh at the same time each day, ideally after waking. Daily weight swings of 1 kg are normal; Habito uses the 7-day average.</p>
        {error && <p className="err" role="alert" style={{ marginTop: 8 }}>{error}</p>}
        <div className="row" style={{ marginTop: 16 }}>
          <button className="btn ghost" style={{ flex: 1 }} onClick={onClose}>Cancel</button>
          <button className="btn cta" style={{ flex: 2 }} onClick={save}>Save</button>
        </div>
      </div>
    </>
  );
}
