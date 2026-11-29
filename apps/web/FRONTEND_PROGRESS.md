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
- Installed locally using `pnpm --filter @learnix/web install --no-lockfile` to avoid modifying Codex/owner-owned `pnpm-lock.yaml`.
- **Action required by owner/Codex**: Run `pnpm install` at the repository root when syncing `pnpm-lock.yaml` for CI/Docker builds.

## Contract & Design Alignment Notes
1. **Visual System**: Stitch project `15780854179959838869` (*Learnix Editorial Learning System* — Forest Green `#17483E`, Warm Ivory `#F7F6F2`, White `#FFFFFF`, Soft Sage `#DCE8DF`, Terracotta `#C77B55`, Manrope + Inter, Lucide) supersedes the generic indigo/slate placeholder note in `docs/FRONTEND.md`.
2. **Registration Policy**: Stitch Screen 05 includes a Student/Instructor toggle, whereas `docs/API_CONTRACT.md` (`POST /api/v1/auth/register`) and `services/identity/src/app.ts` enforce **STUDENT-only** public signup (`RegisterInputSchema` only accepts `{ name, email, password }`). `/register` preserves the Stitch visual design while enforcing Student-only registration and explaining that instructors are promoted by administrators.
3. **Password Reset & Account Profile Edit**: Stitch Screens 06 (`Forgot Password`), 07 (`Reset Password`), and 08 (`Account Settings`) do not have corresponding endpoints in `docs/API_CONTRACT.md` / `docs/openapi.yaml`. `/account` renders real read-only profile data from `GET /api/v1/auth/me` and clearly marks password/profile mutation as unavailable pending backend support.
4. **Media Upload Limits**: Stitch Screen 32 mentions "MP4 or MOV, max 2 GB", whereas `docs/API_CONTRACT.md` (`MediaUploadInputSchema`) enforces `video/mp4` and max `104857600` bytes (100 MiB). The upload UI enforces the authoritative contract (`MP4`, max 100 MiB).

## Screen & Route Inventory

| Route | Stitch Screen(s) | Status | Backend Service | Notes |
|---|---|---|---|---|
| `/` | 01 — Landing Page | UI implemented | Core (`GET /courses`) | Falls back to explicit dev fixture banner only when `NODE_ENV !== 'production'` and dev fixture mode is active |
| `/courses` | 02 — Course Marketplace | UI implemented | Core (`GET /courses`) | Search, pagination, client filter |
| `/courses/[id]` | 03 — Course Details | UI implemented | Core (`GET /courses/:id`, `/enroll`) & Billing (`/billing/checkout`) | Curriculum preview + free enroll / paid Stripe checkout |
| `/verify/[code]` | 21 — Certificate Detail (Verify) | UI implemented | Core (`GET /certificates/verify/:code`) | Public verification without email PII |
| `/login` | 04 — Sign In | API connected | Identity (`POST /auth/login`) | HTTP-only cookies, role-based redirect |
| `/register` | 05 — Registration | API connected | Identity (`POST /auth/register`) | Student-only per policy, no auto-login |
| `/account` | 08 — Account Settings | API connected | Identity (`GET /auth/me`) | Read-only profile; password update not in v1 API |
| `/student` | 09 — Student Dashboard | UI implemented | Core (`/me/enrollments`, `/me/certificates`, live classes) | |
| `/student/courses` | 10 — My Learning | UI implemented | Core (`GET /me/enrollments`) | |
| `/student/certificates` | 20 — My Certificates | UI implemented | Core (`GET /me/certificates`, `/certificates/:id/pdf`) | Binary PDF stream download |
| `/student/certificates/[id]` | 21 — Certificate Detail | UI implemented | Core (`GET /me/certificates`, `/certificates/:id/pdf`) | Print-friendly view + PDF download |
| `/student/orders` | 25 — Payment History | UI implemented | Billing (`GET /billing/orders`) | |
| `/learn/[courseId]` | 11, 12 — Course Overview & Player | UI implemented | Core + Media (`hls.js`) | HLS playback, text lessons, mark complete, prev/next, quizzes, live links, certificate claim |
| `/learn/[courseId]/quiz/[quizId]` | 13, 14, 15 — Quiz Intro/Attempt/Results | UI implemented | Core (`GET /quizzes/:id`, `POST /quizzes/:id/attempts`) | Idempotent `clientAttemptId`, server-graded |
| `/live/[classId]` | 17, 18, 19, 39 — Live Classroom | UI implemented | Core (`POST /live-classes/:id/token`, `/end`) + LiveKit | Prejoin camera/mic preview, participant grid, screen share, ephemeral chat, instructor end-class |
| `/instructor` | 26 — Instructor Dashboard | UI implemented | Core + Billing | Course stats + earnings summary |
| `/instructor/courses` | 27 — Course Management | UI implemented | Core (`GET /instructor/courses`) | |
| `/instructor/courses/new` | 28 — Create Course | UI implemented | Core (`POST /courses`) | |
| `/instructor/courses/[id]/edit` | 29–36 — Workspace, Curriculum, Lesson, Video, Quiz | UI implemented | Core + Media | Direct PUT upload with real progress + polling `QUEUED/PROCESSING/READY/FAILED`, Quiz builder, Publish |
| `/instructor/classes` | 37, 38 — Live Classes & Schedule | UI implemented | Core (`GET/POST /courses/:id/live-classes`, `/end`) | |
| `/instructor/earnings` | 40, 41 — Earnings Dashboard & Ledger | UI implemented | Billing (`GET /billing/instructor/earnings`) | Chart.js series + paginated ledger |
| `/admin` | 42 — Admin Dashboard | API connected | Identity (`/admin/identity-analytics`) + Core (`/admin/analytics`) | Identity live; Core analytics pending |
| `/admin/users` | 43, 44 — User Management & Detail | API connected | Identity (`GET /admin/users`, `PATCH /admin/users/:id`) | Role promotion/demotion, suspend/activate, last-admin protection |
| `/admin/courses` | 45, 46 — Course Moderation | UI implemented | Core (`GET /admin/courses`, `POST /admin/courses/:id/unpublish`) | |
| `/admin/orders` | — (Extended Stitch table) | UI implemented | Billing (`GET /billing/admin/orders`) | |
| `/checkout/success` | 23 — Payment Success | UI implemented | Billing (`GET /billing/orders/:id`) | Polls order until PAID + fulfillment DONE |
| `/checkout/cancel` | 24 — Payment Cancelled | UI implemented | — | |
| `/forbidden`, `not-found`, `error` | 47, 48, 49 | UI implemented | — | |
