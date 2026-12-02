# Nutrablox Consulting

Private workspace for one nutritionist to keep client information, progress, reports, and history.

A password in `APP_PASSWORD` opens the workspace. Set it in `.env.local` locally, and in the Vercel project environment for a deploy. Records are stored in `data/store.json`. Uploaded report files and progress photos are stored in `data/files`.

## Scripts

- `npm install` installs dependencies, the git pre-commit hook, and Playwright Chromium.
- `npm run dev` starts the app at http://localhost:3847.
- `npm run check` runs formatting, lint, types, unit tests, and end-to-end tests.
