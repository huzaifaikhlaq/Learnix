# Learnix V2

Learnix is a pnpm monorepo with a Next.js BFF owned by Antigravity, an Nginx API gateway, and four Node.js/Express/TypeScript services. Identity, Core, Media, and Billing each own a separate PostgreSQL database and Prisma migration history. Redis is shared for service runtime work and BullMQ.

The current backend foundation includes all four service health endpoints, the local Compose network, isolated databases and roles, the explicit Nginx route allowlist, shared Zod contracts, a v1 OpenAPI document, and the Identity service authentication lifecycle. Core, Media, and Billing currently expose health endpoints only. Their business routes and workers are implemented in later plan phases. No frontend pages or apps/web files are included; Antigravity owns those.

## Local setup

Prerequisites: Node.js 22.16+, pnpm 11.22+, and Docker Compose.

    pnpm install --frozen-lockfile
    pnpm env:init
    docker compose up -d --build
    pnpm db:migrate

The env:init command creates an ignored local .env with random development-only database/service secrets and an RS256 keypair. It does not create users or external provider credentials. The init script creates the four databases and least-privilege roles only when PostgreSQL initializes an empty volume. Existing database volumes are preserved; do not use docker compose down -v.

The gateway is bound to 127.0.0.1:8080. PostgreSQL, Redis, and domain service ports are reachable only on the Compose network. Nginx exposes only the documented path allowlist and rejects encoded slash/backslash paths. The local Nginx file includes the scoped Media local-upload route; production gateway configuration must remove local-only routes and terminate TLS at the ingress.

To create a local administrator, set INITIAL_ADMIN_EMAIL, INITIAL_ADMIN_NAME, and INITIAL_ADMIN_PASSWORD (12+ characters) in .env, recreate only Identity to update its environment, then run pnpm db:seed. The seed command is explicit, refuses non-development/non-local databases, and never overwrites an existing password. Public registration always creates a STUDENT.

## Demo data seeding (local development only)

Rebuild containers after updating backend seeders (`docker compose up -d --build`) and ensure migrations have been applied (`pnpm db:migrate`).

Required environment variables (set in `.env` or your shell session):

- `NODE_ENV=development`
- `DEMO_SEED_ENABLED=true`
- `DEMO_SEED_PASSWORD` (12–128 characters, used for synthetic demo instructor and student accounts)
- `INITIAL_ADMIN_EMAIL`, `INITIAL_ADMIN_NAME`, `INITIAL_ADMIN_PASSWORD` (12+ characters; required if no active administrator already exists)

Commands:

    pnpm db:seed:demo --dry-run
    pnpm db:seed:demo
    pnpm db:seed:verify

Execution order:

1. Identity users (1 admin via `INITIAL_ADMIN_*`, 5 instructors, 30 students; no sessions or refresh tokens).
2. Core catalog (12 courses, 36 sections, 108 lessons, 12 quizzes with 10 questions each, 6 live classes).
3. Media assets (20 `READY` local MP4 + HLS assets generated with `ffmpeg` and verified on disk, plus 1 `AWAITING_UPLOAD` draft asset).
4. Billing records (30 orders across `PAID`/`PENDING`/`EXPIRED`/`FAILED`, 24 payments, 24 instructor earnings, 24 `DONE` fulfillment tasks; no Stripe API calls or fabricated webhook events).
5. Core learning activity (media attachments on video lessons, 60 enrollments, lesson progress, 23 quiz attempts with 230 answers, and 10 completion certificates).
6. Cross-service verification (`pnpm db:seed:verify`).

Expected record counts:

- Identity: 1 active admin, 5 instructors, 30 students
- Core: 12 courses (9 `PUBLISHED`, 2 `DRAFT`, 1 `ARCHIVED`; 4 free, 8 paid), 36 sections, 108 lessons, 12 quizzes, 120 questions, 480 options, 6 live classes (3 `SCHEDULED`, 2 `ENDED`, 1 `CANCELED`), 60 enrollments (36 `FREE`, 24 `PAID`), 23 quiz attempts (15 passed, 8 failed), 10 certificates
- Media: 21 video assets (20 `READY` with verified local HLS files, 1 `AWAITING_UPLOAD`)
- Billing: 30 orders (24 `PAID`, 2 `PENDING`, 2 `EXPIRED`, 2 `FAILED`), 24 payments, 24 instructor earnings, 24 `DONE` fulfillment tasks

