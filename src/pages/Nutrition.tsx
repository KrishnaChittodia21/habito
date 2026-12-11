// Nutrition: the day's Indian meal plan (following the veg/non-veg week), logging what was eaten, and adding anything else.
import { useLiveQuery } from 'dexie-react-hooks';
import { CalendarHeart, Check, ChevronLeft, ChevronRight, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { addDays } from '../lib/calc.ts';
import { dayTraining, db, updatePlan, type DietDay, type FoodLog, type Profile } from '../lib/db.ts';
import { FOODS, type Food } from '../lib/foods.ts';
import { allowed, logRow, planDay, rulesFor, servingLabel, SLOT_LABEL, sum, weekdayIndex, type MealSlot } from '../lib/meals.ts';
import { delayDays, EVENT_TYPES, eventCover, MAX_CUT, tripDays, type EventType, type PlanEvent } from '../lib/events.ts';
import { currentWeight, dailyTargets, dayTarget, localToday } from '../lib/plan.ts';
import { MIN_KCAL } from '../lib/calc.ts';
import { Stepper } from './Onboarding.tsx';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const fmt = (n: number, d = 0) => n.toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
const dateLabel = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });

export default function Nutrition({ profile }: { profile: Profile }) {
  const today = localToday();
  const [date, setDate] = useState(today);
  const [adding, setAdding] = useState(false);
  const weighIns = useLiveQuery(() => db.weighIns.orderBy('date').toArray(), []);
  const override = useLiveQuery(async () => (await db.dayPlans.get(date)) ?? null, [date]);
  const logs = useLiveQuery(() => db.foodLogs.where('date').equals(date).toArray(), [date]);
  const training = useLiveQuery(() => dayTraining(date), [date]);
  const events = useLiveQuery(() => db.events.orderBy('date').toArray(), []);
  const [planning, setPlanning] = useState(false);
  const weekStart = addDays(date, -weekdayIndex(date));
  const weekOverrides = useLiveQuery(() => db.dayPlans.where('date').between(weekStart, addDays(weekStart, 6), true, true).toArray(), [weekStart]);

  const kg = weighIns ? currentWeight(profile, weighIns, date).kg : 0;
  const t = weighIns && training && events ? dayTarget(profile, kg, date, { ...training, events }) : null;
  // the event meal itself is the planned extra: meals cover the rest of the day
  const planKcal = t ? t.kcal - (t.events.event?.extraKcal ?? 0) : 0;
  const plan = t && override !== undefined ? planDay(profile, date, { kcal: planKcal, proteinG: t.macros.proteinG }, { diet: override?.diet, swaps: override?.swaps }) : null;
  if (!t || !plan || !logs || !weekOverrides || !events) return <main className="screen" aria-busy="true" />;

  const eaten = sum(logs);
  const canLog = date <= today;
  const weekly = profile.diet.week[weekdayIndex(date)];
  const setDiet = (d: DietDay) => updatePlan(date, () => ({ diet: d === weekly ? undefined : d }));
  const logMeal = (slot: MealSlot) => {
    const meal = plan.meals.find((m) => m.slot === slot)!;
    return db.foodLogs.bulkAdd(meal.items.map((it) => logRow(date, slot, it.food, it.servings, true)));
  };
  const loggedSlots = new Set(logs.filter((l) => l.planned).map((l) => l.slot));

  return (
    <main className="screen">
      <header className="top mat">
        <div>
          <h1>Nutrition</h1>
          <p className="sub" style={{ marginTop: 4 }}>{date === today ? 'Today' : dateLabel(date)}</p>
        </div>
        {canLog && <button className="btn sm" onClick={() => setAdding(true)}><Plus size={18} /> Add food</button>}
      </header>

      <section className="stack mat" style={{ ['--i' as string]: 1 }} aria-label="Week">
        <div className="spread">
          <button className="btn icon ghost" aria-label="Previous week" onClick={() => setDate(addDays(weekStart, -7))}><ChevronLeft size={20} /></button>
          <span className="mono muted">{dateLabel(weekStart).split(',').pop()} – {dateLabel(addDays(weekStart, 6)).split(',').pop()}</span>
          <button className="btn icon ghost" aria-label="Next week" onClick={() => setDate(addDays(weekStart, 7))}><ChevronRight size={20} /></button>
        </div>
        <div className="day-toggle">
          {DAYS.map((d, i) => {
            const iso = addDays(weekStart, i);
            const v = weekOverrides.find((o) => o.date === iso)?.diet ?? profile.diet.week[i];
            return (
              <button key={iso} type="button" data-v={v} aria-pressed={iso === date} className={iso === today ? 'today' : ''}
                onClick={() => setDate(iso)}>
                {d}<span className={`vegmark ${v === 'veg' ? 'v' : 'nv'}`} /> <small>{iso === today ? 'Today' : iso.slice(8)}</small>
                <span className="sr-only">, {dateLabel(iso)}, {v === 'veg' ? 'veg' : 'non-veg'}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="glass card stack ticks mat" style={{ ['--i' as string]: 2 }}>
        <div className="seg" role="group" aria-label="This day's food">
          {(['veg', 'nonveg'] as DietDay[]).map((d) => (
            <button key={d} type="button" aria-pressed={plan.diet === d} onClick={() => setDiet(d)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <span className={`vegmark ${d === 'veg' ? 'v' : 'nv'}`} aria-hidden="true" /> {d === 'veg' ? 'Veg day' : 'Non-veg day'}
            </button>
          ))}
        </div>
        {override?.diet && <p className="sub">Changed for this date only. Your usual {DAYS[weekdayIndex(date)]} is {weekly === 'veg' ? 'veg' : 'non-veg'}.</p>}
        <Meter label="Calories" have={eaten.kcal} want={t.kcal} unit="kcal" />
        <Meter label="Protein" have={eaten.proteinG} want={t.macros.proteinG} unit="g" />
        <p className="mono muted">
          Eaten carbs {fmt(eaten.carbsG)}/{t.macros.carbsG} g · fat {fmt(eaten.fatG)}/{t.macros.fatG} g · fibre {fmt(eaten.fibreG)}/{t.macros.fibreG} g
        </p>
        <p className="sub">Plan for the day: {fmt(plan.kcal)} kcal, {fmt(plan.proteinG)} g protein.{t.allowance > 0 && ` Target includes +${t.allowance} kcal for today's training.`}</p>
        {t.events.notes.map((n) => <p key={n} className={`note ${t.events.event || t.events.trip ? '' : 'warn'}`}>{n}</p>)}
        {plan.proteinG < t.macros.proteinG * 0.9 && (
          <p className="note warn">
            This plan is {fmt(t.macros.proteinG - plan.proteinG)} g short on protein{plan.diet === 'veg' ? ': veg days without eggs often are' : ''}.
            Extra curd, paneer, soya or a scoop of whey closes the gap.
          </p>
        )}
      </section>

      <Events events={events} today={today} profile={profile} kg={kg} onAdd={() => setPlanning(true)} />

      {plan.meals.map((meal, i) => {
        const logged = loggedSlots.has(meal.slot);
        return (
          <section key={meal.slot} className="glass card stack mat" style={{ ['--i' as string]: 3 + i }} aria-label={meal.label}>
            <div className="spread">
              <h3>{meal.label}</h3>
              <span className="mono muted">{(() => { const n = logged ? sum(logs.filter((l) => l.planned && l.slot === meal.slot)) : meal; return `${fmt(n.kcal)} kcal · ${fmt(n.proteinG)} g P`; })()}</span>
            </div>
            {logged ? (
              // once eaten, show what was logged: the plan may have changed since (swap, veg/non-veg flip)
              <ul className="meal-items">
                {logs.filter((l) => l.planned && l.slot === meal.slot).map((l) => (
                  <li key={l.id}><span>{l.servings === 1 ? l.name : `${l.servings} × ${l.name}`}</span><span>{fmt(l.kcal)} kcal</span></li>
                ))}
              </ul>
            ) : (
              <ul className="meal-items">
                {meal.items.map((it) => (
                  <li key={it.food.id}><span>{servingLabel(it)}<br /><small className="muted">{it.food.portion}</small></span><span>{fmt(it.food.kcal * it.servings)} kcal</span></li>
                ))}
              </ul>
            )}
            <div className="row">
              {canLog && (
                <button className={`btn sm ${logged ? 'ghost' : ''}`} style={{ flex: 2 }} disabled={logged} onClick={() => logMeal(meal.slot)}>
                  <Check size={16} /> {logged ? 'Logged' : 'Ate this'}
                </button>
              )}
              <button className="btn sm ghost" style={{ flex: 1 }} disabled={logged}
                onClick={() => updatePlan(date, (c) => ({ swaps: { ...c.swaps, [meal.slot]: (c.swaps?.[meal.slot] ?? 0) + 1 } }))}>
                <RefreshCw size={16} /> Swap
              </button>
            </div>
          </section>
        );
      })}

      {logs.length > 0 && (
        <section className="glass card stack">
          <h3>Logged</h3>
          <ul className="meal-items">
            {logs.map((l) => (
              <li key={l.id}>
                <span>{l.servings === 1 ? l.name : `${l.servings} × ${l.name}`} <small className="muted">· {SLOT_LABEL[l.slot as MealSlot] ?? l.slot}</small></span>
                <span className="row">{fmt(l.kcal)} kcal · {fmt(l.proteinG)} g
                  <button className="btn icon ghost" aria-label={`Remove ${l.name}`} onClick={() => db.foodLogs.delete(l.id!)}><Trash2 size={16} /></button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="sub">
        Values are approximate per portion, from the Indian Food Composition Tables (IFCT 2017, ICMR-NIN) and typical home recipes.
        Oil changes them most: each extra teaspoon adds about 45 kcal.
      </p>

      {planning && <EventSheet profile={profile} kg={kg} events={events} today={today} onClose={() => setPlanning(false)} />}
      {adding && <AddFood profile={profile} date={date} diet={plan.diet} slots={plan.meals.map((m) => m.slot)} onClose={() => setAdding(false)} />}
    </main>
  );
}

function Meter({ label, have, want, unit }: { label: string; have: number; want: number; unit: string }) {
  const over = have > want * 1.05;
  return (
    <div className="stack" style={{ gap: 6 }}>
      <div className="spread">
        <span>{label}</span>
        <span className="mono">
          <b>{fmt(have)}</b> / {fmt(want)} {unit}
          {over ? <span style={{ color: 'var(--coral)' }}> · {fmt(have - want)} over</span> : <span className="muted"> · {fmt(Math.max(0, want - have))} left</span>}
        </span>
      </div>
      <div className={`bar ${over ? 'over' : ''}`} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={want} aria-valuenow={have}>
        <i style={{ ['--w' as string]: `${Math.min(100, (have / want) * 100)}%` }} />
      </div>
    </div>
  );
}

function AddFood({ profile, date, diet, slots, onClose }: { profile: Profile; date: string; diet: DietDay; slots: MealSlot[]; onClose: () => void }) {
  const hour = new Date().getHours();
  const guess: MealSlot = hour < 11 ? 'breakfast' : hour < 15 ? 'lunch' : hour < 19 ? 'evening' : 'dinner';
  const [q, setQ] = useState('');
  const [food, setFood] = useState<Food | null>(null);
  const [servings, setServings] = useState(1);
  const [slot, setSlot] = useState<MealSlot>(slots.includes(guess) ? guess : slots[0]);
  const [custom, setCustom] = useState({ name: '', kcal: '', protein: '' });
  const [error, setError] = useState('');
  const rules = rulesFor(profile, diet);
  const needle = q.trim().toLowerCase();
  const results = needle
    ? FOODS.filter((f) => [f.name, ...(f.aka ?? [])].some((w) => w.toLowerCase().includes(needle))).slice(0, 30)
    : FOODS.slice(0, 0);

  const save = async () => {
    let row: Omit<FoodLog, 'id'>;
    if (food) row = logRow(date, slot, food, servings);
    else {
      const kcal = Number(custom.kcal), protein = custom.protein === '' ? 0 : Number(custom.protein);
      if (!custom.name.trim()) return setError('Pick a food from the list, or give your own food a name.');
      if (!(kcal > 0 && kcal <= 3000)) return setError('Calories should be between 1 and 3,000.');
      if (!(protein >= 0 && protein <= 200 && protein * 4 <= kcal * 1.1)) return setError("Protein doesn't fit those calories (4 kcal per gram).");
      row = { date, slot, name: custom.name.trim(), servings: 1, kcal: Math.round(kcal), proteinG: protein, carbsG: 0, fatG: 0, fibreG: 0 };
    }
    await db.foodLogs.add(row);
    onClose();
  };

  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Add food">
        <div className="grab" />
        <h2>Add food</h2>
        <div className="seg" role="group" aria-label="Meal" style={{ marginTop: 12, overflowX: 'auto' }}>
          {slots.map((s) => <button key={s} type="button" aria-pressed={slot === s} onClick={() => setSlot(s)}>{SLOT_LABEL[s]}</button>)}
        </div>
        <label className="field" style={{ marginTop: 12 }}>
          <span className="row" style={{ gap: 6 }}><Search size={14} /> Search foods</span>
          <input className="input" value={q} placeholder="roti, dal, paneer, banana…" autoFocus onChange={(e) => { setQ(e.target.value); setFood(null); }} />
        </label>
        {needle && (
          <ul className="food-results" style={{ marginTop: 8 }}>
            {results.map((f) => (
              <li key={f.id}>
                <button type="button" aria-pressed={food?.id === f.id} onClick={() => { setFood(f); setServings(1); }}>
                  <span>{f.name}<br /><small className="muted">{f.portion}</small>{!allowed(f, rules) && <><br /><small style={{ color: 'var(--solar)' }}>Outside your plan for this day</small></>}</span>
                  <span className="mono muted">{f.kcal} kcal<br />{f.proteinG} g P</span>
                </button>
              </li>
            ))}
            {!results.length && <li className="sub">Not in the list. Add it as your own food below.</li>}
          </ul>
        )}
        {food ? (
          <div className="spread" style={{ marginTop: 12 }}>
            <div><b>{fmt(food.kcal * servings)} kcal</b><br /><span className="sub">{fmt(food.proteinG * servings, 1)} g protein</span></div>
            <Stepper label="servings" value={servings} min={food.count ? 1 : 0.5} max={10} step={food.count ? 1 : 0.5} onChange={setServings} />
          </div>
        ) : (
          <details style={{ marginTop: 12 }} open={!!needle && !results.length}>
            <summary className="sub" style={{ cursor: 'pointer' }}>Your own food (restaurant, packaged)</summary>
            <div className="stack" style={{ marginTop: 8 }}>
              <label className="field"><span>Name</span><input className="input" value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} /></label>
              <div className="grid2">
                <label className="field"><span>Calories (kcal)</span><input className="input" type="number" inputMode="numeric" value={custom.kcal} onChange={(e) => setCustom({ ...custom, kcal: e.target.value })} /></label>
                <label className="field"><span>Protein (g)</span><input className="input" type="number" inputMode="decimal" value={custom.protein} onChange={(e) => setCustom({ ...custom, protein: e.target.value })} /></label>
              </div>
              <small className="sub">Packaged food lists these on the label. For restaurant food a close guess beats skipping it.</small>
            </div>
          </details>
        )}
        {error && <p className="err" role="alert" style={{ marginTop: 8 }}>{error}</p>}
        <div className="row" style={{ marginTop: 16 }}>
          <button className="btn ghost" style={{ flex: 1 }} onClick={onClose}>Cancel</button>
          <button className="btn cta" style={{ flex: 2 }} onClick={save}>Add to {SLOT_LABEL[slot].toLowerCase()}</button>
        </div>
      </div>
    </>
  );
}

const shortDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

/** What a planned event costs and how much the days around it can cover, for the list and the add sheet. */
function coverText(e: PlanEvent, all: PlanEvent[], profile: Profile, kg: number) {
  if (e.type === 'trip') return `${tripDays(e)} days at maintenance`;
  const base = dailyTargets(profile, kg, e.date);
  const floor = Math.max(base.bmr, MIN_KCAL[profile.sex]);
  const c = eventCover(e, all, base.kcal - floor);
  const late = delayDays(c.uncovered, -base.delta);
  if (!c.uncovered) return `+${fmt(e.extraKcal)} kcal, covered by −${c.perDay} kcal on ${c.days.length} days around it`;
  return `+${fmt(e.extraKcal)} kcal: ${fmt(c.covered)} covered safely around it${late ? `, the rest moves your target about ${late} day${late > 1 ? 's' : ''} later` : ''}`;
}

function Events({ events, today, profile, kg, onAdd }: { events: PlanEvent[]; today: string; profile: Profile; kg: number; onAdd: () => void }) {
  const upcoming = events.filter((e) => (e.endDate ?? e.date) >= today);
  return (
    <section className="glass card stack" aria-label="Events">
      <div className="spread">
        <h3>Events</h3>
        <button className="btn sm ghost" onClick={onAdd}><CalendarHeart size={16} /> Plan an event</button>
      </div>
      {upcoming.length === 0 && <p className="sub">A wedding, festival or trip coming up? Plan it here and enjoy it: Habito spreads the extra over the days around it.</p>}
      <ul className="meal-items">
        {upcoming.map((e) => (
          <li key={e.id}>
            <span>{e.name} · {shortDate(e.date)}{e.endDate ? ` – ${shortDate(e.endDate)}` : ''}<br /><small className="muted">{coverText(e, events, profile, kg)}</small></span>
            <button className="btn icon ghost" aria-label={`Remove ${e.name}`} onClick={() => db.events.delete(e.id!)}><Trash2 size={16} /></button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function EventSheet({ profile, kg, events, today, onClose }: { profile: Profile; kg: number; events: PlanEvent[]; today: string; onClose: () => void }) {
  const [type, setType] = useState<EventType>('wedding');
  const [name, setName] = useState('');
  const [date, setDate] = useState(addDays(today, 7));
  const [endDate, setEndDate] = useState(addDays(today, 10));
  const [extra, setExtra] = useState(EVENT_TYPES.wedding.extra);
  const [error, setError] = useState('');
  const trip = type === 'trip';
  const draft: PlanEvent = { date, name: name.trim() || EVENT_TYPES[type].label, type, extraKcal: trip ? 0 : extra, createdOn: today, ...(trip ? { endDate } : {}) };
  const save = async () => {
    if (date < today) return setError('Pick today or a later date.');
    if (trip && endDate < date) return setError('The trip has to end on or after it starts.');
    if (trip && addDays(date, 30) < endDate) return setError('Plan trips of up to a month.');
    await db.events.add(draft);
    onClose();
  };
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Plan an event">
        <div className="grab" />
        <h2>Plan an event</h2>
        <div className="chips" style={{ marginTop: 12 }}>
          {(Object.keys(EVENT_TYPES) as EventType[]).map((k) => (
            <button key={k} type="button" className="chip" aria-pressed={type === k} onClick={() => { setType(k); setExtra(EVENT_TYPES[k].extra); }}>{EVENT_TYPES[k].label}</button>
          ))}
        </div>
        <label className="field" style={{ marginTop: 12 }}><span>Name</span>
          <input className="input" value={name} placeholder={EVENT_TYPES[type].label} onChange={(e) => setName(e.target.value)} />
        </label>
        <div className="grid2" style={{ marginTop: 12 }}>
          <label className="field"><span>{trip ? 'From' : 'Date'}</span><input className="input" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} /></label>
          {trip && <label className="field"><span>Until</span><input className="input" type="date" min={date} value={endDate} onChange={(e) => setEndDate(e.target.value)} /></label>}
        </div>
        {!trip && (
          <div className="spread" style={{ marginTop: 12 }}>
            <div><b>Extra food</b><br /><span className="sub">A big wedding meal with sweets is often 1,000–1,500 kcal over a normal day.</span></div>
            <Stepper label="kcal" value={extra} min={100} max={3000} step={100} onChange={setExtra} />
          </div>
        )}
        <p className="note" style={{ marginTop: 12 }}>{trip ? 'Trip days are planned at maintenance: no deficit, no pressure to log food. Keep your steps up' : coverText(draft, [...events, draft], profile, kg)}.</p>
        {!trip && <p className="sub">Never more than {MAX_CUT} kcal off any day, and never below your BMR or minimum calories.</p>}
        {error && <p className="err" role="alert">{error}</p>}
        <div className="row" style={{ marginTop: 16 }}>
          <button className="btn ghost" style={{ flex: 1 }} onClick={onClose}>Cancel</button>
          <button className="btn cta" style={{ flex: 2 }} onClick={save}>Save</button>
        </div>
      </div>
    </>
  );
}
