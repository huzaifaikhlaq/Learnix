import { randomUUID } from 'node:crypto';
import { PrismaClient } from '../services/identity/generated/client/index.js';

if (process.env.NODE_ENV !== 'development') {
  throw new Error('Identity HTTP smoke is restricted to NODE_ENV=development.');
}
const databaseUrl = new URL(process.env.DATABASE_URL ?? '');
if (databaseUrl.pathname !== '/learnix_identity' || databaseUrl.hostname !== 'postgres') {
  throw new Error('Identity HTTP smoke requires the local learnix_identity Compose database.');
}
if (!process.env.BFF_SERVICE_KEY) throw new Error('BFF_SERVICE_KEY is required.');

const origin = 'http://localhost:3000';
const baseUrl = 'http://nginx:8080';
const serviceHeaders = {
  'content-type': 'application/json',
  'x-service-id': 'bff',
  'x-service-key': process.env.BFF_SERVICE_KEY,
  origin,
};
const email = 'smoke-' + randomUUID() + '@example.invalid';
const password = 'Local-Smoke-' + randomUUID() + '-9';
const prisma = new PrismaClient();
const userIds = [];

async function request(path, { method = 'GET', headers = {}, body } = {}) {
  return fetch(baseUrl + path, {
    method,
    headers: { ...serviceHeaders, ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function readJson(response) {
  return response.json();
}

try {
  const denied = await request('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'x-service-key': 'invalid-service-key' },
    body: { name: 'Smoke Student', email, password },
  });
  assert(denied.status === 401, 'Invalid BFF key was not rejected.');

  const wrongOrigin = await request('/api/v1/auth/register', {
    method: 'POST',
    headers: { origin: 'https://attacker.invalid' },
    body: { name: 'Smoke Student', email, password },
  });
  assert(wrongOrigin.status === 403, 'Wrong Origin was not rejected.');

  const registeredResponse = await request('/api/v1/auth/register', {
    method: 'POST',
    body: { name: 'Smoke Student', email: email.toUpperCase(), password },
  });
  assert(registeredResponse.status === 201, 'Student registration did not return 201.');
  const registered = await readJson(registeredResponse);
  assert(registered.data.role === 'STUDENT', 'Public registration did not force STUDENT role.');
  assert(registered.data.email === email, 'Registration email was not normalized.');
  assert(!('passwordHash' in registered.data), 'Password hash leaked in the response.');
  const registeredUserId = registered.data.id;
  userIds.push(registeredUserId);

  const duplicate = await request('/api/v1/auth/register', {
    method: 'POST',
    body: { name: 'Smoke Student', email, password },
  });
  assert(duplicate.status === 409, 'Duplicate registration was not rejected.');

  const loggedInResponse = await request('/api/v1/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  assert(loggedInResponse.status === 200, 'Login did not return 200.');
  const loggedIn = (await readJson(loggedInResponse)).data;
  assert(loggedIn.accessToken && loggedIn.refreshToken, 'Server token envelope is incomplete.');
  assert(loggedIn.accessExpiresAt, 'Access expiry is missing.');

  const meResponse = await request('/api/v1/auth/me', {
    headers: { authorization: 'Bearer ' + loggedIn.accessToken },
  });
  assert(meResponse.status === 200, 'Current user access check failed.');
  assert((await readJson(meResponse)).data.id === registeredUserId, 'Current user does not match login.');

  const wrongTokenKind = await request('/api/v1/auth/refresh', {
    method: 'POST',
    body: { refreshToken: loggedIn.accessToken },
  });
  assert(wrongTokenKind.status === 401, 'Access token was accepted as refresh token.');

  const refreshResponse = await request('/api/v1/auth/refresh', {
    method: 'POST',
    body: { refreshToken: loggedIn.refreshToken },
  });
  const refreshBody = await readJson(refreshResponse.clone());
  assert(
    refreshResponse.status === 200,
    `Refresh rotation failed (${refreshResponse.status}${refreshBody.error?.code ? ' ' + refreshBody.error.code : ''}).`,
  );
  const refreshed = refreshBody.data;
  assert(refreshed.refreshToken !== loggedIn.refreshToken, 'Refresh token was not rotated.');
  assert(
    refreshed.refreshExpiresAt === loggedIn.refreshExpiresAt,
    'Refresh rotation extended the absolute session lifetime.',
  );

  const replay = await request('/api/v1/auth/refresh', {
    method: 'POST',
    body: { refreshToken: loggedIn.refreshToken },
  });
  assert(replay.status === 401, 'Refresh replay was not rejected.');
  const replayError = await readJson(replay);
  assert(replayError.error.code === 'REFRESH_REUSED', 'Refresh replay did not report REFRESH_REUSED.');

  const revokedAccess = await request('/api/v1/auth/me', {
    headers: { authorization: 'Bearer ' + refreshed.accessToken },
  });
  assert(revokedAccess.status === 401, 'Replay did not revoke the entire session.');

  const logoutUserEmail = 'logout-' + randomUUID() + '@example.invalid';
  const logoutUserPassword = 'Local-Logout-' + randomUUID() + '-9';
  const logoutRegistration = await request('/api/v1/auth/register', {
    method: 'POST',
    body: { name: 'Logout Student', email: logoutUserEmail, password: logoutUserPassword },
  });
  assert(logoutRegistration.status === 201, 'Logout test account registration failed.');
  const logoutUser = (await readJson(logoutRegistration)).data;
  userIds.push(logoutUser.id);
  const logoutLoginResponse = await request('/api/v1/auth/login', {
    method: 'POST',
    body: { email: logoutUserEmail, password: logoutUserPassword },
  });
  assert(logoutLoginResponse.status === 200, 'Logout test account login failed.');
  const logoutTokens = (await readJson(logoutLoginResponse)).data;
  const logoutResponse = await request('/api/v1/auth/logout', {
    method: 'POST',
    body: {
      accessToken: logoutTokens.accessToken,
      refreshToken: logoutTokens.refreshToken,
    },
  });
  assert(logoutResponse.status === 204, 'Logout did not return 204.');
  const afterLogout = await request('/api/v1/auth/me', {
    headers: { authorization: 'Bearer ' + logoutTokens.accessToken },
  });
  assert(afterLogout.status === 401, 'Logout did not revoke the access session.');

  const hiddenInternalRoute = await request('/internal/v1/users/resolve', {
    method: 'POST',
    body: { userIds: [logoutUser.id] },
  });
  assert(hiddenInternalRoute.status === 404, 'Nginx exposed an internal Identity route.');

  const encodedInternalRoute = await fetch(
    baseUrl + '/%2Finternal%2Fv1%2Fusers%2Fresolve',
    { method: 'POST', headers: serviceHeaders, body: JSON.stringify({ userIds: [logoutUser.id] }) },
  );
  assert(encodedInternalRoute.status === 400, 'Encoded internal path bypass was not rejected.');

  console.log('Identity/Nginx smoke passed: caller auth, Origin, signup, login, access, refresh rotation/replay, logout, and internal-path denial.');
} finally {
  if (userIds.length > 0) {
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }
  await prisma.$disconnect();
}
