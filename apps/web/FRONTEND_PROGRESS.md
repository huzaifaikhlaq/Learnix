# Learnix Frontend Implementation Progress (`apps/web`)

## Status Legend
- **Not started**: Route or component not yet created
- **UI implemented**: Component/page rendered following Stitch Editorial Learning System
- **Fixture mode**: Wired to explicit isolated development fixtures (`NODE_ENV !== 'production'` only) while backend service routes are pending
- **API connected**: Wired through Next.js BFF (`/api/v1/*`) → Nginx Gateway → microservice
- **Verified**: Typechecked, built, and verified in browser / automated checks
- **Blocked**: External credentials or unimplemented backend endpoint required

## Dependencies & Lockfile Note
- Added `apps/web/package.json` within Antigravity's ownership boundary (`apps/web/`).
- Installed locally using `pnpm --filter @learnix/web install --no-lockfile --ignore-scripts` to avoid modifying Codex/owner-owned `pnpm-lock.yaml` or `pnpm-workspace.yaml`.
- **Action required by owner/Codex**: Run `pnpm install` at the repository root when syncing `pnpm-lock.yaml` for CI/Docker builds.

## Contract & Design Alignment Notes
1. **Visual System**: Stitch project `15780854179959838869` (*Learnix Editorial Learning System* — Forest Green `#17483E`, Warm Ivory `#F7F6F2`, White `#FFFFFF`, Soft Sage `#DCE8DF`, Terracotta `#C77B55`, Manrope + Inter, Lucide) supersedes the generic indigo/slate placeholder note in `docs/FRONTEND.md`.
2. **Registration Policy**: Stitch Screen 05 includes a Student/Instructor toggle, whereas `docs/API_CONTRACT.md` (`POST /api/v1/auth/register`) and `services/identity/src/app.ts` enforce **STUDENT-only** public signup (`RegisterInputSchema` only accepts `{ name, email, password }`). `/register` preserves the Stitch visual design while enforcing Student-only registration and explaining that instructors are promoted by administrators.
3. **Password Reset & Account Profile Edit**: Stitch Screens 06 (`Forgot Password`), 07 (`Reset Password`), and 08 (`Account Settings`) do not have corresponding endpoints in `docs/API_CONTRACT.md` / `docs/openapi.yaml`. `/account` renders real read-only profile data from `GET /api/v1/auth/me` and clearly marks password/profile mutation as unavailable pending backend support.
4. **Media Upload Limits**: Stitch Screen 32 mentions "MP4 or MOV, max 2 GB", whereas `docs/API_CONTRACT.md` (`MediaUploadInputSchema`) enforces `video/mp4` and max `104857600` bytes (100 MiB). The upload UI enforces the authoritative contract (`MP4`, max 100 MiB).

## Screen & Route Inventory

