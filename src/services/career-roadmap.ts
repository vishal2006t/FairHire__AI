/**
 * Personalized Student Career Roadmap Service
 *
 * Generates comprehensive, department-specific 4-year career roadmaps
 * personalized with the student's actual resume skills, academic stage,
 * projects, and career direction.
 *
 * Deterministic and token-free - zero LLM API dependency.
 */

import { SKILL_TAXONOMY } from "@/constants/skill-taxonomy";
import type { RoadmapStep, RoadmapStepStatus } from "@/db/mongo/models/resume.model";
import {
  AcademicStage,
  getAcademicStageLabel,
  getRoadmapContext,
  detectAcademicStageDetailed,
  detectDepartmentDetailed,
  extractAcademicEvidence,
  type AcademicEvidenceInput,
} from "@/services/academic/academic-year.service";
import { userRepository } from "@/db/repositories/user.repository";
import { connectMongo } from "@/db/mongo/connection";
import { logger } from "@/lib/logger";

export interface ProjectRecommendation {
  id: string;
  title: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  techStack: string[];
  description: string;
  keyLearning: string;
  impact: string;
}

export interface YearCurriculum {
  yearNumber: 1 | 2 | 3 | 4;
  yearLabel: string;
  status: "COMPLETED" | "CURRENT" | "UPCOMING";
  primaryFocus: string;
  milestones: { id: string; title: string; description: string; skills: string[]; duration: string }[];
  recommendedProjects: ProjectRecommendation[];
}

export interface TimePlanning {
  next30Days: { id: string; task: string; category: string }[];
  next3Months: { id: string; milestone: string; target: string }[];
  next6Months: { id: string; goal: string; outcome: string }[];
  currentYearGoals: string[];
  longTermGoal: string;
}

export interface InternshipTrack {
  stageGuidance: string;
  keyActionItems: string[];
  recommendedPlatforms: string[];
  readinessChecklist: { id: string; item: string; done: boolean }[];
}

export interface PlacementTrack {
  stageGuidance: string;
  aptitudePreparation: string[];
  coreSubjectRevision: string[];
  codingPreparation: string[];
  interviewMilestones: string[];
}

export interface StudentCareerRoadmapResult {
  candidateId: string;
  studentName?: string;
  degree: string;
  department: string;
  departmentConfidence: "high" | "medium" | "low" | "none";
  academicStage: AcademicStage;
  stageLabel: string;
  stageReason: string;
  expectedGraduation: number | null;
  targetRole: string;
  isGoalInferred: boolean;
  currentSkillLevel: "Beginner" | "Intermediate" | "Advanced" | "Job Ready";
  strengths: string[];
  skillGaps: string[];
  alreadyKnownSkills: string[];
  recommendedSkills: string[];
  currentYearFocus: {
    yearLabel: string;
    headline: string;
    priorityTasks: { id: string; task: string; priority: number; tag: string }[];
  };
  yearlyCurriculum: YearCurriculum[];
  projects: ProjectRecommendation[];
  internshipTrack: InternshipTrack;
  placementTrack: PlacementTrack;
  timePlanning: TimePlanning;
  steps: RoadmapStep[];
  progress: number;
  roadmapContext: string[];
}

/** Calculate skill gap: skills in required but not in candidate skills */
export function calculateSkillGap(
  candidateSkills: string[],
  requiredSkills: string[]
): string[] {
  const candidateSet = new Set(
    candidateSkills.map((s) => s.toLowerCase().trim())
  );
  const gap = requiredSkills.filter((s) => {
    const skill = s.toLowerCase().trim();
    return (
      !candidateSet.has(skill) &&
      !candidateSet.has(skill.replace(/\.js$/i, "")) &&
      !candidateSkills.some((cs) => cs.toLowerCase().trim() === skill)
    );
  });
  return [...new Set(gap)];
}

/** Infer student's career direction based on department, skills, and projects */
export function inferCareerDirection(
  department: string,
  skills: string[],
  explicitRole?: string | null
): { targetRole: string; isInferred: boolean } {
  if (explicitRole && explicitRole.trim().length > 2 && !/b\.?tech|b\.?e\b|student|unknown/i.test(explicitRole)) {
    return { targetRole: explicitRole.trim(), isInferred: false };
  }

  const sLower = skills.map((s) => s.toLowerCase());
  const dept = (department || "CSE").toUpperCase();

  if (dept === "AI & DS" || dept === "AIML" || dept === "DATA SCIENCE" || sLower.some((s) => /pytorch|tensorflow|scikit|machine learning|deep learning/i.test(s))) {
    return { targetRole: "AI / Data Science Engineer", isInferred: true };
  }
  if (dept === "CYBER SECURITY" || sLower.some((s) => /owasp|burp|wireshark|nmap|penetration|soc/i.test(s))) {
    return { targetRole: "Cyber Security Analyst / Engineer", isInferred: true };
  }
  if (dept === "ECE" || sLower.some((s) => /embedded|microcontroller|arm|arduino|verilog|pcb/i.test(s))) {
    return { targetRole: "Embedded Systems / IoT Engineer", isInferred: true };
  }
  if (dept === "EEE" || sLower.some((s) => /matlab|simulink|power systems|ev|power electronics/i.test(s))) {
    return { targetRole: "Power & EV Systems Engineer", isInferred: true };
  }
  if (dept === "MECHANICAL" || sLower.some((s) => /solidworks|autocad|ansys|cad|catia/i.test(s))) {
    return { targetRole: "Mechanical Design & Simulation Engineer", isInferred: true };
  }
  if (dept === "CIVIL" || sLower.some((s) => /staad|etabs|revit|surveying|civil/i.test(s))) {
    return { targetRole: "Structural & Civil Design Engineer", isInferred: true };
  }
  if (dept === "BIOTECHNOLOGY") {
    return { targetRole: "Bioinformatics / Bio-Process Engineer", isInferred: true };
  }

  // Default tech/CSE track:
  if (sLower.some((s) => /react|next|vue|angular/i.test(s)) && sLower.some((s) => /node|express|django|flask|spring|fastapi/i.test(s))) {
    return { targetRole: "Full Stack Software Engineer", isInferred: true };
  }
  if (sLower.some((s) => /react|html|css|javascript|tailwind/i.test(s))) {
    return { targetRole: "Frontend Developer", isInferred: true };
  }
  if (sLower.some((s) => /node|python|java|sql|postgres|mongodb/i.test(s))) {
    return { targetRole: "Backend & Systems Developer", isInferred: true };
  }

  return { targetRole: "Software Engineer", isInferred: true };
}

/**
 * Determine curriculum stage status based on student's detected academic stage
 */
function getYearStatus(year: 1 | 2 | 3 | 4, stage: AcademicStage): "COMPLETED" | "CURRENT" | "UPCOMING" {
  if (stage === "graduated" || stage === "working_professional") return "COMPLETED";
  if (stage === "1st_year") {
    if (year === 1) return "CURRENT";
    return "UPCOMING";
  }
  if (stage === "2nd_year") {
    if (year < 2) return "COMPLETED";
    if (year === 2) return "CURRENT";
    return "UPCOMING";
  }
  if (stage === "3rd_year") {
    if (year < 3) return "COMPLETED";
    if (year === 3) return "CURRENT";
    return "UPCOMING";
  }
  if (stage === "final_year") {
    if (year < 4) return "COMPLETED";
    return "CURRENT";
  }
  // Unknown default -> Year 2 current
  return year === 2 ? "CURRENT" : year < 2 ? "COMPLETED" : "UPCOMING";
}

/**
 * Build Department-Specific 4-Year Curriculums
 */
