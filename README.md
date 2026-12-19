# Clinic Appointment Booking API

A backend for a small clinic. Patients find doctors and book appointments, doctors manage their working hours and write medical notes, and administrators oversee the whole system.

Built with **NestJS 11** and **TypeScript**. Data is kept **in memory** (no database), so everything is cleared when the server stops.

> Brief by Befkadu Teshome

---

## Features

- **Authentication**: register, login, rotating refresh tokens, logout, forgot and reset password, change password
- **Roles**: `PATIENT`, `DOCTOR`, `ADMIN`, enforced on every route
- **Doctors**: search by specialty and name, public profiles, upcoming free times
- **Availability**: doctors set weekly working hours; overlapping or invalid hours are rejected
- **Appointments**: 30-minute bookings with no double booking, plus a clear status flow (pending, confirmed, completed, cancelled)
- **Medical notes**: written by doctors on completed appointments, with one PDF or image attachment each
- **Patient documents**: patients share up to 3 files per appointment with their doctor before a visit
- **Profile photos**: PNG or JPEG, up to 2 MB
- **Notifications**: saved in the app, pushed live over WebSockets, and sent by email
- **Reminders**: both sides are reminded within 24 hours of a confirmed appointment
- **Admin tools**: manage users, create doctor accounts, view all appointments and system statistics
- **API security**: rate limiting, account lockout, security headers, strict CORS, input validation

## Tech stack

| Layer               | Choice                                                                                |
| ------------------- | ------------------------------------------------------------------------------------- |
| Framework           | NestJS 11, TypeScript                                                                 |
| Data storage        | Plain arrays in memory (`DataStore`)                                                  |
| Real time           | WebSockets with Socket.IO                                                             |
| Email               | Nodemailer (SMTP, or printed in the terminal during development)                      |
| Authentication      | JWT access token (15 min) and rotating refresh token (7 days), bcrypt password hashes |
| Validation and docs | class-validator, Swagger UI at `/docs`                                                |
| Tests               | Jest and Supertest                                                                    |

## Getting started

**Requirements:** Node.js 20 or newer. There is no database to install.

```bash
npm install
cp .env.example .env
# edit .env: set JWT_ACCESS_SECRET, JWT_REFRESH_SECRET and ADMIN_PASSWORD (12+ characters)
npm run start:dev
```

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Use two different secrets, each at least 32 characters.

Once running:

| What       | URL                          |
| ---------- | ---------------------------- |
| API base   | `http://localhost:3000/api`  |
| Swagger UI | `http://localhost:3000/docs` |

The first administrator is created at startup from `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Without `SMTP_HOST`, emails (including password reset codes) are printed in the server terminal.

> On Windows, use `copy` instead of `cp` and run the demo script in Git Bash. If startup fails with `EADDRINUSE`, another program is using port 3000: stop it or set `PORT`.

## Scripts

| Command                                                | What it does                                         |
| ------------------------------------------------------ | ---------------------------------------------------- |
| `npm run start:dev`                                    | Start the server in development                      |
| `npm run build`                                        | Compile to `dist/`                                   |
| `npm start`                                            | Run the production build                             |
| `npm test`                                             | Run unit and end-to-end tests                        |
| `ADMIN_PASSWORD='...' bash scripts/demo.sh`            | Walk through a full booking against a running server |
| `node scripts/listen.js <email> <password> [doctorId]` | Watch real-time events in a terminal                 |

## Configuration

All settings live in `.env` (see `.env.example`).

| Variable                                                          | Purpose                                                                      | Default                         |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------- |
| `PORT`                                                            | Server port                                                                  | `3000`                          |
| `JWT_ACCESS_SECRET`                                               | Signs access tokens (required, 32+ chars)                                    |                                 |
| `JWT_REFRESH_SECRET`                                              | Signs refresh tokens (required, 32+ chars, must differ)                      |                                 |
| `JWT_ACCESS_TTL` / `JWT_REFRESH_TTL`                              | Token lifetimes                                                              | `15m` / `7d`                    |
| `CLINIC_UTC_OFFSET`                                               | Clinic time zone as a fixed offset                                           | `+03:00`                        |
| `ADMIN_EMAIL`                                                     | First administrator's email                                                  | `admin@clinic.test`             |
| `ADMIN_PASSWORD`                                                  | First administrator's password (12+ chars)                                   |                                 |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` | Real email delivery. Leave `SMTP_HOST` empty to print emails in the terminal |                                 |
| `MAIL_FROM`                                                       | Sender address                                                               | `Clinic <no-reply@clinic.test>` |
| `CORS_ORIGINS`                                                    | Comma-separated browser origins allowed to call the API                      | none                            |
| `RATE_LIMIT` / `AUTH_RATE_LIMIT`                                  | Requests per minute per IP (general / password routes)                       | `100` / `20`                    |

