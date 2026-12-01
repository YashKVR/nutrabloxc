# Status

The pilot is a shared nutritionist workspace. Sign-in is not part of this pilot.

Built:

- Create a client
- Update client information
- Record weight and notes over time
- Add reports
- Read the history of a client record

Records are stored in `data/store.json`.

## Run

1. `npm install`
2. `npm run dev`
3. Open http://127.0.0.1:3847

## Check

`npm run check` runs Prettier, ESLint, `tsc`, Vitest with coverage, and Playwright.
