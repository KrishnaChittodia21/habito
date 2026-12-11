# Architecture

A static single-page app. No backend: the browser is the database.

```
index.html ─ applies saved theme before first paint
src/main.tsx ─ fonts, styles, theme listener, storage.persist(), service worker
src/App.tsx ─ HashRouter; no profile → /welcome (onboarding), else the five tabs
  pages/        Onboarding · Home · Progress · Profile · Upcoming (honest "not built yet")
  components/   LiquidMeter (SVG + spring physics) · HoloStage (lazy 3D with SVG fallback)
  three/holo.ts three.js hologram viewer (loaded on demand, ~124 kB gzip)
  lib/calc.ts   pure formulas, no I/O        ← unit tested
  lib/plan.ts   profile + logs → targets, journey, estimates (pure) ← unit tested
  lib/backup.ts backup validation, CSV (pure) ← unit tested
  lib/db.ts     Dexie (IndexedDB) schema, export / restore / delete
  lib/prefs.ts  theme in localStorage
```

**Rules the code follows**

- Pages read data with `useLiveQuery`, so any write (log sheet, restore, delete) updates every screen.
- Calculation code is pure and never touches storage; pages compose it.
- Values are labelled by certainty: measured (solid), estimate (dashed underline, "est."), projected (dotted, "projected").
- Day-log writes go through `updateDay`, a read-modify-write inside a transaction, so quick taps never overwrite each other.
- The 3D view pauses when off-screen or the tab is hidden, renders one frame under reduced motion, and falls back to an SVG outline if WebGL fails.
- HashRouter + `base: './'` so GitHub Pages refreshes never 404.

## Roadmap

| Phase | Scope | Status |
|---|---|---|
| 1 Foundation | PWA shell, design system, storage, backup/restore, deploy pipeline | done |
| 2 Engine + onboarding | Formulas, plan, onboarding, home, progress | done |
| 3 Nutrition | Indian food dataset, meal planner following the veg/non-veg week, food log into the meters | next |
| 4 Training | Workout split, exercise demos, cardio alternatives, activity planner (no double counting) | |
| 5 Events | Event / compensation planning within safety limits | |
| 6 Visualisation | Monthly 3D body comparison from measurements | |
| 7 Polish | Achievements, weekly review, component tests, accessibility audit | |
