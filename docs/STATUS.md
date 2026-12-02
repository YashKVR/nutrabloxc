# Status

The pilot is a shared nutritionist workspace. Sign-in is not part of this pilot.

Built:

- Create a client
- Update client information
- Record weight and notes over time
- Add reports, including more than one file on a report
- Add one progress photo at a time and keep the earlier photos
- Add meal plans and read earlier plans for that client
- Read the history of a client record

Records are stored in `data/store.json`. Uploaded files are stored in `data/files`.

## Run

1. `npm install`
2. `npm run dev`
3. Open http://127.0.0.1:3847

## Check

`npm run check` runs Prettier, ESLint, `tsc`, Vitest with coverage, and Playwright.
