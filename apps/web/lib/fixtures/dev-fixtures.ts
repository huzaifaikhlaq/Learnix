import type {
  AdminCoreAnalytics,
  Certificate,
  Course,
  CourseDetail,
  Enrollment,
  InstructorAnalytics,
  InstructorEarnings,
  LearningState,
  LiveClass,
  Order,
  Paginated,
  QuizStudent,
  QuizSummary,
} from '@/types/api';

export const isDevFixturesAllowed = process.env.NODE_ENV !== 'production';

export const devCoursesFixture: Course[] = [
  {
    id: 'c1111111-1111-4111-8111-111111111111',
    instructorId: 'i1111111-1111-4111-8111-111111111111',
    instructorName: 'Dr. Clara Hendricks',
    title: 'Introduction to Web Development',
    slug: 'introduction-to-web-development',
    description:
      'Build semantic HTML documents, modern CSS Grid and Flexbox layouts, and accessible interactive interfaces from first principles.',
    thumbnailUrl: null,
    priceCents: 4900,
    currency: 'USD',
    status: 'PUBLISHED',
    sectionCount: 2,
    lessonCount: 4,
  },
  {
    id: 'c2222222-2222-4222-8222-222222222222',
    instructorId: 'i2222222-2222-4222-8222-222222222222',
    instructorName: 'Nadia Al-Mansoor',
    title: 'Business Communication',
    slug: 'business-communication',
    description:
      'Write clear executive briefs, structure persuasive presentations, and lead structured academic or technical reviews.',
    thumbnailUrl: null,
    priceCents: 0,
    currency: 'USD',
    status: 'PUBLISHED',
    sectionCount: 2,
    lessonCount: 3,
  },
  {
    id: 'c3333333-3333-4333-8333-333333333333',
    instructorId: 'i3333333-3333-4333-8333-333333333333',
    instructorName: 'Prof. David Okafor',
    title: 'Introduction to Python',
    slug: 'introduction-to-python',
    description:
      'Learn core programming logic, data structures, file handling, and disciplined problem solving.',
    thumbnailUrl: null,
    priceCents: 5900,
    currency: 'USD',
    status: 'PUBLISHED',
    sectionCount: 2,
    lessonCount: 4,
  },
];

export const devCourseDetailFixture: CourseDetail = {
  ...devCoursesFixture[0]!,
  sections: [
    {
      id: 's1111111-1111-4111-8111-111111111111',
      title: 'Section 1: Foundations of Semantic HTML',
      position: 1,
      lessons: [
        {
          id: 'l1111111-1111-4111-8111-111111111111',
          title: '1.1 Document structure and landmarks',
          position: 1,
          kind: 'TEXT',
          required: true,
          mediaAssetId: null,
          body: 'Semantic landmarks (`header`, `nav`, `main`, `footer`) give browsers and assistive technologies a reliable document outline. Always maintain a single `main` landmark and logical heading hierarchy.',
        },
        {
          id: 'l1111111-1111-4111-8111-111111111112',
          title: '1.2 Accessible forms and labels',
          position: 2,
          kind: 'TEXT',
          required: true,
          mediaAssetId: null,
          body: 'Every form control requires an explicit label association and clear validation feedback using `aria-invalid` and `aria-describedby`.',
        },
      ],
    },
    {
      id: 's2222222-2222-4222-8222-222222222222',
      title: 'Section 2: Modern CSS Layout & Grid',
      position: 2,
      lessons: [
        {
          id: 'l2222222-2222-4222-8222-222222222221',
          title: '2.1 Responsive Grid tracks and subgrid',
          position: 1,
          kind: 'TEXT',
          required: true,
          mediaAssetId: null,
          body: 'Combine `minmax(260px, 1fr)` with `auto-fit` or explicit 12-column desktop breakpoints to create editorial layouts without horizontal overflow.',
        },
      ],
    },
  ],
};

export const devEnrollmentsFixture: Paginated<Enrollment> = {
  items: [
    {
      id: 'e1111111-1111-4111-8111-111111111111',
      userId: 'u1111111-1111-4111-8111-111111111111',
      courseId: devCoursesFixture[0]!.id,
      source: 'PAID',
      enrolledAt: '2026-11-20T10:00:00.000Z',
      progressPercent: 50,
      completedLessons: 1,
      totalLessons: 3,
      passedRequiredQuizzes: 0,
      totalRequiredQuizzes: 1,
      certificateEligible: false,
    },
  ],
  page: 1,
  pageSize: 20,
  total: 1,
};

