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
