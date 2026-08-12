# FairHire architecture

## Authorisation layers
1. **Edge** (`src/middleware.ts`) — role matrix by path prefix, forced password rotation.
2. **Route guard** (`src/middleware/auth.ts`) — `requireSession`, `requireRole`, `requireSuperAdmin`.
3. **Permission guard** (`src/middleware/permissions.ts`) — CEO-assigned HR permission matrix.
4. **Service ownership checks** — record-level ownership inside each service.

Each layer is independent, so removing one never silently opens a hole in another.

## Layering rules
1. **Route handlers** validate input (zod), authenticate/authorise, apply rate limits and call a service. No business logic.
2. **Services** own business logic and orchestration. They never build SQL.
3. **Repositories** are the only place that touch Drizzle/PostgreSQL.
4. **Agents/workflows** wrap AI behaviour; each agent is independent and individually logged.
5. **Config** centralises every tunable value; `src/config/env.ts` is the single `process.env` reader.

## Resume pipeline
```
upload/paste
  → validation (extension, MIME, size, filename safety)
  → text extraction (unpdf → OCR fallback via multimodal model → DOCX/TXT parsers)
  → cleaning + normalisation
  → BiasAgent: identity masking + bias report      [deterministic by design]
  → ResumeAgent: merit scoring                     [LLM or deterministic]
  → SkillAgent: role requirement matching
  → RecommendationAgent: explainable verdict
  → persistence (resume, analysis, profile sync, notification)
```
Fairness is deterministic on purpose: masking must never depend on a probabilistic model.

## Agents
| Agent | Responsibility | Fallback |
| --- | --- | --- |
| `BiasAgent` | Mask identity signals, produce the bias report | Always deterministic |
| `ResumeAgent` | Merit evaluation of anonymised text | Rule-based merit engine |
| `SkillAgent` | Taxonomy matching against role requirements | Deterministic |
| `RecommendationAgent` | Weighted hire decision + rationale | Deterministic |
| `InterviewAgent` | Question generation and answer scoring | Structured question bank + rubric scorer |
| `CareerAgent` | Roadmap, gaps, project ideas | Track-based planner |
| `ChatAgent` | Conversational assistant with memory | Curated offline knowledge base |
| `DigitalProfileAgent` | Scores GitHub/LeetCode/portfolio/LinkedIn data | Provider-specific deterministic scorers |

Every run is written to `ai_agent_logs` with engine, model, latency, token usage and status,
which powers the admin observability dashboard.

## Data model
`companies · users · candidate_profiles · resumes · resume_analyses · jobs · applications ·
interviews · chats · chat_messages · digital_profiles · digital_scores · notifications ·
ai_agent_logs · audit_logs`

Indexes cover email lookups, role filters, candidate/job foreign keys, application status and
created-at ordering. Unique constraints prevent duplicate applications and duplicate provider
connections.

## Extension points
- **New AI agent**: add `src/ai/agents/<name>.agent.ts` using `runAgent`, add a prompt in `src/ai/prompts`, wire it into a workflow. No core changes.
- **New provider integration**: add `src/services/external-api/<provider>.service.ts` returning a `DigitalProfileAnalysis`, extend the `digital_provider` enum and reuse `digitalProfileService`.
- **New AI vendor**: implement the `openRouterService` interface (`complete`, `completeJson`) and swap it in `ai.config.ts`.
- **New dashboard**: add a route group page and an `analyticsService` method; the shell, guards and navigation are role driven.
- **New HR permission**: extend `HrPermissions` in `db/schema.ts`, add it to `HR_DEFAULT_PERMISSIONS`, then guard routes with `requireHrPermission("yourKey")`. The CEO UI renders the matrix from the type, so no form changes are needed.
- **New tenant-scoped entity**: add a `companyId` column referencing `companies` and filter through the owning repository.
- **Queue/worker**: `resumeService` stages are pure functions over persisted state, so they can be moved behind BullMQ or a cloud task queue without API changes.
