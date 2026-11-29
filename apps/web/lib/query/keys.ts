export const queryKeys = {
  auth: {
    me: ['auth', 'me'] as const,
  },
  courses: {
    publicList: (params: { page: number; pageSize: number; q?: string }) =>
      ['courses', 'public', params] as const,
    detail: (courseId: string, userId?: string) =>
      ['courses', 'detail', courseId, userId ?? 'anon'] as const,
  },
  student: {
    enrollments: (userId: string) => ['student', userId, 'enrollments'] as const,
    learning: (userId: string, courseId: string) =>
      ['student', userId, 'learning', courseId] as const,
    quiz: (userId: string, quizId: string) => ['student', userId, 'quiz', quizId] as const,
    quizAttempts: (userId: string, quizId: string) =>
      ['student', userId, 'quiz-attempts', quizId] as const,
    liveClasses: (userId: string, courseId: string) =>
      ['student', userId, 'live-classes', courseId] as const,
    certificates: (userId: string) => ['student', userId, 'certificates'] as const,
    orders: (userId: string, page: number) => ['student', userId, 'orders', page] as const,
    order: (userId: string, orderId: string) => ['student', userId, 'order', orderId] as const,
  },
  instructor: {
    courses: (userId: string) => ['instructor', userId, 'courses'] as const,
    courseDetail: (userId: string, courseId: string) =>
      ['instructor', userId, 'course', courseId] as const,
    quizzes: (userId: string, courseId: string) =>
      ['instructor', userId, 'quizzes', courseId] as const,
    quiz: (userId: string, quizId: string) => ['instructor', userId, 'quiz', quizId] as const,
    liveClasses: (userId: string, courseId: string) =>
      ['instructor', userId, 'live-classes', courseId] as const,
    analytics: (userId: string) => ['instructor', userId, 'analytics'] as const,
    earnings: (userId: string, page: number) => ['instructor', userId, 'earnings', page] as const,
    asset: (userId: string, assetId: string) => ['instructor', userId, 'asset', assetId] as const,
  },
  admin: {
    identityAnalytics: (userId: string) => ['admin', userId, 'identity-analytics'] as const,
    coreAnalytics: (userId: string) => ['admin', userId, 'core-analytics'] as const,
    users: (userId: string, page: number) => ['admin', userId, 'users', page] as const,
    courses: (userId: string, page: number) => ['admin', userId, 'courses', page] as const,
    orders: (userId: string, page: number) => ['admin', userId, 'orders', page] as const,
  },
  verify: (code: string) => ['verify', code] as const,
};
