# Requirements and scope

Assignment: full online school, 3 roles, courses, video, live classes with chat, quizzes, certificates, instructor earnings and test payments. Required evidence: working deployed or recorded demo, clean GitHub repository and setup, architecture/data/API documentation, actual test results and relevant measurements, ten-minute presentation and individual reflection.

| Role | Required journey |
|---|---|
| Student | Signup/login → browse published courses → free enroll or test checkout → HLS lesson → quiz → progress → PDF certificate; join scheduled class and chat. |
| Instructor | Create draft → add sections/lessons → upload video → wait for ready → add quiz → publish → schedule live class → view earnings. |
| Admin | View users/courses/orders; promote student to instructor or suspend access; unpublish inappropriate course. |

## Scope control
No marketplace subscriptions, social features, AI tutor, DRM, recording, external payouts, multi-tenancy, advanced recommendations, SCORM, custom WebRTC signaling or sophisticated adaptive bitrate ladder in first day. Keep API errors and accessibility real. Avoid prebuilt demo data masquerading as current database results. Provide an explicit local seed command; never auto-seed production admin credentials.

Success: independent service DBs, authenticated user-scoped actions, genuine video conversion, correct quiz scoring, issued PDF, validated test payment with replay protection, two-browser LiveKit join/chat when configured. CloudFront and LiveKit must be marked unverified if credentials are missing. Local filesystem fallback does not meet cloud delivery milestone by itself.
