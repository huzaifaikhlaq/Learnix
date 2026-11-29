# Phase 0 and Identity verification

**Run date:** 2026-11-29 (local development stack)  
**Environment:** Windows PowerShell, local `.env`, Docker Compose network, `NODE_ENV=development`. No cloud services, provider credentials, or paid resources were used.

## Tool versions

- Node.js: `v22.16.0`
- pnpm: `11.22.0`
- Docker Engine: `29.8.0`
- Docker Compose: `v5.5.1`
- Prisma CLI/client: `6.19.3`
- Vitest: `5.1.2`

## Final verification

| Command/check | Result |
| --- | --- |
| `pnpm typecheck` | PASS — Identity, Core, Media, and Billing strict TypeScript checks completed. |
| `pnpm build` | PASS — generated four Prisma clients and built all six `@learnix/*` workspace packages. |
| `pnpm lint` | PASS — ESLint completed with no reported errors. |
| `pnpm test` | PASS — 3 test files, 8 tests passed, 0 failed, 0 skipped (4 contracts, 4 Identity token tests). |
| `pnpm openapi:check` | PASS — OpenAPI 3.1 parsed; 55 paths checked. |
| `docker compose config --quiet` | PASS. |
| `docker compose --parallel 1 build` | PASS — built separate Identity, Core, Media, and Billing images from the shared dependency stage. |
| `docker compose up -d` | PASS — PostgreSQL, Redis, all four services, and Nginx reported healthy. Nginx is bound to `127.0.0.1:8080`; database, Redis, and service ports are not published. |
| `pnpm db:migrate` | PASS — applied one initial migration to each of the four databases. A second run reported no pending migrations for all four. |
| `docker compose exec -T nginx nginx -t` | PASS — Nginx configuration syntax is valid. |
| `pnpm smoke:identity` | PASS — BFF caller key rejection, Origin rejection, normalized student-only signup, duplicate signup, login, access-token check and type rejection, refresh rotation with fixed expiry, replay revocation, logout, and internal-path denial. Synthetic users are removed in `finally`. |
| Database privilege query | PASS — each service role has `CONNECT` only to its own database; all 12 cross-database role checks returned false. Database owners match the corresponding service roles. |
| `git diff --check` | PASS after removing a trailing blank line from `Dockerfile`. Git emitted only its configured LF-to-CRLF conversion notices. |

The privilege query returned:

```text
learnix_billing:billing_user:false:false:false:true
learnix_core:core_user:false:true:false:false
learnix_identity:identity_user:true:false:false:false
learnix_media:media_user:false:false:true:false
```

Columns are database, owner, then `identity_user`, `core_user`, `media_user`, and `billing_user` CONNECT privileges.

## Resolved findings during verification

- The first Nginx container start failed because timeout directives were declared both in the shared include and at a route. Defaults now live at server scope so Media upload locations can override them; the final `nginx -t` and health check pass.
- Initial refresh smoke requests returned `500 INTERNAL_ERROR`. The refresh table has both a replacement foreign key and a partial unique index for one active token per session. Rotation now marks the old token used, inserts the replacement, then links the rows inside the session-locked transaction. The final rotation/replay smoke passes.
- The root build initially selected its own recursive script and repeated package builds. The workspace selector now targets only `@learnix/*`; the final `pnpm build` completed once without that recursion.

## Scope not exercised

- `pnpm db:seed` was not run; no initial administrator credential was configured or created.
- No frontend/BFF pages or browser tests were run; `apps/web` belongs to Antigravity and is not part of this implementation.
- Core, Media, and Billing are health-checked service scaffolds; their business routes and workers belong to later implementation phases.
- Stripe, LiveKit, S3/CloudFront, external email, cloud provisioning, and production deployment were not configured or exercised.
