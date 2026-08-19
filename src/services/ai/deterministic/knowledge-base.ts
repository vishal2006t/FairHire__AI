/**
 * Offline knowledge base used by the chat agent when no LLM provider is
 * configured. Entries are curated recruitment/CS content retrieved by keyword
 * scoring - never fabricated model output.
 */
import { buildTimeAnswer, isTimeQuestion } from "@/lib/time";

export interface KnowledgeEntry {
  id: string;
  title: string;
  keywords: string[];
  answer: string;
}

export const KNOWLEDGE_BASE: KnowledgeEntry[] = [
  {
    id: "ats",
    title: "Beating the ATS",
    keywords: ["ats", "applicant tracking", "resume format", "keyword", "parse"],
    answer: `### Making your resume ATS-proof
1. **Single column, no tables/graphics** - parsers drop multi-column text.
2. **Standard section headers**: Summary, Skills, Experience, Projects, Education, Certifications.
3. **Mirror the job's vocabulary** - if the JD says "TypeScript", do not write only "TS".
4. **Quantify every bullet**: \`Reduced p95 latency 420ms -> 130ms by adding Redis caching\`.
5. **Export as PDF text**, never a scanned image.`,
  },
  {
    id: "fairhire-score",
    title: "How the FairHire score works",
    keywords: ["fairhire score", "score", "scoring", "how is my score", "weights", "bias score"],
    answer: `### FairHire score composition
| Signal | Weight |
| --- | --- |
| Skills | 40% |
| Experience | 25% |
| Projects | 20% |
| Education relevance | 10% |
| Certifications | 5% |

Your resume is anonymised **before** scoring: name, gender, age, address, nationality,
religion, marital status and institution prestige are stripped out. The bias score only
tells you how many identity signals were removed - it never changes your merit score.`,
  },
  {
    id: "dsa",
    title: "DSA interview preparation",
    keywords: ["dsa", "data structures", "algorithms", "leetcode", "coding round", "practice"],
    answer: `### 8-week DSA plan
- **Weeks 1-2**: arrays, strings, hashing, two pointers (40 easy problems).
- **Weeks 3-4**: stacks, queues, linked lists, binary search, sorting (30 medium).
- **Weeks 5-6**: trees, graphs (BFS/DFS, topological sort), heaps (30 medium).
- **Weeks 7-8**: DP patterns (knapsack, LIS, grid), greedy, tries + 4 timed contests.

Always state **time/space complexity** and walk through one edge case before coding.`,
  },
  {
    id: "system-design",
    title: "System design fundamentals",
    keywords: ["system design", "scalability", "architecture", "high level design", "hld"],
    answer: `### System design answer framework
1. **Clarify** functional + non-functional requirements (QPS, latency, consistency).
2. **Estimate** traffic, storage, bandwidth.
3. **API contract** first, then data model.
4. **High level diagram**: clients -> gateway -> services -> cache -> DB -> queue -> workers.
5. **Deep dive** one component (sharding, replication, idempotency).
6. **Trade-offs**: CAP, read vs write optimisation, cost.`,
  },
  {
    id: "behavioral",
    title: "Behavioral interviews (STAR)",
    keywords: ["behavioral", "hr round", "star", "tell me about yourself", "soft skills"],
    answer: `### STAR method
- **Situation** - 1 sentence of context.
- **Task** - what you owned.
- **Action** - the specific engineering decisions *you* made.
- **Result** - measurable outcome + what you learned.

Prepare 6 stories: shipped project, conflict, failure, leadership, tight deadline, mentoring.`,
  },
  {
    id: "github",
    title: "A GitHub profile recruiters trust",
    keywords: ["github", "open source", "repositories", "portfolio code", "commits"],
    answer: `### GitHub checklist
- 3-5 **deep** repositories beat 30 tutorials.
- Every repo: README with problem, architecture diagram, setup, screenshots, live demo.
- Add tests + CI badge - it signals engineering maturity.
- Write meaningful commits; avoid \`update\`, \`final\`, \`asdf\`.
- Pin your best work and keep dependencies current.`,
  },
  {
    id: "interview-process",
    title: "Typical hiring pipelines",
    keywords: ["interview process", "rounds", "hiring process", "company process", "faang", "service company"],
    answer: `### Common pipelines
**Product companies (Google, Microsoft, Amazon, Meta, Adobe, NVIDIA)**
1. Online assessment (2 DSA problems) 2. 2-3 DSA rounds 3. System design (SDE-2+) 4. Behavioral / culture 5. HM round.

**Service companies (TCS, Infosys, Wipro, Accenture, Cognizant)**
1. Aptitude + logical 2. Coding basics 3. Technical (OOPS, DBMS, OS, CN, project deep dive) 4. HR.

**Product startups (Zoho, Freshworks, Razorpay, Zerodha)**
1. Take-home / live build 2. Code review discussion 3. Architecture round 4. Founder round.`,
  },
  {
    id: "resume-projects",
    title: "Project section that converts",
    keywords: ["projects", "project section", "portfolio", "what projects"],
    answer: `### Project bullets that work
\`\`\`
Realtime Resume Analyzer - Next.js, PostgreSQL, OpenRouter
- Parsed 5k+ PDFs with an OCR fallback; 98% text extraction success.
- Cut analysis latency 6s -> 1.4s with streaming + caching.
- Shipped bias masking that removes 12 identity signal classes before scoring.
\`\`\`
Structure: **what it is -> stack -> 3 impact bullets with numbers -> live link + repo**.`,
  },
  {
    id: "career-switch",
    title: "Breaking into tech / switching stacks",
    keywords: ["career", "switch", "fresher", "no experience", "roadmap", "learn"],
    answer: `### 90-day switch plan
- **Days 1-30**: core language + DSA basics, 1 small shipped project.
- **Days 31-60**: framework depth (React/Next.js or Spring/Django), 1 full-stack app with auth + DB + tests.
- **Days 61-90**: deployment (Docker, CI/CD, cloud), 1 portfolio-grade project, 60 LeetCode problems, resume + GitHub polish, then apply in volume.`,
  },
  {
    id: "salary",
    title: "Negotiating compensation fairly",
    keywords: ["salary", "compensation", "ctc", "negotiate", "offer"],
    answer: `### Negotiation basics
1. Never quote first - ask for the band.
2. Anchor on **market data + your measurable impact**, never personal circumstances.
3. Negotiate the whole package: base, bonus, equity, learning budget, remote flexibility.
4. Get everything in writing before resigning.`,
  },
];

