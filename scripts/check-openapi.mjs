import { readFileSync } from 'node:fs';
import YAML from 'yaml';

const spec = YAML.parse(readFileSync('docs/openapi.yaml', 'utf8'));
if (spec.openapi !== '3.1.0' || !spec.info?.title || !spec.paths) {
  throw new Error('OpenAPI document is missing required 3.1 fields.');
}
for (const path of [
  '/api/v1/auth/register',
  '/api/v1/auth/login',
  '/api/v1/auth/refresh',
  '/api/v1/auth/me',
  '/api/v1/auth/logout',
  '/api/v1/courses',
  '/api/v1/media/uploads',
  '/api/v1/billing/checkout',
  '/webhooks/stripe',
  '/health/live',
]) {
  if (!spec.paths[path]) throw new Error('Missing required OpenAPI path ' + path);
}
console.log('OpenAPI ' + spec.openapi + ': parsed ' + Object.keys(spec.paths).length + ' paths.');
