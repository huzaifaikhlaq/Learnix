import { randomUUID } from 'node:crypto';
if (!process.env.BFF_SERVICE_KEY) throw new Error('BFF_SERVICE_KEY is required.');

const baseUrl = (process.env.GATEWAY_URL || 'http://localhost:8080').replace(/\/+$/, '');
const headers = {
  'x-service-id': 'bff',
  'x-service-key': process.env.BFF_SERVICE_KEY,
};
const smokeId = randomUUID();
const results = [];

async function request(method, path) {
  const response = await fetch(baseUrl + path, {
    method,
    headers: {
      ...headers,
      ...(method === 'GET' ? {} : {
        origin: 'http://localhost:3000',
        'content-type': 'application/json',
      }),
    },
    ...(method === 'GET' ? {} : { body: '{}' }),
  });
  results.push({ method, path, status: response.status });
  return response;
}

function assertStatus(response, expected, path) {
  if (response.status !== expected) {
    throw new Error(`${path} expected HTTP ${expected}, received HTTP ${response.status}.`);
  }
}

const catalog = await request('GET', '/api/v1/courses');
assertStatus(catalog, 200, '/api/v1/courses');
const catalogBody = await catalog.json();
if (
  !Array.isArray(catalogBody.data?.items) ||
  !Number.isInteger(catalogBody.data?.total) ||
  !Number.isInteger(catalogBody.data?.page) ||
  !Number.isInteger(catalogBody.data?.pageSize)
) throw new Error('Course catalog response does not match its contract.');

const protectedRoutes = [
  ['POST', `/api/v1/courses/${smokeId}/enroll`],
  ['GET', '/api/v1/me/enrollments'],
  ['GET', '/api/v1/me/certificates'],
  ['POST', '/api/v1/media/uploads'],
  ['GET', `/api/v1/media/assets/${smokeId}`],
  ['POST', '/api/v1/billing/checkout'],
  ['GET', '/api/v1/billing/orders'],
];
for (const [method, path] of protectedRoutes) {
  const response = await request(method, path);
  assertStatus(response, 401, path);
}

for (const result of results) console.log(`${result.method} ${result.path} ${result.status}`);
console.log(`Catalog total=${catalogBody.data.total} itemCount=${catalogBody.data.items.length}`);
