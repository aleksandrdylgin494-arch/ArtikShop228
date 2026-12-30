export type OrderStatus =
  | 'pending'
  | 'paid'
  | 'processing'
  | 'waiting'
  | 'in_progress'
  | 'ready'
  | 'delivered'
  | 'confirmed'
  | 'cancelled'
  | 'refunded'
  | 'dispute';

export type PaymentStatus =
  | 'pending'
  | 'success'
  | 'failed'
  | 'cancelled'
  | 'refunded'
  | 'checking';

export type ServiceTaskStatus =
  | 'new'
  | 'waiting'
  | 'in_progress'
  | 'needs_info'
  | 'review'
  | 'done'
  | 'cancelled'
  | 'refunded';

export type TicketStatus =
  | 'new'
  | 'open'
  | 'waiting_buyer'
  | 'waiting_admin'
  | 'resolved'
  | 'closed';

export type StaffRoleCode =
  | 'owner'
  | 'admin'
  | 'order_manager'
  | 'service_specialist'
  | 'support_specialist';

export interface Category {
  id: number;
  slug: string;
  name: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
}

export interface Product {
  id: number;
  categoryId: number;
  title: string;
  shortDescription: string;
  fullDescription: string;
  priceRub: number;
  priceStars: number;
  imageUrl: string | null;
  gallery: string[];
  digitalFileId: string | null;
  digitalFileName: string | null;
  whatsIncluded: string;
  deliveryTerm: string;
  terms: string;
  stock: number | null; // null = unlimited digital
  status: 'draft' | 'published' | 'hidden';
  isVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceItem {
  id: number;
  categoryId: number;
  title: string;
  shortDescription: string;
  fullDescription: string;
  priceRub: number;
  priceStars: number;
  deliveryTerm: string;
  examplesText: string;
  imageUrl: string | null;
  acceptingOrders: boolean;
  status: 'draft' | 'published' | 'hidden';
  createdAt: string;
  updatedAt: string;
}

export interface OrderItem {
  type: 'product' | 'service';
  refId: number;
  title: string;
  unitPriceRub: number;
  unitPriceStars: number;
  quantity: number;
}

export interface Order {
  id: number;
  buyerUserId: number;
  buyerName: string;
  buyerEmail: string;
  buyerTelegramId: string | null;
  items: OrderItem[];
  subtotalRub: number;
  discountRub: number;
  totalRub: number;
  totalStars: number;
  promocode: string | null;
  paymentMethod: 'robokassa' | 'stars';
  status: OrderStatus;
  acceptedOfferAt: string;
  acceptedIp: string;
  comment: string;
  downloadTokens: Array<{
    token: string;
    productId: number;
    fileName: string;
    expiresAt: string;
    downloadedAt: string | null;
    downloadCount: number;
  }>;
  confirmedAt: string | null;
  disputeReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  id: number;
  orderId: number;
  provider: 'robokassa' | 'stars';
  transactionId: string | null;
  amountRub: number;
  amountStars: number;
  feeRub: number;
  status: PaymentStatus;
  refundAmountRub: number;
  rawSummary: string;
  verifiedSignature: boolean;
  createdAt: string;
}

export interface PaymentLog {
  id: number;
  provider: 'robokassa' | 'stars';
  orderId: number | null;
  payload: Record<string, unknown>;
  signatureValid: boolean;
  resultText: string;
  ip: string;
  createdAt: string;
}

export interface RefundRecord {
  id: number;
  orderId: number;
  buyerName: string;
  amountRub: number;
  amountStars: number;
  provider: 'robokassa' | 'stars';
  reason: string;
  status: 'requested' | 'approved' | 'rejected' | 'completed';
  resolutionComment: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReceiptRecord {
  id: number;
  orderId: number;
  amountRub: number;
  itemName: string;
  status: 'pending' | 'issued' | 'error' | 'cancelled';
  receiptNumber: string | null;
  provider: 'robochecks_smz' | 'moy_nalog';
  errorText: string | null;
  createdAt: string;
}

export interface ServiceTask {
  id: number;
  orderId: number;
  serviceId: number;
  serviceTitle: string;
  buyerName: string;
  buyerTelegramId: string | null;
  status: ServiceTaskStatus;
  brief: string;
  comments: Array<{
    author: 'buyer' | 'admin';
    text: string;
    createdAt: string;
  }>;
  resultFileId: string | null;
  resultFileName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Promocode {
  id: number;
  code: string;
  discountType: 'percent' | 'fixed';
  value: number;
  maxUses: number | null;
  usedCount: number;
  expiresAt: string | null;
  productIds: number[];
  isActive: boolean;
  createdAt: string;
}

export interface Review {
  id: number;
  orderId: number;
  productId: number;
  buyerName: string;
  rating: number;
  text: string;
  adminReply: string | null;
  isHidden: boolean;
  createdAt: string;
}

export interface SupportTicket {
  id: number;
  buyerUserId: number | null;
  buyerName: string;
  buyerContact: string;
  orderId: number | null;
  subject: string;
  status: TicketStatus;
  messages: Array<{
    sender: 'buyer' | 'admin';
    text: string;
    attachmentName: string | null;
    createdAt: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface AppUser {
  id: number;
  name: string;
  email: string;
  telegramId: string | null;
  telegramUsername: string | null;
  acceptedTermsAt: string | null;
  isBanned: boolean;
  banReason: string | null;
  createdAt: string;
}

export interface StoredFile {
  id: string;
  originalName: string;
  storedName: string;
  mimeType: string;
  sizeBytes: number;
  visibility: 'public_image' | 'private_digital' | 'support_attachment' | 'service_result';
  linkedProductId: number | null;
  createdAt: string;
}

export interface StaffMember {
  id: number;
  name: string;
  login: string;
  telegramId: string;
  role: StaffRoleCode;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AuditLogEntry {
  id: number;
  actor: string;
  role: string;
  action: string;
  entity: string;
  description: string;
  ip: string;
  createdAt: string;
}

export interface NotificationItem {
  id: number;
  audience: 'admin' | 'buyer';
  buyerUserId?: number | null;
  eventType: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export interface BroadcastRecord {
  id: number;
  title: string;
  audience: 'all' | 'active' | 'buyers';
  messageText: string;
  buttonText: string;
  buttonUrl: string;
  totalTargets: number;
  deliveredCount: number;
  failedCount: number;
  blockedCount: number;
  status: 'draft' | 'completed';
  createdAt: string;
}

export interface DesignSettings {
  brandName: string;
  slogan: string;
  heroTitle: string;
  heroDescription: string;
  primaryCtaLabel: string;
  secondaryCtaLabel: string;
  crownGlowEnabled: boolean;
  showShimmer: boolean;
}

export interface StoreSettings {
  siteUrl: string;
  supportContact: string;
  telegramChannelUrl: string;
  requireChannelSub: boolean;
  sellerFullName: string;
  sellerInn: string;
  sellerEmail: string;
  sellerTelegram: string;
  npdAnnualLimitRub: number;
  autoConfirmDays: number;
  notifySound: boolean;
  notifyTelegram: boolean;
  robokassaTestMode: boolean;
  robokassaConfigured: boolean;
  botConfigured: boolean;
  ownerTelegramId: string;
  starsRateRub: number;
}

export interface LegalPage {
  slug: string;
  title: string;
  updatedAt: string;
  sections: Array<{
    heading: string;
    paragraphs: string[];
  }>;
}

export interface CartItem {
  type: 'product' | 'service';
  refId: number;
  quantity: number;
}

export interface AdminDashboardMetrics {
  totalRevenueRub: number;
  todayRevenueRub: number;
  monthRevenueRub: number;
  totalOrders: number;
  pendingOrders: number;
  paidOrders: number;
  processingOrders: number;
  totalBuyers: number;
  activeProducts: number;
  openServiceTasks: number;
  npdUsedYearRub: number;
  npdAnnualLimitRub: number;
  totalRefundsRub: number;
  averageOrderRub: number;
  revenueSeries: Array<{ date: string; revenue: number; orders: number }>;
}

export interface VpsBlueprintFile {
  path: string;
  language: string;
  category: string;
  description: string;
  content: string;
}
