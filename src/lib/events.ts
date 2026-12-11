// Events: a wedding, festival or trip, planned for instead of feared. Extra food on the day is paid for with small
// cuts on the days around it, within hard limits; whatever can't be covered safely is shown as a later finish date.
// Pure: pages pass events in.
import { addDays, daysBetween } from './calc.ts';

export type EventType = 'wedding' | 'festival' | 'party' | 'dinner' | 'trip';

export const EVENT_TYPES: Record<EventType, { label: string; extra: number }> = {
  wedding: { label: 'Wedding', extra: 1200 },
  festival: { label: 'Festival', extra: 800 },
  party: { label: 'Party', extra: 700 },
  dinner: { label: 'Dinner out', extra: 500 },
  trip: { label: 'Trip or holiday', extra: 0 },
};

export interface PlanEvent {
  id?: number;
  date: string;
  /** trips: last day, inclusive */
  endDate?: string;
  name: string;
  type: EventType;
  /** calories above a normal day, for one-day events */
  extraKcal: number;
  /** cuts never apply to days before the event was planned */
  createdOn: string;
}

export const MAX_CUT = 300; // kcal off any one day
const BEFORE = 3, AFTER = 2;

const isTrip = (e: PlanEvent) => e.type === 'trip';
const onTrip = (e: PlanEvent, date: string) => isTrip(e) && date >= e.date && date <= (e.endDate ?? e.date);
const busy = (all: PlanEvent[], date: string) => all.some((e) => (isTrip(e) ? onTrip(e, date) : e.date === date));

/** The days that pay for an event: up to 3 before and 2 after, from the day it was planned, skipping other events and trips. */
export function windowDays(e: PlanEvent, all: PlanEvent[]): string[] {
  if (isTrip(e) || e.extraKcal <= 0) return [];
  const out: string[] = [];
  for (let i = -BEFORE; i <= AFTER; i++) {
    if (i === 0) continue;
    const d = addDays(e.date, i);
    if (d >= e.createdOn && !busy(all, d)) out.push(d);
  }
  return out;
}

/** How much of an event's extra is covered. `room` = a normal day's target minus the floor (BMR / minimum). */
export function eventCover(e: PlanEvent, all: PlanEvent[], room: number) {
  const days = windowDays(e, all);
  const perDay = days.length ? Math.max(0, Math.min(MAX_CUT, room, Math.ceil(e.extraKcal / days.length / 5) * 5)) : 0;
  const covered = Math.min(e.extraKcal, perDay * days.length);
  return { days, perDay, covered, uncovered: e.extraKcal - covered };
}

export interface DayAdjustment {
  /** change to the day's calorie target */
  delta: number;
  notes: string[];
  trip: PlanEvent | null;
  event: PlanEvent | null;
  /** the day after a one-day event */
  after: PlanEvent | null;
}

const shortDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

/** The day's change to its calorie target, and why. `day` = the normal target, maintenance and the floor. */
export function eventAdjustment(all: PlanEvent[], date: string, day: { kcal: number; tdee: number; floor: number }): DayAdjustment {
  const trip = all.find((e) => onTrip(e, date)) ?? null;
  const event = all.find((e) => !isTrip(e) && e.date === date) ?? null;
  const after = all.find((e) => !isTrip(e) && addDays(e.date, 1) === date) ?? null;
  const notes: string[] = [];
  if (trip) {
    notes.push(`${trip.name}: eating at maintenance (${Math.round(day.tdee)} kcal) until ${shortDate(trip.endDate ?? trip.date)}. Enjoy it; keep moving and log what you like.`);
    return { delta: Math.round(day.tdee - day.kcal), notes, trip, event: null, after: null };
  }
  let delta = 0;
  if (event) {
    delta += event.extraKcal;
    notes.push(`${event.name} today: ${event.extraKcal.toLocaleString('en-IN')} kcal extra is planned in. Eat lighter earlier, have protein first, and enjoy the meal.`);
  }
  let room = Math.max(0, day.kcal - day.floor);
  for (const e of all) {
    const c = eventCover(e, all, Math.max(0, day.kcal - day.floor));
    if (!c.days.includes(date) || c.perDay === 0) continue;
    const cut = Math.min(c.perDay, room);
    room -= cut;
    delta -= cut;
    notes.push(`−${cut} kcal toward ${e.name} on ${shortDate(e.date)}.`);
  }
  if (after) notes.push(`After ${after.name}: a heavier scale this morning is mostly water and salt, not fat. It settles in 2–3 days.`);
  return { delta, notes, trip: null, event, after };
}

/** Days later the target arrives because of uncovered extra (at the planned daily deficit), for honest previews. */
export const delayDays = (uncovered: number, dailyDeficit: number) => (dailyDeficit > 0 ? Math.ceil(uncovered / dailyDeficit) : 0);
export const tripDays = (e: PlanEvent) => daysBetween(e.date, e.endDate ?? e.date) + 1;
