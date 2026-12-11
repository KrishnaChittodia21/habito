# Habito design mockups: shared brief

These are static HTML design mockups, made **before** any app code. Each direction is one self-contained HTML file. All of them show the same five phone screens with the same sample data, so the only difference between them is the design direction.

Read `../PRODUCT.md` first. It holds the product truth: a single owner, Indian diet rules, honest numbers, a 10k-step minimum, and no neon-on-black "gym bro" or cutesy pastel wellness look.

## File contract

- One file per direction: `designs/<letter>-<name>.html`. Inline CSS, inline SVG icons. Google Fonts `<link>` is allowed. Inline JS is allowed for the theme toggle, motion and 3D.
- Layout: a page header with the direction name, a one-paragraph rationale and a **Light / Dark** toggle. Below it, five phone frames side by side that wrap on narrow screens. Each frame is **390×844 px** (iPhone 14/15), clips its overflow, has an 8px corner radius on the frame, no fake device bezel or notch art, and a caption underneath (screen name).
- The theme can be set with the URL param `?theme=dark` or `?theme=light` (default dark), and the toggle switches it live by setting `data-theme` on `<html>`. Every colour is a CSS custom property, and both themes must pass WCAG AA.
- A small fixed label in each frame's status area reads **"Sample data"**, because all numbers are illustrative.
- Mobile shell in every app screen: a status bar spacer (44px), the screen content, and a **bottom navigation with 5 items: Home, Nutrition, Workout, Progress, Profile**. It uses drawn SVG icons in one consistent stroke weight (1.75px, Lucide-like geometry, authored inline), shows the active state, has 44px+ touch targets and a safe-area bottom pad (34px). Onboarding has no bottom nav.
- **Honest-number grammar (all directions, required):** measured values, calculated estimates and projections must look different. Measured is solid ink or a solid line. An estimate uses a dashed underline or dashed line plus an "est." tag. A projection uses a dotted line plus a "projected" tag. Charts follow the same rule.
- Style (v2): futuristic and dark-first, with glow, depth, frosted glass, gradients and live motion allowed when they carry meaning. No emoji icons, no eyebrow or kicker labels above headings, no hard offset shadows, no grid of identical icon+title+text cards, and no coloured border-left above 1px.
- Motion is live in the file: CSS/WAAPI or small inline JS, `prefers-reduced-motion` respected. three.js from a CDN (`https://unpkg.com/three@0.160.0/build/three.module.js` as an ES module) is allowed for real 3D.
- Use tabular numerals for all figures. Theme `::selection`, focus rings and scrollbars from the palette.
- Body text is at least 15px and labels at least 12px. Use one disciplined type scale.

## Sample profile (illustrative)

Male, 30, 175 cm. Started on 1 Oct 2026 at 88.0 kg. Target is 76.0 kg. Activity: lightly active (×1.375). Goal: fat loss while keeping muscle. Gym access, 4 sessions a week. Vegetarian days are **Tue and Sat**; the other days are non-veg. Eats eggs, dairy, chicken and fish; no mutton. Dislikes: karela. 5 meals a day.

Calculations (use these exact numbers; they are formula-consistent):
- BMR (Mifflin-St Jeor) **1,829 kcal**. TDEE **2,515 kcal**. Target **2,015 kcal/day** (−500 deficit).
- Protein **140 g**, carbs **238 g**, fat **56 g**, fibre **28 g**, water **3.1 L**, steps **10,000** (the floor).
- BMI 28.7 at the start: show it with a note that BMI is a screening number, not body fat.
- Waist-to-height ratio 0.56 → 0.54.
- Body fat (US Navy method, **est.**): 24.7% on 1 Oct → 22.7% on 1 Dec. Lean mass est. 66.3 → 65.7 kg. Fat mass est. 21.7 → 19.3 kg.
- Plan rate is 0.45 kg/week. The original projection reached 76 kg around **7 Apr 2027**. Observed trend is 0.34 kg/week, so the projection is now **early Jun 2027 (range May–Jul)**. It is never shown as a guarantee.

Today is **Wed 10 Dec 2026**, a non-veg day with a Pull workout. It is 4:40 pm.
- Weight this morning 84.4 kg (measured). 7-day average 84.6 kg. Down 3.4 kg in 10 weeks.
- Eaten so far: 1,240 / 2,015 kcal, so **775 kcal left**. Protein 86 / 140 g (**54 g left**). Carbs 131 / 238 g. Fat 38 / 56 g. Fibre 17 / 28 g. Water 1.9 / 3.1 L.
- Steps 6,420 / 10,000. Morning walk 25 min logged (an added activity, est. 110 kcal). Sleep 7 h 05 m.