export function buildDepartmentCurriculum(
  department: string,
  stage: AcademicStage,
  ownedSkills: Set<string>
): YearCurriculum[] {
  const dept = (department || "CSE").toUpperCase();

  if (dept === "ECE") {
    return [
      {
        yearNumber: 1,
        yearLabel: "Year 1 - Electronics & Code Foundations",
        status: getYearStatus(1, stage),
        primaryFocus: "Circuit Theory, Engineering Math, C/C++ Programming & Arduino Basics",
        milestones: [
          { id: "ece-y1-m1", title: "C & C++ Programming", description: "Pointers, memory management, and structured embedded coding", skills: ["c", "c++", "data structures"], duration: "6-8 weeks" },
          { id: "ece-y1-m2", title: "Basic Electronics & Digital Logic", description: "Diodes, transistors, logic gates, and Boolean algebra", skills: ["digital electronics", "circuit analysis"], duration: "6 weeks" },
          { id: "ece-y1-m3", title: "Microcontroller Intro", description: "Arduino programming, sensors, and actuator interfacing", skills: ["arduino", "git"], duration: "4 weeks" },
        ],
        recommendedProjects: [
          { id: "ece-p1", title: "Smart Home Automation System", difficulty: "Beginner", techStack: ["Arduino", "C++", "Sensors", "Bluetooth"], description: "Control appliances via smartphone using Arduino and relay modules.", keyLearning: "Hardware interfacing and serial communication.", impact: "Hands-on electronics foundation." },
          { id: "ece-p2", title: "Digital Clock with Alarm & Temperature", difficulty: "Beginner", techStack: ["C", "Digital Logic", "Seven-Segment Display"], description: "Microcontroller-based real-time clock with temperature monitoring.", keyLearning: "Timers, interrupts, and I2C protocol.", impact: "Core embedded basics." },
        ],
      },
      {
        yearNumber: 2,
        yearLabel: "Year 2 - Embedded Systems & Hardware Design",
        status: getYearStatus(2, stage),
        primaryFocus: "Microcontrollers (ARM/STM32), Signals & Systems, PCB Design & IoT",
        milestones: [
          { id: "ece-y2-m1", title: "Embedded C & ARM Microcontrollers", description: "STM32 architecture, GPIO, UART, SPI, I2C, and timers", skills: ["embedded c", "arm", "stm32", "microcontrollers"], duration: "8 weeks" },
          { id: "ece-y2-m2", title: "PCB Design & Prototyping", description: "Schematic design and routing with KiCAD or Eagle", skills: ["kicad", "pcb design", "hardware design"], duration: "6 weeks" },
          { id: "ece-y2-m3", title: "IoT Protocols & Networking", description: "MQTT, HTTP, ESP32, and cloud telemetry interfacing", skills: ["iot", "esp32", "mqtt"], duration: "6 weeks" },
        ],
        recommendedProjects: [
          { id: "ece-p3", title: "Industrial IoT Telemetry Node", difficulty: "Intermediate", techStack: ["ESP32", "Embedded C", "MQTT", "AWS IoT"], description: "Battery-powered telemetry node logging vibration and temperature to cloud.", keyLearning: "Low power modes, MQTT protocol, and hardware debugging.", impact: "Proof of practical IoT integration." },
          { id: "ece-p4", title: "Custom STM32 Motor Controller PCB", difficulty: "Intermediate", techStack: ["KiCAD", "STM32", "Embedded C"], description: "Design a custom PCB with BLDC motor control circuits and firmware.", keyLearning: "PCB routing, power dissipation, and firmware testing.", impact: "High-value core hardware portfolio project." },
        ],
      },
      {
        yearNumber: 3,
        yearLabel: "Year 3 - Advanced Embedded, VLSI & Communication",
        status: getYearStatus(3, stage),
        primaryFocus: "RTOS, VLSI (Verilog), Wireless Communications & Core Internships",
        milestones: [
          { id: "ece-y3-m1", title: "Real-Time Operating Systems (RTOS)", description: "FreeRTOS task scheduling, semaphores, queues, and memory safety", skills: ["freertos", "rtos", "embedded linux"], duration: "8 weeks" },
          { id: "ece-y3-m2", title: "VLSI Design & Verilog HDL", description: "FPGA programming, digital design, and simulation in ModelSim", skills: ["verilog", "vlsi", "fpga"], duration: "8 weeks" },
          { id: "ece-y3-m3", title: "Wireless & RF Communication", description: "5G fundamentals, Zigbee, LoRaWAN, and antenna basics", skills: ["lorawan", "wireless communication"], duration: "4 weeks" },
        ],
        recommendedProjects: [
          { id: "ece-p5", title: "FreeRTOS Autonomous Rover Firmware", difficulty: "Advanced", techStack: ["FreeRTOS", "STM32", "C++", "Sensors"], description: "Multi-threaded flight/rover firmware with sensor fusion and obstacle avoidance.", keyLearning: "RTOS task priorities, thread synchronization, and real-time constraints.", impact: "Qualifies for top embedded firmware roles." },
          { id: "ece-p6", title: "FPGA-Based Hardware AES Accelerator", difficulty: "Advanced", techStack: ["Verilog", "FPGA", "Xilinx Vivado"], description: "Synthesize and test hardware encryption block on FPGA board.", keyLearning: "Digital pipeline design and hardware timing closure.", impact: "VLSI / Semiconductor industry benchmark." },
        ],
      },
      {
        yearNumber: 4,
        yearLabel: "Year 4 - Core Placement & Capstone Engineering",
        status: getYearStatus(4, stage),
        primaryFocus: "Core ECE Placement Prep, Aptitude, Mock Interviews & Industry Capstone",
        milestones: [
          { id: "ece-y4-m1", title: "Core Technical & Aptitude Revision", description: "Digital design, Microprocessors, C debugging, and quantitative aptitude", skills: ["aptitude", "technical interviews", "hardware debugging"], duration: "6 weeks" },
          { id: "ece-y4-m2", title: "Capstone Hardware/Firmware System", description: "Complete end-to-end industrial embedded prototype", skills: ["system integration", "testing"], duration: "8 weeks" },
          { id: "ece-y4-m3", title: "Resume & Placement Drives", description: "Portfolio polishing, GitHub documentation, and semiconductor/embedded company drives", skills: ["interview preparation", "portfolio"], duration: "4 weeks" },
        ],
        recommendedProjects: [
          { id: "ece-p7", title: "Edge AI Vision Inspection Device", difficulty: "Advanced", techStack: ["Embedded Linux", "Raspberry Pi / Jetson", "OpenCV", "C++"], description: "Real-time edge defect detection camera running on embedded hardware.", keyLearning: "Model quantization, hardware acceleration, and camera pipelines.", impact: "Outstanding final year engineering showcase." },
        ],
      },
    ];
  }

  if (dept === "MECHANICAL") {
    return [
      {
        yearNumber: 1,
        yearLabel: "Year 1 - Mechanical Engineering Foundations",
        status: getYearStatus(1, stage),
        primaryFocus: "Engineering Mechanics, Material Science, AutoCAD 2D & Technical Drawing",
        milestones: [
          { id: "mech-y1-m1", title: "Engineering Mechanics & Graphics", description: "Statics, dynamics, orthographic projections, and isometric views", skills: ["engineering mechanics", "technical drawing"], duration: "8 weeks" },
          { id: "mech-y1-m2", title: "AutoCAD 2D Drafting", description: "Geometric dimensioning, tolerancing, and machine drawing standards", skills: ["autocad", "gd&t"], duration: "6 weeks" },
          { id: "mech-y1-m3", title: "Programming for Engineers", description: "Python / MATLAB basics for numerical equations", skills: ["python", "matlab"], duration: "4 weeks" },
        ],
        recommendedProjects: [
          { id: "mech-p1", title: "Comprehensive Mechanical Assembly Drafting", difficulty: "Beginner", techStack: ["AutoCAD", "GD&T"], description: "Complete 2D machine blueprint of a multi-gear reducer box.", keyLearning: "Industry drafting standards and tolerance allocation.", impact: "Essential design portfolio foundation." },
        ],
      },
      {
        yearNumber: 2,
        yearLabel: "Year 2 - 3D CAD Modeling & Manufacturing",
        status: getYearStatus(2, stage),
        primaryFocus: "SolidWorks / Fusion 360, Strength of Materials, Thermodynamics & Manufacturing",
        milestones: [
          { id: "mech-y2-m1", title: "Parametric 3D CAD Modeling", description: "Part design, sheet metal, surface modeling, and assembly in SolidWorks", skills: ["solidworks", "cad", "fusion 360"], duration: "8 weeks" },
          { id: "mech-y2-m2", title: "Strength of Materials & Machine Design", description: "Stress-strain analysis, shafts, bearings, and fatigue failure", skills: ["machine design", "strength of materials"], duration: "8 weeks" },
          { id: "mech-y2-m3", title: "Manufacturing Processes", description: "CNC machining, casting, welding, and 3D printing technologies", skills: ["manufacturing", "3d printing", "cnc"], duration: "4 weeks" },
        ],
        recommendedProjects: [
          { id: "mech-p2", title: "Parametric Quadcopter Chassis in SolidWorks", difficulty: "Intermediate", techStack: ["SolidWorks", "Sheet Metal", "3D Printing"], description: "Complete drone airframe optimized for strength-to-weight ratio.", keyLearning: "Parametric modeling, motion analysis, and assembly mates.", impact: "Demonstrates production-ready 3D CAD ability." },
          { id: "mech-p3", title: "Automated Gearbox Design & Stress Simulation", difficulty: "Intermediate", techStack: ["SolidWorks Simulation", "Machine Design"], description: "Two-stage planetary gearbox with finite stress analysis.", keyLearning: "Gear calculations, bearing selection, and stress distribution.", impact: "High-value core design portfolio piece." },
        ],
      },
      {
        yearNumber: 3,
        yearLabel: "Year 3 - CAE Simulation & Industrial Internships",
        status: getYearStatus(3, stage),
        primaryFocus: "FEA (ANSYS), CFD Analysis, Robotics / Mechatronics & Core Internships",
        milestones: [
          { id: "mech-y3-m1", title: "Finite Element Analysis (ANSYS Structural)", description: "Meshing, boundary conditions, static structural & modal analysis", skills: ["ansys", "fea", "simulation"], duration: "8 weeks" },
          { id: "mech-y3-m2", title: "Computational Fluid Dynamics (CFD)", description: "Flow simulation, heat transfer, and aerodynamic analysis", skills: ["cfd", "ansys fluent", "fluid dynamics"], duration: "8 weeks" },
          { id: "mech-y3-m3", title: "Mechatronics & Core Internship", description: "Sensors, actuators, PLC basics, and industrial plant internship", skills: ["mechatronics", "robotics", "plc"], duration: "6 weeks" },
        ],
        recommendedProjects: [
          { id: "mech-p4", title: "Automotive Brake Disc Thermal-Structural FEA", difficulty: "Advanced", techStack: ["ANSYS Workbench", "SolidWorks"], description: "Coupled thermal-mechanical stress analysis of ventilated disc brakes.", keyLearning: "Thermal dissipation, contact mechanics, and meshing optimization.", impact: "Automotive tier-1 benchmark project." },
          { id: "mech-p5", title: "Aerodynamic Drag Simulation of EV Body", difficulty: "Advanced", techStack: ["ANSYS Fluent", "CFD"], description: "CFD analysis to minimize drag coefficient and turbulence on EV shell.", keyLearning: "Navier-Stokes solvers, boundary layer physics, and drag reduction.", impact: "EV and aerospace industry highlight." },
        ],
      },
      {
        yearNumber: 4,
        yearLabel: "Year 4 - Core Placement & Capstone Engineering",
        status: getYearStatus(4, stage),
        primaryFocus: "Mechanical Core Placement Prep, GD&T Revision, Aptitude & Capstone",
        milestones: [
          { id: "mech-y4-m1", title: "Core Technical & Aptitude Revision", description: "Thermodynamics, mechanics, manufacturing, and general aptitude", skills: ["technical revision", "aptitude", "interview prep"], duration: "6 weeks" },
          { id: "mech-y4-m2", title: "Capstone Engineering Project", description: "Design, fabricate, and test a working mechanical system", skills: ["project management", "prototyping"], duration: "8 weeks" },
          { id: "mech-y4-m3", title: "Placement Drives & Portfolio Defense", description: "CAD portfolio presentation, technical interviews, and manufacturing applications", skills: ["resume optimization", "portfolio"], duration: "4 weeks" },
        ],
        recommendedProjects: [
          { id: "mech-p6", title: "Autonomous Robotic Sorting Arm with Vision", difficulty: "Advanced", techStack: ["SolidWorks", "ROS", "Python", "Sensors"], description: "6-DOF robotic manipulator with inverse kinematics and camera sorting.", keyLearning: "Robotics kinematics, actuator sizing, and embedded integration.", impact: "Industry 4.0 standout capstone." },
        ],
      },
    ];
  }

  if (dept === "AI & DS" || dept === "AIML" || dept === "DATA SCIENCE") {
    return [
      {
        yearNumber: 1,
        yearLabel: "Year 1 - Math & Python Fundamentals",
        status: getYearStatus(1, stage),
        primaryFocus: "Python Programming, Linear Algebra, Statistics, Git & Data Structures",
        milestones: [
          { id: "ai-y1-m1", title: "Python for Data Science Mastery", description: "OOP, data structures, functional programming, and clean coding in Python", skills: ["python", "git", "data structures"], duration: "6-8 weeks" },
          { id: "ai-y1-m2", title: "Linear Algebra & Probability", description: "Matrix math, vectors, eigenvalues, Bayes theorem, and distributions", skills: ["statistics", "linear algebra", "math"], duration: "6 weeks" },
          { id: "ai-y1-m3", title: "Exploratory Data Analysis", description: "Data wrangling with NumPy, Pandas, Matplotlib, and Seaborn", skills: ["pandas", "numpy", "matplotlib", "seaborn"], duration: "6 weeks" },
        ],
        recommendedProjects: [
          { id: "ai-p1", title: "Global Economic & Climate EDA Dashboard", difficulty: "Beginner", techStack: ["Python", "Pandas", "Plotly", "Streamlit"], description: "Interactive data visualization dashboard analyzing multi-year global indicators.", keyLearning: "Data cleaning, aggregations, and interactive charting.", impact: "Visual proof of exploratory data analysis proficiency." },
        ],
      },
      {
        yearNumber: 2,
        yearLabel: "Year 2 - Machine Learning & Data Engineering",
        status: getYearStatus(2, stage),
        primaryFocus: "Scikit-Learn, SQL, Feature Engineering, Kaggle Competitions & ML Projects",
        milestones: [
          { id: "ai-y2-m1", title: "Classical Machine Learning", description: "Regression, Classification, SVM, Random Forests, XGBoost, and evaluation metrics", skills: ["machine learning", "scikit-learn", "xgboost"], duration: "8 weeks" },
          { id: "ai-y2-m2", title: "Advanced SQL & Data Modeling", description: "Window functions, CTEs, indexing, and schema design for analytics", skills: ["sql", "postgresql", "data modeling"], duration: "6 weeks" },
          { id: "ai-y2-m3", title: "Feature Engineering & Kaggle Competitions", description: "Imputation, encoding, scaling, dimensionality reduction, and competitive modeling", skills: ["feature engineering", "kaggle"], duration: "6 weeks" },
        ],
        recommendedProjects: [
          { id: "ai-p2", title: "Customer Churn Prediction & Explainability Pipeline", difficulty: "Intermediate", techStack: ["Python", "Scikit-Learn", "SHAP", "FastAPI"], description: "End-to-end ML classification pipeline with model explainability and API endpoint.", keyLearning: "Feature importance, model metrics (ROC-AUC, F1), and API deployment.", impact: "Real-world commercial ML project." },
          { id: "ai-p3", title: "Automated Real Estate Valuation Engine", difficulty: "Intermediate", techStack: ["Python", "XGBoost", "PostgreSQL", "Streamlit"], description: "Regression system with spatial feature engineering and interactive valuation map.", keyLearning: "Hyperparameter tuning, cross-validation, and database integration.", impact: "Full-stack predictive modeling proof." },
        ],
      },
      {
        yearNumber: 3,
        yearLabel: "Year 3 - Deep Learning, NLP, LLMs & MLOps",
        status: getYearStatus(3, stage),
        primaryFocus: "PyTorch, Transformers, Computer Vision / NLP, MLOps (Docker, CI/CD) & Internships",
        milestones: [
          { id: "ai-y3-m1", title: "Deep Learning with PyTorch", description: "Neural networks, backpropagation, CNNs, and computer vision architectures", skills: ["pytorch", "deep learning", "computer vision"], duration: "8 weeks" },
          { id: "ai-y3-m2", title: "Transformers, NLP & RAG Systems", description: "BERT, GPT, Hugging Face, vector databases, and Retrieval-Augmented Generation", skills: ["nlp", "transformers", "llms", "langchain"], duration: "8 weeks" },
          { id: "ai-y3-m3", title: "MLOps & Model Deployment", description: "Dockerizing models, FastAPI, MLflow tracking, and cloud deployment", skills: ["docker", "fastapi", "mlops", "ci/cd"], duration: "6 weeks" },
        ],
        recommendedProjects: [
          { id: "ai-p4", title: "Enterprise RAG Assistant with Vector Search", difficulty: "Advanced", techStack: ["PyTorch", "HuggingFace", "LangChain", "Qdrant", "FastAPI"], description: "Document intelligence system answering questions with citations over corporate PDF datasets.", keyLearning: "Chunking, vector embeddings, re-ranking, and hallucination reduction.", impact: "High-demand GenAI & LLM engineering qualification." },
          { id: "ai-p5", title: "Real-time Medical Image Segmentation Model", difficulty: "Advanced", techStack: ["PyTorch", "U-Net", "TorchVision", "Docker"], description: "Semantic segmentation of medical scans with Dice loss optimization and containerized inference.", keyLearning: "Custom PyTorch datasets, data augmentation, and GPU inference optimization.", impact: "Top-tier AI research/industry benchmark." },
        ],
      },
      {
        yearNumber: 4,
        yearLabel: "Year 4 - AI Placement Prep & Production Capstone",
        status: getYearStatus(4, stage),
        primaryFocus: "AI/ML Placement Prep, ML System Design, Python DSA & AI Job Drives",
        milestones: [
          { id: "ai-y4-m1", title: "DSA in Python & Coding Rounds", description: "LeetCode medium/hard problem solving in Python, complexity analysis", skills: ["dsa", "python algorithms", "problem solving"], duration: "6 weeks" },
          { id: "ai-y4-m2", title: "Machine Learning System Design", description: "Recommendation engines, search ranking, real-time feature stores, and scalability", skills: ["system design", "ml system design"], duration: "6 weeks" },
          { id: "ai-y4-m3", title: "Portfolio Polish & Placement Drives", description: "GitHub repos, arXiv/Kaggle profiles, mock interviews, and AI company applications", skills: ["resume optimization", "mock interviews"], duration: "4 weeks" },
        ],
        recommendedProjects: [
          { id: "ai-p6", title: "Large-Scale Recommendation Engine with Real-Time Serving", difficulty: "Advanced", techStack: ["PyTorch", "Redis", "Kafka", "FastAPI", "Docker"], description: "Two-tower neural recommendation system processing real-time streaming user actions.", keyLearning: "Distributed inference, approximate nearest neighbors, and low-latency serving.", impact: "Outstanding enterprise AI capstone." },
        ],
      },
    ];
  }

  if (dept === "CYBER SECURITY") {
    return [
      {
        yearNumber: 1,
        yearLabel: "Year 1 - Networks & Security Foundations",
        status: getYearStatus(1, stage),
        primaryFocus: "Networking Protocols (TCP/IP, OSI), Linux Administration & Python Scripting",
        milestones: [
          { id: "cyber-y1-m1", title: "Computer Networks & Packet Analysis", description: "TCP/IP, UDP, DNS, HTTP/S, subnetting, and packet capture with Wireshark", skills: ["networking", "tcp/ip", "wireshark"], duration: "8 weeks" },
          { id: "cyber-y1-m2", title: "Linux Systems Administration & Bash", description: "Permissions, process management, shell scripting, and security auditing", skills: ["linux", "bash", "git"], duration: "6 weeks" },
          { id: "cyber-y1-m3", title: "Python for Cybersecurity Scripting", description: "Port scanners, socket programming, and automated web scrapers", skills: ["python", "socket programming"], duration: "6 weeks" },
        ],
        recommendedProjects: [
          { id: "cyber-p1", title: "Multi-Threaded Network Port Scanner & Banner Grabber", difficulty: "Beginner", techStack: ["Python", "Sockets", "Linux"], description: "CLI tool scanning network ranges, identifying open ports and server services.", keyLearning: "TCP handshakes, sockets, and concurrent scanning.", impact: "Foundational cybersecurity tool building." },
        ],
      },
      {
        yearNumber: 2,
        yearLabel: "Year 2 - Web Security, Cryptography & CTFs",
        status: getYearStatus(2, stage),
        primaryFocus: "OWASP Top 10, Burp Suite, Cryptography, CTFs (TryHackMe) & Security Tools",
        milestones: [
          { id: "cyber-y2-m1", title: "Web Application Security & OWASP Top 10", description: "SQLi, XSS, CSRF, SSRF, IDOR, and authentication bypasses with Burp Suite", skills: ["web security", "owasp", "burp suite", "sql injection"], duration: "8 weeks" },
          { id: "cyber-y2-m2", title: "Cryptography & PKI Fundamentals", description: "Symmetric/Asymmetric encryption, hashing, RSA, AES, and TLS handshakes", skills: ["cryptography", "pki", "tls"], duration: "6 weeks" },
          { id: "cyber-y2-m3", title: "Hands-on CTF Practice", description: "Solve 50+ rooms on TryHackMe / HackTheBox focusing on Linux and Web", skills: ["ctf", "tryhackme", "nmap"], duration: "6 weeks" },
        ],
        recommendedProjects: [
          { id: "cyber-p2", title: "Automated Web Vulnerability Scanner", difficulty: "Intermediate", techStack: ["Python", "Requests", "BeautifulSoup", "OWASP"], description: "Tool checking target endpoints for SQL injection, missing security headers, and XSS.", keyLearning: "HTTP request tampering, payload crafting, and automated scanning.", impact: "Strong proof of practical web security skills." },
          { id: "cyber-p3", title: "Custom Encrypted File Transfer Protocol with RSA/AES", difficulty: "Intermediate", techStack: ["Python", "Cryptography", "Sockets"], description: "Client-server tool encrypting files in transit using hybrid RSA/AES ciphers.", keyLearning: "Public-key exchange, AES-GCM encryption, and HMAC integrity checks.", impact: "Demonstrates practical cryptographic architecture." },
        ],
      },
      {
        yearNumber: 3,
        yearLabel: "Year 3 - SOC Analysis, VAPT & Threat Intel",
        status: getYearStatus(3, stage),
        primaryFocus: "SOC (SIEM/Wazuh), VAPT Methodology, Cloud Security & Security Internships",
        milestones: [
          { id: "cyber-y3-m1", title: "SOC Operations & SIEM Log Analysis", description: "Log parsing, correlation rules, Splunk/Wazuh, and incident response workflows", skills: ["siem", "splunk", "wazuh", "soc analysis"], duration: "8 weeks" },
          { id: "cyber-y3-m2", title: "Vulnerability Assessment & Penetration Testing", description: "Network exploitation, Metasploit, privilege escalation, and formal VAPT reports", skills: ["vapt", "metasploit", "penetration testing"], duration: "8 weeks" },
          { id: "cyber-y3-m3", title: "Cloud Security Basics & Certifications", description: "AWS/Azure IAM, security groups, and Security+ / CEH syllabus coverage", skills: ["cloud security", "aws", "security+"], duration: "6 weeks" },
        ],
        recommendedProjects: [
          { id: "cyber-p4", title: "Home Lab SIEM & Intrusion Detection System", difficulty: "Advanced", techStack: ["Wazuh", "Suricata", "Linux", "VirtualBox"], description: "Deploy virtualized enterprise SIEM monitoring mock cyber attacks and generating alerts.", keyLearning: "Log analysis, intrusion detection rules, and incident remediation.", impact: "Directly qualifies for junior SOC Analyst positions." },
          { id: "cyber-p5", title: "Full-Scope VAPT Report on Vulnerable Enterprise Lab", difficulty: "Advanced", techStack: ["Metasploit", "Nmap", "Burp Suite Pro", "Linux"], description: "Comprehensive penetration test against multi-server lab with executive report.", keyLearning: "Privilege escalation, lateral movement, and professional documentation.", impact: "High-value penetration testing showcase." },
        ],
      },
      {
        yearNumber: 4,
        yearLabel: "Year 4 - Placement Prep & Advanced Security Defense",
        status: getYearStatus(4, stage),
        primaryFocus: "Security Interviews Prep, Threat Modeling, Aptitude & Security Job Drives",
        milestones: [
          { id: "cyber-y4-m1", title: "Security Technical Interview Drills", description: "Scenario-based incident analysis, networking drills, and coding/scripting tests", skills: ["interview preparation", "aptitude", "threat modeling"], duration: "6 weeks" },
          { id: "cyber-y4-m2", title: "Capstone Security Architecture", description: "Design a zero-trust architecture or automated security orchestration pipeline", skills: ["zero trust", "soar", "security architecture"], duration: "8 weeks" },
          { id: "cyber-y4-m3", title: "Security Placement Drives & Certifications", description: "Resume optimization, certification badges, and cybersecurity company drives", skills: ["resume optimization", "portfolio"], duration: "4 weeks" },
        ],
        recommendedProjects: [
          { id: "cyber-p6", title: "Automated SOAR Incident Response Playbook", difficulty: "Advanced", techStack: ["Python", "Shuffle SOAR", "TheHive", "Cortex"], description: "Automated pipeline parsing phishing alerts, checking threat intelligence, and blocking IPs.", keyLearning: "Security orchestration, REST APIs, and automated threat containment.", impact: "Enterprise-grade SOC automation capstone." },
        ],
      },
    ];
  }

  // Default: CSE & IT
  return [
    {
      yearNumber: 1,
      yearLabel: "Year 1 - Programming Fundamentals & CS Basics",
      status: getYearStatus(1, stage),
      primaryFocus: "Programming (C / Java / Python), Git/GitHub, HTML/CSS & Basic Problem Solving",
      milestones: [
        { id: "cse-y1-m1", title: "Master Core Programming Language", description: "Control flow, functions, OOP concepts, memory, and clean code in Java or Python", skills: ["java", "python", "c", "git"], duration: "6-8 weeks" },
        { id: "cse-y1-m2", title: "Basic Data Structures & Logic", description: "Arrays, strings, math algorithms, time & space complexity analysis", skills: ["data structures", "algorithms", "problem solving"], duration: "6 weeks" },
        { id: "cse-y1-m3", title: "Web Foundations & Version Control", description: "HTML5, modern CSS, Git commands, and building a GitHub portfolio", skills: ["html", "css", "github"], duration: "4 weeks" },
      ],
      recommendedProjects: [
        { id: "cse-p1", title: "Interactive Portfolio Website", difficulty: "Beginner", techStack: ["HTML5", "CSS3", "JavaScript", "GitHub Pages"], description: "Responsive portfolio highlighting your technical projects, resume, and contact forms.", keyLearning: "Semantic HTML, responsive CSS grid/flexbox, and Git hosting.", impact: "Establishes your digital developer presence." },
        { id: "cse-p2", title: "Student Record Management CLI", difficulty: "Beginner", techStack: ["Java / Python", "File I/O", "Data Structures"], description: "Command-line app performing CRUD operations, search, and sorting over records.", keyLearning: "Object-oriented design, error handling, and file persistence.", impact: "Solidifies core programming fundamentals." },
      ],
    },
    {
      yearNumber: 2,
      yearLabel: "Year 2 - Core DSA, Databases & Full-Stack Development",
      status: getYearStatus(2, stage),
      primaryFocus: "DSA (Trees, Graphs, Sorting), OOP, DBMS & SQL, Web Development & Internship Prep",
      milestones: [
        { id: "cse-y2-m1", title: "Data Structures & Algorithms in Depth", description: "Linked lists, stacks, queues, trees, graphs, sorting, and recursion (150+ LeetCode problems)", skills: ["dsa", "trees", "graphs", "recursion"], duration: "10 weeks" },
        { id: "cse-y2-m2", title: "Database Management & SQL", description: "Schema design, normalization, complex joins, indexing, and transactions in PostgreSQL / MySQL", skills: ["sql", "postgresql", "dbms", "mongodb"], duration: "6 weeks" },
        { id: "cse-y2-m3", title: "Modern Web & API Development", description: "Building REST APIs with Node.js/Express or Python FastAPI and frontend with React", skills: ["javascript", "typescript", "react", "node.js", "rest api"], duration: "8 weeks" },
        { id: "cse-y2-m4", title: "Hackathons & Internship Preparation", description: "Collaborative project building, resume drafting, and applying to beginner internships", skills: ["hackathons", "collaboration", "internship prep"], duration: "4 weeks" },
      ],
      recommendedProjects: [
        { id: "cse-p3", title: "Full-Stack Job Board & Application Portal", difficulty: "Intermediate", techStack: ["React / Next.js", "Node.js / Express", "PostgreSQL / MongoDB", "Tailwind CSS"], description: "Production-ready job portal with candidate authentication, job filters, resume upload, and recruiter dashboards.", keyLearning: "Relational schema design, JWT authentication, RESTful APIs, and state management.", impact: "Standout 2nd-year project proving full-stack competence." },
        { id: "cse-p4", title: "Collaborative Task & Sprint Manager", difficulty: "Intermediate", techStack: ["TypeScript", "React", "Node.js", "WebSockets"], description: "Trello-like kanban board with real-time board updates across users.", keyLearning: "WebSockets, drag-and-drop UI, and API rate limiting.", impact: "Demonstrates advanced frontend and real-time backend architecture." },
      ],
    },
    {
      yearNumber: 3,
      yearLabel: "Year 3 - Advanced Systems, Cloud & Core Internships",
      status: getYearStatus(3, stage),
      primaryFocus: "Advanced DSA, System Design Basics, Cloud (AWS/Docker), Open Source & Internships",
      milestones: [
        { id: "cse-y3-m1", title: "Advanced DSA & Competitive Problem Solving", description: "Dynamic programming, greedy algorithms, tries, segment trees, and graph algorithms", skills: ["dynamic programming", "advanced dsa", "leetcode"], duration: "8 weeks" },
        { id: "cse-y3-m2", title: "System Design & Architecture Basics", description: "Load balancers, caching (Redis), database sharding, microservices, and message queues", skills: ["system design", "redis", "microservices", "caching"], duration: "6 weeks" },
        { id: "cse-y3-m3", title: "Cloud & DevOps Fundamentals", description: "Containerization with Docker, CI/CD pipelines (GitHub Actions), and AWS/GCP deployment", skills: ["docker", "ci/cd", "aws", "cloud"], duration: "6 weeks" },
        { id: "cse-y3-m4", title: "Open Source & Summer Internship", description: "Contributing to established open source repositories and completing industry internships", skills: ["open source", "internship"], duration: "8 weeks" },
      ],
      recommendedProjects: [
        { id: "cse-p5", title: "High-Throughput URL Shortener & Analytics System", difficulty: "Advanced", techStack: ["Node.js / Go", "Redis", "PostgreSQL", "Docker", "AWS"], description: "Scalable service handling 10k requests/sec with Redis caching, rate limiting, and click analytics.", keyLearning: "System design, cache invalidation, database indexing, and performance benchmarking.", impact: "High-yield system design portfolio piece for tier-1 interviews." },
        { id: "cse-p6", title: "Real-Time Distributed Chat & File Sharing Engine", difficulty: "Advanced", techStack: ["TypeScript", "Next.js", "PostgreSQL", "Socket.io", "AWS S3", "Docker"], description: "End-to-end multi-room communication platform with cloud file attachments and offline queues.", keyLearning: "Distributed state, S3 presigned URLs, and containerized deployment.", impact: "Validates enterprise full-stack engineering skills." },
      ],
    },
    {
      yearNumber: 4,
      yearLabel: "Year 4 - Placement Preparation & Capstone Showcase",
      status: getYearStatus(4, stage),
      primaryFocus: "Campus Placements, DSA Revision, Aptitude, Core CS (OS/DBMS/CN), Mock Interviews & Job Drives",
      milestones: [
        { id: "cse-y4-m1", title: "Intensive DSA Revision & Mock Coding Tests", description: "Daily timed LeetCode contests, company-specific question sets, and speed problem solving", skills: ["dsa revision", "coding tests", "speed coding"], duration: "6 weeks" },
        { id: "cse-y4-m2", title: "Core CS Subjects Mastery", description: "Operating Systems (threads, deadlocks, paging), DBMS, Computer Networks, and OOPS", skills: ["operating systems", "dbms", "computer networks", "oops"], duration: "6 weeks" },
        { id: "cse-y4-m3", title: "Aptitude & Behavioral Preparation", description: "Quantitative aptitude, logical reasoning, and STAR method behavioral interview drills", skills: ["aptitude", "mock interviews", "behavioral"], duration: "4 weeks" },
        { id: "cse-y4-m4", title: "Final Year Capstone Project & Applications", description: "Architect, document, and deploy production-grade capstone and execute active job drive strategy", skills: ["capstone project", "resume optimization", "job applications"], duration: "8 weeks" },
      ],
      recommendedProjects: [
        { id: "cse-p7", title: "Production AI-Powered SaaS Capstone", difficulty: "Advanced", techStack: ["Next.js 15", "TypeScript", "FastAPI / Node", "PostgreSQL", "Docker", "Stripe", "CI/CD"], description: "Full-fledged commercial application with subscriptions, queue workers, AI workflows, and metrics.", keyLearning: "End-to-end production architecture, security hardening, monitoring, and scale.", impact: "Maximum placement impact capstone." },
      ],
    },
  ];
}

