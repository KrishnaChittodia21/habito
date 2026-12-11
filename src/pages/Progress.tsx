// Progress: weight trend vs plan with an honest projection, body measurements over time, composition estimates.
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { daysBetween, type WeighIn } from '../lib/calc.ts';
import { db, type Measurement, type MeasurementKey, type Profile } from '../lib/db.ts';
import { bodyEstimate, currentWeight, journey, localToday, type Journey } from '../lib/plan.ts';

const fmt = (n: number, d = 1) => n.toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
const short = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const KEYS: { k: MeasurementKey; t: string }[] = [
  { k: 'waist', t: 'Waist' }, { k: 'abdomen', t: 'Abdomen' }, { k: 'chest', t: 'Chest' }, { k: 'hip', t: 'Hip' }, { k: 'neck', t: 'Neck' },
  { k: 'shoulders', t: 'Shoulders' }, { k: 'biceps', t: 'Biceps' }, { k: 'forearm', t: 'Forearm' }, { k: 'thigh', t: 'Thigh' }, { k: 'calf', t: 'Calf' },
];

export default function Progress({ profile }: { profile: Profile }) {
  const today = localToday();
  const weighIns = useLiveQuery(() => db.weighIns.orderBy('date').toArray(), []);
  const measures = useLiveQuery(() => db.measurements.orderBy('date').toArray(), []);
  const [adding, setAdding] = useState(false);
  if (!weighIns || !measures) return <main className="screen" aria-busy="true" />;

  const j = journey(profile, weighIns, today);
  const w = currentWeight(profile, weighIns, today);
  const first = measures[0];
  const latest = measures.at(-1);
  const estFirst = first ? bodyEstimate(profile, first, weightOn(weighIns, first.date) ?? profile.startKg) : null;
  const estLast = latest && latest !== first ? bodyEstimate(profile, latest, weightOn(weighIns, latest.date) ?? w.kg) : null;

  return (
    <main className="screen">
      <header className="top mat">
        <div>
          <h1>Progress</h1>
          <p className="sub" style={{ marginTop: 4 }}>Since {short(profile.startDate)} · {Math.max(0, Math.round(daysBetween(profile.startDate, today) / 7))} weeks</p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="num" style={{ fontSize: 26 }}>{fmt(j.smoothed.at(-1)?.kg ?? profile.startKg)}<small className="sub"> kg</small></div>
          <div className="mono muted">7-day avg</div>
        </div>
      </header>

      <section className="glass card stack ticks mat" style={{ ['--i' as string]: 1 }}>
        <div className="spread"><h3>Weight</h3><span className={`mono ${j.changeKg <= 0 ? 'down' : 'up'}`}>{j.changeKg <= 0 ? '−' : '+'}{fmt(Math.abs(j.changeKg))} kg</span></div>
        <WeightChart j={j} raw={weighIns} target={profile.targetKg} today={today} />
        <div className="legend">
          <span><i />Measured, 7-day avg</span>
          <span><i className="plan" />Plan {fmt(Math.abs(j.plan[1] ? j.plan[1].kg - j.plan[0].kg : 0), 2)} kg/wk</span>
          {j.projectedEta && <span><i className="proj" />Projected at {fmt(Math.abs(j.observedRate!), 2)} kg/wk</span>}
        </div>
        {j.projectedEta ? (
          <p className="sub">{fmt(Math.abs(j.remainingKg))} kg to go. At your current pace: <span className="proj">{short(j.projectedEta.date)} {j.projectedEta.date.slice(0, 4)}</span> <span className="tag proj">projected</span>, range {short(j.projectedEta.earliest)} to {short(j.projectedEta.latest)}. Not a guarantee.</p>
        ) : (
          <p className="sub">A projection from your own trend appears once you have weigh-ins spread over at least a week.</p>
        )}
      </section>

      <section className="glass card stack mat" style={{ ['--i' as string]: 2 }}>
        <div className="spread">
          <h3>Body composition</h3>
          <span className="tag">est. · US Navy method</span>
        </div>
        {estFirst?.bodyFatPct != null ? (
          <table className="data">
            <thead><tr><th /><th className="n">{short(estFirst.date)}</th>{estLast && <th className="n">{short(estLast.date)}</th>}</tr></thead>
            <tbody>
              <Row label="Body fat" a={estFirst.bodyFatPct} b={estLast?.bodyFatPct} unit="%" est={!estFirst.measured} />
              <Row label="Fat mass" a={estFirst.fatKg} b={estLast?.fatKg} unit=" kg" est />
              <Row label="Lean mass" a={estFirst.leanKg} b={estLast?.leanKg} unit=" kg" est />
              <Row label="Waist ÷ height" a={estFirst.waistToHeight} b={estLast?.waistToHeight} unit="" d={2} />
            </tbody>
          </table>
        ) : (
          <p className="sub">Add your waist and neck measurements{profile.sex === 'female' ? ' (and hip)' : ''} to estimate body fat, fat mass and lean mass.</p>
        )}
        <p className="sub">Estimates from tape measurements typically land within a few percent of a DEXA scan. BMI is shown nowhere as body fat: it can't tell muscle from fat.</p>
      </section>

      <section className="glass card stack mat" style={{ ['--i' as string]: 3 }}>
        <div className="spread">
          <h3>Measurements</h3>
          <button className="btn sm" onClick={() => setAdding(true)}><Plus size={16} /> Add</button>
        </div>
        {first ? (
          <table className="data">
            <thead><tr><th>cm</th><th className="n">{short(first.date)}</th>{latest !== first && <th className="n">{short(latest!.date)}</th>}{latest !== first && <th className="n">Δ</th>}</tr></thead>
            <tbody>
              {KEYS.filter(({ k }) => first.cm[k] != null || latest?.cm[k] != null).map(({ k, t }) => {
                const a = first.cm[k], b = latest !== first ? latest?.cm[k] : undefined;
                const d = a != null && b != null ? b - a : null;
                return (
                  <tr key={k}>
                    <td>{t}</td>
                    <td className="n">{a != null ? fmt(a) : '–'}</td>
                    {latest !== first && <td className="n">{b != null ? fmt(b) : '–'}</td>}
                    {latest !== first && <td className={`n ${d == null || d === 0 ? '' : d < 0 ? 'down' : 'up'}`}>{d == null ? '' : `${d > 0 ? '+' : d < 0 ? '−' : ''}${fmt(Math.abs(d))}`}</td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <p className="sub">No measurements yet. Measuring once a month shows change the scale can miss.</p>
        )}
      </section>

      <section className="glass card stack mat" style={{ ['--i' as string]: 4 }}>
        <h3>Weigh-ins</h3>
        {weighIns.length === 0 && <p className="sub">None yet.</p>}
        <ul className="stack" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 0 }}>
          {[...weighIns].reverse().slice(0, 14).map((x) => (
            <li key={x.date} className="spread" style={{ borderBottom: '1px solid var(--line)', padding: '4px 0' }}>
              <span>{short(x.date)}</span>
              <span className="row"><b className="num">{fmt(x.kg)} kg</b>
                <button className="btn icon ghost" aria-label={`Delete weigh-in on ${short(x.date)}`} onClick={() => db.weighIns.delete(x.date)}><Trash2 size={16} /></button>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {adding && <MeasureSheet previous={latest} onClose={() => setAdding(false)} />}
    </main>
  );
}

function weightOn(ws: WeighIn[], date: string) {
  return ws.filter((x) => x.date <= date).at(-1)?.kg;
}

function Row({ label, a, b, unit, est, d = 1 }: { label: string; a: number | null; b?: number | null; unit: string; est?: boolean; d?: number }) {
  const v = (x: number | null | undefined) => (x == null ? '–' : <span className={est ? 'est' : ''}>{fmt(x, d)}{unit}</span>);
  return <tr><td>{label}</td><td className="n">{v(a)}</td>{b !== undefined && <td className="n">{v(b)}</td>}</tr>;
}

function WeightChart({ j, raw, target, today }: { j: Journey; raw: WeighIn[]; target: number; today: string }) {
  const W = 340, H = 170, pad = { l: 30, r: 8, t: 10, b: 20 };
  const start = j.plan[0].date;
  const end = [today, j.plan.at(-1)!.date, j.projectedEta?.latest].filter(Boolean).sort().at(-1)!;
  const span = Math.max(14, daysBetween(start, end));
  const all = [...j.plan.map((p) => p.kg), ...raw.map((r) => r.kg), target];
  const lo = Math.floor(Math.min(...all) - 0.5), hi = Math.ceil(Math.max(...all) + 0.5);
  const x = (iso: string) => pad.l + (daysBetween(start, iso) / span) * (W - pad.l - pad.r);
  const y = (kg: number) => pad.t + ((hi - kg) / (hi - lo)) * (H - pad.t - pad.b);
  const line = (pts: WeighIn[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)} ${y(p.kg).toFixed(1)}`).join(' ');
  const ticks = Array.from({ length: 4 }, (_, i) => lo + ((hi - lo) * i) / 3);
  const months: string[] = [];
  for (let d = new Date(`${start.slice(0, 7)}-01T00:00:00Z`); d.toISOString().slice(0, 10) <= end; d.setUTCMonth(d.getUTCMonth() + 1)) months.push(d.toISOString().slice(0, 10));
  const last = j.smoothed.at(-1);
  const p = j.projectedEta;

  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Weight chart: ${raw.length} weigh-ins, target ${target} kg`}>
      {ticks.map((t) => (
        <g key={t}><line className="gridl" x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} /><text x={0} y={y(t) + 4}>{Math.round(t)}</text></g>
      ))}
      {months.filter((m) => m >= start).map((m, i) => (i % Math.ceil(months.length / 6) === 0 ? (
        <text key={m} x={x(m)} y={H - 4} textAnchor="middle">{new Date(`${m}T00:00:00`).toLocaleDateString('en-IN', { month: 'short' })}</text>
      ) : null))}
      <line className="gridl" x1={x(today)} x2={x(today)} y1={pad.t} y2={H - pad.b} strokeDasharray="2 3" />
      <path className="plan" d={line(j.plan)} />
      {p && last && (
        <>
          <path className="range" d={`M${x(last.date)} ${y(last.kg)} L${x(p.earliest)} ${y(target)} L${x(p.latest)} ${y(target)} Z`} />
          <path className="proj" d={`M${x(last.date)} ${y(last.kg)} L${x(p.date)} ${y(target)}`} />
        </>
      )}
      {raw.map((r) => <circle key={r.date} cx={x(r.date)} cy={y(r.kg)} r={1.6} fill="var(--ink2)" opacity=".5" />)}
      {j.smoothed.length > 1 && <path className="actual" d={line(j.smoothed)} />}
      {last && <circle className="dot" cx={x(last.date)} cy={y(last.kg)} r={3.5} />}
    </svg>
  );
}

function MeasureSheet({ previous, onClose }: { previous?: Measurement; onClose: () => void }) {
  const today = localToday();
  const [date, setDate] = useState(today);
  const [cm, setCm] = useState<Measurement['cm']>({});
  const [bf, setBf] = useState('');
  const [error, setError] = useState('');
  const save = async () => {
    const clean = Object.fromEntries(Object.entries(cm).filter(([, v]) => v != null && !Number.isNaN(v)));
    if (Object.values(clean).some((v) => !(v! > 10 && v! < 250))) return setError('Measurements should be between 10 and 250 cm.');
    const fat = bf ? Number(bf) : undefined;
    if (fat != null && !(fat > 2 && fat < 70)) return setError('Body fat should be between 2 and 70%.');
    if (!Object.keys(clean).length && fat == null) return setError('Enter at least one measurement.');
    await db.measurements.put({ date, cm: clean, bodyFatPct: fat });
    onClose();
  };
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Add measurements">
        <div className="grab" />
        <h2>Add measurements</h2>
        <label className="field" style={{ marginTop: 12 }}><span>Date</span><input className="input" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <div className="grid2" style={{ marginTop: 12 }}>
          {KEYS.map(({ k, t }) => (
            <label key={k} className="field"><span>{t} (cm)</span>
              <input className="input" type="number" inputMode="decimal" step="0.5" placeholder={previous?.cm[k]?.toString() ?? ''}
                onChange={(e) => setCm((o) => ({ ...o, [k]: e.target.value === '' ? undefined : Number(e.target.value) }))} />
            </label>
          ))}
          <label className="field"><span>Body fat % (measured only)</span><input className="input" type="number" inputMode="decimal" value={bf} onChange={(e) => setBf(e.target.value)} /></label>
        </div>
        {error && <p className="err" role="alert" style={{ marginTop: 8 }}>{error}</p>}
        <div className="row" style={{ marginTop: 16 }}>
          <button className="btn ghost" style={{ flex: 1 }} onClick={onClose}>Cancel</button>
          <button className="btn cta" style={{ flex: 2 }} onClick={save}>Save</button>
        </div>
      </div>
    </>
  );
}
