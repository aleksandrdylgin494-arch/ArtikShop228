import dotenv from 'dotenv';
dotenv.config();

import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import JSZip from 'jszip';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';

import {
  UPLOADS_DIR,
  addNotification,
  getDb,
  getPublicSettings,
  nextId,
  saveDb,
  writeAuditLog,
} from './server/db';
import {
  buildOtpAuthUri,
  checkRateLimit,
  csvEscape,
  generateToken,
  generateTotpSecret,
  hashPassword,
  safeEqual,
  sanitizeHttpUrl,
  signRobokassaPayment,
  verifyPassword,
  verifyRobokassaResult,
  verifyTotp,
} from './server/security';
import { getVpsBlueprintFiles } from './server/vpsBlueprint';
import type { AdminDashboardMetrics, Order, OrderItem, OrderStatus, ServiceTaskStatus, TicketStatus } from './src/types';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// In-memory admin sessions (never stored in browser localStorage)
interface AdminSession {
  token: string;
  login: string;
  role: string;
  telegramId: string;
  createdAt: number;
  expiresAt: number;
}
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const adminSessions = new Map<string, AdminSession>();

// Ensure uploads directory exists
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const ALLOWED_IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);
const ALLOWED_FILE_EXT = new Set([
  '.jpg', '.jpeg', '.png', '.webp', '.pdf', '.zip', '.rar', '.7z',
  '.txt', '.json', '.psd', '.fig', '.mp4', '.mov', '.svg', '.doc', '.docx',
]);

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      const safeExt = ALLOWED_FILE_EXT.has(ext) ? ext : '.bin';
      cb(null, `${crypto.randomUUID()}${safeExt}`);
    },
  }),
  limits: { fileSize: 25 * 1024 * 1024 },
});

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function getBearerToken(req: Request): string {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return '';
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = getBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Требуется авторизация владельца.' });
    return;
  }
  const session = adminSessions.get(token);
  if (!session || session.expiresAt < Date.now()) {
    adminSessions.delete(token);
    res.status(401).json({ error: 'Сессия истекла. Войдите снова.' });
    return;
  }
  (req as Request & { adminSession?: AdminSession }).adminSession = session;
  next();
}

function getAdminSession(req: Request): AdminSession {
  return (req as Request & { adminSession?: AdminSession }).adminSession!;
}

function isEnvAdminConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0);
}

function calculateOrderPrices(
  rawItems: Array<{ type: 'product' | 'service'; refId: number; quantity: number }>,
  promocodeRaw?: string
): {
  items: OrderItem[];
  subtotalRub: number;
  discountRub: number;
  totalRub: number;
  totalStars: number;
  appliedPromo: string | null;
  error?: string;
} {
  const db = getDb();
  const items: OrderItem[] = [];
  let subtotalRub = 0;
  let totalStars = 0;

  for (const entry of rawItems) {
    const qty = Math.max(1, Math.min(99, Math.floor(entry.quantity || 1)));
    if (entry.type === 'product') {
      const product = db.products.find((p) => p.id === entry.refId && p.status === 'published');
      if (!product) return { items: [], subtotalRub: 0, discountRub: 0, totalRub: 0, totalStars: 0, appliedPromo: null, error: 'Товар не найден или снят с публикации.' };
      if (product.stock !== null && product.stock < qty) {
        return { items: [], subtotalRub: 0, discountRub: 0, totalRub: 0, totalStars: 0, appliedPromo: null, error: `Недостаточно остатка для «${product.title}».` };
      }
      const stars = product.priceStars > 0 ? product.priceStars : Math.max(1, Math.ceil(product.priceRub / (db.settings.starsRateRub || 1.7)));
      items.push({
        type: 'product',
        refId: product.id,
        title: product.title,
        unitPriceRub: product.priceRub,
        unitPriceStars: stars,
        quantity: qty,
      });
      subtotalRub += product.priceRub * qty;
      totalStars += stars * qty;
    } else {
      const svc = db.services.find((s) => s.id === entry.refId && s.status === 'published');
      if (!svc) return { items: [], subtotalRub: 0, discountRub: 0, totalRub: 0, totalStars: 0, appliedPromo: null, error: 'Услуга не найдена или недоступна.' };
      if (!svc.acceptingOrders) {
        return { items: [], subtotalRub: 0, discountRub: 0, totalRub: 0, totalStars: 0, appliedPromo: null, error: `Приём заказов по услуге «${svc.title}» временно приостановлен.` };
      }
      const stars = svc.priceStars > 0 ? svc.priceStars : Math.max(1, Math.ceil(svc.priceRub / (db.settings.starsRateRub || 1.7)));
      items.push({
        type: 'service',
        refId: svc.id,
        title: svc.title,
        unitPriceRub: svc.priceRub,
        unitPriceStars: stars,
        quantity: 1,
      });
      subtotalRub += svc.priceRub;
      totalStars += stars;
    }
  }

  let discountRub = 0;
  let appliedPromo: string | null = null;
  if (promocodeRaw && promocodeRaw.trim()) {
    const code = promocodeRaw.trim().toUpperCase();
    const promo = db.promocodes.find((p) => p.code.toUpperCase() === code && p.isActive);
    if (!promo) {
      return { items, subtotalRub, discountRub: 0, totalRub: subtotalRub, totalStars, appliedPromo: null, error: 'Промокод не найден или отключён.' };
    }
    if (promo.expiresAt && new Date(promo.expiresAt).getTime() < Date.now()) {
      return { items, subtotalRub, discountRub: 0, totalRub: subtotalRub, totalStars, appliedPromo: null, error: 'Срок действия промокода истёк.' };
    }
    if (promo.maxUses !== null && promo.usedCount >= promo.maxUses) {
      return { items, subtotalRub, discountRub: 0, totalRub: subtotalRub, totalStars, appliedPromo: null, error: 'Лимит использований промокода исчерпан.' };
    }
    const eligibleSubtotal =
      promo.productIds.length === 0
        ? subtotalRub
        : items
            .filter((i) => i.type === 'product' && promo.productIds.includes(i.refId))
            .reduce((acc, i) => acc + i.unitPriceRub * i.quantity, 0);
    if (eligibleSubtotal <= 0) {
      return { items, subtotalRub, discountRub: 0, totalRub: subtotalRub, totalStars, appliedPromo: null, error: 'Промокод не применим к выбранным позициям.' };
    }
    discountRub =
      promo.discountType === 'percent'
        ? Math.min(eligibleSubtotal, Math.round((eligibleSubtotal * promo.value) / 100))
        : Math.min(eligibleSubtotal, promo.value);
    appliedPromo = promo.code;
  }

  const totalRub = Math.max(0, Math.round((subtotalRub - discountRub) * 100) / 100);
  const ratio = subtotalRub > 0 ? totalRub / subtotalRub : 1;
  const finalStars = Math.max(1, Math.round(totalStars * ratio));

  return {
    items,
    subtotalRub: Math.round(subtotalRub * 100) / 100,
    discountRub: Math.round(discountRub * 100) / 100,
    totalRub,
    totalStars: totalRub === 0 ? 0 : finalStars,
    appliedPromo,
  };
}