Setting `NODE_ENV=production` turns Swagger off and requires `SMTP_HOST`.

## How it works

### Roles

| Role    | Can do                                                                                                                                |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Patient | Browse doctors, book and cancel own appointments, read own notes, share documents, manage own profile                                 |
| Doctor  | Manage working hours and own profile, confirm, complete and cancel appointments, write notes                                          |
| Admin   | Manage users, create doctors, edit doctor profiles, see all appointments and statistics. **Cannot** read medical notes or attachments |

### Booking rules

- Appointments last 30 minutes and start on the hour or half hour.
- Availability repeats weekly and is read in clinic local time. Times are stored in UTC.
- `startsAt` must include a time zone, be in the future, and fit inside one availability slot.
- A doctor or a patient cannot have two active appointments at the same time.
- A slot cannot be changed or deleted if that would leave an upcoming appointment outside working hours.

### Appointment status

```
PENDING ──► CONFIRMED ──► COMPLETED
   └──────────┴──► CANCELLED
```

| Action   | Who     | Condition                               |
| -------- | ------- | --------------------------------------- |
| confirm  | Doctor  | Pending and not yet started             |
| complete | Doctor  | Confirmed and the start time has passed |
| cancel   | Patient | Pending or confirmed, upcoming only     |
| cancel   | Doctor  | Pending or confirmed                    |

### Design decisions

- Deleting a user is a **soft delete**: login ends and the email is freed, but appointment and medical history is kept.
- Deactivating or deleting a user cancels their future appointments.
- Asking for someone else's record returns **404**, so ids cannot be probed.
- Public registration always creates a patient.
- Emails never contain medical details.

## API overview

All routes except `/api/auth/*` need the header `Authorization: Bearer <accessToken>`. Open Swagger at `/docs` for every route and its input.

| Area          | Endpoints                                                                                                                                                                                                                            |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Auth          | `POST /auth/register`, `login`, `refresh`, `logout`, `forgot-password`, `reset-password`                                                                                                                                             |
| Users         | `GET/PATCH /users/me`, `POST /users/me/password`, `POST/DELETE /users/me/photo`, `GET /users/:id/photo`; admin: `GET /users`, `POST /users/doctors`, `PATCH /users/:id/deactivate`, `PATCH /users/:id/activate`, `DELETE /users/:id` |
| Doctors       | `GET /doctors`, `GET /doctors/:id`, `GET/PATCH /doctors/me/profile`, admin `PATCH /doctors/:id`                                                                                                                                      |
| Availability  | `GET/POST /availability`, `PUT/DELETE /availability/:id`                                                                                                                                                                             |
| Appointments  | `POST /appointments`, `GET /appointments`, `GET /appointments/:id`, `PATCH /appointments/:id/confirm`, `complete`, `cancel`                                                                                                          |
| Medical notes | `POST/GET /appointments/:id/notes`, `POST/GET /notes/:id/attachment`                                                                                                                                                                 |
| Documents     | `POST/GET /appointments/:id/documents`, `GET/DELETE /documents/:id`                                                                                                                                                                  |
| Notifications | `GET /notifications`, `GET /notifications/unread-count`, `PATCH /notifications/read-all`, `PATCH /notifications/:id/read`                                                                                                            |
| Admin         | `GET /admin/stats`                                                                                                                                                                                                                   |

### Example: book an appointment

```http
POST /api/appointments
Authorization: Bearer <patient access token>
Content-Type: application/json

{ "doctorId": "<id from GET /api/doctors>",
  "startsAt": "2027-01-04T09:00:00+03:00",
  "reason": "Check-up" }
```

### Response format

```json
{
  "success": true,
  "data": {},
  "meta": { "page": 1, "limit": 10, "total": 42, "totalPages": 5 }
}
```

```json
{
  "success": false,
  "error": { "statusCode": 409, "message": "..." },
  "path": "/api/appointments",
  "timestamp": "2026-12-10T11:56:47.252Z"
}
```

`meta` appears on paginated lists only. File downloads return the raw file.

### Status codes

