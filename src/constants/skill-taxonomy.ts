/**
 * Skill taxonomy used by the deterministic analysis engine and the skill agent.
 * Grouped so the engine can reason about breadth as well as depth.
 */
export const SKILL_TAXONOMY: Record<string, string[]> = {
  languages: [
    "javascript","typescript","python","java","c++","c#","go","rust","kotlin","swift","php","ruby","scala","dart","sql","r","matlab",
  ],
  frontend: [
    "react","next.js","angular","vue","svelte","redux","tailwind css","html","css","sass","framer motion","react native","flutter","material ui","shadcn",
  ],
  backend: [
    "node.js","express","nest.js","spring boot","django","flask","fastapi","graphql","rest api","grpc","microservices","socket.io","laravel",
  ],
  database: [
    "postgresql","mysql","mongodb","redis","sqlite","dynamodb","elasticsearch","cassandra","prisma","drizzle","mongoose","firebase",
  ],
  cloud: [
    "aws","azure","gcp","docker","kubernetes","terraform","ci/cd","github actions","jenkins","serverless","nginx","linux","cloudflare",
  ],
  data_ai: [
    "machine learning","deep learning","tensorflow","pytorch","pandas","numpy","scikit-learn","nlp","computer vision","llm","langchain","data analysis","power bi","tableau","spark","hadoop","airflow",
  ],
  testing: ["jest","vitest","cypress","playwright","junit","selenium","testing library","pytest"],
  cs_fundamentals: [
    "data structures","algorithms","oops","operating systems","dbms","computer networks","system design","distributed systems","design patterns",
  ],
  practices: ["agile","scrum","git","code review","tdd","documentation","mentoring","leadership","communication","problem solving","teamwork","ownership"],
  security: ["oauth","jwt","penetration testing","owasp","cryptography","devsecops"],
};

export const ALL_SKILLS: string[] = Object.values(SKILL_TAXONOMY).flat();

/** Common ATS section headers used for structural resume scoring. */
export const RESUME_SECTIONS = [
  "summary","objective","experience","work experience","employment","education","skills","technical skills",
  "projects","certifications","achievements","awards","publications","activities",
] as const;

/** Verbs signalling measurable impact - rewarded by the ATS/structure score. */
export const IMPACT_VERBS = [
  "built","designed","developed","implemented","led","architected","optimized","migrated","automated",
  "reduced","increased","improved","scaled","launched","delivered","mentored","shipped","deployed",
] as const;
