'use client';

import { useQuery } from '@tanstack/react-query';
import { BookOpen, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CourseCard } from '@/components/shared/course-card';
import {
  CardGridSkeleton,
  DevFixtureNotice,
  EmptyState,
  ErrorBanner,
} from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';
import { apiFetch } from '@/lib/api/client';
import { devCoursesFixture, isDevFixturesAllowed } from '@/lib/fixtures/dev-fixtures';
import { queryKeys } from '@/lib/query/keys';
import type { Course, Paginated } from '@/types/api';

const PAGE_SIZE = 12;

export function CourseCatalogView() {
  const [searchInput, setSearchInput] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');
  const [pricingFilter, setPricingFilter] = useState<'all' | 'free' | 'paid'>('all');
  const [sortBy, setSortBy] = useState<'default' | 'title' | 'price-asc'>('default');
  const [page, setPage] = useState(1);
  const [useFixtures, setUseFixtures] = useState(
    isDevFixturesAllowed && process.env.NEXT_PUBLIC_DEV_FIXTURES === 'true',
  );

  const catalogQuery = useQuery({
    queryKey: queryKeys.courses.publicList({
      page,
      pageSize: PAGE_SIZE,
      ...(submittedSearch ? { q: submittedSearch } : {}),
    }),
    queryFn: () => {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(PAGE_SIZE),
      });
      if (submittedSearch) params.set('q', submittedSearch);
      return apiFetch<Paginated<Course>>(`/api/v1/courses?${params.toString()}`);
    },
    enabled: !useFixtures,
  });

  const rawItems = useMemo(() => {
    if (useFixtures) {
      const q = submittedSearch.toLowerCase();
      return devCoursesFixture.filter(
        (c) =>
          !q ||
          c.title.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q) ||
          c.instructorName.toLowerCase().includes(q),
      );
    }
    return catalogQuery.data?.items ?? [];
  }, [useFixtures, submittedSearch, catalogQuery.data]);

  const filteredItems = useMemo(() => {
    let list = rawItems.filter((course) => {
      if (pricingFilter === 'free') return course.priceCents === 0;
      if (pricingFilter === 'paid') return course.priceCents > 0;
      return true;
    });
    if (sortBy === 'title') {
      list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortBy === 'price-asc') {
      list = [...list].sort((a, b) => a.priceCents - b.priceCents);
    }
    return list;
  }, [rawItems, pricingFilter, sortBy]);

  const total = useFixtures ? filteredItems.length : catalogQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="max-w-7xl w-full mx-auto px-md sm:px-lg lg:px-xl py-xl lg:py-2xl flex flex-col gap-xl">
      {/* Page Heading */}
      <div className="flex flex-col gap-xs">
        <h1 className="font-headline text-headline-lg text-on-background">Explore courses</h1>
        <p className="font-body text-body-md text-muted-stone max-w-prose">
          Browse published structured courses with recorded lessons, assessments, and live
          sessions.
        </p>
      </div>

      {useFixtures ? <DevFixtureNotice onDisable={() => setUseFixtures(false)} /> : null}

      {/* Search and Filters */}
      <section aria-label="Course filters" className="bg-surface rounded-md border border-border-muted p-md">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setSubmittedSearch(searchInput.trim());
          }}
          className="grid grid-cols-1 md:grid-cols-12 gap-md items-end"
        >
          <div className="md:col-span-6">
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-sm text-muted-stone">Search</span>
              <div className="relative flex items-center gap-sm">
                <div className="relative flex-1 flex items-center">
                  <span
                    className="absolute left-3 text-muted-stone pointer-events-none"
                    aria-hidden="true"
                  >
                    <Search className="w-4 h-4" />
                  </span>
                  <input
                    type="search"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Search by title, topic, or instructor"
                    className="w-full min-h-[40px] pl-9 pr-md py-sm rounded bg-surface text-on-surface placeholder:text-muted-stone border border-border-muted focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none text-body-md transition-colors duration-state-change"
                  />
                </div>
                <Button type="submit">Search</Button>
              </div>
            </label>
          </div>

          <div className="md:col-span-3">
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-sm text-muted-stone">Pricing</span>
              <Select
                value={pricingFilter}
                onChange={(e) => setPricingFilter(e.target.value as 'all' | 'free' | 'paid')}
              >
                <option value="all">All courses</option>
                <option value="free">Free</option>
                <option value="paid">Paid</option>
              </Select>
            </label>
          </div>

          <div className="md:col-span-3">
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-sm text-muted-stone">Sort by</span>
              <Select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'default' | 'title' | 'price-asc')}
              >
                <option value="default">Default</option>
                <option value="title">Title (A–Z)</option>
                <option value="price-asc">Price: Low to High</option>
              </Select>
            </label>
          </div>
        </form>
      </section>

      {/* Results Count */}
      <div className="flex items-center justify-between border-b border-border-muted pb-sm">
        <p className="font-label text-label-md text-muted-stone tabular-nums">
          Showing {filteredItems.length} of {total} courses
        </p>
      </div>

      {/* Course Grid */}
      {!useFixtures && catalogQuery.isLoading ? (
        <CardGridSkeleton count={6} />
      ) : !useFixtures && catalogQuery.isError ? (
        <ErrorBanner
          error={catalogQuery.error}
          title="Unable to load course catalog"
          onRetry={() => void catalogQuery.refetch()}
          onEnableDevFixtures={() => setUseFixtures(true)}
        />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-6 h-6" aria-hidden="true" />}
          title="No matching courses found"
          description="Try clearing your search query or switching pricing filters."
          action={
            submittedSearch || pricingFilter !== 'all' ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setSearchInput('');
                  setSubmittedSearch('');
                  setPricingFilter('all');
                  setPage(1);
                }}
              >
                Reset filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <section
          aria-label="Course catalog"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-lg items-stretch"
        >
          {filteredItems.map((course) => (
            <CourseCard key={course.id} course={course} />
          ))}
        </section>
      )}

      {/* Pagination */}
      {totalPages > 1 && !useFixtures ? (
        <nav
          aria-label="Pagination"
          className="flex items-center justify-between pt-md border-t border-border-muted"
        >
          <Button
            variant="secondary"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            <span>Previous</span>
          </Button>
          <span className="font-label text-label-md text-muted-stone tabular-nums">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="secondary"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            <span>Next</span>
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </Button>
        </nav>
      ) : null}
    </div>
  );
}
