# Habito

A personal fitness, nutrition and lifestyle planner for an Indian week, built as an installable web app (PWA).
It works out daily calories, macros, water and steps from standard formulas, then tracks weight, measurements
and daily logs against the plan. **Everything stays on your device**: no account, no server, no analytics.

> Habito is a planning tool, not medical advice. Its targets are estimates from published formulas.

## What works today (v0.5)

- **Onboarding** in eight steps: profile, goal and pace, activity, optional tape measurements, a per-weekday veg/non-veg
  food week, food preferences, training setup, and a plan preview with every safety adjustment explained.
- **Home**: a 3D hologram of the body with today's numbers pinned to it, liquid meters for calories, protein, water
  and steps, and a quick log for weight, steps, water and sleep.
- **Progress**: 7-day-average weight against the plan, a projected arrival range once there is a week of data,
  measurement history with change, and body-fat / lean-mass estimates (US Navy method).
- **Nutrition**: a daily Indian meal plan that follows your veg/non-veg week, allergies and tastes; swap any meal,
  flip a single day veg/non-veg, log what you ate in one tap, search ~100 foods by Hindi or English name, or add your own.
- **Workout**: a weekly split built from your days, time, equipment and injuries; animated demos with form cues;
  a big-button set logger with rest timer and progression hints; sports and cardio that raise that day's calories
  without double counting; same-burn alternatives when you can't get your steps.
- **Events**: plan a wedding, festival or trip; small, capped cuts around it pay for the extra, trips run at maintenance.
- **Body shape**: the hologram follows your tape measurements; compare any two months side by side.
- **Weekly review**: your week against the plan, the last 8 weeks, a streak and achievements for consistency.
- **Backup reminder**: Home asks for a backup after your first week, then 30 days after each one (snooze for a week).
- **Profile**: edit the plan, theme (dark / light / system), JSON backup and restore, CSV export, delete everything.

All seven planned phases are built.

## Run it

```sh
npm install
npm run dev        # http://localhost:5173
npm run check      # lint + unit tests + type check + production build
npm run test:e2e   # full user journey in Chrome (needs Google Chrome installed; CI uses Playwright's Chromium)
```

## Deploy

Every push to `main` runs the checks and the end-to-end journey, then publishes to GitHub Pages
(`.github/workflows/deploy.yml`). One-time setup: repository Settings → Pages → Source: **GitHub Actions**.

## Designs

[designs/](designs/README.md) holds the design explorations; the app uses B (Hologram) with C's liquid meters.
