import { describe, expect, it } from 'vitest';
import { RegisterInputSchema, UserSchema } from './index.js';
import { userFixture } from './fixtures.js';

describe('shared contract schemas', () => {
  it('normalizes registration email and rejects non-student role fields', () => {
    expect(
      RegisterInputSchema.parse({
        name: ' Student ',
        email: 'STUDENT@EXAMPLE.INVALID',
        password: 'a-secure-local-password',
      }).email,
    ).toBe('student@example.invalid');
    expect(
      RegisterInputSchema.safeParse({
        name: 'Student',
        email: 'student@example.invalid',
        password: 'a-secure-local-password',
        role: 'ADMIN',
      }).success,
    ).toBe(false);
  });

  it('keeps user fixtures aligned with the public DTO', () => {
    expect(UserSchema.parse(userFixture)).toEqual(userFixture);
    expect(userFixture).not.toHaveProperty('passwordHash');
  });
});