/**
 * Generate Current Year Spotlight Tasks
 */
export function generateCurrentYearFocus(
  stage: AcademicStage,
  department: string,
  skillGaps: string[]
): {
  yearLabel: string;
  headline: string;
  priorityTasks: { id: string; task: string; priority: number; tag: string }[];
} {
  const dept = (department || "CSE").toUpperCase();

  if (stage === "1st_year") {
    return {
      yearLabel: "1st Year Focus - Foundation & Code Mastery",
      headline: "Master programming fundamentals, build your first mini-projects, and establish your GitHub habit.",
      priorityTasks: [
        { id: "f-1", task: `Master core programming language fundamentals (${dept === "ECE" ? "C / C++" : dept === "MECHANICAL" || dept === "CIVIL" ? "AutoCAD & Python" : "Java or Python"})`, priority: 1, tag: "Code" },
        { id: "f-2", task: "Learn basic Data Structures (Arrays, Strings, Hash Maps) and solve 50 beginner problems", priority: 2, tag: "DSA" },
        { id: "f-3", task: "Learn Git & GitHub; push every code exercise and mini-project regularly", priority: 3, tag: "Git" },
        { id: "f-4", task: "Build 2 small portfolio mini-projects to demonstrate hands-on application", priority: 4, tag: "Project" },
        { id: "f-5", task: "Maintain high academic GPA in core mathematics and engineering sciences", priority: 5, tag: "Academic" },
      ],
    };
  }

  if (stage === "2nd_year") {
    return {
      yearLabel: "2nd Year Focus - Core Skills & Internship Readiness",
      headline: "Accelerate DSA practice, master database systems, build full-stack/core projects, and prepare for your first internship.",
      priorityTasks: [
        { id: "f-1", task: "Master Core DSA (Trees, Graphs, Recursion, Sorting) — solve 100+ standard problems", priority: 1, tag: "DSA" },
        { id: "f-2", task: "Learn Database Management (SQL, relational modeling, indexes, and queries)", priority: 2, tag: "Database" },
        { id: "f-3", task: dept === "ECE" ? "Build Embedded C & Microcontroller (STM32/ESP32) projects" : dept === "MECHANICAL" ? "Complete 3D SolidWorks modeling & simulation projects" : "Learn Web Development & REST APIs (JavaScript/TypeScript + Node/React)", priority: 3, tag: "Development" },
        { id: "f-4", task: "Build 2 substantial portfolio projects with clean README and live demos", priority: 4, tag: "Projects" },
        { id: "f-5", task: "Participate in college/online hackathons to gain team building and fast prototyping experience", priority: 5, tag: "Hackathon" },
        { id: "f-6", task: "Draft an ATS-friendly resume and begin applying for summer internships", priority: 6, tag: "Internship" },
      ],
    };
  }

  if (stage === "3rd_year") {
    return {
      yearLabel: "3rd Year Focus - Advanced Systems & Core Internships",
      headline: "Deepen advanced problem solving, master system design basics, land high-impact internships, and prepare for placement season.",
      priorityTasks: [
        { id: "f-1", task: "Practice Advanced DSA (Dynamic Programming, Graphs) & participate in coding contests", priority: 1, tag: "DSA" },
        { id: "f-2", task: "Learn System Design basics (Caching, Load Balancers, Scalable Architecture, Microservices)", priority: 2, tag: "System Design" },
        { id: "f-3", task: "Secure and complete a summer engineering internship", priority: 3, tag: "Internship" },
        { id: "f-4", task: "Learn Cloud & DevOps fundamentals (Docker containerization, CI/CD, AWS deployment)", priority: 4, tag: "Cloud/DevOps" },
        { id: "f-5", task: "Contribute to open-source software repositories or research papers", priority: 5, tag: "Open Source" },
        { id: "f-6", task: "Start mock interview drills with peers covering technical and behavioral questions", priority: 6, tag: "Interview Prep" },
      ],
    };
  }

  if (stage === "final_year") {
    return {
      yearLabel: "Final Year Focus - Campus Placements & Career Launch",
      headline: "Execute daily placement drills, revise core CS subjects, optimize your resume for target companies, and convert interviews.",
      priorityTasks: [
        { id: "f-1", task: "Daily DSA revision: solve company-specific questions and timed test simulations", priority: 1, tag: "Placement" },
        { id: "f-2", task: "Revise Core CS Subjects thoroughly (Operating Systems, DBMS, Computer Networks, OOP)", priority: 2, tag: "Core CS" },
        { id: "f-3", task: "Practice Quantitative Aptitude & Logical Reasoning tests daily", priority: 3, tag: "Aptitude" },
        { id: "f-4", task: "Conduct 5+ full-length mock technical and behavioral interviews (STAR method)", priority: 4, tag: "Mock Interviews" },
        { id: "f-5", task: "Tailor resume and portfolio per company and apply proactively on campus and off campus", priority: 5, tag: "Applications" },
        { id: "f-6", task: "Complete and deploy an exceptional final-year capstone project", priority: 6, tag: "Capstone" },
      ],
    };
  }

  return {
    yearLabel: "Career Acceleration Focus",
    headline: "Strengthen high-demand industry skills, build production-grade projects, and target specialized roles.",
    priorityTasks: [
      { id: "f-1", task: "Close identified technical skill gaps with dedicated mini-projects", priority: 1, tag: "Skills" },
      { id: "f-2", task: "Build and deploy production-grade software with tests and CI/CD", priority: 2, tag: "Projects" },
      { id: "f-3", task: "Practice system design walkthroughs and technical communication", priority: 3, tag: "System Design" },
      { id: "f-4", task: "Target specialized industry certifications and apply to matching roles", priority: 4, tag: "Applications" },
    ],
  };
}

