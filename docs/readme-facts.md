# README facts

Every number or claim in the README comes from this table. Checked on 17 December 2026 at commit `230a539`, in a fresh clone on Windows 11 with Node 24.22.1. The counts of pages, actions, tables, upgrades and tests were taken again the same day, after student progress was added.

"Demo database" means the one the app creates on first start, from `lib/server/seed.ts`.

## What the app is

| Fact | Value | Source |
|---|---|---|
| Spaces, one per role | 4: gérant, secrétariat, moniteur, étudiant | `lib/roles.ts`, `ROLES` |
| Training phases | 3: Code, Parc, Conduite | `lib/appointments.ts`, `PHASES` |
| Official exams | 3, one per phase | `lib/appointments.ts`, `EXAM_KIND_BY_PHASE` |
| Session types | 6: 3 sessions and 3 exams | `lib/appointments.ts`, `APPOINTMENT_KINDS` |
| Licence categories | 5: B, B véhicule adapté, C, CE, D | `lib/categories.ts` |
| Pages | 25, of which 23 need a signed-in user | `git ls-files \| grep page.tsx` |
| Role check on the server | all 23 signed-in pages | `requireRole` in each `app/(app)/**/page.tsx` |
| Server actions | 31. All check the role, except sign-in and sign-out | `lib/server/actions/*.ts` |
| Tables | 12 | demo database, `sqlite_master` |
| Schema upgrades | 6, applied at startup | `lib/server/db.ts`, `MIGRATIONS` |
| Online setup | the school's own computer, empty database, reached through Tailscale Funnel; the app listens on 127.0.0.1:3080 only | `scripts/ecole.mjs`, `docs/hebergement.md` |
| Daily copies | one a day and one at each start; the last 30 are kept | `lib/server/backup.ts`, `DAYS_KEPT` |
| Interface language, currency, time zone | French, DT, `Africa/Tunis` | `lib/dates.ts`, `lib/utils.ts` |

## Rules

| Fact | Value | Source |
|---|---|---|
| Checked before a session is saved | student, instructor and vehicle, in the same transaction as the write | `lib/server/actions/appointments.ts`, `saveAppointment` |
| Shared Code class | same instructor, same start and end | `lib/server/queries/appointments.ts`, `findConflicts` |
| Instructor categories | a lesson or exam on a vehicle needs an instructor who teaches the student's category; Code classes are open to all | `saveAppointment`, `teachesCategory`; `components/team/StaffForm.tsx` |
| Session length | 30 min to 3 h, starting between 06:00 and 21:00 | `DURATION_OPTIONS`; `saveAppointment` |
| Document "à renouveler" | 30 days or less before expiry; still valid on the day itself | `lib/compliance.ts`, `RENEWAL_WINDOW_DAYS` |
| Instructor rate | 8 DT/h for C, CE and D sessions, 7 DT/h otherwise, Code included | `lib/payroll.ts`, `TAUX_HORAIRE` |
| Exams | not paid | `lib/payroll.ts` |
| Net pay | never below 0, the rest of the advances carries over | `lib/payroll.ts`, `netAfterDeductions` |
| Receipt numbers | one series per year (`2026-0001`), never reused | `lib/server/actions/payments.ts`; unique index in `db.ts` |
| Code practice tests | correct answers out of 30, typed by the office or by the student's instructor | `lib/progress.ts`, `CODE_TEST_QUESTIONS`; `saveCodeTest` |
| Code progress | average of the last 4 tests, 100 % once the Code exam is passed | `lib/progress.ts`, `codeProgress` |
| Documents in a student's file | 4, ticked by the office with the date received | `lib/progress.ts`, `STUDENT_DOCUMENTS` |
| Odometer warning | lower than the last reading, or more than 2,000 km above it | `lib/fuel.ts`, `MAX_USUAL_DISTANCE_KM` |
| Sign-in attempts | 5 failures, then blocked for up to 15 minutes | `lib/server/rate-limit.ts` |
| Open session | 7 days | `lib/auth-constants.ts`, `SESSION_TTL_MS` |
| Passwords | stored as scrypt hashes | `lib/server/password.ts` |

## Demo database

| Fact | Value | Source |
|---|---|---|
| Accounts | 12: 1 gérant, 1 secrétariat, 2 moniteurs, 8 étudiants | `users` |
| Vehicles | 7 | `vehicles` |
| Appointments | 54 | `appointments` |
| Payments received | 10, for 9,370 DT | `payments`, positive amounts |
| Vehicle documents, fill-ups, settled months | 0: entered by hand for the screenshots | `vehicles`, `fuel_logs`, `payroll_settlements` |
| Dashboard before and after one 300 DT payment for Mehdi Gharbi | collected this month 1,200 → 1,500 DT; left to collect 3,730 → 3,430 DT. No other figure card changes | captured in the browser on the demo database, 17 December 2026 |
| The same lesson at 12:00 | accepted: Karim Belhadj and the Peugeot 208 are free again | booked in the browser on the demo database |
| The booking conflict in the story | Thomas Martin with Karim Belhadj and the Peugeot 208, the day after the database is created, 10:00. Refused: both are with Léa Bernard from 10:00 to 12:00 | seen in the browser on the demo database |

## Running it

| Fact | Value | Source |
|---|---|---|
| `npm install` | 49 packages, 0 known vulnerabilities | run in the clone |
| `npm run typecheck` | no errors | run in the clone |
| `npm run build`, then `npm start` | works | run in the clone (`next start -p 3100`) |
| `npm run dev` | works, creates `data/anis.db` on the first request | run in the clone |
| `npm run db:reset` | works once the server is stopped. Otherwise it changes nothing and says so | run in the clone, both cases |
| Addresses the browser contacts | `localhost` only | requests recorded on 12 pages, 4 roles |
| Internet needed | for `npm install`, and for the font that Next.js downloads when it builds | `app/layout.tsx`, `next/font/google` |
| Automated checks | 504 in 11 suites, all passing, on Windows 11 with Edge | `npm test`, run on 24 December 2026 |
| Direct dependencies | 5, plus 8 for development | `package.json` |
| Node.js | 22.13 or later according to the old README. Only Node 24 was tested | `node -v` |

## Labels and limits

| Fact | Source |
|---|---|
| People, vehicles, payments, scores, hours and documents are invented demo data | `lib/server/seed.ts` |
| The order of the phases isn't enforced: a driving lesson can be booked before the Code exam is passed | `saveAppointment` has no such check; Thomas Martin in the demo data |
| Sign-in works on `localhost` only, unless the app is served over HTTPS | tested on 16 December; `lib/server/session.ts`, `secure` cookie. Over HTTPS through a stand-in for the tunnel: tested on 17 December, phone-sized Edge |
| The sign-in limit is kept in memory: it resets when the server restarts | `lib/server/rate-limit.ts` |
| Messagerie, Paramètres and Bibliothèque are marked "Bientôt" | `lib/navigation.ts`, `soon` |
| The "Pratiquer" button on the student dashboard does nothing yet | `app/(app)/etudiant/page.tsx` passes no link to `CodeTrainingCard` |
| Demo dates are relative to the day the database was created, so they age | `lib/server/seed.ts` |
