import "dotenv/config";
import { PrismaClient } from "../generated/client/index.js";
import { createClient } from "redis";
import Stripe from "stripe";
import { createBillingApp } from "./app.js";
import { loadBillingConfig } from "./config.js";
import { processDueFulfillments } from "./fulfillment.js";

const config = loadBillingConfig();
const prisma = new PrismaClient({ datasources: { db: { url: config.databaseUrl } } });
const redis = createClient({ url: config.redisUrl });
redis.on("error", () => console.error("Billing Redis connection error."));
await Promise.all([redis.connect(), prisma.$connect()]);
const stripe = config.stripeSecretKey ? new Stripe(config.stripeSecretKey) : undefined;

let processingFulfillments = false;
const fulfillmentTimer = setInterval(() => {
  if (processingFulfillments) return;
  processingFulfillments = true;
  void processDueFulfillments({ prisma, config })
    .catch(() => console.error("Billing fulfillment poll failed."))
    .finally(() => { processingFulfillments = false; });
}, 2000);
fulfillmentTimer.unref();

const app = createBillingApp({
  prisma,
  config,
  ...(stripe ? { stripe } : {}),
  checkReadiness: async () => {
    await prisma.$queryRaw`SELECT 1`;
    if (!redis.isOpen) throw new Error("Redis is not connected.");
    await redis.ping();
  },
});
const server = app.listen(config.port, "0.0.0.0", () => {
  console.log("Billing service listening on port " + config.port + ".");
});

const shutdown = async () => {
  clearInterval(fulfillmentTimer);
  server.close();
  await Promise.allSettled([prisma.$disconnect(), redis.quit()]);
};
process.once("SIGTERM", () => void shutdown());
process.once("SIGINT", () => void shutdown());