/**
 * Generate 30-Day, 3-Month, and 6-Month Action Plans
 */
export function generateTimePlanning(
  stage: AcademicStage,
  department: string,
  skillGaps: string[],
  targetRole: string
): TimePlanning {
  const topGaps = skillGaps.slice(0, 3).join(", ") || "core programming & DSA";

  if (stage === "1st_year") {
    return {
      next30Days: [
        { id: "tp-30-1", task: "Set up development environment, install Git, and configure GitHub profile", category: "Setup" },
        { id: "tp-30-2", task: "Complete 30 beginner coding problems focusing on arrays and loops", category: "Coding" },
        { id: "tp-30-3", task: "Build and deploy a responsive personal portfolio site to GitHub Pages", category: "Project" },
      ],
      next3Months: [
        { id: "tp-3m-1", milestone: "Solidify programming language fundamentals and basic OOP", target: "60+ solved problems" },
        { id: "tp-3m-2", milestone: "Build 2 functional mini-projects and document with clean READMEs", target: "2 GitHub repositories" },
        { id: "tp-3m-3", milestone: "Explore domain electives and technical student clubs", target: "Active participation" },
      ],
      next6Months: [
        { id: "tp-6m-1", goal: "Begin structured Data Structures study (stacks, queues, linked lists)", outcome: "Strong 2nd-year foundation" },
        { id: "tp-6m-2", goal: "Attend your first hackathon or college technical symposium", outcome: "Teamwork & networking" },
      ],
      currentYearGoals: [
        "Master one core programming language thoroughly",
        "Maintain high first-year GPA",
        "Commit code to GitHub weekly",
      ],
      longTermGoal: `Graduate as an industry-ready ${targetRole} with competitive placement offers.`,
    };
  }

  if (stage === "2nd_year") {
    return {
      next30Days: [
        { id: "tp-30-1", task: `Begin closing top skill gaps: ${topGaps}`, category: "Skill Gaps" },
        { id: "tp-30-2", task: "Solve 2 LeetCode problems daily focusing on Trees, Graphs, and Hash Maps", category: "DSA" },
        { id: "tp-30-3", task: "Design database schema and scaffold a new full-stack project", category: "Development" },
      ],
      next3Months: [
        { id: "tp-3m-1", milestone: "Complete full-stack/core project with authentication and database", target: "Live deployed demo" },
        { id: "tp-3m-2", milestone: "Master SQL queries, joins, subqueries, and indexing", target: "Complete SQL practice" },
        { id: "tp-3m-3", milestone: "Draft initial ATS resume and participate in an online hackathon", target: "1 hackathon submission" },
      ],
      next6Months: [
        { id: "tp-6m-1", goal: "Apply to 20+ summer internships with tailored resume and project links", goal_desc: "Summer internship search", outcome: "Land 1st internship" } as any,
        { id: "tp-6m-2", goal: "Reach 150+ solved problems across major DSA patterns", outcome: "Strong problem solving confidence" },
      ],
      currentYearGoals: [
        "Master intermediate Data Structures and Algorithms",
        "Ship 2 full-stack / domain projects with live URLs",
        "Secure a summer internship for pre-final year transition",
      ],
      longTermGoal: `Land a high-impact engineering role as a ${targetRole}.`,
    };
  }

  if (stage === "3rd_year") {
    return {
      next30Days: [
        { id: "tp-30-1", task: "Solve 40 LeetCode Medium problems covering DP, Graphs, and Heaps", category: "DSA" },
        { id: "tp-30-2", task: "Study system design basics: Caching, Load Balancing, and Database Sharding", category: "System Design" },
        { id: "tp-30-3", task: "Polish resume with quantifiable project impact and submit internship applications", category: "Internships" },
      ],
      next3Months: [
        { id: "tp-3m-1", milestone: "Complete summer internship or intensive open-source contribution sprint", target: "Documented industry experience" },
        { id: "tp-3m-2", milestone: "Build advanced scalable project with Docker and CI/CD pipeline", target: "Production architecture" },
        { id: "tp-3m-3", milestone: "Conduct 4 peer mock interviews for technical and HR rounds", target: "Interview readiness" },
      ],
      next6Months: [
        { id: "tp-6m-1", goal: "Complete core CS revision (OS, DBMS, Computer Networks, OOPS)", outcome: "Written test readiness" },
        { id: "tp-6m-2", goal: "Achieve 250+ solved DSA problems and top contest rating", outcome: "Day-1 placement eligibility" },
      ],
      currentYearGoals: [
        "Convert internship to Pre-Placement Offer (PPO) if eligible",
        "Master system design and advanced problem solving",
        "Finalize resume and placement preparation for final year",
      ],
      longTermGoal: `Secure top-tier campus placement offer as a ${targetRole}.`,
    };
  }

  if (stage === "final_year") {
    return {
      next30Days: [
        { id: "tp-30-1", task: "Daily placement sprint: 3 DSA problems + 1 aptitude test simulation", category: "Placements" },
        { id: "tp-30-2", task: "Comprehensive revision of OS, DBMS, Computer Networks, and SQL queries", category: "Core CS" },
        { id: "tp-30-3", task: "Tailor resume for 5 target company profiles and apply actively", category: "Applications" },
      ],
      next3Months: [
        { id: "tp-3m-1", milestone: "Complete 10+ mock technical interviews and behavioral STAR rounds", target: "Flawless interview delivery" },
        { id: "tp-3m-2", milestone: "Deploy and document final-year engineering capstone project", target: "Capstone completion" },
        { id: "tp-3m-3", milestone: "Participate in campus placement drives and off-campus referral pipelines", target: "Multiple job offers" },
      ],
      next6Months: [
        { id: "tp-6m-1", goal: "Accept top placement offer and prepare for corporate onboarding", outcome: "Successful career transition" },
        { id: "tp-6m-2", goal: "Deepen production framework knowledge for seamless Day-1 impact", outcome: "Engineering excellence" },
      ],
      currentYearGoals: [
        "Achieve dream job placement in target engineering domain",
        "Successfully defend final-year engineering capstone",
        "Transition smoothly from student to industry professional",
      ],
      longTermGoal: `Thrive as a successful, impactful ${targetRole}.`,
    };
  }

  return {
    next30Days: [
      { id: "tp-30-1", task: `Target core skill gaps: ${topGaps}`, category: "Skill Upgrading" },
      { id: "tp-30-2", task: "Build proof-of-work project demonstrating applied skills", category: "Project" },
      { id: "tp-30-3", task: "Optimize LinkedIn, GitHub, and FairHire profile", category: "Profile" },
    ],
    next3Months: [
      { id: "tp-3m-1", milestone: "Deploy production project with full documentation", target: "Live showcase" },
      { id: "tp-3m-2", milestone: "Complete mock interviews and refine technical portfolio", target: "Job readiness" },
    ],
    next6Months: [
      { id: "tp-6m-1", goal: "Execute active referral and direct application strategy", outcome: "Target job offer" },
    ],
    currentYearGoals: ["Advance technical stack", "Accelerate career trajectory"],
    longTermGoal: `Grow into a senior ${targetRole}.`,
  };
}

