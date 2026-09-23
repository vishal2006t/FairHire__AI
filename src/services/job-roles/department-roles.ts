/**
 * Dynamic Department Job Roles & Role-Requirement Analysis Service
 *
 * Deterministically maps engineering departments to industry job roles and
 * evaluates role-specific requirements, matching skills, and missing gaps
 * against the student's actual resume evidence.
 *
 * Zero LLM API token overhead.
 */

export interface RoleRequirementProfile {
  requiredSkills: string[];
  secondarySkills: string[];
  focusDomains: string[];
  recommendedProjects: string[];
  recommendedCertifications: string[];
  careerGuidance: string;
}

export interface RoleAnalysisResult {
  selectedJobRole: string;
  department: string;
  matchPercentage: number;
  roleRelevance: "Strong Match" | "Moderate Match" | "Foundational / Developing";
  matchingSkills: string[];
  missingSkills: string[];
  requiredSkills: string[];
  focusDomains: string[];
  recommendedProjects: string[];
  recommendedCertifications: string[];
  careerGuidance: string;
  nextMilestone: string;
}

/** Built-in Job Roles by Department */
export const DEPARTMENT_JOB_ROLES: Record<string, string[]> = {
  CSE: [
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
  ],
  IT: [
    "Software Developer",
    "Web Developer",
    "Full Stack Developer",
    "Cloud Engineer",
    "DevOps Engineer",
    "Cyber Security Analyst",
    "Data Analyst",
    "Database Administrator",
    "Network Engineer",
    "Systems Administrator",
    "Other",
  ],
  "AI & DS": [
    "Data Scientist",
    "Data Analyst",
    "Machine Learning Engineer",
    "AI Engineer",
    "Data Engineer",
    "MLOps Engineer",
    "NLP Engineer",
    "Computer Vision Engineer",
    "Business Intelligence Developer",
    "Other",
  ],
  AIML: [
    "Machine Learning Engineer",
    "AI Engineer",
    "Deep Learning Specialist",
    "NLP Engineer",
    "Computer Vision Engineer",
    "Data Scientist",
    "MLOps Engineer",
    "AI Research Associate",
    "Other",
  ],
  "Data Science": [
    "Data Scientist",
    "Data Analyst",
    "Data Engineer",
    "Business Intelligence Analyst",
    "Machine Learning Engineer",
    "Quantitative Analyst",
    "Other",
  ],
  "Cyber Security": [
    "Cyber Security Analyst",
    "SOC Analyst",
    "Vulnerability Assessment & Penetration Tester",
    "Information Security Specialist",
    "Network Security Engineer",
    "Cloud Security Engineer",
    "Other",
  ],
  ECE: [
    "Embedded Engineer",
    "VLSI Engineer",
    "IoT Engineer",
    "Hardware Engineer",
    "Firmware Developer",
    "Electronics Engineer",
    "Robotics Engineer",
    "Telecom Systems Engineer",
    "Other",
  ],
  EEE: [
    "Electrical Engineer",
    "Power Systems Engineer",
    "Embedded Engineer",
    "Control Systems Engineer",
    "IoT Engineer",
    "EV Power Electronics Engineer",
    "Renewable Energy Engineer",
    "Other",
  ],
  Mechanical: [
    "Mechanical Design Engineer",
    "CAD Engineer",
    "Production Engineer",
    "Manufacturing Engineer",
    "Automotive Engineer",
    "Robotics & Automation Engineer",
    "CAE / FEA Simulation Engineer",
    "Other",
  ],
  Civil: [
    "Civil Engineer",
    "Structural Engineer",
    "Site Engineer",
    "Construction Engineer",
    "CAD Engineer",
    "BIM Engineer",
    "Geotechnical Engineer",
    "Other",
  ],
  Biotechnology: [
    "Bioinformatics Analyst",
    "Bioprocess Engineer",
    "Quality Control Analyst",
    "Clinical Data Associate",
    "Microbiologist",
    "Research Associate",
    "Other",
  ],
  Chemical: [
    "Chemical Process Engineer",
    "Plant Operations Engineer",
    "Quality Assurance Engineer",
    "Process Safety Specialist",
    "Refinery / Petrochemical Engineer",
    "Other",
  ],
  "E&I": [
    "Instrumentation Engineer",
    "PLC / SCADA Automation Engineer",
    "Control Systems Engineer",
    "Industrial Automation Engineer",
    "Calibration Specialist",
    "Other",
  ],
  Aerospace: [
    "Aerodynamics Engineer",
    "Flight Dynamics Specialist",
    "Avionics Engineer",
    "Aerospace CAD/CAE Designer",
    "Propulsion Engineer",
    "Other",
  ],
  Default: [
    "Software Developer",
    "Full Stack Developer",
    "Frontend Developer",
    "Backend Developer",
    "Data Analyst",
    "Business Analyst",
    "Graduate Engineer Trainee",
    "Technical Consultant",
    "Other",
  ],
};

