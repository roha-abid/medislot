# MediSlot — Medicine Reminder & Refill Tracking System

AUREX Full-Stack Engineering Internship · Month 3 Industry Project · by **Roha Abid**

MediSlot turns a doctor's digital prescription into a daily dose schedule, records every dose the patient takes, calculates adherence, tracks remaining stock, creates refill requests before the medicine runs out, and warns caregivers when doses are missed.

> **Medical note.** MediSlot only tracks and reminds. It does not give medical advice, does not suggest or change doses, and does not replace a doctor or pharmacist. Only a verified doctor can enter medicines and schedules. Use only fake data for tests and demos.

**Live links:** Frontend: https://medislot-app-psi.vercel.app · Backend API: https://medislot-snowy.vercel.app
**Docs:** [Architecture](docs/architecture.md) · [Database](docs/database.md) · [API](docs/api.md) · [Postman collection](docs/MediSlot.postman_collection.json)

## Features

| Role                  | What they can do                                                                                                                                                                                                                          |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Patient**           | Today's doses with one-tap "Taken", dose history, adherence (7/30/90 days), medicines with stock and days of supply, low-stock warnings, manual refill request, invite/remove caregivers                                                  |
| **Doctor** (verified) | Find a patient by email, write a prescription with several medicines (schedule created automatically), patient list with adherence, pause/resume/stop/complete medicines, cancel prescriptions, approve (with quantity) or reject refills |
| **Caregiver**         | After the patient accepts: view-only medicines, doses and adherence, missed-dose warnings                                                                                                                                                 |
| **Admin**             | User table with search/filters, verify doctors, activate/deactivate accounts, system statistics                                                                                                                                           |
| **Everyone**          | Register/login (JWT + bcrypt), profile, change password, in-app notifications                                                                                                                                                             |

### The business logic (why it is more than CRUD)

- **Schedule generator** – frequency × days dose records, built in the patient's timezone and stored in UTC (Luxon).
- **Missed doses** – a pending dose becomes `missed` 2 hours after its time. There is no background timer (works on serverless hosting): overdue doses are marked whenever dose/adherence data is requested.
- **Taking a dose** – allowed from 60 min before to 24 h after; double clicks return 409; stock is reduced in one atomic database step and never goes below zero.
- **Adherence** = taken ÷ (taken + missed) × 100 via MongoDB aggregation; upcoming doses are not counted; "no data" is shown instead of 0%.
- **Refills** – automatic request when days of supply ≤ threshold (one pending request per medicine, enforced by a unique partial index); approving adds stock and extends the schedule.
- **Caregiver warning** – at exactly 3 missed doses in a row, the patient and every _accepted_ caregiver are notified.

## Tech stack

React 18 + Vite + Tailwind CSS + React Router + Axios · Node.js + Express · MongoDB Atlas + Mongoose · JWT + bcrypt (`bcryptjs`) · Helmet, CORS, express-rate-limit, express-validator · Luxon · Postman.

## Project structure

```
medislot/
├── backend/     Express API (routes → controllers → services → models)
│   ├── src/  api/ (Vercel entry)  tests/  .env.example
├── frontend/    React app (pages, components, context, hooks, services)
│   └── src/  .env.example
├── docs/        architecture, database, API list, Postman collection
├── README.md
└── .gitignore
```

## Run locally

Requirements: Node.js 18+ and a free MongoDB Atlas cluster (or a local MongoDB).

```bash
# 1) Backend
cd backend
npm install
cp .env.example .env        # then edit .env (see below)
npm run seed:admin          # creates the first admin from ADMIN_EMAIL / ADMIN_PASSWORD
npm run seed:demo           # OPTIONAL: fake demo users and a prescription (password Demo@1234)
npm run dev                 # http://localhost:5000/api/health

# 2) Frontend (new terminal)
cd frontend
npm install
cp .env.example .env        # VITE_API_URL=http://localhost:5000/api
npm run dev                 # http://localhost:5173
```

### Environment variables

