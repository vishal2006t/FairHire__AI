process.env.MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/fairhire_test";

async function main() {
  const {
    detectAcademicStageDetailed,
    detectDepartmentDetailed,
    getAcademicStageLabel,
    getRoadmapContext,
  } = await import("../src/services/academic/academic-year.service");

  const {
    buildDepartmentCurriculum,
    generateCurrentYearFocus,
    generateTimePlanning,
    generateInternshipTrack,
    generatePlacementTrack,
    inferCareerDirection,
  } = await import("../src/services/career-roadmap");

  const { analyzeResumeDeterministic } = await import("../src/services/ai/deterministic/resume-engine");

  console.log("=================================================");
  console.log("TESTING ACADEMIC YEAR & DEPARTMENT DETECTION");
  console.log("=================================================");

  // Test Case 1: 2nd Year CSE Student graduating in 2028 (in 2026)
  const test1 = detectAcademicStageDetailed({
    degree: "B.E Computer Science and Engineering",
    department: "CSE",
    educationText: "Bachelor of Engineering in CSE (2024 - 2028), CGPA: 8.8",
    graduationYear: 2028,
  });
  console.log("Test 1 (B.E CSE 2024-2028):", {
    stage: test1.stage,
    label: test1.label,
    reason: test1.reason,
  });
  if (test1.stage !== "2nd_year") {
    throw new Error(`Test 1 Failed: Expected 2nd_year, got ${test1.stage}`);
  }

  // Test Case 2: 1st Year Mechanical Student
  const test2 = detectAcademicStageDetailed({
    degree: "B.Tech Mechanical Engineering",
    department: "Mechanical",
    educationText: "1st year student at ABC College of Engineering, expected 2029",
    graduationYear: 2029,
  });
  console.log("Test 2 (1st Year Mechanical 2029):", {
    stage: test2.stage,
    label: test2.label,
  });
  if (test2.stage !== "1st_year") {
    throw new Error(`Test 2 Failed: Expected 1st_year, got ${test2.stage}`);
  }

  // Test Case 3: 3rd Year ECE Student (Graduating 2027 in 2026)
  const test3 = detectAcademicStageDetailed({
    degree: "B.Tech Electronics and Communication Engineering",
    department: "ECE",
    educationText: "3rd year / Pre-final year ECE student (2023 - 2027)",
    graduationYear: 2027,
  });
  console.log("Test 3 (3rd Year ECE 2027):", {
    stage: test3.stage,
    label: test3.label,
  });
  if (test3.stage !== "3rd_year") {
    throw new Error(`Test 3 Failed: Expected 3rd_year, got ${test3.stage}`);
  }

  // Test Case 4: Final Year Student
  const test4 = detectAcademicStageDetailed({
    degree: "B.Tech Information Technology",
    department: "IT",
    educationText: "Final year B.Tech IT student graduating in 2026",
    graduationYear: 2026,
  });
  console.log("Test 4 (Final Year IT 2026):", {
    stage: test4.stage,
    label: test4.label,
  });
  if (test4.stage !== "final_year") {
    throw new Error(`Test 4 Failed: Expected final_year, got ${test4.stage}`);
  }

  // Test Case 5: Working Professional
  const test5 = detectAcademicStageDetailed({
    degree: "B.Tech Computer Science",
    educationText: "Graduated in 2020",
    graduationYear: 2020,
    experienceYears: 4,
    skills: ["Senior Backend Engineer", "System Architecture", "Go", "Docker"],
  });
  console.log("Test 5 (Working Professional):", {
    stage: test5.stage,
    label: test5.label,
  });
  if (test5.stage !== "working_professional" && test5.stage !== "graduated") {
    throw new Error(`Test 5 Failed: Expected working_professional or graduated, got ${test5.stage}`);
  }

  // Test Departments
  const departmentsToTest = [
    { text: "B.E in Electronics and Communication Engineering", expected: "ECE" },
    { text: "B.Tech in Artificial Intelligence and Data Science", expected: "AI & DS" },
    { text: "Bachelor of Technology in Electrical & Electronics Engineering", expected: "EEE" },
    { text: "B.Tech in Biotechnology Engineering", expected: "Biotechnology" },
    { text: "B.E in Mechanical Engineering (Mech)", expected: "Mechanical" },
    { text: "B.Tech in Civil Engineering", expected: "Civil" },
    { text: "B.Tech in Chemical Engineering", expected: "Chemical" },
    { text: "B.E in Electronics and Instrumentation (E&I)", expected: "E&I" },
  ];

  for (const dept of departmentsToTest) {
    const res = detectDepartmentDetailed({ educationText: dept.text });
    console.log(`Dept Test for "${dept.expected}":`, res.department);
    if (res.department !== dept.expected) {
      throw new Error(`Dept test failed for ${dept.expected}: got ${res.department}`);
    }
  }

  console.log("\n=================================================");
  console.log("TESTING STUDENT ATS SCORING & EXPERIENCE FAIRNESS");
  console.log("=================================================");

  // Test student resume with 0 experience but high projects & skills
  const studentResumeText = `
    Alex Morgan
    Email: alex@example.com | Phone: 9876543210
    Education: B.Tech Computer Science and Engineering (2024 - 2028), CGPA: 9.1
    Skills: Java, Python, C++, Data Structures, Algorithms, SQL, React, Node.js, Git
    Projects:
    - Smart Campus App: Built with React and Node.js with real-time notifications.
    - AI Resume Analyzer: Implemented full-stack text extraction and scoring.
    - Pathfinding Visualizer: Implemented Dijkstra and A* search algorithms in TypeScript.
    Achievements:
    - Won 1st Prize in Hackathon 2025
    - Published Paper in Student Tech Journal
  `;

  const studentAnalysis = analyzeResumeDeterministic({
    anonymizedText: studentResumeText,
  });

  console.log("Student Analysis Results:", {
    overallScore: studentAnalysis.fairHireScore,
    technicalSkills: studentAnalysis.categoryScores.technicalSkills,
    projects: studentAnalysis.categoryScores.projects,
    experience: studentAnalysis.categoryScores.experience,
    education: studentAnalysis.categoryScores.education,
    studentStatus: studentAnalysis.studentStatus,
    department: studentAnalysis.department,
  });

  if (studentAnalysis.fairHireScore < 50) {
    throw new Error("Student was unfairly penalized despite strong projects, achievements, and skills!");
  }

  console.log("\n=================================================");
  console.log("TESTING CAREER ROADMAP GENERATION (DETERMINISTIC)");
  console.log("=================================================");

  const ownedSkills = new Set(["c", "python", "data structures", "html", "css", "javascript"]);
  const curriculum = buildDepartmentCurriculum("CSE", "2nd_year", ownedSkills);
  const currentFocus = generateCurrentYearFocus("2nd_year", "CSE", ["Operating Systems", "Computer Networks", "DBMS", "DSA (Trees & Graphs)"]);
  const timePlanning = generateTimePlanning("2nd_year", "CSE", ["Docker", "PostgreSQL"], "Full Stack Engineer");
  const internship = generateInternshipTrack("2nd_year", "CSE");
  const placement = generatePlacementTrack("2nd_year", "CSE");
  const inferredRole = inferCareerDirection("CSE", Array.from(ownedSkills));

  console.log("Generated Curriculum Overview:", {
    yearsCount: curriculum.length,
    year2Status: curriculum.find((y) => y.yearNumber === 2)?.status,
    year1Status: curriculum.find((y) => y.yearNumber === 1)?.status,
    currentYearHeadline: currentFocus.headline,
    priorityTasks: currentFocus.priorityTasks.length,
    internshipReadinessItems: internship.readinessChecklist.length,
    placementCoreSubjects: placement.coreSubjectRevision.length,
    next30DaysTasks: timePlanning.next30Days.length,
    inferredRole: inferredRole.targetRole,
  });

  // Verify all keys are unique
  const allMilestoneIds: string[] = [];
  curriculum.forEach((y) => {
    y.milestones.forEach((m) => allMilestoneIds.push(m.id));
  });
  const uniqueMilestoneIds = new Set(allMilestoneIds);
  if (allMilestoneIds.length !== uniqueMilestoneIds.size) {
    throw new Error("Duplicate milestone IDs detected in yearly curriculum!");
  }

  const allProjectIds: string[] = [];
  curriculum.forEach((y) => {
    y.recommendedProjects.forEach((p) => allProjectIds.push(p.id));
  });
  const uniqueProjectIds = new Set(allProjectIds);
  if (allProjectIds.length !== uniqueProjectIds.size) {
    throw new Error("Duplicate project IDs detected in yearly curriculum!");
  }

  console.log("\n>>> ALL TESTS PASSED WITH 100% SUCCESS! <<<");
}

main().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
