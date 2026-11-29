# One-day implementation sequence

Suggested 8–12 focused working hours depending on actual deadline time; checkpoints not promises. If less time, cut polish and cloud before required local demo. Do not allow agents to endlessly plan or rewrite. Each milestone requires observable verification.

| Phase | Codex | Antigravity | Gate |
|---|---|---|---|
| 0 (30–45 min) | scaffold workspace, contracts/OpenAPI + fixtures, DB init and env, four Express health endpoints and Nginx allowlist | wait for scaffold commit; plan routes and components without shared writes | clean install, Compose infrastructure healthy, contract agreed |
| 1 (90 min) | Identity schema/migrations, JWT rotation/RBAC, then Core schema, course CRUD and enrollments | app shell, auth/BFF, public catalog, course editor | real login/refresh/logout via gateway, create/publish text course/free enroll |
| 2 (90 min) | Core progress/quizzes/certificates, Media API/worker real local HLS | learning player, quiz, certificate, upload UI | complete free course with real MP4, score and PDF |
| 3 (90 min) | Stripe test checkout/webhook/ledger/fulfillment and LiveKit token endpoints | checkout/status, earnings, live room and admin | Stripe test payment and room when configured; explicit failures otherwise |
| 4 (60–90 min) | integration tests, JWT/gateway negative cases, migrations, health | UI integration, role and error smoke, accessibility | both builds/typechecks and local demo |
| 5 (remaining) | optional cloud hosting/AWS integration and deployment docs | Vercel UI deployment if owner approves, screenshots | actual HTTPS end-to-end or recorded local demo |
| Final (reserve 45–60 min) | collect evidence and clean repo | demo walkthrough/presentation | README, results, diagram, reflection, submission |

## Parallel work protocol
1. Owner extracts docs and initializes git. Codex foundation commit first; owner reviews before UI agent uses contract. Use separate worktrees/branches if possible; otherwise distinct folders, only one agent updates root lockfile. No force-push.
2. Antigravity implements UI against agreed fixtures then real API; no fake data in production. Codex reports endpoint availability, contract changes in a short shared update. Owner approves change and rebases/merges.
3. Prioritize vertical slices; no unnecessary dependencies. Billing poller and Media worker are separate start commands of owning service. Do not deploy or create paid resources without permission.
4. If blockers: missing AWS → real local HLS (not CloudFront milestone); missing LiveKit → scheduling and clear disabled join; missing Stripe webhook config → test checkout only labelled incomplete. If time runs short, keep tested local demo rather than broken cloud deployment. Report unverified parts in README/test results.

Done means application code runs, actual data persists, permissions enforced, checks recorded, no fake results, and clear setup instructions. A documentation pack alone is not completion.
