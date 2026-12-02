# MediSlot — System Architecture

```mermaid
flowchart TD
  U["Users: Patient | Doctor | Caregiver | Admin<br/>(web browser, mobile or desktop)"] -->|HTTPS| F
  subgraph F["FRONTEND — React 18 + Vite + Tailwind (Vercel)"]
    P[Pages & Routes] --- C[Reusable Components] --- A[AuthContext user + JWT] --- R[Protected Routes by role] --- X[Axios API client]
  end
  F -->|"REST API · JSON · Authorization: Bearer JWT"| B
  subgraph B["BACKEND — Node.js + Express (Vercel / Render)"]
    M["Middleware: CORS → Helmet → Rate limit → Sanitize → Validation → JWT protect → Role authorize"]
    L["Routes → Controllers → Services → Mongoose Models"]
    E["Central error handler → consistent JSON errors"]
    M --> L --> E
  end
  B -->|"Mongoose ODM (TLS)"| D[("MongoDB Atlas<br/>users · caregiverlinks · prescriptions · medications · doselogs · refillrequests · notifications")]
```

The frontend never talks to the database. Everything goes through the API, which is the only place that checks login, permissions and business rules.

## Backend layers (`backend/src`)

| Folder | Job |
|---|---|
| `routes/` | Maps URL + method to a controller, adds validation and role middleware |
| `controllers/` | Reads the request, calls a service/model, sends the JSON response |
| `services/` | Business rules: `scheduleService`, `doseService`, `adherenceService`, `refillService`, `accessService`, `notificationService` |
| `models/` | Mongoose schemas with validation and indexes |
| `middleware/` | `protect`, `authorize`, `requireVerifiedDoctor`, `validate`, `sanitize`, rate limiter, error handler |
| `scripts/` | `seedAdmin` (first admin) and `seedDemo` (fake demo data) |

## Example: marking a dose as taken

1. React sends `PATCH /api/doses/:id/take` with the token.
2. `protect` verifies the JWT and loads the user (a deactivated user is blocked at once); `authorize('patient')` checks the role.
3. `doseController.take` → `doseService.takeDose`.
4. The service marks overdue doses as missed, checks the dose belongs to this patient, the medicine is active and the time is inside the window (60 min before → 24 h after).
5. The dose becomes `taken` with an atomic update (a second click gets **409**).
6. Stock is reduced in ONE atomic database step (`$max(0, remaining − unitsPerDose)`), `consecutiveMissed` resets to 0.
7. `refillService.checkAndCreateAutoRefill` creates an automatic refill request if days of supply ≤ threshold and none is pending.

## Frontend structure (`frontend/src`)

`pages/` (per role) · `components/` (Navbar, Sidebar, ProtectedRoute, DoseCard, MedicationCard, AdherenceRing, StatusBadge, NotificationBell, DataTable, Pagination, FormInput, Modal, Spinner, EmptyState, ErrorMessage, AdherencePanel) · `context/` (Auth, Toast) · `hooks/useFetch` · `services/` (Axios) · `utils/`.