| Where                | Variable                        | Purpose                                                        |
| -------------------- | ------------------------------- | -------------------------------------------------------------- |
| Backend              | `PORT`                          | Local port (default 5000)                                      |
| Backend              | `MONGO_URI`                     | MongoDB Atlas connection string                                |
| Backend              | `JWT_SECRET`                    | Secret used to sign tokens (long random string)                |
| Backend              | `JWT_EXPIRES_IN`                | Token lifetime, e.g. `1d`                                      |
| Backend              | `CLIENT_URL`                    | Frontend address allowed by CORS (comma separated for several) |
| Backend              | `NODE_ENV`                      | `development` or `production`                                  |
| Backend (setup only) | `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Used once by `seed:admin`                                      |
| Frontend             | `VITE_API_URL`                  | Address of the API, e.g. `https://your-api.vercel.app/api`     |

`.env` files are in `.gitignore`. Only `.env.example` files (fake values) are committed.

### Try the full flow

1. Register a **doctor** and a **patient** (and a **caregiver**). Log in as the admin and verify the doctor (_Verify doctors_).
2. As the doctor: _New prescription_ → search the patient by email → add medicines → save. Doses are created.
3. As the patient: tap **Taken** on today's dose. The stock goes down; when supply reaches the limit a refill request is created.
4. As the doctor: _Refill requests_ → approve with a quantity.
5. As the patient: invite the caregiver; as the caregiver: accept and view the patient.

## Tests

```bash
cd backend && npm test      # unit tests for schedule, adherence, refill and time-window rules
```

API tests: import `docs/MediSlot.postman_collection.json` into Postman, set `baseUrl`, `adminEmail`, `adminPassword` (collection variables) and run the collection **in order** with the Collection Runner. It covers success cases, wrong input (400), missing/expired tokens (401), wrong role / not owner (403), unknown ids (404) and conflicts such as double-taking a dose (409).

## Deployment

| Part     | Platform                                      | Notes                                                |
| -------- | --------------------------------------------- | ---------------------------------------------------- |
| Database | MongoDB Atlas (M0)                            | Dedicated DB user; allow network access for the host |
| Backend  | **Vercel** (serverless) or **Render/Railway** | _Confirm with your mentor which one is approved._    |
| Frontend | Vercel                                        | Root directory `frontend`, set `VITE_API_URL`        |

**Backend on Vercel:** import the repo, set _Root Directory_ = `backend`. `backend/api/index.js` and `backend/vercel.json` are already included. Add the environment variables in the Vercel dashboard (`MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CLIENT_URL`, `NODE_ENV=production`).
**Backend on Render/Railway:** root `backend`, build `npm install`, start `npm start`, same environment variables.
Then set `CLIENT_URL` to the live frontend address (CORS allows only that address) and run `npm run seed:admin` once against the production database (locally, with the production `MONGO_URI`).

## Security

- Passwords hashed with bcrypt; never returned in any response; admin accounts cannot be created from the register page.
- JWT in the `Authorization` header; the user is re-loaded from the database on every request, so deactivation and role changes apply immediately.
- Role checks and ownership checks on the backend for every protected route (the frontend only hides pages).
- Helmet, CORS limited to the frontend, rate limit on login/register, request size limit, NoSQL-operator sanitising, server-side validation of all input, one common JSON error format.
- Medical data is not written to server logs; caregivers see data only after the patient accepts.

## Known limitations & future improvements

- Missed doses are detected when data is requested (not by a timer) — a scheduled job could be added later.
- Reminders are in-app only (no SMS/e-mail/push). Possible extras: e-mail reminders, PDF report for the doctor, charts library.
- A prescription's start date defaults to today; doses earlier today than the time of creation are scheduled as normal and will show as missed.
- Token is kept in `localStorage` (simple for separate frontend/backend domains); Helmet and input checks reduce XSS risk.

## Git workflow

`main` always works; features on branches (`feature/auth`, `feature/doses`, …). Commit messages start with `feat:`, `fix:`, `docs:`, `refactor:` or `test:`.
