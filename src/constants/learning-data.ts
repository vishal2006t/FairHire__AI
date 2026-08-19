/**
 * AI Learning Portal - Structured Learning Resource Catalog
 *
 * Provides curated Free YouTube courses and Premium Demo tracks
 * mapped to engineering departments, target job roles, and specific skill gaps.
 */

export interface LearningModule {
  id: string;
  title: string;
  duration: string;
  videoUrl: string;
  description: string;
  summaryPoints: string[];
}

export interface TrainerQuestion {
  id: string;
  question: string;
  category: string;
  expectedConcepts: string[];
  sampleGoodAnswer: string;
  hints: string;
}

export interface CourseAssignment {
  id: string;
  title: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  estimatedTime: string;
  description: string;
  requirements: string[];
  rubric: {
    functionality: number;
    codeQuality: number;
    concepts: number;
    uiUx: number;
    bestPractices: number;
  };
}

export interface LearningCourse {
  id: string;
  title: string;
  description: string;
  skill: string;
  department: string;
  targetRoles: string[];
  type: "FREE_YOUTUBE" | "PREMIUM";
  price: number; // in INR (0 for free, e.g. 999 for demo premium)
  currency: string;
  youtubeUrl: string;
  duration: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  rating: number;
  studentsEnrolled: number;
  featured?: boolean;
  modules: LearningModule[];
  trainerQuestions: TrainerQuestion[];
  assignment: CourseAssignment;
}

