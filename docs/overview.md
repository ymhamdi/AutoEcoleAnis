# Auto École Anis

Management and scheduling web app for a Tunisian driving school. The interface is in French, amounts are in Tunisian dinars (DT), and times use the school's time zone (`Africa/Tunis`).

Training follows the three Tunisian phases, each with its own sessions and its own official exam:

1. **Code**: theory (code de la route)
2. **Parc**: closed-course manoeuvres
3. **Conduite**: on-road driving

## Features

Each role signs in through its own space (`/login/gerant`, `/login/secretariat`, `/login/moniteur`, `/login/etudiant`).

| Role | What they can do |
|---|---|
| **Gérant** (direction) | Overview: active students, lessons this week, money collected and outstanding, instructor workload, upcoming exams, unpaid balances. Everything the secretariat can do. |
| **Secrétariat** | Agenda by day and week, filterable by instructor. Book, edit and cancel appointments. Close finished sessions and record exam results ("À valider"). Students list and dossiers. |
| **Moniteur** (instructor) | Weekly planning. Close their own lessons with feedback for the student, and record results of the exams they attend. Dossiers of their own students (without finances or documents), where they can add Code test scores. |
| **Étudiant** | Dashboard: progress, exam status per phase, next lesson, code test scores, payments. List of their appointments with instructor feedback. |

**Scheduling**

- Session types: code, parc and conduite sessions, plus the code, parc and conduite exams.
- Double-booking of a student, an instructor or a vehicle is rejected, and the message names the session in the way. The check and the write run in one transaction. Several students can share one Code class (same instructor, same start and end). A Code class needs an instructor, so that its hours are paid.
- Practical sessions (parc, conduite) use a vehicle of the student's licence category. "Automatique" books the first free one, preferring vehicles whose documents are valid that day. The adapted vehicle (série 247) serves category "B véhicule adapté".
- If the vehicle's visite technique or assurance will have expired on the day of the session, the app asks for confirmation before saving.
- An exam can't be booked for a phase already passed, or while another exam of that phase is planned.

**Vehicles** (`/vehicules`, gérant and secrétariat)

- Visite technique and assurance of each vehicle, with days remaining and status: *Valide*, *À renouveler* (30 days or less), *Expirée* or *Non renseignée*. A document is still valid on its expiry day.
- The menu badge counts the documents expired or to renew.
- Add, edit and remove vehicles. A vehicle's category is locked once it has sessions, because it sets the instructor's rate.
- Removing a vehicle keeps its sessions and fuel, and takes its insurance out of "Charges". It can be put back.
- Fuel log: each fill-up records the litres, amount and odometer reading. L/100 km = litres / distance since the previous fill-up. The vehicle's kilometres and average come from the log.
- Instructors record fill-ups from `/carburant` and see only their own. The office sees them all and cancels mistakes with a reason.
- A reading below the previous one, a jump of more than 2,000 km or a fill-up already recorded asks for confirmation. No consumption is calculated when no distance was covered.
- The "Charges" figure adds up the annual insurance amounts, plus the instructors' gross pay and the fuel bought since 1 January.

**Payments** (`/paiements`, gérant and secrétariat)

- Record a payment with its method (espèces, chèque, virement, carte). It gets the next receipt number of the year (`2026-0001`) and a printable receipt (A4 or 80 mm roll).
- An amount above what the student owes asks for confirmation; the extra is kept as a credit (*Avoir*).
- A payment recorded by mistake is cancelled with a reason. It stays visible but no longer counts, and its number is never reused.
- Totals: forfaits, payments received, remaining and charges. The same buttons are in each student's dossier.

**Instructor payroll** (`/moniteurs`, gérant and secrétariat; each instructor sees their own in `/ma-paie`)

