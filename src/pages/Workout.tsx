// Workout: this week's split, today's session with demos and a set logger built for mid-set use,
// sports/cardio logging, and same-burn alternatives when the plan can't happen.
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeftRight, Check, ChevronLeft, ChevronRight, Plus, Timer, Trash2, Undo2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import Demo from '../components/Demo.tsx';
import { addDays } from '../lib/calc.ts';
import { db, dayTraining, updatePlan, type Profile, type SetLog } from '../lib/db.ts';
import { weekdayIndex } from '../lib/meals.ts';
import { currentWeight, localToday } from '../lib/plan.ts';
import * as tr from '../lib/training.ts';
import { Stepper } from './Onboarding.tsx';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const fmt = (n: number) => n.toLocaleString('en-IN');
const dateLabel = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });
const range = (rx: tr.Prescription) => `${rx.sets} × ${rx.reps[0]}–${rx.reps[1]}${rx.unit === 'sec' ? ' s' : ''}`;
const rest = (s: number) => (s >= 60 ? `${s / 60} min` : `${s} s`).replace('.5 min', '½ min');

export default function Workout({ profile }: { profile: Profile }) {
  const today = localToday();
  const [date, setDate] = useState(today);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const weekStart = addDays(date, -weekdayIndex(date));
  const week = tr.trainingWeek(profile, weekStart);
  const planned = week[weekdayIndex(date)];
  const plan = useLiveQuery(async () => (await db.dayPlans.get(date)) ?? null, [date]);
  const sets = useLiveQuery(() => db.sets.where('date').equals(date).toArray(), [date]);
  const training = useLiveQuery(() => dayTraining(date), [date]);
  const weighIns = useLiveQuery(() => db.weighIns.orderBy('date').toArray(), []);
  const dayLog = useLiveQuery(async () => (await db.dayLogs.get(date)) ?? null, [date]);
  if (!sets || !training || !weighIns || dayLog === undefined || plan === undefined) return <main className="screen" aria-busy="true" />;

  const day = planned.session ? { ...planned, session: tr.withSwaps(profile, planned.session, plan?.exercises) } : planned;
  const open = day.session?.items.find((rx) => rx.exercise.id === openId) ?? null;
  const kg = currentWeight(profile, weighIns, date).kg;
  const allowance = tr.activityAllowance({ kg, activities: training.activities, strengthMinutes: training.trained ? profile.training.minutesPerSession : 0 });
  const stepsLeft = Math.max(0, Math.max(10_000, profile.stepsTarget) - (dayLog?.steps ?? 0));
  const walkKcal = tr.stepsKcal(stepsLeft, kg);
  const limits = tr.limitationsFrom(profile.training.limitations);

  return (
    <main className="screen">
      <header className="top mat">
        <div>
          <h1>Workout</h1>
          <p className="sub" style={{ marginTop: 4 }}>{date === today ? 'Today' : dateLabel(date)} · {day.session ? day.session.name : day.kind === 'recovery' ? 'Active recovery' : 'Rest day'}</p>
        </div>
        {date <= today && <button className="btn sm" onClick={() => setAdding(true)}><Plus size={18} /> Activity</button>}
      </header>

      <section className="stack mat" style={{ ['--i' as string]: 1 }} aria-label="Week">
        <div className="spread">
          <button className="btn icon ghost" aria-label="Previous week" onClick={() => setDate(addDays(weekStart, -7))}><ChevronLeft size={20} /></button>
          <span className="mono muted">{profile.training.daysPerWeek} sessions a week · {profile.training.minutesPerSession} min</span>
          <button className="btn icon ghost" aria-label="Next week" onClick={() => setDate(addDays(weekStart, 7))}><ChevronRight size={20} /></button>
        </div>
        <div className="day-toggle">
          {week.map((d, i) => (
            <button key={d.date} type="button" aria-pressed={d.date === date} className={d.date === today ? 'today' : ''}
              onClick={() => setDate(d.date)}>
              {DAYS[i]}{' '}
              <small>{d.session ? d.session.name.replace('Full body', 'Full').replace(/ ([A-C])$/, ' $1') : d.kind === 'recovery' ? 'Move' : 'Rest'}</small>
              <span className="sr-only">, {dateLabel(d.date)}</span>
            </button>
          ))}
        </div>
      </section>

      {day.session ? (
        <section className="glass card stack ticks mat" style={{ ['--i' as string]: 2 }} aria-label={day.session.name}>
          <div className="spread"><h3>{day.session.name}</h3><span className="mono muted">about {day.session.minutes} min</span></div>
          <ul className="meal-items">
            {day.session.items.map((rx) => {
              const done = sets.filter((s) => s.exerciseId === rx.exercise.id).length;
              return (
                <li key={rx.exercise.id}>
                  <button type="button" className="spread" style={{ all: 'unset', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', width: '100%', gap: 10, padding: '6px 0' }}
                    onClick={() => setOpenId(rx.exercise.id)}>
                    <span><span className="ex-name">{rx.exercise.name}</span><span className="sr-only">, </span><br /><small className="muted">{rx.planned ? 'swapped in · ' : ''}{rx.exercise.primary.join(', ')}</small></span>
                    <span className={`mono ${done >= rx.sets ? 'down' : 'muted'}`}>
                      <span aria-hidden="true">{done >= rx.sets ? <Check size={16} /> : `${done}/${rx.sets}`} · </span>{range(rx)}
                      <span className="sr-only">, {done} of {rx.sets} sets done</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {day.session.skipped.map((s) => <p key={s.pattern} className="note warn">No {tr.PATTERN_LABEL[s.pattern]} exercise: {s.reason}.</p>)}
          {limits.length > 0 && <p className="sub">Moves that strain your {limits.join(' or ')} are left out. Stop any exercise that causes sharp pain, and see a physiotherapist if it persists.</p>}
        </section>
      ) : (
        <section className="glass card stack mat" style={{ ['--i' as string]: 2 }}>
          <h3>{day.kind === 'recovery' ? 'Active recovery' : 'Rest day'}</h3>
          <p className="sub">Muscles grow between sessions. Keep your steps up, sleep well and hit your protein. Gentle mobility or yoga is welcome.</p>
        </section>
      )}

      {date === today && stepsLeft > 0 && (
        <section className="glass card stack mat" style={{ ['--i' as string]: 3 }}>
          <h3>Short on steps?</h3>
          <p className="sub">{fmt(stepsLeft)} steps left is about {Math.round(stepsLeft / 100)} minutes of walking, roughly {walkKcal} kcal <span className="tag">est.</span>. If walking isn't possible today, these burn about the same:</p>
          <ul className="meal-items">
            {tr.alternatives(walkKcal, kg).slice(0, 5).map((a) => <li key={a.id}><span>{a.name}</span><span>{a.minutes} min</span></li>)}
          </ul>
        </section>
      )}

      <section className="glass card stack mat" style={{ ['--i' as string]: 4 }}>
        <div className="spread"><h3>Activities</h3>{allowance > 0 && <span className="mono down">+{allowance} kcal to eat</span>}</div>
        {training.activities.length === 0 && !training.trained && <p className="sub">Sports, cycling, swimming and the like. Walks count through your steps, not here.</p>}
        <ul className="meal-items">
          {training.trained && <li><span>Strength session ({profile.training.minutesPerSession} min)</span><span>{tr.netKcal(tr.STRENGTH_MET, kg, profile.training.minutesPerSession)} kcal</span></li>}
          {training.activities.map((a) => (
            <li key={a.id}>
              <span>{tr.ACTIVITIES.find((x) => x.id === a.type)?.name ?? a.type} · {a.minutes} min</span>
              <span className="row">{a.kcal} kcal<button className="btn icon ghost" aria-label="Remove activity" onClick={() => db.activities.delete(a.id!)}><Trash2 size={16} /></button></span>
            </li>
          ))}
        </ul>
        {allowance > 0 && <p className="sub">Burn figures are net estimates (above what you'd burn resting). Burn estimates run high, so your calorie target goes up by half of them.</p>}
      </section>

      {open && day.session && (
        <ExerciseSheet rx={open} date={date} logged={sets.filter((s) => s.exerciseId === open.exercise.id)} onClose={() => setOpenId(null)}
          options={tr.swapOptions(profile, open, day.session)}
          onSwap={async (id) => {
            const from = open.planned ?? open.exercise.id;
            await updatePlan(date, (cur) => {
              const ex = { ...cur.exercises };
              if (id === from) delete ex[from]; else ex[from] = id;
              return { exercises: ex };
            });
            setOpenId(id);
          }} />
      )}
      {adding && <ActivitySheet date={date} kg={kg} onClose={() => setAdding(false)} />}
    </main>
  );
}

function ExerciseSheet({ rx, date, logged, onClose, options, onSwap }: {
  rx: tr.Prescription; date: string; logged: SetLog[]; onClose: () => void; options: tr.Prescription['exercise'][]; onSwap: (id: string) => void;
}) {
  const [swapping, setSwapping] = useState(false);
  const e = rx.exercise;
  const loaded = e.needs.length > 0;
  const last = useLiveQuery(async () => {
    const before = await db.sets.where('exerciseId').equals(e.id).filter((s) => s.date < date).toArray();
    const d = before.map((s) => s.date).sort().at(-1);
    return before.filter((s) => s.date === d).sort((a, b) => a.set - b.set);
  }, [e.id, date]);
  const next = logged.length + 1;
  const prev = logged.at(-1) ?? last?.[next - 1] ?? last?.at(-1);
  const [reps, setReps] = useState<number>(rx.unit === 'sec' ? rx.reps[0] : rx.reps[0]);
  const [weight, setWeight] = useState<number>(0);
  const [restUntil, setRestUntil] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (prev) { setReps(prev.reps ?? prev.seconds ?? rx.reps[0]); setWeight(prev.kg ?? 0); }
  }, [prev?.id, last?.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!restUntil) return;
    const id = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= restUntil) { navigator.vibrate?.(300); setRestUntil(null); }
    }, 250);
    return () => clearInterval(id);
  }, [restUntil]);

  const done = async () => {
    await db.sets.add({ date, exerciseId: e.id, set: next, ...(rx.unit === 'sec' ? { seconds: reps } : { reps }), ...(loaded && weight > 0 ? { kg: weight } : {}) });
    if (next < rx.sets) { setNow(Date.now()); setRestUntil(Date.now() + rx.restSec * 1000); }
  };
  const hint = last ? tr.progression(last.map((s) => ({ reps: s.reps ?? 0, kg: s.kg })), rx) : null;
  const left = restUntil ? Math.max(0, Math.ceil((restUntil - now) / 1000)) : 0;

  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={e.name}>
        <div className="grab" />
        {restUntil && (
          <div className="rest-timer" role="timer" aria-live="off">
            <span className="row"><Timer size={20} /> Rest {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span>
            <span className="row">
              <button className="btn sm ghost" onClick={() => setRestUntil(restUntil + 30_000)}>+30 s</button>
              <button className="btn sm ghost" onClick={() => setRestUntil(null)}>Skip</button>
            </span>
          </div>
        )}
        <div className="spread"><h2>{e.name}</h2><span className="mono muted">{range(rx)} · rest {rest(rx.restSec)}</span></div>
        <Demo demo={e.demo} label={e.name} />
        <p className="sub">{e.primary.join(', ')}{e.secondary.length ? ` · also ${e.secondary.join(', ').toLowerCase()}` : ''}</p>
        {last?.length ? (
          <p className="mono muted">Last time ({last[0].date.slice(5)}): {last.map((s) => `${s.reps ?? s.seconds}${s.kg ? `×${s.kg}kg` : ''}`).join(', ')}</p>
        ) : null}
        {hint && <p className="note">{hint}</p>}
        {logged.length === 0 && (options.length > 0 || rx.planned) && (
          swapping ? (
            <div className="stack" role="group" aria-label="Swap for">
              <span className="sub">Same muscles, your equipment:</span>
              <div className="chips">
                {options.map((o) => <button key={o.id} type="button" className="chip" onClick={() => { setSwapping(false); onSwap(o.id); }}>{o.name}</button>)}
              </div>
            </div>
          ) : (
            <button className="btn sm ghost" onClick={() => setSwapping(true)}><ArrowLeftRight size={16} /> Swap exercise</button>
          )
        )}

        {date > localToday() ? (
          <p className="note" style={{ marginTop: 10 }}>This session is planned for {dateLabel(date)}. Logging opens on the day.</p>
        ) : (
        <div className="stack" style={{ marginTop: 10 }}>
          {logged.map((s) => (
            <div key={s.id} className="set-row">
              <b className="mono">{s.set}</b>
              <span className="done">{s.reps ?? s.seconds} {rx.unit === 'sec' ? 's' : 'reps'}</span>
              <span className="done">{s.kg ? `${s.kg} kg` : loaded ? '–' : ''}</span>
              <Check className="done" size={20} aria-label="done" />
            </div>
          ))}
          <div className="set-row" aria-label={`Set ${next}`}>
            <b className="mono">{next}</b>
            <label><span className="sr-only">{rx.unit === 'sec' ? 'Seconds' : 'Reps'}</span>
              <input className="input" type="number" inputMode="numeric" value={reps || ''} onChange={(ev) => setReps(Number(ev.target.value))} aria-label={rx.unit === 'sec' ? 'Seconds' : 'Reps'} />
            </label>
            {loaded ? (
              <label><span className="sr-only">Weight in kg</span>
                <input className="input" type="number" inputMode="decimal" step="0.5" value={weight || ''} placeholder="kg" onChange={(ev) => setWeight(Number(ev.target.value))} aria-label="Weight in kg" />
              </label>
            ) : <span className="muted sub">bodyweight</span>}
            <button className="btn cta" style={{ minHeight: 52, padding: 0 }} onClick={done} disabled={!(reps > 0)} aria-label={`Log set ${next}`}><Check size={22} /></button>
          </div>
          {logged.length > 0 && (
            <button className="btn sm ghost" onClick={() => db.sets.delete(logged.at(-1)!.id!)}><Undo2 size={16} /> Undo last set</button>
          )}
        </div>
        )}

        <details style={{ marginTop: 12 }}>
          <summary className="sub" style={{ cursor: 'pointer' }}>How to do it well</summary>
          <ol className="sub" style={{ paddingLeft: 18 }}>{e.cues.map((c) => <li key={c}>{c}</li>)}</ol>
          <p className="sub" style={{ marginTop: 6 }}><b>Avoid:</b> {e.mistakes.join('; ').toLowerCase()}.</p>
        </details>
        <button className="btn ghost block" style={{ marginTop: 14 }} onClick={onClose}>Close</button>
      </div>
    </>
  );
}

function ActivitySheet({ date, kg, onClose }: { date: string; kg: number; onClose: () => void }) {
  const [type, setType] = useState<string>('cycling');
  const [minutes, setMinutes] = useState(30);
  const met = tr.metOf(type);
  const kcal = tr.netKcal(met, kg, minutes);
  const save = async () => {
    await db.activities.add({ date, type, minutes, kcal });
    onClose();
  };
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Add activity">
        <div className="grab" />
        <h2>Add activity</h2>
        <div className="chips" style={{ marginTop: 12 }}>
          {tr.ACTIVITIES.map((a) => <button key={a.id} type="button" className="chip" aria-pressed={type === a.id} onClick={() => setType(a.id)}>{a.name}</button>)}
        </div>
        <div className="spread" style={{ marginTop: 14 }}>
          <div><b>{kcal} kcal</b> <span className="tag">est.</span><br /><span className="sub">net burn · adds {Math.round(kcal / 2 / 5) * 5} kcal to eat</span></div>
          <Stepper label="minutes" value={minutes} min={5} max={240} step={5} onChange={setMinutes} />
        </div>
        <p className="sub" style={{ marginTop: 10 }}>Same burn instead: {tr.alternatives(kcal, kg, type).slice(0, 3).map((a) => `${a.minutes} min ${a.name.toLowerCase()}`).join(', ')}.</p>
        <div className="row" style={{ marginTop: 16 }}>
          <button className="btn ghost" style={{ flex: 1 }} onClick={onClose}>Cancel</button>
          <button className="btn cta" style={{ flex: 2 }} onClick={save}>Save</button>
        </div>
      </div>
    </>
  );
}
