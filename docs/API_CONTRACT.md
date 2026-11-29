# REST API contract v1 — implementation baseline

All browser business paths below use `/api/v1` on Next.js BFF; forward via Nginx to owning Express service with same path. Public GET catalog, certificate verification and auth register/login do not require an access JWT. Refresh requires a refresh JWT; other routes require access JWT unless stated. Return JSON `{data: T}` on success, `{error:{code,message,details?,requestId}}` on failure. List `data` contains `{items:T[],page,pageSize,total}`; defaults 1/20, max 100. Dates ISO UTC, IDs UUID, price integer cents. Status codes: 200 read/update, 201 create, 202 queued, 204 logout/delete; 400 invalid, 401 invalid/expired/revoked access or refresh token, 403 denied, 404 missing/not visible, 409 conflict, 422 semantic error, 429 throttled, 502/503 downstream unavailable. No redirect on service requests. Binary/stream and Stripe webhooks are exceptions to JSON envelope. For request fields, `?` denotes optional. Codex must generate OpenAPI + runtime Zod DTOs and fixtures, pin field shapes, and notify UI agent before changes.

## Shared DTOs
- User: `{id,email,name,role,active}`; never password hash.
- Course: `{id,instructorId,instructorName,title,slug,description,thumbnailUrl,priceCents,currency,status,sectionCount,lessonCount}`. Course detail additionally `sections:[{id,title,position,lessons:[{id,title,position,kind,required,mediaAssetId,body?}]}]`. Hide body and mediaAssetId for users without access; instructor preview own course. All list items use the summary.
- Enrollment: `{id,userId,courseId,source,enrolledAt,progressPercent,completedLessons,totalLessons,passedRequiredQuizzes,totalRequiredQuizzes,certificateEligible}`.
- Quiz student: `{id,courseId,title,passPercent,required,questions:[{id,text,position,points,options:[{id,text}]}]}`. Instructor authoring additionally `isCorrect` per option.
- Asset: `{id,lessonId,courseId,status,mimeType,sizeBytes,durationSeconds,errorCode}`.
- LiveClass: `{id,courseId,title,startsAt,endsAt,status}`.
- Order: `{id,courseId,amountCents,currency,status,fulfillmentStatus,createdAt}`.
- Certificate: `{id,courseId,studentName,courseTitle,verificationCode,issuedAt}`.

## Identity endpoints
| Method/path (relative to /api/v1) | Input / result | Access |
|---|---|---|
| POST /auth/register | `{name,email,password}` → User; no auto-login | Public, STUDENT only |
| POST /auth/login | `{email,password}` → browser User; Identity returns server-only token envelope to BFF, which sets cookies | Public |
| POST /auth/refresh | browser `{}`; BFF forwards `{refreshToken}` from cookie to Identity → rotated token envelope; browser User | Valid refresh JWT |
| GET /auth/me | → User | Access JWT |
| POST /auth/logout | browser `{}`; BFF sends available credentials to Identity; revoke family and clear cookies → 204; 503 if revocation unconfirmed | Access/refresh or missing cookie |
| GET /admin/users | → User list | Admin |
| PATCH /admin/users/:id | `{role?,active?}` → User; protect last admin, revoke changed user sessions | Admin |
| GET /admin/identity-analytics | → `{users,activeInstructors}` | Admin |

Server-only login/refresh response `data:{user,accessToken,refreshToken,accessExpiresAt,refreshExpiresAt}`; BFF strips tokens and sets cookies. `ACCESS_TOKEN_EXPIRED` is emitted before any business mutation; `REFRESH_REUSED` revokes family. See JWT_AUTHENTICATION.md.

