# Deployment

Database: Postgres on Neon.

## Backend (Vercel project)
- Root Directory: `artifacts/api-server`
- Environment variables: `DATABASE_URL` (required), `BREVO_API_KEY` and `EMAIL_FROM` (email alerts), `FIREBASE_SERVICE_ACCOUNT_JSON` (push alerts)

## Website (Vercel project)
- Root Directory: `artifacts/gas-monitor`
- Output Directory: `dist/public`
- Environment variables: `PORT=3000`, `BASE_PATH=/`
- `vercel.json` forwards `/api` requests to the backend

## Android APK
GitHub → Actions → Build Android APK → Run workflow.
The app loads the website set in `artifacts/gas-monitor/capacitor.config.ts`.
