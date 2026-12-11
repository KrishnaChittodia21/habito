# Habito

A personal fitness, nutrition and lifestyle planner for an Indian week, built as an installable web app (PWA).
It works out daily calories, macros, water and steps from standard formulas, then tracks weight, measurements
and daily logs against the plan. **Everything stays on your device**: no account, no server, no analytics.

> Habito is a planning tool, not medical advice. Its targets are estimates from published formulas.

## What works today (v0.1)

- **Onboarding** in eight steps: profile, goal and pace, activity, optional tape measurements, a per-weekday veg/non-veg
  food week, food preferences, training setup, and a plan preview with every safety adjustment explained.
- **Home**: a 3D hologram of the body with today's numbers pinned to it, liquid meters for calories, protein, water
  and steps, and a quick log for weight, steps, water and sleep.
- **Progress**: 7-day-average weight against the plan, a projected arrival range once there is a week of data,
  measurement history with change, and body-fat / lean-mass estimates (US Navy method).
- **Profile**: edit the plan, theme (dark / light / system), JSON backup and restore, CSV export, delete everything.

Nutrition (Indian meal planner) and Workout are next; their tabs say so instead of showing placeholders.
See [CHANGELOG.md](CHANGELOG.md) and the roadmap in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#roadmap).

## Run it

```sh
npm install
npm run dev        # http://localhost:5173
npm run check      # lint + unit tests + type check + production build
npm run test:e2e   # full user journey in Chrome (needs Google Chrome installed)
```

## Docs

| | |
|---|---|
| [ARCHITECTURE](docs/ARCHITECTURE.md) | How the app is put together, and the roadmap |
| [CALCULATIONS](docs/CALCULATIONS.md) | Every formula, its source and the safety limits |
| [DATA_MODEL](docs/DATA_MODEL.md) | What is stored, where, and the backup format |
| [DEVELOPMENT](docs/DEVELOPMENT.md) | Local setup and conventions |
| [TESTING](docs/TESTING.md) | Unit and end-to-end tests |
| [DEPLOYMENT](docs/DEPLOYMENT.md) | GitHub Pages via GitHub Actions |
| [designs/](designs/README.md) | The design explorations; the app uses B (Hologram) with C's liquid meters |
