/**
 * Academic Year & Department Detection Service
 * Deterministically extracts the student's academic stage, department, and
 * educational timeline from resume content without making AI API calls.
 */

export type AcademicStage =
  | "1st_year"
  | "2nd_year"
  | "3rd_year"
  | "final_year"
  | "graduated"
  | "working_professional"
  | "unknown";

export interface AcademicStageDetectionResult {
  stage: AcademicStage;
  label: string;
  confidence: "high" | "medium" | "low" | "none";
  reason: string;
  expectedGraduation: number | null;
  joiningYear: number | null;
  degreeDuration: number;
}

export interface DepartmentDetectionResult {
  department: string;
  canonicalName: string;
  confidence: "high" | "medium" | "low" | "none";
  evidence: string;
}

export interface AcademicEvidenceInput {
  graduationYear?: number | null;
  degree?: string | null;
  department?: string | null;
  educationText?: string | null;
  rawText?: string | null;
  experienceYears?: number | null;
  internships?: string[];
  certifications?: string[];
  skills?: string[];
  projects?: string[];
}

/** Determine typical degree duration in years based on degree name */
export function getDegreeDuration(degreeName?: string | null): number {
  if (!degreeName) return 4;
  const d = degreeName.toLowerCase();
  if (/m\.?tech|m\.?e\b|master|mca|mba|m\.?sc|m\.?s\b/i.test(d)) return 2;
  if (/bca|b\.?sc|b\.?com|bba|ba\b|diploma/i.test(d)) return 3;
  if (/ph\.?d|doctorate/i.test(d)) return 5;
  // B.Tech / B.E / B.S / Engineering default
  return 4;
}

/**
 * Deterministically detects the student's academic stage from resume evidence.
 * NEVER classifies a 2nd year student as final year.
 */
