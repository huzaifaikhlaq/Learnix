import { deterministicUuid } from './ids.js';
import { DEMO_INSTRUCTORS } from './users.js';

export type DemoCourseStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type DemoLessonKind = 'VIDEO' | 'TEXT';
export type DemoLiveClassStatus = 'SCHEDULED' | 'ENDED' | 'CANCELED';

export type DemoOptionFixture = {
  id: string;
  text: string;
  isCorrect: boolean;
};

export type DemoQuestionFixture = {
  id: string;
  text: string;
  position: number;
  points: number;
  options: ReadonlyArray<DemoOptionFixture>;
};

export type DemoQuizFixture = {
  id: string;
  courseId: string;
  title: string;
  passPercent: number;
  required: boolean;
  questions: ReadonlyArray<DemoQuestionFixture>;
};

export type DemoLessonFixture = {
  id: string;
  sectionId: string;
  courseId: string;
  title: string;
  position: number;
  kind: DemoLessonKind;
  body: string;
  mediaAssetId: string | null;
  required: boolean;
};

export type DemoSectionFixture = {
  id: string;
  courseId: string;
  title: string;
  position: number;
  lessons: ReadonlyArray<DemoLessonFixture>;
};

export type DemoCourseFixture = {
  id: string;
  instructorId: string;
  title: string;
  slug: string;
  description: string;
  thumbnailUrl: string | null;
  priceCents: number;
  currency: 'USD';
  status: DemoCourseStatus;
  sections: ReadonlyArray<DemoSectionFixture>;
  quiz: DemoQuizFixture;
};

export type DemoLiveClassFixture = {
  id: string;
  courseId: string;
  title: string;
  startsAt: string;
  endsAt: string;
  roomName: string;
  status: DemoLiveClassStatus;
};

export type DemoMediaAssetFixture = {
  id: string;
  lessonId: string;
  courseId: string;
  instructorId: string;
  sourceKey: string;
  hlsPrefix: string | null;
  status: 'READY' | 'AWAITING_UPLOAD';
  mimeType: 'video/mp4';
  uploadSessionId: string;
  processingJobId: string | null;
  processingJobKey: string | null;
};

