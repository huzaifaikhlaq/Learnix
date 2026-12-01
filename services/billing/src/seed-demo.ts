import 'dotenv/config';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  assertDemoSeedSafe,
  assertDemoVerifySafe,
  calculateInstructorEarning,
  DEMO_ORDERS,
  parseSeedCliFlags,
  type SeedCliFlags,
} from '@learnix/demo-fixtures';
import { PrismaClient } from '../generated/client/index.js';

function loadSharePercent(env: NodeJS.ProcessEnv): number {
  const raw = env.INSTRUCTOR_SHARE_PERCENT;
  if (raw === undefined || raw === '') return 80;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 100) {
    throw new Error('INSTRUCTOR_SHARE_PERCENT must be an integer between 0 and 100.');
  }
  return parsed;
}

async function verifyBilling(prisma: PrismaClient, sharePercent: number) {
  assertDemoVerifySafe('billing');
  const orderIds = DEMO_ORDERS.map((o) => o.id);
  const [orders, payments, earnings, fulfillmentTasks, webhookEvents] = await Promise.all([
    prisma.order.findMany({
      where: { id: { in: orderIds } },
      select: {
        id: true,
        userId: true,
        courseId: true,
        instructorId: true,
        amountCents: true,
        currency: true,
        status: true,
        fulfillmentStatus: true,
      },
    }),
    prisma.payment.findMany({
      where: { orderId: { in: orderIds } },
      select: {
        id: true,
        orderId: true,
        stripePaymentIntentId: true,
        amountCents: true,
        currency: true,
      },
    }),
    prisma.instructorEarning.findMany({
      where: { payment: { orderId: { in: orderIds } } },
      select: {
        id: true,
        paymentId: true,
        instructorId: true,
        grossCents: true,
        platformFeeCents: true,
        netCents: true,
        currency: true,
      },
    }),
    prisma.fulfillmentTask.findMany({
      where: { orderId: { in: orderIds } },
      select: { id: true, orderId: true, status: true, attempts: true },
    }),
    prisma.webhookEvent.count({
      where: { providerEventId: { startsWith: 'evt_demo_' } },
    }),
  ]);

  return {
    service: 'billing' as const,
    sharePercent,
    counts: {
      orders: orders.length,
      paidOrders: orders.filter((o) => o.status === 'PAID').length,
      payments: payments.length,
      earnings: earnings.length,
      fulfillmentTasks: fulfillmentTasks.length,
      activeFulfillmentTasks: fulfillmentTasks.filter(
        (t) => t.status === 'PENDING' || t.status === 'PROCESSING',
      ).length,
      demoWebhookEvents: webhookEvents,
    },
    orders: orders.map((o) => ({ ...o, currency: o.currency.trim() })),
    payments: payments.map((p) => ({ ...p, currency: p.currency.trim() })),
    earnings: earnings.map((e) => ({ ...e, currency: e.currency.trim() })),
    fulfillmentTasks,
  };
}

