# Nutrablox Consulting

Portal for nutritionists to create clients and keep their information, progress, reports, and history.

There is no sign-in. Everyone who opens the app sees the same workspace. Records are stored in `data/store.json`. Uploaded report files and progress photos are stored in `data/files`.

## Scripts

- `npm install` installs dependencies, the git pre-commit hook, and Playwright Chromium.
- `npm run dev` starts the app at http://127.0.0.1:3847.
- `npm run check` runs formatting, lint, types, unit tests, and end-to-end tests.
