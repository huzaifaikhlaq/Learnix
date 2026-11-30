import express, { type Express, type Request } from 'express';
import Stripe from 'stripe';
import { CheckoutInputSchema, PaginationQuerySchema, UuidSchema } from '@learnix/contracts';
import {
  addFinalErrorHandlers,
  addHealthRoutes,
  asyncRoute,
  createApiApp,
  HttpError,
  requireBffCaller,
  requireCurrentUser,
  sendData,
} from '@learnix/service-kit';
import { Prisma, PrismaClient } from '../generated/client/index.js';
import type { BillingConfig } from './config.js';

export type BillingDependencies = {
  prisma: PrismaClient;
  config: BillingConfig;
  stripe?: Stripe;
  fetcher?: typeof fetch;
  checkReadiness?: () => Promise<void>;
};

type PurchaseFacts = {
  courseId: string;
  instructorId: string;
  title: string;
  priceCents: number;
  currency: string;
  published: boolean;
  alreadyEnrolled: boolean;
};

function requiredIdentity(req: Request) {
  if (!req.authenticatedUser) throw new HttpError(401, 'INVALID_ACCESS_TOKEN', 'Authentication is required.');
  return req.authenticatedUser;
}

function uuidParam(value: string | string[] | undefined, label: string): string {
  if (typeof value !== 'string' || !UuidSchema.safeParse(value).success) {
    throw new HttpError(400, 'VALIDATION_ERROR', `${label} must be a UUID.`);
  }
  return value;
}

function requireRole(req: Request, role: 'STUDENT' | 'INSTRUCTOR' | 'ADMIN') {
  const user = requiredIdentity(req);
  if (user.role !== role) throw new HttpError(403, 'FORBIDDEN', `${role.toLowerCase()} access is required.`);
  return user;
}

function orderDto(order: {
  id: string;
  courseId: string;
  amountCents: number;
  currency: string;
  status: 'PENDING' | 'PAID' | 'EXPIRED' | 'FAILED';
  fulfillmentStatus: 'PENDING' | 'PROCESSING' | 'DONE' | 'FAILED';
  createdAt: Date;
}) {
  return {
    id: order.id,
    courseId: order.courseId,
    amountCents: order.amountCents,
    currency: order.currency.trim(),
    status: order.status,
    fulfillmentStatus: order.fulfillmentStatus,
    createdAt: order.createdAt.toISOString(),
  };
}

