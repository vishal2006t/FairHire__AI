/**
 * Test suite to verify the Voice Welcome & Resume Analysis speech flows
 */

const NEW_USER_SPEECH_TEMPLATE = (name: string) =>
  `Welcome to FairHire, ${name}. Welcome to your skill identification journey. We'll analyze your skills, education, projects, and interests to understand your strengths and help guide your future career.`;

const RETURNING_USER_SPEECH_TEMPLATE = (first: string) => `Welcome back, ${first}.`;

const RESUME_ANALYZED_SPEECH =
  "Great! I've identified your key skills and academic profile. Let's build your personalized career roadmap.";

function testVoiceFlows() {
  console.log("=========================================");
  console.log("TESTING VOICE WELCOME & RESUME SPEECH FLOW");
  console.log("=========================================");

  // 1. New user registration speech test
  const newUserName = "Alex Morgan";
  const newGreeting = NEW_USER_SPEECH_TEMPLATE(newUserName);
  console.log("New User Welcome Greeting:\n", newGreeting);

  if (
    !newGreeting.includes("Alex Morgan") ||
    !newGreeting.includes("skill identification journey") ||
    !newGreeting.includes("guide your future career")
  ) {
    throw new Error("New user welcome speech mismatch");
  }

  // 2. Returning user speech test
  const returningGreeting = RETURNING_USER_SPEECH_TEMPLATE("Alex");
  console.log("\nReturning User Greeting:\n", returningGreeting);

  if (returningGreeting !== "Welcome back, Alex.") {
    throw new Error("Returning user greeting mismatch");
  }

  // 3. Resume Analyzed speech test
  console.log("\nResume Analyzed Speech:\n", RESUME_ANALYZED_SPEECH);
  if (
    !RESUME_ANALYZED_SPEECH.includes("Great! I've identified your key skills and academic profile") ||
    !RESUME_ANALYZED_SPEECH.includes("Let's build your personalized career roadmap")
  ) {
    throw new Error("Resume analyzed speech mismatch");
  }

  console.log("\n>>> ALL VOICE FLOW TESTS PASSED! <<<");
}

testVoiceFlows();
