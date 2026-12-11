// Meal planner. Pure and deterministic: the same profile, date, targets and swaps always give the same plan,
// so nothing but the user's overrides needs storing.
import { toDate } from './calc.ts';
import type { DietDay, FoodLog, Profile } from './db.ts';
import { FOODS, type Allergen, type Cuisine, type Food, type Role } from './foods.ts';

export type MealSlot = 'breakfast' | 'midmorning' | 'lunch' | 'evening' | 'dinner' | 'bedtime' | 'afternoon';
type Kind = 'breakfast' | 'main' | 'snack';

export const SLOT_LABEL: Record<MealSlot, string> = {
  breakfast: 'Breakfast', midmorning: 'Mid-morning', lunch: 'Lunch', afternoon: 'Afternoon', evening: 'Evening snack', dinner: 'Dinner', bedtime: 'Bedtime',
};
const KIND: Record<MealSlot, Kind> = {
  breakfast: 'breakfast', lunch: 'main', dinner: 'main', midmorning: 'snack', afternoon: 'snack', evening: 'snack', bedtime: 'snack',
};
/** Share of the day's calories (and protein) per slot, by meals per day. */
const SLOTS: Record<number, [MealSlot, number][]> = {
  2: [['lunch', 0.5], ['dinner', 0.5]],
  3: [['breakfast', 0.3], ['lunch', 0.37], ['dinner', 0.33]],
  4: [['breakfast', 0.25], ['lunch', 0.32], ['evening', 0.13], ['dinner', 0.3]],
  5: [['breakfast', 0.22], ['midmorning', 0.08], ['lunch', 0.3], ['evening', 0.12], ['dinner', 0.28]],
  6: [['breakfast', 0.2], ['midmorning', 0.08], ['lunch', 0.28], ['evening', 0.12], ['dinner', 0.25], ['bedtime', 0.07]],
  7: [['breakfast', 0.19], ['midmorning', 0.07], ['lunch', 0.26], ['afternoon', 0.06], ['evening', 0.11], ['dinner', 0.24], ['bedtime', 0.07]],
};

export interface Rules {
  diet: DietDay;
  eggs: boolean;
  dairy: boolean;
  chicken: boolean;
  fish: boolean;
  mutton: boolean;
  /** allergies and dislikes, as typed by the user */
  avoid: string[];
  /** empty = every cuisine */
  cuisines: Cuisine[];
}

const CUISINE: Record<string, Cuisine> = {
  'North Indian': 'north', Punjabi: 'north', 'South Indian': 'south', Bengali: 'bengali', Gujarati: 'gujarati', Maharashtrian: 'maharashtrian',
};
const ALLERGEN_WORDS: Record<Allergen, string[]> = {
  milk: ['milk', 'dairy', 'lactose', 'paneer', 'curd', 'dahi', 'ghee', 'butter', 'cream'],
  gluten: ['gluten', 'wheat', 'atta', 'maida', 'celiac', 'coeliac'],
  peanut: ['peanut', 'groundnut', 'moongphali'],
  treenut: ['nut', 'almond', 'cashew', 'walnut', 'pistachio', 'badam', 'kaju'],
  soy: ['soy', 'soya', 'tofu'],
  egg: ['egg', 'anda'],
  fish: ['fish', 'seafood'],
  shellfish: ['shellfish', 'prawn', 'shrimp', 'crab', 'lobster', 'seafood'],
};

const stem = (s: string) => s.trim().toLowerCase().replace(/(es|s)$/, '');

export function rulesFor(p: Profile, diet: DietDay): Rules {
  const { eggs, dairy, chicken, fish, mutton } = p.diet;
  return {
    diet, eggs, dairy, chicken, fish, mutton,
    avoid: [...p.diet.allergies, ...p.diet.dislikes].map(stem).filter((t) => t.length > 1),
    cuisines: [...new Set(p.diet.cuisine.map((c) => CUISINE[c]).filter(Boolean))],
  };
}

/** Whether a food may appear on a day with these rules (allergens and dislikes are hard exclusions). */
export function allowed(food: Food, r: Rules): boolean {
  // veg days: no meat, fish or eggs (dairy follows its own switch)
  if (food.diet !== 'veg' && (r.diet === 'veg' || !r[food.diet === 'egg' ? 'eggs' : food.diet])) return false;
  if (!r.dairy && food.contains.includes('milk')) return false;
  const words = [food.name, ...(food.aka ?? [])].map((w) => w.toLowerCase());
  return !r.avoid.some(
    (t) => words.some((w) => w.includes(t)) || food.contains.some((a) => ALLERGEN_WORDS[a].some((w) => w.includes(t) || t.includes(w))),
  );
}

export const weekdayIndex = (iso: string) => (toDate(iso).getUTCDay() + 6) % 7; // Monday = 0
export const dietFor = (p: Profile, date: string, override?: DietDay): DietDay => override ?? p.diet.week[weekdayIndex(date)];

export interface Nutrients { kcal: number; proteinG: number; carbsG: number; fatG: number; fibreG: number }
export interface PlanItem { food: Food; servings: number }
export interface PlannedMeal extends Nutrients { slot: MealSlot; label: string; items: PlanItem[]; targetKcal: number }
export interface DayMealPlan extends Nutrients { date: string; diet: DietDay; meals: PlannedMeal[] }

