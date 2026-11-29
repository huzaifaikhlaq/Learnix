---
trigger: always_on
---
# Learnix workspace rule
Follow repository `AGENTS.md`. When acting as frontend agent, edit only `apps/web/`. Read `docs/API_CONTRACT.md` and generated OpenAPI before binding any network call. Use server-only BFF route handlers through Nginx and HTTP-only JWT cookies; do not bypass them for business APIs. Direct uploads, CDN playback and LiveKit media connections are intentional exceptions. Do not fabricate API responses or alter service schemas. Report any contract conflicts and test results. Use the relevant `.agents/skills/` workflow.
