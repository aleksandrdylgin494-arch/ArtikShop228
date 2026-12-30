// ARTIKSHOP Admin Panel Vanilla JS (all 20 sections connected to FastAPI / PostgreSQL)
let adminData = null;
let currentTab = 'dashboard';

async function loadAdminOverview() {
  const res = await fetch('/admin/api/overview', { credentials: 'same-origin' });
  if (res.status === 403 || res.status === 401) {
    window.location.href = '/admin/login';
    return;
  }
  adminData = await res.json();
  renderTab(currentTab);
}

function el(tag, attrs = {}, text = '') {
  const node = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
  if (text) node.textContent = text;
  return node;
}

function renderTable(headers, rows) {
  const wrap = el('div', { class: 'table-wrap' });
  const table = el('table');
  const thead = el('thead');
  const trHead = el('tr');
  headers.forEach((h) => trHead.appendChild(el('th', {}, h)));
  thead.appendChild(trHead);
  const tbody = el('tbody');
  if (rows.length === 0) {
    const tr = el('tr');
    const td = el('td', { colspan: String(headers.length), class: 'muted' }, 'Записей пока нет.');
    tr.appendChild(td);
    tbody.appendChild(tr);
  } else {
    rows.forEach((cols) => {
      const tr = el('tr');
      cols.forEach((c) => {
        const td = el('td');
        if (c instanceof Node) td.appendChild(c);
        else td.textContent = String(c ?? '—');
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
  }
  table.append(thead, tbody);
  wrap.appendChild(table);
  return wrap;
}

function renderTab(tab) {
  currentTab = tab;
  const root = document.getElementById('admin-content');
  const title = document.getElementById('admin-title');
  if (!root || !adminData) return;
  root.innerHTML = '';

  const btn = document.querySelector(`#admin-nav button[data-tab="${tab}"]`);
  document.querySelectorAll('#admin-nav button').forEach((b) => b.classList.remove('active'));
  if (btn) {
    btn.classList.add('active');
    if (title) title.textContent = btn.textContent;
  }

  if (tab === 'dashboard') {
    const m = adminData.metrics;
    const grid = el('div', { class: 'kpi-grid' });
    [
      ['Выручка', `${Math.round(m.total_revenue_rub)} ₽`],
      ['Заказов', m.total_orders],
      ['Ожидают оплаты', m.pending_orders],
      ['Активных товаров', m.active_products],
      ['Открытых услуг', m.open_service_tasks],
      ['Покупателей', m.total_buyers],
      ['НПД за год', `${Math.round(m.npd_used_year_rub)} ₽`],
      ['Лимит НПД', `${Math.round(m.npd_annual_limit_rub)} ₽`],
    ].forEach(([label, val]) => {
      const card = el('div', { class: 'kpi-card' });
      card.append(el('div', { class: 'meta' }, label), el('div', { class: 'kpi-val' }, String(val)));
      grid.appendChild(card);
    });
    root.appendChild(grid);
    return;
  }

  if (tab === 'products') {
    const form = el('form', { class: 'panel pad form-stack' });
    form.appendChild(el('h3', {}, 'Создать товар (после публикации сразу в каталоге)'));
    const inpTitle = el('input', { placeholder: 'Название', required: '1' });
    const selCat = el('select');
    adminData.categories.forEach((c) => {
      const opt = el('option', { value: String(c.id) }, c.name);
      selCat.appendChild(opt);
    });
    const inpPrice = el('input', { type: 'number', min: '1', placeholder: 'Цена ₽', required: '1' });
    const inpShort = el('input', { placeholder: 'Краткое описание' });
    const inpFull = el('textarea', { rows: '3', placeholder: 'Полное описание', required: '1' });
    const chkVer = el('input', { type: 'checkbox' });
    const lblVer = el('label', { class: 'checkbox-row' });
    lblVer.append(chkVer, document.createTextNode('Галочка «Проверено / Оригинал»'));
    const submit = el('button', { type: 'submit', class: 'btn-chrome btn-sm' }, 'Опубликовать товар');
    form.append(inpTitle, selCat, inpPrice, inpShort, inpFull, lblVer, submit);
    form.onsubmit = async (e) => {
      e.preventDefault();
      const res = await fetch('/admin/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          category_id: Number(selCat.value),
          title: inpTitle.value,
          short_description: inpShort.value,
          full_description: inpFull.value,
          price_rub: Number(inpPrice.value),
          status: 'published',
          is_verified: chkVer.checked,
        }),
      });
      if (res.ok) await loadAdminOverview();
      else alert('Ошибка создания товара (проверьте цену и описание).');
    };
    root.appendChild(form);
    root.appendChild(
      renderTable(
        ['ID', 'Название', 'Цена', 'Статус', 'Действие'],
        adminData.products.map((p) => {
          const del = el('button', { class: 'btn-ghost btn-sm' }, 'Удалить');
          del.onclick = async () => {
            await fetch(`/admin/api/products/${p.id}`, { method: 'DELETE', credentials: 'same-origin' });
            await loadAdminOverview();
          };
          return [`#${p.id}`, p.title, `${p.price_rub} ₽`, p.status, del];
        })
      )
    );
    return;
  }

  if (tab === 'orders') {
    root.appendChild(renderTable(['ID', 'Покупатель', 'Метод', 'Сумма', 'Статус'], adminData.orders.map((o) => [`#${o.id}`, `${o.buyer_name} (${o.buyer_email})`, o.payment_method, `${o.total_rub} ₽`, o.status])));
    return;
  }
  if (tab === 'categories') {
    root.appendChild(renderTable(['ID', 'Slug', 'Название', 'Описание'], adminData.categories.map((c) => [c.id, c.slug, c.name, c.description])));
    return;
  }
  if (tab === 'services') {
    root.appendChild(renderTable(['ID', 'Услуга', 'Цена', 'Срок', 'Статус'], adminData.services.map((s) => [`#${s.id}`, s.title, `${s.price_rub} ₽`, s.delivery_term, s.status])));
    root.appendChild(el('h3', {}, 'Очередь service_tasks'));
    root.appendChild(renderTable(['ID', 'Заказ', 'Статус', 'Бриф'], adminData.service_tasks.map((t) => [`#${t.id}`, `#${t.order_id}`, t.status, t.brief])));
    return;
  }
  if (tab === 'buyers') {
    root.appendChild(renderTable(['ID', 'Имя', 'Email', 'Telegram ID', 'Бан'], adminData.users.map((u) => [`#${u.id}`, u.name, u.email || '—', u.telegram_id || '—', u.is_banned ? `Да (${u.ban_reason || ''})` : 'Нет'])));
    return;
  }
  if (tab === 'payments') {
    root.appendChild(renderTable(['ID', 'Заказ', 'Провайдер', 'Сумма ₽', 'Подпись'], adminData.payments.map((p) => [`#${p.id}`, `#${p.order_id}`, p.provider, `${p.amount_rub} ₽`, p.verified_signature ? 'OK' : 'НЕТ'])));
    root.appendChild(el('h3', {}, 'payment_logs'));
    root.appendChild(renderTable(['ID', 'Провайдер', 'Заказ', 'Подпись', 'Результат'], adminData.payment_logs.map((l) => [`#${l.id}`, l.provider, l.order_id || '—', l.signature_valid ? 'OK' : 'BAD', l.result_text])));
    return;
  }
  if (tab === 'refunds') {
    root.appendChild(renderTable(['ID', 'Заказ', 'Сумма', 'Причина', 'Статус'], adminData.refunds.map((r) => [`#${r.id}`, `#${r.order_id}`, `${r.amount_rub} ₽`, r.reason, r.status])));
    return;
  }
  if (tab === 'receipts') {
    root.appendChild(renderTable(['ID', 'Заказ', 'Сумма', 'Номер', 'Статус'], adminData.receipts.map((r) => [`#${r.id}`, `#${r.order_id}`, `${r.amount_rub} ₽`, r.receipt_number || '—', r.status])));
    return;
  }
  if (tab === 'promocodes') {
    root.appendChild(renderTable(['Код', 'Тип', 'Значение', 'Исп.', 'Активен'], adminData.promocodes.map((p) => [p.code, p.discount_type, p.value, p.used_count, p.is_active ? 'Да' : 'Нет'])));
    return;
  }
  if (tab === 'reviews') {
    root.appendChild(renderTable(['Заказ', 'Покупатель', 'Оценка', 'Текст'], adminData.reviews.map((r) => [`#${r.order_id}`, r.buyer_name, `${r.rating}/5`, r.text])));
    return;
  }
  if (tab === 'support') {
    root.appendChild(renderTable(['ID', 'Контакт', 'Тема', 'Статус'], adminData.tickets.map((t) => [`#${t.id}`, t.buyer_contact, t.subject, t.status])));
    return;
  }
  if (tab === 'notifications') {
    root.appendChild(renderTable(['Дата', 'Событие', 'Заголовок', 'Текст'], adminData.notifications.map((n) => [n.created_at, n.event_type, n.title, n.body])));
    return;
  }
  if (tab === 'stats') {
    const a = el('a', { href: '/admin/api/export/orders.csv', class: 'btn-chrome btn-sm' }, 'Скачать CSV заказов');
    root.appendChild(a);
    return;
  }
  if (tab === 'files') {
    root.appendChild(renderTable(['Имя', 'Тип', 'Размер Б', 'Доступ'], adminData.files.map((f) => [f.original_name, f.mime_type, f.size_bytes, f.visibility])));
    return;
  }
  if (tab === 'staff') {
    root.appendChild(renderTable(['Логин', 'Имя', 'TG ID', 'Роль', 'Активен'], adminData.staff.map((s) => [s.login, s.name, s.telegram_id, s.role_code, s.is_active ? 'Да' : 'Нет'])));
    return;
  }
  if (tab === 'design') {
    root.appendChild(renderTable(['Ключ', 'Значение'], Object.entries(adminData.design)));
    return;
  }
  if (tab === 'settings') {
    root.appendChild(renderTable(['Ключ', 'Значение'], Object.entries(adminData.settings)));
    return;
  }
  if (tab === 'audit') {
    root.appendChild(renderTable(['Дата', 'Актор', 'Роль', 'Действие', 'Описание'], adminData.audit_logs.map((l) => [l.created_at, l.actor, l.role, l.action, l.description])));
    return;
  }
  if (tab === 'broadcasts') {
    root.appendChild(renderTable(['ID', 'Заголовок', 'Аудитория', 'Доставлено', 'Статус'], adminData.broadcasts.map((b) => [`#${b.id}`, b.title, b.audience, b.delivered_count, b.status])));
  }
}

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('#admin-nav button').forEach((btn) => {
    btn.addEventListener('click', () => {
      renderTab(btn.dataset.tab);
      document.getElementById('admin-sidebar')?.classList.remove('open');
    });
  });
  loadAdminOverview();
});
