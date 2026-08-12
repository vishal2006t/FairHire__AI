# FairHire database architecture

## Engine

The enterprise standard targets **MongoDB Atlas**. This deployment is provisioned with
**PostgreSQL**, so every standard is implemented against the available engine:

| Standard requirement | Implementation here |
| --- | --- |
| MongoDB Atlas + Mongoose | PostgreSQL + Drizzle ORM (`drizzle-orm` ships no MongoDB dialect) |
| Collections | Tables — same repository contract |
| Documents | Rows |
| Connection pooling | `pg.Pool`, single shared instance |
| Transactions | Native SQL transactions (stronger guarantees than Mongo's) |
| Aggregation pipelines | SQL aggregates, window functions, CTEs |

**Portability.** Nothing above the repository layer knows the engine. Services call
repositories; repositories own all query construction. Migrating to Atlas means rewriting
`src/db/repositories/*` and `connection.ts` — no service, route or component changes.

## Connection (`src/db/connection.ts`)

One pool for the whole application, cached on `globalThis` so hot reloads and warm starts
reuse it. No other module may construct a client.

| Setting | Env var | Default | Purpose |
| --- | --- | --- | --- |
| `max` | `DB_POOL_MAX` | 10 | Concurrency ceiling |
| `idleTimeoutMillis` | `DB_POOL_IDLE_TIMEOUT` | 30000 | Release idle sockets |
| `connectionTimeoutMillis` | `DB_CONNECT_TIMEOUT` | 10000 | Fail fast, never hang |

- **Reconnection** — a dropped socket is caught by `pool.on("error")`, discarded, and
  redialled on next checkout. No restart required.
- **`withRetry()`** — exponential backoff for *transient* faults only
  (`ECONNRESET`, `57P01`, `08006`…). Constraint violations surface immediately.
- **`withTransaction()`** — atomic unit of work; any throw rolls back everything.
- **`checkConnection()`** — liveness + pool telemetry, surfaced at `/api/health`.
- **URL** — read from `DATABASE_URL` only. Never hardcoded. TLS auto-enabled when the URL
  carries `sslmode=require`, so dev/test/prod differ by configuration alone.

## Governance columns

Every business table spreads `auditColumns()`:

| Column | Type | Purpose |
| --- | --- | --- |
| `id` | uuid PK | Identity |
| `createdAt` / `updatedAt` | timestamptz | Automatic timestamps |
| `createdBy` / `updatedBy` | uuid | Attribution |
| `isDeleted` / `deletedAt` | boolean / timestamptz | Soft delete |
| `version` | integer | Optimistic concurrency token |

> **Naming note.** `resumes.version` was a *domain* concept ("resume v2"). It is now
> `resumes.revision`, leaving `version` unambiguously the concurrency token everywhere.

## Soft delete

`notDeleted()` / `liveWhere()` in `base.repository.ts` are composed into every read, so
deleted rows are invisible by default. **A soft-deleted user cannot authenticate** —
`findByEmail` excludes them, which is the security-critical property.

- Restore: `POST /api/admin/recycle-bin`
- Permanent erasure: `DELETE /api/admin/recycle-bin` with `confirm: true` (audited)

## Optimistic concurrency

`withVersionBump()` increments `version` on every write. Pass `expectedVersion` and
`assertVersion()` raises **409** if the row changed since you read it — preventing the
lost-update problem where two editors overwrite each other silently.

## Transactions

| Operation | Writes made atomic |
| --- | --- |
| Candidate registration | `users` + `candidate_profiles` + `notifications` |
| HR provisioning | `users` + `hr_profiles` |

A user row without its profile row would authenticate but fail every downstream read, so
these commit together or not at all. **Verified:** a forced mid-transaction failure leaves
zero partial rows.

Audit writes are deliberately *outside* the transaction — the trail must survive a failed
operation, and an audit outage must never block business logic.

## Indexing (73 indexes)

| Access pattern | Index |
| --- | --- |
| Login | `users_email_idx` (unique) |
| Single-CEO invariant | `users_single_super_admin_idx` (partial unique) |
| Role + status filter | `users_role_status_idx` |
| Latest live resume | `resumes_candidate_status_created_idx` |
| Public job board | `jobs_status_company_created_idx` |
| Pipeline ranking | `applications_job_status_score_idx` |
| Duplicate applications | `applications_job_candidate_idx` (unique) |
| Document history | `audit_logs_collection_doc_idx` |
| Soft-delete filters | `*_deleted_idx` on every table |

## Validation

Enforced in two layers — **Zod** at the API boundary (typed messages) and **database
constraints** as the last line of defence: `NOT NULL`, enums, unique and partial-unique
indexes, FK cascades. Neither is trusted alone.

## Audit logging

`audit_logs` records actor, action, `collectionName`, `documentId`, IP, device and a
field-level `changes` diff from `diffRecords()`.

**Secrets never enter the trail.** Fields matching `password`, `token`, `secret`, `apiKey`,
`rawText`, `parsedText` are masked to `[redacted]` — the audit proves *that* a credential
rotated, never its value. `auditRepository.record()` never throws.

## Query optimisation

- `normalizePage()` / `buildPage()` — bounded offset pagination (max 100).
- `cursorPaginate()` — keyset pagination for large datasets. `OFFSET 100000` scans 100k
  rows and shifts under concurrent inserts; keyset seeks straight to the anchor, so page
  10,000 costs the same as page 1.
- **Projection** — `columns` option selects only needed fields.
- Aggregates (`countByRole`, `monthlyStatistics`) run in SQL, never in application memory.

## Security

Never returned by any endpoint: `passwordHash`, `tokenHash`, JWT secrets, AI keys, raw
resume text for non-owners. `toPublicUser()` is the only user serialiser.

**Blind-recruitment boundary** — reviewers receive merit scores and anonymised text only;
`rawText`, the original filename and `biasFindings` are stripped.

## Entity relationships

```
companies ──< users ──< candidate_profiles
                │        └─< resumes ──< resume_analyses
                ├─< hr_profiles
                ├─< applications >── jobs
                ├─< interviews
                ├─< chats ──< chat_messages
                └─< notifications, auth_tokens, audit_logs
```

## Example document (`users`)

```jsonc
{
  "id": "3f7c…", "name": "Jordan Ellis", "email": "hr@fairhire.app",
  "passwordHash": "$2b$12$…",          // never serialised to any client
  "role": "HR", "status": "ACTIVE", "isActive": true,
  "mustChangePassword": false, "companyId": "9a1e…",
  "createdBy": "0d2b…", "updatedBy": "0d2b…",
  "isDeleted": false, "deletedAt": null,
  "version": 3,                          // optimistic concurrency token
  "createdAt": "2026-01-04T09:12:44.120Z", "updatedAt": "2026-02-11T16:02:10.884Z"
}
```

## Not implemented

- **Field-level encryption at rest** — Atlas CSFLE has no Postgres equivalent without
  `pgcrypto` plus a KMS. Transport is TLS; disk encryption is the platform's responsibility.
- **Sharding** — single-node deployment; the tenant key (`companyId`) is already in place.
- **Redis cache** — repositories are the single read path, so a cache decorator can be
  added there without touching services.

---

# MongoDB layer (`src/db/mongo`)

A complete, **integration-tested** Mongoose implementation of every standard in this
document, ready for MongoDB Atlas. Verified against a real `mongod` replica set:
`npm run db:mongo:verify` → **46/46 checks pass**.

## Layout

```
src/db/mongo/
├── connection.ts              singleton pooled connection, retry, transactions
├── plugins/base.plugin.ts     governance columns + soft delete + concurrency
├── models/                    17 collections with validation and indexes
│   ├── user.model.ts          User · CandidateProfile · HrProfile
│   ├── company.model.ts       Company
│   ├── resume.model.ts        Resume · ResumeAnalysis
│   ├── recruitment.model.ts   Job · Application · Interview
│   └── platform.model.ts      Notification · AuditLog · AiAgentLog · AuthToken
│                              EmailOutbox · DigitalProfile · Chat · ChatMessage
├── repositories/              user · candidate · company · resume · analysis
│                              job · application · notification · audit
└── migrations/sync-indexes.ts index migration (creates AND drops to match code)
```

## Enabling it

```bash
# Non-SRV format (recommended for reliability when DNS SRV resolution fails):
MONGODB_URI="mongodb://user:pass@host1:27017,host2:27017,host3:27017/fairhire?replicaSet=cluster0-shard-0&authSource=admin&retryWrites=true&w=majority"
npm run db:mongo:indexes    # build indexes (run on deploy, not per request)
npm run db:mongo:verify     # 46-check integration suite
```

## Verified behaviour

| Standard | Evidence from the suite |
| --- | --- |
| Single pooled connection | Second `connectMongo()` returns the same object |
| Reconnect / graceful failure | Rejected attempts clear the cache so the next call retries |
| Governance columns | Timestamps, `createdBy`/`updatedBy`, `isDeleted`, `version` on create |
| Validation | required · enum · length · regex · numeric bounds · custom cross-field |
| Soft delete | Deleted user invisible to `findByEmail`, counts **and** aggregation |
| Restore | Blocked with 409 if the email was re-registered; succeeds once cleared |
| Optimistic concurrency | Stale second write rejected → lost update prevented |
| Transactions | Forced mid-transaction failure leaves **zero** orphaned documents |
| Audit trail | collection · documentId · field diff; password hash masked |
| Indexing | 77 indexes across 17 collections, incl. partial-unique and TTL |
| Query optimisation | `$lookup` aggregation, projection, `explain()` confirms `IXSCAN` |
| Security | `passwordHash`, `rawText`, `biasFindings` are `select: false` |

## Design notes

- **Partial unique indexes** (`{ isDeleted: false }`) — an address is unique among *live*
  accounts, so a soft-deleted row keeps its email for the audit trail without permanently
  blocking re-registration. This is why `restore()` must pre-flight the conflict.
- **`versionKey: "version"` + `optimisticConcurrency`** — Mongoose includes the current
  version in the update filter, so a concurrent write fails instead of clobbering.
  Note: Mongoose's counter is **0-based**; the Postgres layer starts at 1.
- **TTL index on `authTokens.expiresAt`** — MongoDB expires stale reset tokens itself; no
  cleanup job required.
- **Append-only collections** — `AuditLog` and `AiAgentLog` disable the soft-delete plugin,
  because an audit record must never be hideable.
- **Transactions need a replica set.** Atlas provides one; a standalone `mongod` does not.

## Engine parity

| Concern | Postgres (`src/db`) | MongoDB (`src/db/mongo`) |
| --- | --- | --- |
| Connection | `pg.Pool` | Mongoose singleton |
| Soft delete | `liveWhere()` composed into reads | Plugin middleware on all reads |
| Concurrency | `version` + `assertVersion` | `versionKey` + `optimisticConcurrency` |
| Transactions | `withTransaction()` | `withMongoTransaction()` |
| Aggregation | SQL / CTEs | Aggregation pipelines |

The running application uses PostgreSQL (the provisioned engine). The Mongo layer is
standalone — **nothing in `src/app`, `src/services` or `src/features` imports it** — so it
adds zero runtime risk while remaining fully exercised by its own suite.
