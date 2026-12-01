import { deterministicUuid } from './ids.js';

export type DemoUserFixture = {
  id: string;
  email: string;
  name: string;
  role: 'INSTRUCTOR' | 'STUDENT';
};

const INSTRUCTOR_SPECS: ReadonlyArray<{ slug: string; name: string; email: string }> = [
  { slug: 'inst-1', name: 'Dr. Clara Hendricks', email: 'clara.hendricks@demo.learnix.test' },
  { slug: 'inst-2', name: 'Prof. David Okafor', email: 'david.okafor@demo.learnix.test' },
  { slug: 'inst-3', name: 'Nadia Al-Mansoor', email: 'nadia.almansoor@demo.learnix.test' },
  { slug: 'inst-4', name: 'Kenji Takahashi', email: 'kenji.takahashi@demo.learnix.test' },
  { slug: 'inst-5', name: 'Sofia Mendoza', email: 'sofia.mendoza@demo.learnix.test' },
];

const STUDENT_SPECS: ReadonlyArray<{ slug: string; name: string; email: string }> = [
  { slug: 'stu-01', name: 'Liam Carter', email: 'liam.carter@demo.learnix.test' },
  { slug: 'stu-02', name: 'Maya Lin', email: 'maya.lin@demo.learnix.test' },
  { slug: 'stu-03', name: 'Noah Patel', email: 'noah.patel@demo.learnix.test' },
  { slug: 'stu-04', name: 'Emma Kowalski', email: 'emma.kowalski@demo.learnix.test' },
  { slug: 'stu-05', name: 'Ethan Brooks', email: 'ethan.brooks@demo.learnix.test' },
  { slug: 'stu-06', name: 'Amina Diallo', email: 'amina.diallo@demo.learnix.test' },
  { slug: 'stu-07', name: 'Lucas Meyer', email: 'lucas.meyer@demo.learnix.test' },
  { slug: 'stu-08', name: 'Chloe Bennett', email: 'chloe.bennett@demo.learnix.test' },
  { slug: 'stu-09', name: 'Omar Haddad', email: 'omar.haddad@demo.learnix.test' },
  { slug: 'stu-10', name: 'Hannah Kim', email: 'hannah.kim@demo.learnix.test' },
  { slug: 'stu-11', name: 'Mateo Silva', email: 'mateo.silva@demo.learnix.test' },
  { slug: 'stu-12', name: 'Zoe Papadopoulos', email: 'zoe.papadopoulos@demo.learnix.test' },
  { slug: 'stu-13', name: 'Daniel Rossi', email: 'daniel.rossi@demo.learnix.test' },
  { slug: 'stu-14', name: 'Priya Nair', email: 'priya.nair@demo.learnix.test' },
  { slug: 'stu-15', name: 'Samuel Wright', email: 'samuel.wright@demo.learnix.test' },
  { slug: 'stu-16', name: 'Nora Lindqvist', email: 'nora.lindqvist@demo.learnix.test' },
  { slug: 'stu-17', name: 'Tariq Al-Sayed', email: 'tariq.alsayed@demo.learnix.test' },
  { slug: 'stu-18', name: 'Claire Dubois', email: 'claire.dubois@demo.learnix.test' },
  { slug: 'stu-19', name: 'Isaac Goldstein', email: 'isaac.goldstein@demo.learnix.test' },
  { slug: 'stu-20', name: 'Leila Farouk', email: 'leila.farouk@demo.learnix.test' },
  { slug: 'stu-21', name: 'Benjamin Cho', email: 'benjamin.cho@demo.learnix.test' },
  { slug: 'stu-22', name: 'Grace OConnor', email: 'grace.oconnor@demo.learnix.test' },
  { slug: 'stu-23', name: 'Viktor Novak', email: 'viktor.novak@demo.learnix.test' },
  { slug: 'stu-24', name: 'Elena Petrova', email: 'elena.petrova@demo.learnix.test' },
  { slug: 'stu-25', name: 'Julian Morales', email: 'julian.morales@demo.learnix.test' },
  { slug: 'stu-26', name: 'Avery Thompson', email: 'avery.thompson@demo.learnix.test' },
  { slug: 'stu-27', name: 'Sora Watanabe', email: 'sora.watanabe@demo.learnix.test' },
  { slug: 'stu-28', name: 'Rachel Green', email: 'rachel.green@demo.learnix.test' },
  { slug: 'stu-29', name: 'Kofi Mensah', email: 'kofi.mensah@demo.learnix.test' },
  { slug: 'stu-30', name: 'Clara Jensen', email: 'clara.jensen@demo.learnix.test' },
];

export const DEMO_INSTRUCTORS: ReadonlyArray<DemoUserFixture> = INSTRUCTOR_SPECS.map((spec) => ({
  id: deterministicUuid('user', spec.slug),
  email: spec.email.toLowerCase(),
  name: spec.name,
  role: 'INSTRUCTOR',
}));

export const DEMO_STUDENTS: ReadonlyArray<DemoUserFixture> = STUDENT_SPECS.map((spec) => ({
  id: deterministicUuid('user', spec.slug),
  email: spec.email.toLowerCase(),
  name: spec.name,
  role: 'STUDENT',
}));

export const DEMO_USERS: ReadonlyArray<DemoUserFixture> = [
  ...DEMO_INSTRUCTORS,
  ...DEMO_STUDENTS,
];