| Route | Stitch Screen(s) | Status | Backend Service | Notes |
|---|---|---|---|---|
| `/` | 01 — Landing Page | Verified (SSR 200) | Core (`GET /courses`) | Explicit dev-fixture preview button available only when `NODE_ENV !== 'production'` and backend returns 404/503 |
| `/courses` | 02 — Course Marketplace | Verified (SSR 200) | Core (`GET /courses`) | Search, pagination, client filter; awaiting Core business routes |
| `/courses/[id]` | 03 — Course Details | UI implemented | Core (`GET /courses/:id`, `/enroll`) & Billing (`/billing/checkout`) | Curriculum preview + free enroll / paid Stripe checkout |
| `/verify/[code]` | 21 — Certificate Detail (Verify) | Verified (SSR 200) | Core (`GET /certificates/verify/:code`) | Public verification without email PII |
| `/login` | 04 — Sign In | Verified (API connected) | Identity (`POST /auth/login`) | HTTP-only cookies, CSRF Origin check, role-based redirect; live tested against Identity |
| `/register` | 05 — Registration | Verified (API connected) | Identity (`POST /auth/register`) | Student-only per policy, no auto-login; live tested against Identity |
| `/account` | 08 — Account Settings | API connected | Identity (`GET /auth/me`) | Read-only profile; password update not in v1 API |
| `/student` | 09 — Student Dashboard | Verified (SSR 307 guard) | Core (`/me/enrollments`, `/me/certificates`, live classes) | Awaiting Core business routes |
| `/student/courses` | 10 — My Learning | UI implemented | Core (`GET /me/enrollments`) | Awaiting Core business routes |
| `/student/certificates` | 20 — My Certificates | UI implemented | Core (`GET /me/certificates`, `/certificates/:id/pdf`) | Binary PDF stream download; awaiting Core |
| `/student/certificates/[id]` | 21 — Certificate Detail | UI implemented | Core (`GET /me/certificates`, `/certificates/:id/pdf`) | Print-friendly view + PDF download |
| `/student/orders` | 25 — Payment History | UI implemented | Billing (`GET /billing/orders`) | Awaiting Billing business routes |
| `/learn/[courseId]` | 11, 12 — Course Overview & Player | UI implemented | Core + Media (`hls.js`) | HLS playback, text lessons, mark complete, prev/next, quizzes, live links, certificate claim |
| `/learn/[courseId]/quiz/[quizId]` | 13, 14, 15 — Quiz Intro/Attempt/Results | UI implemented | Core (`GET /quizzes/:id`, `POST /quizzes/:id/attempts`) | Idempotent `clientAttemptId`, server-graded |
| `/live/[classId]` | 17, 18, 19, 39 — Live Classroom | UI implemented | Core (`POST /live-classes/:id/token`, `/end`) + LiveKit | Prejoin camera/mic preview, participant grid, screen share, ephemeral chat, instructor end-class |
| `/instructor` | 26 — Instructor Dashboard | UI implemented | Core + Billing | Course stats + earnings summary |
| `/instructor/courses` | 27 — Course Management | UI implemented | Core (`GET /instructor/courses`) | Awaiting Core business routes |
| `/instructor/courses/new` | 28 — Create Course | UI implemented | Core (`POST /courses`) | Awaiting Core business routes |
| `/instructor/courses/[id]/edit` | 29–36 — Workspace, Curriculum, Lesson, Video, Quiz | UI implemented | Core + Media | Direct PUT upload with real progress + polling `QUEUED/PROCESSING/READY/FAILED`, Quiz builder, Publish |
| `/instructor/classes` | 37, 38 — Live Classes & Schedule | UI implemented | Core (`GET/POST /courses/:id/live-classes`, `/end`) | Awaiting Core business routes |
| `/instructor/earnings` | 40, 41 — Earnings Dashboard & Ledger | UI implemented | Billing (`GET /billing/instructor/earnings`) | Chart.js series + paginated ledger |
| `/admin` | 42 — Admin Dashboard | API connected | Identity (`/admin/identity-analytics`) + Core (`/admin/analytics`) | Identity live; Core analytics pending |
| `/admin/users` | 43, 44 — User Management & Detail | API connected | Identity (`GET /admin/users`, `PATCH /admin/users/:id`) | Role promotion/demotion, suspend/activate, last-admin protection |
| `/admin/courses` | 45, 46 — Course Moderation | UI implemented | Core (`GET /admin/courses`, `POST /admin/courses/:id/unpublish`) | Awaiting Core business routes |
| `/admin/orders` | — (Extended Stitch table) | UI implemented | Billing (`GET /billing/admin/orders`) | Awaiting Billing business routes |
| `/checkout/success` | 23 — Payment Success | UI implemented | Billing (`GET /billing/orders/:id`) | Polls order until PAID + fulfillment DONE |
| `/checkout/cancel` | 24 — Payment Cancelled | Verified (SSR 200) | — | |
| `/forbidden`, `not-found`, `error` | 47, 48, 49 | Verified (SSR 200) | — | |

## Verification Summary (2026-11-30)
- `pnpm --filter @learnix/web typecheck` (`tsc --noEmit`): **PASS**
- `pnpm --filter @learnix/web lint` (`eslint -c eslint.web.mjs .`): **PASS**
- `pnpm lint` (root `eslint .`): **FAILS when `apps/web/.next/` exists** (root `eslint.config.js` only ignores `dist/`, `generated/`, `node_modules/` and lacks `**/.next/**`, causing it to lint compiled Next.js build artifacts; passed prior to `next build`)
- `pnpm --filter @learnix/web build` (`next build`): **PASS** (all app routes and `/api/v1/*` BFF route handlers built)
- `pnpm test` (`@learnix/contracts` 4/4, `@learnix/identity` 8/8): **PASS**
- Live BFF + Nginx + Identity smoke test (`http://localhost:3000/api/v1/auth/*`): **PASS** (wrong Origin rejected 403; register 201 STUDENT; login 200 with 2 HttpOnly cookies and zero tokens in JSON; `/auth/me` 200; `/auth/refresh` 200 with rotated cookies; `/auth/logout` 204; unauthenticated `/student` 307 to `/login?next=/student`)
- Live SSR HTTP 200 checks (`/`, `/courses`, `/login`, `/register`, `/verify/DEMO-CODE`, `/checkout/cancel`, `/forbidden`): **PASS**

## Blockers & Unverified Integrations
1. **Core, Media, and Billing business endpoints**: Currently expose health endpoints only in the backend scaffold (`services/core`, `services/media`, `services/billing`); end-to-end integration of course CRUD, video transcoding/HLS playback, quiz grading, PDF certificates, and Stripe Checkout will be verified once Codex lands those routes.
2. **LiveKit Cloud & Stripe Credentials**: Not yet confirmed/exercised end-to-end in local `.env`.
3. **Interactive Chrome Browser Visual Comparison**: `browser` subagent could not attach because Chrome remote debugging (`DevToolsActivePort`) is not enabled on the host.
4. **Root Lockfile Sync**: Owner/Codex must run `pnpm install` at repo root to sync `pnpm-lock.yaml` with `apps/web/package.json`.
5. **Root ESLint & Gitignore for `.next/`**: Owner/Codex should add `**/.next/**` to root `eslint.config.js` `ignores` (and `.next/` to root `.gitignore` if not already synced) so root `pnpm lint` does not scan Next.js build output in `apps/web/.next/`.