export interface KnowledgeMatch {
  entry: KnowledgeEntry;
  score: number;
}

export function searchKnowledge(query: string, limit = 2): KnowledgeMatch[] {
  const normalized = query.toLowerCase();
  const tokens = normalized.split(/[^a-z0-9+#.]+/).filter((t) => t.length > 2);
  return KNOWLEDGE_BASE.map((entry) => {
    let score = 0;
    for (const keyword of entry.keywords) {
      if (normalized.includes(keyword)) score += keyword.split(" ").length * 3;
    }
    for (const token of tokens) {
      if (entry.keywords.some((k) => k.includes(token))) score += 1;
      if (entry.title.toLowerCase().includes(token)) score += 1;
    }
    return { entry, score };
  })
    .filter((match) => match.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export function buildOfflineAnswer(query: string, userName: string): string {
  // Time questions are answered from the real clock, never from the LLM or KB.
  if (isTimeQuestion(query)) return buildTimeAnswer();

  const matches = searchKnowledge(query);
  if (matches.length === 0) {
    return `I could not find a curated answer for that in the offline knowledge base.

**What I can help with right now:** ATS optimisation, the FairHire scoring model, DSA and system design preparation, behavioral interviews, GitHub profiles, hiring pipelines, project writing and career roadmaps.

> Connect an \`OPENROUTER_API_KEY\` in the environment to unlock the full conversational AI assistant with open-ended answers.`;
  }
  const body = matches.map((match) => match.entry.answer).join("\n\n---\n\n");
  return `${body}

_Answered by the FairHire offline knowledge base${userName ? `, ${userName}` : ""}. Configure \`OPENROUTER_API_KEY\` for open-ended AI conversations._`;
}
