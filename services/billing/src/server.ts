import "dotenv/config";
import { PrismaClient } from "../generated/client/index.js";
import { createClient } from "redis";
import {
  addFinalErrorHandlers,
  addHealthRoutes,
  createApiApp,
} from "@learnix/service-kit";

const port = Number(process.env.PORT ?? 8003);

const redisUrl = process.env.REDIS_URL;

if (!redisUrl) throw new Error("REDIS_URL is required.");
const prisma = new PrismaClient();
const redis = createClient({ url: redisUrl });
redis.on("error", () => console.error("Billing Redis connection error."));

const app = createApiApp();
app.set("trust proxy", 1);
addHealthRoutes(app, async () => {
  await prisma.$queryRawUnsafe("SELECT 1");
  if (!redis.isOpen) throw new Error("Redis is not connected.");
  await redis.ping();
});
addFinalErrorHandlers(app);

await redis.connect();
const server = app.listen(port, "0.0.0.0", () => {
  console.log("Billing health service listening on port " + port + ".");
});

const shutdown = async () => {
  server.close();
  await Promise.allSettled([prisma.$disconnect(), redis.quit()]);
};
process.once("SIGTERM", () => void shutdown());
process.once("SIGINT", () => void shutdown());