/**
 * Generate Internship Track
 */
export function generateInternshipTrack(stage: AcademicStage, department: string): InternshipTrack {
  if (stage === "1st_year") {
    return {
      stageGuidance: "As a 1st-year student, focus on building programming foundations, pushing code to GitHub, and creating 2 small projects. Most formal internships begin in 2nd/3rd year, but open-source and campus projects give you an early edge.",
      keyActionItems: [
        "Create a clean GitHub profile with 3+ well-documented project repositories",
        "Learn Git workflow (branches, pull requests, commit messages)",
        "Participate in beginner open source programs (e.g. Hacktoberfest, GSSoC)",
        "Connect with senior students who have completed internships to learn from their experience",
      ],
      recommendedPlatforms: ["GitHub", "Unstop (formerly Dare2Compete)", "Internshala", "AngelList / Wellfound"],
      readinessChecklist: [
        { id: "ir-1", item: "GitHub profile with active commit history", done: false },
        { id: "ir-2", item: "Personal portfolio website live", done: false },
        { id: "ir-3", item: "At least 1 working programming project", done: false },
      ],
    };
  }

  if (stage === "2nd_year") {
    return {
      stageGuidance: "2nd year is the ideal time to land your first software/core internship. Focus on having 2 full-stack or core domain projects, active GitHub proof-of-work, and practicing foundational DSA questions.",
      keyActionItems: [
        "Build 2 substantial projects with live demo links and clean architecture",
        "Draft an ATS-friendly single-page resume highlighting projects and skills",
        "Apply to 15-20 startup and mid-size company summer internships",
        "Participate in hackathons to earn badges and practical team experience",
        "Practice standard technical interview questions and project walkthroughs",
      ],
      recommendedPlatforms: ["LinkedIn Jobs", "Wellfound (AngelList)", "Unstop", "Internshala", "Company Career Portals"],
      readinessChecklist: [
        { id: "ir-1", item: "ATS-optimized single-page resume ready", done: true },
        { id: "ir-2", item: "2 substantial projects with live deployment links", done: false },
        { id: "ir-3", item: "Core DSA problem solving practice (75+ problems)", done: false },
        { id: "ir-4", item: "Polished LinkedIn and GitHub profile", done: false },
      ],
    };
  }

  if (stage === "3rd_year") {
    return {
      stageGuidance: "3rd year is the peak internship season. High-performing summer internships at product companies frequently convert directly into Pre-Placement Offers (PPOs) before final year.",
      keyActionItems: [
        "Aggressively prepare for campus internship screening tests (DSA + CS fundamentals)",
        "Tailor resume with metrics (latency reduced, users served, features built)",
        "Reach out to college alumni on LinkedIn for employee referrals",
        "Practice timed online coding assessments on HackerRank and LeetCode",
      ],
      recommendedPlatforms: ["Campus Placement Cell", "LinkedIn Referrals", "Instahyre", "Company Career Pages", "Hirist"],
      readinessChecklist: [
        { id: "ir-1", item: "150+ LeetCode problems solved across major patterns", done: false },
        { id: "ir-2", item: "System design basics & API architecture ready", done: false },
        { id: "ir-3", item: "Deep explanation ready for all resume projects", done: false },
        { id: "ir-4", item: "Mock interview practice completed", done: false },
      ],
    };
  }

  return {
    stageGuidance: "In final year, prioritize full-time placement drives while leveraging internship experiences to negotiate senior or pre-placement compensation.",
    keyActionItems: [
      "Showcase previous internship impact with quantifiable metrics on resume",
      "Focus on fast-track hiring pipelines and direct referral conversions",
    ],
    recommendedPlatforms: ["Campus Placements", "LinkedIn Referrals", "Instahyre", "Direct Engineering Outreach"],
    readinessChecklist: [
      { id: "ir-1", item: "Final-year placement resume optimized", done: true },
      { id: "ir-2", item: "Full-time job application pipeline active", done: false },
    ],
  };
}

