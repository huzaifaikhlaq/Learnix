import { randomBytes, generateKeyPairSync } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const envPath = resolve('.env');
if (existsSync(envPath)) {
  throw new Error('.env already exists; refusing to overwrite local credentials.');
}

const envExample = readFileSync(resolve('.env.example'), 'utf8');
const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
});
const secret = () => randomBytes(32).toString('base64url');
const identityDbPassword = secret();
const coreDbPassword = secret();
const mediaDbPassword = secret();
const billingDbPassword = secret();
const values = {
  POSTGRES_ADMIN_PASSWORD: secret(),
  IDENTITY_DB_PASSWORD: identityDbPassword,
  CORE_DB_PASSWORD: coreDbPassword,
  MEDIA_DB_PASSWORD: mediaDbPassword,
  BILLING_DB_PASSWORD: billingDbPassword,
  IDENTITY_DATABASE_URL: 'postgresql://identity_user:' + identityDbPassword + '@postgres:5432/learnix_identity?schema=public',
  CORE_DATABASE_URL: 'postgresql://core_user:' + coreDbPassword + '@postgres:5432/learnix_core?schema=public',
  MEDIA_DATABASE_URL: 'postgresql://media_user:' + mediaDbPassword + '@postgres:5432/learnix_media?schema=public',
  BILLING_DATABASE_URL: 'postgresql://billing_user:' + billingDbPassword + '@postgres:5432/learnix_billing?schema=public',
  BFF_SERVICE_KEY: secret(),
  CORE_SERVICE_KEY: secret(),
  MEDIA_SERVICE_KEY: secret(),
  BILLING_SERVICE_KEY: secret(),
  LOCAL_SIGNING_SECRET: secret(),
  JWT_PRIVATE_KEY: '"' + privateKey.trimEnd().replace(/\r?\n/g, '\\n') + '"',
  JWT_PUBLIC_KEY: '"' + publicKey.trimEnd().replace(/\r?\n/g, '\\n') + '"',
};
const env = envExample.replace(/^([A-Z0-9_]+)=.*$/gm, (line, name) =>
  Object.hasOwn(values, name) ? name + '=' + values[name] : line,
);

writeFileSync(envPath, env, { mode: 0o600, flag: 'wx' });
console.log('Created ignored .env with local-only random secrets and a development JWT keypair.');
console.log('No users or external credentials were created.');
