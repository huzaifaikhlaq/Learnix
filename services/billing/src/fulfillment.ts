import { PrismaClient } from '../generated/client/index.js';
import type { BillingConfig } from './config.js';

type FulfillmentDependencies = {
  prisma: PrismaClient;
  config: BillingConfig;
  fetcher?: typeof fetch;
};

type Claim = {
  taskId: string;
  orderId: string;
  userId: string;
  courseId: string;
  attempt: number;
};

async function claimNext(deps: FulfillmentDependencies): Promise<Claim | null> {
  const now = new Date();
  const leaseUntil = new Date(now.getTime() + 60_000);
  return deps.prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id
      FROM fulfillment_tasks
      WHERE status IN ('PENDING', 'PROCESSING')
        AND "nextAttemptAt" <= ${now}
        AND ("leaseUntil" IS NULL OR "leaseUntil" <= ${now})
      ORDER BY "nextAttemptAt" ASC, "createdAt" ASC
      FOR UPDATE SKIP LOCKED
      LIMIT 1
    `;
    const taskId = rows[0]?.id;
    if (!taskId) return null;
    const task = await tx.fulfillmentTask.update({
      where: { id: taskId },
      data: { status: 'PROCESSING', attempts: { increment: 1 }, leaseUntil },
      include: { order: { select: { id: true, userId: true, courseId: true, status: true } } },
    });
    if (task.order.status !== 'PAID') {
      await tx.fulfillmentTask.update({
        where: { id: taskId },
        data: { status: 'FAILED', leaseUntil: null, lastError: 'ORDER_NOT_PAID' },
      });
      return null;
    }
    await tx.order.update({ where: { id: task.orderId }, data: { fulfillmentStatus: 'PROCESSING' } });
    return {
      taskId,
      orderId: task.orderId,
      userId: task.order.userId,
      courseId: task.order.courseId,
      attempt: task.attempts,
    };
  });
}

async function grantEnrollment(deps: FulfillmentDependencies, claim: Claim): Promise<{ ok: boolean; retryable: boolean }> {
  let response: Response;
  try {
    response = await (deps.fetcher ?? deps.config.auth.fetcher ?? fetch)(
      `${deps.config.coreApiUrl.replace(/\/$/, '')}/internal/v1/enrollments/grant`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-service-id': 'billing',
          'x-service-key': deps.config.auth.serviceKey,
        },
        body: JSON.stringify({ orderId: claim.orderId, userId: claim.userId, courseId: claim.courseId }),
        signal: AbortSignal.timeout(5000),
      },
    );
  } catch {
    return { ok: false, retryable: true };
  }
  const payload = await response.json().catch(() => null) as unknown;
  const data = typeof payload === 'object' && payload !== null && 'data' in payload ? payload.data : null;
  if (response.ok && typeof data === 'object' && data !== null && 'enrollmentId' in data && typeof data.enrollmentId === 'string') {
    return { ok: true, retryable: false };
  }
  return { ok: false, retryable: response.status >= 500 || response.status === 429 };
}

export async function processDueFulfillments(deps: FulfillmentDependencies, batchSize = 10): Promise<number> {
  let processed = 0;
  for (let index = 0; index < batchSize; index += 1) {
    const claim = await claimNext(deps);
    if (!claim) break;
    const result = await grantEnrollment(deps, claim);
    if (result.ok) {
      await deps.prisma.$transaction([
        deps.prisma.fulfillmentTask.update({
          where: { id: claim.taskId },
          data: { status: 'DONE', leaseUntil: null, lastError: null },
        }),
        deps.prisma.order.update({ where: { id: claim.orderId }, data: { fulfillmentStatus: 'DONE' } }),
      ]);
    } else if (!result.retryable || claim.attempt >= 10) {
      const reason = result.retryable ? 'CORE_GRANT_RETRY_LIMIT' : 'CORE_GRANT_REJECTED';
      await deps.prisma.$transaction([
        deps.prisma.fulfillmentTask.update({
          where: { id: claim.taskId },
          data: { status: 'FAILED', leaseUntil: null, lastError: reason },
        }),
        deps.prisma.order.update({ where: { id: claim.orderId }, data: { fulfillmentStatus: 'FAILED' } }),
      ]);
    } else {
      const retrySeconds = Math.min(3600, 5 * (2 ** Math.min(claim.attempt, 10)));
      const nextAttemptAt = new Date(Date.now() + retrySeconds * 1000);
      await deps.prisma.$transaction([
        deps.prisma.fulfillmentTask.update({
          where: { id: claim.taskId },
          data: { status: 'PENDING', leaseUntil: null, nextAttemptAt, lastError: 'CORE_GRANT_UNAVAILABLE' },
        }),
        deps.prisma.order.update({ where: { id: claim.orderId }, data: { fulfillmentStatus: 'PENDING' } }),
      ]);
    }
    processed += 1;
  }
  return processed;
}