export function detectAcademicStageDetailed(evidence: AcademicEvidenceInput): AcademicStageDetectionResult {
  const currentYear = new Date().getFullYear();
  const rawCombinedText = `${evidence.educationText ?? ""} ${evidence.rawText ?? ""} ${evidence.degree ?? ""}`.toLowerCase();
  const experienceYears = evidence.experienceYears ?? 0;
  const degreeDuration = getDegreeDuration(evidence.degree);

  // 1. Check for working professional signal:
  const hasSubstantialExp = experienceYears >= 3;
  const hasSeniorSkills = (evidence.skills ?? []).some((s) =>
    /(manager|lead|senior|principal|architect|consultant|full-time)/i.test(s)
  );
  if (hasSubstantialExp && hasSeniorSkills) {
    return {
      stage: "working_professional",
      label: "Working Professional",
      confidence: "high",
      reason: `${experienceYears} years of full-time professional experience evidenced`,
      expectedGraduation: evidence.graduationYear ?? null,
      joiningYear: null,
      degreeDuration,
    };
  }

  // 2. Search for explicit text phrases (highest direct confidence for enrolled students):
  // 1st Year clues
  if (/\b(1st\s*(?:year|yr)|first\s*year|\bi\s*year|freshman)\b/i.test(rawCombinedText)) {
    return {
      stage: "1st_year",
      label: "1st Year",
      confidence: "high",
      reason: 'Explicitly indicated as "1st Year / Freshman" in education profile',
      expectedGraduation: evidence.graduationYear ?? currentYear + (degreeDuration - 1),
      joiningYear: currentYear,
      degreeDuration,
    };
  }

  // 2nd Year clues
  if (/\b(2nd\s*(?:year|yr)|second\s*year|\bii\s*year|sophomore)\b/i.test(rawCombinedText)) {
    return {
      stage: "2nd_year",
      label: "2nd Year",
      confidence: "high",
      reason: 'Explicitly indicated as "2nd Year / Sophomore" in education profile',
      expectedGraduation: evidence.graduationYear ?? currentYear + (degreeDuration - 2),
      joiningYear: currentYear - 1,
      degreeDuration,
    };
  }

  // 3rd Year clues
  if (/\b(3rd\s*(?:year|yr)|third\s*year|\biii\s*year|pre-?final\s*year|junior)\b/i.test(rawCombinedText)) {
    return {
      stage: "3rd_year",
      label: "3rd Year",
      confidence: "high",
      reason: 'Explicitly indicated as "3rd Year / Pre-Final Year" in education profile',
      expectedGraduation: evidence.graduationYear ?? currentYear + (degreeDuration - 3),
      joiningYear: currentYear - 2,
      degreeDuration,
    };
  }

  // 4th / Final Year clues
  if (/\b(4th\s*(?:year|yr)|fourth\s*year|\biv\s*year|final\s*year|senior\s*year)\b/i.test(rawCombinedText)) {
    return {
      stage: "final_year",
      label: "Final Year",
      confidence: "high",
      reason: 'Explicitly indicated as "Final Year / 4th Year" in education profile',
      expectedGraduation: evidence.graduationYear ?? currentYear,
      joiningYear: currentYear - (degreeDuration - 1),
      degreeDuration,
    };
  }

  // 3. Extract admission & graduation date range (e.g. "2024 - 2028", "2024 to 2028", "2024 – Present")
  let joiningYear: number | null = null;
  let graduationYear: number | null = evidence.graduationYear ?? null;

  const rangeMatch = rawCombinedText.match(/\b(201\d|202\d|203\d)\s*(?:-|–|to)\s*(201\d|202\d|203\d|present|current|now|expected)\b/i);
  if (rangeMatch) {
    joiningYear = Number(rangeMatch[1]);
    const endToken = rangeMatch[2]?.toLowerCase();
    if (endToken && /^\d{4}$/.test(endToken)) {
      graduationYear = Number(endToken);
    }
  }

  // 4. Calculate stage based on graduationYear if available (primary ground truth for student cohort)
  if (graduationYear !== null) {
    const yearsRemaining = graduationYear - currentYear;
    const computedStudyYear = degreeDuration - yearsRemaining;

    if (yearsRemaining < 0) {
      return {
        stage: "graduated",
        label: "Graduated",
        confidence: "high",
        reason: `Graduated in ${graduationYear} (${Math.abs(yearsRemaining)} year(s) post-graduation)`,
        expectedGraduation: graduationYear,
        joiningYear: joiningYear ?? graduationYear - degreeDuration,
        degreeDuration,
      };
    }

    if (yearsRemaining === 0 || computedStudyYear >= degreeDuration) {
      return {
        stage: "final_year",
        label: "Final Year",
        confidence: "high",
        reason: `Expected graduation ${graduationYear} (${degreeDuration}-year degree, final year of study)`,
        expectedGraduation: graduationYear,
        joiningYear: joiningYear ?? graduationYear - (degreeDuration - 1),
        degreeDuration,
      };
    }

    if (computedStudyYear === 3 || yearsRemaining === 1) {
      return {
        stage: degreeDuration === 3 ? "2nd_year" : "3rd_year",
        label: degreeDuration === 3 ? "2nd Year" : "3rd Year",
        confidence: "high",
        reason: `Expected graduation ${graduationYear} (${degreeDuration}-year degree, ${degreeDuration === 3 ? "2nd" : "3rd"} year of study)`,
        expectedGraduation: graduationYear,
        joiningYear: joiningYear ?? graduationYear - degreeDuration,
        degreeDuration,
      };
    }

    if (computedStudyYear === 2 || yearsRemaining === 2) {
      return {
        stage: "2nd_year",
        label: "2nd Year",
        confidence: "high",
        reason: `Expected graduation ${graduationYear} (${degreeDuration}-year degree, 2nd year of study)`,
        expectedGraduation: graduationYear,
        joiningYear: joiningYear ?? graduationYear - degreeDuration,
        degreeDuration,
      };
    }

    if (computedStudyYear <= 1 || yearsRemaining >= 3) {
      return {
        stage: "1st_year",
        label: "1st Year",
        confidence: "high",
        reason: `Expected graduation ${graduationYear} (${degreeDuration}-year degree, 1st year of study)`,
        expectedGraduation: graduationYear,
        joiningYear: joiningYear ?? graduationYear - degreeDuration,
        degreeDuration,
      };
    }
  }

  // 5. Calculate stage based on joiningYear if only joining year was found:
  if (joiningYear && joiningYear <= currentYear) {
    const yearsElapsed = currentYear - joiningYear;
    const currentStudyYear = yearsElapsed + 1; // 1st year if joined this year, 2nd year if 1 year ago

    if (currentStudyYear === 1) {
      return {
        stage: "1st_year",
        label: "1st Year",
        confidence: "high",
        reason: `Enrolled in ${joiningYear} (${degreeDuration}-year timeline, 1st year of study)`,
        expectedGraduation: graduationYear ?? joiningYear + degreeDuration,
        joiningYear,
        degreeDuration,
      };
    }
    if (currentStudyYear === 2) {
      return {
        stage: "2nd_year",
        label: "2nd Year",
        confidence: "high",
        reason: `Enrolled in ${joiningYear} (${degreeDuration}-year timeline, 2nd year of study)`,
        expectedGraduation: graduationYear ?? joiningYear + degreeDuration,
        joiningYear,
        degreeDuration,
      };
    }
    if (currentStudyYear === 3) {
      if (degreeDuration === 3) {
        return {
          stage: "final_year",
          label: "Final Year",
          confidence: "high",
          reason: `Enrolled in ${joiningYear} (3-year degree, final year)`,
          expectedGraduation: graduationYear ?? joiningYear + 3,
          joiningYear,
          degreeDuration,
        };
      }
      return {
        stage: "3rd_year",
        label: "3rd Year",
        confidence: "high",
        reason: `Enrolled in ${joiningYear} (${degreeDuration}-year timeline, 3rd year of study)`,
        expectedGraduation: graduationYear ?? joiningYear + degreeDuration,
        joiningYear,
        degreeDuration,
      };
    }
    if (currentStudyYear >= 4 && currentStudyYear <= degreeDuration) {
      return {
        stage: "final_year",
        label: "Final Year",
        confidence: "high",
        reason: `Enrolled in ${joiningYear} (${degreeDuration}-year timeline, final year of study)`,
        expectedGraduation: graduationYear ?? joiningYear + degreeDuration,
        joiningYear,
        degreeDuration,
      };
    }
    if (currentStudyYear > degreeDuration) {
      return {
        stage: experienceYears >= 2 ? "working_professional" : "graduated",
        label: experienceYears >= 2 ? "Working Professional" : "Graduated",
        confidence: "high",
        reason: `Completed degree (${joiningYear} - ${joiningYear + degreeDuration})`,
        expectedGraduation: graduationYear ?? joiningYear + degreeDuration,
        joiningYear,
        degreeDuration,
      };
    }
  }

  // 6. Check student keywords in general text if no explicit year was found
  if (/\b(student|undergraduate|pursuing|studying|b\.?tech|b\.?e\b|bca|bsc)\b/i.test(rawCombinedText)) {
    return {
      stage: "2nd_year",
      label: "2nd Year",
      confidence: "low",
      reason: "Currently enrolled undergraduate student (defaulting to foundational 2nd year focus)",
      expectedGraduation: null,
      joiningYear: null,
      degreeDuration,
    };
  }

  // Fallback
  return {
    stage: "unknown",
    label: "Academic Stage Unknown",
    confidence: "none",
    reason: "Insufficient academic dates or enrollment details detected",
    expectedGraduation: null,
    joiningYear: null,
    degreeDuration,
  };
}

