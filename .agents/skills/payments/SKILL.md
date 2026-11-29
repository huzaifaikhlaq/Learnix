---
name: payments
description: Implement Stripe test Checkout, webhook verification, orders, earnings and durable enrollment fulfillment.
---
# Payments

Read PAYMENTS, DATABASE_SCHEMA and SECURITY. Source price server-side; create idempotent order/session. Verify raw signed webhook; atomically persist dedup, payment, ledger and fulfillment. Lease/retry task and grant Core idempotently. Never trust redirect, no real payout. Test duplicates, tampering and outage recovery; report actual test checkout status.

## Completion
Report files changed, commands run, actual results, blockers and any contract deviations. Respect AGENTS.md file ownership. Use official SDK documentation when a version-specific API is uncertain.
