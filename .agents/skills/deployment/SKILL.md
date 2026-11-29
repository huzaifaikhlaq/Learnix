---
name: deployment
description: Configure local Docker Compose or prepare approved Vercel and container-host deployment.
---
# Deployment

Read DEPLOYMENT and SECURITY. Keep four DBs and Nginx gateway, persistent Redis/media volumes, healthchecks, migrations, service DNS and per-service env. Vercel web/BFF only by default; Nginx, domain services and continuous workers on container host. Check HTTPS, cloud credentials, Stripe webhook, private S3 and CORS; never provision paid resources without permission. Verify actual endpoints and rollback plan.

## Completion
Report files changed, commands run, actual results, blockers and any contract deviations. Respect AGENTS.md file ownership. Use official SDK documentation when a version-specific API is uncertain.
