# Nginx API gateway

Local web: http://localhost:3000; gateway: http://localhost:8080 (bind loopback for demo). Next.js container calls `http://nginx:8080`; cloud Next.js on Vercel calls configured HTTPS `GATEWAY_URL`. Only Next.js uses service caller credentials; never embed them in frontend JS. Nginx preserves original `/api/v1/...` paths, Authorization and allowed caller headers from BFF; upstream services verify caller key and user JWT. Do not inject a trusted caller identity for arbitrary incoming traffic. The gateway is not a JWT issuer. Use direct container DNS for `/internal/v1` requests; public gateway denies internal prefixes and unknown paths. No wildcard fallback to Core.

| Gateway path (preserve URI) | Owner |
|---|---|
| `/api/v1/auth/*`, `/api/v1/admin/users` and children, `/api/v1/admin/identity-analytics` | Identity |
| `/api/v1/courses`, `/api/v1/courses/*`, `/api/v1/sections/*`, `/api/v1/lessons/*`, `/api/v1/quizzes/*`, `/api/v1/live-classes/*`, `/api/v1/certificates/*`, `/api/v1/me/enrollments`, `/api/v1/me/certificates`, `/api/v1/instructor/courses`, `/api/v1/instructor/analytics`, `/api/v1/admin/courses` and children, `/api/v1/admin/analytics` | Core |
| `/api/v1/media/*` | Media |
| `/api/v1/billing/*` | Billing |
| exact `/webhooks/stripe` POST | Billing (public signed webhook) |
| `/local/uploads/*`, `/local/stream/*` | Media (local profile only, scoped auth/signature) |
| exact `/health/live` | gateway static liveness; aggregate readiness checked separately |
| `/internal/*`, unlisted paths | deny/404 |

Implement `infra/nginx/default.conf` with explicit location patterns (exact matches and anchored prefixes, correct segment boundaries). `proxy_pass` without URI for paths that must be preserved. Reject malformed paths and test normalized/encoded internal path bypass attempts; upstreams independently restrict paths and caller keys. Business JSON body limit e.g. 1 MiB; local upload location 100 MiB plus bounded streaming timeout; use request buffering off for local upload, bound bytes in Media. Stripe body remains unmodified, preserve Stripe-Signature; do not add JSON middleware before webhook raw handler. Explicit timeouts and `proxy_next_upstream off` on writes; no automatic POST retries. Forward request ID or generate one, trusted forwarded protocol/host only, avoid access log query strings, authorization and signed URLs. TLS at cloud ingress; restrict direct service exposure, use no public database/Redis ports.

## Gateway acceptance
`nginx -t`; health route; all four service routes; invalid caller rejected; invalid JWT rejected; internal path inaccessible even with valid BFF caller key; unsigned webhook rejected; valid signed webhook forwarded unmodified; local upload succeeds with scoped token only; private responses no-store and errors preserved. Verify actual Nginx config, not just documentation.
