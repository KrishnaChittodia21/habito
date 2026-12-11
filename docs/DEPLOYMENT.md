# Deployment

GitHub Pages via `.github/workflows/deploy.yml`, on every push to `main`:
`npm ci` → `npm run check` → upload `dist/` → deploy.

**One-time setup:** repository Settings → Pages → Source: **GitHub Actions**.

The app is fully static and uses relative paths plus hash routing, so it works under `https://<user>.github.io/habito/`
without configuration. The service worker updates itself on the next visit after a deploy.

Nothing personal is deployed: user data lives only in each browser's IndexedDB.
