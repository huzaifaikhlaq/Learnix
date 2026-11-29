# Test and submission gates

Codex: Vitest for pure logic, Supertest for API integration with isolated DB; real Redis/worker integration for media; Stripe test webhook fixture signed with test secret, plus actual Stripe Checkout smoke if configured. Antigravity: typecheck/build, Playwright or manual browser evidence. Never use production DB in tests. Tests must not rely on external secrets by default; separate external smoke tests.

| Gate | Acceptance criteria |
|---|---|
| Identity | signup STUDENT only; login sets two cookies; signature/type/audience/issuer rejection; expiry, rotation, replay revokes session, logout, suspension/role revocation; fail closed on Identity outage; 403 unauthorized role; CSRF wrong origin blocked |
| Course | instructor creates draft, sections and lessons; publish rejects invalid/unready video; catalog hides draft; unrelated instructor denied |
| Learning | free enrollment idempotent; paid free-enroll denied; progress persisted and scoped; quiz correct answers hidden, invalid options rejected, repeated attempt stable |
| Media | real sample MP4 → worker → valid HLS playlist + segments, READY; unauthorized playback denied; invalid upload and retry visible; no unsafe local path |
| Live | class scheduled; nonenrolled denied; two clients join/chat with real Cloud credentials; missing config clearly errors |
| Certificate | incomplete denied; pass quiz + required lessons yields unique PDF, verify code works; download ownership enforced |
| Billing | tampered amount rejected/ignored safely; signature failure; duplicate events one payment/ledger/grant; Core unavailable then replay succeeds; test checkout completes |
| Admin | user list/moderation; last admin protected; unauthorized access denied |
| Infrastructure | Nginx allowlist routes all four services, blocks internal paths and preserves raw webhook; Compose services healthy; independent DB credentials cannot access other service DB; clean install and migrations; production UI has no mocked success |

Record actual commands, versions, pass/fail/skip counts and logs. Measure real video processing time for a short sample (length, file size, machine), optional API latency p50/p95 only if measured with request count and context. No invented benchmarks. Save `docs/TEST_RESULTS.md` with environment and blockers. Smoke two user profiles. Capture screenshots/video of instructor publish, student playback/quiz/cert, live chat and test payment. Preserve a working commit before optional cloud changes.

Presentation (10 min): 1 min problem, 2 min architecture, 4 min demo, 1 min security/technical challenge, 1 min test evidence, 1 min next steps. Reflection: write what you personally decided, implemented/reviewed, learned, and limitations; disclose AI-assisted development accurately.