- Hours per phase (Code, Parc, Conduite) from completed sessions. A group Code class counts once; exams aren't paid.
- Rate per session: 8 DT/h for a category C, CE or D session, 7 DT/h otherwise (Code included).
- Net = gross pay minus advances, never below 0. Advances above the month's pay carry over to the next one.
- *Régler la paie* settles one calendar month, oldest first, and keeps a copy of its sessions, rates, advances and net. A settled month never changes: a session completed or an advance given for it afterwards goes into the next settlement.
- Advances and settlements entered by mistake are cancelled with a reason and stay visible. Only an instructor's latest settlement can be cancelled.

**Staff accounts** (`/moniteurs/equipe`)

- The gérant manages every account, the secrétariat only the instructors'.
- A new account, or a lost password, gets a generated password shown once.
- Removing someone signs them out and keeps their sessions. An instructor's unpaid pay stays in `/moniteurs`. The account can be put back.
- An instructor or vehicle with upcoming sessions can't be removed: the sessions are listed, to reassign or cancel first.
- Staff change their own password in `/mot-de-passe`. Students can't.
- Each instructor has the licence categories they teach, ticked on their account (at least one). The agenda greys out the others, and the server refuses them, for every lesson or exam on a vehicle. Code classes are open to all.
- A category can't be unticked while sessions of that category are planned with the instructor. Instructors who were there before this rule keep every category.

**Exams**

Each phase's status is derived from its exam history: *En attente*, *Programmé*, *Résultat à saisir*, *Réussi*, *Échoué* or *Absent*.

**Student dossier** (`/etudiants/[id]`)

- Identity: category, CIN, phone, registration date.
- Exam status per phase, with a link to book the next exam.
- Sessions filtered by phase, showing the instructor.
- Finances: forfait, paid, remaining, history.
- Code practice tests, typed as correct answers out of 30. Code progress is the average of the last 4, and 100 % once the Code exam is passed. A test entered by mistake is cancelled with a reason, by the office only.
- Practical progress: completed Parc and Conduite hours out of the hours required for the student (20 unless changed).
- Documents received, each with its date: copy of the CIN, identity photos, medical certificate, signed application form. Office only. A count saved before this list existed is kept until the list is filled in.
- Staff can edit the name, phone, CIN, category and required hours.
- **New student** (`/etudiants/nouveau`, gérant and secrétariat): identity, category, registration date and forfait, typed for each student. With an e-mail, the app creates a login and shows its generated password once. Without one, the student has no login.
- **Student access** (`/etudiants/[id]/acces`, gérant and secrétariat): add a login later, or replace a lost password. The old password and open sessions stop working.
- The forfait can be changed with a reason. The old one stays in the history, marked cancelled.

**Licence categories**: B, B véhicule adapté, C (poids lourd), CE (semi-remorque), D (bus).

## Getting started

Requires **Node.js 22.13 or later**, tested with Node 24. The app uses the built-in `node:sqlite` module, so there is no database server to install.

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. On the first request, the app creates the database at `data/anis.db` and fills it with demo data. The demo dates are relative to today, so the agenda always has something to show.

### Demo accounts

All accounts use the password **`demo1234`**.

| Space | Email |
|---|---|
| Gérant | `gerant@anis.local` |
| Secrétariat | `secretariat@anis.local` |
| Moniteur | `jean.perrin@anis.local`, `karim.belhadj@anis.local` |
| Étudiant | `thomas.martin@anis.local` (or any other student in `lib/server/seed.ts`) |

### Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Development server (Turbopack) |
| `npm run build` / `npm start` | Production build and server |
| `npm run typecheck` | TypeScript check |
| `npm test` | Builds the app and checks it in a real browser (Edge on Windows, Chrome elsewhere). Each suite in `tests/` runs on its own temporary demo database. `npm test -- payroll` runs one suite. |
| `npm run db:reset` | Delete the local database. It is recreated with fresh demo data on the next request. Stop the server first. |
| `npm run ecole`, `ecole:compte`, `ecole:restaurer` | The school's own installation: see below. |