export async function runBillingDemoSeed(
  prisma: PrismaClient,
  flags: SeedCliFlags,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{
  createdOrders: number;
  createdPayments: number;
  createdEarnings: number;
  createdTasks: number;
}> {
  const sharePercent = loadSharePercent(env);

  if (flags.verify) {
    const report = await verifyBilling(prisma, sharePercent);
    console.log(JSON.stringify(report));
    return { createdOrders: 0, createdPayments: 0, createdEarnings: 0, createdTasks: 0 };
  }

  assertDemoSeedSafe('billing', env);

  const [existingOrders, existingPayments, existingEarnings, existingTasks] = await Promise.all([
    prisma.order.findMany({
      where: { id: { in: DEMO_ORDERS.map((o) => o.id) } },
      select: { id: true },
    }),
    prisma.payment.findMany({
      where: { orderId: { in: DEMO_ORDERS.map((o) => o.id) } },
      select: { orderId: true },
    }),
    prisma.instructorEarning.findMany({
      where: { payment: { orderId: { in: DEMO_ORDERS.map((o) => o.id) } } },
      select: { paymentId: true },
    }),
    prisma.fulfillmentTask.findMany({
      where: { orderId: { in: DEMO_ORDERS.map((o) => o.id) } },
      select: { orderId: true },
    }),
  ]);

  const existingOrderIds = new Set(existingOrders.map((o) => o.id));
  const existingPaymentOrderIds = new Set(existingPayments.map((p) => p.orderId));
  const existingEarningPaymentIds = new Set(existingEarnings.map((e) => e.paymentId));
  const existingTaskOrderIds = new Set(existingTasks.map((t) => t.orderId));

  const paidOrders = DEMO_ORDERS.filter((o) => o.status === 'PAID');
  const missingOrders = DEMO_ORDERS.filter((o) => !existingOrderIds.has(o.id));
  const missingPayments = paidOrders.filter((o) => !existingPaymentOrderIds.has(o.id));
  const missingEarnings = paidOrders.filter(
    (o) => o.paymentId !== null && !existingEarningPaymentIds.has(o.paymentId),
  );
  const missingTasks = paidOrders.filter((o) => !existingTaskOrderIds.has(o.id));

  if (flags.dryRun) {
    console.log(
      `[billing][dry-run] ordersToCreate=${missingOrders.length}, paymentsToCreate=${missingPayments.length}, earningsToCreate=${missingEarnings.length}, fulfillmentTasksToCreate=${missingTasks.length}, sharePercent=${sharePercent}`,
    );
    return { createdOrders: 0, createdPayments: 0, createdEarnings: 0, createdTasks: 0 };
  }

  let createdOrders = 0;
  let createdPayments = 0;
  let createdEarnings = 0;
  let createdTasks = 0;

  await prisma.$transaction(async (tx) => {
    for (const order of DEMO_ORDERS) {
      if (!existingOrderIds.has(order.id)) {
        const byIdem = await tx.order.findUnique({
          where: {
            userId_clientRequestId: {
              userId: order.userId,
              clientRequestId: order.clientRequestId,
            },
          },
          select: { id: true },
        });
        if (!byIdem) {
          await tx.order.create({
            data: {
              id: order.id,
              userId: order.userId,
              courseId: order.courseId,
              instructorId: order.instructorId,
              amountCents: order.amountCents,
              currency: order.currency,
              status: order.status,
              fulfillmentStatus: order.fulfillmentStatus,
              checkoutSessionId: order.checkoutSessionId,
              clientRequestId: order.clientRequestId,
              createdAt: new Date(order.createdAt),
            },
          });
          createdOrders += 1;
        }
      }

      if (order.status !== 'PAID') continue;
      if (!order.paymentId || !order.earningId || !order.fulfillmentTaskId || !order.paidAt || !order.stripePaymentIntentId) {
        throw new Error(`Paid demo order ${order.id} is missing payment or fulfillment metadata.`);
      }

      let paymentId = order.paymentId;
      const existingPayment = await tx.payment.findUnique({
        where: { orderId: order.id },
        select: { id: true },
      });
      if (existingPayment) {
        paymentId = existingPayment.id;
      } else {
        await tx.payment.create({
          data: {
            id: paymentId,
            orderId: order.id,
            stripePaymentIntentId: order.stripePaymentIntentId,
            amountCents: order.amountCents,
            currency: order.currency,
            paidAt: new Date(order.paidAt),
            createdAt: new Date(order.paidAt),
          },
        });
        createdPayments += 1;
      }

      const existingEarning = await tx.instructorEarning.findUnique({
        where: { paymentId },
        select: { id: true },
      });
      if (!existingEarning) {
        const calc = calculateInstructorEarning(order.amountCents, sharePercent);
        await tx.instructorEarning.create({
          data: {
            id: order.earningId,
            paymentId,
            instructorId: order.instructorId,
            grossCents: calc.grossCents,
            platformFeeCents: calc.platformFeeCents,
            netCents: calc.netCents,
            currency: order.currency,
            createdAt: new Date(order.paidAt),
          },
        });
        createdEarnings += 1;
      }

      const existingTask = await tx.fulfillmentTask.findUnique({
        where: { orderId: order.id },
        select: { id: true },
      });
      if (!existingTask) {
        await tx.fulfillmentTask.create({
          data: {
            id: order.fulfillmentTaskId,
            orderId: order.id,
            status: 'DONE',
            attempts: 1,
            nextAttemptAt: new Date(order.paidAt),
            leaseUntil: null,
            lastError: null,
          },
        });
        createdTasks += 1;
      }
    }
  });

  console.log(
    `[billing] Seed complete: orders=${createdOrders}, payments=${createdPayments}, earnings=${createdEarnings}, fulfillmentTasks=${createdTasks}`,
  );
  return { createdOrders, createdPayments, createdEarnings, createdTasks };
}

async function main(): Promise<void> {
  const flags = parseSeedCliFlags();
  const prisma = new PrismaClient();
  try {
    await runBillingDemoSeed(prisma, flags);
  } finally {
    await prisma.$disconnect();
  }
}

const isCliEntry =
  Boolean(process.argv[1]) && pathToFileURL(resolve(process.argv[1]!)).href === import.meta.url;

if (isCliEntry) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : 'Billing demo seed failed.');
    process.exitCode = 1;
  });
}
