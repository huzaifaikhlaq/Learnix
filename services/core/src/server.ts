import 'dotenv/config';
import { PrismaClient } from '../generated/client/index.js';
import { createClient } from 'redis';
import { createCoreApp } from './app.js';
import { loadCoreConfig } from './config.js';

const config = loadCoreConfig();
const prisma = new PrismaClient({ datasources: { db: { url: config.databaseUrl } } });
const redis = createClient({ url: config.redisUrl });
redis.on('error', () => console.error('Core Redis connection error.'));
await Promise.all([redis.connect(), prisma.$connect()]);

const app = createCoreApp({
  prisma,
  auth: config.auth,
  mediaApiUrl: config.mediaApiUrl,
  ...(config.livekit ? { livekit: config.livekit } : {}),
  checkReadiness: async () => {
    await prisma.$queryRaw`SELECT 1`;
    if (!redis.isOpen) throw new Error('Redis is not connected.');
    await redis.ping();
  },
});
const server = app.listen(config.port, '0.0.0.0', () => {
  console.log('Core service listening on port ' + config.port + '.');
});

const shutdown = async () => {
  server.close();
  await Promise.allSettled([prisma.$disconnect(), redis.quit()]);
};
process.once('SIGTERM', () => void shutdown());
process.once('SIGINT', () => void shutdown());
