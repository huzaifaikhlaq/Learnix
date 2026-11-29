import {
  ArrowRight,
  Award,
  BookOpen,
  CheckSquare,
  PlayCircle,
  Video,
} from 'lucide-react';
import Link from 'next/link';
import { FeaturedCoursesSection } from '@/features/courses/featured-courses-section';

export default function LandingPage() {
  return (
    <div>
      {/* Editorial Hero Section (Stitch Screen 01) */}
      <section className="bg-surface border-b border-border-muted">
        <div className="max-w-7xl mx-auto px-md sm:px-lg lg:px-xl py-2xl lg:py-3xl">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl lg:gap-2xl items-center">
            <div className="lg:col-span-6 flex flex-col gap-lg">
              <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-on-surface text-balance">
                Structured learning for serious craft and study.
              </h1>
              <p className="font-body text-body-lg text-muted-stone max-w-prose text-pretty">
                Learnix brings recorded video lessons, scheduled live classes, self-paced quizzes,
                and verified completion certificates into one calm, distraction-free environment.
              </p>
              <div className="flex flex-wrap items-center gap-md pt-xs">
                <Link
                  href="/courses"
                  className="inline-flex items-center justify-center gap-sm px-lg py-sm min-h-[40px] rounded bg-primary text-on-primary hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 transition-colors duration-state-change font-label text-label-lg"
                >
                  <span>Explore courses</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <a
                  href="#instructors"
                  className="inline-flex items-center justify-center px-lg py-sm min-h-[40px] rounded bg-surface text-on-surface border border-border-muted hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 transition-colors duration-state-change font-label text-label-lg"
                >
                  Teach on Learnix
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="aspect-video w-full rounded-lg overflow-hidden border border-border-muted bg-sage/30 flex flex-col justify-between p-xl">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-xs px-sm py-xs rounded bg-surface text-on-surface border border-border-muted font-label text-label-sm">
                    <BookOpen className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                    <span>Curriculum Workspace</span>
                  </span>
                  <span className="font-label text-label-sm text-primary tabular-nums">
                    Video · Live · Quiz · PDF
                  </span>
                </div>
                <div className="bg-surface rounded-md border border-border-muted p-lg flex flex-col gap-sm">
                  <span className="font-label text-label-sm text-muted-stone">
                    Active learning path
                  </span>
                  <p className="font-headline text-headline-sm text-on-surface">
                    Recorded lessons, live sessions, and verifiable academic credentials
                  </p>
                  <div className="w-full h-2 rounded-full bg-sage overflow-hidden">
                    <div className="h-full bg-primary rounded-full w-2/3" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Courses */}
      <FeaturedCoursesSection />

      {/* How Learnix Works */}
      <section className="max-w-7xl mx-auto px-md sm:px-lg lg:px-xl py-2xl border-t border-border-muted">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-start">
          <div className="lg:col-span-4 flex flex-col gap-sm">
            <h2 className="font-headline text-headline-lg text-on-background text-balance">
              Everything required for a complete course.
            </h2>
            <p className="font-body text-body-md text-muted-stone text-pretty">
              Built around the core workflows of teaching and studying without unnecessary
              distractions.
            </p>
          </div>

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-xl border-t lg:border-t-0 lg:border-l border-border-muted pt-lg lg:pt-0 lg:pl-xl">
            <div className="flex flex-col gap-xs">
              <div className="flex items-center gap-sm text-primary">
                <PlayCircle className="w-5 h-5" aria-hidden="true" />
                <h3 className="font-headline text-headline-sm text-on-background">
                  Recorded video lessons
                </h3>
              </div>
              <p className="font-body text-body-md text-muted-stone">
                Follow organized sections at your own pace, track completed lessons, and pick up
                where you left off.
              </p>
            </div>

            <div className="flex flex-col gap-xs">
              <div className="flex items-center gap-sm text-primary">
                <Video className="w-5 h-5" aria-hidden="true" />
                <h3 className="font-headline text-headline-sm text-on-background">
                  Live online classes
                </h3>
              </div>
              <p className="font-body text-body-md text-muted-stone">
                Join scheduled live sessions directly in the browser with real-time video, audio,
                and classroom chat.
              </p>
            </div>

            <div className="flex flex-col gap-xs">
              <div className="flex items-center gap-sm text-primary">
                <CheckSquare className="w-5 h-5" aria-hidden="true" />
                <h3 className="font-headline text-headline-sm text-on-background">
                  Quizzes &amp; instant results
                </h3>
              </div>
              <p className="font-body text-body-md text-muted-stone">
                Test comprehension with multiple-choice assessments and review automatically
                calculated scores immediately.
              </p>
            </div>

            <div className="flex flex-col gap-xs">
              <div className="flex items-center gap-sm text-primary">
                <Award className="w-5 h-5" aria-hidden="true" />
                <h3 className="font-headline text-headline-sm text-on-background">
                  Completion certificates
                </h3>
              </div>
              <p className="font-body text-body-md text-muted-stone">
                Receive a verifiable, downloadable PDF certificate once you complete all required
                lessons and quizzes.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Instructor Introduction */}
      <section id="instructors" className="max-w-7xl mx-auto px-md sm:px-lg lg:px-xl pb-2xl">
        <div className="bg-sage/50 rounded-lg border border-border-muted p-xl lg:p-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-lg">
          <div className="flex flex-col gap-sm max-w-2xl">
            <span className="font-label text-label-md text-on-sage">For Instructors</span>
            <h2 className="font-headline text-headline-lg text-on-surface text-balance">
              Teach with clarity and structure.
            </h2>
            <p className="font-body text-body-md text-on-surface/80 text-pretty">
              Organize courses into sections and lessons, upload recorded video content, build
              quizzes, schedule live classes, and monitor enrollments and earnings from one
              workspace.
            </p>
          </div>
          <div className="shrink-0">
            <Link
              href="/register"
              className="inline-flex items-center justify-center px-lg py-sm min-h-[40px] rounded bg-primary text-on-primary hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 transition-colors duration-state-change font-label text-label-lg"
            >
              Create an account
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
