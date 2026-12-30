import fs from 'fs';
import path from 'path';
import type {
  AppUser,
  AuditLogEntry,
  BroadcastRecord,
  Category,
  DesignSettings,
  LegalPage,
  NotificationItem,
  Order,
  PaymentLog,
  PaymentRecord,
  Product,
  Promocode,
  ReceiptRecord,
  RefundRecord,
  Review,
  ServiceItem,
  ServiceTask,
  StaffMember,
  StoredFile,
  StoreSettings,
  SupportTicket,
} from '../src/types';

export interface AdminAuthState {
  login: string;
  passwordHash: string | null;
  telegramId: string;
  totpEnabled: boolean;
  totpSecret: string | null;
  claimedAt: string | null;
}

export interface TelegramLinkToken {
  token: string;
  userId: number;
  expiresAt: string;
}

export interface DatabaseSchema {
  counters: Record<string, number>;
  adminAuth: AdminAuthState;
  categories: Category[];
  products: Product[];
  services: ServiceItem[];
  users: AppUser[];
  orders: Order[];
  payments: PaymentRecord[];
  paymentLogs: PaymentLog[];
  refunds: RefundRecord[];
  receipts: ReceiptRecord[];
  files: StoredFile[];
  serviceTasks: ServiceTask[];
  promocodes: Promocode[];
  reviews: Review[];
  notifications: NotificationItem[];
  supportTickets: SupportTicket[];
  staff: StaffMember[];
  auditLogs: AuditLogEntry[];
  broadcasts: BroadcastRecord[];
  telegramLinkTokens: TelegramLinkToken[];
  designSettings: DesignSettings;
  settings: Omit<StoreSettings, 'robokassaConfigured' | 'botConfigured'>;
  legalPages: LegalPage[];
}

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
export const DB_PATH = path.resolve(DATA_DIR, 'artikshop-db.json');

const DEFAULT_CATEGORIES: Category[] = [
  { id: 1, slug: 'digital-goods', name: 'Цифровые товары', description: 'Файлы, шаблоны, наборы и мгновенная автовыдача', sortOrder: 1, isActive: true },
  { id: 2, slug: 'design', name: 'Дизайн', description: 'Оформление проектов, брендинг и визуальные системы', sortOrder: 2, isActive: true },
  { id: 3, slug: 'avatars', name: 'Аватарки', description: 'Авторские аватарки и оформление профилей', sortOrder: 3, isActive: true },
  { id: 4, slug: 'video-editing', name: 'Видеомонтаж', description: 'Монтаж роликов, тизеры и динамичные клипы', sortOrder: 4, isActive: true },
  { id: 5, slug: 'websites', name: 'Создание сайтов', description: 'Лендинги, веб-магазины и адаптивные интерфейсы', sortOrder: 5, isActive: true },
  { id: 6, slug: 'telegram-bots', name: 'Telegram-боты', description: 'Боты под ключ, Mini App и автоматизация', sortOrder: 6, isActive: true },
  { id: 7, slug: 'programming', name: 'Программирование', description: 'Скрипты, API, интеграции и серверная логика', sortOrder: 7, isActive: true },
  { id: 8, slug: 'custom-services', name: 'Индивидуальные услуги', description: 'Персональные задачи с сопровождением владельца', sortOrder: 8, isActive: true },
];

