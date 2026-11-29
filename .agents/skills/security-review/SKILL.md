---
name: security-review
description: Review authentication, authorization, CSRF, upload, payment and service security.
---
# Security Review

Read SECURITY and architecture. Trace browser→BFF→Nginx→service→Identity; verify access/refresh audience, rotation and replay revocation, check no token leak or open proxy, validate role/ownership and fail closed on dependency failure. Check upload traversal/limits and webhook raw signature/idempotency, secrets and logs. Add negative tests for actual risks. Report severity, reproduction and fixes; do not claim production security.

## Completion
Report files changed, commands run, actual results, blockers and any contract deviations. Respect AGENTS.md file ownership. Use official SDK documentation when a version-specific API is uncertain.