function fulfillOrderPaid(order: Order, provider: 'robokassa' | 'stars', chargeId: string, ip: string): void {
  const db = getDb();
  if (['paid', 'delivered', 'confirmed', 'refunded'].includes(order.status)) {
    return; // idempotent
  }
  order.status = 'paid';
  order.updatedAt = new Date().toISOString();

  db.payments.unshift({
    id: nextId('payment'),
    orderId: order.id,
    provider,
    transactionId: chargeId,
    amountRub: order.totalRub,
    amountStars: order.totalStars,
    feeRub: 0,
    status: 'success',
    refundAmountRub: 0,
    rawSummary: provider === 'robokassa' ? 'Подтверждённый платёж Robokassa' : 'Подтверждённый платёж Telegram Stars',
    verifiedSignature: true,
    createdAt: new Date().toISOString(),
  });

  // NPD Receipt control (2.4M annual limit)
  const year = new Date().getFullYear();
  const usedYear = db.receipts
    .filter((r) => r.status === 'issued' && new Date(r.createdAt).getFullYear() === year)
    .reduce((sum, r) => sum + r.amountRub, 0);
  const exceedsLimit = usedYear + order.totalRub > db.settings.npdAnnualLimitRub;
  db.receipts.unshift({
    id: nextId('receipt'),
    orderId: order.id,
    amountRub: order.totalRub,
    itemName: order.items.map((i) => i.title).join(', ').slice(0, 180) || `Заказ #${order.id}`,
    status: exceedsLimit ? 'error' : 'pending',
    receiptNumber: null,
    provider: 'robochecks_smz',
    errorText: exceedsLimit ? 'Превышение годового лимита НПД 2 400 000 ₽' : null,
    createdAt: new Date().toISOString(),
  });

  // Auto-delivery tokens for products and service tasks for services
  let hasProducts = false;
  let hasServices = false;
  for (const item of order.items) {
    if (item.type === 'product') {
      hasProducts = true;
      const product = db.products.find((p) => p.id === item.refId);
      if (product) {
        if (product.stock !== null) {
          product.stock = Math.max(0, product.stock - item.quantity);
        }
        if (product.digitalFileId) {
          order.downloadTokens.push({
            token: generateToken(24),
            productId: product.id,
            fileName: product.digitalFileName || 'digital-file',
            expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString(),
            downloadedAt: null,
            downloadCount: 0,
          });
        }
      }
    } else {
      hasServices = true;
      db.serviceTasks.unshift({
        id: nextId('serviceTask'),
        orderId: order.id,
        serviceId: item.refId,
        serviceTitle: item.title,
        buyerName: order.buyerName,
        buyerTelegramId: order.buyerTelegramId,
        status: 'new',
        brief: order.comment || 'Без дополнительного описания',
        comments: [],
        resultFileId: null,
        resultFileName: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }
  }

  if (hasProducts && !hasServices && order.downloadTokens.length > 0) {
    order.status = 'delivered';
  } else if (hasServices) {
    order.status = 'processing';
  }

  addNotification('admin', 'payment_success', `Оплата заказа #${order.id}`, `${order.buyerName} оплатил ${order.totalRub} ₽ (${provider}).`);
  addNotification('buyer', 'order_paid', `Заказ #${order.id} оплачен`, hasServices ? 'Ожидайте, продавец ответит и приступит к услуге.' : 'Файлы автовыдачи доступны в заказе.', order.buyerUserId);
  writeAuditLog(provider, 'system', 'payment_confirmed', `order:${order.id}`, `Подтверждён платёж ${order.totalRub} ₽`, ip);
  saveDb();
}

// ============================================================
// ROBOTS.TXT
// ============================================================
app.get('/robots.txt', (_req, res) => {
  res.type('text/plain').send('User-agent: *\nDisallow: /admin\nDisallow: /api/download/\nDisallow: /api/admin/\n');
});

// ============================================================
// PUBLIC STOREFRONT API
// ============================================================
app.get('/api/public/bootstrap', (_req, res) => {
  const db = getDb();
  const categories = [...db.categories].filter((c) => c.isActive).sort((a, b) => a.sortOrder - b.sortOrder);
  const products = db.products
    .filter((p) => p.status === 'published')
    .map(({ digitalFileId: _hidden, ...pub }) => ({
      ...pub,
      hasDigitalFile: Boolean(_hidden),
    }));
  const services = db.services.filter((s) => s.status === 'published');
  res.json({
    design: db.designSettings,
    settings: getPublicSettings(),
    categories,
    products,
    services,
    legalPages: db.legalPages,
    stats: {
      productsCount: products.length,
      servicesCount: services.length,
      categoriesCount: categories.length,
    },
  });
});

app.get('/api/public/products/:id', (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const product = db.products.find((p) => p.id === id && p.status === 'published');
  if (!product) {
    res.status(404).json({ error: 'Товар не найден.' });
    return;
  }
  const { digitalFileId, ...pub } = product;
  const reviews = db.reviews.filter((r) => r.productId === id && !r.isHidden);
  res.json({ product: { ...pub, hasDigitalFile: Boolean(digitalFileId) }, reviews });
});

app.get('/api/uploads/:fileId', (req, res) => {
  const db = getDb();
  const fileRec = db.files.find((f) => f.id === req.params.fileId && f.visibility === 'public_image');
  if (!fileRec) {
    res.status(404).json({ error: 'Файл не найден.' });
    return;
  }
  const resolved = path.resolve(UPLOADS_DIR, path.basename(fileRec.storedName));
  if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'Файл отсутствует.' });
    return;
  }
  res.setHeader('Content-Type', fileRec.mimeType);
  res.sendFile(resolved);
});

app.get('/api/download/:token', (req, res) => {
  const db = getDb();
  const token = String(req.params.token || '');
  const order = db.orders.find((o) => o.downloadTokens.some((t) => t.token === token));
  if (!order) {
    res.status(404).json({ error: 'Ссылка выдачи не найдена.' });
    return;
  }
  const entry = order.downloadTokens.find((t) => t.token === token)!;
  if (new Date(entry.expiresAt).getTime() < Date.now()) {
    res.status(410).json({ error: 'Срок действия ссылки истёк.' });
    return;
  }
  const product = db.products.find((p) => p.id === entry.productId);
  if (!product || !product.digitalFileId) {
    res.status(404).json({ error: 'Цифровой файл не привязан.' });
    return;
  }
  const fileRec = db.files.find((f) => f.id === product.digitalFileId);
  if (!fileRec) {
    res.status(404).json({ error: 'Файл не найден в хранилище.' });
    return;
  }
  const resolved = path.resolve(UPLOADS_DIR, path.basename(fileRec.storedName));
  if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'Файл недоступен на диске.' });
    return;
  }
  entry.downloadCount += 1;
  entry.downloadedAt = entry.downloadedAt || new Date().toISOString();
  saveDb();
  res.download(resolved, fileRec.originalName);
});

