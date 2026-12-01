import { createHash } from 'node:crypto';

/**
 * Generates a deterministic RFC 4122-compatible UUID from a namespace and key.
 */
export function deterministicUuid(namespace: string, key: string): string {
  const hash = createHash('sha256').update(`learnix-demo:${namespace}:${key}`).digest();
  const bytes = Buffer.from(hash.subarray(0, 16));
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x50;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join('-');
}

export const DEMO_ADMIN_ID = deterministicUuid('user', 'admin-primary');