/** Legacy wrapper function for backward compatibility */
export function detectAcademicStage(evidence: AcademicEvidenceInput): AcademicStage {
  return detectAcademicStageDetailed(evidence).stage;
}

/**
 * Deterministic Department Detection
 * Priority:
 * 1. Education / Degree section
 * 2. Explicit Department name / Abbreviation
 * 3. Normalized canonical output with confidence and reasoning
 */
export function detectDepartmentDetailed(evidence: AcademicEvidenceInput): DepartmentDetectionResult {
  const eduText = `${evidence.educationText ?? ""} ${evidence.degree ?? ""} ${evidence.department ?? ""}`;
  const rawText = `${evidence.rawText ?? ""}`;

  // Department definitions with matching patterns
  const DEPT_PATTERNS: {
    canonical: string;
    label: string;
    eduRegex: RegExp;
    generalRegex: RegExp;
  }[] = [
    {
      canonical: "CSE",
      label: "Computer Science and Engineering",
      eduRegex: /\b(computer science and engineering|computer science engineering|computer science|computer engineering|cse|comp sci|b\.?tech cse|b\.?e cse)\b/i,
      generalRegex: /\b(computer science|cse|b\.?e\.?\s*computer|b\.?tech\.?\s*computer)\b/i,
    },
    {
      canonical: "IT",
      label: "Information Technology",
      eduRegex: /\b(information technology|information science|it department|b\.?tech it|b\.?e it|\bit\b)\b/i,
      generalRegex: /\b(information technology|info tech)\b/i,
    },
    {
      canonical: "AI & DS",
      label: "Artificial Intelligence and Data Science",
      eduRegex: /\b(artificial intelligence and data science|artificial intelligence & data science|ai & ds|ai and ds|ai-ds|aids|b\.?tech ai & ds|b\.?tech aids)\b/i,
      generalRegex: /\b(ai & ds|ai and data science|artificial intelligence and data science)\b/i,
    },
    {
      canonical: "AIML",
      label: "Artificial Intelligence and Machine Learning",
      eduRegex: /\b(artificial intelligence and machine learning|artificial intelligence & machine learning|ai & ml|ai and ml|ai-ml|aiml|b\.?tech aiml|b\.?tech ai & ml)\b/i,
      generalRegex: /\b(aiml|ai & ml|ai and machine learning)\b/i,
    },
    {
      canonical: "Data Science",
      label: "Data Science",
      eduRegex: /\b(data science|b\.?sc data science|b\.?tech data science|m\.?sc data science)\b/i,
      generalRegex: /\b(data science engineering|data science degree)\b/i,
    },
    {
      canonical: "Cyber Security",
      label: "Cyber Security",
      eduRegex: /\b(cyber security|cybersecurity|information security|cyber security engineering|b\.?tech cyber security)\b/i,
      generalRegex: /\b(cyber security|cybersecurity|infosec)\b/i,
    },
    {
      canonical: "ECE",
      label: "Electronics and Communication Engineering",
      eduRegex: /\b(electronics and communication engineering|electronics & communication engineering|electronics and communication|electronics & communication|ece|b\.?e ece|b\.?tech ece)\b/i,
      generalRegex: /\b(electronics & comm|electronics and comm|ece department)\b/i,
    },
    {
      canonical: "EEE",
      label: "Electrical and Electronics Engineering",
      eduRegex: /\b(electrical and electronics engineering|electrical & electronics engineering|electrical and electronics|electrical & electronics|eee|b\.?e eee|b\.?tech eee)\b/i,
      generalRegex: /\b(electrical and electronics|electrical engineering|eee department)\b/i,
    },
    {
      canonical: "Mechanical",
      label: "Mechanical Engineering",
      eduRegex: /\b(mechanical engineering|mechanical|mech|b\.?e mech|b\.?tech mech|b\.?e mechanical|b\.?tech mechanical)\b/i,
      generalRegex: /\b(mechanical engineering|mech dept)\b/i,
    },
    {
      canonical: "Civil",
      label: "Civil Engineering",
      eduRegex: /\b(civil engineering|civil|b\.?e civil|b\.?tech civil)\b/i,
      generalRegex: /\b(civil engineering|civil dept)\b/i,
    },
    {
      canonical: "Biotechnology",
      label: "Biotechnology",
      eduRegex: /\b(biotechnology|bio technology|biotech|b\.?tech biotech|b\.?tech biotechnology)\b/i,
      generalRegex: /\b(biotechnology engineering|biotech department)\b/i,
    },
    {
      canonical: "Chemical",
      label: "Chemical Engineering",
      eduRegex: /\b(chemical engineering|b\.?tech chemical|b\.?e chemical)\b/i,
      generalRegex: /\b(chemical engineering)\b/i,
    },
    {
      canonical: "E&I",
      label: "Electronics and Instrumentation",
      eduRegex: /\b(electronics and instrumentation|electronics & instrumentation|e&i|instrumentation engineering)\b/i,
      generalRegex: /\b(electronics & instrumentation)\b/i,
    },
    {
      canonical: "Aerospace",
      label: "Aerospace Engineering",
      eduRegex: /\b(aerospace engineering|aeronautical engineering|aeronautical|aerospace)\b/i,
      generalRegex: /\b(aerospace engineering)\b/i,
    },
  ];

  // Priority 1: Check in Education / Degree section (High Confidence)
  for (const dept of DEPT_PATTERNS) {
    const match = eduText.match(dept.eduRegex);
    if (match) {
      return {
        department: dept.canonical,
        canonicalName: dept.label,
        confidence: "high",
        evidence: `Found in Education section: "${match[0]}"`,
      };
    }
  }

  // Priority 2: Check in full raw resume text (Medium Confidence)
  for (const dept of DEPT_PATTERNS) {
    const match = rawText.match(dept.generalRegex);
    if (match) {
      return {
        department: dept.canonical,
        canonicalName: dept.label,
        confidence: "medium",
        evidence: `Detected in resume context: "${match[0]}"`,
      };
    }
  }

  // Priority 3: Fallback / Unknown
  return {
    department: "Unknown",
    canonicalName: "General Engineering & Technology",
    confidence: "none",
    evidence: "No specific department found in education credentials",
  };
}

