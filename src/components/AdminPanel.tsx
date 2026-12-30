import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Bell,
  Briefcase,
  Code2,
  Copy,
  CreditCard,
  Download,
  FileCheck2,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Palette,
  Percent,
  Receipt,
  RotateCcw,
  Send,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Star,
  Tags,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChromeCrownIcon } from './ChromeCrownLogo';
import {
  ORDER_STATUS_LABEL,
  PAYMENT_STATUS_LABEL,
  ROLE_LABEL,
  SERVICE_TASK_STATUS_LABEL,
  TICKET_STATUS_LABEL,
  formatDateTime,
  formatFileSize,
  formatRub,
} from './Formatters';
import type {
  AdminDashboardMetrics,
  AppUser,
  AuditLogEntry,
  BroadcastRecord,
  Category,
  DesignSettings,
  NotificationItem,
  Order,
  OrderStatus,
  PaymentLog,
  PaymentRecord,
  Product,
  Promocode,
  ReceiptRecord,
  RefundRecord,
  Review,
  ServiceItem,
  ServiceTask,
  ServiceTaskStatus,
  StaffMember,
  StaffRoleCode,
  StoredFile,
  StoreSettings,
  SupportTicket,
  TicketStatus,
  VpsBlueprintFile,
} from '../types';

type AdminTab =
  | 'dashboard'
  | 'orders'
  | 'products'
  | 'categories'
  | 'services'
  | 'buyers'
  | 'payments'
  | 'refunds'
  | 'receipts'
  | 'promocodes'
  | 'reviews'
  | 'support'
  | 'notifications'
  | 'stats'
  | 'files'
  | 'staff'
  | 'design'
  | 'settings'
  | 'audit'
  | 'broadcasts'
  | 'vps_code';

interface AdminOverviewData {
  metrics: AdminDashboardMetrics;
  categories: Category[];
  products: Product[];
  services: ServiceItem[];
  orders: Order[];
  users: AppUser[];
  payments: PaymentRecord[];
  paymentLogs: PaymentLog[];
  refunds: RefundRecord[];
  receipts: ReceiptRecord[];
  serviceTasks: ServiceTask[];
  promocodes: Promocode[];
  reviews: Review[];
  supportTickets: SupportTicket[];
  notifications: NotificationItem[];
  files: StoredFile[];
  staff: StaffMember[];
  auditLogs: AuditLogEntry[];
  broadcasts: BroadcastRecord[];
  designSettings: DesignSettings;
  settings: StoreSettings;
  totpEnabled: boolean;
}

const MENU_ITEMS: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
  { id: 'dashboard', label: 'Главная', icon: <LayoutDashboard size={16} /> },
  { id: 'orders', label: 'Заказы', icon: <ShoppingCart size={16} /> },
  { id: 'products', label: 'Товары', icon: <Package size={16} /> },
  { id: 'categories', label: 'Категории', icon: <Tags size={16} /> },
  { id: 'services', label: 'Услуги', icon: <Briefcase size={16} /> },
  { id: 'buyers', label: 'Покупатели', icon: <Users size={16} /> },
  { id: 'payments', label: 'Платежи', icon: <CreditCard size={16} /> },
  { id: 'refunds', label: 'Возвраты', icon: <RotateCcw size={16} /> },
  { id: 'receipts', label: 'Чеки и налоги', icon: <Receipt size={16} /> },
  { id: 'promocodes', label: 'Промокоды', icon: <Percent size={16} /> },
  { id: 'reviews', label: 'Отзывы', icon: <Star size={16} /> },
  { id: 'support', label: 'Поддержка', icon: <MessageSquare size={16} /> },
  { id: 'notifications', label: 'Уведомления', icon: <Bell size={16} /> },
  { id: 'stats', label: 'Статистика', icon: <Activity size={16} /> },
  { id: 'files', label: 'Файлы', icon: <FolderOpen size={16} /> },
  { id: 'staff', label: 'Персонал', icon: <ShieldCheck size={16} /> },
  { id: 'design', label: 'Дизайн', icon: <Palette size={16} /> },
  { id: 'settings', label: 'Настройки', icon: <Settings size={16} /> },
  { id: 'audit', label: 'Журнал действий', icon: <FileCheck2 size={16} /> },
  { id: 'broadcasts', label: 'Рассылки', icon: <Send size={16} /> },
  { id: 'vps_code', label: 'Код для VPS', icon: <Code2 size={16} /> },
];

