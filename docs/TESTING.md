# Testing

| Command | What | Where |
|---|---|---|
| `npm test` | Unit tests with Node's built-in runner: formulas, safety caps, trend/ETA, plan, backup validation, CSV | `tests/*.test.ts` |
| `npm run test:e2e` | Playwright, phone-sized Chrome against the production build | `e2e/journey.spec.ts` |
| `npm run check` | lint + unit + type check + build (what CI runs) | |

The e2e journey covers: onboarding validation (empty name, target above current weight), the per-day veg toggle, the
computed plan (1,965 kcal / 140 g), logging weight, steps and water, persistence across reload, the Progress page,
JSON backup contents, delete-all, rejecting a non-Habito file, and restoring the backup. It also fails on any console error.

Save screenshots for design review: `SHOTS=/some/folder npm run test:e2e`.