/** Legacy helper */
export function normalizeDepartment(token: string): string {
  const result = detectDepartmentDetailed({ educationText: token, rawText: token });
  return result.department === "Unknown" ? token : result.department;
}

export function extractAcademicEvidence(analysis: any): AcademicEvidenceInput {
  return {
    graduationYear: analysis?.graduationYear ?? null,
    degree: analysis?.degree ?? null,
    department: analysis?.department ?? null,
    educationText: analysis?.educationSummary ?? null,
    rawText: analysis?.explanation ?? null,
    experienceYears: analysis?.experienceYears ?? null,
    internships: analysis?.internships ?? [],
    certifications: analysis?.achievements ?? [],
    skills: analysis?.skills ?? [],
    projects: analysis?.strengths ?? [],
  };
}

export function getAcademicStageLabel(stage: AcademicStage): string {
  const labels: Record<AcademicStage, string> = {
    "1st_year": "1st Year",
    "2nd_year": "2nd Year",
    "3rd_year": "3rd Year",
    "final_year": "Final Year",
    "graduated": "Graduated",
    "working_professional": "Working Professional",
    "unknown": "Academic Stage Unknown",
  };
  return labels[stage] ?? stage;
}

export function getRoadmapContext(stage: AcademicStage, department?: string): string[] {
  const dept = (department || "CSE").toUpperCase();

  if (dept === "ECE") {
    const eceContexts: Record<AcademicStage, string[]> = {
      "1st_year": ["Circuit Theory fundamentals", "Basic C/C++ programming", "Digital electronics basics", "Arduino / microcontrollers exploration", "Hardware mini-projects"],
      "2nd_year": ["Microcontrollers (ARM/STM32)", "Digital electronics & Signals", "PCB design (KiCAD)", "Embedded C", "IoT mini-projects", "Internship prep"],
      "3rd_year": ["Advanced Embedded Systems", "Communication Systems (5G/RF)", "VLSI & Verilog basics", "RTOS fundamentals", "Hardware prototype projects", "Core internships"],
      "final_year": ["Core ECE placement prep", "Hardware debugging & simulation", "Aptitude & technical tests", "Final year embedded project", "Core company applications"],
      "graduated": ["Core engineering transition", "Embedded firmware specialization", "Hardware design certifications", "Job applications"],
      "working_professional": ["Hardware architecture", "Embedded Linux", "Leadership & system design"],
      "unknown": ["Electronic fundamentals", "Microcontroller basics", "Embedded projects"],
    };
    return eceContexts[stage] ?? eceContexts["unknown"];
  }

  if (dept === "EEE") {
    const eeeContexts: Record<AcademicStage, string[]> = {
      "1st_year": ["Circuit analysis basics", "Engineering physics & math", "C / Python fundamentals", "MATLAB introduction", "Basic electrical safety"],
      "2nd_year": ["Electrical machines & Power basics", "Analog & digital circuits", "Control systems", "MATLAB & Simulink simulation", "2 Core projects", "Internship prep"],
      "3rd_year": ["Power electronics & Drives", "Renewable energy & EV fundamentals", "Microcontrollers in power", "PLC / SCADA basics", "Core internships"],
      "final_year": ["Power / EV placement prep", "Electrical system design", "Aptitude revision", "Final year power/automation project", "Job drives"],
      "graduated": ["Power systems upgrading", "EV technology certification", "Industry test preparation"],
      "working_professional": ["Smart grid technologies", "Industrial automation", "Project management"],
      "unknown": ["Electrical circuits", "MATLAB simulation", "Power fundamentals"],
    };
    return eeeContexts[stage] ?? eeeContexts["unknown"];
  }

  if (dept === "MECHANICAL") {
    const mechContexts: Record<AcademicStage, string[]> = {
      "1st_year": ["Engineering mechanics", "Material science basics", "Engineering drawing", "AutoCAD 2D drafting", "Python basics"],
      "2nd_year": ["SolidWorks / 3D CAD modeling", "Strength of materials & Thermodynamics", "Manufacturing processes", "2 Mechanical design projects", "Core internship prep"],
      "3rd_year": ["Finite Element Analysis (ANSYS)", "Fluid mechanics & Thermal systems", "Mechatronics & Robotics basics", "Core industrial internships"],
      "final_year": ["Mechanical placement prep", "GD&T & Production design", "Aptitude revision", "Final year capstone project", "Core company applications"],
      "graduated": ["CAD/CAM specialization", "CAE/FEA analysis certification", "Industrial job applications"],
      "working_professional": ["Advanced simulation", "Design for manufacturing (DFM)", "Operations management"],
      "unknown": ["CAD drafting", "Mechanical fundamentals", "Design mini-projects"],
    };
    return mechContexts[stage] ?? mechContexts["unknown"];
  }

  if (dept === "CIVIL") {
    const civilContexts: Record<AcademicStage, string[]> = {
      "1st_year": ["Engineering mechanics", "Building materials basics", "Surveying introduction", "AutoCAD 2D drafting"],
      "2nd_year": ["Structural analysis basics", "Fluid mechanics & Concrete tech", "Surveying & Total Station", "Revit / 3D drafting", "Site projects", "Internship prep"],
      "3rd_year": ["Structural design (STAAD.Pro / ETABS)", "Geotechnical engineering", "Quantity surveying & Estimation", "Site internships"],
      "final_year": ["Civil placement prep", "Project management (Primavera/MS Project)", "Aptitude revision", "Final year structural project", "Core drives"],
      "graduated": ["BIM certification", "Structural design specialization", "Site engineering applications"],
      "working_professional": ["Infrastructure project management", "Advanced structural dynamics"],
      "unknown": ["AutoCAD drafting", "Structural basics", "Civil mini-projects"],
    };
    return civilContexts[stage] ?? civilContexts["unknown"];
  }

  if (dept === "AI & DS" || dept === "AIML" || dept === "DATA SCIENCE") {
    const aiContexts: Record<AcademicStage, string[]> = {
      "1st_year": ["Python programming mastery", "Linear algebra & Probability", "Data structures in Python", "Git & GitHub", "Exploratory data analysis"],
      "2nd_year": ["Data Wrangling (Pandas, NumPy)", "SQL & Relational Databases", "Classical Machine Learning (Scikit-Learn)", "Kaggle competitions", "2 ML projects", "Internship prep"],
      "3rd_year": ["Deep Learning (PyTorch / TensorFlow)", "NLP / LLMs & Computer Vision", "MLOps & Model Deployment (FastAPI, Docker)", "Research paper implementations", "AI/ML internships"],
      "final_year": ["AI/ML placement preparation", "ML system design", "DSA & coding rounds", "Final year AI capstone project", "AI company applications"],
      "graduated": ["Production ML specialization", "LLMOps / Generative AI portfolio", "Applied data science applications"],
      "working_professional": ["Scalable AI systems", "Distributed training", "AI product leadership"],
      "unknown": ["Python & Statistics", "Machine learning basics", "Data analysis projects"],
    };
    return aiContexts[stage] ?? aiContexts["unknown"];
  }

  if (dept === "CYBER SECURITY") {
    const cyberContexts: Record<AcademicStage, string[]> = {
      "1st_year": ["Computer networking (TCP/IP, OSI)", "Linux administration & Bash", "Python for scripting", "Git/GitHub", "Security fundamentals"],
      "2nd_year": ["Web security & OWASP Top 10", "Cryptography fundamentals", "Security tools (Burp Suite, Nmap, Wireshark)", "Beginner CTFs (TryHackMe)", "2 Security projects", "Internship prep"],
      "3rd_year": ["SOC Analyst fundamentals & SIEM", "VAPT (Vulnerability Assessment)", "Network security & Firewalls", "Intermediate CTFs", "Cybersecurity internships"],
      "final_year": ["Cybersecurity placement prep", "Incident response & Threat intelligence", "Certifications prep (Security+/CEH)", "Final year security capstone", "Job applications"],
      "graduated": ["VAPT certification", "Cloud security specialization", "SOC analyst applications"],
      "working_professional": ["Enterprise threat architecture", "Cloud security governance"],
      "unknown": ["Networking basics", "Linux skills", "Security tools exploration"],
    };
    return cyberContexts[stage] ?? cyberContexts["unknown"];
  }

  if (dept === "BIOTECHNOLOGY" || dept === "BIOTECH") {
    const biotechContexts: Record<AcademicStage, string[]> = {
      "1st_year": ["Biochemistry & Cell Biology fundamentals", "Bioprocess calculations", "Basic programming (Python for Bio)", "Lab safety & Protocols"],
      "2nd_year": ["Molecular Biology & Genetic engineering", "Microbiology & Fermentation basics", "Bioinformatics & Sequence tools (BLAST/NCBI)", "Lab projects & Internship prep"],
      "3rd_year": ["Immunotechnology & Recombinant DNA", "Bioreactor design & Downstream processing", "R/Python for Biostatistics", "Biotech lab internships"],
      "final_year": ["Biopharma placement prep", "Quality control & GMP regulations", "Aptitude revision", "Final year research project", "Biotech/Pharma applications"],
      "graduated": ["Bioinformatics certification", "Clinical data analytics", "Pharma & R&D applications"],
      "working_professional": ["Regulatory affairs", "Bioprocess scale-up", "R&D project leadership"],
      "unknown": ["Biology fundamentals", "Lab techniques", "Bioinformatics exploration"],
    };
    return biotechContexts[stage] ?? biotechContexts["unknown"];
  }

  if (dept === "CHEMICAL") {
    const chemContexts: Record<AcademicStage, string[]> = {
      "1st_year": ["Chemical process principles", "Engineering thermodynamics", "Fluid flow fundamentals", "Engineering chemistry"],
      "2nd_year": ["Heat transfer operations", "Chemical reaction engineering basics", "Process equipment design (AutoCAD)", "ASPEN Plus / DWSIM simulation intro", "Internship prep"],
      "3rd_year": ["Mass transfer & Separation processes", "Process instrumentation & Control", "Plant design & Economics", "Industrial chemical internships"],
      "final_year": ["Chemical placement prep", "Process safety (HAZOP/SIL)", "Aptitude revision", "Final year plant design project", "Core chemical company drives"],
      "graduated": ["Process simulation certification", "Petrochemical/Pharma specialization", "Process engineering applications"],
      "working_professional": ["Process intensification", "Plant commissioning & operations management"],
      "unknown": ["Chemical thermodynamics", "Process calculation", "Simulation basics"],
    };
    return chemContexts[stage] ?? chemContexts["unknown"];
  }

  if (dept === "E&I" || dept === "INSTRUMENTATION") {
    const eiContexts: Record<AcademicStage, string[]> = {
      "1st_year": ["Circuit theory & Basic electronics", "Sensors & Transducers introduction", "C / Python programming", "Electrical measurements"],
      "2nd_year": ["Industrial instrumentation", "Analog & digital signal conditioning", "Microcontrollers & LabVIEW basics", "2 Instrumentation mini-projects", "Internship prep"],
      "3rd_year": ["PLC / SCADA & DCS systems", "Process control loops & Tuning", "Biomedical / Optical instrumentation", "Core automation internships"],
      "final_year": ["Automation placement prep", "Safety instrumented systems (SIS)", "Aptitude revision", "Final year automation project", "Core drives"],
      "graduated": ["Industrial automation certification", "SCADA engineering specialization", "Automation job applications"],
      "working_professional": ["Industrial IoT architecture", "Enterprise automation management"],
      "unknown": ["Sensor basics", "Measurement systems", "PLC programming intro"],
    };
    return eiContexts[stage] ?? eiContexts["unknown"];
  }

  // Default: CSE / IT
  const contexts: Record<AcademicStage, string[]> = {
    "1st_year": ["Programming fundamentals (C/Java/Python)", "Basic DSA", "Git/GitHub", "HTML/CSS & Web basics", "Small portfolio projects"],
    "2nd_year": ["Core DSA (Arrays, Trees, Graphs, Sorting)", "OOP & Clean Code", "DBMS & SQL", "Web Development & REST APIs", "2–3 Projects", "Hackathons & Internship prep"],
    "3rd_year": ["Advanced DSA & Problem Solving", "Backend & Full-Stack Systems", "System Design basics", "Cloud fundamentals (AWS/Docker)", "Open Source", "Internship pursuit"],
    "final_year": ["Placement preparation", "DSA revision & Mock tests", "Aptitude training", "Core CS revision (OS, DBMS, CN)", "Resume optimization", "Final year project & Applications"],
    "graduated": ["Full-stack specialization", "Production portfolio building", "Interview coaching & Job applications"],
    "working_professional": ["System design at scale", "Distributed systems", "Leadership & architecture"],
    "unknown": ["Programming fundamentals", "DSA practice", "Project building"],
  };
  return contexts[stage] ?? contexts["unknown"];
}