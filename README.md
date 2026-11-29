# Learnix — V2 engineering starter pack

Architecture and implementation specification, not an implemented application. Deadline: 30 November 2026. Extract at the root of a new Learnix repository. Do not overwrite existing files without reviewing differences.

## Start here
1. Read `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/API_CONTRACT.md`, `docs/DATABASE_SCHEMA.md` and `docs/IMPLEMENTATION_PLAN.md`.
2. Open Codex at the repo root; use the foundation prompt in `prompts/CODEX.md`. Commit its scaffold and contract fixtures before starting parallel UI work.
3. Open Antigravity at the same root (ideally separate git worktree); use `prompts/ANTIGRAVITY.md`. Both agents can discover `.agents/skills/`; Antigravity also has a workspace rule.
4. Merge only after checks pass. Run the local demo before spending time on deployment.

| Reference | Purpose |
|---|---|
| docs/PROJECT_REQUIREMENTS.md | Scope and evaluation |
| docs/ARCHITECTURE.md | Ownership, network and runtime |
| docs/DATABASE_SCHEMA.md | Data model and constraints |
| docs/API_CONTRACT.md | Canonical draft endpoint and payload contracts |
| docs/SECURITY.md | JWT, service auth and abuse controls |
| docs/JWT_AUTHENTICATION.md | Access/refresh rotation and revocation |
| docs/NGINX_GATEWAY.md | Routing, public exceptions and isolation |
| docs/VIDEO_PROCESSING.md | Upload, jobs and HLS |
| docs/LIVE_CLASSES.md | LiveKit access and room controls |
| docs/PAYMENTS.md | Stripe and durable fulfillment |
| docs/FRONTEND.md | Routes, workflows, UX |
| docs/DEPLOYMENT.md | Compose, Vercel and credential blockers |
| docs/TESTING.md | Acceptance gates and evidence |
| docs/IMPLEMENTATION_PLAN.md | Sequencing and agent ownership |
| docs/DECISIONS.md | Confirmed vs proposed decisions |

No credentials included. No cloud resources created. No application code, migrations, test results or deployment produced yet. The contract is a human-readable v1 baseline; Codex must generate machine-readable OpenAPI and shared runtime schemas before UI integration.