export function sum(rows: Nutrients[]): Nutrients {
  const t = { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0, fibreG: 0 };
  for (const r of rows) for (const k of Object.keys(t) as (keyof Nutrients)[]) t[k] += r[k];
  return { kcal: Math.round(t.kcal), proteinG: round1(t.proteinG), carbsG: round1(t.carbsG), fatG: round1(t.fatG), fibreG: round1(t.fibreG) };
}
const round1 = (n: number) => Math.round(n * 10) / 10;
export const scaled = ({ food, servings }: PlanItem): Nutrients => ({
  kcal: food.kcal * servings, proteinG: food.proteinG * servings, carbsG: food.carbsG * servings, fatG: food.fatG * servings, fibreG: food.fibreG * servings,
});

// ---- choosing
type Pool = 'base' | 'protein' | 'veg' | 'side' | 'meal' | 'breakfast' | 'addon' | 'drink' | 'snack';
const TEMPLATES: Record<Kind, Pool[][]> = {
  breakfast: [['breakfast'], ['breakfast', 'addon'], ['breakfast', 'drink']],
  main: [['base', 'protein', 'veg', 'side'], ['base', 'protein', 'side'], ['meal', 'side']],
  snack: [['snack'], ['snack', 'drink'], ['drink']],
};

function pool(name: Pool, kind: Kind, foods: Food[]): Food[] {
  const slot = kind === 'main' ? 'lunch' : kind;
  const has = (f: Food, roles: Role[]) => roles.includes(f.role) && f.slots.includes(slot);
  switch (name) {
    case 'addon': return foods.filter((f) => has(f, ['addon', 'side', 'snack']));
    case 'snack': return foods.filter((f) => has(f, ['snack', 'addon', 'protein']));
    default: return foods.filter((f) => has(f, [name]));
  }
}

function servingOptions(f: Food, as: Pool): number[] {
  if (as === 'base') return f.count ? [1, 2, 3, 4] : [0.5, 1, 1.5, 2];
  if (as === 'protein') return f.count ? [1, 2] : [1, 1.5, 2];
  if (as === 'breakfast' || as === 'meal') return [1, 1.5];
  if (as === 'snack' || as === 'addon') return f.count ? [1, 2] : [1, 1.5];
  return [1];
}

function rng(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function bestPortions(picks: { food: Food; as: Pool }[], kcal: number, protein: number) {
  const best = { items: [] as PlanItem[], score: Infinity };
  const walk = (i: number, items: PlanItem[]) => {
    if (i === picks.length) {
      const t = sum(items.map(scaled));
      // calories first; protein short is penalised, and so is piling far past it (crowds out carbs and fibre)
      const p = Math.max(protein, 1);
      const score = Math.abs(t.kcal - kcal) / kcal + Math.max(0, protein - t.proteinG) / p + (0.5 * Math.max(0, t.proteinG - 1.3 * protein)) / p;
      if (score < best.score) Object.assign(best, { items: [...items], score });
      return;
    }
    for (const s of servingOptions(picks[i].food, picks[i].as)) walk(i + 1, [...items, { food: picks[i].food, servings: s }]);
  };
  walk(0, []);
  return best;
}

/** The day's meals. `swaps[slot]` re-rolls one meal; dinner avoids repeating lunch's dishes. */
export function planDay(p: Profile, date: string, target: { kcal: number; proteinG: number }, o: { diet?: DietDay; swaps?: Record<string, number> } = {}): DayMealPlan {
  const diet = dietFor(p, date, o.diet);
  const rules = rulesFor(p, diet);
  const ok = FOODS.filter((f) => f.role !== 'extra' && allowed(f, rules));
  const liked = ok.filter((f) => f.cuisine === 'any' || !rules.cuisines.length || rules.cuisines.includes(f.cuisine));
  const used = new Set<string>();
  const slots = SLOTS[Math.min(7, Math.max(2, p.diet.mealsPerDay))];
  const meals = slots.map(([slot, share]) => {
    const kind = KIND[slot];
    const kcal = target.kcal * share, protein = target.proteinG * share;
    const rand = rng(`${date}|${slot}|${o.swaps?.[slot] ?? 0}`);
    let best: { items: PlanItem[]; score: number } | null = null;
    // few tries: a close fit that still varies day to day
    for (let attempt = 0; attempt < 10; attempt++) {
      const template = TEMPLATES[kind][Math.floor(rand() * TEMPLATES[kind].length)];
      const picks: { food: Food; as: Pool }[] = [];
      for (const as of template) {
        const fresh = (fs: Food[]) => fs.filter((f) => !picks.some((x) => x.food.id === f.id) && (as === 'base' || as === 'side' || !used.has(f.id)));
        const options = fresh(pool(as, kind, liked)).length ? fresh(pool(as, kind, liked)) : fresh(pool(as, kind, ok));
        if (!options.length) break;
        picks.push({ food: options[Math.floor(rand() * options.length)], as });
      }
      if (picks.length !== template.length) continue;
      const r = bestPortions(picks, kcal, protein);
      if (!best || r.score < best.score) best = r;
    }
    const items = best?.items ?? [];
    for (const it of items) used.add(it.food.id);
    return { slot, label: SLOT_LABEL[slot], items, targetKcal: Math.round(kcal), ...sum(items.map(scaled)) };
  });
  return { date, diet, meals, ...sum(meals) };
}

/** A food-log row for a food and servings (nutrition is copied, so later dataset changes never rewrite history). */
export function logRow(date: string, slot: string, food: Food, servings: number, planned = false): Omit<FoodLog, 'id'> {
  const n = scaled({ food, servings });
  return { date, slot, foodId: food.id, name: food.name, servings, planned, ...n, kcal: Math.round(n.kcal) };
}

/** "2 × Roti" for countable foods, "1.5 × Moong dal" otherwise; "Roti" when 1. */
export const servingLabel = ({ food, servings }: PlanItem) => (servings === 1 ? food.name : `${servings} × ${food.name}`);
