import 'server-only';
import { UuidSchema } from '@learnix/contracts';

export function isValidUuid(value: string): boolean {
  return UuidSchema.safeParse(value).success;
}

export function isValidVerificationCode(value: string): boolean {
  return /^[A-Za-z0-9_-]{3,64}$/.test(value);
}

export function buildPaginationQuery(url: URL, extraParams?: Record<string, string | null | undefined>): string {
  const params = new URLSearchParams();
  const page = url.searchParams.get('page');
  const pageSize = url.searchParams.get('pageSize');
  if (page && /^\d+$/.test(page)) params.set('page', page);
  if (pageSize && /^\d+$/.test(pageSize)) params.set('pageSize', pageSize);
  if (extraParams) {
    for (const [k, v] of Object.entries(extraParams)) {
      if (v !== null && v !== undefined && v.trim() !== '') {
        params.set(k, v);
      }
    }
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}
