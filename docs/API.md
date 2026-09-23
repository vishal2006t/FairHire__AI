# FairHire REST API reference

Base URL: `/api`. Authentication uses an HTTP-only cookie issued at login/registration.

Every response uses the same envelope.

```jsonc
// success
{ "status": "success", "message": "...", "data": {}, "timestamp": "2026-01-01T00:00:00.000Z" }
// error
{ "status": "error", "message": "...", "error": "ERROR_CODE", "timestamp": "..." }
```

Status codes: `200` ok · `201` created · `400` validation · `401` unauthenticated ·
`403` forbidden · `404` not found · `409` conflict · `429` rate limited · `500` server error.

## Authentication (common login, all roles)
One login surface serves every role. The server resolves the destination from the
authenticated role and returns it as `redirectTo`, so the client never decides access.

| Method | Endpoint | Auth | Body | Description |
| --- | --- | --- | --- | --- |
| POST | `/auth/register` | – | `name, email, password` | **Candidates only.** HR/admin roles are rejected |
| POST | `/auth/login` | – | `email, password` | Sign in for SUPER_ADMIN, HR and CANDIDATE |
| POST | `/auth/logout` | user | – | Clears session cookies |
| GET | `/auth/me` | user | – | Current user |
| GET | `/auth/profile` | user | – | Role-aware profile (candidate or HR record included) |
| POST | `/auth/refresh` | refresh cookie | – | Rotates the access token |
| POST | `/auth/refresh-token` | refresh cookie | – | Alias of `/auth/refresh` |
| POST | `/auth/forgot-password` | – | `email` | Recovery for **every role**; constant response prevents account enumeration |
| POST | `/auth/reset-password` | – | `token, newPassword, confirmPassword` | Consumes a single-use token |
| PATCH | `/auth/change-password` | user | `currentPassword, newPassword, confirmPassword` | Also completes the forced first-login rotation |

`AuthResult` payload returned by login / register / refresh / change-password:

```jsonc
{
  "user": { "id": "...", "name": "...", "email": "...", "role": "HR", "status": "ACTIVE", "mustChangePassword": false },
  "token": "<jwt access token>",
  "expiresIn": 86400,
  "redirectTo": "/hr",
  "mustChangePassword": false
}
```

The browser client authenticates with the HTTP-only cookie set alongside the response;
`token` is provided for non-browser clients and is never persisted in the web app.

**Role routing** — `SUPER_ADMIN → /admin` · `HR → /hr` · `CANDIDATE → /candidate`.
When `mustChangePassword` is true every route redirects to `/change-password` first.

## Super admin (CEO)
Exactly one `SUPER_ADMIN` may exist; the account is bootstrapped from configuration and
protected by a partial unique index in the database.

| Method | Endpoint | Auth | Body | Description |
| --- | --- | --- | --- | --- |
| POST | `/super-admin/login` | – | `email, password` | CEO-only sign-in; any other role receives **403** |
| POST | `/super-admin/logout` | – | – | Clears session cookies |
| GET | `/super-admin/profile` | SUPER_ADMIN | – | Profile with last login and password rotation timestamps |
| PATCH | `/super-admin/change-password` | SUPER_ADMIN | `currentPassword, newPassword, confirmPassword` | Rotates the CEO password |
| POST | `/super-admin/forgot-password` | – | `email` | CEO-scoped variant of `/auth/forgot-password` (ignores non-CEO addresses) |
| POST | `/super-admin/reset-password` | – | `token, newPassword, confirmPassword` | Delegates to `/auth/reset-password` |
| GET | `/super-admin/dashboard` | SUPER_ADMIN | – | CEO metrics (also merged into `/admin/dashboard`) |

CEO dashboard payload: `totals { hr, candidates, jobs, interviews, companies, resumeUploads,
aiResumeAnalyses, applications, aiAgentRuns }`, `hrByStatus`, `hrByDepartment`,
`averageScores`, `monthlyStatistics[]`, `recentActivity[]`, `engineUsage[]`.