Meals today:
| Time | Slot | Meal | kcal | P | Status |
|---|---|---|---|---|---|
| 08:00 | Breakfast | Masala oats (50 g oats, 150 ml toned milk) + 2 boiled eggs | 420 | 24 g | done |
| 11:00 | Mid-morning | Hung curd 200 g with cinnamon | 200 | 16 g | done |
| 13:30 | Lunch | Chicken breast curry (150 g raw), 2 phulka (60 g atta), cucumber-onion salad | 620 | 46 g | done |
| 17:30 | Evening snack | Roasted chana 40 g + green tea | 150 | 8 g | next |
| 20:30 | Dinner | Rohu fish curry (200 g), rice 120 g cooked, moong dal 1 katori | 625 | 46 g | planned |

Detail for Dinner: Rohu 200 g (193 kcal, P 33), cooked rice 120 g (156 kcal, P 3, C 34), moong dal 150 g cooked (156 kcal, P 10), mustard oil 1 tsp (45 kcal), tomato-onion masala (~45 kcal), salad (~30 kcal). Sum: 625 kcal, P 46. Fibre 7 g. Alternatives: paneer bhurji 120 g (veg swap) or chicken tikka 150 g.

Workout today: **Pull: back and biceps**, about 55 min.
1. Lat pulldown, 4 × 10–12, 45 kg (last time 4×10 @ 42.5 kg), rest 90 s
2. Seated cable row, 3 × 12, 40 kg, rest 90 s
3. One-arm dumbbell row, 3 × 10 each side, 22 kg, rest 75 s
4. Face pull, 3 × 15, 15 kg, rest 60 s
5. EZ-bar curl, 3 × 12, 20 kg, rest 60 s
6. Hammer curl, 2 × 12, 10 kg dumbbells, rest 60 s
Followed by 15 min incline walk (est. 90 kcal), with alternatives: outdoor brisk walk 20 min, cycling 15 min, stair climber 10 min.

Exercise detail, **Lat pulldown**: primary muscle latissimus dorsi; secondary biceps, rear deltoids and rhomboids. Equipment: cable machine. Difficulty: beginner–intermediate. Tempo 2-1-2. Cues: grip slightly wider than shoulders; chest up, pull the bar to the upper chest, elbows down and back; exhale as you pull and inhale on the return. Common mistakes: leaning far back, pulling behind the neck, shrugging. Safety: stop on shoulder pain. Alternatives: assisted pull-up, band pulldown. Show a **3D viewer area**: an authored SVG figure (simple, anatomical, not a cartoon) in the start/finish position with the lats highlighted, plus rotate/replay/zoom controls and a "3D model loads here in the app" note. Do not fake a photo. Include the in-session logger: set rows (set no., kg, reps, done tick), with sets 1–2 done (45×12, 45×11) and set 3 active.

Progress (measured on 1 Oct → 1 Dec): waist 98.0 → 94.5 cm, abdomen 101 → 97, chest 104.0 → 102.5, hip 104 → 102, neck 40.0 → 39.5, shoulders 118 → 118, biceps 35.0 → 35.2, thigh 60.0 → 58.5, calf 38 → 38. Weekly weigh-ins (7-day average, kg): 88.0, 87.6, 87.3, 86.8, 86.6, 86.1, 85.7, 85.4, 85.0, 84.8, 84.6 (11 points, 1 Oct → 10 Dec). Plan line: 88.0 falling 0.45/week. The body view is an **approximate avatar**, front view, with measurement callouts and an Oct vs Dec silhouette overlay. Label it "approximate shape from your measurements, not a prediction".

Achievements (real ones only, because they come from logged data): First workout (1 Oct), 7-day logging streak, 10,000 steps ×12 days, first 2 kg lost (29 Oct). Next: "First 5 kg" at 3.4/5 kg.

Onboarding screen to mock: **step 5 of 8, "Your food week"**. It shows a Mon–Sun row where each day toggles between Veg and Non-veg (Tue and Sat are Veg), food chips (Eggs on, Dairy on, Chicken on, Fish on, Mutton off), an "Allergies / dislikes" field holding "karela", meals per day (5) as a stepper, and Back/Continue buttons. Show the progress indicator.

## The five screens (same in every direction)
1. **Onboarding: Your food week**
2. **Home / Today**: answers what to do next. Shows kcal and protein left, the next meal, today's workout, steps left to 10k, weight trend at a glance, and a quick-add for an activity.
3. **Nutrition / Today's meals**: the day's diet tag (Non-veg day), the macros bar, a meal list with status, and the dinner meal expanded with ingredient grams, macros, a swap and "Mark eaten".
4. **Workout / In session: Lat pulldown**: the exercise demo area (the SVG figure with controls), muscles, cues and the set logger. Cardio alternatives can live in a sheet peeking up or at the bottom.
5. **Progress**: the weight chart (actual solid, plan dotted, projected ETA range), body composition est., the measurement table with change, the avatar silhouette comparison, and achievements.
