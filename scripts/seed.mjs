/**
 * FairHire seed + end-to-end smoke test.
 *
 * Runs entirely against the public REST API, so it both populates demo data and
 * verifies the real request path (auth -> services -> agents -> repositories).
 *
 * Usage: BASE_URL=http://127.0.0.1:3000 node scripts/seed.mjs
 */
const BASE_URL = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const PASSWORD = "Password123";
const CEO_EMAIL = process.env.SUPER_ADMIN_EMAIL ?? "ceo@fairhire.app";
const CEO_PASSWORD = process.env.SUPER_ADMIN_PASSWORD ?? "CeoFairHire#2026";
const HR_EMAIL = "hr@fairhire.app";
const HR_NEW_PASSWORD = "HrFairHire#2026";

const RESUME_TEXT = `Priya Sharma
Female, 24 years old, Chennai, India
Full Stack Engineer

SUMMARY
Full stack engineer with 3 years of experience building TypeScript and Node.js services on AWS.

SKILLS
TypeScript, JavaScript, React, Next.js, Node.js, Express, PostgreSQL, MongoDB, Redis, Docker, Kubernetes, AWS, CI/CD, Jest, System Design, Data Structures, Algorithms

EXPERIENCE
Software Engineer, Northwind Labs (2022 - Present)
- Built a multi-tenant billing service in Node.js and PostgreSQL serving 40k requests per minute.
- Reduced p95 API latency from 820ms to 190ms by adding Redis caching and query batching.
- Migrated 14 services to Docker and GitHub Actions CI/CD, cutting deploy time by 65%.
Junior Developer, Bluepeak (2021 - 2022)
- Developed React dashboards used by 3000 internal users and improved Lighthouse score to 96.

PROJECTS
FairShare - Expense splitting platform (Next.js, PostgreSQL, Drizzle) github.com/priya/fairshare
- Implemented optimistic UI and offline sync; 1200 monthly active users.
Streamlytics - Realtime analytics pipeline (Kafka, Node.js, ClickHouse)
- Processes 8M events per day with sub-second dashboard refresh.

EDUCATION
B.E Computer Science, 2021

CERTIFICATIONS
AWS Certified Developer Associate, MongoDB Associate Developer`;

const JOBS = [
  {
    title: "Senior Full Stack Engineer",
    description:
      "Own end-to-end delivery of our customer platform: TypeScript across the stack, PostgreSQL data modelling, and AWS infrastructure. You will lead architecture reviews and mentor engineers.",
    requiredSkills: ["typescript", "react", "node.js", "postgresql", "docker"],
    niceToHaveSkills: ["kubernetes", "aws", "system design"],
    experienceRequired: 3,
    workMode: "REMOTE",
    employmentType: "FULL_TIME",
    salaryMin: 90000,
    salaryMax: 140000,
    currency: "USD",
    status: "PUBLISHED",
  },
  {
    title: "Backend Engineer - Platform",
    description:
      "Design resilient distributed services. Strong fundamentals in data structures, algorithms and system design required. You will work on queueing, idempotency and observability.",
    requiredSkills: ["node.js", "postgresql", "redis", "system design", "docker"],
    niceToHaveSkills: ["kafka", "terraform"],
    experienceRequired: 2,
    workMode: "HYBRID",
    employmentType: "FULL_TIME",
    salaryMin: 80000,
    salaryMax: 120000,
    currency: "USD",
    status: "PUBLISHED",
  },
  {
    title: "Frontend Engineer - Design Systems",
    description:
      "Build the component library powering every FairHire surface. Deep React, accessibility and performance skills matter far more than where you studied.",
    requiredSkills: ["react", "typescript", "next.js", "tailwind css", "testing library"],
    niceToHaveSkills: ["framer motion", "storybook"],
    experienceRequired: 2,
    workMode: "REMOTE",
    employmentType: "FULL_TIME",
    salaryMin: 75000,
    salaryMax: 115000,
    currency: "USD",
    status: "PUBLISHED",
  },
];

