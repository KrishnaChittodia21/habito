// Onboarding (and later, profile editing): eight short steps, validated one at a time, then a plan preview.
import { ArrowLeft, ArrowRight, Minus, Plus, Upload } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ActivityLevel, Goal, Sex } from '../lib/calc.ts';
import { db, restoreAll, type DietDay, type Measurement, type MeasurementKey, type Profile, type WeekPattern } from '../lib/db.ts';
import { ageOn, dailyTargets, journey, localToday } from '../lib/plan.ts';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const ACTIVITY: { v: ActivityLevel; t: string; d: string }[] = [
  { v: 'sedentary', t: 'Mostly sitting', d: 'Desk job, little walking outside workouts' },
  { v: 'light', t: 'Lightly active', d: 'Some walking most days, on your feet now and then' },
  { v: 'moderate', t: 'Moderately active', d: 'On your feet a lot, or a physical commute' },
  { v: 'very', t: 'Very active', d: 'Physical job, or hard training most days' },
  { v: 'extra', t: 'Extremely active', d: 'Heavy manual work plus training' },
];
const GOALS: { v: Goal; t: string }[] = [
  { v: 'lose', t: 'Lose fat' },
  { v: 'recomp', t: 'Recomp' },
  { v: 'gain', t: 'Build muscle' },
  { v: 'maintain', t: 'Maintain' },
];
const FOCUS = ['Fat loss', 'Weight loss', 'Muscle gain', 'Strength', 'Endurance', 'General fitness', 'Keep current physique'];
const MEASURES: { k: MeasurementKey; t: string }[] = [
  { k: 'waist', t: 'Waist (at navel)' }, { k: 'neck', t: 'Neck' }, { k: 'abdomen', t: 'Abdomen' }, { k: 'hip', t: 'Hip' },
  { k: 'chest', t: 'Chest' }, { k: 'shoulders', t: 'Shoulders' }, { k: 'biceps', t: 'Biceps' }, { k: 'forearm', t: 'Forearm' },
  { k: 'thigh', t: 'Thigh' }, { k: 'calf', t: 'Calf' },
];
const CUISINES = ['North Indian', 'South Indian', 'Bengali', 'Gujarati', 'Maharashtrian', 'Punjabi', 'Continental'];
const EQUIPMENT = ['Dumbbells', 'Barbell', 'Machines', 'Cables', 'Pull-up bar', 'Resistance bands', 'Kettlebell', 'Treadmill', 'Cycle'];
const AREAS = ['Chest', 'Back', 'Shoulders', 'Arms', 'Core', 'Glutes', 'Legs', 'Cardio', 'Mobility'];

function blank(today: string): Profile {
  return {
    id: 'me', name: '', sex: 'male', birthDate: '', heightCm: 0, activity: 'light', experience: 'beginner', goal: 'lose',
    focus: ['Fat loss'], startDate: today, startKg: 0, targetKg: 0, rateKgPerWeek: 0.5, stepsTarget: 10_000,
    diet: { week: ['nonveg', 'veg', 'nonveg', 'nonveg', 'nonveg', 'veg', 'nonveg'], eggs: true, dairy: true, chicken: true, fish: true,
      mutton: false, allergies: [], dislikes: [], cuisine: ['North Indian'], mealsPerDay: 5 },
    training: { daysPerWeek: 4, minutesPerSession: 60, gym: true, home: false, equipment: [], focusAreas: [], limitations: '' },
    createdAt: new Date().toISOString(),
  };
}

const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
const csv = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);

function Num({ label, value, onChange, unit, hint, error, step = 0.1 }: { label: string; value: number | undefined; onChange: (n: number | undefined) => void; unit: string; hint?: string; error?: string; step?: number }) {
  return (
    <label className="field">
      <span>{label}</span>
      <div className="row">
        <input className="input" type="number" inputMode="decimal" step={step} value={value || ''} aria-invalid={!!error}
          onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))} />
        <span className="mono muted" style={{ minWidth: 28 }}>{unit}</span>
      </div>
      {error ? <small className="err">{error}</small> : hint ? <small>{hint}</small> : null}
    </label>
  );
}