export const LEARNING_COURSES: LearningCourse[] = [
  // 1. FREE: React Fundamentals
  {
    id: "course-react-fundamentals",
    title: "React Fundamentals & Modern Hooks",
    description: "Master component architecture, state, props, useEffect, and responsive UI building with hands-on projects.",
    skill: "React",
    department: "CSE",
    targetRoles: ["Frontend Developer", "Full Stack Developer", "Software Developer", "Web Developer"],
    type: "FREE_YOUTUBE",
    price: 0,
    currency: "INR",
    youtubeUrl: "https://www.youtube.com/watch?v=bMknfKXIFA8",
    duration: "4 hours",
    difficulty: "Beginner",
    rating: 4.9,
    studentsEnrolled: 14200,
    featured: true,
    modules: [
      {
        id: "react-m1",
        title: "React Basics & JSX Architecture",
        duration: "45 mins",
        videoUrl: "https://www.youtube.com/watch?v=bMknfKXIFA8",
        description: "Understanding the Virtual DOM, JSX syntax, and setting up Vite + React projects.",
        summaryPoints: ["Virtual DOM vs Real DOM", "JSX compilation rules", "Component tree rendering"],
      },
      {
        id: "react-m2",
        title: "Components, Props & State Management",
        duration: "60 mins",
        videoUrl: "https://www.youtube.com/watch?v=bMknfKXIFA8",
        description: "Building reusable functional components, passing props, and managing local state with useState.",
        summaryPoints: ["Unidirectional data flow", "Destructuring props", "useState immutability patterns"],
      },
      {
        id: "react-m3",
        title: "Effects, API Fetching & Lifecycle",
        duration: "55 mins",
        videoUrl: "https://www.youtube.com/watch?v=bMknfKXIFA8",
        description: "Side effects with useEffect, async data fetching from REST APIs, and cleanup functions.",
        summaryPoints: ["Dependency array rules", "Handling loading and error states", "Preventing memory leaks"],
      },
      {
        id: "react-m4",
        title: "Forms, Events & Conditional Rendering",
        duration: "50 mins",
        videoUrl: "https://www.youtube.com/watch?v=bMknfKXIFA8",
        description: "Controlled form inputs, validation techniques, conditional rendering with ternary operators.",
        summaryPoints: ["Controlled vs uncontrolled inputs", "Form submission handling", "Dynamic lists and keys"],
      },
    ],
    trainerQuestions: [
      {
        id: "q-react-1",
        question: "What is a React component, and why are components useful?",
        category: "React Concepts",
        expectedConcepts: ["reusable UI", "props/state", "JSX", "functional component", "isolation"],
        sampleGoodAnswer: "A React component is a self-contained, reusable piece of UI that manages its own rendering and state logic. Components accept inputs called props and return JSX describing what should appear on screen.",
        hints: "Mention reusability, props input, and returning JSX.",
      },
      {
        id: "q-react-2",
        question: "Explain the difference between state and props in React.",
        category: "State Management",
        expectedConcepts: ["props immutable", "passed from parent", "state mutable locally", "re-render trigger"],
        sampleGoodAnswer: "Props are read-only inputs passed from a parent component to configure child behavior. State is mutable local data managed directly inside the component using useState, which triggers re-renders when updated.",
        hints: "Contrast ownership, mutability, and how updates cause re-renders.",
      },
      {
        id: "q-react-3",
        question: "How does the useEffect hook work and when should you provide a cleanup function?",
        category: "Hooks & Lifecycle",
        expectedConcepts: ["side effects", "dependency array", "cleanup on unmount/re-run", "event listeners/timers"],
        sampleGoodAnswer: "useEffect executes side effects such as data fetching or subscriptions after rendering. The dependency array controls when it re-runs. A returned cleanup function executes before the effect runs again or on unmount to clear timers, subscriptions, or listeners.",
        hints: "Mention side effects, dependencies, and clearing timers or subscriptions.",
      },
    ],
    assignment: {
      id: "assign-react-todo",
      title: "Build an Interactive React Todo Application",
      difficulty: "Beginner",
      estimatedTime: "2–3 hours",
      description: "Develop a responsive React Todo application with state persistence, category filtering, and task completion metrics.",
      requirements: [
        "Add, edit, and delete tasks",
        "Mark tasks as completed with visual status updates",
        "Filter tasks by All, Active, and Completed",
        "Persist tasks in localStorage so data survives refresh",
        "Responsive, modern UI with empty state indicators",
      ],
      rubric: {
        functionality: 30,
        codeQuality: 20,
        concepts: 25,
        uiUx: 10,
        bestPractices: 15,
      },
    },
  },

  // 2. FREE: JavaScript Fundamentals
  {
    id: "course-javascript-fundamentals",
    title: "Modern JavaScript (ES6+) for Developers",
    description: "Deep dive into closures, promises, async/await, event loop, prototypes, and ES6+ features required for technical interviews.",
    skill: "JavaScript",
    department: "CSE",
    targetRoles: ["Frontend Developer", "Backend Developer", "Full Stack Developer", "Software Developer"],
    type: "FREE_YOUTUBE",
    price: 0,
    currency: "INR",
    youtubeUrl: "https://www.youtube.com/watch?v=hdI2bqOjy3c",
    duration: "5 hours",
    difficulty: "Beginner",
    rating: 4.8,
    studentsEnrolled: 21000,
    modules: [
      {
        id: "js-m1",
        title: "Scope, Hoisting & Closures",
        duration: "60 mins",
        videoUrl: "https://www.youtube.com/watch?v=hdI2bqOjy3c",
        description: "Lexical scope, execution context, let/const vs var, and practical closure patterns.",
        summaryPoints: ["Lexical environment", "Function closure memory retention", "Block scope"],
      },
      {
        id: "js-m2",
        title: "Asynchronous JavaScript & Event Loop",
        duration: "75 mins",
        videoUrl: "https://www.youtube.com/watch?v=hdI2bqOjy3c",
        description: "Call stack, microtask vs macrotask queue, Promises, and async/await syntax.",
        summaryPoints: ["Single-threaded event loop", "Promise chaining", "try/catch error propagation"],
      },
      {
        id: "js-m3",
        title: "Modern ES6+ Arrays, Objects & Destructuring",
        duration: "50 mins",
        videoUrl: "https://www.youtube.com/watch?v=hdI2bqOjy3c",
        description: "map, filter, reduce, spread/rest operators, optional chaining, and nullish coalescing.",
        summaryPoints: ["Immutable array transformations", "Object destructuring", "Higher-order functions"],
      },
    ],
    trainerQuestions: [
      {
        id: "q-js-1",
        question: "Explain what a Closure is in JavaScript with an example.",
        category: "Core JavaScript",
        expectedConcepts: ["inner function", "outer lexical scope", "variable retention", "private variables"],
        sampleGoodAnswer: "A closure is a function that remembers and accesses variables from its outer lexical scope even after that outer function has finished executing. It is commonly used for data privacy and factory functions.",
        hints: "Explain inner functions retaining outer variables.",
      },
      {
        id: "q-js-2",
        question: "What is the difference between synchronous and asynchronous code in JavaScript?",
        category: "Async JS",
        expectedConcepts: ["blocking vs non-blocking", "event loop", "callbacks", "promises"],
        sampleGoodAnswer: "Synchronous code executes sequentially and blocks execution until each line completes. Asynchronous code allows time-consuming tasks (like network requests) to run in the background without blocking the main thread.",
        hints: "Mention the single-threaded nature and non-blocking execution.",
      },
    ],
    assignment: {
      id: "assign-js-async",
      title: "Interactive GitHub User Finder & Repo Explorer",
      difficulty: "Beginner",
      estimatedTime: "2 hours",
      description: "Build a vanilla JS or modern TypeScript application that fetches and visualizes GitHub user stats using the GitHub REST API.",
      requirements: [
        "Fetch user data asynchronously using fetch() and async/await",
        "Handle 404 (User not found) and rate limit errors gracefully",
        "Render user profile card, avatar, top 5 repositories, and follower counts",
        "Debounce search input to prevent redundant API calls",
      ],
      rubric: {
        functionality: 30,
        codeQuality: 25,
        concepts: 20,
        uiUx: 10,
        bestPractices: 15,
      },
    },
  },

  // 3. FREE: SQL & Relational Databases
  {
    id: "course-sql-basics",
    title: "SQL & Database Queries Masterclass",
    description: "Write high-performance SQL queries: Joins, Aggregations, Group By, Subqueries, Window Functions, and Schema Design.",
    skill: "SQL",
    department: "CSE",
    targetRoles: ["Data Analyst", "Business Analyst", "Backend Developer", "Data Scientist", "Software Developer"],
    type: "FREE_YOUTUBE",
    price: 0,
    currency: "INR",
    youtubeUrl: "https://www.youtube.com/watch?v=HXV3zeRR3h4",
    duration: "4.5 hours",
    difficulty: "Beginner",
    rating: 4.9,
    studentsEnrolled: 18500,
    featured: true,
    modules: [
      {
        id: "sql-m1",
        title: "Relational Foundations & SELECT Queries",
        duration: "50 mins",
        videoUrl: "https://www.youtube.com/watch?v=HXV3zeRR3h4",
        description: "Database tables, primary/foreign keys, WHERE clauses, and ORDER BY sorting.",
        summaryPoints: ["Table normalization", "Filtering operators", "Data types"],
      },
      {
        id: "sql-m2",
        title: "Joins: INNER, LEFT, RIGHT & FULL OUTER",
        duration: "65 mins",
        videoUrl: "https://www.youtube.com/watch?v=HXV3zeRR3h4",
        description: "Connecting multiple relational tables with different join strategies and handling NULL values.",
        summaryPoints: ["Join logic and Venn diagrams", "Multi-table joins", "ON vs WHERE conditions"],
      },
      {
        id: "sql-m3",
        title: "Aggregations, GROUP BY & HAVING",
        duration: "55 mins",
        videoUrl: "https://www.youtube.com/watch?v=HXV3zeRR3h4",
        description: "Calculating COUNT, SUM, AVG, MIN, MAX grouped by categories and filtering aggregated data.",
        summaryPoints: ["GROUP BY fundamentals", "HAVING vs WHERE", "Aggregate expressions"],
      },
    ],
    trainerQuestions: [
      {
        id: "q-sql-1",
        question: "Explain the difference between WHERE and HAVING clauses in SQL.",
        category: "SQL Queries",
        expectedConcepts: ["WHERE filters rows before grouping", "HAVING filters aggregated groups", "aggregate functions in HAVING"],
        sampleGoodAnswer: "WHERE filters individual table rows before any aggregation or grouping occurs. HAVING filters aggregated data groups produced by the GROUP BY clause and can evaluate aggregate functions like SUM or COUNT.",
        hints: "Highlight row-level vs group-level filtering.",
      },
    ],
    assignment: {
      id: "assign-sql-sales",
      title: "E-Commerce Customer & Revenue SQL Analysis",
      difficulty: "Beginner",
      estimatedTime: "2 hours",
      description: "Write 8 analytical SQL queries to answer critical business intelligence questions on customer purchase patterns.",
      requirements: [
        "Calculate Monthly Recurring Revenue (MRR) and month-over-month growth",
        "Identify top 10 highest-value customers using Joins and Aggregations",
        "Determine the average order value (AOV) per product category",
        "Find inactive customers who have not placed an order in the last 90 days",
      ],
      rubric: {
        functionality: 35,
        codeQuality: 20,
        concepts: 25,
        uiUx: 5,
        bestPractices: 15,
      },
    },
  },

  // 4. FREE: Python Fundamentals
  {
    id: "course-python-fundamentals",
    title: "Python Programming & Problem Solving",
    description: "Learn Python from scratch: data structures, OOP, file handling, libraries, and algorithm implementation.",
    skill: "Python",
    department: "CSE",
    targetRoles: ["Python Developer", "AI/ML Engineer", "Data Scientist", "Data Analyst", "Backend Developer"],
    type: "FREE_YOUTUBE",
    price: 0,
    currency: "INR",
    youtubeUrl: "https://www.youtube.com/watch?v=_uQrJ0TkZlc",
    duration: "6 hours",
    difficulty: "Beginner",
    rating: 4.9,
    studentsEnrolled: 32000,
    modules: [
      {
        id: "py-m1",
        title: "Python Basics, Lists, Dictionaries & Tuples",
        duration: "60 mins",
        videoUrl: "https://www.youtube.com/watch?v=_uQrJ0TkZlc",
        description: "Variables, list comprehensions, dictionary operations, and sets.",
        summaryPoints: ["Mutability differences", "Dictionary lookups O(1)", "List comprehensions"],
      },
      {
        id: "py-m2",
        title: "Functions, Modules & Object-Oriented Programming",
        duration: "70 mins",
        videoUrl: "https://www.youtube.com/watch?v=_uQrJ0TkZlc",
        description: "Defining functions, *args/**kwargs, classes, inheritance, and magic methods.",
        summaryPoints: ["OOP encapsulation", "Inheritance and polymorphism", "Dunder methods"],
      },
    ],
    trainerQuestions: [
      {
        id: "q-py-1",
        question: "Explain the difference between a list and a tuple in Python.",
        category: "Python Core",
        expectedConcepts: ["list mutable", "tuple immutable", "memory footprint", "hashable dictionary key"],
        sampleGoodAnswer: "Lists are mutable (elements can be modified, appended, or removed) and use square brackets. Tuples are immutable (cannot be changed after creation), use parentheses, are faster, and can be used as dictionary keys.",
        hints: "Mention mutability and performance.",
      },
    ],
    assignment: {
      id: "assign-py-cli",
      title: "Command-Line Expense Tracker & Financial Summarizer",
      difficulty: "Beginner",
      estimatedTime: "2 hours",
      description: "Build a Python CLI application that logs expenses, parses CSV data, and produces formatted financial summaries.",
      requirements: [
        "Add, categorize, and list expenses with timestamps",
        "Save and read data from local JSON or CSV files",
        "Generate monthly category spending reports with percentages",
        "Validate user inputs and handle file I/O exceptions",
      ],
      rubric: {
        functionality: 30,
        codeQuality: 25,
        concepts: 20,
        uiUx: 10,
        bestPractices: 15,
      },
    },
  },

  // 5. FREE: Power BI Basics
  {
    id: "course-powerbi-basics",
    title: "Power BI Business Intelligence & Dashboards",
    description: "Transform raw data into executive dashboards with DAX measures, data modeling, and interactive KPI visuals.",
    skill: "Power BI",
    department: "CSE",
    targetRoles: ["Business Analyst", "Data Analyst", "BI Developer"],
    type: "FREE_YOUTUBE",
    price: 0,
    currency: "INR",
    youtubeUrl: "https://www.youtube.com/watch?v=3u7MQz1EyPY",
    duration: "3.5 hours",
    difficulty: "Beginner",
    rating: 4.8,
    studentsEnrolled: 9800,
    modules: [
      {
        id: "pbi-m1",
        title: "Power Query Data Ingestion & Transformation",
        duration: "50 mins",
        videoUrl: "https://www.youtube.com/watch?v=3u7MQz1EyPY",
        description: "Connecting data sources, cleaning missing values, pivoting columns, and ETL workflows.",
        summaryPoints: ["ETL in Power Query", "Column type transformations", "Data profiling"],
      },
      {
        id: "pbi-m2",
        title: "Data Modeling & DAX Measures",
        duration: "60 mins",
        videoUrl: "https://www.youtube.com/watch?v=3u7MQz1EyPY",
        description: "Star schema design, relationships, CALCULATE, SUMX, and Time Intelligence DAX.",
        summaryPoints: ["One-to-many relationships", "Row context vs Filter context", "CALCULATE function"],
      },
    ],
    trainerQuestions: [
      {
        id: "q-pbi-1",
        question: "What is the difference between a Calculated Column and a Measure in Power BI?",
        category: "Power BI & DAX",
        expectedConcepts: ["calculated column evaluated row-by-row during refresh", "measure evaluated dynamically based on filter context", "memory usage"],
        sampleGoodAnswer: "Calculated columns are computed row-by-row during data refresh and stored in memory. Measures are calculated dynamically on-the-fly based on visual filters and slicers, consuming minimal storage.",
        hints: "Contrast memory storage with dynamic filter-context calculation.",
      },
    ],
    assignment: {
      id: "assign-pbi-dashboard",
      title: "Interactive Retail Sales Performance Dashboard",
      difficulty: "Beginner",
      estimatedTime: "2 hours",
      description: "Create an interactive multi-page Power BI dashboard with regional slicers, KPI cards, and sales trend lines.",
      requirements: [
        "Import and model customer, sales, and product tables",
        "Create DAX measures for Total Revenue, Profit Margin %, and YoY Growth",
        "Include dynamic slicers for Year, Region, and Product Category",
        "Format charts with consistent corporate color palettes and tooltips",
      ],
      rubric: {
        functionality: 30,
        codeQuality: 20,
        concepts: 25,
        uiUx: 15,
        bestPractices: 10,
      },
    },
  },

  // 6. FREE: Embedded Systems & C
  {
    id: "course-embedded-c",
    title: "Embedded C & Microcontroller Architecture",
    description: "Write bare-metal register drivers, GPIO, timers, ADC, UART, and SPI protocols for ARM Cortex and STM32.",
    skill: "Embedded C",
    department: "ECE",
    targetRoles: ["Embedded Engineer", "IoT Engineer", "Hardware Engineer", "Firmware Developer"],
    type: "FREE_YOUTUBE",
    price: 0,
    currency: "INR",
    youtubeUrl: "https://www.youtube.com/watch?v=4YmDCOKkPqo",
    duration: "5 hours",
    difficulty: "Intermediate",
    rating: 4.8,
    studentsEnrolled: 6400,
    modules: [
      {
        id: "emb-m1",
        title: "Memory Mapping & Bitwise Register Manipulation",
        duration: "55 mins",
        videoUrl: "https://www.youtube.com/watch?v=4YmDCOKkPqo",
        description: "Pointers, memory-mapped I/O, setting/clearing bits, and volatile keyword.",
        summaryPoints: ["Volatile keyword in embedded", "Bit masks & shifting", "Hardware registers"],
      },
    ],
    trainerQuestions: [
      {
        id: "q-emb-1",
        question: "Why is the volatile keyword essential in Embedded C programming?",
        category: "Embedded C",
        expectedConcepts: ["prevents compiler optimization", "hardware register changes", "interrupt service routines", "shared memory"],
        sampleGoodAnswer: "The volatile keyword tells the compiler that a variable's value can change unexpectedly at any time (e.g. by hardware or an ISR). It prevents the compiler from optimizing away repeated memory reads.",
        hints: "Mention compiler optimizations and hardware register modifications.",
      },
    ],
    assignment: {
      id: "assign-emb-driver",
      title: "Bare-Metal GPIO & UART Driver Implementation",
      difficulty: "Intermediate",
      estimatedTime: "3 hours",
      description: "Write C drivers for STM32/ARM to configure GPIO pins and transmit ASCII telemetry over UART.",
      requirements: [
        "Configure RCC clock and GPIO pin modes using direct memory registers",
        "Implement non-blocking UART transmit and receive functions",
        "Implement circular ring buffer for incoming character stream",
      ],
      rubric: {
        functionality: 35,
        codeQuality: 25,
        concepts: 25,
        uiUx: 0,
        bestPractices: 15,
      },
    },
  },

  // 7. PREMIUM DEMO: Advanced React & Next.js Developer Track
  {
    id: "course-advanced-react",
    title: "Advanced React & Next.js Enterprise Track",
    description: "Production-grade React: Server Components (RSC), Turbopack, Zustand/Redux, WebSockets, Performance Optimization, and System Design.",
    skill: "React",
    department: "CSE",
    targetRoles: ["Frontend Developer", "Full Stack Developer", "Software Developer"],
    type: "PREMIUM",
    price: 999,
    currency: "INR",
    youtubeUrl: "https://www.youtube.com/watch?v=843nec-IvW0",
    duration: "6 weeks · 24 hours",
    difficulty: "Advanced",
    rating: 4.98,
    studentsEnrolled: 5400,
    featured: true,
    modules: [
      {
        id: "adv-react-m1",
        title: "React Server Components (RSC) & Streaming SSR",
        duration: "2 hours",
        videoUrl: "https://www.youtube.com/watch?v=843nec-IvW0",
        description: "Server Actions, streaming data with Suspense, client/server boundaries, and layout composition.",
        summaryPoints: ["Zero bundle size components", "Streaming SSR with Suspense", "Server action validation"],
      },
      {
        id: "adv-react-m2",
        title: "State Architecture & Zustand / RTK Query",
        duration: "2.5 hours",
        videoUrl: "https://www.youtube.com/watch?v=843nec-IvW0",
        description: "Complex global state, optimistic UI updates, cache invalidation, and normalized stores.",
        summaryPoints: ["Zustand lightweight stores", "Optimistic mutations", "Normalized caching"],
      },
      {
        id: "adv-react-m3",
        title: "Web Performance, Memory Profiling & a11y",
        duration: "2 hours",
        videoUrl: "https://www.youtube.com/watch?v=843nec-IvW0",
        description: "Core Web Vitals (LCP, INP, CLS), React Profiler, memoization strategies, and WCAG accessibility standards.",
        summaryPoints: ["useMemo & useCallback profiling", "Virtualization for large lists", "ARIA accessibility patterns"],
      },
    ],
    trainerQuestions: [
      {
        id: "q-adv-1",
        question: "Explain how React Server Components (RSC) differ from traditional Client Components.",
        category: "Next.js & RSC",
        expectedConcepts: ["zero client bundle size", "direct database access on server", "cannot use useState/browser APIs", "streamed to client"],
        sampleGoodAnswer: "React Server Components execute strictly on the server during build or request time, shipping zero JavaScript to the client bundle. They can access databases directly, while Client Components handle interactive UI states using useState/useEffect in the browser.",
        hints: "Focus on bundle size, where code executes, and interactivity.",
      },
    ],
    assignment: {
      id: "assign-adv-saas",
      title: "Real-Time SaaS Collaborative Canvas & Kanban Board",
      difficulty: "Advanced",
      estimatedTime: "4–6 hours",
      description: "Build a full-featured SaaS project with optimistic updates, drag-and-drop, real-time sync, and enterprise design patterns.",
      requirements: [
        "Implement Next.js App Router with Server Actions and optimistic UI",
        "Real-time state synchronization using WebSockets or SSE",
        "Role-based access control (Admin, Member, Viewer)",
        "WCAG 2.1 AA accessible with dark/light mode and keyboard navigation",
      ],
      rubric: {
        functionality: 30,
        codeQuality: 20,
        concepts: 25,
        uiUx: 10,
        bestPractices: 15,
      },
    },
  },

  // 8. PREMIUM DEMO: Full Stack Developer Bootcamp
  {
    id: "course-fullstack-dev",
    title: "Full Stack Software Engineering Masterclass",
    description: "End-to-end web architecture: Node.js, Express, PostgreSQL, MongoDB, Docker, Redis, CI/CD, and Cloud Deployment.",
    skill: "Full Stack",
    department: "CSE",
    targetRoles: ["Full Stack Developer", "Software Developer", "Backend Developer"],
    type: "PREMIUM",
    price: 1499,
    currency: "INR",
    youtubeUrl: "https://www.youtube.com/watch?v=nu_pCVPKzTk",
    duration: "8 weeks · 32 hours",
    difficulty: "Advanced",
    rating: 4.95,
    studentsEnrolled: 8200,
    modules: [
      {
        id: "fs-m1",
        title: "Enterprise REST & GraphQL API Design",
        duration: "3 hours",
        videoUrl: "https://www.youtube.com/watch?v=nu_pCVPKzTk",
        description: "Schema validation with Zod, JWT/OAuth2 authentication, rate limiting, and OpenAPI specs.",
        summaryPoints: ["JWT secure cookie storage", "Rate limiting with Redis", "Zod request parsing"],
      },
      {
        id: "fs-m2",
        title: "Database Performance, Indexing & Transactions",
        duration: "3.5 hours",
        videoUrl: "https://www.youtube.com/watch?v=nu_pCVPKzTk",
        description: "PostgreSQL query execution plans (EXPLAIN ANALYZE), B-Tree indexing, ACID transactions, and connection pooling.",
        summaryPoints: ["Index types & query plans", "ACID isolation levels", "Prisma & Mongoose patterns"],
      },
    ],
    trainerQuestions: [
      {
        id: "q-fs-1",
        question: "How do database indexes improve query performance, and what are their trade-offs?",
        category: "System Design & DB",
        expectedConcepts: ["B-Tree lookup O(log N)", "faster SELECT queries", "slower INSERT/UPDATE/DELETE", "additional storage space"],
        sampleGoodAnswer: "Database indexes create separate B-Tree data structures that allow the database engine to find matching rows in O(log N) time instead of scanning every table row. Trade-offs include additional disk storage and slower write operations (INSERT/UPDATE/DELETE) because the index must be updated with each write.",
        hints: "Explain lookup speedups vs write overhead and disk space.",
      },
    ],
    assignment: {
      id: "assign-fs-marketplace",
      title: "Scalable Multi-Vendor Marketplace API & Frontend",
      difficulty: "Advanced",
      estimatedTime: "5–8 hours",
      description: "Build an end-to-end full-stack marketplace with product catalog, order processing transactions, and admin analytics.",
      requirements: [
        "ACID transactional order placement with inventory lock",
        "Redis cache layer for hot product listings",
        "Docker container configuration for app, database, and Redis",
        "Automated CI/CD workflow with unit and integration tests",
      ],
      rubric: {
        functionality: 30,
        codeQuality: 25,
        concepts: 25,
        uiUx: 5,
        bestPractices: 15,
      },
    },
  },

  // 9. PREMIUM DEMO: Machine Learning Career Track
  {
    id: "course-ml-track",
    title: "Applied Machine Learning & Deep Learning Career Track",
    description: "Scikit-Learn, PyTorch, Deep Neural Networks, NLP with Hugging Face, Computer Vision, and MLOps deployment.",
    skill: "Machine Learning",
    department: "AI & DS",
    targetRoles: ["Machine Learning Engineer", "AI Engineer", "Data Scientist"],
    type: "PREMIUM",
    price: 1999,
    currency: "INR",
    youtubeUrl: "https://www.youtube.com/watch?v=i_LwzRVP7bg",
    duration: "10 weeks · 40 hours",
    difficulty: "Advanced",
    rating: 4.96,
    studentsEnrolled: 4100,
    featured: true,
    modules: [
      {
        id: "ml-m1",
        title: "Feature Engineering & Scikit-Learn Pipelines",
        duration: "3 hours",
        videoUrl: "https://www.youtube.com/watch?v=i_LwzRVP7bg",
        description: "Data imputation, categorical encoding, feature scaling, cross-validation, and hyperparameter tuning with GridSearchCV.",
        summaryPoints: ["Preventing data leakage", "Robust scaling", "Cross-validation strategies"],
      },
      {
        id: "ml-m2",
        title: "Deep Learning with PyTorch & Neural Networks",
        duration: "4 hours",
        videoUrl: "https://www.youtube.com/watch?v=i_LwzRVP7bg",
        description: "Tensors, autograd, backpropagation, CNNs for image classification, and Transfer Learning.",
        summaryPoints: ["Gradient descent & optimizers", "Loss functions", "Preventing overfitting with Dropout"],
      },
    ],
    trainerQuestions: [
      {
        id: "q-ml-1",
        question: "Explain the Bias-Variance tradeoff in Machine Learning.",
        category: "Machine Learning Concepts",
        expectedConcepts: ["high bias = underfitting", "high variance = overfitting", "model complexity curve", "regularization"],
        sampleGoodAnswer: "The bias-variance tradeoff represents the balance between underfitting and overfitting. High bias occurs when a model is overly simplistic and misses underlying patterns. High variance occurs when a model memorizes noise in the training data and fails to generalize to unseen test data.",
        hints: "Mention underfitting vs overfitting and model generalization.",
      },
    ],
    assignment: {
      id: "assign-ml-pipeline",
      title: "End-to-End Predictive Maintenance & Anomaly Detection Pipeline",
      difficulty: "Advanced",
      estimatedTime: "6 hours",
      description: "Develop, evaluate, and deploy a machine learning model to predict equipment failure with FastAPI serving.",
      requirements: [
        "Data preprocessing with automated feature extraction",
        "Benchmarking at least 3 models (Random Forest, XGBoost, Neural Net)",
        "Evaluation using Precision-Recall AUC and Confusion Matrix",
        "FastAPI REST endpoint accepting sensor input and returning inference with confidence score",
      ],
      rubric: {
        functionality: 30,
        codeQuality: 25,
        concepts: 25,
        uiUx: 5,
        bestPractices: 15,
      },
    },
  },
];