## Core endpoints
| Method/path (relative to /api/v1) | Input / result | Access |
|---|---|---|
| GET /courses | query `page,pageSize,q?` → Course list | Public published only |
| GET /courses/:courseId | → Course detail (filtered content) | Public published or owner/admin |
| GET /instructor/courses | → Course list | Instructor own |
| POST /courses | `{title,description,priceCents,thumbnailUrl?}` → Course | Instructor |
| PATCH /courses/:courseId | allowed metadata fields → Course | Owner |
| POST /courses/:courseId/publish | `{}` → Course; ready videos and valid quizzes | Owner |
| POST /courses/:courseId/sections | `{title,position}` → Section | Owner |
| PATCH /sections/:sectionId | `{title?,position?}` → Section | Owner |
| DELETE /sections/:sectionId | 204 if empty/unpublished and unused | Owner |
| POST /sections/:sectionId/lessons | `{title,position,kind,body?,required?}` → Lesson | Owner |
| PATCH /lessons/:lessonId | `{title?,position?,body?,required?,mediaAssetId?}` → Lesson; verify asset ownership | Owner |
| DELETE /lessons/:lessonId | 204 if unused and draft | Owner |
| POST /courses/:courseId/enroll | `{}` → Enrollment; price must be zero | Student |
| GET /me/enrollments | → Enrollment list | Student own |
| GET /courses/:courseId/learning | → `{course:CourseDetail,enrollment:Enrollment|null,quizzes:QuizSummary[],completedLessonIds:string[]}` | Enrolled student or owner preview |
| PUT /lessons/:lessonId/progress | `{completed:true}` → Enrollment | Enrolled student |
| GET /courses/:courseId/quizzes | → list `{id,courseId,title,passPercent,required}` | Enrolled or owner |
| POST /courses/:courseId/quizzes | `{title,passPercent?,required?,questions:[{text,position,points,options:[{text,isCorrect}]}]}` → Quiz authoring | Owner |
| PUT /quizzes/:quizId | same complete quiz body → Quiz authoring | Owner, unused draft |
| GET /quizzes/:quizId | → Quiz student/author version by access | Enrolled or owner |
| POST /quizzes/:quizId/attempts | `{clientAttemptId,answers:[{questionId,optionId}]}` → `{id,scorePoints,maxPoints,percent,passed,submittedAt}` | Enrolled student |
| GET /quizzes/:quizId/attempts | → own attempt list | Enrolled student |
| GET /courses/:courseId/live-classes | → LiveClass list | Enrolled or owner |
| POST /courses/:courseId/live-classes | `{title,startsAt,endsAt}` → LiveClass | Owner |
| POST /live-classes/:classId/token | `{}` → `{serverUrl,token,expiresAt}` | Enrolled or owner during join window |
| POST /live-classes/:classId/end | `{}` → LiveClass | Owner |
| POST /courses/:courseId/certificate | `{}` → Certificate or existing record | Eligible student |
| GET /me/certificates | → Certificate list | Student own |
| GET /certificates/:id/pdf | application/pdf download | Certificate owner/admin |
| GET /certificates/verify/:code | → `{valid:true,courseTitle,issuedAt}`; no private email | Public |
| GET /instructor/analytics | → `{courseCount,studentCount,completionCount,courseStats:[{courseId,title,enrollments,completions}]}` | Instructor own |
| GET /admin/courses | → Course list all statuses | Admin |
| POST /admin/courses/:id/unpublish | `{}` → Course | Admin |
| GET /admin/analytics | → `{courses,enrollments}` | Admin |

## Media endpoints
| Method/path | Input / result | Access |
|---|---|---|
| POST /media/uploads | `{lessonId,mimeType,sizeBytes}` → `{asset:Asset,uploadUrl,method:"PUT",headers,expiresAt}` | Instructor owner verified by Core |
| POST /media/uploads/:assetId/complete | `{}` → Asset, 202 | Owner, confirms stored object then queues |
| GET /media/assets/:assetId | → Asset | Owner, authorized enrolled student or admin (metadata only) |
| GET /media/assets/:assetId/playback | → `{manifestUrl,expiresAt}` | Enrolled student or owner preview |
| GET /media/assets/:assetId/manifest | authenticated or scoped playback token → rewritten m3u8 | Same access; short expiry |

Local direct-only endpoints on Media: `PUT /local/uploads/:uploadId` bearer scoped token, raw bytes; `GET /local/stream/:assetId/:segment` short-lived signed token, no directory traversal. No unrestricted local static files. Cloud mode presigned S3 PUT + CloudFront signed segment URLs. BFF must not proxy source uploads or segment bytes in cloud mode. Use Node runtime streaming for manifest; never forward cookies to external origins.

## Billing endpoints
| Method/path | Input / result | Access |
|---|---|---|
| POST /billing/checkout | `{courseId,clientRequestId}` → `{orderId,checkoutUrl}` | Student, server validates price/not enrolled |
| GET /billing/orders/:id | → Order | Student own/admin |
| GET /billing/orders | → Order list | Student own |
| GET /billing/instructor/earnings | → `{currency,grossCents,netCents,series:[{date,netCents}],items:[{id,courseId,amountCents,netCents,createdAt}]}` paginated items via page/pageSize | Instructor own |
| GET /billing/admin/orders | → Order list all | Admin |
| POST /webhooks/stripe | raw Stripe bytes + signature → 2xx on durable receipt | Stripe, public Nginx endpoint forwarded to Billing; no session |

## Internal REST (not browser routable)
Prefix `/internal/v1`; authenticate caller with dedicated `X-Service-Id` + `X-Service-Key` over TLS in cloud; allowlist callers per route. BFF forwards access JWT via Nginx using `Authorization: Bearer`; never forward user-supplied service headers. No admin impersonation. Identity resolves current user and session; other services enforce domain ownership. Internal requests use private DNS; Nginx denies internal routes.
| Owner/method/path | Body → result | Caller |
|---|---|---|
| Identity POST /sessions/introspect | `{accessToken}` → `{active,user:User|null}`; current role, no stale session | Core, Media, Billing |
| Identity POST /users/resolve | `{userIds:UUID[]}` (max 100) → `{items:[{id,name,active}]}` no private email | Core, Media, Billing |
| Core GET /lessons/:lessonId/access?userId=… | → `{lessonId,courseId,instructorId,canManage,canLearn,mediaAssetId}` | Media |
| Core GET /courses/:courseId/purchase?userId=… | → `{courseId,instructorId,title,priceCents,currency,published,alreadyEnrolled}` | Billing |
| Core POST /enrollments/grant | `{orderId,userId,courseId}` → `{enrollmentId}` | Billing |
| Media GET /assets/:id/internal-status | → `{assetId,lessonId,courseId,instructorId,status}` | Core |

## Operational endpoints
`GET /health/live` process liveness; `GET /health/ready` own DB + required Redis readiness (503 on dependency failure); no secret or config dump. Worker heartbeat/log job counts; no public job dashboards. All request IDs forwarded. Use actual machine-readable contracts and frontend fixture types generated from this baseline; do not hardcode inconsistent route names.
