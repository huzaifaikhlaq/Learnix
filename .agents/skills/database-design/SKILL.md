---
name: database-design
description: Create or review Prisma schemas, migrations, seeds, indexes and cross-service data boundaries.
---
# Database Design

Read DATABASE_SCHEMA and decisions. Use service-owned client and DB credentials; UUID external IDs are not foreign keys. Implement constraints and migrations, including SQL partial indexes when required. Use transactional/idempotent writes. Test migration on isolated DB; do not reset persistent data. Verify no secrets or production seed defaults.

## Completion
Report files changed, commands run, actual results, blockers and any contract deviations. Respect AGENTS.md file ownership. Use official SDK documentation when a version-specific API is uncertain.
