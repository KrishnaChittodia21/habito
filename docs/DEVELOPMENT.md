# Development

Requires Node 23+ (tests run TypeScript directly via Node's type stripping).

```sh
npm install
npm run dev
```

The project `.npmrc` pins the public npm registry, so installs don't depend on a machine-wide private registry.

**Conventions**

- Imports use explicit `.ts` / `.tsx` extensions (needed by `node --test`).
- Formulas go in `lib/calc.ts` as pure functions with a test; pages never do maths inline beyond formatting.
- Styling is plain CSS in `src/styles.css` with design tokens (`--cyan` hologram, `--mint` done, `--solar` next action, `--violet` projection, `--coral` over / non-veg).
- Icons from lucide-react only; no emoji.
- No fake data: an empty state explains what to log.
- `npm run check` must pass before pushing (CI runs the same).
