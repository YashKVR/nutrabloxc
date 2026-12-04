# Nutrablox Consulting

Private workspace for one nutritionist to keep client information, progress, reports, and history.

A password in `APP_PASSWORD` opens the workspace. Client records are kept in a private Google spreadsheet, and uploads go in a private Drive folder. Diet foods come from `Indian-Food-Database.csv`. Supplements come from `Indian-Supplement-Database.csv`. Set the Google values in `.env.local`, then use Connect Google once.

## Scripts

- `npm install` installs dependencies, the git pre-commit hook, and Playwright Chromium.
- `npm run dev` starts the app at http://localhost:3847.
- `npm run check` runs formatting, lint, types, unit tests, and end-to-end tests.
