# Architecture decisions

## Owner-confirmed
Learnix; Next.js backend + Node.js microservices; Nginx API Gateway; Identity + Core LMS + Media + Billing; JWT access and refresh tokens; one PostgreSQL instance, four service databases; REST + Redis/BullMQ; Tailwind/shadcn/ui/TanStack Query; AWS S3/CloudFront/HLS/FFmpeg; LiveKit Cloud; Stripe Checkout + internal earnings ledger; pnpm monorepo; Docker Compose local demo; Vercel live frontend with cloud backend deployment if feasible. Stripe test account exists; AWS and LiveKit credentials not confirmed. Deadline 30 Nov 2026.

## Proposed implementation defaults (owner may amend)
- Single role per user (STUDENT, INSTRUCTOR, ADMIN); public signup STUDENT only; admin promotes instructors; seeded local demo instructor/admin. No public admin signup.
- Node active LTS compatible with Next/Prisma; pin actual tested versions and lockfile. Zod, Vitest, Supertest, Playwright smoke, PDFKit, hls.js, Chart.js. Express + TypeScript for each domain service; Next.js handles presentation-level backend only, not a fifth domain service. No external auth provider.
- Local media filesystem adapter (actual FFmpeg/HLS), production AWS only; private origin, signed per-segment URLs for single-rendition HLS. No adaptive bitrate claim for single rendition.
- Default currency USD; integer cents; illustrative 80% instructor / 20% platform split, before fees/taxes. No withdrawals, refunds automation, subscriptions or real payouts in MVP. Confirm share before any real financial use.
- RS256 JWTs, access TTL 15 minutes, refresh family absolute TTL 7 days; rotation and replay revocation; server-side HTTP-only cookies; active-user/session checks at domain APIs; 70% quiz pass threshold by default; all required lessons and quizzes must be complete to earn a certificate.
- Vercel web/BFF + container host for Nginx, Express and workers (provider not selected). Vercel Daemons beta is optional only after verifying eligibility; no assumed account entitlement.
- REST /api/v1, UUIDs, UTC ISO-8601, cursor-free page pagination, raw Stripe webhook on Billing; Identity 8000, Core 8001, Media 8002, Billing 8003, Nginx 8080. Docker internal services use DNS, not localhost.
- MVP scope is demo-grade; no production-readiness claim. Course publishing, enrollment, playback, quiz grading, live room, certificate and Stripe test payment are required; polish and optional infrastructure can be deferred honestly.