## Database

- **SQLite** file at `data/anis.db` (ignored by git). Set `DATABASE_PATH` to use another location.
- The schema lives in `lib/server/db.ts`. The base schema is version 0. Later changes go in the `MIGRATIONS` array, one entry per version, tracked with `PRAGMA user_version`. They run automatically at startup, so existing databases are upgraded in place.
- **The array is append-only:** never edit a migration that has already shipped. Add a new one instead.
- Money is stored in **millimes** (1 DT = 1000) (`*_millimes` columns). In `payments`, negative amounts are charges (the forfait) and positive amounts are payments received.
- Timestamps are stored as UTC ISO strings. Date keys (`YYYY-MM-DD`) and times (`HH:MM`) in the code are school-local. See `lib/dates.ts`.

## Running it for the school

`docs/hebergement.md` is the step-by-step guide, in French. In short:

- `npm run ecole` (`scripts/ecole.mjs`) starts the built app on `127.0.0.1:3080` with its own database, `data/ecole.db`. It sets `DEMO_DATA=off`, so an empty database is never filled with the demo accounts and their known password. Tailscale Funnel gives it an `https://` address.
- `npm run ecole:compte` creates the gérant's account, or gives it a new password. It runs the app's own database and password code (`lib/server/*.ts`) through Node's type stripping.
- `instrumentation.ts` makes a copy of the database at each start, before any upgrade, then one a day, into `BACKUP_DIR` (`data/sauvegardes`). The last 30 are kept. The gérant downloads a fresh copy from `/gerant/sauvegarde`.
- `npm run ecole:restaurer` checks a copy, puts the current database aside and signs everyone out.
- `scripts/ecole-windows.ps1` registers a Windows scheduled task: at startup, and every 5 minutes if the app isn't running.
- Sign-in attempts are counted by the last address in `X-Forwarded-For`, the one the tunnel adds.

## Project structure

```
app/
  login/[[...espace]]/        sign-in, one space per role
  (app)/                      authenticated pages (shared shell)
    gerant/                   gérant overview
    agenda/                   agenda, new appointment, edit appointment
    planning/                 instructor planning
    etudiants/                students list, new student, dossier, dossier edit
    moniteurs/, ma-paie/      instructor payroll, staff accounts, and each instructor's own pay
    mot-de-passe/             staff members change their own password
    paiements/                payments and receipts
    vehicules/                vehicles, visite technique, assurance, fuel log
    carburant/                fill-ups recorded by an instructor
    etudiant/                 student dashboard and appointments
components/
  appointments/               appointment item, booking form, completion form
  students/                   exam phases, dossier form
  dashboard/                  student dashboard cards
  shell/                      header and navigation
  ui/                         buttons, cards, badges, form controls
lib/
  appointments.ts             phases, session kinds, statuses, exam results
  categories.ts               licence categories
  exams.ts                    exam status per phase (pure, shared)
  dates.ts                    time-zone-aware date helpers and formatting
  roles.ts, espaces.ts        roles, landing pages, allowed routes
  server/
    db.ts                     connection, schema, migrations
    seed.ts                   demo data
    session.ts                cookie sessions and role checks
    queries/                  read models (agenda, staff, student, dossier)
    actions/                  server actions (auth, appointments, students)
proxy.ts                      redirects signed-out visitors to the right login page
```

Every page and server action checks the user's role on the server. `proxy.ts` only does an early redirect.

> **Next.js 16:** this project uses Next.js 16, whose APIs and conventions differ from earlier versions. Read the bundled guides in `node_modules/next/dist/docs/` before changing framework-level code (see `AGENTS.md`).

## Roadmap

- **E-learning:** code lessons and a timed multiple-choice mock exam, with score history in the dossier.
- **Reminders:** SMS or WhatsApp before sessions, exams and visite technique expiry.

## License

[MIT](../LICENSE)