Demo login email addresses:

- Admin: value configured in `INITIAL_ADMIN_EMAIL` (password from `INITIAL_ADMIN_PASSWORD`)
- Instructors (password from `DEMO_SEED_PASSWORD`):
  - `clara.hendricks@demo.learnix.test`
  - `david.okafor@demo.learnix.test`
  - `nadia.almansoor@demo.learnix.test`
  - `kenji.takahashi@demo.learnix.test`
  - `sofia.mendoza@demo.learnix.test`
- Students (password from `DEMO_SEED_PASSWORD`):
  - `liam.carter@demo.learnix.test`, `maya.lin@demo.learnix.test`, `noah.patel@demo.learnix.test`, `emma.kowalski@demo.learnix.test`, `ethan.brooks@demo.learnix.test`, `amina.diallo@demo.learnix.test`, `lucas.meyer@demo.learnix.test`, `chloe.bennett@demo.learnix.test`, `omar.haddad@demo.learnix.test`, `hannah.kim@demo.learnix.test`, `mateo.silva@demo.learnix.test`, `zoe.papadopoulos@demo.learnix.test`, `daniel.rossi@demo.learnix.test`, `priya.nair@demo.learnix.test`, `samuel.wright@demo.learnix.test`, `nora.lindqvist@demo.learnix.test`, `tariq.alsayed@demo.learnix.test`, `claire.dubois@demo.learnix.test`, `isaac.goldstein@demo.learnix.test`, `leila.farouk@demo.learnix.test`, `benjamin.cho@demo.learnix.test`, `grace.oconnor@demo.learnix.test`, `viktor.novak@demo.learnix.test`, `elena.petrova@demo.learnix.test`, `julian.morales@demo.learnix.test`, `avery.thompson@demo.learnix.test`, `sora.watanabe@demo.learnix.test`, `rachel.green@demo.learnix.test`, `kofi.mensah@demo.learnix.test`, `clara.jensen@demo.learnix.test`

Safety and reruns:

- Demo seeding is blocked unless `NODE_ENV=development`, `DEMO_SEED_ENABLED=true`, and every service `DATABASE_URL` targets its own local database (`learnix_identity`, `learnix_core`, `learnix_media`, `learnix_billing` on `localhost`, `127.0.0.1`, or `postgres`).
- The workflow never resets databases, never deletes rows or Docker volumes, never overwrites existing user passwords/roles/personal data, never calls Stripe or LiveKit, and leaves zero pending background fulfillment or media transcoding jobs.
- `--dry-run` performs zero database or filesystem writes. Rerunning `pnpm db:seed:demo` after a partial failure or completed run skips existing deterministic IDs cleanly; run `pnpm db:seed:verify` anytime for a read-only cross-service integrity check.

## Checks

    pnpm openapi:check
    pnpm typecheck
    pnpm lint
    pnpm test
    pnpm smoke:identity

The smoke:identity command calls the local Nginx gateway and exercises caller-key and Origin rejection, student-only signup, login, access checks, refresh rotation with fixed family expiry, replay revocation, logout, and public denial of internal routes. It creates short-lived synthetic local accounts and removes their rows in a finally cleanup. Run it only against the Compose development database.

## Contracts and operations

- [Architecture](docs/ARCHITECTURE.md)
- [API contract](docs/API_CONTRACT.md)
- [OpenAPI 3.1](docs/openapi.yaml)
- [Database model](docs/DATABASE_SCHEMA.md)
- [JWT authentication](docs/JWT_AUTHENTICATION.md)
- [Nginx gateway](docs/NGINX_GATEWAY.md)
- [Implementation plan](docs/IMPLEMENTATION_PLAN.md)

Run migrations with pnpm db:migrate only after Compose services are up. The command uses prisma migrate deploy against each service's own database and does not reset volumes or migration history.