/**
 * Generate Placement Track
 */
export function generatePlacementTrack(stage: AcademicStage, department: string): PlacementTrack {
  const dept = (department || "CSE").toUpperCase();

  return {
    stageGuidance: stage === "final_year"
      ? "Final year is active placement season. Balance daily DSA problem solving, aptitude speed tests, core CS revisions, and mock interviews."
      : "Placement preparation starts early. Building consistent DSA and core subject habits now ensures seamless performance during campus hiring.",
    aptitudePreparation: [
      "Quantitative Aptitude: Time & Work, Speed & Distance, Profit & Loss, Percentages, Permutations & Combinations",
      "Logical Reasoning: Seating Arrangement, Blood Relations, Syllogisms, Coding-Decoding",
      "Verbal Ability: Reading Comprehension, Sentence Correction, Para Jumbles, Vocabulary",
    ],
    coreSubjectRevision: dept === "ECE"
      ? ["Digital Electronics & Logic Gates", "Microprocessors & Microcontrollers (8051/ARM)", "C Programming & Pointers", "Signals & Communication Systems"]
      : dept === "MECHANICAL"
      ? ["Thermodynamics & IC Engines", "Strength of Materials & Machine Design", "Fluid Mechanics & Heat Transfer", "Manufacturing Processes & GD&T"]
      : dept === "CIVIL"
      ? ["Structural Analysis & Design", "Concrete Technology & Building Materials", "Soil Mechanics & Foundation", "Surveying & Estimation"]
      : [
          "Operating Systems: Process Synchronization, Deadlocks, Paging, Virtual Memory, Multithreading",
          "DBMS: SQL Queries, Normalization (1NF-BCNF), Indexing (B-Trees), Transactions & ACID properties",
          "Computer Networks: OSI & TCP/IP layers, Routing, DNS, HTTP/HTTPS, WebSockets",
          "Object-Oriented Programming: Encapsulation, Polymorphism, Inheritance, Abstraction, Design Patterns",
        ],
    codingPreparation: [
      "Data Structures: Arrays, Strings, Linked Lists, Stacks, Queues, Binary Trees, BSTs, Graphs, Heaps",
      "Algorithms: Two Pointers, Sliding Window, Fast & Slow Pointers, BFS, DFS, Dynamic Programming, Backtracking",
      "Company Question Sets: Blind 75 / Striver SDE Sheet / NeetCode 150",
    ],
    interviewMilestones: [
      "1-Minute Elevator Pitch & Project Walkthrough",
      "Behavioral STAR Stories (Conflict resolution, Leadership, Technical challenge)",
      "Live Coding & Whiteboard Communication Drills",
    ],
  };
}

