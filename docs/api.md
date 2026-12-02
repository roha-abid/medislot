# MediSlot — API Reference (35 endpoints + health check)

Base URL: `/api` · JSON only · Protected routes need `Authorization: Bearer <token>`.
"Doctor" = a doctor **verified by an admin**.

Success: `{ "success": true, "message": "...", "data": {...}, "meta": {...} }`
Error: `{ "success": false, "message": "...", "errors": [ { "field": "email", "message": "..." } ] }`

| Method | Endpoint | Description | Who |
|---|---|---|---|
| GET | /health | API status | Public |
| POST | /auth/register | Register patient / doctor / caregiver | Public |
| POST | /auth/login | Log in, returns token + user | Public |
| GET | /auth/me | Current user | Logged in |
| PUT | /auth/profile | Update name, phone, timezone | Logged in |
| PUT | /auth/change-password | Change password | Logged in |
| GET | /admin/users | List/search/filter users (paged) | Admin |
| PATCH | /admin/users/:id/verify | Verify a doctor | Admin |
| PATCH | /admin/users/:id/status | Activate / deactivate (`{isActive}`) | Admin |
| GET | /admin/stats | System statistics | Admin |
| GET | /users/patients/search?email= | Find a patient (exact email) | Doctor |
| POST | /caregiver-links | Invite caregiver by email | Patient |
| GET | /caregiver-links | List own links | Patient, Caregiver |
| PATCH | /caregiver-links/:id/accept | Accept invitation | Caregiver |
| DELETE | /caregiver-links/:id | Remove / decline | Patient, Caregiver |
| POST | /prescriptions | Create prescription + medicines + dose schedule | Doctor |
| GET | /prescriptions | List (patient: own, doctor: issued) | Patient, Doctor |
| GET | /prescriptions/:id | Details with medicines | Patient, Doctor (owner) |
| PATCH | /prescriptions/:id | Update notes, cancel or complete | Doctor (owner) |
| POST | /prescriptions/:id/medications | Add a medicine | Doctor (owner) |
| GET | /medications | List medicines (`status`, `patientId`) | Patient, Doctor, Caregiver |
| GET | /medications/:id | Medicine with stock and days left | Patient, Doctor, Caregiver |
| PATCH | /medications/:id | Pause / resume / stop / complete | Doctor (owner) |
| GET | /doses/today | Today's doses | Patient |
| GET | /doses | Dose history (`from,to,medication,status,patientId`) | Patient, Doctor, Caregiver |
| PATCH | /doses/:id/take | Mark dose as taken | Patient (owner) |
| GET | /adherence/me?days=30 | Own adherence (overall, per medicine, daily) | Patient |
| GET | /adherence/patients | Summary of own patients | Doctor |
| GET | /adherence/patients/:patientId | Detailed adherence | Doctor (prescriber), Caregiver (linked) |
| POST | /refills | Manual refill request | Patient |
| GET | /refills | List refill requests | Patient, Doctor |
| PATCH | /refills/:id/approve | Approve with quantity | Doctor (owner) |
| PATCH | /refills/:id/reject | Reject with note | Doctor (owner) |
| GET | /notifications | Own notifications (paged, `unread=true`) | Logged in |
| PATCH | /notifications/:id/read | Mark one as read | Logged in |
| PATCH | /notifications/read-all | Mark all as read | Logged in |

## Status codes

200/201 success · 400 bad input, invalid ObjectId, dose outside allowed time · 401 missing/expired token, wrong login · 403 wrong role, unverified doctor, deactivated, not owner, link not accepted · 404 not found · 409 duplicate email/link, dose already taken, refill already pending · 429 too many login attempts · 500 server error (details hidden in production).

## Example: create a prescription

```json
POST /api/prescriptions
{
  "patientId": "<patient _id>",
  "diagnosis": "Type 2 diabetes",
  "startDate": "2026-03-01",
  "medications": [
    { "name": "Metformin", "dosage": "500 mg", "unitsPerDose": 1, "frequencyPerDay": 2,
      "timesOfDay": ["08:00", "20:00"], "durationDays": 30, "totalQuantity": 60 }
  ]
}
```
Creates 60 dose records (2 × 30).