app.post('/api/cart/apply-promo', (req, res) => {
  const schema = z.object({
    items: z.array(z.object({ type: z.enum(['product', 'service']), refId: z.number().int().positive(), quantity: z.number().int().min(1).max(99) })),
    promocode: z.string().max(64).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Некорректные данные корзины.' });
    return;
  }
  const calc = calculateOrderPrices(parsed.data.items, parsed.data.promocode);
  if (calc.error) {
    res.status(400).json({ error: calc.error });
    return;
  }
  res.json(calc);
});

app.post('/api/orders', (req, res) => {
  const ip = getClientIp(req);
  const schema = z.object({
    buyerName: z.string().trim().min(2).max(120),
    buyerEmail: z.string().trim().email('Укажите корректный email.'),
    buyerTelegramId: z.string().trim().max(40).optional().default(''),
    comment: z.string().trim().max(1500).optional().default(''),
    promocode: z.string().trim().max(64).optional().default(''),
    paymentMethod: z.enum(['robokassa', 'stars']),
    acceptedOffer: z.literal(true, { message: 'Необходимо принять условия публичной оферты.' }),
    items: z.array(z.object({ type: z.enum(['product', 'service']), refId: z.number().int().positive(), quantity: z.number().int().min(1).max(99) })).min(1),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Проверьте данные заказа.' });
    return;
  }

  const db = getDb();
  const normalizedEmail = parsed.data.buyerEmail.toLowerCase();
  let buyer = db.users.find((u) => u.email.toLowerCase() === normalizedEmail || (parsed.data.buyerTelegramId && u.telegramId === parsed.data.buyerTelegramId));
  if (buyer?.isBanned) {
    res.status(403).json({ error: `Доступ ограничен. Причина: ${buyer.banReason || 'нарушение правил'}.` });
    return;
  }

  const calc = calculateOrderPrices(parsed.data.items, parsed.data.promocode);
  if (calc.error) {
    res.status(400).json({ error: calc.error });
    return;
  }

  if (!buyer) {
    buyer = {
      id: nextId('user'),
      name: parsed.data.buyerName,
      email: normalizedEmail,
      telegramId: parsed.data.buyerTelegramId || null,
      telegramUsername: null,
      acceptedTermsAt: new Date().toISOString(),
      isBanned: false,
      banReason: null,
      createdAt: new Date().toISOString(),
    };
    db.users.unshift(buyer);
  } else {
    buyer.name = parsed.data.buyerName;
    if (parsed.data.buyerTelegramId) buyer.telegramId = parsed.data.buyerTelegramId;
  }

  if (calc.appliedPromo) {
    const promo = db.promocodes.find((p) => p.code === calc.appliedPromo);
    if (promo) promo.usedCount += 1;
  }

  const now = new Date().toISOString();
  const order: Order = {
    id: nextId('order'),
    buyerUserId: buyer.id,
    buyerName: buyer.name,
    buyerEmail: buyer.email,
    buyerTelegramId: buyer.telegramId,
    items: calc.items,
    subtotalRub: calc.subtotalRub,
    discountRub: calc.discountRub,
    totalRub: calc.totalRub,
    totalStars: calc.totalStars,
    promocode: calc.appliedPromo,
    paymentMethod: parsed.data.paymentMethod,
    status: 'pending',
    acceptedOfferAt: now,
    acceptedIp: ip,
    comment: parsed.data.comment,
    downloadTokens: [],
    confirmedAt: null,
    disputeReason: null,
    createdAt: now,
    updatedAt: now,
  };
  db.orders.unshift(order);

  let paymentUrl: string | null = null;
  let paymentNote = '';
  if (order.paymentMethod === 'robokassa') {
    const rkLogin = process.env.ROBOKASSA_LOGIN || '';
    const rkPass1 = process.env.ROBOKASSA_PASS1 || '';
    if (rkLogin && rkPass1) {
      const outSum = order.totalRub.toFixed(2);
      const sig = signRobokassaPayment(rkLogin, outSum, order.id, rkPass1);
      const params = new URLSearchParams({
        MerchantLogin: rkLogin,
        OutSum: outSum,
        InvId: String(order.id),
        Description: `Заказ #${order.id} ARTIKSHOP`,
        SignatureValue: sig,
        IsTest: process.env.ROBOKASSA_TEST === '0' ? '0' : '1',
      });
      paymentUrl = `https://auth.robokassa.ru/Merchant/Index.aspx?${params.toString()}`;
    } else {
      paymentNote = 'Секреты Robokassa не заданы в окружении предпросмотра — заказ создан и ожидает подключения боевых ключей на сервере.';
    }
  } else {
    paymentNote = 'Оплата Telegram Stars (XTR) инициируется ботом aiogram 3 внутри Telegram Mini App.';
  }

  addNotification('admin', 'new_order', `Новый заказ #${order.id}`, `${order.buyerName} оформил заказ на ${order.totalRub} ₽ (${order.paymentMethod}).`);
  writeAuditLog(order.buyerEmail, 'buyer', 'order_created', `order:${order.id}`, `Создан заказ на ${order.totalRub} ₽`, ip);
  saveDb();

  res.status(201).json({ order, paymentUrl, paymentNote });
});

app.get('/api/orders/:id', (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const order = db.orders.find((o) => o.id === id);
  if (!order) {
    res.status(404).json({ error: 'Заказ не найден.' });
    return;
  }
  const receipt = db.receipts.find((r) => r.orderId === id) || null;
  const tasks = db.serviceTasks.filter((t) => t.orderId === id);
  res.json({ order, receipt, serviceTasks: tasks });
});

app.post('/api/orders/:id/confirm', (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const order = db.orders.find((o) => o.id === id);
  if (!order) {
    res.status(404).json({ error: 'Заказ не найден.' });
    return;
  }
  if (!['paid', 'ready', 'delivered', 'processing', 'in_progress'].includes(order.status)) {
    res.status(400).json({ error: 'Подтвердить получение можно только после оплаты.' });
    return;
  }
  order.status = 'confirmed';
  order.confirmedAt = new Date().toISOString();
  order.updatedAt = new Date().toISOString();
  addNotification('admin', 'order_confirmed', `Получение подтверждено #${order.id}`, `${order.buyerName} подтвердил получение заказа.`);
  saveDb();
  res.json({ order });
});

app.post('/api/orders/:id/dispute', (req, res) => {
  const id = Number(req.params.id);
  const reason = String(req.body?.reason || '').trim().slice(0, 1000);
  if (reason.length < 5) {
    res.status(400).json({ error: 'Опишите причину обращения (минимум 5 символов).' });
    return;
  }
  const db = getDb();
  const order = db.orders.find((o) => o.id === id);
  if (!order) {
    res.status(404).json({ error: 'Заказ не найден.' });
    return;
  }
  order.status = 'dispute';
  order.disputeReason = reason;
  order.updatedAt = new Date().toISOString();
  addNotification('admin', 'order_dispute', `Спор по заказу #${order.id}`, reason);
  saveDb();
  res.json({ order });
});

app.post('/api/orders/:id/refund-request', (req, res) => {
  const id = Number(req.params.id);
  const reason = String(req.body?.reason || '').trim().slice(0, 1000);
  if (reason.length < 5) {
    res.status(400).json({ error: 'Укажите причину возврата.' });
    return;
  }
  const db = getDb();
  const order = db.orders.find((o) => o.id === id);
  if (!order) {
    res.status(404).json({ error: 'Заказ не найден.' });
    return;
  }
  const refund = {
    id: nextId('refund'),
    orderId: order.id,
    buyerName: order.buyerName,
    amountRub: order.totalRub,
    amountStars: order.totalStars,
    provider: order.paymentMethod,
    reason,
    status: 'requested' as const,
    resolutionComment: '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  db.refunds.unshift(refund);
  addNotification('admin', 'refund_request', `Запрос возврата #${order.id}`, `${order.buyerName}: ${reason}`);
  saveDb();
  res.status(201).json({ refund });
});

app.post('/api/orders/:id/review', (req, res) => {
  const id = Number(req.params.id);
  const schema = z.object({
    productId: z.number().int().positive(),
    rating: z.number().int().min(1).max(5),
    text: z.string().trim().min(5).max(1000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Проверьте оценку и текст отзыва.' });
    return;
  }
  const db = getDb();
  const order = db.orders.find((o) => o.id === id && ['delivered', 'confirmed', 'paid'].includes(o.status));
  if (!order) {
    res.status(400).json({ error: 'Отзыв можно оставить только к оплаченному заказу.' });
    return;
  }
  const review = {
    id: nextId('review'),
    orderId: order.id,
    productId: parsed.data.productId,
    buyerName: order.buyerName,
    rating: parsed.data.rating,
    text: parsed.data.text,
    adminReply: null,
    isHidden: false,
    createdAt: new Date().toISOString(),
  };
  db.reviews.unshift(review);
  saveDb();
  res.status(201).json({ review });
});

// Robokassa Result URL Webhook (MD5 signature strictly verified)
app.post('/robokassa/result', (req, res) => {
  const ip = getClientIp(req);
  const outSum = String(req.body?.OutSum || '');
  const invId = String(req.body?.InvId || '');
  const signature = String(req.body?.SignatureValue || '');
  const pass2 = process.env.ROBOKASSA_PASS2 || '';
  const db = getDb();
  const orderId = /^\d+$/.test(invId) ? Number(invId) : null;

  const valid = Boolean(pass2) && verifyRobokassaResult(outSum, invId, pass2, signature);
  db.paymentLogs.unshift({
    id: nextId('paymentLog'),
    provider: 'robokassa',
    orderId,
    payload: { OutSum: outSum, InvId: invId },
    signatureValid: valid,
    resultText: valid ? 'signature_verified' : 'invalid_signature',
    ip,
    createdAt: new Date().toISOString(),
  });
  saveDb();

  if (!valid || orderId === null) {
    res.status(400).type('text/plain').send('bad sign');
    return;
  }
  const order = db.orders.find((o) => o.id === orderId);
  if (!order) {
    res.status(404).type('text/plain').send('order not found');
    return;
  }
  if (Math.abs(order.totalRub - Number(outSum)) > 0.01) {
    res.status(400).type('text/plain').send('amount mismatch');
    return;
  }
  fulfillOrderPaid(order, 'robokassa', `rk-${orderId}`, ip);
  res.type('text/plain').send(`OK${invId}`);
});

app.post('/api/buyer/lookup', (req, res) => {
  const query = String(req.body?.query || '').trim().toLowerCase();
  if (!query || query.length < 3) {
    res.status(400).json({ error: 'Введите email или Telegram ID.' });
    return;
  }
  const db = getDb();
  const user = db.users.find((u) => u.email.toLowerCase() === query || (u.telegramId && u.telegramId.toLowerCase() === query));
  if (!user) {
    res.json({ user: null, orders: [], serviceTasks: [], tickets: [], notifications: [] });
    return;
  }
  const orders = db.orders.filter((o) => o.buyerUserId === user.id);
  const serviceTasks = db.serviceTasks.filter((t) => orders.some((o) => o.id === t.orderId));
  const tickets = db.supportTickets.filter((t) => t.buyerUserId === user.id || t.buyerContact.toLowerCase() === user.email.toLowerCase());
  const notifications = db.notifications.filter((n) => n.audience === 'buyer' && n.buyerUserId === user.id);
  res.json({ user, orders, serviceTasks, tickets, notifications });
});

app.post('/api/telegram/link-token', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const db = getDb();
  const user = db.users.find((u) => u.email.toLowerCase() === email);
  if (!user) {
    res.status(404).json({ error: 'Сначала оформите заказ с этим email, чтобы создать профиль.' });
    return;
  }
  const token = generateToken(16);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  db.telegramLinkTokens = db.telegramLinkTokens.filter((t) => t.userId !== user.id);
  db.telegramLinkTokens.push({ token, userId: user.id, expiresAt });
  saveDb();
  res.json({ token, expiresAt });
});

app.post('/api/support/tickets', upload.single('attachment'), (req, res) => {
  const schema = z.object({
    buyerName: z.string().trim().min(2).max(120),
    buyerContact: z.string().trim().min(3).max(160),
    orderId: z.string().optional(),
    subject: z.string().trim().min(3).max(160),
    message: z.string().trim().min(5).max(2500),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Заполните тему, контакт и описание обращения.' });
    return;
  }
  const db = getDb();
  let attachmentName: string | null = null;
  if (req.file) {
    const fileId = crypto.randomUUID();
    db.files.unshift({
      id: fileId,
      originalName: path.basename(req.file.originalname || 'attachment'),
      storedName: req.file.filename,
      mimeType: req.file.mimetype || 'application/octet-stream',
      sizeBytes: req.file.size,
      visibility: 'support_attachment',
      linkedProductId: null,
      createdAt: new Date().toISOString(),
    });
    attachmentName = path.basename(req.file.originalname || 'attachment');
  }

  const buyer = db.users.find((u) => u.email.toLowerCase() === parsed.data.buyerContact.toLowerCase());
  const orderIdNum = parsed.data.orderId && /^\d+$/.test(parsed.data.orderId) ? Number(parsed.data.orderId) : null;
  const now = new Date().toISOString();
  const ticket = {
    id: nextId('ticket'),
    buyerUserId: buyer?.id ?? null,
    buyerName: parsed.data.buyerName,
    buyerContact: parsed.data.buyerContact,
    orderId: orderIdNum,
    subject: parsed.data.subject,
    status: 'new' as TicketStatus,
    messages: [{ sender: 'buyer' as const, text: parsed.data.message, attachmentName, createdAt: now }],
    createdAt: now,
    updatedAt: now,
  };
  db.supportTickets.unshift(ticket);
  addNotification('admin', 'support_ticket', `Новое обращение #${ticket.id}`, `${ticket.buyerName}: ${ticket.subject}`);
  saveDb();
  res.status(201).json({ ticket });
});

app.get('/api/support/tickets', (req, res) => {
  const contact = String(req.query.contact || '').trim().toLowerCase();
  const db = getDb();
  if (!contact) {
    res.json({ tickets: [] });
    return;
  }
  const tickets = db.supportTickets.filter((t) => t.buyerContact.toLowerCase() === contact);
  res.json({ tickets });
});

// ============================================================
// ADMIN AUTH (First-run claim OR server env password + optional TOTP 2FA)
// ============================================================
app.get('/api/admin/auth/status', (_req, res) => {
  const db = getDb();
  const envConfigured = isEnvAdminConfigured();
  const claimed = Boolean(db.adminAuth.passwordHash);
  res.json({
    setupRequired: !envConfigured && !claimed,
    totpEnabled: db.adminAuth.totpEnabled && Boolean(db.adminAuth.totpSecret),
    loginHint: db.adminAuth.login,
    telegramIdRequired: Boolean(process.env.ADMIN_TELEGRAM_ID || db.adminAuth.telegramId),
  });
});

app.post('/api/admin/auth/claim', (req, res) => {
  const ip = getClientIp(req);
  const db = getDb();
  if (isEnvAdminConfigured() || db.adminAuth.passwordHash) {
    res.status(409).json({ error: 'Учётная запись владельца уже активирована.' });
    return;
  }
  const schema = z.object({
    login: z.string().trim().min(3).max(40),
    password: z.string().min(8).max(128),
    telegramId: z.string().trim().regex(/^\d{5,20}$/, 'Укажите числовой Telegram ID владельца.'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Проверьте данные активации.' });
    return;
  }

  db.adminAuth.login = parsed.data.login;
  db.adminAuth.passwordHash = hashPassword(parsed.data.password);
  db.adminAuth.telegramId = parsed.data.telegramId;
  db.adminAuth.claimedAt = new Date().toISOString();
  db.settings.ownerTelegramId = parsed.data.telegramId;
  if (db.staff[0]) {
    db.staff[0].login = parsed.data.login;
    db.staff[0].telegramId = parsed.data.telegramId;
    db.staff[0].lastLoginAt = new Date().toISOString();
  }

  const token = generateToken(32);
  adminSessions.set(token, {
    token,
    login: parsed.data.login,
    role: 'owner',
    telegramId: parsed.data.telegramId,
    createdAt: Date.now(),
    expiresAt: Date.now() + SESSION_TTL_MS,
  });

  writeAuditLog(parsed.data.login, 'owner', 'owner_claimed', 'admin_auth', 'Первичная активация доступа владельца', ip);
  saveDb();
  res.json({ token, login: parsed.data.login, role: 'owner', telegramId: parsed.data.telegramId });
});

app.post('/api/admin/auth/login', (req, res) => {
  const ip = getClientIp(req);
  const limit = checkRateLimit(`admin-login:${ip}`, 8, 5 * 60 * 1000);
  if (!limit.allowed) {
    res.status(429).json({ error: `Слишком много попыток входа. Повторите через ${limit.retryAfterSec} сек.` });
    return;
  }
  const db = getDb();
  const login = String(req.body?.login || '').trim();
  const password = String(req.body?.password || '');
  const telegramId = String(req.body?.telegramId || '').trim();
  const totpCode = String(req.body?.totpCode || '').trim();

  const envPassword = process.env.ADMIN_PASSWORD || '';
  const expectedTgId = process.env.ADMIN_TELEGRAM_ID || db.adminAuth.telegramId;

  let passwordOk = false;
  if (envPassword) {
    passwordOk = safeEqual(password, envPassword);
  } else if (db.adminAuth.passwordHash) {
    passwordOk = verifyPassword(password, db.adminAuth.passwordHash);
  }

  if (!passwordOk || !safeEqual(login, db.adminAuth.login)) {
    writeAuditLog(login || 'unknown', 'guest', 'login_failed', 'admin_auth', 'Неверный логин или пароль', ip);
    res.status(403).json({ error: 'Неверные учётные данные.' });
    return;
  }
  if (expectedTgId && !safeEqual(telegramId, expectedTgId)) {
    writeAuditLog(login, 'guest', 'login_failed', 'admin_auth', 'Несоответствие Telegram ID владельца', ip);
    res.status(403).json({ error: 'Доступ разрешён только владельцу (неверный Telegram ID).' });
    return;
  }
  if (db.adminAuth.totpEnabled && db.adminAuth.totpSecret) {
    const ok = verifyTotp(db.adminAuth.totpSecret, totpCode);
    if (!ok) {
      writeAuditLog(login, 'guest', 'login_2fa_failed', 'admin_auth', 'Неверный код 2FA', ip);
      res.status(403).json({ error: 'Неверный код двухфакторной аутентификации (2FA).' });
      return;
    }
  }

  const token = generateToken(32);
  adminSessions.set(token, {
    token,
    login: db.adminAuth.login,
    role: 'owner',
    telegramId: expectedTgId,
    createdAt: Date.now(),
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  if (db.staff[0]) db.staff[0].lastLoginAt = new Date().toISOString();
  writeAuditLog(db.adminAuth.login, 'owner', 'login_success', 'admin_auth', 'Вход в панель управления', ip);
  saveDb();

  res.json({
    token,
    login: db.adminAuth.login,
    role: 'owner',
    telegramId: expectedTgId,
    totpEnabled: db.adminAuth.totpEnabled,
  });
});

app.post('/api/admin/auth/logout', requireAdmin, (req, res) => {
  const token = getBearerToken(req);
  const s = getAdminSession(req);
  adminSessions.delete(token);
  writeAuditLog(s.login, s.role, 'logout', 'admin_auth', 'Выход из панели управления', getClientIp(req));
  res.json({ ok: true });
});

app.post('/api/admin/security/totp/setup', requireAdmin, (req, res) => {
  const db = getDb();
  const secret = generateTotpSecret(20);
  db.adminAuth.totpSecret = secret;
  db.adminAuth.totpEnabled = false;
  saveDb();
  res.json({
    secret,
    otpauthUri: buildOtpAuthUri(secret, db.adminAuth.login, 'ARTIKSHOP'),
  });
});

app.post('/api/admin/security/totp/enable', requireAdmin, (req, res) => {
  const db = getDb();
  const code = String(req.body?.code || '');
  if (!db.adminAuth.totpSecret || !verifyTotp(db.adminAuth.totpSecret, code)) {
    res.status(400).json({ error: 'Код 2FA не подтверждён.' });
    return;
  }
  db.adminAuth.totpEnabled = true;
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, 'totp_enabled', 'security', 'Включена двухфакторная аутентификация (2FA)', getClientIp(req));
  saveDb();
  res.json({ totpEnabled: true });
});

app.post('/api/admin/security/totp/disable', requireAdmin, (req, res) => {
  const db = getDb();
  db.adminAuth.totpEnabled = false;
  db.adminAuth.totpSecret = null;
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, 'totp_disabled', 'security', 'Отключена двухфакторная аутентификация (2FA)', getClientIp(req));
  saveDb();
  res.json({ totpEnabled: false });
});

app.post('/api/admin/security/password', requireAdmin, (req, res) => {
  const schema = z.object({ currentPassword: z.string(), newPassword: z.string().min(8).max(128) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Новый пароль должен содержать минимум 8 символов.' });
    return;
  }
  const db = getDb();
  if (db.adminAuth.passwordHash && !verifyPassword(parsed.data.currentPassword, db.adminAuth.passwordHash)) {
    res.status(403).json({ error: 'Текущий пароль неверен.' });
    return;
  }
  db.adminAuth.passwordHash = hashPassword(parsed.data.newPassword);
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, 'password_changed', 'security', 'Смена пароля владельца', getClientIp(req));
  saveDb();
  res.json({ ok: true });
});

// ============================================================
// PROTECTED ADMIN DATA & CRUD ROUTES
// ============================================================
app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const db = getDb();
  const paidStatuses = new Set<OrderStatus>(['paid', 'processing', 'waiting', 'in_progress', 'ready', 'delivered', 'confirmed']);
  const paidOrdersList = db.orders.filter((o) => paidStatuses.has(o.status));
  const todayStr = new Date().toISOString().slice(0, 10);
  const monthStr = new Date().toISOString().slice(0, 7);
  const year = new Date().getFullYear();

  const totalRevenueRub = paidOrdersList.reduce((acc, o) => acc + o.totalRub, 0);
  const todayRevenueRub = paidOrdersList.filter((o) => o.createdAt.startsWith(todayStr)).reduce((acc, o) => acc + o.totalRub, 0);
  const monthRevenueRub = paidOrdersList.filter((o) => o.createdAt.startsWith(monthStr)).reduce((acc, o) => acc + o.totalRub, 0);
  const totalRefundsRub = db.refunds.filter((r) => r.status === 'completed').reduce((acc, r) => acc + r.amountRub, 0);
  const npdUsedYearRub = db.receipts
    .filter((r) => r.status === 'issued' && new Date(r.createdAt).getFullYear() === year)
    .reduce((acc, r) => acc + r.amountRub, 0);

  // Build real 14-day series strictly from DB orders
  const revenueSeries: Array<{ date: string; revenue: number; orders: number }> = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    const key = d.toISOString().slice(0, 10);
    const label = `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`;
    const dayPaid = paidOrdersList.filter((o) => o.createdAt.startsWith(key));
    revenueSeries.push({
      date: label,
      revenue: dayPaid.reduce((acc, o) => acc + o.totalRub, 0),
      orders: db.orders.filter((o) => o.createdAt.startsWith(key)).length,
    });
  }

  const metrics: AdminDashboardMetrics = {
    totalRevenueRub,
    todayRevenueRub,
    monthRevenueRub,
    totalOrders: db.orders.length,
    pendingOrders: db.orders.filter((o) => o.status === 'pending').length,
    paidOrders: paidOrdersList.length,
    processingOrders: db.orders.filter((o) => ['processing', 'waiting', 'in_progress', 'ready'].includes(o.status)).length,
    totalBuyers: db.users.length,
    activeProducts: db.products.filter((p) => p.status === 'published').length,
    openServiceTasks: db.serviceTasks.filter((t) => !['done', 'cancelled', 'refunded'].includes(t.status)).length,
    npdUsedYearRub,
    npdAnnualLimitRub: db.settings.npdAnnualLimitRub,
    totalRefundsRub,
    averageOrderRub: paidOrdersList.length ? Math.round(totalRevenueRub / paidOrdersList.length) : 0,
    revenueSeries,
  };

  res.json({
    metrics,
    categories: db.categories,
    products: db.products,
    services: db.services,
    orders: db.orders,
    users: db.users,
    payments: db.payments,
    paymentLogs: db.paymentLogs,
    refunds: db.refunds,
    receipts: db.receipts,
    serviceTasks: db.serviceTasks,
    promocodes: db.promocodes,
    reviews: db.reviews,
    supportTickets: db.supportTickets,
    notifications: db.notifications.filter((n) => n.audience === 'admin'),
    files: db.files,
    staff: db.staff,
    auditLogs: db.auditLogs,
    broadcasts: db.broadcasts,
    designSettings: db.designSettings,
    settings: getPublicSettings(),
    totpEnabled: db.adminAuth.totpEnabled,
  });
});

// File Uploads (images & protected digital goods)
app.post('/api/admin/upload', requireAdmin, upload.single('file'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'Файл не передан.' });
    return;
  }
  const visibility = (req.body?.visibility === 'public_image' ? 'public_image' : 'private_digital') as 'public_image' | 'private_digital';
  const ext = path.extname(req.file.originalname || '').toLowerCase();
  if (visibility === 'public_image' && !ALLOWED_IMAGE_EXT.has(ext)) {
    fs.unlinkSync(req.file.path);
    res.status(400).json({ error: 'Допустимы только изображения JPG, PNG, WebP или GIF.' });
    return;
  }
  const db = getDb();
  const id = crypto.randomUUID();
  const stored = {
    id,
    originalName: path.basename(req.file.originalname || 'file'),
    storedName: req.file.filename,
    mimeType: req.file.mimetype || 'application/octet-stream',
    sizeBytes: req.file.size,
    visibility,
    linkedProductId: req.body?.productId ? Number(req.body.productId) : null,
    createdAt: new Date().toISOString(),
  };
  db.files.unshift(stored);
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, 'file_uploaded', `file:${id}`, `Загружен файл ${stored.originalName}`, getClientIp(req));
  saveDb();
  res.status(201).json({
    file: stored,
    publicUrl: visibility === 'public_image' ? `/api/uploads/${id}` : null,
  });
});

