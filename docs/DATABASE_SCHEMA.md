# Database model specification

Use UUID IDs, UTC timestamps, integer cents and explicit enum values. IDs generated server-side. All tables have createdAt/updatedAt where mutable; immutable ledgers/attempts record createdAt. Prefer archive/unpublish rather than destructive deletion. Use service-local Prisma migrations and seed scripts. These are models/constraints to implement, not generated Prisma code.

## Identity (learnix_identity)
| Model | Fields and invariants |
|---|---|
| User | id, normalized unique email, passwordHash, name, role STUDENT/INSTRUCTOR/ADMIN, active boolean |
| AuthSession | id, userId FK, expiresAt, revokedAt nullable, createdAt; index userId/expiresAt; absolute family expiry |
| RefreshToken | id (JWT jti), sessionId FK, tokenHash unique, expiresAt, usedAt nullable, revokedAt nullable, replacedById nullable unique self-reference; index sessionId/expiry; one unused unrevoked token per session via SQL partial unique index |

## Core (learnix_core)
| Model | Fields and invariants |
|---|---|
| Course | id, instructorId external Identity UUID, title, slug unique, description, thumbnailUrl nullable, priceCents >=0, currency USD, status DRAFT/PUBLISHED/ARCHIVED; index status/instructorId |
| Section | id, courseId FK, title, position; unique(courseId,position) |
| Lesson | id, sectionId FK, title, position, kind VIDEO/TEXT, body nullable, mediaAssetId nullable external ID, required default true; unique(sectionId,position) |
| Enrollment | id, userId external Identity UUID, courseId FK, source FREE/PAID, billingOrderId nullable unique, enrolledAt; unique(userId,courseId) |
| LessonProgress | id, enrollmentId FK, lessonId FK, completedAt nullable; unique(enrollmentId,lessonId) |
| Quiz | id, courseId FK, title, passPercent 0–100 (default 70), required default true |
| Question | id, quizId FK, text, position, points positive, unique(quizId,position) |
| Option | id, questionId FK, text, isCorrect bool; exactly one correct option per question enforced in transactional authoring |
| QuizAttempt | id, quizId FK, enrollmentId FK, scorePoints, maxPoints, percent, passed, submittedAt; unique(enrollmentId,quizId,clientAttemptId); immutable |
| QuizAnswer | id, attemptId FK, questionId FK, selectedOptionId FK, awardedPoints; unique(attemptId,questionId) |
| LiveClass | id, courseId FK, title, startsAt, endsAt, roomName unique, status SCHEDULED/ENDED/CANCELED; endsAt > startsAt |
| Certificate | id, enrollmentId unique FK, verificationCode unique, studentName, courseTitle, issuedAt; immutable snapshot |

## Media (learnix_media)
| Model | Fields and invariants |
|---|---|
| VideoAsset | id, lessonId external UUID, instructorId external UUID, courseId external UUID, sourceKey unique, status AWAITING_UPLOAD/QUEUED/PROCESSING/READY/FAILED, mimeType, sizeBytes, durationSeconds nullable, hlsPrefix nullable, errorCode nullable; indexes lessonId/status |
| UploadSession | id, assetId FK, expiresAt, completedAt nullable, uploadTokenHash nullable (local only); one active upload per asset |
| ProcessingJob | id, assetId FK, jobKey unique, status PENDING/QUEUED/PROCESSING/SUCCEEDED/FAILED, attempts, lastError nullable; index status |

## Billing (learnix_billing)
| Model | Fields and invariants |
|---|---|
| Order | id, userId/courseId/instructorId external UUID, amountCents, currency, status PENDING/PAID/EXPIRED/FAILED, checkoutSessionId unique nullable, clientRequestId; unique(userId,clientRequestId) |
| Payment | id, orderId unique FK, stripePaymentIntentId unique, amountCents, currency, paidAt |
| InstructorEarning | id, paymentId unique FK, instructorId external UUID, grossCents, platformFeeCents, netCents, currency; index instructorId/createdAt |
| WebhookEvent | id, providerEventId unique, type, status PROCESSED/IGNORED, createdAt; do not persist unnecessary PII |
| FulfillmentTask | id, orderId unique FK, status PENDING/PROCESSING/DONE, attempts, nextAttemptAt, leaseUntil nullable, lastError nullable; index status/nextAttemptAt |

## Integrity rules
- Identity owns all accounts and roles. Core stores external identity UUIDs only; resolve display names via Identity batch API and snapshot certificate names at issuance. Never copy password hashes or join Identity tables. Role changes and suspension revoke affected sessions; protect last admin under a serialized transaction.
- Rotate refresh tokens transactionally under session row lock, revoke entire session on replay and commit revocation before returning 401. Keep consumed token hashes until family expires. No raw token storage.
- Paid enrollments cannot be created through public free-enroll endpoints. Grant only from authenticated Billing internal route; transaction/upsert by user/course, return existing record if already granted. Same order replay never duplicates enrollment; reject order associated with conflicting user/course.
- Prevent concurrent active checkouts for same user/course by transaction/partial unique index (PENDING and PAID); expire stale pending orders only after Stripe status confirms expiration. Avoid accepting multiple payments for same course; surface conflicting payment for manual reconciliation if provider race occurs.
- Lesson progress requires enrollment and course membership; published content changes after enrollment limited to metadata in MVP so completion denominator remains stable. Block required curriculum edits after enrollment (or implement explicit versioning later).
- Quiz submission validates option belongs to question, complete set of questions, no duplicate IDs, computes points server-side; certificate gate requires all required lessons + each required quiz passed at least once.
- A media asset must correspond to its lesson, course and instructor; READY only after manifest and segments uploaded. Replacing a lesson asset requires Core ownership validation and explicit attach call. No arbitrary storage keys from users.
- SQL check constraints/partial unique indexes not expressible in Prisma must be included in SQL migrations. Use transaction isolation/unique constraints for races, not only application checks.
