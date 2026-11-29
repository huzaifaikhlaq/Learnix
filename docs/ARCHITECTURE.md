# Learnix V2 architecture — supersedes V1

Hybrid: separate Identity, Media and Billing microservices plus modular Core LMS. Next.js App Router provides UI, route handlers and presentation orchestration (BFF); Nginx is the service API gateway. Node.js/Express/TypeScript is the implementation default for all four domain services. Next.js does not access Prisma or own domain data. All service URLs are private configuration.

```mermaid
flowchart TD
  U[Browser] --> W[Next.js UI and BFF]
  W --> G[Nginx API Gateway]
  G --> I[Identity :8000]
  G --> C[Core LMS :8001]
  G --> M[Media :8002]
  G --> B[Billing :8003]
  I --> ID[(learnix_identity)]
  C --> CD[(learnix_core)]
  M --> MD[(learnix_media)]
  B --> BD[(learnix_billing)]
  C -->|REST active user check| I
  M -->|REST active user check| I
  B -->|REST active user check| I
  M -->|REST lesson access| C
  B -->|REST purchase facts| C
  C -->|REST readiness| M
  M --> R[(Redis / BullMQ)]
  R --> MW[Media worker / FFmpeg]
  MW --> MD
  MW --> S[Private S3]
  M --> S
  U -->|presigned PUT| S
  S --> CF[CloudFront]
  CF --> U
  C --> LK[LiveKit token API]
  U <-->|WebRTC and chat| LK
  B --> ST[Stripe Checkout]
  ST -->|signed webhook| G
  B --> BW[Billing fulfillment poller]
  BW -->|idempotent grant| C
```

Four PostgreSQL databases on one instance, independent owners/credentials/migrations. Workers own only their parent service's data. Redis is used for BullMQ, throttles and optional caching; never the authoritative identity/payment/enrollment store. Use noeviction for queue Redis, persistence and key namespaces. External IDs are UUIDs, not cross-database FKs. REST calls use bounded timeouts, request IDs and retry only safe/idempotent requests. Internal service-to-service calls use private DNS and per-caller credentials, not public gateway routes. Identity never depends on Core; Core's readiness call to Media cannot call back into Core.

## Monorepo target
```
apps/web/                  Next.js UI + route handlers
services/identity/         Express + Prisma: auth, roles, users, refresh lifecycle
services/core/             Express + Prisma: catalog, learning, live, certificates, academic analytics
services/media/            Express + Prisma: assets, upload, playback
services/billing/          Express + Prisma: orders, webhooks, ledger, fulfillment
workers/media-worker/      FFmpeg and BullMQ; media-owned persistence
workers/billing-worker/    durable fulfillment poller; billing-owned persistence
packages/contracts/        Zod DTOs, errors, OpenAPI source/generated types
packages/shared/           logger, service HTTP client, JWT verification helper (no DB)
infra/nginx/               gateway config and route allowlist
infra/postgres/init/       four databases and roles
compose.yaml               local runtime
pnpm-workspace.yaml
.env.example
```
Workers may be separate commands inside parent service for deadline; not additional domain services.

## Key flows
- Auth: browser → Next.js → Nginx → Identity. Identity issues signed access and refresh JWTs; Next.js stores both in HTTP-only cookies. The BFF forwards only the access token and its own caller credential on business calls. Each service validates signature/claims and checks current session/user status with Identity; no client-supplied roles or IDs. Refresh and logout use dedicated Identity routes. See SECURITY.md and JWT_AUTHENTICATION.md.
- Catalog: Core owns instructorId as an external UUID, resolves display names through Identity batch endpoint. Identity owns account moderation and user counts; Next.js combines Identity admin statistics and Core academic statistics if needed.
- Purchase: Billing reads Core price/ownership, creates Stripe Checkout, verifies raw webhook via gateway, commits payment, ledger and fulfillment task atomically; worker grants Core enrollment idempotently.
- Media: Core draft lesson → Media validates Core ownership → upload direct to storage → completion confirms object → durable queue record/BullMQ → FFmpeg → HLS → attach READY asset → entitled playback through short-lived signed links.
- Live: Core schedules class and issues separate LiveKit-specific room JWT; browser connects directly; chat ephemeral. Certificate: Core checks progress and quizzes, resolves student name through Identity, snapshots and generates PDF.

Browser business calls are same-origin Next.js; Nginx routes only explicit service paths. Exceptions: signed Stripe webhook, direct scoped upload, HLS/CDN, LiveKit. Do not proxy media bytes through Vercel. See NGINX_GATEWAY.md for path ownership and DEPLOYMENT.md for cloud network.
