// Weekly review: what happened, what went well, one or two things to try, the last 8 weeks, and achievements.
import { useLiveQuery } from 'dexie-react-hooks';
import { Award, ChevronLeft, ChevronRight, Flame } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { addDays } from '../lib/calc.ts';
import { db, type Profile } from '../lib/db.ts';
import { weekdayIndex } from '../lib/meals.ts';
import { currentWeight, dayTarget, localToday } from '../lib/plan.ts';
import { achievements, loggedDays, streak, weeklyHistory, weekReview } from '../lib/review.ts';
import { trainingWeek } from '../lib/training.ts';

const fmt = (n: number, d = 0) => n.toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
const days = (n: number) => `${n} day${n === 1 ? '' : 's'}`;
const short = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export default function Review({ profile }: { profile: Profile }) {
  const today = localToday();
  const thisWeek = addDays(today, -weekdayIndex(today));
  const [weekStart, setWeekStart] = useState(thisWeek);
  const data = useLiveQuery(async () => ({
    dayLogs: await db.dayLogs.toArray(),
    foodLogs: await db.foodLogs.toArray(),
    sets: await db.sets.toArray(),
    weighIns: await db.weighIns.orderBy('date').toArray(),
    activities: await db.activities.where('date').between(weekStart, addDays(weekStart, 6), true, true).toArray(),
    events: await db.events.toArray(),
    measurementDates: (await db.measurements.toArray()).map((m) => m.date),
  }), [weekStart]);
  if (!data) return <main className="screen" aria-busy="true" />;

  const steps = Math.max(10_000, profile.stepsTarget);
  const week = trainingWeek(profile, weekStart);
  const targets = Object.fromEntries(week.map(({ date }) => {
    const t = dayTarget(profile, currentWeight(profile, data.weighIns, date).kg, date, {
      activities: data.activities.filter((a) => a.date === date),
      trained: data.sets.some((s) => s.date === date),
      events: data.events,
    });
    return [date, { kcal: t.kcal, proteinG: t.macros.proteinG }];
  }));
  const r = weekReview({ weekStart, today, stepsTarget: steps, plannedTraining: week.filter((d) => d.session).map((d) => d.date), targets, ...data });
  const history = weeklyHistory({ lastWeekStart: thisWeek, weeks: 8, sets: data.sets, dayLogs: data.dayLogs });
  const s = streak(loggedDays(data), today);
  const badges = achievements({ stepsTarget: steps, today, ...data });
  const sign = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '');

  return (
    <main className="screen">
      <header className="top mat">
        <div>
          <h1>Weekly review</h1>
          <p className="sub" style={{ marginTop: 4 }}>{short(weekStart)} – {short(addDays(weekStart, 6))}{weekStart === thisWeek ? ` · day ${r.days} of 7` : ''}</p>
        </div>
        <Link className="btn sm ghost" to="/progress">Progress</Link>
      </header>

      <div className="spread mat" style={{ ['--i' as string]: 1 }}>
        <button className="btn icon ghost" aria-label="Previous week" onClick={() => setWeekStart(addDays(weekStart, -7))}><ChevronLeft size={20} /></button>
        <span className="row mono muted"><Flame size={16} aria-hidden="true" /> {s.current}-day streak · best {s.best}</span>
        <button className="btn icon ghost" aria-label="Next week" disabled={weekStart >= thisWeek} onClick={() => setWeekStart(addDays(weekStart, 7))}><ChevronRight size={20} /></button>
      </div>

      <section className="glass card stack ticks mat" style={{ ['--i' as string]: 2 }} aria-label="Week summary">
        <table className="data">
          <tbody>
            <tr><th scope="row">Training</th><td className="n">{r.training.done} of {r.training.planned} planned{r.training.extra ? ` + ${r.training.extra} extra` : ''}</td></tr>
            <tr><th scope="row">Sets</th><td className="n">{r.training.sets}{r.training.volumeKg ? ` · ${fmt(r.training.volumeKg)} kg lifted` : ''}</td></tr>
            <tr><th scope="row">Steps</th><td className="n">{r.steps.daysLogged ? `${r.steps.hitDays} of ${days(r.steps.daysLogged)} on target · avg ${fmt(r.steps.avg!)}` : 'not logged'}</td></tr>
            <tr><th scope="row">Food</th><td className="n">{r.food.daysLogged ? `${days(r.food.daysLogged)} · ${r.food.nearTarget} within 10%` : 'not logged'}</td></tr>
            {r.food.daysLogged > 0 && <tr><th scope="row">Protein</th><td className="n">reached on {r.food.proteinDays} of {days(r.food.daysLogged)}</td></tr>}
            <tr><th scope="row">Weight</th><td className="n">{r.weight.avg == null ? 'no weigh-ins' : `avg ${fmt(r.weight.avg, 1)} kg${r.weight.change != null ? ` · ${sign(r.weight.change)}${fmt(Math.abs(r.weight.change), 1)} vs last week` : ''}`}</td></tr>
          </tbody>
        </table>
        {r.weight.change != null && <p className="sub">Weekly averages smooth out water and salt, but one week is still noisy. The trend on Progress matters more.</p>}
        {r.wins.length > 0 && <div><h3>Went well</h3><ul className="sub list">{r.wins.map((w) => <li key={w}>{w}</li>)}</ul></div>}
        {r.next.length > 0 && <div><h3>Worth trying</h3><ul className="sub list">{r.next.map((w) => <li key={w}>{w}</li>)}</ul></div>}
        {!r.wins.length && !r.next.length && <p className="sub">Not much logged this week yet. The review fills in as you log.</p>}
      </section>

      <section className="glass card stack mat" style={{ ['--i' as string]: 3 }} aria-label="Last 8 weeks">
        <h3>Last 8 weeks</h3>
        <HistoryChart history={history} planned={profile.training.daysPerWeek} steps={steps} />
      </section>

      <section className="glass card stack mat" style={{ ['--i' as string]: 4 }} aria-label="Achievements">
        <div className="spread"><h3>Achievements</h3><span className="mono muted">{badges.filter((b) => b.earnedOn).length} of {badges.length}</span></div>
        <p className="sub">For showing up, never for the number on the scale.</p>
        <ul className="badges">
          {badges.map((b) => (
            <li key={b.id} className={b.earnedOn ? 'earned' : ''}>
              <Award size={22} aria-hidden="true" />
              <span>
                <b>{b.title}</b><br />
                <small className="muted">{b.earnedOn ? `Earned ${short(b.earnedOn)}` : `${b.detail} · ${b.progress} of ${b.goal}`}</small>
                {!b.earnedOn && (
                  <span className="bar" role="progressbar" aria-label={b.title} aria-valuemin={0} aria-valuemax={b.goal} aria-valuenow={b.progress}>
                    <i style={{ ['--w' as string]: `${(b.progress / b.goal) * 100}%` }} />
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

function HistoryChart({ history, planned, steps }: { history: ReturnType<typeof weeklyHistory>; planned: number; steps: number }) {
  const W = 320, H = 160, top = 12, mid = 70, base = H - 16, left = 34, bw = (W - left) / history.length;
  const maxSteps = Math.max(steps * 1.25, ...history.map((h) => h.avgSteps ?? 0));
  const yDays = (n: number) => mid - (mid - top) * (n / 7);
  const ySteps = (n: number) => base - (base - mid - 14) * (n / maxSteps);
  const label = `Last 8 weeks. Training days per week: ${history.map((h) => h.trainingDays).join(', ')}, plan ${planned}. Average steps: ${history.map((h) => (h.avgSteps == null ? 'not logged' : fmt(h.avgSteps))).join(', ')}, target ${fmt(steps)}.`;
  return (
    <>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        <text x={0} y={top + 6}>days</text>
        <line className="gridl" x1={left} x2={W} y1={mid} y2={mid} />
        <line className="plan" x1={left} x2={W} y1={yDays(planned)} y2={yDays(planned)} />
        <text x={0} y={mid + 12}>steps</text>
        <line className="gridl" x1={left} x2={W} y1={base} y2={base} />
        <line className="plan" x1={left} x2={W} y1={ySteps(steps)} y2={ySteps(steps)} />
        {history.map((h, i) => {
          const x = left + i * bw + bw * 0.22, w = bw * 0.56;
          return (
            <g key={h.weekStart}>
              {h.trainingDays > 0 && <rect className="bar-days" x={x} y={yDays(h.trainingDays)} width={w} height={mid - yDays(h.trainingDays)} rx={3} />}
              {h.avgSteps != null && <rect className={`bar-steps${h.avgSteps >= steps ? ' hit' : ''}`} x={x} y={ySteps(h.avgSteps)} width={w} height={base - ySteps(h.avgSteps)} rx={3} />}
              <text x={x + w / 2} y={H - 2} textAnchor="middle">{short(h.weekStart).split(' ')[0]}</text>
            </g>
          );
        })}
      </svg>
      <p className="sub">Training days per week (top) and average daily steps (bottom), by week start date. Dotted lines are your plan: {planned} days and {fmt(steps)} steps.</p>
    </>
  );
}