app.delete('/api/admin/files/:id', requireAdmin, (req, res) => {
  const db = getDb();
  const idx = db.files.findIndex((f) => f.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Файл не найден.' });
    return;
  }
  const [removed] = db.files.splice(idx, 1);
  const resolved = path.resolve(UPLOADS_DIR, path.basename(removed.storedName));
  if (resolved.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(resolved)) {
    fs.unlinkSync(resolved);
  }
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, 'file_deleted', `file:${removed.id}`, `Удалён файл ${removed.originalName}`, getClientIp(req));
  saveDb();
  res.json({ ok: true });
});

// Products CRUD (owner creates products — zero demo items!)
const productSchema = z.object({
  categoryId: z.number().int().positive(),
  title: z.string().trim().min(2).max(140),
  shortDescription: z.string().trim().max(260).default(''),
  fullDescription: z.string().trim().max(5000).default(''),
  priceRub: z.number().min(0),
  priceStars: z.number().int().min(0).default(0),
  imageUrl: z.string().nullable().default(null),
  gallery: z.array(z.string()).default([]),
  digitalFileId: z.string().nullable().default(null),
  digitalFileName: z.string().nullable().default(null),
  whatsIncluded: z.string().max(1500).default(''),
  deliveryTerm: z.string().max(180).default('Мгновенная автовыдача'),
  terms: z.string().max(1500).default(''),
  stock: z.number().int().min(0).nullable().default(null),
  status: z.enum(['draft', 'published', 'hidden']).default('draft'),
  isVerified: z.boolean().default(false),
});

