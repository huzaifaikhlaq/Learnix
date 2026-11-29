import type { User, Course, Asset, LiveClass, Order, Certificate } from './index.js';

export const userFixture: User = {
  id: 'f2222222-2222-4222-8222-222222222222',
  email: 'student@example.invalid',
  name: 'Example Student',
  role: 'STUDENT',
  active: true,
};

export const courseFixture: Course = {
  id: 'c2222222-2222-4222-8222-222222222222',
  instructorId: 'i2222222-2222-4222-8222-222222222222',
  instructorName: 'Example Instructor',
  title: 'Example Course',
  slug: 'example-course',
  description: 'A synthetic contract fixture.',
  thumbnailUrl: null,
  priceCents: 0,
  currency: 'USD',
  status: 'PUBLISHED',
  sectionCount: 0,
  lessonCount: 0,
};

export const assetFixture: Asset = {
  id: 'a2222222-2222-4222-8222-222222222222',
  lessonId: 'l2222222-2222-4222-8222-222222222222',
  courseId: courseFixture.id,
  status: 'AWAITING_UPLOAD',
  mimeType: 'video/mp4',
  sizeBytes: 1024,
  durationSeconds: null,
  errorCode: null,
};

export const liveClassFixture: LiveClass = {
  id: 'v2222222-2222-4222-8222-222222222222',
  courseId: courseFixture.id,
  title: 'Example Class',
  startsAt: '2026-11-29T12:00:00.000Z',
  endsAt: '2026-11-29T13:00:00.000Z',
  status: 'SCHEDULED',
};

export const orderFixture: Order = {
  id: 'o2222222-2222-4222-8222-222222222222',
  courseId: courseFixture.id,
  amountCents: 0,
  currency: 'USD',
  status: 'PENDING',
  fulfillmentStatus: 'PENDING',
  createdAt: '2026-11-29T12:00:00.000Z',
};

export const certificateFixture: Certificate = {
  id: 'x2222222-2222-4222-8222-222222222222',
  courseId: courseFixture.id,
  studentName: 'Example Student',
  courseTitle: 'Example Course',
  verificationCode: 'EXAMPLE-ONLY',
  issuedAt: '2026-11-29T12:00:00.000Z',
};