/** Get the list of built-in roles for any detected department */
export function getJobRolesForDepartment(department?: string | null): string[] {
  if (!department) return DEPARTMENT_JOB_ROLES.Default;
  const deptKey = department.trim();
  if (DEPARTMENT_JOB_ROLES[deptKey]) return DEPARTMENT_JOB_ROLES[deptKey];

  // Fuzzy match
  const upper = deptKey.toUpperCase();
  if (upper.includes("COMPUTER") || upper.includes("CSE")) return DEPARTMENT_JOB_ROLES.CSE;
  if (upper.includes("INFO") || upper.includes("IT")) return DEPARTMENT_JOB_ROLES.IT;
  if (upper.includes("DATA") && upper.includes("AI")) return DEPARTMENT_JOB_ROLES["AI & DS"];
  if (upper.includes("MACHINE") || upper.includes("AIML")) return DEPARTMENT_JOB_ROLES.AIML;
  if (upper.includes("DATA")) return DEPARTMENT_JOB_ROLES["Data Science"];
  if (upper.includes("CYBER") || upper.includes("SECURITY")) return DEPARTMENT_JOB_ROLES["Cyber Security"];
  if (upper.includes("ELECTRONIC") && upper.includes("COMM")) return DEPARTMENT_JOB_ROLES.ECE;
  if (upper.includes("ELECTRICAL")) return DEPARTMENT_JOB_ROLES.EEE;
  if (upper.includes("MECH")) return DEPARTMENT_JOB_ROLES.Mechanical;
  if (upper.includes("CIVIL")) return DEPARTMENT_JOB_ROLES.Civil;
  if (upper.includes("BIO")) return DEPARTMENT_JOB_ROLES.Biotechnology;
  if (upper.includes("CHEM")) return DEPARTMENT_JOB_ROLES.Chemical;
  if (upper.includes("INSTRUMENT")) return DEPARTMENT_JOB_ROLES["E&I"];
  if (upper.includes("AERO")) return DEPARTMENT_JOB_ROLES.Aerospace;

  return DEPARTMENT_JOB_ROLES.Default;
}

