# MediSlot — Database Design (MongoDB + Mongoose)

Seven collections connected with ObjectId references.

```mermaid
erDiagram
  USERS ||--o{ PRESCRIPTIONS : "doctor / patient"
  USERS ||--o{ CAREGIVERLINKS : "patient / caregiver"
  USERS ||--o{ NOTIFICATIONS : receives
  PRESCRIPTIONS ||--|{ MEDICATIONS : contains
  MEDICATIONS ||--o{ DOSELOGS : "one per scheduled dose"
  MEDICATIONS ||--o{ REFILLREQUESTS : has
```

| Collection | Main fields | Indexes |
|---|---|---|
| `users` | name, email (unique), password (bcrypt hash, `select:false`), role, phone, specialization, licenseNumber, isVerified, isActive, timezone | email unique |
| `caregiverlinks` | patient, caregiver, status (pending/accepted/revoked), requestedBy | (patient, caregiver) unique |
| `prescriptions` | patient, doctor, diagnosis, notes, startDate, status | (doctor, createdAt), (patient, status) |
| `medications` | prescription, patient, name, dosage, unitsPerDose, frequencyPerDay, timesOfDay[], durationDays, startDate, endDate, totalQuantity, remainingQuantity, refillThresholdDays, consecutiveMissed, status, instructions | (patient, status), (prescription) |
| `doselogs` | medication, patient, scheduledAt (UTC), status (pending/taken/missed), takenAt | (medication, scheduledAt) unique, (patient, scheduledAt, status) |
| `refillrequests` | medication, patient, doctor, type (auto/manual), quantity, status, doctorNote, resolvedAt | (doctor, status), (medication, status), **unique pending per medication** (partial index) |
| `notifications` | recipient, type, message, patient, medication, isRead | (recipient, isRead, createdAt) |

## Key rules

- Times are stored in **UTC**; the schedule is built in the patient's timezone (Luxon). Default `Asia/Karachi`.
- `doselogs` are created in advance with one `insertMany` (frequency × days).
- `patient` is copied into medications and doselogs so a patient's data is found with one indexed query.
- Stock changes only with atomic updates; the partial unique index guarantees one pending refill per medicine even under concurrent requests.