export const devQuizSummaryFixture: QuizSummary[] = [
  {
    id: 'q1111111-1111-4111-8111-111111111111',
    courseId: devCoursesFixture[0]!.id,
    title: 'Module 1 Quiz: Semantic Markup',
    passPercent: 70,
    required: true,
  },
];

export const devQuizStudentFixture: QuizStudent = {
  id: 'q1111111-1111-4111-8111-111111111111',
  courseId: devCoursesFixture[0]!.id,
  title: 'Module 1 Quiz: Semantic Markup',
  passPercent: 70,
  required: true,
  questions: [
    {
      id: 'qq111111-1111-4111-8111-111111111111',
      text: 'Which HTML element defines the primary content landmark of a page?',
      position: 1,
      points: 10,
      options: [
        { id: 'qo111111-1111-4111-8111-111111111111', text: '<main>' },
        { id: 'qo111111-1111-4111-8111-111111111112', text: '<section>' },
        { id: 'qo111111-1111-4111-8111-111111111113', text: '<article>' },
      ],
    },
  ],
};

export const devLearningStateFixture: LearningState = {
  course: devCourseDetailFixture,
  enrollment: devEnrollmentsFixture.items[0]!,
  quizzes: devQuizSummaryFixture,
  completedLessonIds: ['l1111111-1111-4111-8111-111111111111'],
};

export const devLiveClassesFixture: LiveClass[] = [
  {
    id: 'v1111111-1111-4111-8111-111111111111',
    courseId: devCoursesFixture[0]!.id,
    title: 'Live Workshop: Accessible Grid Systems',
    startsAt: '2026-12-02T14:00:00.000Z',
    endsAt: '2026-12-02T15:00:00.000Z',
    status: 'SCHEDULED',
  },
];

export const devCertificatesFixture: Certificate[] = [
  {
    id: 'x1111111-1111-4111-8111-111111111111',
    courseId: devCoursesFixture[1]!.id,
    studentName: 'Example Student',
    courseTitle: 'Business Communication',
    verificationCode: 'LRX-2026-04189',
    issuedAt: '2026-11-18T12:00:00.000Z',
  },
];

export const devOrdersFixture: Paginated<Order> = {
  items: [
    {
      id: 'o1111111-1111-4111-8111-111111111111',
      courseId: devCoursesFixture[0]!.id,
      amountCents: 4900,
      currency: 'USD',
      status: 'PAID',
      fulfillmentStatus: 'DONE',
      createdAt: '2026-11-20T09:58:00.000Z',
    },
  ],
  page: 1,
  pageSize: 20,
  total: 1,
};

export const devInstructorAnalyticsFixture: InstructorAnalytics = {
  courseCount: 2,
  studentCount: 142,
  completionCount: 68,
  courseStats: [
    {
      courseId: devCoursesFixture[0]!.id,
      title: 'Introduction to Web Development',
      enrollments: 95,
      completions: 41,
    },
    {
      courseId: devCoursesFixture[1]!.id,
      title: 'Business Communication',
      enrollments: 47,
      completions: 27,
    },
  ],
};

export const devInstructorEarningsFixture: InstructorEarnings = {
  currency: 'USD',
  grossCents: 465500,
  netCents: 372400,
  series: [
    { date: '2026-11-24', netCents: 39200 },
    { date: '2026-11-25', netCents: 78400 },
    { date: '2026-11-26', netCents: 58800 },
    { date: '2026-11-27', netCents: 98000 },
    { date: '2026-11-28', netCents: 58800 },
    { date: '2026-11-29', netCents: 39200 },
  ],
  items: [
    {
      id: 'e1111111-1111-4111-8111-111111111119',
      courseId: devCoursesFixture[0]!.id,
      amountCents: 4900,
      netCents: 3920,
      createdAt: '2026-11-29T10:15:00.000Z',
    },
  ],
  page: 1,
  pageSize: 20,
  total: 1,
};

export const devAdminCoreAnalyticsFixture: AdminCoreAnalytics = {
  courses: 3,
  enrollments: 142,
};