app.post('/api/admin/products', requireAdmin, (req, res) => {
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Проверьте поля товара.' });
    return;
  }
  const d = parsed.data;
  if (d.status === 'published' && (d.priceRub <= 0 || !d.fullDescription.trim())) {
    res.status(400).json({ error: 'Нельзя опубликовать товар без цены (>0 ₽) и полного описания.' });
    return;
  }
  const db = getDb();
  const now = new Date().toISOString();
  const product = {
    id: nextId('product'),
    ...d,
    imageUrl: d.imageUrl ? sanitizeHttpUrl(d.imageUrl) || null : null,
    createdAt: now,
    updatedAt: now,
  };
  db.products.unshift(product);
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, 'product_created', `product:${product.id}`, `Создан товар «${product.title}» (${product.priceRub} ₽)`, getClientIp(req));
  saveDb();
  res.status(201).json({ product });
});

app.put('/api/admin/products/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Проверьте поля товара.' });
    return;
  }
  const d = parsed.data;
  if (d.status === 'published' && (d.priceRub <= 0 || !d.fullDescription.trim())) {
    res.status(400).json({ error: 'Нельзя опубликовать товар без цены (>0 ₽) и полного описания.' });
    return;
  }
  const db = getDb();
  const idx = db.products.findIndex((p) => p.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Товар не найден.' });
    return;
  }
  db.products[idx] = {
    ...db.products[idx],
    ...d,
    imageUrl: d.imageUrl ? sanitizeHttpUrl(d.imageUrl) || null : null,
    updatedAt: new Date().toISOString(),
  };
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, 'product_updated', `product:${id}`, `Обновлён товар «${d.title}»`, getClientIp(req));
  saveDb();
  res.json({ product: db.products[idx] });
});