| Code      | Meaning                                                                         |
| --------- | ------------------------------------------------------------------------------- |
| 200 / 201 | Success                                                                         |
| 400       | Invalid input, past time, off-grid time or outside working hours                |
| 401       | Missing, invalid or expired token; inactive account                             |
| 403       | Your role may not do this                                                       |
| 404       | Not found, or not yours                                                         |
| 409       | Duplicate email, time already booked, overlapping slot or invalid status change |
| 413       | Upload larger than its limit                                                    |
| 429       | Too many requests from one IP address                                           |

## Real-time updates (WebSockets)

Socket.IO runs on the same port as the API. Connect with your access token and you are placed in a private room, so you only receive your own events.

| Direction        | Event           | Data                                            |
| ---------------- | --------------- | ----------------------------------------------- |
| Server to client | `notification`  | The saved notification                          |
| Server to client | `slotsChanged`  | `{ doctorId }`: reload that doctor's free times |
| Client to server | `watchDoctor`   | `{ doctorId }`, replies `{ ok: true }`          |
| Client to server | `unwatchDoctor` | `{ doctorId }`                                  |

```js
import { io } from 'socket.io-client';

const socket = io('http://localhost:3000', { auth: { token: accessToken } });
socket.on('notification', (n) => console.log(n.title, n.message));
socket.emit('watchDoctor', { doctorId });
socket.on('slotsChanged', () => reloadFreeTimes());
```

The token can also be sent as an `Authorization: Bearer` header. A connection closes when its token expires or the user is deactivated or changes password; refresh the token and reconnect.

## File uploads

Send one file in a `multipart/form-data` field named `file`. The type is checked from the file's content, not its name.

| Upload                  | Who                           | Types          | Limit                   |
| ----------------------- | ----------------------------- | -------------- | ----------------------- |
| Profile photo           | Any user, own account         | PNG, JPEG      | 2 MB                    |
| Patient document        | Patient, upcoming appointment | PDF, PNG, JPEG | 5 MB, 3 per appointment |
| Medical note attachment | Doctor, own note              | PDF, PNG, JPEG | 5 MB, 1 per note        |

```bash
curl -X POST http://localhost:3000/api/appointments/APPOINTMENT_ID/documents \
  -H "Authorization: Bearer PATIENT_TOKEN" \
  -F "file=@referral.pdf"
```

## Security

- bcrypt password hashing (cost 12); hashes are never returned
- Separate secrets for access and refresh tokens; refresh tokens work once, and reuse revokes the session set
- Password change, reset, deactivation and deletion end all sessions and sockets at once
- Rate limit of 100 requests per minute per IP (20 for password routes)
- Five wrong passwords lock an account for 15 minutes
- Password reset codes are random, stored hashed, valid 30 minutes and single use
- Helmet security headers and `Cache-Control: no-store` on API responses
- CORS and WebSocket origins limited to `CORS_ORIGINS`
- Unknown request fields are rejected, which blocks role escalation
- Uploads are checked by content, size and count

HTTPS is not handled by this app. In real use, put it behind a host or proxy that provides it.

## Project structure

```
src/
  main.ts, setup.ts, app.module.ts
  config/          Environment validation
  common/          DataStore, guards, response envelope, exception filter, logging, clock, time, files
  auth/            Register, login, refresh, logout, password reset, JWT strategy
  users/           Profiles, photos, admin user management
  doctors/         Doctor search, profiles, upcoming free times
  availability/    Weekly working hours and slot rules
  appointments/    Booking, ownership, status state machine
  notes/           Medical notes and attachments
  documents/       Patient documents
  notifications/   In-app notifications, WebSocket gateway, reminders
  mail/            Email sending
  stats/           Admin statistics
test/              End-to-end tests
scripts/           demo.sh, listen.js
```

## Testing

```bash
npm test
```

55 tests across 6 suites cover slot rules, the status state machine, file validation, mail failures, and the full API through HTTP and real Socket.IO connections (authentication, roles, simultaneous booking, ownership, notes, uploads, notifications, reminders, lockout and password reset).

For hands-on checks with Postman, see the **Manual Testing Guide**, which lists every endpoint with what to send and what to expect.

## Limitations

- **Data is not saved.** Restarting the server clears everything. To persist data, replace `DataStore` with a database; the endpoints and rules can stay the same.
- Run only one copy of the server, because each copy would have its own data.
- Memory grows with every record and upload, so this is for learning and demonstration, not real patient data.
- The clinic time zone is a fixed offset, so daylight saving is not handled.
- Uploaded files are not virus scanned.
- Email addresses are not verified at registration, and a duplicate registration reveals that an account exists.
- Someone who knows an email address can trigger the 15-minute lockout; a password reset lifts it.
- Emails are not retried if sending fails. SMS is not included.
