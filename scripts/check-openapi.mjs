import { readFileSync } from 'node:fs';
import YAML from 'yaml';

const spec = YAML.parse(readFileSync('docs/openapi.yaml', 'utf8'));
if (spec.openapi !== '3.1.0' || !spec.info?.title || !spec.paths) {
  throw new Error('OpenAPI document is missing required 3.1 fields.');
}
if (Object.keys(spec.paths).length < 55) {
  throw new Error('OpenAPI document is missing API contract paths.');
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

function resolvePointer(ref) {
  if (!ref.startsWith('#/')) return;
  const value = ref
    .slice(2)
    .split('/')
    .map((part) => part.replaceAll('~1', '/').replaceAll('~0', '~'))
    .reduce((current, part) => current?.[part], spec);
  if (value === undefined) throw new Error('Unresolved OpenAPI reference: ' + ref);
}

const methodNames = new Set(['get', 'post', 'put', 'patch', 'delete', 'options', 'head']);
const operationIds = new Set();
for (const [path, pathItem] of Object.entries(spec.paths)) {
  for (const [method, operation] of Object.entries(pathItem)) {
    if (!methodNames.has(method)) continue;
    if (!operation.operationId || operationIds.has(operation.operationId)) {
      throw new Error('Missing or duplicate operationId for ' + method.toUpperCase() + ' ' + path);
    }
    operationIds.add(operation.operationId);
    const parameters = [...(pathItem.parameters ?? []), ...(operation.parameters ?? [])].map((item) => {
      if (item.$ref) return spec.components.parameters[item.$ref.split('/').at(-1)];
      return item;
    });
    for (const [, name] of path.matchAll(/\{([^}]+)\}/g)) {
      if (!parameters.some((parameter) => parameter?.in === 'path' && parameter.name === name && parameter.required)) {
        throw new Error('Missing required path parameter ' + name + ' for ' + method.toUpperCase() + ' ' + path);
      }
    }
    for (const requirement of operation.security ?? []) {
      for (const scheme of Object.keys(requirement)) {
        if (!spec.components.securitySchemes[scheme]) {
          throw new Error('Unknown security scheme ' + scheme + ' for ' + operation.operationId);
        }
      }
    }
    if (!operation.responses || Object.keys(operation.responses).length === 0) {
      throw new Error('Missing responses for ' + operation.operationId);
    }
  }
}

function visit(value) {
  if (Array.isArray(value)) {
    for (const item of value) visit(item);
  } else if (value && typeof value === 'object') {
    if (typeof value.$ref === 'string') resolvePointer(value.$ref);
    for (const child of Object.values(value)) visit(child);
  }
}
visit(spec);

console.log('OpenAPI ' + spec.openapi + ': parsed ' + Object.keys(spec.paths).length + ' paths.');
