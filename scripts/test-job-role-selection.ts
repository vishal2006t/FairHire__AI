/**
 * Test suite for Dynamic Job Role Selection & Role Requirement Analysis
 */

import {
  getJobRolesForDepartment,
  analyzeRoleRequirements,
  DEPARTMENT_JOB_ROLES,
} from "../src/services/job-roles/department-roles";

function runRoleSelectionTests() {
  console.log("=================================================");
  console.log("TESTING DEPARTMENT JOB ROLES CONFIGURATION");
  console.log("=================================================");

  const departments = [
    "CSE",
    "IT",
    "AI & DS",
    "AIML",
    "ECE",
    "EEE",
    "Mechanical",
    "Civil",
    "Biotechnology",
    "Chemical",
    "E&I",
  ];

  for (const dept of departments) {
    const roles = getJobRolesForDepartment(dept);
    console.log(`Department: ${dept} (${roles.length} roles available)`);

    // Verify "Other" is always present
    if (!roles.includes("Other")) {
      throw new Error(`Department ${dept} is missing the "Other" role option!`);
    }

    // Verify at least 5 relevant roles
    if (roles.length < 5) {
      throw new Error(`Department ${dept} has too few roles (${roles.length})!`);
    }
  }

  // Check CSE roles specific examples
  const cseRoles = getJobRolesForDepartment("CSE");
  console.log("CSE Roles:", cseRoles);
  const expectedCseRoles = [
    "Software Developer",
    "Full Stack Developer",
    "Frontend Developer",
    "Backend Developer",
    "Java Developer",
    "Python Developer",
    "AI/ML Engineer",
    "Data Analyst",
    "Data Scientist",
    "Cyber Security Analyst",
    "DevOps Engineer",
    "Cloud Engineer",
    "UI/UX Developer",
    "Business Analyst",
    "Other",
  ];

  for (const exp of expectedCseRoles) {
    if (!cseRoles.includes(exp)) {
      throw new Error(`CSE roles list missing expected role: ${exp}`);
    }
  }

  console.log("\n=================================================");
  console.log("TESTING ROLE REQUIREMENT ANALYSIS (SAME RESUME, DIFFERENT ROLES)");
  console.log("=================================================");

  // Candidate with web/frontend skills
  const studentSkills = [
    "HTML",
    "CSS",
    "JavaScript",
    "React",
    "TypeScript",
    "Git",
    "Node.js",
  ];

  // Case 1: Frontend Developer
  const frontendAnalysis = analyzeRoleRequirements({
    candidateSkills: studentSkills,
    department: "CSE",
    selectedJobRole: "Frontend Developer",
    academicStage: "2nd_year",
  });

  console.log("Frontend Developer Analysis:", {
    role: frontendAnalysis.selectedJobRole,
    matchPercentage: `${frontendAnalysis.matchPercentage}%`,
    roleRelevance: frontendAnalysis.roleRelevance,
    matchingSkills: frontendAnalysis.matchingSkills,
    missingSkills: frontendAnalysis.missingSkills,
  });

  if (frontendAnalysis.matchPercentage < 60) {
    throw new Error("Frontend match percentage was lower than expected for web resume!");
  }
  if (!frontendAnalysis.matchingSkills.includes("React") || !frontendAnalysis.matchingSkills.includes("HTML")) {
    throw new Error("React or HTML was not detected in matching skills!");
  }

  // Case 2: Business Analyst with the same resume
  const baAnalysis = analyzeRoleRequirements({
    candidateSkills: studentSkills,
    department: "CSE",
    selectedJobRole: "Business Analyst",
    academicStage: "2nd_year",
  });

  console.log("\nBusiness Analyst Analysis (Same Resume):", {
    role: baAnalysis.selectedJobRole,
    matchPercentage: `${baAnalysis.matchPercentage}%`,
    roleRelevance: baAnalysis.roleRelevance,
    matchingSkills: baAnalysis.matchingSkills,
    missingSkills: baAnalysis.missingSkills,
  });

  // Business Analyst should identify SQL, Excel, Power BI as missing requirements
  if (!baAnalysis.missingSkills.some((s) => s.includes("SQL") || s.includes("Excel") || s.includes("Power BI"))) {
    throw new Error("Business Analyst missing skills did not identify expected BA requirements!");
  }

  // Case 3: Embedded Engineer for ECE department
  const eceSkills = ["Embedded C", "Microcontrollers", "Arduino", "C++", "Circuit Design"];
  const embeddedAnalysis = analyzeRoleRequirements({
    candidateSkills: eceSkills,
    department: "ECE",
    selectedJobRole: "Embedded Engineer",
    academicStage: "2nd_year",
  });

  console.log("\nEmbedded Engineer Analysis (ECE Student):", {
    role: embeddedAnalysis.selectedJobRole,
    matchPercentage: `${embeddedAnalysis.matchPercentage}%`,
    roleRelevance: embeddedAnalysis.roleRelevance,
    matchingSkills: embeddedAnalysis.matchingSkills,
    missingSkills: embeddedAnalysis.missingSkills,
  });

  if (embeddedAnalysis.matchPercentage < 50) {
    throw new Error("Embedded match percentage was lower than expected for ECE resume!");
  }

  // Case 4: Custom "Other" Role input
  const customAnalysis = analyzeRoleRequirements({
    candidateSkills: ["Python", "SQL", "Cloud Architecture", "AWS"],
    department: "CSE",
    selectedJobRole: "Cloud Solutions Architect",
    academicStage: "3rd_year",
  });

  console.log("\nCustom 'Other' Role Analysis (Cloud Solutions Architect):", {
    role: customAnalysis.selectedJobRole,
    matchPercentage: `${customAnalysis.matchPercentage}%`,
    roleRelevance: customAnalysis.roleRelevance,
    matchingSkills: customAnalysis.matchingSkills,
    missingSkills: customAnalysis.missingSkills,
  });

  if (!customAnalysis.selectedJobRole.includes("Cloud Solutions Architect")) {
    throw new Error("Custom role was not preserved!");
  }

  console.log("\n>>> ALL JOB ROLE SELECTION TESTS PASSED WITH 100% SUCCESS! <<<");
}

runRoleSelectionTests();
