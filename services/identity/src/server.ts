import 'dotenv/config';
import { PrismaClient } from '../generated/client/index.js';
import { createClient } from 'redis';
import { loadIdentityConfig } from './config.js';
import { createIdentityApp } from './app.js';
import { loadIdentityKeys } from './tokens.js';

const config = loadIdentityConfig();
const prisma = new PrismaClient({ datasources: { db: { url: config.databaseUrl } } });
const redis = createClient({ url: config.redisUrl });
redis.on('error', () => console.error('Identity Redis connection error.'));
const keys = await loadIdentityKeys(config);
await Promise.all([redis.connect(), prisma.$connect()]);

const app = createIdentityApp({ prisma, redis, config, keys });
const server = app.listen(config.port, '0.0.0.0', () => {
  console.log('Identity service listening on port ' + config.port + '.');
});

const shutdown = async () => {
  server.close();
  await Promise.allSettled([prisma.$disconnect(), redis.quit()]);
};
process.once('SIGTERM', () => void shutdown());
process.once('SIGINT', () => void shutdown());