/** Comprehensive Knowledge Base of Role Requirements */
const ROLE_PROFILES: Record<string, RoleRequirementProfile> = {
  "frontend developer": {
    requiredSkills: ["HTML", "CSS", "JavaScript", "TypeScript", "React", "Next.js", "Tailwind CSS", "Git"],
    secondarySkills: ["Redux", "REST APIs", "GraphQL", "UI/UX", "Jest", "Web Performance"],
    focusDomains: ["Component Architecture", "Responsive Design", "Client-Side State Management", "Web Accessibility (a11y)"],
    recommendedProjects: [
      "Responsive SaaS Dashboard with dark/light theme and analytics charts",
      "E-Commerce Storefront with shopping cart, filtering, and Stripe integration",
      "Interactive Kanban Task Board with drag-and-drop state persistence",
    ],
    recommendedCertifications: ["Meta Front-End Developer Certificate", "Responsive Web Design (freeCodeCamp)"],
    careerGuidance: "Focus on clean component decomposition, pixel-perfect responsive layouts, and modern TypeScript with React.",
  },
  "backend developer": {
    requiredSkills: ["Node.js", "Express", "Python", "Java", "SQL", "PostgreSQL", "MongoDB", "REST APIs", "Git"],
    secondarySkills: ["Docker", "Redis", "Kafka", "Microservices", "System Design", "AWS", "GraphQL"],
    focusDomains: ["Database Schema Design & Query Optimization", "Authentication & Authorization (JWT/OAuth)", "API Performance & Caching", "Data Integrity"],
    recommendedProjects: [
      "Scalable REST/gRPC API service with JWT authentication, rate limiting, and Redis cache",
      "Real-time Notification & Messaging Engine using WebSockets and PostgreSQL",
      "Job Queue Worker Processing System with Redis and Docker containerization",
    ],
    recommendedCertifications: ["AWS Certified Developer Associate", "PostgreSQL Administration & Development"],
    careerGuidance: "Prioritize understanding database indexing, transaction ACID properties, clean API error handling, and server security.",
  },
  "full stack developer": {
    requiredSkills: ["JavaScript", "TypeScript", "React", "Node.js", "SQL", "MongoDB", "REST APIs", "Git"],
    secondarySkills: ["Next.js", "Docker", "PostgreSQL", "AWS", "Tailwind CSS", "GraphQL", "Redis"],
    focusDomains: ["End-to-End Web Architecture", "State Management & Server Actions", "Database Design", "CI/CD & Deployment"],
    recommendedProjects: [
      "Full Stack Collaboration Portal with real-time updates, role-based access, and database sync",
      "AI-Powered Content Management Platform with cloud storage and payment gateways",
      "Student Career Roadmap Hub with dynamic dashboards and analytics",
    ],
    recommendedCertifications: ["Full Stack Open Certification", "Meta Full-Stack Developer Certificate"],
    careerGuidance: "Bridge frontend user experiences with robust backend services. Deploy live full-stack applications with clean GitHub repositories.",
  },
  "software developer": {
    requiredSkills: ["Data Structures", "Algorithms", "Java", "C++", "Python", "OOP", "SQL", "Git"],
    secondarySkills: ["Operating Systems", "Computer Networks", "DBMS", "Design Patterns", "REST APIs", "Linux"],
    focusDomains: ["Problem Solving & Time Complexity", "Object-Oriented Design", "Core Computer Science Fundamentals"],
    recommendedProjects: [
      "High-Performance File Compressor using Huffman Coding in C++",
      "Multi-Threaded Web Server implementation in Java",
      "Custom Database Indexing & B-Tree Storage Engine",
    ],
    recommendedCertifications: ["Oracle Certified Associate Java Programmer", "Google IT Automation with Python"],
    careerGuidance: "Master Core DSA (Arrays, Trees, Graphs, Dynamic Programming) and revise Operating Systems, DBMS, and Computer Networks fundamentals.",
  },
  "java developer": {
    requiredSkills: ["Java", "Spring Boot", "OOP", "Hibernate", "SQL", "MySQL", "REST APIs", "Git"],
    secondarySkills: ["Microservices", "Docker", "Kafka", "JUnit", "PostgreSQL", "Maven/Gradle"],
    focusDomains: ["Spring Ecosystem & Dependency Injection", "Enterprise Architecture", "JPA/Hibernate Performance", "Multi-Threading"],
    recommendedProjects: [
      "Enterprise Banking Management Microservice with Spring Boot, JPA, and PostgreSQL",
      "Inventory & Order Management System with Spring Security and JWT",
      "Hospital Resource Scheduling API with Swagger documentation",
    ],
    recommendedCertifications: ["Oracle Certified Professional: Java SE Developer", "Spring Professional Certification"],
    careerGuidance: "Deepen your knowledge of Spring Boot, Spring Security, REST principles, and Java 17/21 language features.",
  },
  "python developer": {
    requiredSkills: ["Python", "Django", "FastAPI", "Flask", "SQL", "PostgreSQL", "REST APIs", "Git"],
    secondarySkills: ["Docker", "Pandas", "Celery", "Redis", "PyTest", "AWS"],
    focusDomains: ["Asynchronous Programming (asyncio)", "API Design with FastAPI/Django", "Data Processing", "Unit Testing"],
    recommendedProjects: [
      "Asynchronous REST API with FastAPI, SQLAlchemy, and automated PyTest suite",
      "Data Scraping & Automated ETL Pipeline with Celery task queues",
      "Automated Testing & Code Quality Analysis CLI Tool",
    ],
    recommendedCertifications: ["PCEP – Certified Entry-Level Python Programmer", "PCAP – Certified Associate in Python Programming"],
    careerGuidance: "Focus on clean Pythonic design, type hints, virtual environments, FastAPI/Django, and asynchronous task processing.",
  },
  "ai/ml engineer": {
    requiredSkills: ["Python", "Machine Learning", "Deep Learning", "TensorFlow", "PyTorch", "Scikit-Learn", "NumPy", "Pandas"],
    secondarySkills: ["NLP", "Computer Vision", "MLOps", "FastAPI", "Docker", "Hugging Face", "SQL"],
    focusDomains: ["Model Training & Evaluation", "Feature Engineering", "Neural Network Architectures", "Model Deployment & Serving"],
    recommendedProjects: [
      "End-to-End Image Classification & Object Detection model deployed via FastAPI",
      "Fine-Tuned LLM Chatbot with Retrieval-Augmented Generation (RAG) using LangChain & ChromaDB",
      "Predictive Customer Churn Pipeline with automated feature scaling and model benchmarking",
    ],
    recommendedCertifications: ["DeepLearning.AI Machine Learning Specialization", "TensorFlow Developer Certificate"],
    careerGuidance: "Emphasize practical model deployment, data preprocessing pipelines, and understanding mathematical foundations (Linear Algebra, Calculus, Statistics).",
  },
  "data analyst": {
    requiredSkills: ["SQL", "Excel", "Python", "Power BI", "Tableau", "Pandas", "Data Visualization", "Statistics"],
    secondarySkills: ["R", "Data Cleaning", "Business Requirements", "Data Warehousing", "Communication"],
    focusDomains: ["Exploratory Data Analysis (EDA)", "Interactive Dashboard Creation", "Statistical Testing & Correlation", "Stakeholder Reporting"],
    recommendedProjects: [
      "Interactive Sales & Revenue Intelligence Dashboard in Power BI with KPI cards",
      "Exploratory Healthcare / Retail Dataset Analysis in Python Jupyter Notebooks",
      "E-Commerce Customer Segmentation & RFM Analysis using SQL and Tableau",
    ],
    recommendedCertifications: ["Google Data Analytics Professional Certificate", "Microsoft Certified: Power BI Data Analyst Associate"],
    careerGuidance: "Hone advanced SQL (Window functions, CTEs, Joins), compelling dashboard storytelling in Power BI/Tableau, and clear presentation of insights.",
  },
  "data scientist": {
    requiredSkills: ["Python", "SQL", "Machine Learning", "Statistics", "Pandas", "Scikit-Learn", "Data Wrangling", "Data Visualization"],
    secondarySkills: ["Deep Learning", "R", "BigQuery", "A/B Testing", "Feature Engineering", "Tableau"],
    focusDomains: ["Hypothesis Testing & Statistical Inference", "Predictive Modeling", "Feature Importance & Interpretability", "Business Value Extraction"],
    recommendedProjects: [
      "Customer Lifetime Value (LTV) Forecasting Model with statistical validation",
      "Fraud Detection System on Imbalanced Datasets with ROC/AUC evaluation",
      "Market Basket Analysis & Recommendation Engine using Collaborative Filtering",
    ],
    recommendedCertifications: ["IBM Data Science Professional Certificate", "HarvardX Data Science Professional Certificate"],
    careerGuidance: "Combine statistical rigor with machine learning algorithms and demonstrate clear business impact for your findings.",
  },
  "cyber security analyst": {
    requiredSkills: ["Networking (TCP/IP)", "Linux", "Security Information & Event Management (SIEM)", "Wireshark", "Nmap", "OWASP Top 10", "Python"],
    secondarySkills: ["Burp Suite", "Incident Response", "Vulnerability Assessment", "Cryptography", "Firewalls"],
    focusDomains: ["Threat Detection & Log Analysis", "Vulnerability Scanning", "Network Traffic Inspection", "Security Hardening"],
    recommendedProjects: [
      "Network Vulnerability Assessment Report for simulated enterprise topology",
      "Automated Log Parser & Threat Detection Tool in Python",
      "Web Application Security Audit following OWASP Top 10 guidelines",
    ],
    recommendedCertifications: ["CompTIA Security+", "Certified Ethical Hacker (CEH)", "Cisco Certified CyberOps Associate"],
    careerGuidance: "Practice on platforms like TryHackMe / HackTheBox, learn Wireshark packet analysis, and understand core networking fundamentals deeply.",
  },
  "devops engineer": {
    requiredSkills: ["Linux", "Docker", "Kubernetes", "CI/CD (GitHub Actions/Jenkins)", "AWS", "Git", "Bash", "Python"],
    secondarySkills: ["Terraform", "Ansible", "Prometheus", "Grafana", "Nginx", "Helm"],
    focusDomains: ["Infrastructure as Code (IaC)", "Container Orchestration", "Continuous Integration & Delivery", "Monitoring & Alerting"],
    recommendedProjects: [
      "Automated CI/CD Pipeline deploying containerized microservices to AWS with GitHub Actions",
      "Kubernetes Cluster Deployment with autoscaling, ingress routing, and Prometheus monitoring",
      "Terraform Infrastructure provisioning VPCs, EC2 instances, and RDS databases on AWS",
    ],
    recommendedCertifications: ["AWS Certified Solutions Architect Associate", "Certified Kubernetes Administrator (CKA)"],
    careerGuidance: "Master Linux system administration, Docker containerization, GitHub Actions workflows, and cloud infrastructure.",
  },
  "cloud engineer": {
    requiredSkills: ["AWS", "Azure", "Cloud Architecture", "Linux", "Terraform", "Docker", "Networking", "Python"],
    secondarySkills: ["Kubernetes", "Serverless (Lambda)", "IAM Security", "CloudFormation", "SQL"],
    focusDomains: ["Cloud Storage & Compute Management", "High Availability & Fault Tolerance", "Cost Optimization", "Identity & Access Management"],
    recommendedProjects: [
      "Serverless Web Architecture using AWS Lambda, API Gateway, DynamoDB, and S3",
      "Multi-Region High-Availability VPC Architecture with automated backups",
      "Cloud Cost & Resource Optimization Audit Script in Python (Boto3)",
    ],
    recommendedCertifications: ["AWS Certified Cloud Practitioner", "AWS Certified Solutions Architect Associate", "Microsoft Certified: Azure Fundamentals"],
    careerGuidance: "Gain hands-on experience provisioning cloud resources on AWS/Azure, understanding IAM policies, VPCs, and serverless compute.",
  },
  "ui/ux developer": {
    requiredSkills: ["Figma", "HTML", "CSS", "JavaScript", "React", "Wireframing", "Prototyping", "UI Design"],
    secondarySkills: ["Tailwind CSS", "User Research", "Usability Testing", "Design Systems", "Framer Motion"],
    focusDomains: ["User Centered Design (UCD)", "Interactive Prototyping", "Typography & Color Theory", "Component Design Systems"],
    recommendedProjects: [
      "Complete Figma Design System and interactive clickable prototype for a mobile fintech app",
      "Redesign Case Study of an existing platform with user journey maps and usability metrics",
      "Accessible React UI Component Library with Storybook documentation",
    ],
    recommendedCertifications: ["Google UX Design Professional Certificate", "Interaction Design Foundation UX Certificate"],
    careerGuidance: "Build a visual design portfolio showcasing user research, problem statements, high-fidelity wireframes, and live interactive frontend prototypes.",
  },
  "business analyst": {
    requiredSkills: ["SQL", "Excel", "Power BI", "Tableau", "Business Requirements", "Data Analysis", "Process Mapping", "Communication"],
    secondarySkills: ["Agile/Scrum", "Jira", "UML Diagrams", "User Stories", "Problem Solving", "Stakeholder Management"],
    focusDomains: ["Requirement Gathering & BRD/FRD Documentation", "Data-Driven Decision Making", "Business Process Modeling (BPMN)", "Gap Analysis"],
    recommendedProjects: [
      "Comprehensive Business Requirements Document (BRD) & Workflow Diagram for an enterprise SaaS tool",
      "Sales Performance & Customer Retention Analysis Dashboard in Power BI with strategic recommendations",
      "Process Optimization & Cost-Benefit Analysis Case Study for E-Commerce fulfillment",
    ],
    recommendedCertifications: ["ECBA (Entry Certificate in Business Analysis - IIBA)", "Microsoft Certified: Power BI Data Analyst Associate"],
    careerGuidance: "Strengthen SQL for ad-hoc querying, master Excel modeling, and develop strong business documentation and presentation skills.",
  },
  "embedded engineer": {
    requiredSkills: ["Embedded C", "C++", "Microcontrollers (ARM/STM32)", "Circuit Design", "UART/I2C/SPI", "RTOS", "Git"],
    secondarySkills: ["KiCAD / PCB Design", "Linux Device Drivers", "Oscilloscopes & Logic Analyzers", "IoT Protocols (MQTT)", "Assembly"],
    focusDomains: ["Hardware-Software Interfacing", "Real-Time Operating Systems", "Low-Power Optimization", "Firmware Debugging"],
    recommendedProjects: [
      "STM32-based Environmental Monitor with FreeRTOS, I2C sensor drivers, and OLED display",
      "Custom 2-Layer PCB Design in KiCAD for an IoT Smart Energy Meter",
      "UART/SPI Communication Protocol implementation with hardware checksum validation",
    ],
    recommendedCertifications: ["ARM Accredited Engineer", "Embedded Systems Specialization (Coursera)"],
    careerGuidance: "Practice writing bare-metal register-level drivers in C on STM32 or ESP32 and learn PCB design basics in KiCAD.",
  },
  "vlsi engineer": {
    requiredSkills: ["Verilog", "SystemVerilog", "Digital Electronics", "VHDL", "FPGA Programming", "CMOS Design", "Logic Synthesis"],
    secondarySkills: ["Cadence / Synopsys Tools", "ModelSim", "Timing Analysis (STA)", "Computer Architecture"],
    focusDomains: ["RTL Design & Verification", "Static Timing Analysis", "ASIC Flow", "Digital Circuit Optimization"],
    recommendedProjects: [
      "32-Bit RISC-V Pipelined Processor Core RTL design in Verilog verified in ModelSim",
      "Configurable UART Controller with FIFO buffers and comprehensive testbench",
      "Hardware Accelerators for Convolutional Matrix Multiplication on FPGA",
    ],
    recommendedCertifications: ["VLSI Design & Verification Specialization", "FPGA Design Certificate"],
    careerGuidance: "Master digital design fundamentals, write synthesizable Verilog/SystemVerilog, and simulate RTL code using ModelSim/Xilinx Vivado.",
  },
  "iot engineer": {
    requiredSkills: ["Embedded C", "Python", "ESP32 / Arduino", "MQTT / HTTP Protocols", "Sensors & Actuators", "Wireless Networks (Wi-Fi, BLE, LoRa)"],
    secondarySkills: ["Cloud IoT (AWS IoT Core)", "Node.js", "PCB Design", "Edge AI", "Cybersecurity in IoT"],
    focusDomains: ["Sensor Data Acquisition", "Low-Power Wireless Telemetry", "Cloud Gateway Integration", "Embedded Edge Processing"],
    recommendedProjects: [
      "Smart Agriculture Monitoring Node with ESP32, LoRa telemetry, and AWS IoT Core dashboard",
      "Industrial Vibration & Temperature Edge-AI anomaly detector with MQTT alerts",
      "Home Automation Gateway with BLE mesh networking and mobile dashboard control",
    ],
    recommendedCertifications: ["AWS Certified IoT Specialist", "Cisco IoT Fundamentals"],
    careerGuidance: "Combine hardware interfacing (sensors/microcontrollers) with cloud communication protocols and live telemetry dashboards.",
  },
  "mechanical design engineer": {
    requiredSkills: ["SolidWorks", "AutoCAD", "GD&T", "Strength of Materials", "Material Science", "Mechanical Drafting", "Thermodynamics"],
    secondarySkills: ["ANSYS / FEA", "DFM / DFA", "3D Printing", "CATIA", "Manufacturing Processes"],
    focusDomains: ["3D CAD Modeling & Assembly", "Engineering Drawings & Tolerancing", "Stress & Thermal FEA Analysis", "Design for Manufacturing"],
    recommendedProjects: [
      "Complete CAD Model & Production Assembly of a 2-Stage Planetary Gearbox with GD&T drawings",
      "Finite Element Analysis (FEA) of an Automotive Suspension Wishbone in ANSYS under static/dynamic load",
      "Ergonomic Consumer Enclosure design optimized for Plastic Injection Molding (DFM)",
    ],
    recommendedCertifications: ["CSWA / CSWP (Certified SolidWorks Associate/Professional)", "Autodesk Certified Professional: AutoCAD"],
    careerGuidance: "Achieve SolidWorks CSWP certification, build a detailed CAD portfolio with exploded views and production drawings, and understand DFM principles.",
  },
  "civil engineer": {
    requiredSkills: ["AutoCAD", "Structural Analysis", "Building Materials", "Surveying", "Concrete Technology", "Estimation & Costing"],
    secondarySkills: ["STAAD.Pro", "Revit", "ETABS", "BIM", "MS Project / Primavera", "Geotechnical Engineering"],
    focusDomains: ["Structural Design & Detailing", "Site Supervision & Quality Control", "Quantity Surveying & Billing", "Building Information Modeling"],
    recommendedProjects: [
      "Structural Analysis & Reinforcement Detailing of a Multi-Story Residential G+4 Building in STAAD.Pro / ETABS",
      "Detailed 2D/3D Architectural & Structural Plan with Quantity Estimation in AutoCAD & Excel",
      "Sustainable Green Building Design proposal adhering to LEED and local building codes",
    ],
    recommendedCertifications: ["AutoCAD Certified Professional", "STAAD.Pro Structural Design Certificate", "Revit Architecture Professional"],
    careerGuidance: "Master AutoCAD 2D drafting and structural analysis in STAAD.Pro / ETABS, and learn quantity estimation and site management essentials.",
  },
};