export function Stepper({ value, min, max, step = 1, onChange, label }: { value: number; min: number; max: number; step?: number; onChange: (n: number) => void; label: string }) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" aria-label={`Fewer ${label}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))}><Minus size={18} /></button>
      <output aria-live="polite">{value.toLocaleString('en-IN')}</output>
      <button type="button" aria-label={`More ${label}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))}><Plus size={18} /></button>
    </div>
  );
}

function Chips({ options, selected, onToggle }: { options: string[]; selected: string[]; onToggle: (v: string) => void }) {
  return (
    <div className="chips">
      {options.map((o) => (
        <button key={o} type="button" className="chip" aria-pressed={selected.includes(o)} onClick={() => onToggle(o)}>{o}</button>
      ))}
    </div>
  );
}

export default function Onboarding({ existing }: { existing?: Profile }) {
  const today = localToday();
  const nav = useNavigate();
  const [p, setP] = useState<Profile>(existing ?? blank(today));
  const [m, setM] = useState<Measurement['cm']>({});
  const [bodyFat, setBodyFat] = useState<number>();
  const [step, setStep] = useState(0);
  const [tried, setTried] = useState(false);
  const [custom, setCustom] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<Profile>) => setP((x) => ({ ...x, ...patch }));
  const setDiet = (patch: Partial<Profile['diet']>) => setP((x) => ({ ...x, diet: { ...x.diet, ...patch } }));
  const setTraining = (patch: Partial<Profile['training']>) => setP((x) => ({ ...x, training: { ...x.training, ...patch } }));

  const age = p.birthDate ? ageOn(p.birthDate, today) : NaN;
  const errors: Record<string, string> = {};
  if (step === 0) {
    if (!p.name.trim()) errors.name = 'Add a name or nickname.';
    if (!(age >= 16 && age <= 90)) errors.birthDate = 'Habito is built for ages 16 to 90.';
    if (!(p.heightCm >= 120 && p.heightCm <= 230)) errors.height = 'Enter your height in cm (120 to 230).';
  }
  if (step === 1) {
    if (!(p.startKg >= 30 && p.startKg <= 250)) errors.start = 'Enter your weight in kg (30 to 250).';
    if (!(p.targetKg >= 30 && p.targetKg <= 250)) errors.target = 'Enter a target in kg (30 to 250).';
    else if (p.goal === 'lose' && p.targetKg >= p.startKg) errors.target = 'For fat loss the target should be below your current weight.';
    else if (p.goal === 'gain' && p.targetKg <= p.startKg) errors.target = 'To build muscle the target should be above your current weight.';
  }
  const valid = Object.keys(errors).length === 0;
  const steps: { title: string; lede: string; body: ReactNode }[] = [
    {
      title: existing ? 'Edit your profile' : 'Welcome to Habito',
      lede: 'A few details so every target is worked out for you. Everything stays on this phone.',
      body: (
        <>
          <label className="field"><span>Name or nickname</span>
            <input className="input" value={p.name} autoComplete="nickname" aria-invalid={tried && !!errors.name} onChange={(e) => set({ name: e.target.value })} />
            {tried && errors.name && <small className="err">{errors.name}</small>}
          </label>
          <div className="field"><span>Sex (used by the energy and body-fat formulas)</span>
            <div className="seg">
              {(['male', 'female'] as Sex[]).map((s) => (
                <button key={s} type="button" aria-pressed={p.sex === s} onClick={() => set({ sex: s })}>{s === 'male' ? 'Male' : 'Female'}</button>
              ))}
            </div>
          </div>
          <label className="field"><span>Date of birth</span>
            <input className="input" type="date" max={today} value={p.birthDate} aria-invalid={tried && !!errors.birthDate} onChange={(e) => set({ birthDate: e.target.value })} />
            {tried && errors.birthDate ? <small className="err">{errors.birthDate}</small> : age >= 0 && <small>{age} years</small>}
          </label>
          <Num label="Height" unit="cm" step={0.5} value={p.heightCm} onChange={(n) => set({ heightCm: n ?? 0 })} error={tried ? errors.height : undefined} />
        </>
      ),
    },
    {
      title: 'Weight and goal',
      lede: 'Pick what you are working towards. You can change it any time and the whole plan recalculates.',
      body: (
        <>
          <div className="seg" role="group" aria-label="Main goal">
            {GOALS.map((g) => (<button key={g.v} type="button" aria-pressed={p.goal === g.v} onClick={() => set({ goal: g.v })}>{g.t}</button>))}
          </div>
          <div className="grid2">
            <Num label={existing ? 'Starting weight' : 'Current weight'} unit="kg" value={p.startKg} onChange={(n) => set({ startKg: n ?? 0 })} error={tried ? errors.start : undefined} />
            <Num label="Target weight" unit="kg" value={p.targetKg} onChange={(n) => set({ targetKg: n ?? 0 })} error={tried ? errors.target : undefined} />
          </div>
          {(p.goal === 'lose' || p.goal === 'gain') && (
            <label className="field"><span>Pace: {p.rateKgPerWeek.toFixed(2)} kg per week</span>
              <input type="range" min={0.1} max={p.goal === 'lose' ? 1 : 0.5} step={0.05} value={p.rateKgPerWeek} onChange={(e) => set({ rateKgPerWeek: Number(e.target.value) })} />
              <small>{p.goal === 'lose' ? 'Around 0.5% of body weight a week is sustainable. Habito caps loss at 1% a week.' : 'Slow gains keep it lean. Habito caps gain at 0.5% of body weight a week.'}</small>
            </label>
          )}
          <div className="field"><span>Also working on</span>
            <Chips options={[...FOCUS, ...p.focus.filter((f) => !FOCUS.includes(f))]} selected={p.focus} onToggle={(v) => set({ focus: toggle(p.focus, v) })} />
            <div className="row">
              <input className="input" placeholder="Add your own goal" value={custom} onChange={(e) => setCustom(e.target.value)} />
              <button type="button" className="btn sm" disabled={!custom.trim()} onClick={() => { set({ focus: [...p.focus, custom.trim()] }); setCustom(''); }}>Add</button>
            </div>
          </div>
        </>
      ),
    },
    {
      title: 'Your day',
      lede: 'How much you move outside planned workouts. Workouts and walks you add later are counted on top, once.',
      body: (
        <>
          <div className="stack" role="radiogroup" aria-label="Activity level">
            {ACTIVITY.map((a) => (
              <button key={a.v} type="button" role="radio" aria-checked={p.activity === a.v} className="glass card" onClick={() => set({ activity: a.v })}
                style={{ textAlign: 'left', cursor: 'pointer', borderColor: p.activity === a.v ? 'var(--cyan)' : undefined }}>
                <b>{a.t}</b><br /><span className="sub">{a.d}</span>
              </button>
            ))}
          </div>
          <div className="field"><span>Training experience</span>
            <div className="seg">
              {(['beginner', 'intermediate', 'advanced'] as const).map((x) => (
                <button key={x} type="button" aria-pressed={p.experience === x} onClick={() => set({ experience: x })}>{x[0].toUpperCase() + x.slice(1)}</button>
              ))}
            </div>
          </div>
          <div className="field"><span>Daily steps target</span>
            <Stepper label="steps" value={p.stepsTarget} min={10_000} max={30_000} step={500} onChange={(n) => set({ stepsTarget: n })} />
            <small>Never below 10,000.</small>
          </div>
        </>
      ),
    },
    {
      title: 'Body measurements',
      lede: 'Optional, but waist and neck let Habito estimate body fat, and they show change the scale misses. Measure relaxed, in the morning.',
      body: (
        <>
          <div className="grid2">
            {MEASURES.map((x) => (
              <Num key={x.k} label={x.t} unit="cm" step={0.5} value={m[x.k]} onChange={(n) => setM((o) => ({ ...o, [x.k]: n }))} />
            ))}
          </div>
          <Num label="Body fat, if measured" unit="%" value={bodyFat} onChange={setBodyFat} hint="Only from a DEXA scan, calipers by a professional or a smart scale. Leave empty and Habito estimates it." />
        </>
      ),
    },
    {
      title: 'Your food week',
      lede: 'Tap a day to switch it between veg and non-veg. Meal plans follow this, and any single day can change later.',
      body: (
        <>
          <div className="day-toggle">
            {p.diet.week.map((d, i) => (
              <button key={DAYS[i]} type="button" data-v={d} aria-label={`${DAYS[i]}: ${d === 'veg' ? 'vegetarian' : 'non-vegetarian'}`}
                onClick={() => { const week = [...p.diet.week] as WeekPattern; week[i] = (d === 'veg' ? 'nonveg' : 'veg') as DietDay; setDiet({ week }); }}>
                {DAYS[i]}
                <span className={`vegmark ${d === 'veg' ? 'v' : 'nv'}`} />
                <small>{d === 'veg' ? 'Veg' : 'Non-veg'}</small>
              </button>
            ))}
          </div>
          <p className="sub">{p.diet.week.filter((d) => d === 'veg').length} veg days, {p.diet.week.filter((d) => d === 'nonveg').length} non-veg days</p>
          <div className="field"><span>You eat</span>
            <Chips options={['Eggs', 'Dairy', 'Chicken', 'Fish', 'Mutton']}
              selected={(['eggs', 'dairy', 'chicken', 'fish', 'mutton'] as const).filter((k) => p.diet[k]).map((k) => k[0].toUpperCase() + k.slice(1))}
              onToggle={(v) => { const k = v.toLowerCase() as 'eggs'; setDiet({ [k]: !p.diet[k] }); }} />
            <small>Veg days have no meat, fish or eggs. Dairy follows your choice here.</small>
          </div>
        </>
      ),
    },
    {
      title: 'Food details',
      lede: 'So meal plans use food you actually like and can make.',
      body: (
        <>
          <label className="field"><span>Allergies</span>
            <input className="input" placeholder="e.g. peanuts, shellfish" defaultValue={p.diet.allergies.join(', ')} onChange={(e) => setDiet({ allergies: csv(e.target.value) })} />
            <small>Separate with commas. Meals containing these are never suggested.</small>
          </label>
          <label className="field"><span>Foods you dislike</span>
            <input className="input" placeholder="e.g. karela, baingan" defaultValue={p.diet.dislikes.join(', ')} onChange={(e) => setDiet({ dislikes: csv(e.target.value) })} />
          </label>
          <div className="field"><span>Cuisines you like</span>
            <Chips options={CUISINES} selected={p.diet.cuisine} onToggle={(v) => setDiet({ cuisine: toggle(p.diet.cuisine, v) })} />
          </div>
          <div className="spread"><div><b>Meals per day</b><br /><span className="sub">Including snacks</span></div>
            <Stepper label="meals" value={p.diet.mealsPerDay} min={2} max={7} onChange={(n) => setDiet({ mealsPerDay: n })} />
          </div>
          <Num label="Daily food budget (optional)" unit="₹" step={10} value={p.diet.budgetInrPerDay} onChange={(n) => setDiet({ budgetInrPerDay: n })} />
        </>
      ),
    },
    {
      title: 'Training',
      lede: 'Your weekly split is built from this.',
      body: (
        <>
          <div className="spread"><b>Workout days per week</b>
            <Stepper label="days" value={p.training.daysPerWeek} min={1} max={7} onChange={(n) => setTraining({ daysPerWeek: n })} />
          </div>
          <div className="field"><span>Time per session</span>
            <div className="seg">
              {[30, 45, 60, 90].map((n) => (<button key={n} type="button" aria-pressed={p.training.minutesPerSession === n} onClick={() => setTraining({ minutesPerSession: n })}>{n} min</button>))}
            </div>
          </div>
          <div className="field"><span>Where</span>
            <Chips options={['Gym', 'Home']} selected={[p.training.gym && 'Gym', p.training.home && 'Home'].filter(Boolean) as string[]}
              onToggle={(v) => setTraining(v === 'Gym' ? { gym: !p.training.gym } : { home: !p.training.home })} />
          </div>
          <div className="field"><span>Equipment you can use</span>
            <Chips options={EQUIPMENT} selected={p.training.equipment} onToggle={(v) => setTraining({ equipment: toggle(p.training.equipment, v) })} />
          </div>
          <div className="field"><span>Areas to focus on</span>
            <Chips options={AREAS} selected={p.training.focusAreas} onToggle={(v) => setTraining({ focusAreas: toggle(p.training.focusAreas, v) })} />
          </div>
          <label className="field"><span>Injuries or limitations</span>
            <textarea className="input" placeholder="e.g. lower-back pain when bending" value={p.training.limitations} onChange={(e) => setTraining({ limitations: e.target.value })} />
          </label>
        </>
      ),
    },
    { title: 'Your plan', lede: 'Worked out from your answers. These are estimates from standard formulas, not a promise.', body: <PlanPreview p={p} /> },
  ];
  const last = step === steps.length - 1;

  const next = async () => {
    setTried(true);
    if (!valid) return;
    setTried(false);
    if (!last) return setStep(step + 1);
    setSaving(true);
    await db.transaction('rw', db.profile, db.weighIns, db.measurements, async () => {
      await db.profile.put(p);
      if (!existing) await db.weighIns.put({ date: p.startDate, kg: p.startKg });
      const cm = Object.fromEntries(Object.entries(m).filter(([, v]) => v != null && v > 0));
      if (Object.keys(cm).length || bodyFat) await db.measurements.put({ date: today, cm, bodyFatPct: bodyFat || undefined });
    });
    nav('/', { replace: true });
  };

  const s = steps[step];
  return (
    <main className="screen no-nav">
      <div className="row mat">
        {step > 0 || existing ? (
          <button className="btn icon ghost" aria-label="Back" onClick={() => (step > 0 ? setStep(step - 1) : nav(-1))}><ArrowLeft size={20} /></button>
        ) : null}
        <div className="progress-steps" style={{ flex: 1 }} role="progressbar" aria-label="Setup progress" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={step + 1} aria-valuetext={`Step ${step + 1} of ${steps.length}`}>
          {steps.map((_, i) => <i key={i} className={i <= step ? 'on' : ''} />)}
        </div>
        <span className="mono muted">{step + 1}/{steps.length}</span>
      </div>
      <div key={step} className="stack" style={{ gap: 16 }}>
        <h1 className="mat" style={{ ['--i' as string]: 1 }}>{s.title}</h1>
        <p className="sub mat" style={{ ['--i' as string]: 2 }}>{s.lede}</p>
        <div className="stack mat" style={{ ['--i' as string]: 3, gap: 16 }}>{s.body}</div>
      </div>
      <button className={`btn block ${last ? 'cta' : ''}`} onClick={next} disabled={saving}>
        {last ? (existing ? 'Save changes' : 'Start my plan') : 'Continue'} <ArrowRight size={18} />
      </button>
      {!existing && step === 0 && <RestoreLink onDone={() => nav('/', { replace: true })} />}
    </main>
  );
}

/** New phone or cleared browser: bring a backup back instead of starting over. */
function RestoreLink({ onDone }: { onDone: () => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const restore = async (f: File) => {
    let raw: unknown;
    try {
      raw = JSON.parse(await f.text());
    } catch {
      return setError("That file isn't valid JSON.");
    }
    const r = await restoreAll(raw);
    if (r.ok) onDone();
    else setError(r.error);
  };
  return (
    <div className="stack" style={{ justifyItems: 'center' }}>
      <button type="button" className="btn ghost sm" onClick={() => file.current?.click()}><Upload size={16} /> Restore from a backup</button>
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) restore(f); }} />
      {error && <p className="err" role="alert">{error}</p>}
    </div>
  );
}

function PlanPreview({ p }: { p: Profile }) {
  const t = dailyTargets(p, p.startKg, p.startDate);
  const j = journey(p, [{ date: p.startDate, kg: p.startKg }], p.startDate);
  const fmt = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  return (
    <div className="stack">
      <div className="glass card ticks stack">
        <div className="spread"><span className="sub">Daily calories</span><span className="num" style={{ fontSize: 28 }}>{t.kcal.toLocaleString('en-IN')} <small className="sub">kcal</small></span></div>
        <div className="grid2 mono">
          <span>Protein {t.macros.proteinG} g</span><span>Carbs {t.macros.carbsG} g</span>
          <span>Fat {t.macros.fatG} g</span><span>Fibre {t.macros.fibreG} g</span>
          <span>Water {(t.waterMl / 1000).toFixed(1)} L</span><span>Steps {t.steps.toLocaleString('en-IN')}</span>
        </div>
        <p className="sub">
          Burn estimate <span className="est">{t.tdee.toLocaleString('en-IN')} kcal</span> <span className="tag">est.</span> a day (BMR {t.bmr} × activity).
          {t.delta < 0 ? ` That's a ${-t.delta} kcal daily deficit.` : t.delta > 0 ? ` That's a ${t.delta} kcal daily surplus.` : ''}
        </p>
      </div>
      {t.adjustments.map((a) => <p key={a} className="note warn">{a}</p>)}
      {j.planEta && j.planEta.weeks > 0 && (
        <p className="note">
          At {Math.abs(t.rateKgPerWeek).toFixed(2)} kg a week you would reach {p.targetKg} kg around{' '}
          <span className="proj">{fmt(j.planEta.date)}</span> <span className="tag proj">projected</span>. Real progress is never a straight line;
          Habito re-projects from your weigh-ins.
        </p>
      )}
      <p className="sub">Habito is a planning tool, not medical advice. If you are pregnant, have diabetes, heart, kidney or eating-disorder history, check with a doctor before changing your diet.</p>
    </div>
  );
}