export function AdminPanel({
  session,
  onLogout,
  onBackToStore,
  onStoreChanged,
  onNotify,
}: {
  session: { token: string; login: string; role: string; telegramId: string };
  onLogout: () => void;
  onBackToStore: () => void;
  onStoreChanged: () => void;
  onNotify: (msg: string) => void;
}) {
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Product editor state
  const [prodForm, setProdForm] = useState({
    id: 0,
    categoryId: 1,
    title: '',
    shortDescription: '',
    fullDescription: '',
    priceRub: '',
    priceStars: '',
    imageUrl: '',
    digitalFileId: '',
    digitalFileName: '',
    whatsIncluded: '',
    deliveryTerm: 'Мгновенная автовыдача',
    terms: '',
    stock: '',
    status: 'published' as 'draft' | 'published' | 'hidden',
    isVerified: false,
  });

  // Service editor state
  const [svcForm, setSvcForm] = useState({
    id: 0,
    categoryId: 8,
    title: '',
    shortDescription: '',
    fullDescription: '',
    priceRub: '',
    deliveryTerm: '3–5 дней',
    examplesText: '',
    acceptingOrders: true,
    status: 'published' as 'draft' | 'published' | 'hidden',
  });

  // Category form
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  // Promocode form
  const [promoForm, setPromoForm] = useState({ code: '', discountType: 'percent' as 'percent' | 'fixed', value: '10', maxUses: '' });

  // Staff form
  const [staffForm, setStaffForm] = useState({ name: '', login: '', telegramId: '', role: 'order_manager' as StaffRoleCode });

  // Broadcast form
  const [bcForm, setBcForm] = useState({ title: '', audience: 'all' as 'all' | 'active' | 'buyers', messageText: '', buttonText: '', buttonUrl: '' });

  // Design & Settings local drafts
  const [designDraft, setDesignDraft] = useState<DesignSettings | null>(null);
  const [settingsDraft, setSettingsDraft] = useState<StoreSettings | null>(null);

  // Security / 2FA
  const [totpSetup, setTotpSetup] = useState<{ secret: string; otpauthUri: string } | null>(null);
  const [totpConfirmCode, setTotpConfirmCode] = useState('');

  // MD5 diagnostic
  const [md5Input, setMd5Input] = useState({ outSum: '', invId: '', signature: '' });
  const [md5Result, setMd5Result] = useState('');

  // Support replies
  const [ticketReplies, setTicketReplies] = useState<Record<number, string>>({});

  // Order filter
  const [orderFilter, setOrderFilter] = useState<string>('all');

  // VPS blueprint
  const [vpsFiles, setVpsFiles] = useState<VpsBlueprintFile[]>([]);
  const [activeVpsPath, setActiveVpsPath] = useState<string>('migrations/001_init.sql');

  const authHeaders = useCallback(
    () => ({
      Authorization: `Bearer ${session.token}`,
      'Content-Type': 'application/json',
    }),
    [session.token]
  );

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/overview', { headers: { Authorization: `Bearer ${session.token}` } });
      if (res.status === 401) {
        onLogout();
        return;
      }
      const d = (await res.json()) as AdminOverviewData;
      setData(d);
      setDesignDraft(d.designSettings);
      setSettingsDraft(d.settings);
    } catch {
      setError('Не удалось загрузить данные панели управления.');
    } finally {
      setLoading(false);
    }
  }, [session.token, onLogout]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (tab === 'vps_code' && vpsFiles.length === 0) {
      fetch('/api/admin/vps-bundle', { headers: { Authorization: `Bearer ${session.token}` } })
        .then((r) => r.json())
        .then((d) => {
          if (d.files?.length) {
            setVpsFiles(d.files);
            setActiveVpsPath(d.files[0].path);
          }
        });
    }
  }, [tab, vpsFiles.length, session.token]);

  async function uploadAsset(file: File, visibility: 'public_image' | 'private_digital') {
    const form = new FormData();
    form.append('file', file);
    form.append('visibility', visibility);
    const res = await fetch('/api/admin/upload', {
      method: 'POST',
      headers: { Authorization: `Bearer ${session.token}` },
      body: form,
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Ошибка загрузки файла.');
      return null;
    }
    return d;
  }

  async function saveProduct(e: React.FormEvent) {
    e.preventDefault();
    const payload = {
      categoryId: Number(prodForm.categoryId),
      title: prodForm.title.trim(),
      shortDescription: prodForm.shortDescription.trim(),
      fullDescription: prodForm.fullDescription.trim(),
      priceRub: Number(prodForm.priceRub),
      priceStars: prodForm.priceStars ? Number(prodForm.priceStars) : 0,
      imageUrl: prodForm.imageUrl || null,
      gallery: [],
      digitalFileId: prodForm.digitalFileId || null,
      digitalFileName: prodForm.digitalFileName || null,
      whatsIncluded: prodForm.whatsIncluded,
      deliveryTerm: prodForm.deliveryTerm,
      terms: prodForm.terms,
      stock: prodForm.stock === '' ? null : Number(prodForm.stock),
      status: prodForm.status,
      isVerified: prodForm.isVerified,
    };
    const isEdit = prodForm.id > 0;
    const res = await fetch(isEdit ? `/api/admin/products/${prodForm.id}` : '/api/admin/products', {
      method: isEdit ? 'PUT' : 'POST',
      headers: authHeaders(),
      body: JSON.stringify(payload),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Ошибка сохранения товара.');
      return;
    }
    onNotify(isEdit ? 'Товар обновлён.' : 'Товар создан и добавлен.');
    setProdForm({
      id: 0,
      categoryId: data?.categories[0]?.id || 1,
      title: '',
      shortDescription: '',
      fullDescription: '',
      priceRub: '',
      priceStars: '',
      imageUrl: '',
      digitalFileId: '',
      digitalFileName: '',
      whatsIncluded: '',
      deliveryTerm: 'Мгновенная автовыдача',
      terms: '',
      stock: '',
      status: 'published',
      isVerified: false,
    });
    await loadOverview();
    onStoreChanged();
  }

  async function saveService(e: React.FormEvent) {
    e.preventDefault();
    const payload = {
      categoryId: Number(svcForm.categoryId),
      title: svcForm.title.trim(),
      shortDescription: svcForm.shortDescription.trim(),
      fullDescription: svcForm.fullDescription.trim(),
      priceRub: Number(svcForm.priceRub),
      priceStars: 0,
      deliveryTerm: svcForm.deliveryTerm,
      examplesText: svcForm.examplesText,
      imageUrl: null,
      acceptingOrders: svcForm.acceptingOrders,
      status: svcForm.status,
    };
    const isEdit = svcForm.id > 0;
    const res = await fetch(isEdit ? `/api/admin/services/${svcForm.id}` : '/api/admin/services', {
      method: isEdit ? 'PUT' : 'POST',
      headers: authHeaders(),
      body: JSON.stringify(payload),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Ошибка сохранения услуги.');
      return;
    }
    onNotify(isEdit ? 'Услуга обновлена.' : 'Услуга создана.');
    setSvcForm({
      id: 0,
      categoryId: 8,
      title: '',
      shortDescription: '',
      fullDescription: '',
      priceRub: '',
      deliveryTerm: '3–5 дней',
      examplesText: '',
      acceptingOrders: true,
      status: 'published',
    });
    await loadOverview();
    onStoreChanged();
  }

  async function downloadWithAuth(url: string, filename: string) {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${session.token}` } });
    if (!res.ok) {
      onNotify('Не удалось скачать файл.');
      return;
    }
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(a.href);
  }

  if (loading && !data) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-[#8A8F96]">Загрузка панели управления…</div>;
  }
  if (error || !data) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-4">
        <p className="text-sm text-[#F7F8FA]">{error || 'Ошибка загрузки'}</p>
        <button onClick={loadOverview} className="chrome-btn-primary px-5 py-2 rounded-lg text-xs cursor-pointer">Повторить</button>
      </div>
    );
  }

  const m = data.metrics;
  const activeVps = vpsFiles.find((f) => f.path === activeVpsPath) || vpsFiles[0];
  const npdPct = m.npdAnnualLimitRub > 0 ? Math.min(100, (m.npdUsedYearRub / m.npdAnnualLimitRub) * 100) : 0;

  return (
    <div className="min-h-screen flex bg-[#050505] text-[#F7F8FA]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-60 shrink-0 border-r border-[#1E2024] bg-[#0B0B0C] sticky top-0 h-screen">
        <div className="px-5 py-5 border-b border-[#1E2024] flex items-center gap-2.5">
          <ChromeCrownIcon size={22} glow />
          <div>
            <div className="font-display text-xs font-bold tracking-[0.14em] chrome-text">ARTIKSHOP</div>
            <div className="text-[11px] text-[#8A8F96]">Админка владельца</div>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
          {MENU_ITEMS.map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                tab === item.id
                  ? 'bg-[#E5E7EB] text-[#050505]'
                  : 'text-[#BFC3C8] hover:bg-[#17181B] hover:text-white'
              }`}
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="p-3 border-t border-[#1E2024] space-y-1">
          <button
            onClick={onBackToStore}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-[#BFC3C8] hover:bg-[#17181B] cursor-pointer"
          >
            <ArrowLeft size={14} /> Витрина магазина
          </button>
          <button
            onClick={onLogout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-[#8A8F96] hover:text-white hover:bg-[#17181B] cursor-pointer"
          >
            <LogOut size={14} /> Выйти ({session.login})
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenu && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/70" onClick={() => setMobileMenu(false)} />
          <aside className="relative w-64 max-w-[82vw] bg-[#0B0B0C] border-r border-[#24272C] flex flex-col h-full">
            <div className="px-4 py-4 border-b border-[#1E2024] flex items-center justify-between">
              <span className="font-display text-xs font-bold tracking-[0.12em] chrome-text">ARTIKSHOP</span>
              <button onClick={() => setMobileMenu(false)} className="p-1.5 text-[#BFC3C8]"><X size={18} /></button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
              {MENU_ITEMS.map((item) => (
                <button
                  key={item.id}
                  onClick={() => { setTab(item.id); setMobileMenu(false); }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium ${
                    tab === item.id ? 'bg-[#E5E7EB] text-[#050505]' : 'text-[#BFC3C8]'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
            <div className="p-3 border-t border-[#1E2024] flex gap-2">
              <button onClick={onBackToStore} className="flex-1 chrome-btn-ghost py-2 rounded-lg text-xs">Магазин</button>
              <button onClick={onLogout} className="flex-1 chrome-btn-ghost py-2 rounded-lg text-xs">Выйти</button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 border-b border-[#1E2024] bg-[#08080A]/90 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setMobileMenu(true)} className="lg:hidden p-1.5 text-[#E5E7EB]"><Menu size={20} /></button>
            <h1 className="text-sm sm:text-base font-semibold text-[#F7F8FA] truncate">
              {MENU_ITEMS.find((x) => x.id === tab)?.label}
            </h1>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button onClick={onBackToStore} className="hidden sm:inline-flex chrome-btn-ghost px-3 py-1.5 rounded-lg text-xs cursor-pointer">
              На сайт
            </button>
            <button onClick={loadOverview} className="chrome-btn-ghost px-3 py-1.5 rounded-lg text-xs cursor-pointer">
              Обновить
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          {/* 1. DASHBOARD */}
          {tab === 'dashboard' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: 'Общая выручка', val: formatRub(m.totalRevenueRub) },
                  { label: 'Продажи сегодня', val: formatRub(m.todayRevenueRub) },
                  { label: 'Продажи за месяц', val: formatRub(m.monthRevenueRub) },
                  { label: 'Средний чек', val: formatRub(m.averageOrderRub) },
                  { label: 'Всего заказов', val: m.totalOrders },
                  { label: 'Ожидают оплаты', val: m.pendingOrders },
                  { label: 'Активных товаров', val: m.activeProducts },
                  { label: 'Открытых услуг', val: m.openServiceTasks },
                ].map((kpi) => (
                  <div key={kpi.label} className="glass-panel rounded-xl p-4">
                    <div className="text-xs text-[#8A8F96]">{kpi.label}</div>
                    <div className="text-xl font-bold font-mono tabular-nums text-[#F7F8FA] mt-1">{kpi.val}</div>
                  </div>
                ))}
              </div>

              <div className="glass-panel rounded-xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-semibold text-[#F7F8FA]">Выручка за 14 дней (данные из БД)</h2>
                  <span className="text-xs text-[#8A8F96] font-mono tabular-nums">Покупателей: {m.totalBuyers}</span>
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={m.revenueSeries}>
                      <defs>
                        <linearGradient id="silverGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#E5E7EB" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#E5E7EB" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="#22252A" strokeDasharray="3 3" />
                      <XAxis dataKey="date" stroke="#8A8F96" fontSize={11} />
                      <YAxis stroke="#8A8F96" fontSize={11} />
                      <Tooltip
                        contentStyle={{ background: '#101010', border: '1px solid #2C2F35', borderRadius: 8, color: '#F7F8FA', fontSize: 12 }}
                      />
                      <Area type="monotone" dataKey="revenue" name="Выручка ₽" stroke="#E5E7EB" strokeWidth={2} fill="url(#silverGrad)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="glass-panel rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-semibold text-[#F7F8FA]">Годовой лимит НПД</h3>
                  <p className="text-xs text-[#8A8F96] mt-1 font-mono tabular-nums">
                    {formatRub(m.npdUsedYearRub)} / {formatRub(m.npdAnnualLimitRub)} ({npdPct.toFixed(1)}%)
                  </p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setTab('products')} className="chrome-btn-primary px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer">
                    Создать товар
                  </button>
                  <button onClick={() => setTab('vps_code')} className="chrome-btn-ghost px-4 py-2 rounded-lg text-xs cursor-pointer">
                    Код для VPS
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 2. ORDERS */}
          {tab === 'orders' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {['all', 'pending', 'paid', 'processing', 'delivered', 'confirmed', 'dispute', 'refunded'].map((st) => (
                  <button
                    key={st}
                    onClick={() => setOrderFilter(st)}
                    className={`px-3 py-1.5 rounded-lg text-xs cursor-pointer ${
                      orderFilter === st ? 'bg-[#E5E7EB] text-[#050505] font-semibold' : 'bg-[#121214] text-[#BFC3C8]'
                    }`}
                  >
                    {st === 'all' ? 'Все' : ORDER_STATUS_LABEL[st as OrderStatus]}
                  </button>
                ))}
              </div>
              <div className="glass-panel rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#22252A] text-[#8A8F96]">
                    <tr>
                      <th className="px-4 py-3">№</th>
                      <th className="px-4 py-3">Покупатель</th>
                      <th className="px-4 py-3">Метод</th>
                      <th className="px-4 py-3">Сумма</th>
                      <th className="px-4 py-3">Статус</th>
                      <th className="px-4 py-3">Действие</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1A1C20]">
                    {data.orders
                      .filter((o) => orderFilter === 'all' || o.status === orderFilter)
                      .map((o) => (
                        <tr key={o.id} className="hover:bg-[#141518]">
                          <td className="px-4 py-3 font-mono">#{o.id}</td>
                          <td className="px-4 py-3">
                            <div className="text-[#F7F8FA] font-medium">{o.buyerName}</div>
                            <div className="text-[#8A8F96]">{o.buyerEmail}</div>
                          </td>
                          <td className="px-4 py-3">{o.paymentMethod}</td>
                          <td className="px-4 py-3 font-mono tabular-nums">{formatRub(o.totalRub)}</td>
                          <td className="px-4 py-3">{ORDER_STATUS_LABEL[o.status]}</td>
                          <td className="px-4 py-3">
                            <select
                              value={o.status}
                              onChange={async (e) => {
                                const res = await fetch(`/api/admin/orders/${o.id}/status`, {
                                  method: 'PUT',
                                  headers: authHeaders(),
                                  body: JSON.stringify({ status: e.target.value }),
                                });
                                const d = await res.json();
                                if (!res.ok) onNotify(d.error || 'Нельзя изменить статус.');
                                else { onNotify(`Статус заказа #${o.id} обновлён.`); loadOverview(); }
                              }}
                              className="bg-[#0B0B0C] border border-[#2C2F35] rounded px-2 py-1 text-xs text-[#F7F8FA]"
                            >
                              {Object.entries(ORDER_STATUS_LABEL).map(([k, label]) => (
                                <option key={k} value={k}>{label}</option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      ))}
                    {data.orders.length === 0 && (
                      <tr><td colSpan={6} className="px-4 py-8 text-center text-[#8A8F96]">Заказов пока нет.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-[#8A8F96]">
                Перевод заказа в статус «Оплачен» вручную заблокирован сервером без подтверждённого уведомления платёжной системы.
              </p>
            </div>
          )}

          {/* 3. PRODUCTS */}
          {tab === 'products' && (
            <div className="grid lg:grid-cols-12 gap-6 items-start">
              <form onSubmit={saveProduct} className="lg:col-span-5 glass-panel rounded-xl p-5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold">{prodForm.id ? `Редактирование #${prodForm.id}` : 'Новый товар'}</h2>
                  {prodForm.id > 0 && (
                    <button
                      type="button"
                      onClick={() => setProdForm({ ...prodForm, id: 0, title: '', shortDescription: '', fullDescription: '', priceRub: '', priceStars: '', imageUrl: '', digitalFileId: '', digitalFileName: '' })}
                      className="text-xs text-[#8A8F96] hover:text-white cursor-pointer"
                    >
                      Сбросить
                    </button>
                  )}
                </div>

                <input required placeholder="Название товара" value={prodForm.title} onChange={(e) => setProdForm({ ...prodForm, title: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs text-[#F7F8FA]" />

                <select value={prodForm.categoryId} onChange={(e) => setProdForm({ ...prodForm, categoryId: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs text-[#F7F8FA]">
                  {data.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>

                <div className="grid grid-cols-2 gap-2.5">
                  <input required type="number" min="1" placeholder="Цена ₽" value={prodForm.priceRub} onChange={(e) => setProdForm({ ...prodForm, priceRub: e.target.value })} className="px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs font-mono text-[#F7F8FA]" />
                  <input type="number" min="0" placeholder="Остаток (пусто = ∞)" value={prodForm.stock} onChange={(e) => setProdForm({ ...prodForm, stock: e.target.value })} className="px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs font-mono text-[#F7F8FA]" />
                </div>

                <input placeholder="Краткое описание" value={prodForm.shortDescription} onChange={(e) => setProdForm({ ...prodForm, shortDescription: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs text-[#F7F8FA]" />
                <textarea rows={3} placeholder="Полное описание (обязательно для публикации)" value={prodForm.fullDescription} onChange={(e) => setProdForm({ ...prodForm, fullDescription: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs text-[#F7F8FA]" />
                <input placeholder="Что входит в товар" value={prodForm.whatsIncluded} onChange={(e) => setProdForm({ ...prodForm, whatsIncluded: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs text-[#F7F8FA]" />
                <input placeholder="Срок выдачи" value={prodForm.deliveryTerm} onChange={(e) => setProdForm({ ...prodForm, deliveryTerm: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs text-[#F7F8FA]" />

                <div className="space-y-2 pt-1">
                  <label className="flex items-center gap-2 text-xs text-[#BFC3C8] cursor-pointer">
                    <Upload size={14} />
                    <span>{prodForm.imageUrl ? 'Обложка загружена (заменить)' : 'Загрузить изображение (JPG/PNG/WebP)'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const res = await uploadAsset(f, 'public_image');
                        if (res?.publicUrl) setProdForm((p) => ({ ...p, imageUrl: res.publicUrl }));
                      }}
                    />
                  </label>
                  <label className="flex items-center gap-2 text-xs text-[#BFC3C8] cursor-pointer">
                    <Upload size={14} />
                    <span>{prodForm.digitalFileName ? `Файл: ${prodForm.digitalFileName}` : 'Загрузить цифровой файл (вне public)'}</span>
                    <input
                      type="file"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const res = await uploadAsset(f, 'private_digital');
                        if (res?.file) setProdForm((p) => ({ ...p, digitalFileId: res.file.id, digitalFileName: res.file.originalName }));
                      }}
                    />
                  </label>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <select value={prodForm.status} onChange={(e) => setProdForm({ ...prodForm, status: e.target.value as 'draft' | 'published' | 'hidden' })} className="px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs text-[#F7F8FA]">
                    <option value="published">Опубликовать</option>
                    <option value="draft">Черновик</option>
                    <option value="hidden">Скрыть</option>
                  </select>
                  <label className="inline-flex items-center gap-2 text-xs text-[#E5E7EB] cursor-pointer">
                    <input type="checkbox" checked={prodForm.isVerified} onChange={(e) => setProdForm({ ...prodForm, isVerified: e.target.checked })} className="accent-[#E5E7EB]" />
                    Проверено / Оригинал
                  </label>
                </div>

                <button type="submit" className="w-full chrome-btn-primary py-2.5 rounded-lg text-xs font-semibold cursor-pointer">
                  {prodForm.id ? 'Сохранить изменения' : 'Сохранить товар'}
                </button>
              </form>

              <div className="lg:col-span-7 glass-panel rounded-xl p-5 space-y-3">
                <h2 className="text-sm font-semibold">Товары в базе ({data.products.length})</h2>
                {data.products.length === 0 ? (
                  <p className="text-xs text-[#8A8F96] py-6">Товаров пока нет. Добавьте первую позицию слева.</p>
                ) : (
                  <div className="space-y-3">
                    {data.products.map((p) => (
                      <div key={p.id} className="p-3.5 rounded-lg bg-[#0D0D0F] border border-[#25272C] flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#F7F8FA] truncate">{p.title}</div>
                          <div className="text-xs text-[#8A8F96] font-mono tabular-nums">
                            {formatRub(p.priceRub)} · {p.status} · {p.isVerified ? 'Проверено' : 'Обычный'}
                          </div>
                        </div>
                        <div className="flex gap-2 shrink-0">
                          <button
                            onClick={() =>
                              setProdForm({
                                id: p.id,
                                categoryId: p.categoryId,
                                title: p.title,
                                shortDescription: p.shortDescription,
                                fullDescription: p.fullDescription,
                                priceRub: String(p.priceRub),
                                priceStars: p.priceStars ? String(p.priceStars) : '',
                                imageUrl: p.imageUrl || '',
                                digitalFileId: p.digitalFileId || '',
                                digitalFileName: p.digitalFileName || '',
                                whatsIncluded: p.whatsIncluded,
                                deliveryTerm: p.deliveryTerm,
                                terms: p.terms,
                                stock: p.stock === null ? '' : String(p.stock),
                                status: p.status,
                                isVerified: p.isVerified,
                              })
                            }
                            className="chrome-btn-ghost px-3 py-1.5 rounded text-xs cursor-pointer"
                          >
                            Изменить
                          </button>
                          <button
                            onClick={async () => {
                              await fetch(`/api/admin/products/${p.id}`, { method: 'DELETE', headers: authHeaders() });
                              onNotify('Товар удалён.');
                              await loadOverview();
                              onStoreChanged();
                            }}
                            className="p-1.5 text-[#8A8F96] hover:text-white cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 4. CATEGORIES */}
          {tab === 'categories' && (
            <div className="space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = await fetch('/api/admin/categories', {
                    method: 'POST',
                    headers: authHeaders(),
                    body: JSON.stringify({ name: catName, description: catDesc }),
                  });
                  if (res.ok) {
                    setCatName('');
                    setCatDesc('');
                    onNotify('Категория добавлена.');
                    loadOverview();
                    onStoreChanged();
                  }
                }}
                className="glass-panel rounded-xl p-5 flex flex-wrap gap-3"
              >
                <input required placeholder="Название категории" value={catName} onChange={(e) => setCatName(e.target.value)} className="flex-1 min-w-[180px] px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs" />
                <input placeholder="Описание" value={catDesc} onChange={(e) => setCatDesc(e.target.value)} className="flex-1 min-w-[200px] px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs" />
                <button type="submit" className="chrome-btn-primary px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer">Добавить</button>
              </form>
              <div className="glass-panel rounded-xl divide-y divide-[#1E2024]">
                {data.categories.map((c) => (
                  <div key={c.id} className="px-5 py-3.5 flex items-center justify-between gap-4 text-sm">
                    <div>
                      <div className="font-medium text-[#F7F8FA]">{c.name}</div>
                      <div className="text-xs text-[#8A8F96]">{c.description}</div>
                    </div>
                    <button
                      onClick={async () => {
                        await fetch(`/api/admin/categories/${c.id}`, { method: 'DELETE', headers: authHeaders() });
                        loadOverview();
                        onStoreChanged();
                      }}
                      className="text-xs text-[#8A8F96] hover:text-white cursor-pointer"
                    >
                      Удалить
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. SERVICES */}
          {tab === 'services' && (
            <div className="space-y-6">
              <div className="grid lg:grid-cols-12 gap-6 items-start">
                <form onSubmit={saveService} className="lg:col-span-5 glass-panel rounded-xl p-5 space-y-3">
                  <h2 className="text-sm font-semibold">Добавить / изменить услугу</h2>
                  <input required placeholder="Название услуги" value={svcForm.title} onChange={(e) => setSvcForm({ ...svcForm, title: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs" />
                  <select value={svcForm.categoryId} onChange={(e) => setSvcForm({ ...svcForm, categoryId: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs">
                    {data.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <input required type="number" min="1" placeholder="Цена ₽" value={svcForm.priceRub} onChange={(e) => setSvcForm({ ...svcForm, priceRub: e.target.value })} className="px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs font-mono" />
                    <input placeholder="Срок" value={svcForm.deliveryTerm} onChange={(e) => setSvcForm({ ...svcForm, deliveryTerm: e.target.value })} className="px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs" />
                  </div>
                  <textarea rows={3} placeholder="Полное описание" value={svcForm.fullDescription} onChange={(e) => setSvcForm({ ...svcForm, fullDescription: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs" />
                  <input placeholder="Примеры работ (ссылка или текст)" value={svcForm.examplesText} onChange={(e) => setSvcForm({ ...svcForm, examplesText: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs" />
                  <label className="inline-flex items-center gap-2 text-xs text-[#E5E7EB]">
                    <input type="checkbox" checked={svcForm.acceptingOrders} onChange={(e) => setSvcForm({ ...svcForm, acceptingOrders: e.target.checked })} className="accent-[#E5E7EB]" />
                    Принимать заказы
                  </label>
                  <button type="submit" className="w-full chrome-btn-primary py-2.5 rounded-lg text-xs font-semibold cursor-pointer">Сохранить услугу</button>
                </form>

                <div className="lg:col-span-7 glass-panel rounded-xl p-5 space-y-3">
                  <h2 className="text-sm font-semibold">Очередь задач (service_tasks: {data.serviceTasks.length})</h2>
                  {data.serviceTasks.length === 0 ? (
                    <p className="text-xs text-[#8A8F96] py-4">Задач по услугам пока нет.</p>
                  ) : (
                    data.serviceTasks.map((t) => (
                      <div key={t.id} className="p-4 rounded-lg bg-[#0D0D0F] border border-[#25272C] space-y-2">
                        <div className="flex justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#F7F8FA]">#{t.id} {t.serviceTitle} ({t.buyerName})</span>
                          <select
                            value={t.status}
                            onChange={async (e) => {
                              await fetch(`/api/admin/service-tasks/${t.id}`, {
                                method: 'PUT',
                                headers: authHeaders(),
                                body: JSON.stringify({ status: e.target.value as ServiceTaskStatus }),
                              });
                              loadOverview();
                            }}
                            className="bg-[#0B0B0C] border border-[#2C2F35] rounded px-2 py-1 text-xs"
                          >
                            {Object.entries(SERVICE_TASK_STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                          </select>
                        </div>
                        <p className="text-xs text-[#8A8F96]">{t.brief}</p>
                      </div>
                    ))
                  )}
                  <h3 className="text-sm font-semibold pt-4 border-t border-[#1E2024]">Опубликованные услуги ({data.services.length})</h3>
                  {data.services.map((s) => (
                    <div key={s.id} className="flex items-center justify-between text-xs py-2 border-b border-[#1A1C20]">
                      <span>{s.title} · {formatRub(s.priceRub)}</span>
                      <button
                        onClick={async () => {
                          await fetch(`/api/admin/services/${s.id}`, { method: 'DELETE', headers: authHeaders() });
                          loadOverview();
                          onStoreChanged();
                        }}
                        className="text-[#8A8F96] hover:text-white cursor-pointer"
                      >
                        Удалить
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 6. BUYERS */}
          {tab === 'buyers' && (
            <div className="glass-panel rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#22252A] text-[#8A8F96]">
                  <tr>
                    <th className="px-4 py-3">ID</th>
                    <th className="px-4 py-3">Покупатель</th>
                    <th className="px-4 py-3">Telegram ID</th>
                    <th className="px-4 py-3">Статус</th>
                    <th className="px-4 py-3">Действие</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A1C20]">
                  {data.users.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3 font-mono">#{u.id}</td>
                      <td className="px-4 py-3">
                        <div className="text-[#F7F8FA]">{u.name}</div>
                        <div className="text-[#8A8F96]">{u.email}</div>
                      </td>
                      <td className="px-4 py-3 font-mono">{u.telegramId || '—'}</td>
                      <td className="px-4 py-3">{u.isBanned ? `Забанен (${u.banReason})` : 'Активен'}</td>
                      <td className="px-4 py-3">
                        <button
                          onClick={async () => {
                            await fetch(`/api/admin/users/${u.id}/ban`, {
                              method: 'PUT',
                              headers: authHeaders(),
                              body: JSON.stringify({ isBanned: !u.isBanned, reason: !u.isBanned ? 'Ограничение владельцем' : '' }),
                            });
                            loadOverview();
                          }}
                          className="chrome-btn-ghost px-3 py-1 rounded text-xs cursor-pointer"
                        >
                          {u.isBanned ? 'Разбанить' : 'Забанить'}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {data.users.length === 0 && (
                    <tr><td colSpan={5} className="px-4 py-8 text-center text-[#8A8F96]">Покупателей пока нет.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* 7. PAYMENTS */}
          {tab === 'payments' && (
            <div className="space-y-6">
              <div className="glass-panel rounded-xl p-5 space-y-3">
                <h2 className="text-sm font-semibold">Проверка подписи Robokassa MD5 (Result URL)</h2>
                <div className="grid sm:grid-cols-4 gap-2.5">
                  <input placeholder="OutSum" value={md5Input.outSum} onChange={(e) => setMd5Input({ ...md5Input, outSum: e.target.value })} className="px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs font-mono" />
                  <input placeholder="InvId" value={md5Input.invId} onChange={(e) => setMd5Input({ ...md5Input, invId: e.target.value })} className="px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs font-mono" />
                  <input placeholder="SignatureValue" value={md5Input.signature} onChange={(e) => setMd5Input({ ...md5Input, signature: e.target.value })} className="px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs font-mono" />
                  <button
                    onClick={async () => {
                      const res = await fetch('/api/admin/payments/verify-md5', { method: 'POST', headers: authHeaders(), body: JSON.stringify(md5Input) });
                      const d = await res.json();
                      setMd5Result(d.message || '');
                    }}
                    className="chrome-btn-primary rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    Проверить
                  </button>
                </div>
                {md5Result && <p className="text-xs text-[#E5E7EB]">{md5Result}</p>}
              </div>

              <div className="glass-panel rounded-xl overflow-x-auto">
                <div className="px-5 py-3 border-b border-[#22252A] text-sm font-semibold">Платежи ({data.payments.length})</div>
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#22252A] text-[#8A8F96]">
                    <tr><th className="px-4 py-2.5">ID</th><th className="px-4 py-2.5">Заказ</th><th className="px-4 py-2.5">Провайдер</th><th className="px-4 py-2.5">Сумма</th><th className="px-4 py-2.5">Статус</th></tr>
                  </thead>
                  <tbody className="divide-y divide-[#1A1C20]">
                    {data.payments.map((p) => (
                      <tr key={p.id}><td className="px-4 py-2.5 font-mono">#{p.id}</td><td className="px-4 py-2.5 font-mono">#{p.orderId}</td><td className="px-4 py-2.5">{p.provider}</td><td className="px-4 py-2.5 font-mono">{formatRub(p.amountRub)}</td><td className="px-4 py-2.5">{PAYMENT_STATUS_LABEL[p.status]}</td></tr>
                    ))}
                    {data.payments.length === 0 && <tr><td colSpan={5} className="px-4 py-6 text-center text-[#8A8F96]">Платежей пока нет.</td></tr>}
                  </tbody>
                </table>
              </div>

              <div className="glass-panel rounded-xl p-5 space-y-2">
                <h3 className="text-sm font-semibold">Журнал уведомлений (payment_logs: {data.paymentLogs.length})</h3>
                {data.paymentLogs.length === 0 ? <p className="text-xs text-[#8A8F96]">Входящих уведомлений пока нет.</p> : data.paymentLogs.map((l) => (
                  <div key={l.id} className="text-xs text-[#BFC3C8] font-mono border-b border-[#1A1C20] py-2">
                    {formatDateTime(l.createdAt)} · {l.provider} · order #{l.orderId ?? '—'} · sig={String(l.signatureValid)} · {l.resultText}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 8. REFUNDS */}
          {tab === 'refunds' && (
            <div className="glass-panel rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-semibold">Заявки на возврат ({data.refunds.length})</h2>
              {data.refunds.length === 0 ? <p className="text-xs text-[#8A8F96]">Заявок на возврат нет.</p> : data.refunds.map((r) => (
                <div key={r.id} className="p-4 rounded-lg bg-[#0D0D0F] border border-[#25272C] flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-semibold text-[#F7F8FA]">Заказ #{r.orderId} · {formatRub(r.amountRub)} ({r.status})</div>
                    <div className="text-[#8A8F96] mt-0.5">{r.buyerName}: {r.reason}</div>
                  </div>
                  <div className="flex gap-2">
                    {(['approved', 'rejected', 'completed'] as const).map((st) => (
                      <button
                        key={st}
                        onClick={async () => {
                          await fetch(`/api/admin/refunds/${r.id}`, {
                            method: 'PUT',
                            headers: authHeaders(),
                            body: JSON.stringify({ status: st }),
                          });
                          loadOverview();
                        }}
                        className="chrome-btn-ghost px-3 py-1 rounded cursor-pointer"
                      >
                        {st === 'approved' ? 'Одобрить' : st === 'rejected' ? 'Отклонить' : 'Завершён'}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 9. RECEIPTS & NPD */}
          {tab === 'receipts' && (
            <div className="space-y-5">
              <div className="glass-panel rounded-xl p-5 space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="font-semibold">Контроль годового лимита НПД</span>
                  <span className="font-mono tabular-nums">{formatRub(m.npdUsedYearRub)} / {formatRub(m.npdAnnualLimitRub)}</span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#1C1E22] overflow-hidden">
                  <div className="h-full bg-[#E5E7EB]" style={{ width: `${npdPct}%` }} />
                </div>
                <p className="text-xs text-[#8A8F96]">Квитанция Robokassa не заменяет чек самозанятого (Робочеки СМЗ / «Мой налог»).</p>
              </div>
              <div className="glass-panel rounded-xl p-5 space-y-2">
                <h2 className="text-sm font-semibold">Чеки ({data.receipts.length})</h2>
                {data.receipts.length === 0 ? <p className="text-xs text-[#8A8F96]">Чеков пока нет.</p> : data.receipts.map((r) => (
                  <div key={r.id} className="py-2.5 border-b border-[#1A1C20] flex justify-between gap-3 text-xs">
                    <span>#{r.orderId} · {r.itemName} · {formatRub(r.amountRub)}</span>
                    <span className="font-mono">{r.status} {r.receiptNumber ? `№${r.receiptNumber}` : ''}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 10. PROMOCODES */}
          {tab === 'promocodes' && (
            <div className="space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = await fetch('/api/admin/promocodes', {
                    method: 'POST',
                    headers: authHeaders(),
                    body: JSON.stringify({
                      code: promoForm.code,
                      discountType: promoForm.discountType,
                      value: Number(promoForm.value),
                      maxUses: promoForm.maxUses ? Number(promoForm.maxUses) : null,
                    }),
                  });
                  if (res.ok) {
                    setPromoForm({ code: '', discountType: 'percent', value: '10', maxUses: '' });
                    onNotify('Промокод создан.');
                    loadOverview();
                  }
                }}
                className="glass-panel rounded-xl p-5 flex flex-wrap gap-3"
              >
                <input required placeholder="КОД" value={promoForm.code} onChange={(e) => setPromoForm({ ...promoForm, code: e.target.value })} className="px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs uppercase font-mono" />
                <select value={promoForm.discountType} onChange={(e) => setPromoForm({ ...promoForm, discountType: e.target.value as 'percent' | 'fixed' })} className="px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs">
                  <option value="percent">Процент %</option>
                  <option value="fixed">Фикс ₽</option>
                </select>
                <input required type="number" min="1" value={promoForm.value} onChange={(e) => setPromoForm({ ...promoForm, value: e.target.value })} className="w-24 px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs font-mono" />
                <input type="number" min="1" placeholder="Лимит" value={promoForm.maxUses} onChange={(e) => setPromoForm({ ...promoForm, maxUses: e.target.value })} className="w-24 px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs font-mono" />
                <button type="submit" className="chrome-btn-primary px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer">Создать</button>
              </form>
              <div className="glass-panel rounded-xl divide-y divide-[#1E2024]">
                {data.promocodes.length === 0 ? <p className="p-5 text-xs text-[#8A8F96]">Промокодов пока нет.</p> : data.promocodes.map((p) => (
                  <div key={p.id} className="px-5 py-3 flex justify-between items-center text-xs">
                    <span className="font-mono text-[#F7F8FA]">{p.code} · {p.discountType === 'percent' ? `${p.value}%` : formatRub(p.value)} · исп. {p.usedCount}/{p.maxUses ?? '∞'}</span>
                    <button onClick={async () => { await fetch(`/api/admin/promocodes/${p.id}/toggle`, { method: 'PUT', headers: authHeaders() }); loadOverview(); }} className="chrome-btn-ghost px-3 py-1 rounded cursor-pointer">
                      {p.isActive ? 'Отключить' : 'Включить'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 11. REVIEWS */}
          {tab === 'reviews' && (
            <div className="glass-panel rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-semibold">Отзывы ({data.reviews.length})</h2>
              {data.reviews.length === 0 ? <p className="text-xs text-[#8A8F96]">Реальных отзывов пока нет. Искусственные отзывы не добавляются.</p> : data.reviews.map((r) => (
                <div key={r.id} className="p-3.5 rounded-lg bg-[#0D0D0F] border border-[#25272C] text-xs space-y-2">
                  <div className="flex justify-between"><span>{r.buyerName} · {r.rating}/5 · Заказ #{r.orderId}</span><button onClick={async () => { await fetch(`/api/admin/reviews/${r.id}`, { method: 'PUT', headers: authHeaders(), body: JSON.stringify({ isHidden: !r.isHidden }) }); loadOverview(); }} className="underline cursor-pointer">{r.isHidden ? 'Показать' : 'Скрыть'}</button></div>
                  <p className="text-[#BFC3C8]">{r.text}</p>
                </div>
              ))}
            </div>
          )}

          {/* 12. SUPPORT */}
          {tab === 'support' && (
            <div className="space-y-3">
              {data.supportTickets.length === 0 ? <div className="glass-panel rounded-xl p-6 text-xs text-[#8A8F96]">Обращений пока нет.</div> : data.supportTickets.map((t) => (
                <div key={t.id} className="glass-panel rounded-xl p-5 space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="font-semibold">#{t.id} {t.subject} — {t.buyerName} ({t.buyerContact})</span>
                    <span className="text-xs text-[#BFC3C8]">{TICKET_STATUS_LABEL[t.status]}</span>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    {t.messages.map((msg, i) => (
                      <div key={i} className="text-[#BFC3C8]"><strong className="text-[#F7F8FA]">{msg.sender === 'admin' ? 'Владелец:' : 'Покупатель:'}</strong> {msg.text}</div>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      placeholder="Ответ покупателю…"
                      value={ticketReplies[t.id] || ''}
                      onChange={(e) => setTicketReplies({ ...ticketReplies, [t.id]: e.target.value })}
                      className="flex-1 px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs"
                    />
                    <button
                      onClick={async () => {
                        await fetch(`/api/admin/tickets/${t.id}/reply`, {
                          method: 'POST',
                          headers: authHeaders(),
                          body: JSON.stringify({ text: ticketReplies[t.id] || '', status: 'waiting_buyer' as TicketStatus }),
                        });
                        setTicketReplies({ ...ticketReplies, [t.id]: '' });
                        loadOverview();
                      }}
                      className="chrome-btn-primary px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                    >
                      Ответить
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 13. NOTIFICATIONS */}
          {tab === 'notifications' && (
            <div className="glass-panel rounded-xl p-5 space-y-3">
              <div className="flex justify-between items-center">
                <h2 className="text-sm font-semibold">Уведомления владельца ({data.notifications.length})</h2>
                <button onClick={async () => { await fetch('/api/admin/notifications/read-all', { method: 'PUT', headers: authHeaders() }); loadOverview(); }} className="text-xs text-[#BFC3C8] hover:text-white cursor-pointer">Прочитать все</button>
              </div>
              {data.notifications.length === 0 ? <p className="text-xs text-[#8A8F96]">Событий пока нет.</p> : data.notifications.map((n) => (
                <div key={n.id} className="py-2.5 border-b border-[#1A1C20] text-xs">
                  <div className="text-[#F7F8FA] font-medium">{n.title} · <span className="text-[#8A8F96] font-mono">{formatDateTime(n.createdAt)}</span></div>
                  <div className="text-[#8A8F96]">{n.body}</div>
                </div>
              ))}
            </div>
          )}

          {/* 14. STATS */}
          {tab === 'stats' && (
            <div className="glass-panel rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap justify-between items-center gap-3">
                <h2 className="text-base font-semibold">Финансовая сводка</h2>
                <button onClick={() => downloadWithAuth('/api/admin/export/orders.csv', 'artikshop-orders.csv')} className="chrome-btn-primary px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 cursor-pointer">
                  <Download size={14} /> Экспорт CSV
                </button>
              </div>
              <div className="grid sm:grid-cols-3 gap-4 text-sm">
                <div className="p-4 rounded-lg bg-[#0D0D0F] border border-[#25272C]"><div className="text-xs text-[#8A8F96]">Подтверждённая выручка</div><div className="font-mono text-lg font-bold mt-1">{formatRub(m.totalRevenueRub)}</div></div>
                <div className="p-4 rounded-lg bg-[#0D0D0F] border border-[#25272C]"><div className="text-xs text-[#8A8F96]">Завершённые возвраты</div><div className="font-mono text-lg font-bold mt-1">{formatRub(m.totalRefundsRub)}</div></div>
                <div className="p-4 rounded-lg bg-[#0D0D0F] border border-[#25272C]"><div className="text-xs text-[#8A8F96]">Чек НПД (за год)</div><div className="font-mono text-lg font-bold mt-1">{formatRub(m.npdUsedYearRub)}</div></div>
              </div>
            </div>
          )}

          {/* 15. FILES */}
          {tab === 'files' && (
            <div className="glass-panel rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-semibold">Защищённое хранилище ({data.files.length})</h2>
              {data.files.length === 0 ? <p className="text-xs text-[#8A8F96]">Загруженных файлов пока нет.</p> : data.files.map((f) => (
                <div key={f.id} className="py-2.5 border-b border-[#1A1C20] flex justify-between items-center text-xs">
                  <div>
                    <div className="text-[#F7F8FA]">{f.originalName}</div>
                    <div className="text-[#8A8F96] font-mono">{f.visibility} · {formatFileSize(f.sizeBytes)} · {formatDateTime(f.createdAt)}</div>
                  </div>
                  <button onClick={async () => { await fetch(`/api/admin/files/${f.id}`, { method: 'DELETE', headers: authHeaders() }); loadOverview(); }} className="text-[#8A8F96] hover:text-white cursor-pointer">Удалить</button>
                </div>
              ))}
            </div>
          )}

          {/* 16. STAFF */}
          {tab === 'staff' && (
            <div className="space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = await fetch('/api/admin/staff', { method: 'POST', headers: authHeaders(), body: JSON.stringify(staffForm) });
                  if (res.ok) {
                    setStaffForm({ name: '', login: '', telegramId: '', role: 'order_manager' });
                    loadOverview();
                  } else {
                    const d = await res.json();
                    onNotify(d.error || 'Ошибка.');
                  }
                }}
                className="glass-panel rounded-xl p-5 grid sm:grid-cols-5 gap-3"
              >
                <input required placeholder="Имя" value={staffForm.name} onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })} className="px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs" />
                <input required placeholder="Логин" value={staffForm.login} onChange={(e) => setStaffForm({ ...staffForm, login: e.target.value })} className="px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs" />
                <input required placeholder="Telegram ID" value={staffForm.telegramId} onChange={(e) => setStaffForm({ ...staffForm, telegramId: e.target.value.replace(/\D/g, '') })} className="px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs font-mono" />
                <select value={staffForm.role} onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value as StaffRoleCode })} className="px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs">
                  {(['admin', 'order_manager', 'service_specialist', 'support_specialist'] as StaffRoleCode[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                </select>
                <button type="submit" className="chrome-btn-primary rounded-lg text-xs font-semibold cursor-pointer">Добавить</button>
              </form>
              <div className="glass-panel rounded-xl divide-y divide-[#1E2024]">
                {data.staff.map((m) => (
                  <div key={m.id} className="px-5 py-3 flex justify-between items-center text-xs">
                    <span>{m.name} · {ROLE_LABEL[m.role]} · TG {m.telegramId || '—'}</span>
                    {m.role !== 'owner' && (
                      <button onClick={async () => { await fetch(`/api/admin/staff/${m.id}/toggle`, { method: 'PUT', headers: authHeaders() }); loadOverview(); }} className="chrome-btn-ghost px-3 py-1 rounded cursor-pointer">
                        {m.isActive ? 'Отключить' : 'Включить'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 17. DESIGN EDITOR */}
          {tab === 'design' && designDraft && (
            <div className="glass-panel rounded-xl p-6 space-y-4 max-w-2xl">
              <h2 className="text-sm font-semibold">Редактор главной страницы</h2>
              <input placeholder="Название бренда" value={designDraft.brandName} onChange={(e) => setDesignDraft({ ...designDraft, brandName: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-sm" />
              <input placeholder="Слоган" value={designDraft.slogan} onChange={(e) => setDesignDraft({ ...designDraft, slogan: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-sm" />
              <input placeholder="Заголовок hero" value={designDraft.heroTitle} onChange={(e) => setDesignDraft({ ...designDraft, heroTitle: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-sm" />
              <textarea rows={3} value={designDraft.heroDescription} onChange={(e) => setDesignDraft({ ...designDraft, heroDescription: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-sm" />
              <div className="flex gap-4 text-xs">
                <label className="inline-flex items-center gap-2"><input type="checkbox" checked={designDraft.crownGlowEnabled} onChange={(e) => setDesignDraft({ ...designDraft, crownGlowEnabled: e.target.checked })} /> Свечение короны</label>
                <label className="inline-flex items-center gap-2"><input type="checkbox" checked={designDraft.showShimmer} onChange={(e) => setDesignDraft({ ...designDraft, showShimmer: e.target.checked })} /> Блик по логотипу</label>
              </div>
              <button
                onClick={async () => {
                  const res = await fetch('/api/admin/design', { method: 'PUT', headers: authHeaders(), body: JSON.stringify(designDraft) });
                  if (res.ok) { onNotify('Дизайн обновлён.'); onStoreChanged(); }
                }}
                className="chrome-btn-primary px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer"
              >
                Сохранить и применить
              </button>
            </div>
          )}

          {/* 18. SETTINGS & 2FA */}
          {tab === 'settings' && settingsDraft && (
            <div className="grid lg:grid-cols-2 gap-6 items-start">
              <div className="glass-panel rounded-xl p-6 space-y-3.5">
                <h2 className="text-sm font-semibold">Реквизиты продавца (НПД) и параметры</h2>
                <input placeholder="ФИО самозанятого" value={settingsDraft.sellerFullName} onChange={(e) => setSettingsDraft({ ...settingsDraft, sellerFullName: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs" />
                <input placeholder="ИНН" value={settingsDraft.sellerInn} onChange={(e) => setSettingsDraft({ ...settingsDraft, sellerInn: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs font-mono" />
                <input placeholder="Email продавца" value={settingsDraft.sellerEmail} onChange={(e) => setSettingsDraft({ ...settingsDraft, sellerEmail: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs" />
                <input placeholder="Telegram контакт" value={settingsDraft.sellerTelegram} onChange={(e) => setSettingsDraft({ ...settingsDraft, sellerTelegram: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs" />
                <input placeholder="CHANNEL_URL (ссылка на канал)" value={settingsDraft.telegramChannelUrl} onChange={(e) => setSettingsDraft({ ...settingsDraft, telegramChannelUrl: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs" />
                <label className="inline-flex items-center gap-2 text-xs text-[#E5E7EB]">
                  <input type="checkbox" checked={settingsDraft.requireChannelSub} onChange={(e) => setSettingsDraft({ ...settingsDraft, requireChannelSub: e.target.checked })} />
                  REQUIRE_CHANNEL_SUB (обязательная подписка)
                </label>
                <div className="text-xs text-[#8A8F96] pt-2 border-t border-[#1E2024]">
                  Robokassa на сервере: {settingsDraft.robokassaConfigured ? 'настроена' : 'не заданы переменные окружения'} · Bot: {settingsDraft.botConfigured ? 'подключён' : 'не задан токен'}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={async () => {
                      const res = await fetch('/api/admin/settings', { method: 'PUT', headers: authHeaders(), body: JSON.stringify(settingsDraft) });
                      if (res.ok) { onNotify('Настройки сохранены.'); onStoreChanged(); }
                    }}
                    className="chrome-btn-primary px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    Сохранить настройки
                  </button>
                  <button onClick={() => downloadWithAuth('/api/admin/export/backup.json', 'artikshop-backup.json')} className="chrome-btn-ghost px-4 py-2.5 rounded-lg text-xs cursor-pointer">
                    Бэкап JSON
                  </button>
                </div>
              </div>

              <div className="glass-panel rounded-xl p-6 space-y-4">
                <h2 className="text-sm font-semibold">Двухфакторная аутентификация (TOTP 2FA)</h2>
                <p className="text-xs text-[#8A8F96]">Текущий статус: <strong className="text-[#F7F8FA]">{data.totpEnabled ? 'Включена' : 'Отключена'}</strong></p>
                {!data.totpEnabled && !totpSetup && (
                  <button
                    onClick={async () => {
                      const res = await fetch('/api/admin/security/totp/setup', { method: 'POST', headers: authHeaders() });
                      if (res.ok) setTotpSetup(await res.json());
                    }}
                    className="chrome-btn-primary px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    Сгенерировать секрет 2FA
                  </button>
                )}
                {totpSetup && (
                  <div className="space-y-3 text-xs">
                    <div className="p-3 rounded bg-[#0B0B0C] border border-[#2C2F35] font-mono break-all select-all">
                      Secret: {totpSetup.secret}
                    </div>
                    <div className="flex gap-2">
                      <input maxLength={6} placeholder="Код из приложения" value={totpConfirmCode} onChange={(e) => setTotpConfirmCode(e.target.value.replace(/\D/g, ''))} className="flex-1 px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] font-mono" />
                      <button
                        onClick={async () => {
                          const res = await fetch('/api/admin/security/totp/enable', { method: 'POST', headers: authHeaders(), body: JSON.stringify({ code: totpConfirmCode }) });
                          if (res.ok) { setTotpSetup(null); setTotpConfirmCode(''); onNotify('2FA включена.'); loadOverview(); }
                          else onNotify('Неверный код.');
                        }}
                        className="chrome-btn-primary px-4 py-2 rounded-lg font-semibold cursor-pointer"
                      >
                        Подтвердить
                      </button>
                    </div>
                  </div>
                )}
                {data.totpEnabled && (
                  <button
                    onClick={async () => {
                      await fetch('/api/admin/security/totp/disable', { method: 'POST', headers: authHeaders() });
                      onNotify('2FA отключена.');
                      loadOverview();
                    }}
                    className="chrome-btn-ghost px-4 py-2 rounded-lg text-xs cursor-pointer"
                  >
                    Отключить 2FA
                  </button>
                )}
              </div>
            </div>
          )}

          {/* 19. AUDIT LOGS */}
          {tab === 'audit' && (
            <div className="glass-panel rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#22252A] text-[#8A8F96]">
                  <tr><th className="px-4 py-3">Дата</th><th className="px-4 py-3">Пользователь</th><th className="px-4 py-3">Действие</th><th className="px-4 py-3">Описание</th></tr>
                </thead>
                <tbody className="divide-y divide-[#1A1C20]">
                  {data.auditLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="px-4 py-2.5 font-mono whitespace-nowrap">{formatDateTime(l.createdAt)}</td>
                      <td className="px-4 py-2.5">{l.actor} ({l.role})</td>
                      <td className="px-4 py-2.5 font-mono">{l.action}</td>
                      <td className="px-4 py-2.5 text-[#BFC3C8]">{l.description}</td>
                    </tr>
                  ))}
                  {data.auditLogs.length === 0 && <tr><td colSpan={4} className="px-4 py-8 text-center text-[#8A8F96]">Записей пока нет.</td></tr>}
                </tbody>
              </table>
            </div>
          )}

          {/* 20. BROADCASTS */}
          {tab === 'broadcasts' && (
            <div className="space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = await fetch('/api/admin/broadcasts', { method: 'POST', headers: authHeaders(), body: JSON.stringify(bcForm) });
                  if (res.ok) {
                    setBcForm({ title: '', audience: 'all', messageText: '', buttonText: '', buttonUrl: '' });
                    onNotify('Рассылка сохранена в журнале.');
                    loadOverview();
                  }
                }}
                className="glass-panel rounded-xl p-5 space-y-3 max-w-2xl"
              >
                <h2 className="text-sm font-semibold">Создать рассылку</h2>
                <input required placeholder="Заголовок рассылки" value={bcForm.title} onChange={(e) => setBcForm({ ...bcForm, title: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs" />
                <select value={bcForm.audience} onChange={(e) => setBcForm({ ...bcForm, audience: e.target.value as 'all' | 'active' | 'buyers' })} className="px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs">
                  <option value="all">Все пользователи</option>
                  <option value="active">Активные</option>
                  <option value="buyers">Покупатели</option>
                </select>
                <textarea required rows={3} placeholder="Текст сообщения…" value={bcForm.messageText} onChange={(e) => setBcForm({ ...bcForm, messageText: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs" />
                <div className="grid grid-cols-2 gap-2">
                  <input placeholder="Текст кнопки" value={bcForm.buttonText} onChange={(e) => setBcForm({ ...bcForm, buttonText: e.target.value })} className="px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs" />
                  <input placeholder="https://artikshop.ru" value={bcForm.buttonUrl} onChange={(e) => setBcForm({ ...bcForm, buttonUrl: e.target.value })} className="px-3 py-2 rounded-lg bg-[#0B0B0C] border border-[#2C2F35] text-xs" />
                </div>
                <button type="submit" className="chrome-btn-primary px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer">Подготовить рассылку</button>
              </form>
              <div className="glass-panel rounded-xl p-5 space-y-2">
                {data.broadcasts.length === 0 ? <p className="text-xs text-[#8A8F96]">История рассылок пуста.</p> : data.broadcasts.map((b) => (
                  <div key={b.id} className="py-2 border-b border-[#1A1C20] text-xs flex justify-between">
                    <span>{b.title} ({b.audience}) · получателей: {b.totalTargets}</span>
                    <span className="font-mono text-[#8A8F96]">{formatDateTime(b.createdAt)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 21. VPS BLUEPRINT BUNDLE */}
          {tab === 'vps_code' && (
            <div className="space-y-4">
              <div className="glass-panel rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold">Комплект развёртывания /opt/artikshop</h2>
                  <p className="text-xs text-[#8A8F96] mt-1">
                    Python 3.12 · FastAPI · PostgreSQL 16 (SQL-миграция) · aiogram 3 · Robokassa MD5 · Telegram Stars · systemd · Caddyfile · Чек-лист (без секретов).
                  </p>
                </div>
                <button
                  onClick={() => downloadWithAuth('/api/admin/vps-bundle/download', 'artikshop-vps.zip')}
                  className="chrome-btn-primary px-5 py-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Download size={14} /> Скачать ZIP
                </button>
              </div>

              <div className="grid lg:grid-cols-12 gap-4 items-start">
                <div className="lg:col-span-4 glass-panel rounded-xl p-3 space-y-1 max-h-[600px] overflow-y-auto">
                  {vpsFiles.map((f) => (
                    <button
                      key={f.path}
                      onClick={() => setActiveVpsPath(f.path)}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs font-mono cursor-pointer truncate ${
                        activeVpsPath === f.path ? 'bg-[#E5E7EB] text-[#050505] font-semibold' : 'text-[#BFC3C8] hover:bg-[#17181B]'
                      }`}
                    >
                      {f.path}
                    </button>
                  ))}
                </div>
                <div className="lg:col-span-8 glass-panel rounded-xl overflow-hidden">
                  {activeVps && (
                    <>
                      <div className="px-4 py-3 border-b border-[#22252A] flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-mono text-[#F7F8FA] truncate">{activeVps.path}</div>
                          <div className="text-[11px] text-[#8A8F96] truncate">{activeVps.description}</div>
                        </div>
                        <button
                          onClick={() => {
                            navigator.clipboard?.writeText(activeVps.content);
                            onNotify(`Скопировано: ${activeVps.path}`);
                          }}
                          className="chrome-btn-ghost px-3 py-1.5 rounded text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          <Copy size={13} /> Копировать
                        </button>
                      </div>
                      <pre className="p-4 text-[11px] leading-relaxed font-mono text-[#E5E7EB] overflow-auto max-h-[540px] bg-[#08080A]">
                        <code>{activeVps.content}</code>
                      </pre>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
