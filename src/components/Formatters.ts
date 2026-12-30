import type { OrderStatus, PaymentStatus, ServiceTaskStatus, StaffRoleCode, TicketStatus } from '../types';

export function formatRub(amount: number): string {
  return `${Math.round(amount).toLocaleString('ru-RU')} ₽`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} МБ`;
}

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending: 'Ожидает оплаты',
  paid: 'Оплачен',
  processing: 'В обработке',
  waiting: 'Ожидает начала',
  in_progress: 'В работе',
  ready: 'Готов',
  delivered: 'Выдан',
  confirmed: 'Подтверждён',
  cancelled: 'Отменён',
  refunded: 'Возвращён',
  dispute: 'Спор',
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  pending: 'Ожидает',
  success: 'Успешно',
  failed: 'Ошибка',
  cancelled: 'Отменён',
  refunded: 'Возвращён',
  checking: 'Проверяется',
};

export const SERVICE_TASK_STATUS_LABEL: Record<ServiceTaskStatus, string> = {
  new: 'Новый',
  waiting: 'Ожидает начала',
  in_progress: 'В работе',
  needs_info: 'Нужна информация',
  review: 'На проверке',
  done: 'Выполнен',
  cancelled: 'Отменён',
  refunded: 'Возвращён',
};

export const TICKET_STATUS_LABEL: Record<TicketStatus, string> = {
  new: 'Новое',
  open: 'Открыто',
  waiting_buyer: 'Ждёт покупателя',
  waiting_admin: 'Ждёт ответа',
  resolved: 'Решено',
  closed: 'Закрыто',
};

export const ROLE_LABEL: Record<StaffRoleCode, string> = {
  owner: 'Владелец',
  admin: 'Администратор',
  order_manager: 'Менеджер заказов',
  service_specialist: 'Специалист услуг',
  support_specialist: 'Специалист поддержки',
};

export const HERO_IMAGE = '/src/assets/images/hero_chrome_crown_1798645100264.jpg';
export const EDITORIAL_IMAGE = '/src/assets/images/editorial_chrome_monolith_1798645100142.jpg';
export const SERVICES_IMAGE = '/src/assets/images/services_obsidian_studio_1798645100749.jpg';