/**
 * Filter learning resources dynamically based on candidate profile, department, target role, and skill gaps.
 */
export function getRecommendedCourses({
  candidateSkills = [],
  department = "CSE",
  targetRole = "Frontend Developer",
  skillGaps = [],
}: {
  candidateSkills?: string[];
  department?: string | null;
  targetRole?: string | null;
  skillGaps?: string[];
}): {
  recommended: LearningCourse[];
  allCourses: LearningCourse[];
  freeCourses: LearningCourse[];
  premiumCourses: LearningCourse[];
} {
  const normRole = (targetRole || "Software Developer").toLowerCase();
  const normDept = (department || "CSE").toUpperCase();
  const gapSet = new Set((skillGaps || []).map((g) => g.toLowerCase().trim()));
  const ownedSet = new Set((candidateSkills || []).map((s) => s.toLowerCase().trim()));

  const scoredCourses = LEARNING_COURSES.map((course) => {
    let score = 0;
    const courseSkill = course.skill.toLowerCase();

    // 1. Prioritize courses addressing verified skill gaps
    if (gapSet.has(courseSkill) || skillGaps.some((g) => g.toLowerCase().includes(courseSkill))) {
      score += 50;
    }

    // 2. Prioritize courses matching target job role
    if (course.targetRoles.some((r) => normRole.includes(r.toLowerCase()) || r.toLowerCase().includes(normRole))) {
      score += 30;
    }

    // 3. Department matching
    if (course.department === normDept || normDept.includes(course.department)) {
      score += 15;
    }

    // 4. Featured boost
    if (course.featured) {
      score += 5;
    }

    return { course, score };
  });

  scoredCourses.sort((a, b) => b.score - a.score);

  const recommended = scoredCourses.map((s) => s.course).slice(0, 6);
  const freeCourses = LEARNING_COURSES.filter((c) => c.type === "FREE_YOUTUBE");
  const premiumCourses = LEARNING_COURSES.filter((c) => c.type === "PREMIUM");

  return {
    recommended,
    allCourses: LEARNING_COURSES,
    freeCourses,
    premiumCourses,
  };
}