export const DEFAULT_LEGAL_PAGES: LegalPage[] = [
  {
    slug: 'offer',
    title: 'Публичная оферта',
    updatedAt: new Date().toISOString(),
    sections: [
      {
        heading: '1. Общие положения',
        paragraphs: [
          'Настоящий документ является официальным предложением (публичной офертой) самозанятого продавца (плательщика налога на профессиональный доход, НПД), осуществляющего реализацию цифровых товаров и услуг через интернет-магазин ARTIKSHOP.',
          'Акцептом оферты является оформление заказа с отметкой о согласии с её условиями и последующая оплата товара или услуги через Robokassa (на сайте) либо Telegram Stars (внутри Telegram).',
        ],
      },
      {
        heading: '2. Предмет договора',
        paragraphs: [
          'Продавец обязуется передать Покупателю выбранные цифровые товары (через защищённую одноразовую ссылку автовыдачи) либо оказать согласованные цифровые услуги в указанные в карточке сроки.',
          'Продавец действует от собственного имени как единственный продавец платформы. Приём платежей третьих лиц, сплиты и эскроу не применяются.',
        ],
      },
      {
        heading: '3. Оплата, чеки НПД и подтверждение получения',
        paragraphs: [
          'По каждому подтверждённому платежу формируется чек самозанятого (НПД) через сервис Робочеки СМЗ или «Мой налог». Квитанция платёжной системы не заменяет чек НПД.',
          'Покупатель вправе подтвердить получение товара или результата услуги в личном кабинете либо подать обоснованное обращение (спор) до истечения срока автоподтверждения.',
        ],
      },
    ],
  },
  {
    slug: 'privacy',
    title: 'Политика обработки персональных данных',
    updatedAt: new Date().toISOString(),
    sections: [
      {
        heading: '1. Состав обрабатываемых данных',
        paragraphs: [
          'Обрабатываются только данные, необходимые для исполнения заказа, формирования чеков НПД, поддержки и соблюдения законодательства: имя, адрес электронной почты, Telegram ID/username, IP-адрес и отметки о согласиях.',
        ],
      },
      {
        heading: '2. Хранение и защита',
        paragraphs: [
          'Передача данных осуществляется по защищённому протоколу HTTPS. Пароли хранятся исключительно в виде криптографических хешей (scrypt/bcrypt), а платёжные секреты размещены только на сервере.',
          'Покупатель вправе запросить уточнение или удаление своих персональных данных через раздел «Поддержка», за исключением данных, хранение которых обязательно по закону о налоговом учёте.',
        ],
      },
    ],
  },
  {
    slug: 'consent',
    title: 'Согласие на обработку персональных данных',
    updatedAt: new Date().toISOString(),
    sections: [
      {
        heading: '1. Предмет согласия',
        paragraphs: [
          'Пользователь свободно, своей волей и в своём интересе даёт согласие продавцу ARTIKSHOP на обработку предоставленных персональных данных (сбор, запись, хранение, использование, передачу платёжным и налоговым сервисам в целях исполнения заказа и выдачи чека НПД).',
          'Согласие действует до момента его отзыва путём направления обращения в службу поддержки магазина.',
        ],
      },
    ],
  },
  {
    slug: 'terms',
    title: 'Пользовательское соглашение',
    updatedAt: new Date().toISOString(),
    sections: [
      {
        heading: '1. Правила использования сервиса',
        paragraphs: [
          'Запрещается предпринимать попытки обхода защиты ссылок автовыдачи, повторного скачивания по недействительным токенам, подбора паролей к административным разделам и распространения приобретённых материалов без разрешения правообладателя.',
          'В случае нарушения правил доступ учётной записи или Telegram ID может быть ограничен с указанием причины блокировки.',
        ],
      },
    ],
  },
  {
    slug: 'services-terms',
    title: 'Условия оказания услуг',
    updatedAt: new Date().toISOString(),
    sections: [
      {
        heading: '1. Порядок выполнения задач',
        paragraphs: [
          'После подтверждения оплаты создаётся задание в очереди услуг. Продавец приступает к работе после получения исходных материалов и технического задания от Покупателя.',
          'Статусы выполнения («новый», «ожидает начала», «в работе», «нужна информация», «на проверке», «выполнен») отображаются в личном кабинете и дублируются уведомлениями.',
        ],
      },
    ],
  },
  {
    slug: 'refunds',
    title: 'Условия возврата и отмены',
    updatedAt: new Date().toISOString(),
    sections: [
      {
        heading: '1. Цифровые товары и услуги',
        paragraphs: [
          'Возврат возможен при технической невозможности предоставления товара, двойном списании либо неисполнении согласованной услуги продавцом.',
          'Каждое заявление на возврат фиксируется в системе, рассматривается владельцем с письменным обоснованием решения и, при одобрении, возвращается тем же способом оплаты (Robokassa или Telegram Stars).',
        ],
      },
    ],
  },
  {
    slug: 'payment-rules',
    title: 'Правила оплаты',
    updatedAt: new Date().toISOString(),
    sections: [
      {
        heading: '1. Разделение способов оплаты',
        paragraphs: [
          'На веб-сайте ARTIKSHOP оплата осуществляется через сервис Robokassa (расчёт суммы и проверка подписи выполняются строго на сервере).',
          'Внутри Telegram Mini App и бота оплата цифровых товаров производится исключительно через Telegram Stars (XTR) с проверкой telegram_payment_charge_id на идемпотентность.',
        ],
      },
    ],
  },
  {
    slug: 'contacts',
    title: 'Контакты и реквизиты продавца',
    updatedAt: new Date().toISOString(),
    sections: [
      {
        heading: '1. Статус продавца',
        paragraphs: [
          'Самозанятый (плательщик налога на профессиональный доход — НПД).',
          'Конкретные ФИО, ИНН, электронная почта и Telegram-контакт подтягиваются из раздела «Настройки» панели владельца и не содержат фиктивных данных до заполнения.',
        ],
      },
    ],
  },
  {
    slug: 'claims',
    title: 'Порядок рассмотрения претензий',
    updatedAt: new Date().toISOString(),
    sections: [
      {
        heading: '1. Досудебный порядок',
        paragraphs: [
          'Претензии направляются через раздел «Поддержка» с указанием номера заказа, сути обращения и подтверждающих файлов. Срок первичного ответа — до 3 рабочих дней.',
        ],
      },
    ],
  },
];

