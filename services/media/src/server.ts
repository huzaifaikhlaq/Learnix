import 'dotenv/config';
import { PrismaClient } from '../generated/client/index.js';
import { createClient } from 'redis';
import { Queue } from 'bullmq';
import { createMediaApp } from './app.js';
import { loadMediaConfig } from './config.js';
import { createMediaWorker, createRedisConnectionOptions, QUEUE_NAME } from './worker.js';
import { requeuePendingMediaJobs } from './app.js';

const config = loadMediaConfig();
const prisma = new PrismaClient({ datasources: { db: { url: config.databaseUrl } } });
const redis = createClient({ url: config.redisUrl });
redis.on('error', () => console.error('Media Redis connection error.'));
const queue = new Queue<{ assetId: string }>(QUEUE_NAME, {
  connection: createRedisConnectionOptions(config.redisUrl),
  defaultJobOptions: { attempts: 3, backoff: { type: 'exponential', delay: 1000 } },
});
await Promise.all([redis.connect(), prisma.$connect(), queue.waitUntilReady()]);
const worker = createMediaWorker(prisma, config);
const recoveryTimer = setInterval(() => {
  void requeuePendingMediaJobs({ prisma, config, queue }).catch(() => {
    console.error('Media job recovery scan failed.');
  });
}, 5000);
recoveryTimer.unref();
await requeuePendingMediaJobs({ prisma, config, queue });

const app = createMediaApp({
  prisma,
  config,
  queue,
  checkReadiness: async () => {
    await prisma.$queryRaw`SELECT 1`;
    if (!redis.isOpen) throw new Error('Redis is not connected.');
    await redis.ping();
    await queue.waitUntilReady();
  },
});
const server = app.listen(config.port, '0.0.0.0', () => {
  console.log('Media service and processing worker listening on port ' + config.port + '.');
});

const shutdown = async () => {
  clearInterval(recoveryTimer);
  server.close();
  await Promise.allSettled([worker.close(), queue.close(), prisma.$disconnect(), redis.quit()]);
};
process.once('SIGTERM', () => void shutdown());
process.once('SIGINT', () => void shutdown());