async function getPurchaseFacts(
  deps: BillingDependencies,
  courseId: string,
  userId: string,
): Promise<PurchaseFacts> {
  const url = new URL(`/internal/v1/courses/${courseId}/purchase`, deps.config.coreApiUrl);
  url.searchParams.set('userId', userId);
  let response: Response;
  try {
    response = await (deps.fetcher ?? deps.config.auth.fetcher ?? fetch)(url, {
      headers: {
        'x-service-id': 'billing',
        'x-service-key': deps.config.auth.serviceKey,
      },
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    throw new HttpError(503, 'CORE_UNAVAILABLE', 'Core service is temporarily unavailable.');
  }
  const payload = await response.json().catch(() => null) as unknown;
  if (!response.ok) {
    if (response.status === 404) throw new HttpError(404, 'NOT_FOUND', 'Course not found.');
    throw new HttpError(503, 'CORE_UNAVAILABLE', 'Core service is temporarily unavailable.');
  }
  const data = typeof payload === 'object' && payload !== null && 'data' in payload ? payload.data : null;
  if (
    typeof data !== 'object' || data === null ||
    !('courseId' in data) || typeof data.courseId !== 'string' ||
    !('instructorId' in data) || typeof data.instructorId !== 'string' ||
    !('title' in data) || typeof data.title !== 'string' ||
    !('priceCents' in data) || typeof data.priceCents !== 'number' ||
    !('currency' in data) || typeof data.currency !== 'string' ||
    !('published' in data) || typeof data.published !== 'boolean' ||
    !('alreadyEnrolled' in data) || typeof data.alreadyEnrolled !== 'boolean'
  ) throw new HttpError(503, 'CORE_UNAVAILABLE', 'Core service returned an invalid response.');
  return data as PurchaseFacts;
}

function requireStripe(deps: BillingDependencies): Stripe {
  if (!deps.stripe || !deps.config.stripeSecretKey) {
    throw new HttpError(503, 'STRIPE_NOT_CONFIGURED', 'Stripe test mode is not configured.');
  }
  return deps.stripe;
}

function stripeError(): HttpError {
  return new HttpError(503, 'STRIPE_UNAVAILABLE', 'Stripe is temporarily unavailable.');
}

async function createCheckoutSession(
  deps: BillingDependencies,
  order: { id: string; courseId: string; title: string; amountCents: number; currency: string; userId: string },
): Promise<string> {
  const stripe = requireStripe(deps);
  let session: Stripe.Checkout.Session;
  try {
    session = await stripe.checkout.sessions.create({
      mode: 'payment',
      allowed_payment_method_types: ['card'],
      line_items: [{
        quantity: 1,
        price_data: {
          currency: order.currency.trim().toLowerCase(),
          unit_amount: order.amountCents,
          product_data: { name: order.title },
        },
      }],
      client_reference_id: order.id,
      metadata: { orderId: order.id, courseId: order.courseId, userId: order.userId },
      success_url: `${deps.config.appOrigin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${deps.config.appOrigin}/checkout/cancel?order_id=${order.id}`,
    }, { idempotencyKey: `learnix-checkout-${order.id}` });
  } catch {
    throw stripeError();
  }
  if (!session.url) throw new HttpError(503, 'CHECKOUT_URL_UNAVAILABLE', 'Stripe did not return a checkout URL.');
  try {
    await deps.prisma.order.update({ where: { id: order.id }, data: { checkoutSessionId: session.id } });
  } catch {
    // The stable Stripe idempotency key lets the next request recover the same session.
    throw new HttpError(503, 'ORDER_UPDATE_UNAVAILABLE', 'Checkout was created but could not be recorded. Retry with the same request id.');
  }
  return session.url;
}

async function resolveOrderCheckoutUrl(
  deps: BillingDependencies,
  order: {
    id: string;
    userId: string;
    courseId: string;
    instructorId: string;
    amountCents: number;
    currency: string;
    status: 'PENDING' | 'PAID' | 'EXPIRED' | 'FAILED';
    checkoutSessionId: string | null;
  },
  title: string,
): Promise<string | null> {
  const stripe = requireStripe(deps);
  if (order.status === 'PAID') throw new HttpError(409, 'ORDER_ALREADY_PAID', 'This course order has already been paid.');
  if (order.status !== 'PENDING') throw new HttpError(409, 'CHECKOUT_CLOSED', 'This checkout is closed. Start a new checkout request.');
  if (order.checkoutSessionId) {
    let existing: Stripe.Checkout.Session;
    try {
      existing = await stripe.checkout.sessions.retrieve(order.checkoutSessionId);
    } catch {
      throw stripeError();
    }
    if (existing.status === 'open' && existing.url) return existing.url;
    if (existing.status === 'expired') {
      await deps.prisma.order.updateMany({
        where: { id: order.id, status: 'PENDING' },
        data: { status: 'EXPIRED', fulfillmentStatus: 'FAILED' },
      });
      return null;
    }
    throw new HttpError(409, 'PAYMENT_PROCESSING', 'Stripe has completed this checkout; payment confirmation is pending.');
  }
  return createCheckoutSession(deps, { ...order, title });
}

function stripePaymentIntentId(value: Stripe.Checkout.Session['payment_intent']): string | null {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object' && 'id' in value) return value.id;
  return null;
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

async function recordIgnoredEvent(deps: BillingDependencies, event: Stripe.Event): Promise<void> {
  try {
    await deps.prisma.webhookEvent.create({
      data: { providerEventId: event.id, type: event.type, status: 'IGNORED' },
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
  }
}

async function fulfillPaidCheckout(deps: BillingDependencies, event: Stripe.Event, session: Stripe.Checkout.Session): Promise<void> {
  const orderId = session.metadata?.orderId;
  const paymentIntentId = stripePaymentIntentId(session.payment_intent);
  if (
    !orderId || !UuidSchema.safeParse(orderId).success || session.mode !== 'payment' ||
    session.payment_status !== 'paid' || session.amount_total === null || !session.currency || !paymentIntentId
  ) {
    await recordIgnoredEvent(deps, event);
    return;
  }
  const amountCents = session.amount_total;
  const currency = session.currency.toUpperCase();
  const paidAt = new Date(event.created * 1000);
  try {
    await deps.prisma.$transaction(async (tx) => {
      await tx.webhookEvent.create({
        data: { providerEventId: event.id, type: event.type, status: 'PROCESSED' },
      });
      const order = await tx.order.findUnique({ where: { id: orderId } });
      if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'Checkout order not found.');
      if (
        order.checkoutSessionId !== session.id || order.amountCents !== amountCents ||
        order.currency.trim().toUpperCase() !== currency ||
        session.metadata?.courseId !== order.courseId || session.metadata?.userId !== order.userId
      ) throw new HttpError(400, 'CHECKOUT_MISMATCH', 'Stripe checkout details do not match the stored order.');
      const existingPayment = await tx.payment.findUnique({ where: { orderId: order.id } });
      if (existingPayment) {
        if (
          order.status !== 'PAID' || existingPayment.stripePaymentIntentId !== paymentIntentId ||
          existingPayment.amountCents !== amountCents || existingPayment.currency.trim().toUpperCase() !== currency
        ) throw new HttpError(409, 'PAYMENT_CONFLICT', 'Payment conflicts with the existing order record.');
        return;
      }
      if (order.status !== 'PENDING') throw new HttpError(409, 'ORDER_NOT_PAYABLE', 'Order is no longer pending payment.');
      const payment = await tx.payment.create({
        data: {
          orderId: order.id,
          stripePaymentIntentId: paymentIntentId,
          amountCents,
          currency,
          paidAt,
        },
      });
      const netCents = Math.floor((amountCents * deps.config.instructorSharePercent) / 100);
      await tx.instructorEarning.create({
        data: {
          paymentId: payment.id,
          instructorId: order.instructorId,
          grossCents: amountCents,
          platformFeeCents: amountCents - netCents,
          netCents,
          currency,
        },
      });
      await tx.order.update({
        where: { id: order.id },
        data: { status: 'PAID', fulfillmentStatus: 'PENDING' },
      });
      await tx.fulfillmentTask.upsert({
        where: { orderId: order.id },
        create: { orderId: order.id, status: 'PENDING' },
        update: { status: 'PENDING', nextAttemptAt: new Date(), leaseUntil: null, lastError: null },
      });
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      const duplicateEvent = await deps.prisma.webhookEvent.findUnique({ where: { providerEventId: event.id } });
      if (duplicateEvent) return;
    }
    throw error;
  }
}

export function createBillingApp(deps: BillingDependencies): Express {
  const app = createApiApp();
  addHealthRoutes(app, async () => {
    if (deps.checkReadiness) await deps.checkReadiness();
    else await deps.prisma.$queryRaw`SELECT 1`;
  });

  app.post('/webhooks/stripe', asyncRoute(async (req, res) => {
    const stripe = requireStripe(deps);
    if (!deps.config.stripeWebhookSecret) {
      throw new HttpError(503, 'STRIPE_WEBHOOK_NOT_CONFIGURED', 'Stripe webhook verification is not configured.');
    }
    const signature = req.header('stripe-signature');
    const rawBody = req.rawBody ?? (Buffer.isBuffer(req.body) ? req.body : null);
    if (!signature || !rawBody) throw new HttpError(400, 'INVALID_WEBHOOK', 'Stripe signature and raw body are required.');
    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(rawBody, signature, deps.config.stripeWebhookSecret);
    } catch {
      throw new HttpError(400, 'INVALID_WEBHOOK_SIGNATURE', 'Stripe webhook signature is invalid.');
    }
    const existing = await deps.prisma.webhookEvent.findUnique({ where: { providerEventId: event.id } });
    if (existing) {
      sendData(res, 200, { received: true, duplicate: true });
      return;
    }
    if (event.type !== 'checkout.session.completed' && event.type !== 'checkout.session.async_payment_succeeded') {
      await recordIgnoredEvent(deps, event);
      sendData(res, 200, { received: true, ignored: true });
      return;
    }
    const session = event.data.object as Stripe.Checkout.Session;
    if (session.payment_status !== 'paid') {
      await recordIgnoredEvent(deps, event);
      sendData(res, 200, { received: true, ignored: true });
      return;
    }
    await fulfillPaidCheckout(deps, event, session);
    sendData(res, 200, { received: true });
  }));

  const api = express.Router();
  const requireBff = requireBffCaller(deps.config.auth);
  const requireUser = requireCurrentUser(deps.config.auth);
  api.post('/billing/checkout', requireBff, requireUser, asyncRoute(async (req, res) => {
    const user = requireRole(req, 'STUDENT');
    const input = CheckoutInputSchema.parse(req.body);
    const facts = await getPurchaseFacts(deps, input.courseId, user.id);
    if (!facts.published) throw new HttpError(404, 'NOT_FOUND', 'Published course not found.');
    if (facts.priceCents <= 0) throw new HttpError(422, 'FREE_COURSE_CHECKOUT', 'Free courses use the enrollment endpoint.');
    if (facts.alreadyEnrolled) throw new HttpError(409, 'ALREADY_ENROLLED', 'You are already enrolled in this course.');
    requireStripe(deps);

    let order = await deps.prisma.order.findUnique({
      where: { userId_clientRequestId: { userId: user.id, clientRequestId: input.clientRequestId } },
    });
    if (order && order.courseId !== facts.courseId) throw new HttpError(409, 'IDEMPOTENCY_KEY_REUSED', 'Client request id is already associated with another course.');
    if (!order) {
      const activeOrder = await deps.prisma.order.findFirst({
        where: { userId: user.id, courseId: facts.courseId, status: { in: ['PENDING', 'PAID'] } },
        orderBy: { createdAt: 'desc' },
      });
      if (activeOrder) order = activeOrder;
    }
    if (!order) {
      try {
        order = await deps.prisma.order.create({
          data: {
            userId: user.id,
            courseId: facts.courseId,
            instructorId: facts.instructorId,
            amountCents: facts.priceCents,
            currency: facts.currency.toUpperCase(),
            clientRequestId: input.clientRequestId,
          },
        });
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        order = await deps.prisma.order.findFirst({
          where: { userId: user.id, courseId: facts.courseId, status: { in: ['PENDING', 'PAID'] } },
          orderBy: { createdAt: 'desc' },
        });
        if (!order) throw new HttpError(409, 'CHECKOUT_CONFLICT', 'A checkout was created concurrently. Retry with the same request id.');
      }
    }
    const checkoutUrl = await resolveOrderCheckoutUrl(deps, order, facts.title);
    if (!checkoutUrl) {
      if (order.clientRequestId === input.clientRequestId) {
        throw new HttpError(409, 'CHECKOUT_CLOSED', 'This checkout expired. Start a new checkout request.');
      }
      const replacement = await deps.prisma.order.create({
        data: {
          userId: user.id,
          courseId: facts.courseId,
          instructorId: facts.instructorId,
          amountCents: facts.priceCents,
          currency: facts.currency.toUpperCase(),
          clientRequestId: input.clientRequestId,
        },
      });
      const replacementUrl = await createCheckoutSession(deps, {
        id: replacement.id,
        userId: user.id,
        courseId: facts.courseId,
        title: facts.title,
        amountCents: facts.priceCents,
        currency: facts.currency,
      });
      sendData(res, 201, { orderId: replacement.id, checkoutUrl: replacementUrl });
      return;
    }
    sendData(res, 201, { orderId: order.id, checkoutUrl });
  }));

  api.get('/billing/orders', requireBff, requireUser, asyncRoute(async (req, res) => {
    const user = requireRole(req, 'STUDENT');
    const { page, pageSize } = PaginationQuerySchema.parse(req.query);
    const where = { userId: user.id };
    const [items, total] = await Promise.all([
      deps.prisma.order.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      }),
      deps.prisma.order.count({ where }),
    ]);
    sendData(res, 200, { items: items.map(orderDto), page, pageSize, total });
  }));

  api.get('/billing/orders/:id', requireBff, requireUser, asyncRoute(async (req, res) => {
    const id = uuidParam(req.params.id, 'Order id');
    const user = requiredIdentity(req);
    const order = await deps.prisma.order.findUnique({ where: { id } });
    if (!order) throw new HttpError(404, 'NOT_FOUND', 'Order not found.');
    if (order.userId !== user.id && user.role !== 'ADMIN') throw new HttpError(403, 'FORBIDDEN', 'Order access is not allowed.');
    sendData(res, 200, orderDto(order));
  }));

  api.get('/billing/admin/orders', requireBff, requireUser, asyncRoute(async (req, res) => {
    requireRole(req, 'ADMIN');
    const { page, pageSize } = PaginationQuerySchema.parse(req.query);
    const [items, total] = await Promise.all([
      deps.prisma.order.findMany({
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      }),
      deps.prisma.order.count(),
    ]);
    sendData(res, 200, { items: items.map(orderDto), page, pageSize, total });
  }));

  api.get('/billing/instructor/earnings', requireBff, requireUser, asyncRoute(async (req, res) => {
    const user = requireRole(req, 'INSTRUCTOR');
    const { page, pageSize } = PaginationQuerySchema.parse(req.query);
    const where = { instructorId: user.id };
    const [pageItems, total, allItems] = await Promise.all([
      deps.prisma.instructorEarning.findMany({
        where,
        include: { payment: { include: { order: true } } },
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      }),
      deps.prisma.instructorEarning.count({ where }),
      deps.prisma.instructorEarning.findMany({
        where,
        select: { netCents: true, grossCents: true, currency: true, createdAt: true },
        orderBy: { createdAt: 'asc' },
      }),
    ]);
    const grossCents = allItems.reduce((sum, item) => sum + item.grossCents, 0);
    const netCents = allItems.reduce((sum, item) => sum + item.netCents, 0);
    const seriesMap = new Map<string, number>();
    for (const item of allItems) {
      const date = item.createdAt.toISOString().slice(0, 10);
      seriesMap.set(date, (seriesMap.get(date) ?? 0) + item.netCents);
    }
    const items = pageItems.map((item) => ({
      id: item.id,
      courseId: item.payment.order.courseId,
      amountCents: item.grossCents,
      netCents: item.netCents,
      createdAt: item.createdAt.toISOString(),
    }));
    sendData(res, 200, {
      currency: allItems[0]?.currency.trim() ?? 'USD',
      grossCents,
      netCents,
      series: [...seriesMap.entries()].map(([date, amount]) => ({ date, netCents: amount })),
      items,
      page,
      pageSize,
      total,
    });
  }));

  app.use('/api/v1', api);
  addFinalErrorHandlers(app);
  return app;
}