function createEmptyDb(): DatabaseSchema {
  return {
    counters: {
      category: 8,
      product: 0,
      service: 0,
      user: 0,
      order: 1000,
      payment: 0,
      paymentLog: 0,
      refund: 0,
      receipt: 0,
      serviceTask: 0,
      promocode: 0,
      review: 0,
      notification: 0,
      ticket: 0,
      staff: 1,
      auditLog: 0,
      broadcast: 0,
    },
    adminAuth: {
      login: 'owner',
      passwordHash: null,
      telegramId: process.env.ADMIN_TELEGRAM_ID || '',
      totpEnabled: false,
      totpSecret: null,
      claimedAt: null,
    },
    categories: DEFAULT_CATEGORIES,
    // Strictly ZERO demo products, services, orders, reviews, or fake users
    products: [],
    services: [],
    users: [],
    orders: [],
    payments: [],
    paymentLogs: [],
    refunds: [],
    receipts: [],
    files: [],
    serviceTasks: [],
    promocodes: [],
    reviews: [],
    notifications: [],
    supportTickets: [],
    staff: [
      {
        id: 1,
        name: 'Владелец ARTIKSHOP',
        login: 'owner',
        telegramId: process.env.ADMIN_TELEGRAM_ID || '',
        role: 'owner',
        isActive: true,
        lastLoginAt: null,
        createdAt: new Date().toISOString(),
      },
    ],
    auditLogs: [],
    broadcasts: [],
    telegramLinkTokens: [],
    designSettings: {
      brandName: 'ARTIKSHOP',
      slogan: 'ТВОИ ВОЗМОЖНОСТИ. ТВОЙ ВЫБОР. ТВОЙ СТИЛЬ.',
      heroTitle: 'Цифровая точность в чистом хроме',
      heroDescription: 'Магазин цифровых товаров и индивидуальных услуг напрямую от владельца. Официальные чеки НПД, мгновенная автовыдача файлов и прозрачное сопровождение каждого заказа.',
      primaryCtaLabel: 'ОТКРЫТЬ КАТАЛОГ',
      secondaryCtaLabel: 'НАШИ УСЛУГИ',
      crownGlowEnabled: true,
      showShimmer: true,
    },
    settings: {
      siteUrl: process.env.SITE_URL || 'https://artikshop.ru',
      supportContact: process.env.ADMIN_TELEGRAM_USERNAME ? `@${process.env.ADMIN_TELEGRAM_USERNAME.replace(/^@/, '')}` : '',
      telegramChannelUrl: process.env.CHANNEL_URL || '',
      requireChannelSub: process.env.REQUIRE_CHANNEL_SUB === '1',
      sellerFullName: '',
      sellerInn: '',
      sellerEmail: '',
      sellerTelegram: process.env.ADMIN_TELEGRAM_USERNAME ? `@${process.env.ADMIN_TELEGRAM_USERNAME.replace(/^@/, '')}` : '',
      npdAnnualLimitRub: Number(process.env.NPD_ANNUAL_LIMIT) || 2_400_000,
      autoConfirmDays: 7,
      notifySound: true,
      notifyTelegram: true,
      robokassaTestMode: process.env.ROBOKASSA_TEST !== '0',
      ownerTelegramId: process.env.ADMIN_TELEGRAM_ID || '',
      starsRateRub: 1.7,
    },
    legalPages: DEFAULT_LEGAL_PAGES,
  };
}

