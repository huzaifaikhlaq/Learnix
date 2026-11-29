# Next.js UI and UX

Next.js App Router, Tailwind, shadcn/ui, Lucide, TanStack Query, Chart.js, hls.js and LiveKit React components. Premium, calm educational SaaS: neutral slate backgrounds, indigo primary, generous whitespace, accessible contrast, restrained motion; no unrequested branding imagery. Responsive sidebar dashboard, topbar, consistent table/card components. Use server components by default; client components for interactivity, charts, media and forms. Browser API calls same-origin BFF; `credentials: same-origin`; access JWT validation via Identity server-side in protected layouts; expired access enters client auth recovery or sign-in, never rotate cookies during server render. Query keys scoped by user and resource, clear cache on logout; no stale cross-role data. Zod form validation mirrors API, server validation authoritative.

| Route | Purpose |
|---|---|
| / | Landing with real published course preview and CTA |
| /courses, /courses/[id] | Search catalog and course overview/enroll/checkout |
| /login, /register | Auth, correct redirects, error handling |
| /student, /student/courses | Overview, enrollments and progress |
| /learn/[courseId] | Curriculum sidebar, HLS/text lesson, progress, quizzes and class links |
| /learn/[courseId]/quiz/[quizId] | MCQ submission and persisted score |
| /live/[classId] | Prejoin, camera/mic, participant grid, chat, leave |
| /student/certificates | Issue/download verified PDFs |
| /checkout/success, /checkout/cancel | Poll order, distinguish pending vs granted |
| /instructor, /instructor/courses | Summary, own course management |
| /instructor/courses/new, /instructor/courses/[id]/edit | Draft editor, sections, lessons, upload/progress, quiz, publish |
| /instructor/classes | Select course, schedule, join/end classes |
| /instructor/earnings | Ledger totals, Chart.js series, paginated transactions |
| /admin, /admin/users, /admin/courses, /admin/orders | Overview and actual moderation/financial reads |
| /verify/[code] | Public certificate verification |

Every view has loading/error/empty states, accessible labels, keyboard focus, semantic forms and responsive layout. Hide actions when permission absent; handle 401/403/409/503 from server. Upload directly via returned URL, report percentage and poll media status until READY/FAILED; never set READY locally. Use plain text lessons fallback only if real saved lesson. Use a single typed fetch helper and feature-level queries; no mock responses outside fixtures. BFF must map explicit endpoint paths through Nginx (GATEWAY_URL), keep secret env server-only, preserve error status/request ID, disable caching for private responses, handle binary PDF/manifest streams and Set-Cookie on login/refresh/logout. Do not proxy S3 bytes. No unrelated pages until core journey works.
