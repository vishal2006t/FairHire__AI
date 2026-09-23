# FairHire · AI powered fair recruitment platform

FairHire evaluates candidates on **skills, projects, experience and proof of work** — never on
identity. Every resume passes through a bias shield that removes name, gender, age, address,
nationality, religion, marital status and institution-prestige signals **before** any evaluation
engine (local or remote) sees the document. Every score ships with the evidence behind it.

---

## 1. Feature overview

### Candidate workspace
- Resume ingestion for **PDF, DOCX, TXT and images** with automatic OCR fallback for scanned files.
- **FairHire score** (weighted merit), **ATS score**, per-signal breakdown and a bias-shield report.
- Digital profile intelligence: **GitHub**, **LeetCode**, **portfolio** and candidate-supplied **LinkedIn** summary.
- Composite **digital score** blending resume merit with verified proof of work.
- AI interview studio: generated questions plus scored, structured feedback.
- Career roadmap agent (readiness %, skill gaps, phased plan, project ideas).
- AI assistant with persistent conversations, markdown and code rendering.
- Job board with merit-based match percentages and full application tracking.

### Recruiter workspace
- Job creation and lifecycle management with live application counts.
- **Anonymous candidate ranking** — identity is revealed only after shortlisting.
- Explainable ranking ("why ranked") with matched and missing skills.
- Drag-and-drop hiring pipeline across seven stages.
- Recruitment analytics: application flow, pipeline mix, skill demand.

### CEO (SUPER_ADMIN) command centre
- **Exactly one** super admin account, bootstrapped from configuration and enforced by a
  partial unique index in the database.
- Dedicated CEO auth surface: login, profile, change password, forgot/reset password.
- CEO dashboard: total HR, candidates, jobs, interviews, companies, resume uploads,
  AI analyses, plus six-month monthly statistics and the security audit trail.
- **HR management**: create, view, edit, suspend, delete, reset password and re-send
  invitations. Employee IDs are generated automatically (`HR-0001`).
- **Granular HR permissions** (`manageJobs`, `viewCandidates`, `shortlistCandidates`,
  `viewAnalytics`, `scheduleInterviews`) enforced at the API boundary — not merely stored.
- **Company management**: multi-tenant directory with live HR/job counts; tenants holding
  members cannot be deleted.
- **Security centre**: the invitation/reset outbox (so nothing is lost when SMTP is offline)
  and the full audit trail with the acting user resolved.
- AI observability: per-agent utilisation, engine mix, recent runs with latency.

### Recruiter workspace additions
- Read-only employment profile showing employment terms and granted permissions.
- Restricted areas degrade to an explanation instead of an error page.

### Access model
| Role | Created by | Landing route | May reach |
| --- | --- | --- | --- |
| `SUPER_ADMIN` | configuration bootstrap (one only) | `/admin` | `/admin/*`, `/api/admin/*`, `/api/super-admin/*` |
| `HR` | CEO, via HR Management | `/hr` | `/hr/*` |
| `CANDIDATE` | public self-registration | `/candidate` | `/candidate/*` |

One login page serves all roles. HR users can never self-register; candidate registration
stays public. Provisioned accounts must rotate their temporary password at first sign-in.

---

## 2. Architecture

```
UI (App Router, server components)
        ↓
API route handlers  (validation, auth, rate limiting only)
        ↓
Services            (business logic)
        ↓
AI agents / workflows  ──  OpenRouter  |  deterministic engine
        ↓
Repositories        (the only layer that touches the database)
        ↓
PostgreSQL (Drizzle ORM)
```

```
src/
├── ai/                 agents · prompts · workflows · output schemas
├── app/
│   ├── (auth)/         login, register
│   ├── (dashboard)/    candidate, hr, admin workspaces
│   └── api/            REST route handlers
├── components/         ui · layout · dashboard · charts
├── config/             app, ai, auth, upload, scoring, env (zod validated)
├── constants/          roles, statuses, skill taxonomy
├── db/                 schema + repositories
├── features/           feature modules (components · validation)
├── lib/                api envelope, errors, logger, rate limit, utils
├── middleware/         auth + RBAC guards
├── providers/          theme, query, toasts
├── services/           auth · resume · ai · chat · interview · job · analytics · external-api
└── types/              shared API contracts
```

### Dual evaluation engines
| Engine | When it runs | What it does |
| --- | --- | --- |
| `openrouter` | `OPENROUTER_API_KEY` present | LLM agents with strict zod-validated JSON contracts, retries and timeouts |
| `deterministic` | no key, or the provider fails | Real rule-based engine: 200+ skill taxonomy matching, experience extraction, structure/ATS analysis, impact detection, interview bank, offline knowledge base |

The system therefore **never breaks and never fabricates** — the engine used is stored on every
analysis row and surfaced in the admin dashboard.

---

## 3. Getting started

```bash
cp .env.example .env      # fill in DATABASE_URL and JWT_SECRET
npm install
npx drizzle-kit push      # create the schema
npm run dev               # http://localhost:3000

# optional: populate demo data + run an end-to-end smoke test
BASE_URL=http://127.0.0.1:3000 node scripts/seed.mjs
```

