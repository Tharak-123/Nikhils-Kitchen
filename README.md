# Nikhil's Cloud Kitchen

Food ordering and delivery dispatch for a cloud kitchen. The app uses a FastAPI backend, MongoDB (with an automatic local JSON database fallback for quick local development), and a Vite + React frontend.

## Stack

- Backend: FastAPI, Motor/PyMongo, Pydantic, and optional Clerk authentication (with local dev JWT auth fallback)
- Frontend: React 19, TypeScript, Vite, Tailwind CSS v4, TanStack Query, and React Router
- Orders: cash or UPI on delivery; order totals and delivery fees are calculated by the backend
- Notifications: WhatsApp click-to-chat links; no third-party analytics or tracking scripts are included

## Prerequisites

- Python 3.11 or newer
- Node.js (v20.19+ or v22.12+ recommended; includes a Node 20.12 compatibility patch in `frontend/scripts/fix-node20.mjs`) and Yarn / npm
- MongoDB, either local or hosted (optional for local dev — falls back to `backend/.local_db.json` if unreachable)
- A Clerk application for production sign-in/sign-up (optional for local dev — uses built-in local dev auth when omitted)

## Configure the backend

Copy `backend/.env.example` to `backend/.env` and fill in your local values. Do not commit `.env` or put production secrets in source control.

| Variable | Purpose |
| --- | --- |
| `MONGO_URL` | MongoDB connection string |
| `DB_NAME` | Database name |
| `CORS_ORIGINS` | Comma-separated frontend origins |
| `CLERK_PUBLISHABLE_KEY` | Publishable key for your Clerk application (leave blank for dev auth) |
| `CLERK_SECRET_KEY` | Secret key for your Clerk application (leave blank for dev auth) |
| `ADMIN_EMAIL` | Comma-separated verified email addresses promoted to admin |
| `DEV_AUTH_SECRET` | Signing secret for local dev auth tokens when Clerk is disabled |
| `APP_TZ` | Optional IANA timezone for server-side date helpers |

From the project root, in PowerShell:

```powershell
Copy-Item backend/.env.example backend/.env
cd backend
pip install -r requirements.txt
python seed.py
python -m uvicorn server:app --reload --host 127.0.0.1 --port 8001
```

For local development, the Vite server proxies `/api` to `http://localhost:8001`.

## Run the frontend

In another terminal:

```powershell
cd frontend
yarn install --ignore-engines
yarn dev
```

Open `http://localhost:3000`. To build for production, run `yarn build` and serve `frontend/dist` behind the same origin as the API (or configure `CORS_ORIGINS`).

## Checks

```powershell
cd backend
python -m pytest -n 0
cd ..\frontend
npm run typecheck
npm run lint
npm run build
```

Playwright configuration and its package manifest are in `tests/`; place end-to-end specs under `tests/e2e/`.

## Free Production Deployment (₹0/month)

Deployment blueprints are included at [render.yaml](render.yaml), [frontend/vercel.json](frontend/vercel.json), and [frontend/public/_redirects](frontend/public/_redirects):

1. **Database (MongoDB Atlas M0 Free):** Create an M0 cluster, allow Render network access, and copy your `MONGO_URL`.
2. **Backend (Render Free Web Service):** Connect your repo using `render.yaml` (`rootDir: backend`). Set `MONGO_URL`, `CORS_ORIGINS` (your Vercel/Cloudflare frontend URL), `ADMIN_PHONE=8309355542`, `ADMIN_PIN` (your secret PIN), and keep `ALLOW_DEV_AUTH=false`.
3. **Frontend (Vercel or Cloudflare Pages):**
   - For **Vercel**, set the project Root Directory to `frontend` and update `YOUR-RENDER-SERVICE` in `frontend/vercel.json` to your Render API URL.
   - For **Cloudflare Pages**, set Build command `yarn build`, Output directory `dist`, Root directory `frontend`, and uncomment the `/api/*` rewrite in `frontend/public/_redirects`.