type QuestionSeed = {
  text: string;
  options: readonly [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
};

type SectionSeed = {
  title: string;
  lessons: readonly [
    { title: string; kind: DemoLessonKind; body: string; hasReadyAsset?: boolean; hasAwaitingAsset?: boolean },
    { title: string; kind: DemoLessonKind; body: string; hasReadyAsset?: boolean; hasAwaitingAsset?: boolean },
    { title: string; kind: DemoLessonKind; body: string; hasReadyAsset?: boolean; hasAwaitingAsset?: boolean },
  ];
};

type CourseSeed = {
  key: string;
  instructorIndex: 0 | 1 | 2 | 3 | 4;
  title: string;
  slug: string;
  description: string;
  priceCents: number;
  status: DemoCourseStatus;
  sections: readonly [SectionSeed, SectionSeed, SectionSeed];
  quizTitle: string;
  passPercent: number;
  questions: readonly QuestionSeed[];
};

const COURSE_SEEDS: readonly CourseSeed[] = [
  {
    key: 'js-fundamentals',
    instructorIndex: 0,
    title: 'JavaScript Fundamentals',
    slug: 'javascript-fundamentals-demo',
    description:
      'Master variables, lexical scoping, closures, asynchronous promises, and modern ES2022 patterns for reliable browser and Node.js applications.',
    priceCents: 0,
    status: 'PUBLISHED',
    sections: [
      {
        title: 'Core Syntax and Types',
        lessons: [
          {
            title: 'Bindings with const, let, and Block Scope',
            kind: 'VIDEO',
            hasReadyAsset: true,
            body: 'Prefer const for bindings that are not reassigned and let for loop counters or state variables. Block scoping prevents accidental leakage outside conditionals and loops.',
          },
          {
            title: 'Primitive Values, Objects, and Equality',
            kind: 'TEXT',
            body: 'JavaScript distinguishes immutable primitives such as string, number, boolean, undefined, null, symbol, and bigint from mutable object references. Use strict equality (===) to avoid implicit type coercion bugs.',
          },
          {
            title: 'Destructuring, Spread, and Rest Parameters',
            kind: 'TEXT',
            body: 'Destructuring unpacks array elements and object properties cleanly at function boundaries. Rest parameters capture trailing arguments as real arrays without relying on the legacy arguments object.',
          },
        ],
      },
      {
        title: 'Functions, Closures, and Arrays',
        lessons: [
          {
            title: 'Lexical Closures and Private State',
            kind: 'VIDEO',
            hasReadyAsset: true,
            body: 'A closure retains access to variables from its enclosing lexical environment even after the outer function returns, enabling factory functions and encapsulated counters.',
          },
          {
            title: 'Transforming Collections with map, filter, and reduce',
            kind: 'TEXT',
            body: 'Pure array methods express data pipelines declaratively without mutating source arrays. Chain filter and map for clarity, and reserve reduce for single-pass aggregations.',
          },
          {
            title: 'Error Handling with try, catch, and Custom Errors',
            kind: 'TEXT',
            body: 'Throw Error subclasses with meaningful context rather than raw strings so stack traces and error codes stay intact across call boundaries.',
          },
        ],
      },
      {
        title: 'Asynchronous JavaScript',
        lessons: [
          {
            title: 'Event Loop, Microtasks, and Task Queues',
            kind: 'TEXT',
            body: 'Promise reactions execute in the microtask queue immediately after the current call stack clears, before timers or I/O callbacks in the macrotask queue.',
          },
          {
            title: 'Composing Promises with async/await',
            kind: 'TEXT',
            body: 'Use async/await to sequence dependent asynchronous calls readably, and pair Promise.all with independent requests to avoid unnecessary waterfalls.',
          },
          {
            title: 'Fetching JSON Safely with AbortController',
            kind: 'TEXT',
            body: 'Always inspect response.ok before parsing JSON and pass AbortSignal.timeout to prevent stalled network requests from hanging indefinitely.',
          },
        ],
      },
    ],
    quizTitle: 'JavaScript Fundamentals Assessment',
    passPercent: 70,
    questions: [
      {
        text: 'Which declaration creates a block-scoped binding that cannot be reassigned?',
        options: ['const', 'var', 'let', 'function'],
        correctIndex: 0,
      },
      {
        text: 'What is the result of typeof null in JavaScript?',
        options: ['"null"', '"undefined"', '"object"', '"boolean"'],
        correctIndex: 2,
      },
      {
        text: 'Which operator checks both value and type without coercion?',
        options: ['==', '===', '!=', '='],
        correctIndex: 1,
      },
      {
        text: 'When do Promise .then callbacks execute relative to setTimeout(..., 0)?',
        options: [
          'After the next timer tick',
          'Before timers, in the microtask queue',
          'In parallel on a worker thread',
          'Only after the browser repaints',
        ],
        correctIndex: 1,
      },
      {
        text: 'Which array method returns a new array containing only elements that pass a predicate?',
        options: ['forEach', 'reduce', 'filter', 'splice'],
        correctIndex: 2,
      },
      {
        text: 'What does a closure capture?',
        options: [
          'Only global variables',
          'Its enclosing lexical scope bindings',
          'A deep clone of the call stack',
          'Only primitive arguments',
        ],
        correctIndex: 1,
      },
      {
        text: 'Which Promise combinator rejects immediately if any input promise rejects?',
        options: ['Promise.allSettled', 'Promise.any', 'Promise.all', 'Promise.resolve'],
        correctIndex: 2,
      },
      {
        text: 'How do you cancel an in-flight fetch request cleanly?',
        options: [
          'Call fetch.cancel()',
          'Pass an AbortController signal to fetch',
          'Return false from .then()',
          'Set cache: "no-store"',
        ],
        correctIndex: 1,
      },
      {
        text: 'What does the nullish coalescing operator (??) check on its left-hand side?',
        options: [
          'Any falsy value including 0 and ""',
          'Only null or undefined',
          'Only NaN and false',
          'Empty arrays and objects',
        ],
        correctIndex: 1,
      },
      {
        text: 'Why should fetch callers check response.ok before calling response.json()?',
        options: [
          'fetch rejects automatically on HTTP 404',
          'fetch resolves normally on HTTP 4xx and 5xx responses',
          'response.json() only works on POST requests',
          'response.ok parses headers automatically',
        ],
        correctIndex: 1,
      },
    ],
  },
  {
    key: 'advanced-typescript',
    instructorIndex: 0,
    title: 'Advanced TypeScript',
    slug: 'advanced-typescript-demo',
    description:
      'Design sound, maintainable type systems using discriminated unions, generics, conditional types, type narrowing, and runtime schema validation.',
    priceCents: 4900,
    status: 'PUBLISHED',
    sections: [
      {
        title: 'Narrowing and Sound Type Modeling',
        lessons: [
          {
            title: 'Discriminated Unions for Domain States',
            kind: 'VIDEO',
            hasReadyAsset: true,
            body: 'Model mutually exclusive states such as Loading, Ready, and Failed using a literal tag property so TypeScript enforces exhaustive branch handling with never.',
          },
          {
            title: 'unknown vs any and Safe Boundary Parsing',
            kind: 'TEXT',
            body: 'Use unknown at untrusted JSON and IPC boundaries instead of any. Narrow with typeof, in, custom type predicates, or Zod schemas before reading nested fields.',
          },
          {
            title: 'Strict Compiler Flags in Production Monorepos',
            kind: 'TEXT',
            body: 'Enabling noUncheckedIndexedAccess and exactOptionalPropertyTypes catches undefined array/map lookups and accidental explicit undefined assignments at compile time.',
          },
        ],
      },
      {
        title: 'Generics and Type-Level Transformations',
        lessons: [
          {
            title: 'Constrained Generics and Inference',
            kind: 'VIDEO',
            hasReadyAsset: true,
            body: 'Constrain generic type parameters with extends to preserve caller-specific property types while guaranteeing required structure inside shared helpers.',
          },
          {
            title: 'Mapped Types, keyof, and Template Literals',
            kind: 'TEXT',
            body: 'Derive DTO projections, event names, and readonly views directly from canonical interfaces so contract changes propagate across services automatically.',
          },
          {
            title: 'Conditional Types and the infer Keyword',
            kind: 'TEXT',
            body: 'Distributive conditional types extract return types, element types, and awaited values cleanly when building reusable SDK wrappers.',
          },
        ],
      },
      {
        title: 'Contracts Across Service Boundaries',
        lessons: [
          {
            title: 'Deriving Types from Zod Schemas',
            kind: 'TEXT',
            body: 'Keep runtime validation and compile-time types synchronized by exporting z.infer types from shared workspace contract packages.',
          },
          {
            title: 'Branded Identifiers for Cross-Service Safety',
            kind: 'TEXT',
            body: 'Distinct branded string types prevent accidentally passing a courseId where a userId or orderId is expected.',
          },
          {
            title: 'Module Resolution with NodeNext',
            kind: 'TEXT',
            body: 'In ESM TypeScript packages configured with moduleResolution: NodeNext, relative imports use .js extensions matching the emitted JavaScript files.',
          },
        ],
      },
    ],
    quizTitle: 'Advanced TypeScript Mastery Quiz',
    passPercent: 80,
    questions: [
      {
        text: 'Which type forces callers to narrow a value before accessing properties or calling methods?',
        options: ['any', 'unknown', 'object', 'Function'],
        correctIndex: 1,
      },
      {
        text: 'What does noUncheckedIndexedAccess add to record or array index lookups?',
        options: ['null', 'never', 'undefined', 'unknown'],
        correctIndex: 2,
      },
      {
        text: 'Which type is commonly assigned in a default switch branch to verify exhaustiveness?',
        options: ['void', 'unknown', 'never', 'any'],
        correctIndex: 2,
      },
      {
        text: 'What does z.infer<typeof Schema> produce?',
        options: [
          'A runtime JSON validator',
          'The static TypeScript type parsed by the Zod schema',
          'A Prisma migration file',
          'An OpenAPI YAML string',
        ],
        correctIndex: 1,
      },
      {
        text: 'Which operator extracts the union of property keys from a type T?',
        options: ['typeof T', 'keyof T', 'infer T', 'extends T'],
        correctIndex: 1,
      },
      {
        text: 'What does the satisfies operator check without widening the inferred literal type?',
        options: [
          'Runtime equality',
          'That an expression conforms to a target type while keeping narrow literal inference',
          'That a class implements private fields',
          'That a promise resolves synchronously',
        ],
        correctIndex: 1,
      },
      {
        text: 'In a discriminated union, what allows TypeScript to narrow each member cleanly?',
        options: [
          'A shared literal discriminant property',
          'A numeric index signature',
          'A generic default parameter',
          'An optional constructor',
        ],
        correctIndex: 0,
      },
      {
        text: 'Which utility type marks all top-level properties of T as optional?',
        options: ['Required<T>', 'Readonly<T>', 'Partial<T>', 'Pick<T, K>'],
        correctIndex: 2,
      },
      {
        text: 'With module: NodeNext in ESM packages, how should relative TypeScript imports be written?',
        options: [
          'With .ts extensions',
          'With .js extensions matching emitted modules',
          'Without extensions or slashes',
          'Using require() calls',
        ],
        correctIndex: 1,
      },
      {
        text: 'What does exactOptionalPropertyTypes prevent?',
        options: [
          'Assigning undefined explicitly to an optional property that does not include undefined',
          'Using optional chaining ?.',
          'Defining readonly tuples',
          'Extending interfaces',
        ],
        correctIndex: 0,
      },
    ],
  },
  {
    key: 'react-development',
    instructorIndex: 1,
    title: 'React Development',
    slug: 'react-development-demo',
    description:
      'Build accessible, predictable user interfaces with React 19 components, state colocation, hooks, TanStack Query, and clean error boundaries.',
    priceCents: 5900,
    status: 'PUBLISHED',
    sections: [
      {
        title: 'Component Architecture and Rendering',
        lessons: [
          {
            title: 'Thinking in Pure Components and Keys',
            kind: 'VIDEO',
            hasReadyAsset: true,
            body: 'React reconciliation relies on stable, unique keys to preserve component state across list updates. Avoid array indices whenever items can be inserted, removed, or reordered.',
          },
          {
            title: 'State Colocation and Derived Values',
            kind: 'TEXT',
            body: 'Compute derived totals, filtered lists, and flags during render instead of duplicating them in useState and synchronizing them with effects.',
          },
          {
            title: 'Controlled Forms and Accessible Labels',
            kind: 'TEXT',
            body: 'Associate every form input with a visible label, provide clear validation feedback, and disable duplicate submissions while mutations are pending.',
          },
        ],
      },
      {
        title: 'Hooks and Side-Effect Discipline',
        lessons: [
          {
            title: 'Synchronizing External Resources with useEffect',
            kind: 'VIDEO',
            hasReadyAsset: true,
            body: 'Use effects only to synchronize with external systems such as media players, timers, or WebSockets, and always return a cleanup function.',
          },
          {
            title: 'Managing Server State with TanStack Query',
            kind: 'TEXT',
            body: 'Treat fetched API responses as cached server state keyed by user and resource IDs, invalidating targeted query keys after mutations succeed.',
          },
          {
            title: 'Avoiding Stale Closures with Refs and Callbacks',
            kind: 'TEXT',
            body: 'Store mutable imperatively accessed handles such as HTMLVideoElement or Hls instances in useRef without triggering extra renders.',
          },
        ],
      },
      {
        title: 'Resilient UI States',
        lessons: [
          {
            title: 'Loading Skeletons, Empty States, and Error Recovery',
            kind: 'TEXT',
            body: 'Design explicit loading, empty, and error states for every query so users understand whether data is absent, loading, or transiently failing.',
          },
          {
            title: 'Optimistic Updates and Rollback Safety',
            kind: 'TEXT',
            body: 'Cancel overlapping queries before optimistic cache updates and roll back cleanly when the server rejects a mutation.',
          },
          {
            title: 'Keyboard Navigation and Focus Management',
            kind: 'TEXT',
            body: 'Use semantic button and anchor elements, preserve visible focus rings, and manage dialog focus traps for keyboard and screen-reader users.',
          },
        ],
      },
    ],
    quizTitle: 'React Development Quiz',
    passPercent: 70,
    questions: [
      {
        text: 'Why should list items in React avoid using array index as a key when items can reorder?',
        options: [
          'Indexes cause TypeScript compilation errors',
          'Component state and DOM focus can attach to the wrong item after reordering',
          'React forbids numeric keys',
          'Keys are sent to the backend database',
        ],
        correctIndex: 1,
      },
      {
        text: 'Where should values derived directly from props or state be calculated?',
        options: [
          'Inside a separate useState synchronized by useEffect',
          'Directly during render (optionally memoized with useMemo if expensive)',
          'Inside index.html',
          'In localStorage',
        ],
        correctIndex: 1,
      },
      {
        text: 'What should a useEffect cleanup function do when attaching an HLS video player?',
        options: [
          'Reload the entire browser tab',
          'Destroy the Hls instance and clear the media element source',
          'Mutate props directly',
          'Reset all global CSS variables',
        ],
        correctIndex: 1,
      },
      {
        text: 'What is the primary purpose of useRef for DOM elements?',
        options: [
          'Persisting a mutable reference across renders without causing re-renders',
          'Replacing React Router',
          'Validating Zod schemas',
          'Storing secret API keys',
        ],
        correctIndex: 0,
      },
      {
        text: 'In TanStack Query, why include userId in query keys for authenticated data?',
        options: [
          'To encrypt the HTTP body',
          'To prevent cached data from one user leaking when another user logs in',
          'To bypass CORS checks',
          'To skip server authorization',
        ],
        correctIndex: 1,
      },
      {
        text: 'Which HTML element should trigger an in-page state action rather than navigation?',
        options: ['<div>', '<span>', '<button type="button">', '<a href="#">'],
        correctIndex: 2,
      },
      {
        text: 'When does React run a useEffect cleanup function?',
        options: [
          'Before re-running the effect for changed dependencies and when unmounting',
          'Only when window.onerror fires',
          'Before the initial render',
          'Never in Strict Mode',
        ],
        correctIndex: 0,
      },
      {
        text: 'What happens if you call hooks conditionally inside an if statement?',
        options: [
          'React optimizes away unused hooks',
          'Hook call order changes between renders, violating the Rules of Hooks',
          'TypeScript auto-wraps it in useMemo',
          'Only class components fail',
        ],
        correctIndex: 1,
      },
      {
        text: 'How should pending form submissions prevent duplicate mutations?',
        options: [
          'Disable the submit button while mutation.isPending is true',
          'Hide the entire page',
          'Use setTimeout for 10 seconds',
          'Clear all cookies on submit',
        ],
        correctIndex: 0,
      },
      {
        text: 'Which prop helps screen readers identify the active lesson button in a curriculum sidebar?',
        options: ['data-index', 'aria-current="page"', 'tabIndex={-1}', 'placeholder'],
        correctIndex: 1,
      },
    ],
  },
  {
    key: 'nextjs-fullstack',
    instructorIndex: 0,
    title: 'Next.js Full-Stack Development',
    slug: 'nextjs-fullstack-development-demo',
    description:
      'Build secure Next.js App Router applications with Server Components, HTTP-only cookie BFF route handlers, and strict server/client boundaries.',
    priceCents: 7900,
    status: 'PUBLISHED',
    sections: [
      {
        title: 'App Router Fundamentals',
        lessons: [
          {
            title: 'Server Components vs Client Components',
            kind: 'VIDEO',
            hasReadyAsset: true,
            body: 'Keep layouts and data-fetching shells as Server Components by default, and push "use client" down to interactive leaves that need browser state or event handlers.',
          },
          {
            title: 'Route Groups, Layouts, and Error Boundaries',
            kind: 'TEXT',
            body: 'Organize public, auth, and dashboard experiences with route groups such as (public) and (dashboard) without polluting URL paths.',
          },
          {
            title: 'Environment Separation Between Server and Browser',
            kind: 'TEXT',
            body: 'Never prefix internal service keys or gateway secrets with NEXT_PUBLIC_. Keep server-only modules isolated under lib/server/.',
          },
        ],
      },
      {
        title: 'Backend-for-Frontend (BFF) Security',
        lessons: [
          {
            title: 'HTTP-Only Cookie Session Handling',
            kind: 'VIDEO',
            hasReadyAsset: true,
            body: 'Store access and refresh JWTs in HttpOnly, SameSite=Lax cookies inside Next.js Route Handlers so browser JavaScript cannot read raw tokens.',
          },
          {
            title: 'Proxying Authenticated Requests to the API Gateway',
            kind: 'TEXT',
            body: 'BFF route handlers attach x-service-id, x-service-key, and Authorization headers server-side while forwarding client-facing responses safely.',
          },
          {
            title: 'Silent Token Refresh and Redirect Flows',
            kind: 'TEXT',
            body: 'When an access token expires, the BFF refresh handler rotates the refresh token atomically and updates session cookies before retrying.',
          },
        ],
      },
      {
        title: 'Streaming, Caching, and Production Builds',
        lessons: [
          {
            title: 'Preventing Stale Caching on Authenticated Routes',
            kind: 'TEXT',
            body: 'Set Cache-Control: private, no-store on authenticated API responses and dynamic BFF endpoints so sensitive user data is never cached by proxies.',
          },
          {
            title: 'Streaming Binary Downloads Through Route Handlers',
            kind: 'TEXT',
            body: 'Forward PDF certificate responses with exact Content-Type and Content-Disposition headers directly from the Core service.',
          },
          {
            title: 'Verifying Production Typecheck and Next Build',
            kind: 'TEXT',
            body: 'Run next typegen, tsc --noEmit, and next build before release to catch missing dynamic params or server/client import leaks.',
          },
        ],
      },
    ],
    quizTitle: 'Next.js App Router and BFF Quiz',
    passPercent: 70,
    questions: [
      {
        text: 'Why does the Learnix BFF store JWTs in HttpOnly cookies instead of localStorage?',
        options: [
          'HttpOnly cookies have larger storage limits',
          'Browser JavaScript cannot read HttpOnly cookies, reducing XSS token theft risk',
          'localStorage does not work over HTTPS',
          'HttpOnly cookies bypass server validation',
        ],
        correctIndex: 1,
      },
      {
        text: 'Which directive marks a file as a Client Component in Next.js App Router?',
        options: ['"use server"', '"use client"', '"use browser"', '"use effect"'],
        correctIndex: 1,
      },
      {
        text: 'What happens to environment variables prefixed with NEXT_PUBLIC_?',
        options: [
          'They are encrypted automatically',
          'They are inlined into client-side JavaScript bundles',
          'They are only readable in Route Handlers',
          'They are stripped during next build',
        ],
        correctIndex: 1,
      },
      {
        text: 'How do route groups like (dashboard) affect the public URL?',
        options: [
          'They add /dashboard to every route',
          'They organize files without adding a URL segment',
          'They block unauthenticated users automatically',
          'They force static generation',
        ],
        correctIndex: 1,
      },
      {
        text: 'Which Cache-Control header is safest for authenticated BFF responses?',
        options: [
          'public, max-age=3600',
          'private, no-store',
          'public, immutable',
          's-maxage=86400',
        ],
        correctIndex: 1,
      },
      {
        text: 'Where should BFF_SERVICE_KEY be attached when calling the backend gateway?',
        options: [
          'Inside browser React components',
          'Inside server-side Next.js Route Handlers',
          'In URL query parameters',
          'In client CSS files',
        ],
        correctIndex: 1,
      },
      {
        text: 'Why validate dynamic route parameters such as courseId in BFF handlers?',
        options: [
          'To avoid path traversal and malformed upstream requests',
          'To allow SQL queries from the browser',
          'To disable TypeScript checking',
          'To bypass Nginx routing',
        ],
        correctIndex: 0,
      },
      {
        text: 'What does SameSite=Lax protect against on session cookies?',
        options: [
          'Cross-site POST CSRF attacks while allowing top-level GET navigations',
          'Password brute force',
          'Buffer overflows',
          'DNS spoofing',
        ],
        correctIndex: 0,
      },
      {
        text: 'Where do App Router API endpoints live in a Next.js project?',
        options: ['pages/api/ only', 'app/**/route.ts', 'components/api/*.tsx', 'public/api/*.json'],
        correctIndex: 1,
      },
      {
        text: 'Which command verifies Next.js bundling and server/client boundaries?',
        options: ['next lint --fix', 'next build', 'next telemetry', 'prisma generate'],
        correctIndex: 1,
      },
    ],
  },
  {
    key: 'nodejs-backend',
    instructorIndex: 2,
    title: 'Node.js Backend Development',
    slug: 'nodejs-backend-development-demo',
    description:
      'Architect production Express 5 services in TypeScript with Zod boundary validation, structured error handling, Redis integration, and graceful shutdown.',
    priceCents: 6900,
    status: 'PUBLISHED',
    sections: [
      {
        title: 'Express 5 Service Foundations',
        lessons: [
          {
            title: 'Async Route Handlers and Error Envelopes',
            kind: 'VIDEO',
            hasReadyAsset: true,
            body: 'Wrap async handlers consistently and normalize thrown HttpError and ZodError instances in one final Express error middleware without leaking stack traces.',
          },
          {
            title: 'Validating Request Payloads with Zod',
            kind: 'TEXT',
            body: 'Use .strict() object schemas on API boundaries so unexpected client fields such as role or priceCents are rejected with HTTP 400.',
          },
          {
            title: 'Request Tracing with X-Request-Id',
            kind: 'TEXT',
            body: 'Propagate validated request IDs across service-to-service HTTP calls and error payloads to diagnose distributed failures cleanly.',
          },
        ],
      },
      {
        title: 'Security and Service-to-Service Auth',
        lessons: [
          {
            title: 'Constant-Time Key Comparison and Caller Identity',
            kind: 'VIDEO',
            hasReadyAsset: true,
            body: 'Use crypto.timingSafeEqual on equal-length buffers when verifying internal service keys, and enforce allowlisted caller IDs per internal route.',
          },
          {
            title: 'Rate Limiting with Redis Counters',
            kind: 'TEXT',
            body: 'Use atomic INCR and EXPIRE operations in Redis to throttle login and registration endpoints and fail closed with 503 if Redis is unavailable.',
          },
          {
            title: 'Password Hashing with Argon2id',
            kind: 'TEXT',
            body: 'Hash passwords with Argon2id and mitigate user-enumeration timing differences by running a dummy verification when an email is unknown.',
          },
        ],
      },
      {
        title: 'Lifecycle, Readiness, and Workers',
        lessons: [
          {
            title: 'Liveness vs Readiness Health Probes',
            kind: 'TEXT',
            body: 'Keep /health/live dependency-free so process restarts do not cascade, and verify PostgreSQL and Redis connectivity in /health/ready.',
          },
          {
            title: 'Background Polling with Safe Leasing',
            kind: 'TEXT',
            body: 'Never hold database transactions open across HTTP calls; claim work with short leases and retry idempotently with exponential backoff.',
          },
          {
            title: 'Graceful SIGTERM and SIGINT Shutdown',
            kind: 'TEXT',
            body: 'Stop timers, close the HTTP server, drain BullMQ workers, and disconnect Prisma and Redis cleanly on process termination signals.',
          },
        ],
      },
    ],
    quizTitle: 'Node.js Backend Engineering Quiz',
    passPercent: 70,
    questions: [
      {
        text: 'Why use crypto.timingSafeEqual when comparing service keys?',
        options: [
          'It compresses the key',
          'It prevents timing side-channel leaks',
          'It hashes keys with SHA-256 automatically',
          'It bypasses UTF-8 encoding',
        ],
        correctIndex: 1,
      },
      {
        text: 'What should /health/ready verify before returning HTTP 200?',
        options: [
          'Only that Node.js started',
          'Required runtime dependencies such as PostgreSQL and Redis',
          'That all users are logged in',
          'That client CSS compiled',
        ],
        correctIndex: 1,
      },
      {
        text: 'Why avoid holding a PostgreSQL transaction open during an outbound HTTP request?',
        options: [
          'PostgreSQL closes sockets on HTTP requests',
          'Slow network calls hold database locks and exhaust connection pools',
          'Express forbids fetch inside transactions',
          'Prisma does not support async functions',
        ],
        correctIndex: 1,
      },
      {
        text: 'What does .strict() do on a Zod object schema?',
        options: [
          'Allows arbitrary unknown keys',
          'Rejects objects containing unrecognized keys',
          'Converts numbers to strings',
          'Disables type inference',
        ],
        correctIndex: 1,
      },
      {
        text: 'Which password hashing algorithm is recommended in Learnix Identity?',
        options: ['MD5', 'SHA-1', 'Argon2id', 'Base64'],
        correctIndex: 2,
      },
      {
        text: 'Why return sanitized error envelopes instead of raw Error.stack in HTTP responses?',
        options: [
          'To avoid exposing internal file paths, SQL details, or secrets',
          'Because JSON cannot serialize strings with newlines',
          'To make status codes always 200',
          'To disable logging',
        ],
        correctIndex: 0,
      },
      {
        text: 'What should a Stripe webhook route do before JSON body parsing?',
        options: [
          'Parse form-urlencoded data',
          'Preserve the raw request Buffer for signature verification',
          'Strip the Stripe-Signature header',
          'Cache the response publicly',
        ],
        correctIndex: 1,
      },
      {
        text: 'How should background workers handle SIGTERM during container restarts?',
        options: [
          'Call process.exit(1) immediately',
          'Stop accepting new work, close HTTP server, and disconnect DB/Redis gracefully',
          'Delete the database volume',
          'Ignore all signals',
        ],
        correctIndex: 1,
      },
      {
        text: 'What is the purpose of AbortSignal.timeout(5000) on internal service fetch calls?',
        options: [
          'To retry 5000 times',
          'To bound downstream latency and prevent hung requests',
          'To cache responses for 5 seconds',
          'To increase TLS key size',
        ],
        correctIndex: 1,
      },
      {
        text: 'Why does Identity perform a dummy argon2.verify when an email does not exist?',
        options: [
          'To keep login latency uniform and hinder email enumeration',
          'To create a temporary user account',
          'To clear Redis rate limits',
          'To verify JWT signatures',
        ],
        correctIndex: 0,
      },
    ],
  },
  {
    key: 'postgresql-sql',
    instructorIndex: 3,
    title: 'PostgreSQL and SQL',
    slug: 'postgresql-and-sql-demo',
    description:
      'Design normalized relational schemas, partial unique indexes, CHECK constraints, row-level locking, and non-destructive Prisma migrations.',
    priceCents: 5900,
    status: 'PUBLISHED',
    sections: [
      {
        title: 'Relational Modeling and Constraints',
        lessons: [
          {
            title: 'UUID Keys, Timestamps, and Integer Cents',
            kind: 'VIDEO',
            hasReadyAsset: true,
            body: 'Represent money as integer cents rather than floating-point numbers, store timestamps as TIMESTAMPTZ(6) in UTC, and enforce positive/nonnegative invariants with CHECK constraints.',
          },
          {
            title: 'Partial Unique Indexes Beyond Prisma Syntax',
            kind: 'TEXT',
            body: 'Use raw SQL in Prisma migrations for partial unique indexes, such as ensuring at most one active PENDING/PAID order per (userId, courseId) or one unused refresh token per session.',
          },
          {
            title: 'Foreign Keys and Deletion Semantics',
            kind: 'TEXT',
            body: 'Use ON DELETE RESTRICT on financial ledgers, enrollments, and certificates so historical records cannot be silently wiped out by parent deletes.',
          },
        ],
      },
      {
        title: 'Transactions and Concurrency Control',
        lessons: [
          {
            title: 'Row Locking with FOR UPDATE and SKIP LOCKED',
            kind: 'VIDEO',
            hasReadyAsset: true,
            body: 'Use SELECT ... FOR UPDATE to serialize refresh token rotation per session, and FOR UPDATE SKIP LOCKED so multiple fulfillment workers claim disjoint rows without blocking.',
          },
          {
            title: 'Advisory Locks for Cross-Row Invariants',
            kind: 'TEXT',
            body: 'Use pg_advisory_xact_lock when an invariant spans multiple rows—such as protecting the last active administrator from suspension or demotion.',
          },
          {
            title: 'Idempotent Upserts and Unique Violation Recovery',
            kind: 'TEXT',
            body: 'Handle P2002 unique constraint races gracefully by re-reading the committed row when idempotency keys collide under concurrent requests.',
          },
        ],
      },
      {
        title: 'Isolation and Safe Migrations',
        lessons: [
          {
            title: 'Least-Privilege Roles per Microservice Database',
            kind: 'TEXT',
            body: 'Grant each service role CONNECT and schema USAGE/CREATE only on its own database, revoking PUBLIC privileges.',
          },
          {
            title: 'Forward-Only Production Migrations',
            kind: 'TEXT',
            body: 'Apply committed migrations with prisma migrate deploy and never reset volumes or edit applied migration history in shared environments.',
          },
          {
            title: 'Indexing for Dashboard and Pagination Queries',
            kind: 'TEXT',
            body: 'Combine composite indexes with deterministic ORDER BY tie-breakers such as (createdAt DESC, id ASC) so paginated tables never skip or duplicate rows.',
          },
        ],
      },
    ],
    quizTitle: 'PostgreSQL and SQL Mastery Quiz',
    passPercent: 70,
    questions: [
      {
        text: 'Why store monetary amounts as integer cents instead of IEEE 754 floating-point numbers?',
        options: [
          'PostgreSQL does not support decimals',
          'Integer arithmetic avoids binary rounding errors in financial totals',
          'Integers automatically convert currencies',
          'Cents require less SQL syntax',
        ],
        correctIndex: 1,
      },
      {
        text: 'What does SELECT ... FOR UPDATE SKIP LOCKED achieve in a job queue table?',
        options: [
          'It deletes locked rows',
          'Workers skip rows currently locked by another transaction instead of waiting',
          'It disables all indexes',
          'It commits transactions automatically',
        ],
        correctIndex: 1,
      },
      {
        text: 'Why use a partial unique index on orders(userId, courseId) WHERE status IN (\'PENDING\', \'PAID\')?',
        options: [
          'To allow retrying after EXPIRED or FAILED orders while blocking concurrent active orders',
          'To speed up CSS rendering',
          'To allow duplicate PAID orders',
          'To delete expired orders automatically',
        ],
        correctIndex: 0,
      },
      {
        text: 'Which Prisma CLI command applies committed migrations without interactive prompts or resets?',
        options: ['prisma db push --force-reset', 'prisma migrate reset', 'prisma migrate deploy', 'prisma studio'],
        correctIndex: 2,
      },
      {
        text: 'What is the effect of ON DELETE RESTRICT on a foreign key?',
        options: [
          'Child rows are deleted automatically',
          'PostgreSQL rejects deleting a parent row while referencing child rows exist',
          'Foreign key columns are set to NULL',
          'Indexes are dropped',
        ],
        correctIndex: 1,
      },
      {
        text: 'Why include id ASC as a secondary sort key after createdAt DESC in paginated queries?',
        options: [
          'To guarantee deterministic ordering when multiple rows share the same timestamp',
          'To sort alphabetically by user name',
          'To disable index scans',
          'Because PostgreSQL requires two ORDER BY columns',
        ],
        correctIndex: 0,
      },
      {
        text: 'What does pg_advisory_xact_lock do?',
        options: [
          'Locks a transaction-scoped advisory key until COMMIT or ROLLBACK',
          'Encrypts the database password',
          'Rebuilds all B-tree indexes',
          'Grants superuser privileges',
        ],
        correctIndex: 0,
      },
      {
        text: 'Which column type stores UTC-aware timestamps in PostgreSQL?',
        options: ['TIMESTAMP WITHOUT TIME ZONE', 'TIMESTAMPTZ', 'VARCHAR(32)', 'DATE'],
        correctIndex: 1,
      },
      {
        text: 'Why should each Learnix service own its own PostgreSQL database and role?',
        options: [
          'To enforce hard data ownership and prevent cross-service SQL coupling',
          'Because PostgreSQL limits tables per database to 5',
          'To share one Prisma client across all services',
          'To avoid using UUIDs',
        ],
        correctIndex: 0,
      },
      {
        text: 'What Prisma error code indicates a unique constraint violation?',
        options: ['P1001', 'P2002', 'P2025', 'P3009'],
        correctIndex: 1,
      },
    ],
  },
  {
    key: 'docker-fundamentals',
    instructorIndex: 4,
    title: 'Docker Fundamentals',
    slug: 'docker-fundamentals-demo',
    description:
      'Containerize multi-service TypeScript applications with multi-stage Dockerfiles, healthchecks, persistent volumes, and Nginx reverse proxies.',
    priceCents: 4900,
    status: 'PUBLISHED',
    sections: [
      {
        title: 'Multi-Stage Images and Layer Caching',
        lessons: [
          {
            title: 'Structuring Multi-Stage Node.js Dockerfiles',
            kind: 'VIDEO',
            hasReadyAsset: true,
            body: 'Copy lockfiles and package manifests before full source files so pnpm install layers stay cached when only application code changes.',
          },
          {
            title: 'Running Containers as Non-Root Users',
            kind: 'TEXT',
            body: 'Drop privileges with USER node in final service stages and ensure writable directories like /var/lib/learnix/media are explicitly chowned during build.',
          },
          {
            title: 'Keeping Secrets Out of Image Layers',
            kind: 'TEXT',
            body: 'Ignore .env in .dockerignore and inject runtime credentials via Compose environment configuration rather than baking secrets into images.',
          },
        ],
      },
      {
        title: 'Docker Compose Orchestration',
        lessons: [
          {
            title: 'Healthchecks and condition: service_healthy',
            kind: 'VIDEO',
            hasReadyAsset: true,
            body: 'Use pg_isready, redis-cli ping, and HTTP /health/ready checks so dependent services and Nginx start only once upstreams are ready.',
          },
          {
            title: 'Persistent Volumes for PostgreSQL, Redis, and Media',
            kind: 'TEXT',
            body: 'Mount named volumes for stateful data and avoid destructive docker compose down -v commands during normal development.',
          },
          {
            title: 'Internal Networks vs Loopback-Bound Gateways',
            kind: 'TEXT',
            body: 'Bind only the Nginx reverse proxy to 127.0.0.1:8080 while keeping PostgreSQL, Redis, and internal backend ports private to the Compose network.',
          },
        ],
      },
      {
        title: 'Diagnostics and Local Operations',
        lessons: [
          {
            title: 'Running One-Off Admin Tasks with docker compose exec',
            kind: 'TEXT',
            body: 'Execute Prisma migrations and seed commands inside running service containers using docker compose exec -T so container networks and DB credentials stay scoped.',
          },
          {
            title: 'Bundling System Binaries Like FFmpeg Cleanly',
            kind: 'TEXT',
            body: 'Install ffmpeg via apk add --no-cache only in the Media service stage instead of inflating every service image.',
          },
          {
            title: 'Inspecting Logs Without Leaking Credentials',
            kind: 'TEXT',
            body: 'Configure structured access logs with request IDs and never print environment variables or connection strings to stdout.',
          },
        ],
      },
    ],
    quizTitle: 'Docker and Compose Operations Quiz',
    passPercent: 70,
    questions: [
      {
        text: 'Why copy package.json and pnpm-lock.yaml before COPY . . in a Dockerfile?',
        options: [
          'Docker requires package.json to be alphabetical',
          'To reuse the dependency installation cache when application source files change',
          'To reduce Node.js memory usage',
          'To skip TypeScript compilation',
        ],
        correctIndex: 1,
      },
      {
        text: 'What does docker compose down -v do?',
        options: [
          'Restarts healthy containers',
          'Stops containers and deletes named persistent volumes',
          'Validates compose.yaml syntax',
          'Displays verbose logs',
        ],
        correctIndex: 1,
      },
      {
        text: 'Why add .env to .dockerignore?',
        options: [
          'To prevent local secrets from being copied into Docker build contexts and images',
          'Because Docker cannot read .env files',
          'To disable Compose variable substitution',
          'To speed up PostgreSQL queries',
        ],
        correctIndex: 0,
      },
      {
        text: 'What does condition: service_healthy in depends_on guarantee?',
        options: [
          'The dependent container waits until the dependency passes its healthcheck',
          'Containers share the same PID namespace',
          'Volumes are wiped before startup',
          'Ports are published to 0.0.0.0',
        ],
        correctIndex: 0,
      },
      {
        text: 'Why bind Nginx to 127.0.0.1:8080 in local Compose development?',
        options: [
          'To restrict gateway access to the local machine rather than all network interfaces',
          'Because Nginx does not support IPv4',
          'To disable HTTP/1.1',
          'To bypass firewall rules',
        ],
        correctIndex: 0,
      },
      {
        text: 'Why pass -T to docker compose exec in automated scripts?',
        options: [
          'To allocate a pseudo-TTY',
          'To disable pseudo-TTY allocation for non-interactive script execution',
          'To tail logs indefinitely',
          'To rebuild the image',
        ],
        correctIndex: 1,
      },
      {
        text: 'Which stage in Learnix Dockerfile installs ffmpeg?',
        options: ['identity', 'core', 'media', 'billing'],
        correctIndex: 2,
      },
      {
        text: 'Why run Node.js containers as USER node instead of root?',
        options: [
          'Principle of least privilege reduces blast radius if a process is compromised',
          'Node.js refuses to run as root',
          'It enables hardware GPU transcoding',
          'It automatically creates PostgreSQL roles',
        ],
        correctIndex: 0,
      },
      {
        text: 'What does --frozen-lockfile ensure during pnpm install in Docker?',
        options: [
          'Dependencies are installed exactly as pinned in pnpm-lock.yaml without modifying it',
          'Packages are upgraded to latest major versions',
          'DevDependencies are deleted',
          'TypeScript checks are skipped',
        ],
        correctIndex: 0,
      },
      {
        text: 'When does /docker-entrypoint-initdb.d execute in the official postgres image?',
        options: [
          'On every container restart',
          'Only when initializing an empty data volume',
          'After every Prisma migration',
          'Whenever pg_isready runs',
        ],
        correctIndex: 1,
      },
    ],
  },
  {
    key: 'microservices-arch',
    instructorIndex: 3,
    title: 'Microservices Architecture',
    slug: 'microservices-architecture-demo',
    description:
      'Design decoupled domain services with strict database boundaries, explicit API contracts, idempotent outbox/fulfillment flows, and API gateways.',
    priceCents: 8900,
    status: 'DRAFT',
    sections: [
      {
        title: 'Service Boundaries and Data Ownership',
        lessons: [
          {
            title: 'Database-per-Service and External UUID References',
            kind: 'VIDEO',
            hasAwaitingAsset: true,
            body: 'Reference entities owned by another bounded context using immutable UUIDs and resolve display metadata over authenticated internal APIs instead of cross-DB joins.',
          },
          {
            title: 'Shared Contracts Without Shared Models',
            kind: 'TEXT',
            body: 'Share Zod DTO schemas and error envelopes in packages/contracts while keeping each service Prisma client strictly private.',
          },
          {
            title: 'API Gateway Routing and Allowlists',
            kind: 'TEXT',
            body: 'Expose only documented public prefixes through Nginx and return 404 for /internal/ routes at the edge.',
          },
        ],
      },
      {
        title: 'Asynchronous Fulfillment and Resilience',
        lessons: [
          {
            title: 'Transactional Outbox and Fulfillment Tasks',
            kind: 'TEXT',
            body: 'Persist payment and fulfillment intent atomically inside one local database transaction, then reconcile across services asynchronously with retries.',
          },
          {
            title: 'Idempotency Keys and Replay Safety',
            kind: 'TEXT',
            body: 'Require clientRequestId and providerEventId deduplication so network retries and duplicate webhooks never double-charge or double-enroll.',
          },
          {
            title: 'Fail-Closed Authentication Checks',
            kind: 'TEXT',
            body: 'When Identity introspection fails or times out, reject protected mutations with 503 rather than falling back to unverified token claims.',
          },
        ],
      },
      {
        title: 'Observability and Evolution',
        lessons: [
          {
            title: 'Contract-First OpenAPI Verification',
            kind: 'TEXT',
            body: 'Validate OpenAPI specifications automatically in CI so frontend BFF routes and backend services stay aligned.',
          },
          {
            title: 'Versioning Internal Endpoints Safely',
            kind: 'TEXT',
            body: 'Namespace internal service-to-service routes under /internal/v1/ with explicit caller allowlists.',
          },
          {
            title: 'Handling Partial Outages Gracefully',
            kind: 'TEXT',
            body: 'Design bounded timeouts and durable recovery scans so temporary downstream unavailability recovers automatically once services return.',
          },
        ],
      },
    ],
    quizTitle: 'Microservices Architecture Quiz',
    passPercent: 80,
    questions: [
      {
        text: 'Why avoid cross-database SQL joins between Identity and Core?',
        options: [
          'PostgreSQL does not support JOIN syntax',
          'Cross-DB coupling breaks independent deployment, schema evolution, and credential isolation',
          'UUIDs cannot be indexed',
          'Express disables SQL joins',
        ],
        correctIndex: 1,
      },
      {
        text: 'What should Nginx do when an external client requests /internal/v1/enrollments/grant?',
        options: [
          'Forward it to Core',
          'Block it at the gateway (return 404)',
          'Redirect to /api/v1/courses',
          'Strip headers and proxy to Billing',
        ],
        correctIndex: 1,
      },
      {
        text: 'Why persist a FulfillmentTask inside the same DB transaction as Payment?',
        options: [
          'To ensure durable enrollment intent is never lost if Core is temporarily unreachable',
          'To call Stripe faster',
          'To avoid creating indexes',
          'To replace PostgreSQL locks',
        ],
        correctIndex: 0,
      },
      {
        text: 'What should Core do if Identity is unavailable during a protected request?',
        options: [
          'Trust the decoded JWT payload without introspection',
          'Fail closed with HTTP 503',
          'Promote the user to ADMIN',
          'Return cached data from another user',
        ],
        correctIndex: 1,
      },
      {
        text: 'What belongs in a shared contracts package?',
        options: [
          'Prisma clients and database passwords',
          'DTO schemas, validation rules, and shared error types',
          'Express route handlers',
          'Docker Compose secrets',
        ],
        correctIndex: 1,
      },
      {
        text: 'How do idempotency keys protect checkout creation?',
        options: [
          'Retrying the same clientRequestId returns or resumes the existing order instead of creating duplicates',
          'They encrypt credit card numbers',
          'They skip course price checks',
          'They disable webhooks',
        ],
        correctIndex: 0,
      },
      {
        text: 'Why snapshot studentName and courseTitle on a Certificate record?',
        options: [
          'So historical certificates remain immutable even if course metadata changes later',
          'Because Identity cannot store names',
          'To compress PDF files',
          'To allow students to edit titles',
        ],
        correctIndex: 0,
      },
      {
        text: 'What is the danger of distributed two-phase commit expectations across four separate DBs?',
        options: [
          'Databases cannot be coordinated via local transactions alone; eventual consistency and idempotent recovery are required',
          'UUIDs become non-unique',
          'Prisma refuses to connect',
          'Docker stops containers',
        ],
        correctIndex: 0,
      },
      {
        text: 'How does Media verify a student can stream a lesson video?',
        options: [
          'By trusting a query parameter ?enrolled=true',
          'By calling Core internal access endpoint with service credentials',
          'By querying Core database directly',
          'By disabling CORS',
        ],
        correctIndex: 1,
      },
      {
        text: 'What should happen when a Stripe webhook arrives twice with the same providerEventId?',
        options: [
          'Charge the card again',
          'Detect the recorded WebhookEvent and acknowledge safely without duplicating payment or earnings',
          'Delete the order',
          'Return 500 forever',
        ],
        correctIndex: 1,
      },
    ],
  },
  {
    key: 'python-fundamentals',
    instructorIndex: 2,
    title: 'Python Fundamentals',
    slug: 'python-fundamentals-demo',
    description:
      'Build strong Python programming habits covering data structures, functions, modules, type hints, file I/O, and automated testing with pytest.',
    priceCents: 0,
    status: 'PUBLISHED',
    sections: [
      {
        title: 'Python Data Model and Control Flow',
        lessons: [
          {
            title: 'Lists, Tuples, Dictionaries, and Sets',
            kind: 'VIDEO',
            hasReadyAsset: true,
            body: 'Choose tuples for fixed heterogeneous records, lists for ordered mutable sequences, sets for membership checks, and dicts for O(1) key-value lookup.',
          },
          {
            title: 'Comprehensions and Generator Expressions',
            kind: 'TEXT',
            body: 'Use list and dict comprehensions for concise transformations, and switch to lazy generator expressions when processing large streams.',
          },
          {
            title: 'Truthy, Falsy, and Explicit None Checks',
            kind: 'TEXT',
            body: 'Compare against None using "is None" or "is not None" to distinguish absent values from zero or empty strings.',
          },
        ],
      },
      {
        title: 'Functions, Type Hints, and Modules',
        lessons: [
          {
            title: 'Default Arguments and Mutable Trap Avoidance',
            kind: 'VIDEO',
            hasReadyAsset: true,
            body: 'Never use mutable objects like [] or {} as default parameter values; default to None and initialize inside the function body.',
          },
          {
            title: 'Dataclasses and Static Type Annotations',
            kind: 'TEXT',
            body: 'Combine @dataclass with typing annotations so IDEs and static checkers catch mismatched types early.',
          },
          {
            title: 'Virtual Environments and Package Layout',
            kind: 'TEXT',
            body: 'Isolate project dependencies in virtual environments and structure reusable code under clean package modules.',
          },
        ],
      },
      {
        title: 'Files, Exceptions, and Testing',
        lessons: [
          {
            title: 'Context Managers with the with Statement',
            kind: 'TEXT',
            body: 'Always open files and network resources inside a with block so descriptors close deterministically even when exceptions occur.',
          },
          {
            title: 'Specific Exception Handling and Custom Exceptions',
            kind: 'TEXT',
            body: 'Catch specific exception types rather than bare except clauses so unexpected bugs surface immediately.',
          },
          {
            title: 'Writing Focused Unit Tests with pytest',
            kind: 'TEXT',
            body: 'Test edge cases, boundary inputs, and failure paths using small parameterized pytest functions.',
          },
        ],
      },
    ],
    quizTitle: 'Python Fundamentals Assessment',
    passPercent: 70,
    questions: [
      {
        text: 'Which Python built-in collection stores unique hashable elements with fast membership lookup?',
        options: ['list', 'tuple', 'set', 'deque'],
        correctIndex: 2,
      },
      {
        text: 'Why is def append_item(x, target=[]): considered a classic Python bug?',
        options: [
          'Lists cannot be default arguments',
          'The default list is created once at function definition and shared across calls',
          'Python converts it to a tuple',
          'It causes a SyntaxError',
        ],
        correctIndex: 1,
      },
      {
        text: 'What is the idiomatic way to check if a variable value is None?',
        options: ['value == None', 'value is None', 'not value', 'type(value) == None'],
        correctIndex: 1,
      },
      {
        text: 'What guarantee does a with open(...) as f: block provide?',
        options: [
          'The file is automatically closed when exiting the block, even on exception',
          'The file is encrypted',
          'The file is loaded asynchronously',
          'Exceptions inside the block are suppressed',
        ],
        correctIndex: 0,
      },
      {
        text: 'Which syntax creates a lazy generator rather than materializing a full list in memory?',
        options: ['[x * 2 for x in nums]', '{x * 2 for x in nums}', '(x * 2 for x in nums)', 'list(x * 2)'],
        correctIndex: 2,
      },
      {
        text: 'What decorator reduces boilerplate for classes primarily holding typed attributes?',
        options: ['@staticmethod', '@dataclass', '@property', '@abstractmethod'],
        correctIndex: 1,
      },
      {
        text: 'Why avoid a bare except: clause?',
        options: [
          'It catches SystemExit and KeyboardInterrupt and hides unexpected bugs',
          'It only catches ValueError',
          'It is slower than C',
          'Python 3 removed except',
        ],
        correctIndex: 0,
      },
      {
        text: 'Which data structure is immutable after creation?',
        options: ['list', 'dict', 'set', 'tuple'],
        correctIndex: 3,
      },
      {
        text: 'Which dictionary method retrieves a key with a fallback without raising KeyError?',
        options: ['d.fetch()', 'd.get(key, default)', 'd.pop_safe()', 'd.lookup()'],
        correctIndex: 1,
      },
      {
        text: 'In pytest, what decorator runs one test function across multiple input/expected pairs?',
        options: ['@pytest.mark.parametrize', '@pytest.repeat', '@pytest.loop', '@pytest.cases'],
        correctIndex: 0,
      },
    ],
  },
  {
    key: 'git-github',
    instructorIndex: 1,
    title: 'Git and GitHub',
    slug: 'git-and-github-demo',
    description:
      'Collaborate cleanly with Git branching, atomic commits, interactive rebasing, conflict resolution, pull requests, and CI checks.',
    priceCents: 0,
    status: 'PUBLISHED',
    sections: [
      {
        title: 'Git Object Model and Local History',
        lessons: [
          {
            title: 'Working Tree, Staging Index, and Commits',
            kind: 'VIDEO',
            hasReadyAsset: true,
            body: 'Stage logical slices with git add -p so every commit represents one cohesive change that is easy to review and revert.',
          },
          {
            title: 'Inspecting History with git status, diff, and log',
            kind: 'TEXT',
            body: 'Review staged diffs with git diff --staged before committing to catch stray debug statements or accidental secret files.',
          },
          {
            title: 'Undoing Mistakes Safely with restore and revert',
            kind: 'TEXT',
            body: 'Prefer git revert on shared branches instead of rewriting published commit history.',
          },
        ],
      },
      {
        title: 'Branching, Merging, and Rebasing',
        lessons: [
          {
            title: 'Feature Branches and Fast-Forward Merges',
            kind: 'VIDEO',
            hasReadyAsset: true,
            body: 'Keep main deployable by developing features and fixes on short-lived branches tested in CI before merging.',
          },
          {
            title: 'Resolving Merge Conflicts Methodically',
            kind: 'TEXT',
            body: 'Read both sides of conflict markers carefully, re-run tests after resolving, and never blindly accept incoming or current chunks.',
          },
          {
            title: 'When to Rebase vs Merge',
            kind: 'TEXT',
            body: 'Rebase local unpushed branches to maintain linear history, and never force-push shared main branches.',
          },
        ],
      },
      {
        title: 'GitHub Pull Requests and Security',
        lessons: [
          {
            title: 'Writing Focused Pull Request Descriptions',
            kind: 'TEXT',
            body: 'Summarize why the change exists, list verification commands run, and call out any schema or environment impacts.',
          },
          {
            title: 'Protecting Secrets with .gitignore and Pre-Commit Checks',
            kind: 'TEXT',
            body: 'Keep .env, private keys, and generated artifacts out of Git history; rotate credentials immediately if ever committed.',
          },
          {
            title: 'Branch Protection and Required Status Checks',
            kind: 'TEXT',
            body: 'Require passing lint, typecheck, and automated test workflows before merging pull requests into main.',
          },
        ],
      },
    ],
    quizTitle: 'Git and GitHub Workflow Quiz',
    passPercent: 70,
    questions: [
      {
        text: 'Which command shows differences that are already staged for the next commit?',
        options: ['git diff', 'git diff --staged', 'git status -s', 'git branch -a'],
        correctIndex: 1,
      },
      {
        text: 'Which command creates a new inverse commit to safely undo a commit already pushed to main?',
        options: ['git reset --hard', 'git push --force', 'git revert', 'git clean -fd'],
        correctIndex: 2,
      },
      {
        text: 'What does git add -p let you do?',
        options: [
          'Push directly to production',
          'Interactively stage specific hunks within modified files',
          'Prune remote branches',
          'Delete untracked files',
        ],
        correctIndex: 1,
      },
      {
        text: 'Why avoid git push --force on shared branches like main?',
        options: [
          'It compresses the repository too much',
          'It overwrites commit history others may have based work upon',
          'It deletes .gitignore',
          'GitHub prohibits branches named main',
        ],
        correctIndex: 1,
      },
      {
        text: 'What should you do if a secret key is accidentally committed and pushed?',
        options: [
          'Ignore it if deleted in the next commit',
          'Revoke/rotate the exposed secret immediately and remove it from history',
          'Rename the file',
          'Add it to .gitignore without rotating',
        ],
        correctIndex: 1,
      },
      {
        text: 'Which file tells Git which untracked local files should not be committed?',
        options: ['.gitattributes', '.gitignore', '.gitmodules', '.npmrc'],
        correctIndex: 1,
      },
      {
        text: 'What does git fetch do compared to git pull?',
        options: [
          'Downloads remote refs without modifying your current working branch',
          'Deletes local commits',
          'Automatically merges into main',
          'Creates a GitHub release',
        ],
        correctIndex: 0,
      },
      {
        text: 'After resolving a merge conflict in a file, what must you do next?',
        options: [
          'Run git add on the resolved file and complete the merge/rebase',
          'Run git init',
          'Delete the .git folder',
          'Run git clone again',
        ],
        correctIndex: 0,
      },
      {
        text: 'What is a fast-forward merge?',
        options: [
          'A merge that skips CI checks',
          'Moving the target branch pointer forward when no divergent commits exist',
          'Squashing all branches in the repo',
          'A merge with conflicts',
        ],
        correctIndex: 1,
      },
      {
        text: 'Why keep pull requests small and single-purpose?',
        options: [
          'GitHub rejects PRs over 10 lines',
          'Reviewers can verify correctness faster and catch subtle defects earlier',
          'Git cannot merge large files',
          'It disables branch protection',
        ],
        correctIndex: 1,
      },
    ],
  },
  {
    key: 'ui-ux-fundamentals',
    instructorIndex: 1,
    title: 'UI/UX Fundamentals',
    slug: 'ui-ux-fundamentals-demo',
    description:
      'Apply typography hierarchy, color contrast, spacing grids, and WCAG accessibility principles to craft calm, usable web interfaces.',
    priceCents: 3900,
    status: 'ARCHIVED',
    sections: [
      {
        title: 'Visual Hierarchy and Layout Systems',
        lessons: [
          {
            title: 'Typographic Scale, Measure, and Readability',
            kind: 'VIDEO',
            hasReadyAsset: true,
            body: 'Keep prose line lengths between 55 and 75 characters, pair clear heading scales with tabular numerals for metrics, and use consistent line heights.',
          },
          {
            title: 'Spacing Tokens and Rhythm',
            kind: 'TEXT',
            body: 'Define a disciplined spacing scale so cards, forms, and dashboards align effortlessly without ad-hoc pixel tweaks.',
          },
          {
            title: 'Grid Layouts for Content and Dashboards',
            kind: 'TEXT',
            body: 'Use asymmetric 12-column grids for primary/secondary splits and collapse cleanly to single columns on narrow viewports.',
          },
        ],
      },
      {
        title: 'Color, Contrast, and Feedback',
        lessons: [
          {
            title: 'Accessible Contrast Ratios (WCAG AA)',
            kind: 'VIDEO',
            hasReadyAsset: true,
            body: 'Verify at least 4.5:1 contrast for body text and 3:1 for large headings and UI borders so interfaces remain legible in bright environments.',
          },
          {
            title: 'Semantic Status Badges Without Color-Only Meaning',
            kind: 'TEXT',
            body: 'Always pair status colors with explicit text labels or icons so color-vision-deficient users understand course or order status immediately.',
          },
          {
            title: 'Calm Micro-Interactions and Motion Restraint',
            kind: 'TEXT',
            body: 'Reserve transitions for purposeful state feedback and respect prefers-reduced-motion media queries.',
          },
        ],
      },
      {
        title: 'Usability and Forms',
        lessons: [
          {
            title: 'Clear Empty, Loading, and Error States',
            kind: 'TEXT',
            body: 'Replace blank white screens with structured skeletons, actionable empty states, and human-readable error recovery controls.',
          },
          {
            title: 'Inline Form Validation and Recovery',
            kind: 'TEXT',
            body: 'Preserve user input on validation errors and point focus or helper text directly to the invalid field.',
          },
          {
            title: 'Conducting Lightweight Usability Reviews',
            kind: 'TEXT',
            body: 'Walk through core user tasks using keyboard-only navigation and 375px mobile viewports before shipping.',
          },
        ],
      },
    ],
    quizTitle: 'UI/UX Design Principles Quiz',
    passPercent: 70,
    questions: [
      {
        text: 'What is the minimum WCAG AA contrast ratio for normal body text?',
        options: ['1.5:1', '3.0:1', '4.5:1', '10:1'],
        correctIndex: 2,
      },
      {
        text: 'Why avoid relying solely on red/green color to convey status?',
        options: [
          'CSS does not support green',
          'Users with color vision deficiency or screen readers need text or icon cues too',
          'Red increases page load time',
          'Browsers ignore background colors',
        ],
        correctIndex: 1,
      },
      {
        text: 'What CSS property keeps numeric metrics aligned vertically in tables?',
        options: ['font-variant-numeric: tabular-nums', 'text-transform: uppercase', 'word-break: break-all', 'letter-spacing: 2px'],
        correctIndex: 0,
      },
      {
        text: 'What is a comfortable line length (measure) for body copy?',
        options: ['10–20 characters', '55–75 characters', '140–200 characters', '500 characters'],
        correctIndex: 1,
      },
      {
        text: 'Why preserve keyboard focus indicators on interactive controls?',
        options: [
          'Only for print stylesheets',
          'Keyboard and switch-device users rely on visible focus rings to see where they are',
          'To hide buttons',
          'To disable tabbing',
        ],
        correctIndex: 1,
      },
      {
        text: 'What should an empty state include whenever possible?',
        options: [
          'A raw stack trace',
          'Clear explanation and a primary next action when appropriate',
          'A broken image placeholder',
          'Blank whitespace only',
        ],
        correctIndex: 1,
      },
      {
        text: 'Why test pages at a 375px viewport width?',
        options: [
          'To verify layouts do not overflow horizontally on common mobile screens',
          'Because desktop screens are 375px wide',
          'To disable responsive grids',
          'To test 4K monitors',
        ],
        correctIndex: 0,
      },
      {
        text: 'What media query respects users who experience motion sickness from animations?',
        options: ['prefers-color-scheme', 'prefers-reduced-motion', 'hover: none', 'min-resolution'],
        correctIndex: 1,
      },
      {
        text: 'When a form submission fails server validation, what should happen to valid user entries?',
        options: [
          'Clear the whole form',
          'Preserve entered values and show clear field-level or banner guidance',
          'Redirect to 404',
          'Log the user out',
        ],
        correctIndex: 1,
      },
      {
        text: 'What does a design token spacing scale prevent?',
        options: [
          'Arbitrary inconsistent margins and padding across screens',
          'Using CSS Grid',
          'Loading fonts',
          'Server-side rendering',
        ],
        correctIndex: 0,
      },
    ],
  },
  {
    key: 'rest-api-development',
    instructorIndex: 4,
    title: 'REST API Development',
    slug: 'rest-api-development-demo',
    description:
      'Design predictable HTTP APIs with resource modeling, proper status codes, pagination, idempotency, OpenAPI 3.1 specs, and automated contract tests.',
    priceCents: 0,
    status: 'DRAFT',
    sections: [
      {
        title: 'Resource Modeling and HTTP Semantics',
        lessons: [
          {
            title: 'Nouns, Collections, and Idempotent Verbs',
            kind: 'TEXT',
            body: 'Model endpoints around resources such as /courses and /orders, keeping GET safe, PUT idempotent, and POST guarded with explicit idempotency keys where needed.',
          },
          {
            title: 'Choosing Accurate HTTP Status Codes',
            kind: 'TEXT',
            body: 'Distinguish 400 validation errors, 401 unauthenticated, 403 unauthorized, 404 missing, 409 state conflicts, and 422 semantic rule failures consistently.',
          },
          {
            title: 'Envelope Consistency and Error Codes',
            kind: 'TEXT',
            body: 'Return uniform { data } success envelopes and { error: { code, message, requestId } } error payloads across every endpoint.',
          },
        ],
      },
      {
        title: 'Pagination, Filtering, and Security',
        lessons: [
          {
            title: 'Bounded Pagination and Input Limits',
            kind: 'TEXT',
            body: 'Cap pageSize at a sensible maximum such as 100 and bound search string lengths to protect database queries from abuse.',
          },
          {
            title: 'Authorization at Resource Boundaries',
            kind: 'TEXT',
            body: 'Verify ownership and enrollment server-side on every read and mutation instead of trusting client-supplied user IDs.',
          },
          {
            title: 'Protecting Internal Endpoints From Public Ingress',
            kind: 'TEXT',
            body: 'Separate public /api/v1/ routes from /internal/v1/ service endpoints and enforce gateway allowlists.',
          },
        ],
      },
      {
        title: 'OpenAPI 3.1 and Testing',
        lessons: [
          {
            title: 'Documenting Schemas in OpenAPI 3.1',
            kind: 'TEXT',
            body: 'Describe request schemas, response envelopes, and security schemes in openapi.yaml and validate the document in automated checks.',
          },
          {
            title: 'Integration Testing with Supertest',
            kind: 'TEXT',
            body: 'Exercise auth rejection, validation errors, and persistence invariants against the Express app using Supertest.',
          },
          {
            title: 'Preventing Breaking Contract Changes',
            kind: 'TEXT',
            body: 'Avoid renaming or removing existing response fields without coordinating consumers and updating contract tests.',
          },
        ],
      },
    ],
    quizTitle: 'REST API Design Quiz',
    passPercent: 70,
    questions: [
      {
        text: 'Which HTTP status code best represents missing or invalid authentication credentials?',
        options: ['400', '401', '403', '409'],
        correctIndex: 1,
      },
      {
        text: 'Which HTTP status code indicates the caller is authenticated but lacks permission?',
        options: ['401', '403', '404', '503'],
        correctIndex: 1,
      },
      {
        text: 'Why cap pageSize in list endpoints such as GET /api/v1/courses?',
        options: [
          'To prevent unbounded memory and database scans from oversized requests',
          'Because JSON arrays are limited to 100 items',
          'To disable sorting',
          'To force GraphQL',
        ],
        correctIndex: 0,
      },
      {
        text: 'Which HTTP method is defined by RFC 9110 as safe and cacheable?',
        options: ['POST', 'PUT', 'PATCH', 'GET'],
        correctIndex: 3,
      },
      {
        text: 'Why include a machine-readable error code alongside the human message?',
        options: [
          'Clients can branch reliably on stable codes like ALREADY_ENROLLED without parsing prose',
          'HTTP requires a code string',
          'It replaces HTTP status codes',
          'It encrypts the payload',
        ],
        correctIndex: 0,
      },
      {
        text: 'Where should userId be obtained for POST /api/v1/courses/:courseId/enroll?',
        options: [
          'From req.body.userId',
          'From the verified access token / Identity introspection',
          'From a URL query parameter',
          'From localStorage',
        ],
        correctIndex: 1,
      },
      {
        text: 'What HTTP status code represents a state conflict like ALREADY_ENROLLED or QUIZ_IN_USE?',
        options: ['200', '409', '204', '302'],
        correctIndex: 1,
      },
      {
        text: 'Why return 503 SERVICE_UNAVAILABLE when a critical upstream dependency fails?',
        options: [
          'To indicate a transient dependency outage rather than a client input error',
          'To tell the client to stop authenticating',
          'To cache the error forever',
          'Because 503 means Not Found',
        ],
        correctIndex: 0,
      },
      {
        text: 'What does HTTP 204 No Content signify on DELETE or logout endpoints?',
        options: [
          'The request failed silently',
          'The action succeeded and the response has no body',
          'The user must retry',
          'The route was not found',
        ],
        correctIndex: 1,
      },
      {
        text: 'Why keep OpenAPI specs synchronized with Zod schemas?',
        options: [
          'So documentation, BFF callers, and tests agree on exact request and response shapes',
          'Because TypeScript reads YAML at runtime',
          'To bypass Zod validation',
          'To generate PostgreSQL passwords',
        ],
        correctIndex: 0,
      },
    ],
  },
];

export const DEMO_COURSES: ReadonlyArray<DemoCourseFixture> = COURSE_SEEDS.map((seed) => {
  const instructor = DEMO_INSTRUCTORS[seed.instructorIndex]!;
  const courseId = deterministicUuid('course', seed.key);
  const quizId = deterministicUuid('quiz', seed.key);

  const sections: DemoSectionFixture[] = seed.sections.map((sectionSeed, sIdx) => {
    const sectionPosition = sIdx + 1;
    const sectionId = deterministicUuid('section', `${seed.key}-s${sectionPosition}`);
    const lessons: DemoLessonFixture[] = sectionSeed.lessons.map((lessonSeed, lIdx) => {
      const lessonPosition = lIdx + 1;
      const lessonId = deterministicUuid('lesson', `${seed.key}-s${sectionPosition}-l${lessonPosition}`);
      const mediaAssetId = lessonSeed.hasReadyAsset
        ? deterministicUuid('media-asset', `${seed.key}-s${sectionPosition}-l${lessonPosition}`)
        : null;
      return {
        id: lessonId,
        sectionId,
        courseId,
        title: lessonSeed.title,
        position: lessonPosition,
        kind: lessonSeed.kind,
        body: lessonSeed.body,
        mediaAssetId,
        required: true,
      };
    });
    return {
      id: sectionId,
      courseId,
      title: sectionSeed.title,
      position: sectionPosition,
      lessons,
    };
  });

  const questions: DemoQuestionFixture[] = seed.questions.map((qSeed, qIdx) => {
    const qPos = qIdx + 1;
    const questionId = deterministicUuid('question', `${seed.key}-q${qPos}`);
    const options: DemoOptionFixture[] = qSeed.options.map((optText, oIdx) => ({
      id: deterministicUuid('option', `${seed.key}-q${qPos}-o${oIdx + 1}`),
      text: optText,
      isCorrect: oIdx === qSeed.correctIndex,
    }));
    return {
      id: questionId,
      text: qSeed.text,
      position: qPos,
      points: 10,
      options,
    };
  });

  return {
    id: courseId,
    instructorId: instructor.id,
    title: seed.title,
    slug: seed.slug,
    description: seed.description,
    thumbnailUrl: null,
    priceCents: seed.priceCents,
    currency: 'USD',
    status: seed.status,
    sections,
    quiz: {
      id: quizId,
      courseId,
      title: seed.quizTitle,
      passPercent: seed.passPercent,
      required: true,
      questions,
    },
  };
});

export const DEMO_MEDIA_ASSETS: ReadonlyArray<DemoMediaAssetFixture> = (() => {
  const assets: DemoMediaAssetFixture[] = [];
  for (const seed of COURSE_SEEDS) {
    const instructor = DEMO_INSTRUCTORS[seed.instructorIndex]!;
    const courseId = deterministicUuid('course', seed.key);
    seed.sections.forEach((sectionSeed, sIdx) => {
      const sPos = sIdx + 1;
      sectionSeed.lessons.forEach((lessonSeed, lIdx) => {
        const lPos = lIdx + 1;
        if (!lessonSeed.hasReadyAsset && !lessonSeed.hasAwaitingAsset) return;
        const lessonId = deterministicUuid('lesson', `${seed.key}-s${sPos}-l${lPos}`);
        const assetId = deterministicUuid('media-asset', `${seed.key}-s${sPos}-l${lPos}`);
        const status = lessonSeed.hasReadyAsset ? 'READY' : 'AWAITING_UPLOAD';
        assets.push({
          id: assetId,
          lessonId,
          courseId,
          instructorId: instructor.id,
          sourceKey: `sources/${assetId}.mp4`,
          hlsPrefix: status === 'READY' ? `hls/${assetId}/demo` : null,
          status,
          mimeType: 'video/mp4',
          uploadSessionId: deterministicUuid('upload-session', assetId),
          processingJobId: status === 'READY' ? deterministicUuid('processing-job', assetId) : null,
          processingJobKey: status === 'READY' ? assetId : null,
        });
      });
    });
  }
  return assets;
})();

const LIVE_CLASS_SPECS: ReadonlyArray<{
  key: string;
  courseKey: string;
  title: string;
  startsAt: string;
  endsAt: string;
  status: DemoLiveClassStatus;
}> = [
  {
    key: 'lc-1',
    courseKey: 'js-fundamentals',
    title: 'Live Q&A: Async JavaScript and the Event Loop',
    startsAt: '2027-03-15T15:00:00.000Z',
    endsAt: '2027-03-15T16:00:00.000Z',
    status: 'SCHEDULED',
  },
  {
    key: 'lc-2',
    courseKey: 'react-development',
    title: 'Workshop: TanStack Query Cache Invalidation Patterns',
    startsAt: '2027-03-18T17:00:00.000Z',
    endsAt: '2027-03-18T18:00:00.000Z',
    status: 'SCHEDULED',
  },
  {
    key: 'lc-3',
    courseKey: 'nextjs-fullstack',
    title: 'Office Hours: Next.js BFF Authentication and Cookies',
    startsAt: '2027-03-22T16:00:00.000Z',
    endsAt: '2027-03-22T17:00:00.000Z',
    status: 'SCHEDULED',
  },
  {
    key: 'lc-4',
    courseKey: 'nodejs-backend',
    title: 'Code Review: Express Error Envelopes and Zod Schemas',
    startsAt: '2026-10-12T15:00:00.000Z',
    endsAt: '2026-10-12T16:00:00.000Z',
    status: 'ENDED',
  },
  {
    key: 'lc-5',
    courseKey: 'postgresql-sql',
    title: 'Deep Dive: Row Locking and Partial Unique Indexes',
    startsAt: '2026-10-28T17:00:00.000Z',
    endsAt: '2026-10-28T18:00:00.000Z',
    status: 'ENDED',
  },
  {
    key: 'lc-6',
    courseKey: 'docker-fundamentals',
    title: 'Docker Multi-Stage Build Optimization Clinic',
    startsAt: '2026-11-10T16:00:00.000Z',
    endsAt: '2026-11-10T17:00:00.000Z',
    status: 'CANCELED',
  },
];

export const DEMO_LIVE_CLASSES: ReadonlyArray<DemoLiveClassFixture> = LIVE_CLASS_SPECS.map((spec) => {
  const id = deterministicUuid('live-class', spec.key);
  return {
    id,
    courseId: deterministicUuid('course', spec.courseKey),
    title: spec.title,
    startsAt: spec.startsAt,
    endsAt: spec.endsAt,
    roomName: `learnix-${id}`,
    status: spec.status,
  };
});