function ensureDirs(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

let cachedDb: DatabaseSchema | null = null;

export function getDb(): DatabaseSchema {
  if (cachedDb) return cachedDb;
  ensureDirs();
  if (fs.existsSync(DB_PATH)) {
    try {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
      const base = createEmptyDb();
      cachedDb = {
        ...base,
        ...parsed,
        counters: { ...base.counters, ...(parsed.counters || {}) },
        adminAuth: { ...base.adminAuth, ...(parsed.adminAuth || {}) },
        designSettings: { ...base.designSettings, ...(parsed.designSettings || {}) },
        settings: { ...base.settings, ...(parsed.settings || {}) },
        legalPages: parsed.legalPages?.length ? parsed.legalPages : base.legalPages,
        categories: parsed.categories?.length ? parsed.categories : base.categories,
      };
      return cachedDb;
    } catch {
      cachedDb = createEmptyDb();
      saveDb();
      return cachedDb;
    }
  }
  cachedDb = createEmptyDb();
  saveDb();
  return cachedDb;
}

export function saveDb(): void {
  ensureDirs();
  if (!cachedDb) return;
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(cachedDb, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

export function nextId(entity: string): number {
  const db = getDb();
  const next = (db.counters[entity] || 0) + 1;
  db.counters[entity] = next;
  return next;
}

export function writeAuditLog(
  actor: string,
  role: string,
  action: string,
  entity: string,
  description: string,
  ip = 'local'
): void {
  const db = getDb();
  db.auditLogs.unshift({
    id: nextId('auditLog'),
    actor,
    role,
    action,
    entity,
    description,
    ip,
    createdAt: new Date().toISOString(),
  });
  if (db.auditLogs.length > 2000) {
    db.auditLogs.length = 2000;
  }
  saveDb();
}

export function addNotification(
  audience: 'admin' | 'buyer',
  eventType: string,
  title: string,
  body: string,
  buyerUserId?: number | null
): void {
  const db = getDb();
  db.notifications.unshift({
    id: nextId('notification'),
    audience,
    buyerUserId: buyerUserId ?? null,
    eventType,
    title,
    body,
    isRead: false,
    createdAt: new Date().toISOString(),
  });
  if (db.notifications.length > 1000) {
    db.notifications.length = 1000;
  }
  saveDb();
}

export function getPublicSettings(): StoreSettings {
  const db = getDb();
  return {
    ...db.settings,
    robokassaConfigured: Boolean(
      process.env.ROBOKASSA_LOGIN &&
      process.env.ROBOKASSA_PASS1 &&
      process.env.ROBOKASSA_PASS2
    ),
    botConfigured: Boolean(process.env.BOT_TOKEN),
  };
}