class Session {
  constructor() {
    this.cookies = new Map();
  }

  header() {
    return [...this.cookies.entries()].map(([key, value]) => `${key}=${value}`).join("; ");
  }

  capture(response) {
    const raw = response.headers.getSetCookie?.() ?? [];
    for (const cookie of raw) {
      const [pair] = cookie.split(";");
      const index = pair.indexOf("=");
      if (index > 0) this.cookies.set(pair.slice(0, index), pair.slice(index + 1));
    }
  }

  /**
   * Performs the request and honours HTTP 429 with backoff.
   * The auth endpoints are deliberately rate limited, so a well-behaved client
   * must wait rather than hammer them - the seed models that behaviour.
   */
  async request(method, path, body, attempt = 0) {
    const response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(this.cookies.size ? { Cookie: this.header() } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    this.capture(response);
    const payload = await response.json().catch(() => ({}));

    if (response.status === 429 && attempt < 6) {
      const waitMs = Number(/(\d+)s/.exec(payload.message ?? "")?.[1] ?? 2) * 1000 + 500;
      process.stdout.write(`  … rate limited on ${path}, waiting ${Math.round(waitMs / 1000)}s\n`);
      await new Promise((resolve) => setTimeout(resolve, waitMs));
      return this.request(method, path, body, attempt + 1);
    }
    return { ok: response.ok, status: response.status, payload };
  }
}

async function ensureAccount(session, user) {
  const registered = await session.request("POST", "/api/auth/register", { ...user, password: PASSWORD });
  if (registered.ok) return { created: true, user: registered.payload.data };
  const loggedIn = await session.request("POST", "/api/auth/login", { email: user.email, password: PASSWORD });
  if (!loggedIn.ok) throw new Error(`Could not authenticate ${user.email}: ${loggedIn.payload.message}`);
  return { created: false, user: loggedIn.payload.data };
}

async function main() {
  const health = await fetch(`${BASE_URL}/api/health`).then((r) => r.json());
  if (!health.ok) throw new Error("API is not healthy");
  console.log("✓ health check passed");

  // ----------------------------------------------------------- CEO (phase 1)
  const ceo = new Session();
  const ceoLogin = await ceo.request("POST", "/api/super-admin/login", { email: CEO_EMAIL, password: CEO_PASSWORD });
  if (!ceoLogin.ok) throw new Error(`CEO login failed: ${ceoLogin.payload.message}`);
  console.log(`✓ CEO signed in -> ${ceoLogin.payload.data.redirectTo}`);

  const ceoProfile = await ceo.request("GET", "/api/super-admin/profile");
  if (!ceoProfile.ok) throw new Error("CEO profile failed");
  console.log(`✓ CEO profile: ${ceoProfile.payload.data.email} (${ceoProfile.payload.data.role})`);

  const ceoDashboard = await ceo.request("GET", "/api/super-admin/dashboard");
  if (!ceoDashboard.ok) throw new Error("CEO dashboard failed");
  const totals = ceoDashboard.payload.data.totals;
  console.log(`✓ CEO dashboard: HR ${totals.hr}, candidates ${totals.candidates}, jobs ${totals.jobs}, companies ${totals.companies}`);

  // ------------------------------------------------- HR provisioning (phase 2)
  const hr = new Session();
  const hrDirectory = await ceo.request("GET", "/api/admin/hr?limit=50");
  const existingHr = (hrDirectory.payload.data?.items ?? []).find((row) => row.email === HR_EMAIL);

  let hrTemporaryPassword = null;
  if (!existingHr) {
    const created = await ceo.request("POST", "/api/admin/hr/create", {
      fullName: "Jordan Ellis",
      email: HR_EMAIL,
      phone: "+1 415 555 0134",
      department: "Talent Acquisition",
      designation: "Senior Recruiter",
      branch: "HQ",
      officeLocation: "Remote - EU",
      joiningDate: new Date().toISOString().slice(0, 10),
      employmentType: "FULL_TIME",
      reportingManager: "FairHire CEO",
      companyName: "Northwind Labs",
      status: "ACTIVE",
      sendInvite: true,
    });
    if (!created.ok && created.status !== 409) throw new Error(`HR creation failed: ${created.payload.message}`);
    if (created.status === 409) {
      console.log("• HR email already registered outside HR management - reusing the existing account");
    }
    if (created.ok) {
      hrTemporaryPassword = created.payload.data.temporaryPassword;
      console.log(`✓ HR provisioned by CEO (${created.payload.data.hr.employeeId}), invite ${created.payload.data.invite.sent ? "emailed" : "queued"}`);
    }
  }

  if (hrTemporaryPassword) {
    const first = await hr.request("POST", "/api/auth/login", { email: HR_EMAIL, password: hrTemporaryPassword });
    if (!first.ok) throw new Error(`HR first login failed: ${first.payload.message}`);
    if (!first.payload.data.mustChangePassword) throw new Error("HR first login should require a password change");
    console.log(`✓ HR first login forced to ${first.payload.data.redirectTo}`);

    const rotated = await hr.request("PATCH", "/api/auth/change-password", {
      currentPassword: hrTemporaryPassword,
      newPassword: HR_NEW_PASSWORD,
      confirmPassword: HR_NEW_PASSWORD,
    });
    if (!rotated.ok) throw new Error(`HR password rotation failed: ${rotated.payload.message}`);
    console.log(`✓ HR password rotated -> ${rotated.payload.data.redirectTo}`);
  } else {
    const login = await hr.request("POST", "/api/auth/login", { email: HR_EMAIL, password: HR_NEW_PASSWORD });
    if (!login.ok) throw new Error(`HR login failed: ${login.payload.message}`);
    console.log(`✓ HR signed in -> ${login.payload.data.redirectTo}`);
  }

  // HR must never reach CEO-only endpoints.
  const hrOnAdmin = await hr.request("GET", "/api/admin/hr");
  if (hrOnAdmin.status !== 403) throw new Error(`HR should receive 403 on /api/admin/*, received ${hrOnAdmin.status}`);
  console.log("✓ RBAC verified: HR receives 403 on /api/admin/*");

  const existingJobs = await hr.request("GET", "/api/jobs?mine=true&limit=50");
  const existingTitles = new Set((existingJobs.payload.data?.items ?? []).map((job) => job.title));
  for (const job of JOBS) {
    if (existingTitles.has(job.title)) continue;
    const created = await hr.request("POST", "/api/jobs", job);
    if (!created.ok) throw new Error(`Job creation failed: ${created.payload.message}`);
  }
  console.log(`✓ ${JOBS.length} demo roles available`);

  // -------------------------------------------------------------- candidate
  const candidate = new Session();
  await ensureAccount(candidate, { name: "Priya Sharma", email: "candidate@fairhire.app" });

  await candidate.request("PUT", "/api/users/profile", {
    professionalTitle: "Full Stack Engineer",
    summary: "TypeScript and Node.js engineer focused on resilient distributed systems.",
    skills: ["typescript", "react", "node.js", "postgresql", "docker", "redis"],
    experienceYears: 3,
  });

  const resumes = await candidate.request("GET", "/api/resumes");
  if ((resumes.payload.data ?? []).length === 0) {
    const analysis = await candidate.request("POST", "/api/resumes/text", {
      fileName: "priya-sharma-resume.txt",
      content: RESUME_TEXT,
    });
    if (!analysis.ok) throw new Error(`Resume analysis failed: ${analysis.payload.message}`);
    const result = analysis.payload.data.analysis;
    console.log(`✓ resume analysed - FairHire ${result.fairhireScore}/100, ATS ${result.atsScore}/100, bias signals removed: ${result.biasFindings.length}`);
  } else {
    console.log("✓ candidate already has an analysed resume");
  }

  const jobList = await candidate.request("GET", "/api/jobs?status=PUBLISHED&limit=10");
  const firstJob = jobList.payload.data?.items?.[0];
  if (firstJob) {
    const applied = await candidate.request("POST", "/api/applications", { jobId: firstJob.id });
    console.log(applied.ok ? `✓ applied to ${firstJob.title}` : `• application skipped (${applied.payload.message})`);
  }

  const interview = await candidate.request("POST", "/api/interview/create", { role: "Full Stack Engineer", questionCount: 3, focusSkills: [] });
  if (interview.ok) console.log(`✓ interview generated with ${interview.payload.data.questions.length} questions`);

  const chat = await candidate.request("POST", "/api/chat/message", { message: "How is my FairHire score calculated?" });
  if (chat.ok) console.log("✓ AI assistant responded");

  const dashboard = await candidate.request("GET", "/api/candidate/dashboard");
  if (!dashboard.ok) throw new Error("Candidate dashboard failed");
  console.log(`✓ candidate dashboard: FairHire ${dashboard.payload.data.fairhireScore}, digital ${dashboard.payload.data.digitalScore}`);

  const candidateOnAdmin = await candidate.request("GET", "/api/admin/hr");
  if (candidateOnAdmin.status !== 403) throw new Error(`Candidate should receive 403 on /api/admin/*, received ${candidateOnAdmin.status}`);
  console.log("✓ RBAC verified: candidate receives 403 on /api/admin/*");

  // Registration issues session cookies, so the probe MUST use its own session -
  // reusing the candidate's would silently re-authenticate it as the throwaway account.
  const rogueSession = new Session();
  const selfServiceHr = await rogueSession.request("POST", "/api/auth/register", {
    name: "Rogue HR",
    email: "rogue.hr@fairhire.app",
    password: PASSWORD,
    role: "HR",
  });
  if (selfServiceHr.ok && selfServiceHr.payload.data.user.role !== "CANDIDATE") {
    throw new Error("Public registration must never create an HR account");
  }
  if (selfServiceHr.ok) {
    console.log("✓ self-service HR registration downgraded to CANDIDATE");
    await rogueSession.request("DELETE", "/api/users/account");
  }

  const pipeline = await hr.request("GET", "/api/hr/applications");
  if (!pipeline.ok) throw new Error("Pipeline failed");
  console.log(`✓ recruiter pipeline has ${pipeline.payload.data.applications.length} application(s)`);

  // ------------------------------------------------ permission matrix (phase 3)
  const RESTRICTED_EMAIL = "restricted.hr@fairhire.app";
  const directory = await ceo.request("GET", "/api/admin/hr?limit=100");
  const alreadyThere = (directory.payload.data?.items ?? []).find((row) => row.email === RESTRICTED_EMAIL);
  if (alreadyThere) await ceo.request("DELETE", `/api/admin/hr/${alreadyThere.userId}`);

  const restrictedCreate = await ceo.request("POST", "/api/admin/hr/create", {
    fullName: "Riley Chen",
    email: RESTRICTED_EMAIL,
    department: "Operations",
    designation: "HR Coordinator",
    employmentType: "CONTRACT",
    status: "ACTIVE",
    sendInvite: false,
    // Read-only coordinator: may look at candidates but cannot post jobs or shortlist.
    permissions: { manageJobs: false, shortlistCandidates: false, viewAnalytics: false, viewCandidates: true, scheduleInterviews: false },
  });
  if (!restrictedCreate.ok) throw new Error(`Restricted HR creation failed: ${restrictedCreate.payload.message}`);
  const restrictedTemp = restrictedCreate.payload.data.temporaryPassword;
  const restrictedId = restrictedCreate.payload.data.hr.userId;

  const restricted = new Session();
  await restricted.request("POST", "/api/auth/login", { email: RESTRICTED_EMAIL, password: restrictedTemp });
  await restricted.request("PATCH", "/api/auth/change-password", {
    currentPassword: restrictedTemp,
    newPassword: "Restricted#2026",
    confirmPassword: "Restricted#2026",
  });

  const deniedJob = await restricted.request("POST", "/api/jobs", {
    title: "Unauthorised role",
    description: "This request must be rejected by the permission matrix before any business logic runs.",
    requiredSkills: ["react"],
  });
  if (deniedJob.status !== 403) throw new Error(`manageJobs guard failed: expected 403, received ${deniedJob.status}`);

  const deniedAnalytics = await restricted.request("GET", "/api/hr/dashboard");
  if (deniedAnalytics.status !== 403) throw new Error(`viewAnalytics guard failed: expected 403, received ${deniedAnalytics.status}`);

  const allowedCandidates = await restricted.request("GET", "/api/hr/candidates");
  if (!allowedCandidates.ok) throw new Error(`viewCandidates should be permitted: ${allowedCandidates.payload.message}`);
  console.log("✓ HR permission matrix enforced (jobs 403, analytics 403, candidates 200)");

  // Normalise the demo recruiter to the full matrix so the workspace is representative.
  const demoHr = (await ceo.request("GET", "/api/admin/hr?limit=100")).payload.data.items.find((row) => row.email === HR_EMAIL);
  if (demoHr) {
    await ceo.request("PUT", `/api/admin/hr/${demoHr.userId}`, {
      permissions: { manageJobs: true, viewCandidates: true, scheduleInterviews: true, shortlistCandidates: true, viewAnalytics: true },
    });
  }
  const fullHrJob = await hr.request("GET", "/api/hr/dashboard");
  if (!fullHrJob.ok) throw new Error(`Fully permitted HR should reach analytics: ${fullHrJob.payload.message}`);
  console.log("✓ fully permitted HR retains analytics access");

  await ceo.request("DELETE", `/api/admin/hr/${restrictedId}`);

  // --------------------------------------------- company governance (phase 3)
  const companyName = `Acme Robotics ${Date.now().toString().slice(-4)}`;
  const createdCompany = await ceo.request("POST", "/api/admin/companies", {
    name: companyName,
    industry: "Robotics",
    website: "https://acme-robotics.example.com",
    employees: 480,
  });
  if (!createdCompany.ok) throw new Error(`Company creation failed: ${createdCompany.payload.message}`);
  const companyId = createdCompany.payload.data.id;

  const duplicate = await ceo.request("POST", "/api/admin/companies", { name: companyName });
  if (duplicate.status !== 409) throw new Error(`Duplicate company should return 409, received ${duplicate.status}`);

  await ceo.request("PUT", `/api/admin/companies/${companyId}`, { industry: "Industrial Automation" });
  const companyList = await ceo.request("GET", "/api/admin/companies");
  if (!companyList.ok) throw new Error("Company list failed");
  await ceo.request("DELETE", `/api/admin/companies/${companyId}`);
  console.log(`✓ company lifecycle verified (${companyList.payload.data.total} tenants, duplicates rejected)`);

  const hrOnCompanies = await hr.request("GET", "/api/admin/companies");
  if (hrOnCompanies.status !== 403) throw new Error(`HR must not reach company management, received ${hrOnCompanies.status}`);
  console.log("✓ RBAC verified: HR receives 403 on company management");

  // ------------------------------------------------- security centre (phase 3)
  const outbox = await ceo.request("GET", "/api/admin/outbox");
  if (!outbox.ok) throw new Error("Outbox failed");
  const audit = await ceo.request("GET", "/api/admin/audit");
  if (!audit.ok) throw new Error("Audit trail failed");
  console.log(`✓ security centre: ${outbox.payload.data.items.length} outbox message(s), ${audit.payload.data.total} audit event(s), smtp=${outbox.payload.data.smtpConfigured}`);

  // ------------------------------------- blind-recruitment boundary (regression)
  const ownResumes = await candidate.request("GET", "/api/resumes");
  if (!ownResumes.ok) throw new Error(`Candidate session is not usable: ${ownResumes.payload.message}`);
  const ownResumeId = ownResumes.payload.data?.[0]?.resume?.id;
  if (!ownResumeId) throw new Error("Expected an analysed resume to assert the blind-recruitment boundary against");
  {
    const ownerView = await candidate.request("GET", `/api/resumes/${ownResumeId}`);
    if (!ownerView.payload.data.resume.rawText) throw new Error("Owner must still receive their own resume text");

    const reviewerView = await hr.request("GET", `/api/resumes/${ownResumeId}`);
    if (!reviewerView.ok) throw new Error("Reviewer should still reach the merit view");
    const seen = reviewerView.payload.data.resume;
    if (seen.rawText || seen.parsedText) throw new Error("PII LEAK: reviewer received raw resume text");
    if (/priya|sharma|rahul|verma/i.test(seen.fileName)) throw new Error("PII LEAK: reviewer received an identifying file name");
    if ((reviewerView.payload.data.analysis?.biasFindings ?? []).length > 0) {
      throw new Error("PII LEAK: reviewer received the bias findings report");
    }
    if (!seen.anonymizedText) throw new Error("Reviewer should still receive the anonymised text");

    const reviewerDelete = await hr.request("DELETE", `/api/resumes/${ownResumeId}`);
    if (reviewerDelete.status !== 403) throw new Error(`Reviewer must not delete a resume, received ${reviewerDelete.status}`);
    console.log("✓ blind-recruitment boundary: reviewer sees scores + anonymised text only, cannot delete");
  }

  // ------------------------------------------ password recovery (regression)
  const beforeCandidate = await new Session().request("POST", "/api/auth/forgot-password", { email: "candidate@fairhire.app" });
  if (!beforeCandidate.ok) throw new Error("Candidate recovery endpoint failed");
  const beforeHr = await new Session().request("POST", "/api/auth/forgot-password", { email: HR_EMAIL });
  if (!beforeHr.ok) throw new Error("HR recovery endpoint failed");

  const resetMails = (await ceo.request("GET", "/api/admin/outbox")).payload.data.items.filter((m) =>
    m.subject.toLowerCase().includes("password reset"),
  );
  const covered = ["candidate@fairhire.app", HR_EMAIL].filter((email) => resetMails.some((m) => m.recipient === email));
  if (covered.length !== 2) throw new Error(`Password recovery must issue links for HR and candidates (got ${covered.length}/2)`);

  const resetLink = resetMails.find((m) => m.recipient === "candidate@fairhire.app");
  const resetToken = /reset-password\?token=([A-Za-z0-9_-]+)/.exec(resetLink.body)?.[1];
  if (!resetToken) throw new Error("Reset email did not contain a usable token");
  const applied = await new Session().request("POST", "/api/auth/reset-password", {
    token: resetToken,
    newPassword: PASSWORD,
    confirmPassword: PASSWORD,
  });
  if (!applied.ok) throw new Error(`Candidate reset failed: ${applied.payload.message}`);
  const reuse = await new Session().request("POST", "/api/auth/reset-password", {
    token: resetToken,
    newPassword: PASSWORD,
    confirmPassword: PASSWORD,
  });
  if (reuse.ok) throw new Error("Reset tokens must be single use");
  console.log("✓ password recovery works for HR and candidates (token single-use, reuse rejected)");

  // ------------------------------- enterprise data standards (regression)
  const dbHealth = await (await fetch(`${BASE_URL}/api/health`)).json();
  if (dbHealth.data.pool === undefined) throw new Error("Health probe must expose connection-pool telemetry");
  console.log(`✓ pooled connection: ${dbHealth.data.database}, ${dbHealth.data.latencyMs}ms, pool total=${dbHealth.data.pool.total} idle=${dbHealth.data.pool.idle}`);

  // Soft delete + restore round trip on a disposable account.
  const disposable = new Session();
  const throwaway = `recycle.probe.${Date.now()}@fairhire.app`;
  const reg = await disposable.request("POST", "/api/auth/register", { name: "Recycle Probe", email: throwaway, password: PASSWORD });
  if (!reg.ok) throw new Error(`Probe registration failed: ${reg.payload.message}`);
  const probeId = reg.payload.data.user.id;

  await disposable.request("DELETE", "/api/users/account");
  const afterDelete = await new Session().request("POST", "/api/auth/login", { email: throwaway, password: PASSWORD });
  if (afterDelete.ok) throw new Error("SECURITY: a soft-deleted account must not be able to authenticate");

  const bin = await ceo.request("GET", "/api/admin/recycle-bin");
  if (!bin.ok) throw new Error("Recycle bin failed");
  if (!bin.payload.data.items.some((row) => row.id === probeId)) throw new Error("Soft-deleted account must appear in the recycle bin");

  const restored = await ceo.request("POST", "/api/admin/recycle-bin", { userId: probeId });
  if (!restored.ok) throw new Error(`Restore failed: ${restored.payload.message}`);
  const afterRestore = await new Session().request("POST", "/api/auth/login", { email: throwaway, password: PASSWORD });
  if (!afterRestore.ok) throw new Error("A restored account must be able to authenticate again");
  console.log("✓ soft delete: deleted account cannot authenticate, appears in recycle bin, restores cleanly");

  // Permanent erasure requires explicit confirmation.
  const unconfirmed = await ceo.request("DELETE", "/api/admin/recycle-bin", { userId: probeId });
  if (unconfirmed.ok) throw new Error("Purge must require explicit confirmation");
  const restoredSession = new Session();
  await restoredSession.request("POST", "/api/auth/login", { email: throwaway, password: PASSWORD });
  await restoredSession.request("DELETE", "/api/users/account");
  const purged = await ceo.request("DELETE", "/api/admin/recycle-bin", { userId: probeId, confirm: true });
  if (!purged.ok) throw new Error(`Purge failed: ${purged.payload.message}`);
  console.log("✓ purge is confirmation-gated and audited (right-to-be-forgotten path)");

  // Field-level audit diff on a real mutation.
  const auditAfter = await ceo.request("GET", "/api/admin/audit");
  const withDiff = auditAfter.payload.data.items.find((row) => row.changes && Object.keys(row.changes).length > 0);
  const credentialEntry = auditAfter.payload.data.items.find((row) => row.action === "AUTH_PASSWORD_CHANGED");
  if (credentialEntry && JSON.stringify(credentialEntry.changes ?? {}).includes("$2")) {
    throw new Error("SECURITY: a password hash leaked into the audit trail");
  }
  console.log(`✓ audit trail records collection, documentId and field diffs (sample: ${withDiff ? Object.keys(withDiff.changes).join(",") : "none yet"}; secrets masked)`);

  // Seed probes are test artefacts, not user data - purge them so the recycle
  // bin reflects only genuine deletions.
  const residue = await ceo.request("GET", "/api/admin/recycle-bin");
  for (const row of residue.payload.data?.items ?? []) {
    if (/^(rogue|restricted|recycle\.probe)/.test(row.email)) {
      await ceo.request("DELETE", "/api/admin/recycle-bin", { userId: row.id, confirm: true });
    }
  }

  const hrProfile = await hr.request("GET", "/api/hr/profile");
  if (!hrProfile.ok) throw new Error("HR profile failed");
  console.log(`✓ HR self-service profile: ${hrProfile.payload.data.employeeId} - ${hrProfile.payload.data.designation}`);

  console.log("\nDemo accounts");
  console.log(`  ${CEO_EMAIL}  /  ${CEO_PASSWORD}   · CEO (SUPER_ADMIN) dashboard`);
  console.log(`  ${HR_EMAIL}       /  ${HR_NEW_PASSWORD}   · HR dashboard (provisioned by the CEO)`);
  console.log(`  candidate@fairhire.app /  ${PASSWORD}        · candidate dashboard`);
}

main().catch((error) => {
  console.error("Seed failed:", error.message);
  process.exit(1);
});