/** Default Fallback Profile for Unlisted Custom Roles */
function generateFallbackProfile(roleTitle: string, department: string): RoleRequirementProfile {
  const lower = roleTitle.toLowerCase();
  const tokens = lower.split(/[\s/_-]+/).filter(Boolean);

  const matchedSkills: string[] = [];
  if (tokens.some((t) => ["developer", "software", "code", "engineer", "programming"].includes(t))) {
    matchedSkills.push("Data Structures", "Algorithms", "Git", "Problem Solving");
  }
  if (tokens.some((t) => ["web", "frontend", "ui", "react", "html"].includes(t))) {
    matchedSkills.push("HTML", "CSS", "JavaScript", "React", "Responsive Design");
  }
  if (tokens.some((t) => ["backend", "api", "server", "database", "sql"].includes(t))) {
    matchedSkills.push("SQL", "Database Design", "REST APIs", "Node.js / Python");
  }
  if (tokens.some((t) => ["data", "analytics", "analyst", "bi"].includes(t))) {
    matchedSkills.push("SQL", "Excel", "Data Analysis", "Data Visualization", "Power BI / Tableau");
  }
  if (tokens.some((t) => ["ai", "ml", "machine", "intelligence"].includes(t))) {
    matchedSkills.push("Python", "Machine Learning", "Statistics", "Data Wrangling");
  }
  if (tokens.some((t) => ["cloud", "devops", "infra", "docker"].includes(t))) {
    matchedSkills.push("Linux", "Docker", "Cloud Fundamentals (AWS/Azure)", "CI/CD");
  }
  if (tokens.some((t) => ["embedded", "iot", "hardware", "vlsi", "circuit"].includes(t))) {
    matchedSkills.push("Embedded C", "Microcontrollers", "Circuit Design", "Digital Electronics");
  }
  if (tokens.some((t) => ["cad", "design", "mechanical", "solidworks"].includes(t))) {
    matchedSkills.push("AutoCAD", "SolidWorks", "GD&T", "Engineering Mechanics");
  }

  if (matchedSkills.length === 0) {
    matchedSkills.push("Problem Solving", "Domain Fundamentals", "Technical Documentation", "Project Execution");
  }

  return {
    requiredSkills: [...new Set(matchedSkills)],
    secondarySkills: ["Git", "Communication", "Continuous Learning"],
    focusDomains: [`Core competencies for ${roleTitle}`, "Hands-on Project Execution", "Industry Standards & Best Practices"],
    recommendedProjects: [
      `Real-world portfolio project demonstrating practical skills in ${roleTitle}`,
      `End-to-end case study solving a real problem for ${roleTitle}`,
    ],
    recommendedCertifications: [`Recognized foundational certifications in ${roleTitle}`],
    careerGuidance: `Build strong fundamentals in ${roleTitle}, showcase 2-3 practical projects on your resume, and document your learnings clearly.`,
  };
}