app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const idx = db.products.findIndex((p) => p.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Товар не найден.' });
    return;
  }
  const [removed] = db.products.splice(idx, 1);
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, 'product_deleted', `product:${id}`, `Удалён товар «${removed.title}»`, getClientIp(req));
  saveDb();
  res.json({ ok: true });
});

// Categories CRUD
app.post('/api/admin/categories', requireAdmin, (req, res) => {
  const name = String(req.body?.name || '').trim();
  const slug = String(req.body?.slug || name.toLowerCase().replace(/[^a-zа-я0-9]+/gi, '-')).replace(/^-|-$/g, '');
  if (!name) {
    res.status(400).json({ error: 'Укажите название категории.' });
    return;
  }
  const db = getDb();
  const cat = {
    id: nextId('category'),
    slug,
    name,
    description: String(req.body?.description || '').trim(),
    sortOrder: Number(req.body?.sortOrder || db.categories.length + 1),
    isActive: req.body?.isActive !== false,
  };
  db.categories.push(cat);
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, 'category_created', `category:${cat.id}`, `Добавлена категория «${cat.name}»`, getClientIp(req));
  saveDb();
  res.status(201).json({ category: cat });
});

app.put('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const cat = db.categories.find((c) => c.id === id);
  if (!cat) {
    res.status(404).json({ error: 'Категория не найдена.' });
    return;
  }
  if (typeof req.body?.name === 'string') cat.name = req.body.name.trim();
  if (typeof req.body?.description === 'string') cat.description = req.body.description.trim();
  if (typeof req.body?.sortOrder === 'number') cat.sortOrder = req.body.sortOrder;
  if (typeof req.body?.isActive === 'boolean') cat.isActive = req.body.isActive;
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, 'category_updated', `category:${id}`, `Обновлена категория «${cat.name}»`, getClientIp(req));
  saveDb();
  res.json({ category: cat });
});

app.delete('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const idx = db.categories.findIndex((c) => c.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Категория не найдена.' });
    return;
  }
  const [removed] = db.categories.splice(idx, 1);
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, 'category_deleted', `category:${id}`, `Удалена категория «${removed.name}»`, getClientIp(req));
  saveDb();
  res.json({ ok: true });
});

// Services CRUD & Tasks Queue
const serviceSchema = z.object({
  categoryId: z.number().int().positive(),
  title: z.string().trim().min(2).max(140),
  shortDescription: z.string().trim().max(260).default(''),
  fullDescription: z.string().trim().max(5000).default(''),
  priceRub: z.number().min(0),
  priceStars: z.number().int().min(0).default(0),
  deliveryTerm: z.string().max(180).default(''),
  examplesText: z.string().max(1500).default(''),
  imageUrl: z.string().nullable().default(null),
  acceptingOrders: z.boolean().default(true),
  status: z.enum(['draft', 'published', 'hidden']).default('draft'),
});

app.post('/api/admin/services', requireAdmin, (req, res) => {
  const parsed = serviceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Проверьте поля услуги.' });
    return;
  }
  if (parsed.data.status === 'published' && (parsed.data.priceRub <= 0 || !parsed.data.fullDescription.trim())) {
    res.status(400).json({ error: 'Для публикации услуги требуются цена и описание.' });
    return;
  }
  const db = getDb();
  const now = new Date().toISOString();
  const service = {
    id: nextId('service'),
    ...parsed.data,
    imageUrl: parsed.data.imageUrl ? sanitizeHttpUrl(parsed.data.imageUrl) || null : null,
    createdAt: now,
    updatedAt: now,
  };
  db.services.unshift(service);
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, 'service_created', `service:${service.id}`, `Создана услуга «${service.title}»`, getClientIp(req));
  saveDb();
  res.status(201).json({ service });
});