Demo accounts created by the seed:

| Email | Password | Role |
| --- | --- | --- |
| `ceo@fairhire.app` | `CeoFairHire#2026` | CEO (SUPER_ADMIN) |
| `hr@fairhire.app` | `HrFairHire#2026` | HR — provisioned by the CEO |
| `candidate@fairhire.app` | `Password123` | Candidate |

The CEO credentials come from `SUPER_ADMIN_EMAIL` / `SUPER_ADMIN_PASSWORD`. If the password
is not configured, a strong one is generated, written to the email outbox and must be
rotated at first sign-in.

### Environment variables
Every variable is documented in [`.env.example`](./.env.example) and validated at runtime by
`src/config/env.ts`. Nothing else in the codebase reads `process.env` directly.

---

## 4. Scoring model

| Signal | Weight | Source |
| --- | --- | --- |
| Skills | 40% | taxonomy matching + role requirements |
| Experience | 25% | explicit years + date-range inference |
| Projects | 20% | project density, repository links, detail depth |
| Education relevance | 10% | degree level and field (never institution prestige) |
| Certifications | 5% | verifiable credentials |

Composite digital score: resume 40% · GitHub 25% · LeetCode 15% · LinkedIn 10% · portfolio 10%.
All weights live in `src/config/scoring.config.ts`.

---

## 5. Security

- **Edge authorisation gate** (`src/middleware.ts`) enforces the role matrix before any
  handler or page runs; handlers re-check with `requireRole` / `requireSuperAdmin`.
- **Permission-level authorisation** (`src/middleware/permissions.ts`) checks the CEO-assigned
  HR matrix on every recruiter write and read path.
- Rate limiting is enforced on auth and AI endpoints; the seed script honours `429` with
  backoff rather than bypassing it.
- JWT access + refresh tokens in **HTTP-only, SameSite cookies** (never localStorage).
- Forced password rotation for provisioned accounts, enforced at the edge.
- Single-use, SHA-256 hashed reset/invite tokens with configurable expiry.
- Account enumeration protection on the forgot-password endpoint.
- bcrypt password hashing (12 rounds) with strength validation.
- Role based access control on every protected route and service call.
- Per-scope rate limiting (auth / AI / default) sourced from the environment.
- Zod validation on every request body, query parameter and AI response.
- Upload guards: extension, MIME type, size, empty-file and path-traversal checks.
- Structured logging with automatic redaction of passwords, tokens and API keys.
- Security headers (`X-Frame-Options`, `nosniff`, referrer policy, permissions policy).
- Candidate self-service deletion of the account, resumes and connected profiles.
- **Blind-recruitment response boundary**: reviewers receive merit scores and anonymised
  text only — never the raw document, the original file name or the bias report.
- Password recovery for **every role** with single-use, hashed, expiring tokens.

---

## 6. Documentation

- [`docs/API.md`](./docs/API.md) — complete REST reference.
- [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) — layers, agents, extension points.
- [`docs/TESTING.md`](./docs/TESTING.md) — validation and smoke-test procedure.
- [`docs/DATABASE.md`](./docs/DATABASE.md) — connection, governance columns, soft delete,
  transactions, indexing, audit trail and query optimisation.

## Data layer (enterprise standards)

| Standard | Status |
| --- | --- |
| Centralised pooled connection, auto-reconnect | `src/db/connection.ts` — one pool, `globalThis`-cached |
| Governance columns on every table | `createdBy`, `updatedBy`, `isDeleted`, `deletedAt`, `version`, timestamps |
| Soft delete + restore | Deleted users cannot authenticate; recycle bin restores them |
| Optimistic concurrency | `version` token; stale writes rejected with 409 |
| Transactions with rollback | Registration and HR provisioning are atomic |
| Audit logging | Actor, collection, documentId, field diff, IP, device — secrets masked |
| Indexing | 73 indexes incl. compound + partial-unique |
| Query optimisation | Offset **and** keyset (cursor) pagination, projection, SQL aggregates |

### MongoDB / Atlas layer

A complete Mongoose implementation lives in **`src/db/mongo`** — connection, 17 collection
models, 9 repositories and an index migration — and is **integration-tested against a real
`mongod` replica set**:

```bash
npm run db:mongo:verify     # 46/46 checks: validation, soft delete, concurrency,
                            # transactions with rollback, audit masking, index usage
npm run db:mongo:indexes    # index migration (run on deploy)
```

Set `MONGODB_URI` to an Atlas cluster to use it. The running app is on PostgreSQL (the
provisioned engine); the Mongo layer is standalone and imported by nothing in
`src/app`, so it carries zero runtime risk.

See [`docs/DATABASE.md`](./docs/DATABASE.md) for the full parity matrix.

---

## 7. Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | development server |
| `npm run build` | production build |
| `npm run start` | production server |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, no emit |
| `npx drizzle-kit push` | apply schema changes |
| `node scripts/seed.mjs` | seed demo data + end-to-end smoke test |