## HR account management (CEO only)
Every `/api/admin/*` route is restricted to `SUPER_ADMIN`; HR and candidates receive **403**.

| Method | Endpoint | Body | Description |
| --- | --- | --- | --- |
| POST | `/admin/hr/create` | HR form fields | Creates the account, auto-generates the employee ID and temporary password, emails the invite |
| GET | `/admin/hr` | – | Directory (`search`, `department`, `status`, `page`, `limit`) |
| POST | `/admin/hr` | HR form fields | Alias of `/admin/hr/create` |
| GET | `/admin/hr/:id` | – | Single HR record |
| PUT | `/admin/hr/:id` | partial HR fields | Update employment details and permissions |
| DELETE | `/admin/hr/:id` | – | Delete the account and all owned data |
| PATCH | `/admin/hr/:id/status` | `status: ACTIVE\|SUSPENDED\|INACTIVE` | Suspend / reactivate |
| PATCH | `/admin/hr/:id/reset-password` | – | Issues a new temporary password, forces rotation |
| POST | `/admin/hr/:id/send-invite` | – | Re-issues credentials and re-sends the invitation |

Create body: `fullName, email, phone?, department, designation, branch?, officeLocation?,
joiningDate?, employmentType, reportingManager?, permissions?, status?, profilePhotoUrl?,
companyName?, sendInvite?`. The response returns the HR record, the one-time
`temporaryPassword` and the invitation delivery result.

### HR permission matrix
`permissions` is enforced at the API boundary, not just stored. A recruiter missing a
permission receives **403** with an explanatory message before any business logic runs.

| Permission | Guards |
| --- | --- |
| `manageJobs` | `POST/PUT/DELETE /jobs`, `POST/PUT/DELETE /jobs/:id` |
| `viewCandidates` | `GET /hr/candidates`, `GET /hr/applications` |
| `shortlistCandidates` | `PATCH /hr/applications`, `POST /hr/shortlist`, `POST /hr/reject` |
| `viewAnalytics` | `GET /hr/dashboard` |
| `scheduleInterviews` | reserved for interview scheduling |

`SUPER_ADMIN` bypasses the matrix by design. Dashboard pages also degrade gracefully:
restricted areas render an explanation instead of an error screen.

## Company management (CEO only)
| Method | Endpoint | Body | Description |
| --- | --- | --- | --- |
| GET | `/admin/companies` | – | Tenant directory with live HR and job counts (`search`) |
| POST | `/admin/companies` | `name, website?, industry?, employees?, logoUrl?` | Create a tenant; duplicate names return **409** |
| PUT | `/admin/companies/:id` | partial fields | Update a tenant |
| DELETE | `/admin/companies/:id` | – | Delete; returns **400** while members are still attached |

## Security centre (CEO only)
| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/admin/outbox` | Invitation/reset outbox with status counts and `smtpConfigured` |
| GET | `/admin/audit` | Audit trail joined with the acting user |

## HR self-service
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/hr/profile` | HR | Read-only employment record and granted permissions |

## Users
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/users/profile` | user | User, candidate profile and digital score summary |
| PUT | `/users/profile` | user | Update professional profile (`skills`, `summary`, links, ...) |
| DELETE | `/users/account` | user | Delete the account and all associated data |

## Resumes and analysis
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/resumes` | candidate | All resume versions with their latest analysis |
| POST | `/resumes` | candidate | `multipart/form-data` with `file` (+ optional `jobId`) |
| POST | `/resumes/text` | candidate | `fileName, content, jobId?` — paste flow |
| GET | `/resumes/:id` | owner / reviewer | Owner gets the full document; reviewers get the redacted view (see below) |
| DELETE | `/resumes/:id` | owner, CEO | Delete resume and analyses |
| POST | `/resumes/:id/reanalyze` | owner, CEO | Re-run the multi-agent pipeline |
| POST | `/analysis/resume` | user | `resumeId, jobId?` — analyse against a role |
| GET | `/analysis/:resumeId` | owner/staff | Latest analysis for a resume |