app.put('/api/admin/services/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const parsed = serviceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Проверьте поля услуги.' });
    return;
  }
  const db = getDb();
  const idx = db.services.findIndex((sv) => sv.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Услуга не найдена.' });
    return;
  }
  db.services[idx] = { ...db.services[idx], ...parsed.data, updatedAt: new Date().toISOString() };
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, 'service_updated', `service:${id}`, `Обновлена услуга «${parsed.data.title}»`, getClientIp(req));
  saveDb();
  res.json({ service: db.services[idx] });
});

app.delete('/api/admin/services/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const idx = db.services.findIndex((sv) => sv.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Услуга не найдена.' });
    return;
  }
  const [removed] = db.services.splice(idx, 1);
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, 'service_deleted', `service:${id}`, `Удалена услуга «${removed.title}»`, getClientIp(req));
  saveDb();
  res.json({ ok: true });
});

app.put('/api/admin/service-tasks/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const task = db.serviceTasks.find((t) => t.id === id);
  if (!task) {
    res.status(404).json({ error: 'Задача не найдена.' });
    return;
  }
  if (req.body?.status) task.status = req.body.status as ServiceTaskStatus;
  if (req.body?.comment && String(req.body.comment).trim()) {
    task.comments.push({ author: 'admin', text: String(req.body.comment).trim(), createdAt: new Date().toISOString() });
  }
  task.updatedAt = new Date().toISOString();
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, 'service_task_updated', `task:${id}`, `Статус задачи услуги #${id}: ${task.status}`, getClientIp(req));
  saveDb();
  res.json({ task });
});

// Orders management (forbids setting paid manually without payment confirmation!)
app.put('/api/admin/orders/:id/status', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const newStatus = String(req.body?.status || '') as OrderStatus;
  const db = getDb();
  const order = db.orders.find((o) => o.id === id);
  if (!order) {
    res.status(404).json({ error: 'Заказ не найден.' });
    return;
  }
  if (newStatus === 'paid') {
    const hasVerifiedPayment = db.payments.some((p) => p.orderId === id && p.status === 'success' && p.verifiedSignature);
    if (!hasVerifiedPayment) {
      res.status(403).json({ error: 'Запрещено вручную переводить заказ в «Оплачен» без подтверждённого уведомления платёжной системы.' });
      return;
    }
  }
  order.status = newStatus;
  order.updatedAt = new Date().toISOString();
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, 'order_status_changed', `order:${id}`, `Статус заказа #${id} изменён на «${newStatus}»`, getClientIp(req));
  saveDb();
  res.json({ order });
});

// Buyers ban/unban
app.put('/api/admin/users/:id/ban', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const user = db.users.find((u) => u.id === id);
  if (!user) {
    res.status(404).json({ error: 'Покупатель не найден.' });
    return;
  }
  user.isBanned = Boolean(req.body?.isBanned);
  user.banReason = user.isBanned ? String(req.body?.reason || 'Нарушение правил').trim() : null;
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, user.isBanned ? 'user_banned' : 'user_unbanned', `user:${id}`, `${user.name}: ${user.banReason || 'разблокирован'}`, getClientIp(req));
  saveDb();
  res.json({ user });
});

// Promocodes
app.post('/api/admin/promocodes', requireAdmin, (req, res) => {
  const schema = z.object({
    code: z.string().trim().min(2).max(40),
    discountType: z.enum(['percent', 'fixed']),
    value: z.number().positive(),
    maxUses: z.number().int().positive().nullable().default(null),
    expiresAt: z.string().nullable().default(null),
    isActive: z.boolean().default(true),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Проверьте параметры промокода.' });
    return;
  }
  const db = getDb();
  const code = parsed.data.code.toUpperCase();
  if (db.promocodes.some((p) => p.code.toUpperCase() === code)) {
    res.status(409).json({ error: 'Такой промокод уже существует.' });
    return;
  }
  const promo = {
    id: nextId('promocode'),
    code,
    discountType: parsed.data.discountType,
    value: parsed.data.value,
    maxUses: parsed.data.maxUses,
    usedCount: 0,
    expiresAt: parsed.data.expiresAt,
    productIds: [],
    isActive: parsed.data.isActive,
    createdAt: new Date().toISOString(),
  };
  db.promocodes.unshift(promo);
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, 'promo_created', `promo:${promo.id}`, `Создан промокод ${promo.code}`, getClientIp(req));
  saveDb();
  res.status(201).json({ promocode: promo });
});

app.put('/api/admin/promocodes/:id/toggle', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const p = db.promocodes.find((x) => x.id === id);
  if (!p) {
    res.status(404).json({ error: 'Промокод не найден.' });
    return;
  }
  p.isActive = !p.isActive;
  saveDb();
  res.json({ promocode: p });
});

// Refunds
app.put('/api/admin/refunds/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const refund = db.refunds.find((r) => r.id === id);
  if (!refund) {
    res.status(404).json({ error: 'Заявка на возврат не найдена.' });
    return;
  }
  const status = req.body?.status;
  if (['approved', 'rejected', 'completed'].includes(status)) refund.status = status;
  if (typeof req.body?.resolutionComment === 'string') refund.resolutionComment = req.body.resolutionComment.trim();
  refund.updatedAt = new Date().toISOString();
  if (refund.status === 'completed') {
    const order = db.orders.find((o) => o.id === refund.orderId);
    if (order) order.status = 'refunded';
  }
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, 'refund_updated', `refund:${id}`, `Возврат #${id} → ${refund.status}`, getClientIp(req));
  saveDb();
  res.json({ refund });
});

// Receipts (NPD)
app.put('/api/admin/receipts/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const receipt = db.receipts.find((r) => r.id === id);
  if (!receipt) {
    res.status(404).json({ error: 'Чек не найден.' });
    return;
  }
  if (['issued', 'error', 'cancelled', 'pending'].includes(req.body?.status)) receipt.status = req.body.status;
  if (typeof req.body?.receiptNumber === 'string') receipt.receiptNumber = req.body.receiptNumber.trim() || null;
  if (typeof req.body?.errorText === 'string') receipt.errorText = req.body.errorText.trim() || null;
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, 'receipt_updated', `receipt:${id}`, `Чек #${id} → ${receipt.status}`, getClientIp(req));
  saveDb();
  res.json({ receipt });
});

// Support tickets reply
app.post('/api/admin/tickets/:id/reply', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const ticket = db.supportTickets.find((t) => t.id === id);
  if (!ticket) {
    res.status(404).json({ error: 'Обращение не найдено.' });
    return;
  }
  const text = String(req.body?.text || '').trim();
  if (text) {
    ticket.messages.push({ sender: 'admin', text, attachmentName: null, createdAt: new Date().toISOString() });
  }
  if (req.body?.status) ticket.status = req.body.status as TicketStatus;
  ticket.updatedAt = new Date().toISOString();
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, 'ticket_replied', `ticket:${id}`, `Ответ на обращение #${id}`, getClientIp(req));
  saveDb();
  res.json({ ticket });
});

// Reviews reply / hide
app.put('/api/admin/reviews/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const rev = db.reviews.find((r) => r.id === id);
  if (!rev) {
    res.status(404).json({ error: 'Отзыв не найден.' });
    return;
  }
  if (typeof req.body?.adminReply === 'string') rev.adminReply = req.body.adminReply.trim() || null;
  if (typeof req.body?.isHidden === 'boolean') rev.isHidden = req.body.isHidden;
  saveDb();
  res.json({ review: rev });
});