/**
 * Core function to generate a fully personalized student career roadmap
 */
export async function generateCareerRoadmap(
  candidateId: string,
  targetRoleParam?: string,
  skillGapParam?: string[],
  academicStageParam?: string
): Promise<StudentCareerRoadmapResult> {
  await connectMongo();

  // 1. Fetch real candidate profile, user, and latest analysis
  const [profile, user] = await Promise.all([
    userRepository.findProfile(candidateId),
    userRepository.findById(candidateId),
  ]);
  const candidateSkills = (profile?.skills ?? []).map((s) => s.trim());

  const eduText = Array.isArray(profile?.education)
    ? profile.education
        .map((e) => `${e.degree || ""} ${e.field || ""} ${e.institution || ""} ${e.year || ""}`)
        .join(" ")
    : null;
  const eduDegree = profile?.education?.[0]?.degree || (profile as any)?.degree || null;
  const eduDept = profile?.education?.[0]?.field || (profile as any)?.department || null;

  // 2. Determine department and academic stage from evidence
  const evidence: AcademicEvidenceInput = {
    degree: eduDegree,
    department: eduDept,
    educationText: eduText,
    experienceYears: profile?.experienceYears ?? 0,
    skills: candidateSkills,
  };

  const stageResult = detectAcademicStageDetailed(evidence);
  const finalStage = (academicStageParam as AcademicStage) || stageResult.stage;
  const stageLabel = getAcademicStageLabel(finalStage);

  const deptResult = detectDepartmentDetailed(evidence);
  const finalDept = deptResult.department !== "Unknown" ? deptResult.department : "CSE";

  // 3. Infer or refine target role
  const roleInference = inferCareerDirection(finalDept, candidateSkills, targetRoleParam);
  const targetRole = roleInference.targetRole;

  // 4. Calculate skill gaps & strengths
  const ownedSet = new Set(candidateSkills.map((s) => s.toLowerCase()));
  const deptCurriculum = buildDepartmentCurriculum(finalDept, finalStage, ownedSet);

  // Extract all curriculum skills
  const allCurriculumSkills: string[] = [];
  deptCurriculum.forEach((year) => {
    year.milestones.forEach((m) => allCurriculumSkills.push(...m.skills));
  });
  const uniqueCurriculumSkills = [...new Set(allCurriculumSkills)];

  const skillGaps = calculateSkillGap(candidateSkills, uniqueCurriculumSkills);
  const alreadyKnownSkills = uniqueCurriculumSkills.filter((s) => ownedSet.has(s.toLowerCase()));

  // 5. Generate Roadmap Steps compatible with existing MongoDB schema
  const steps: RoadmapStep[] = [];
  let stepOrder = 1;

  // Get current year curriculum to prioritize steps
  const currentYearObj = deptCurriculum.find((y) => y.status === "CURRENT") || deptCurriculum[1] || deptCurriculum[0];

  currentYearObj.milestones.forEach((milestone, idx) => {
    const missingInMilestone = milestone.skills.filter((s) => !ownedSet.has(s.toLowerCase()));
    steps.push({
      id: `step-${currentYearObj.yearNumber}-${idx + 1}`,
      title: milestone.title,
      description: milestone.description,
      skills: milestone.skills,
      priority: idx + 1,
      estimatedDuration: milestone.duration,
      status: missingInMilestone.length === 0 && milestone.skills.length > 0 ? ("COMPLETED" as RoadmapStepStatus) : ("NOT_STARTED" as RoadmapStepStatus),
      order: stepOrder++,
      recommendedProjects: currentYearObj.recommendedProjects.map((p) => p.title),
    });
  });

  // Add future year high-level steps
  deptCurriculum
    .filter((y) => y.status === "UPCOMING")
    .forEach((year) => {
      steps.push({
        id: `step-y${year.yearNumber}-overview`,
        title: `${year.yearLabel}: ${year.primaryFocus}`,
        description: `Advance into ${year.milestones.map((m) => m.title).join(", ")}.`,
        skills: year.milestones.flatMap((m) => m.skills).slice(0, 5),
        priority: year.yearNumber,
        estimatedDuration: "Academic Year",
        status: "NOT_STARTED" as RoadmapStepStatus,
        order: stepOrder++,
        recommendedProjects: year.recommendedProjects.map((p) => p.title),
      });
    });

  // Calculate progress percentage
  const completedSteps = steps.filter((s) => s.status === "COMPLETED").length;
  const progress = steps.length > 0 ? Math.round((completedSteps / steps.length) * 100) : 0;

  // Determine current skill level
  let currentSkillLevel: StudentCareerRoadmapResult["currentSkillLevel"] = "Beginner";
  if (candidateSkills.length >= 12 || progress >= 75) {
    currentSkillLevel = "Job Ready";
  } else if (candidateSkills.length >= 7 || progress >= 50) {
    currentSkillLevel = "Advanced";
  } else if (candidateSkills.length >= 3 || progress >= 25) {
    currentSkillLevel = "Intermediate";
  }

  // 6. Gather all project recommendations
  const allProjects: ProjectRecommendation[] = [];
  deptCurriculum.forEach((year) => {
    allProjects.push(...year.recommendedProjects);
  });

  // 7. Time planning & tracks
  const currentYearFocus = generateCurrentYearFocus(finalStage, finalDept, skillGaps);
  const timePlanning = generateTimePlanning(finalStage, finalDept, skillGaps, targetRole);
  const internshipTrack = generateInternshipTrack(finalStage, finalDept);
  const placementTrack = generatePlacementTrack(finalStage, finalDept);
  const roadmapContext = getRoadmapContext(finalStage, finalDept);

  return {
    candidateId,
    studentName: user?.name || "Student",
    degree: eduDegree || "B.E / B.Tech",
    department: finalDept,
    departmentConfidence: deptResult.confidence,
    academicStage: finalStage,
    stageLabel,
    stageReason: stageResult.reason,
    expectedGraduation: stageResult.expectedGraduation,
    targetRole,
    isGoalInferred: roleInference.isInferred,
    currentSkillLevel,
    strengths: alreadyKnownSkills.slice(0, 10),
    skillGaps: skillGaps.slice(0, 12),
    alreadyKnownSkills: candidateSkills.slice(0, 15),
    recommendedSkills: skillGaps.slice(0, 8),
    currentYearFocus,
    yearlyCurriculum: deptCurriculum,
    projects: allProjects,
    internshipTrack,
    placementTrack,
    timePlanning,
    steps,
    progress,
    roadmapContext,
  };
}

/** Calculate roadmap progress as percentage of completed steps */
export function calculateRoadmapProgress(steps: RoadmapStep[]): number {
  if (!steps || steps.length === 0) return 0;
  const completed = steps.filter((s) => s.status === "COMPLETED").length;
  return Math.round((completed / steps.length) * 100);
}

/** Update a roadmap step's status */
export function updateRoadmapStepStatus(
  steps: RoadmapStep[],
  stepId: string,
  status: RoadmapStepStatus
): RoadmapStep[] {
  return steps.map((step) =>
    step.id === stepId ? { ...step, status } : step
  );
}
