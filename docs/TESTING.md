# Testing and validation

## Static validation
```bash
npx next typegen                 # route type generation
npm exec tsc -- --noEmit         # strict TypeScript, zero errors expected
npm run lint                     # ESLint
npm run build                    # production build
```

## End-to-end smoke test
`scripts/seed.mjs` exercises the entire stack through the public API and fails loudly on any
regression. It is idempotent and safe to re-run.

```bash
BASE_URL=http://127.0.0.1:3000 node scripts/seed.mjs
```

Covered journeys:

| Step | Assertion |
| --- | --- |
| Health probe | database reachable, engine reported |
| Recruiter registration | cookies issued, RBAC applied |
| Job creation (×3) | validation, ownership, persistence |
| Admin registration + dashboard | admin-only route protected and functional |
| Candidate registration + profile update | profile upsert |
| Resume ingestion | extraction → bias masking → scoring → persistence |
| Job application | duplicate protection, merit match computed |
| Interview generation | question agent + persistence |
| AI assistant message | chat agent, memory, engine fallback |
| Candidate dashboard | analytics aggregation |
| Recruiter pipeline | anonymised board data |

## Manual test matrix
| Area | Check |
| --- | --- |
| Bias shield | Upload a resume containing name/gender/age/address → the report lists the masked signals and the merit score is unchanged when they are removed |
| OCR | Upload an image resume with an AI key configured → text is transcribed and scored |
| RBAC | Candidate hitting `/api/admin/dashboard` receives `403` |
| Rate limit | Repeated login attempts beyond the auth limit return `429` |
| Theme | Toggle light/dark/system on every dashboard page |
| Responsive | Sidebar collapses to a drawer under `lg` |