/** Retrieve the closest Role Requirement Profile */
export function getRoleProfile(jobRole: string, department = "CSE"): RoleRequirementProfile {
  const normalized = jobRole.toLowerCase().trim();
  if (ROLE_PROFILES[normalized]) return ROLE_PROFILES[normalized];

  // Partial match in dictionary
  for (const [key, profile] of Object.entries(ROLE_PROFILES)) {
    if (normalized.includes(key) || key.includes(normalized)) {
      return profile;
    }
  }

  return generateFallbackProfile(jobRole, department);
}

/**
 * Deterministically analyzes the student's resume against their chosen target job role.
 */
export function analyzeRoleRequirements({
  candidateSkills = [],
  department = "CSE",
  selectedJobRole,
  academicStage = "2nd_year",
}: {
  candidateSkills?: string[];
  department?: string | null;
  selectedJobRole: string;
  academicStage?: string | null;
}): RoleAnalysisResult {
  const role = selectedJobRole?.trim() || "Software Developer";
  const dept = department || "CSE";
  const profile = getRoleProfile(role, dept);

  const candidateSkillSet = new Set(
    (candidateSkills || []).map((s) => s.toLowerCase().trim().replace(/[-_.]/g, ""))
  );

  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];

  for (const req of profile.requiredSkills) {
    const cleanReq = req.toLowerCase().trim().replace(/[-_.]/g, "");
    const hasSkill =
      candidateSkillSet.has(cleanReq) ||
      (candidateSkills || []).some((cs) => {
        const cleanCandidate = cs.toLowerCase().trim().replace(/[-_.]/g, "");
        return cleanCandidate.includes(cleanReq) || cleanReq.includes(cleanCandidate);
      });

    if (hasSkill) {
      matchedSkills.push(req);
    } else {
      missingSkills.push(req);
    }
  }

  const matchRatio =
    profile.requiredSkills.length > 0
      ? matchedSkills.length / profile.requiredSkills.length
      : 0.5;

  const matchPercentage = Math.round(matchRatio * 100);

  let roleRelevance: RoleAnalysisResult["roleRelevance"] = "Foundational / Developing";
  if (matchPercentage >= 70) {
    roleRelevance = "Strong Match";
  } else if (matchPercentage >= 40) {
    roleRelevance = "Moderate Match";
  }

  const nextMilestone = missingSkills.length > 0
    ? `Master ${missingSkills.slice(0, 2).join(" & ")} and build 1 targeted project.`
    : `Advance to specialized certifications and mock interviews for ${role}.`;

  return {
    selectedJobRole: role,
    department: dept,
    matchPercentage,
    roleRelevance,
    matchingSkills: matchedSkills,
    missingSkills,
    requiredSkills: profile.requiredSkills,
    focusDomains: profile.focusDomains,
    recommendedProjects: profile.recommendedProjects,
    recommendedCertifications: profile.recommendedCertifications,
    careerGuidance: profile.careerGuidance,
    nextMilestone,
  };
}
