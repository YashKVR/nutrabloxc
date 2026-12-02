# Status

This is a private workspace for one person. A password in `APP_PASSWORD` opens it.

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
2. Copy `.env.example` to `.env.local` and set `APP_PASSWORD`
3. `npm run dev`
4. Open http://localhost:3847

On Vercel, set `APP_PASSWORD` in the project environment variables. Client records are files on disk, so a Vercel server does not keep them after the instance stops.

## Check

`npm run check` runs Prettier, ESLint, `tsc`, Vitest with coverage, and Playwright.