// Broadcasts
app.post('/api/admin/broadcasts', requireAdmin, (req, res) => {
  const schema = z.object({
    title: z.string().trim().min(2).max(120),
    audience: z.enum(['all', 'active', 'buyers']),
    messageText: z.string().trim().min(5).max(3000),
    buttonText: z.string().trim().max(64).default(''),
    buttonUrl: z.string().trim().max(300).default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Заполните заголовок и текст рассылки.' });
    return;
  }
  const db = getDb();
  const targets = db.users.filter((u) => {
    if (u.isBanned) return false;
    if (parsed.data.audience === 'buyers') return db.orders.some((o) => o.buyerUserId === u.id && ['paid', 'delivered', 'confirmed'].includes(o.status));
    return true;
  });
  const record = {
    id: nextId('broadcast'),
    ...parsed.data,
    buttonUrl: sanitizeHttpUrl(parsed.data.buttonUrl),
    totalTargets: targets.length,
    deliveredCount: 0,
    failedCount: 0,
    blockedCount: 0,
    status: 'draft' as const,
    createdAt: new Date().toISOString(),
  };
  db.broadcasts.unshift(record);
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, 'broadcast_created', `broadcast:${record.id}`, `Подготовлена рассылка «${record.title}» (получателей: ${targets.length})`, getClientIp(req));
  saveDb();
  res.status(201).json({ broadcast: record });
});

// Staff management
app.post('/api/admin/staff', requireAdmin, (req, res) => {
  const schema = z.object({
    name: z.string().trim().min(2).max(80),
    login: z.string().trim().min(3).max(40),
    telegramId: z.string().trim().regex(/^\d{5,20}$/),
    role: z.enum(['admin', 'order_manager', 'service_specialist', 'support_specialist']),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Проверьте имя, логин, Telegram ID и роль.' });
    return;
  }
  const db = getDb();
  const member = {
    id: nextId('staff'),
    ...parsed.data,
    isActive: true,
    lastLoginAt: null,
    createdAt: new Date().toISOString(),
  };
  db.staff.push(member);
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, 'staff_added', `staff:${member.id}`, `Добавлен сотрудник ${member.name} (${member.role})`, getClientIp(req));
  saveDb();
  res.status(201).json({ member });
});

app.put('/api/admin/staff/:id/toggle', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const member = db.staff.find((m) => m.id === id);
  if (!member || member.role === 'owner') {
    res.status(400).json({ error: 'Невозможно изменить статус владельца.' });
    return;
  }
  member.isActive = !member.isActive;
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, 'staff_toggled', `staff:${id}`, `${member.name}: ${member.isActive ? 'активирован' : 'отключён'}`, getClientIp(req));
  saveDb();
  res.json({ member });
});

// Design & Store Settings
app.put('/api/admin/design', requireAdmin, (req, res) => {
  const db = getDb();
  const body = req.body || {};
  if (typeof body.brandName === 'string') db.designSettings.brandName = body.brandName.trim() || 'ARTIKSHOP';
  if (typeof body.slogan === 'string') db.designSettings.slogan = body.slogan.trim();
  if (typeof body.heroTitle === 'string') db.designSettings.heroTitle = body.heroTitle.trim();
  if (typeof body.heroDescription === 'string') db.designSettings.heroDescription = body.heroDescription.trim();
  if (typeof body.primaryCtaLabel === 'string') db.designSettings.primaryCtaLabel = body.primaryCtaLabel.trim();
  if (typeof body.secondaryCtaLabel === 'string') db.designSettings.secondaryCtaLabel = body.secondaryCtaLabel.trim();
  if (typeof body.crownGlowEnabled === 'boolean') db.designSettings.crownGlowEnabled = body.crownGlowEnabled;
  if (typeof body.showShimmer === 'boolean') db.designSettings.showShimmer = body.showShimmer;
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, 'design_updated', 'design_settings', 'Обновлён дизайн главной страницы', getClientIp(req));
  saveDb();
  res.json({ designSettings: db.designSettings });
});

app.put('/api/admin/settings', requireAdmin, (req, res) => {
  const db = getDb();
  const b = req.body || {};
  const allowedStrings = ['siteUrl', 'supportContact', 'telegramChannelUrl', 'sellerFullName', 'sellerInn', 'sellerEmail', 'sellerTelegram'] as const;
  for (const key of allowedStrings) {
    if (typeof b[key] === 'string') {
      db.settings[key] = b[key].trim();
    }
  }
  if (typeof b.requireChannelSub === 'boolean') db.settings.requireChannelSub = b.requireChannelSub;
  if (typeof b.notifySound === 'boolean') db.settings.notifySound = b.notifySound;
  if (typeof b.notifyTelegram === 'boolean') db.settings.notifyTelegram = b.notifyTelegram;
  if (typeof b.robokassaTestMode === 'boolean') db.settings.robokassaTestMode = b.robokassaTestMode;
  if (typeof b.npdAnnualLimitRub === 'number' && b.npdAnnualLimitRub > 0) db.settings.npdAnnualLimitRub = b.npdAnnualLimitRub;
  if (typeof b.autoConfirmDays === 'number' && b.autoConfirmDays >= 1) db.settings.autoConfirmDays = b.autoConfirmDays;
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, 'settings_updated', 'settings', 'Обновлены настройки магазина и реквизиты продавца', getClientIp(req));
  saveDb();
  res.json({ settings: getPublicSettings() });
});

app.put('/api/admin/notifications/read-all', requireAdmin, (_req, res) => {
  const db = getDb();
  for (const n of db.notifications) {
    if (n.audience === 'admin') n.isRead = true;
  }
  saveDb();
  res.json({ ok: true });
});

// CSV Export for Stats
app.get('/api/admin/export/orders.csv', requireAdmin, (_req, res) => {
  const db = getDb();
  const header = ['OrderID', 'Date', 'Buyer', 'Email', 'Method', 'Status', 'SubtotalRUB', 'DiscountRUB', 'TotalRUB', 'TotalStars', 'Promocode'].join(',');
  const rows = db.orders.map((o) =>
    [o.id, o.createdAt, o.buyerName, o.buyerEmail, o.paymentMethod, o.status, o.subtotalRub, o.discountRub, o.totalRub, o.totalStars, o.promocode || '']
      .map(csvEscape)
      .join(',')
  );
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="artikshop-orders.csv"');
  res.send('\uFEFF' + [header, ...rows].join('\n'));
});

// JSON Backup Export (excludes password hash & TOTP secret!)
app.get('/api/admin/export/backup.json', requireAdmin, (_req, res) => {
  const db = getDb();
  const { adminAuth: _secret, ...safeSnapshot } = db;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="artikshop-backup.json"');
  res.send(JSON.stringify(safeSnapshot, null, 2));
});

// Robokassa MD5 signature verifier helper (read-only diagnostic without exposing real secrets)
app.post('/api/admin/payments/verify-md5', requireAdmin, (req, res) => {
  const outSum = String(req.body?.outSum || '').trim();
  const invId = String(req.body?.invId || '').trim();
  const signature = String(req.body?.signature || '').trim();
  const pass2 = process.env.ROBOKASSA_PASS2 || '';
  if (!pass2) {
    res.json({ configured: false, valid: false, message: 'ROBOKASSA_PASS2 не задан в серверных переменных окружения.' });
    return;
  }
  const valid = verifyRobokassaResult(outSum, invId, pass2, signature);
  res.json({ configured: true, valid, message: valid ? 'Подпись MD5 корректна.' : 'Подпись MD5 не совпадает.' });
});

// VPS Blueprint Bundle (FastAPI + PostgreSQL 16 + aiogram 3 + systemd + Caddyfile)
app.get('/api/admin/vps-bundle', requireAdmin, (_req, res) => {
  res.json({ files: getVpsBlueprintFiles() });
});

app.get('/api/admin/vps-bundle/download', requireAdmin, async (_req, res) => {
  const zip = new JSZip();
  for (const f of getVpsBlueprintFiles()) {
    zip.file(f.path, f.content);
  }
  const buffer = await zip.generateAsync({ type: 'nodebuffer' });
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', 'attachment; filename="artikshop-vps.zip"');
  res.send(buffer);
});

// ============================================================
// VITE MIDDLEWARE (dev) / STATIC DIST (prod)
// ============================================================
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT || 3000);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ARTIKSHOP server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ARTIKSHOP server:', err);
  process.exit(1);
});
