# Status

This is a private workspace for one person. A password in `APP_PASSWORD` opens it.

Built:

- Create a client
- Update client information
- Mark a client active or inactive, with active clients listed first
- Soft-remove a client while keeping the stored history
- Search clients by name or phone number
- Record weight and notes over time
- Add reports, including more than one file on a report
- Add one progress photo at a time and keep the earlier photos
- Add and edit meal plans with several options, named meals, quantities, activity details, shared supplements, and a PDF download, and read earlier plans for that client
- Read the history of a client record

With `CLIENTS_SPREADSHEET_ID` set, client records are rows in that private Google spreadsheet. Uploaded files go in the Drive folder `DRIVE_FOLDER_ID`. The food dropdowns come from `Indian-Food-Database.csv`. Supplement choices come from `Indian-Supplement-Database.csv`. Sign in, then use Connect Google once so the app can use your Drive. Tests still use a local file when `DATA_FILE` is set.

## Run

1. `npm install`
2. Copy `.env.example` to `.env.local` and set `APP_PASSWORD`
3. `npm run dev`
4. Open http://localhost:3847

On Vercel, set `APP_PASSWORD`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`, `CLIENTS_SPREADSHEET_ID`, and `DRIVE_FOLDER_ID`. Add `http://localhost:3847/api/google/callback` as an authorised redirect URI on the OAuth client. The local Connect Google step writes `GOOGLE_REFRESH_TOKEN` into `.env.local`.

## Check

`npm run check` runs Prettier, ESLint, `tsc`, Vitest with coverage, and Playwright.