### Blind-recruitment response boundary
A resume document carries the candidate's real identity, and `biasFindings` enumerates
exactly which identity signals were stripped. Both are candidate-facing feedback. Any
requester who is **not the owner** receives a redacted payload:

| Field | Owner | Reviewer (HR / CEO) |
| --- | --- | --- |
| `resume.rawText`, `resume.parsedText` | full text | `""` |
| `resume.fileName` | original | `Candidate resume v{n}` |
| `resume.storageKey` | value | `null` |
| `resume.anonymizedText` | full | full (identity already masked) |
| `analysis.*` scores, skills, explanation | full | full |
| `analysis.biasFindings` | full report | `[]` |

Interview transcripts follow the same rule and are owner-only, because free-text answers
can be self-identifying. Reviewers consume the interview score through the pipeline.

## Jobs and applications
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/jobs` | user | Filters: `status, search, mine, page, limit` |
| POST | `/jobs` | HR/admin | Create a role |
| GET | `/jobs/:id` | user | Job detail |
| PUT | `/jobs/:id` | HR/admin | Update (partial) |
| DELETE | `/jobs/:id` | HR/admin | Delete |
| GET | `/applications` | candidate | Own applications with job context |
| POST | `/applications` | candidate | `jobId, resumeId?` — merit match computed server side |

## Recruiter
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/hr/dashboard` | HR/admin | Recruitment analytics |
| GET | `/hr/candidates` | HR/admin | Ranked candidates (`jobId, search, minScore, limit`) |
| GET | `/hr/applications` | HR/admin | Pipeline board data |
| PATCH | `/hr/applications` | HR/admin | `applicationId, status, notes?` |
| POST | `/hr/shortlist` | HR/admin | Shortlist an application |
| POST | `/hr/reject` | HR/admin | Reject an application |

## AI
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| POST | `/chat/message` | user | `message, chatId?` — returns the full thread |
| GET | `/chat/history` | user | Conversation list |
| GET | `/chat/:id` | owner | Conversation with messages |
| PATCH | `/chat/:id` | owner | Rename conversation |
| DELETE | `/chat/:id` | owner | Delete conversation |
| POST | `/interview/create` | user | `role, jobId?, focusSkills, questionCount` |
| GET | `/interview/create` | user | List own interviews |
| POST | `/interview/:id/answer` | owner | `answers[{questionId, answer}]` — scored feedback |
| GET | `/interview/:id/result` | owner | Interview with evaluation |
| POST | `/career/plan` | user | `targetRole` — roadmap, gaps, projects |

## Digital profile intelligence
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| POST | `/github/analyze` | user | `username` (URL accepted) |
| POST | `/leetcode/analyze` | user | `username` |
| POST | `/portfolio/analyze` | user | `url` |
| POST | `/linkedin/analyze` | user | `publicSummary, profileUrl?` (no scraping) |
| GET | `/profile/digital-score` | user | Composite score + connected profiles |
| DELETE | `/profile/digital-score` | user | `provider` — disconnect and recompute |

## Platform
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/candidate/dashboard` | user | Candidate analytics |
| GET | `/analytics` | user | Role-aware analytics |
| GET | `/admin/dashboard` | SUPER_ADMIN | CEO metrics + platform/AI observability |
| GET | `/admin/users` | SUPER_ADMIN | `role, search, page, limit` |
| PATCH | `/admin/users` | SUPER_ADMIN | `userId, role?, isActive?` |
| GET | `/notifications` | user | Notifications + unread count |
| PATCH | `/notifications` | user | `id` or `markAll` |
| GET | `/health` | – | Liveness + database/AI engine probe |

## Rate limits
`RATE_LIMIT_AUTH_MAX` per window for auth routes, `RATE_LIMIT_AI_MAX` for AI/upload routes and
`RATE_LIMIT_MAX` elsewhere (window: `RATE_LIMIT_WINDOW_MS`). Exceeding a limit returns `429`
with `error: "RATE_LIMITED"`.
