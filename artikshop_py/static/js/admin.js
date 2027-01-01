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
      ['Активных объявлений', m.active_ads],
      ['На модерации', m.moderation_queue],
      ['Отклонённых', m.rejected_ads],
      ['Открытых жалоб', m.open_reports],
      ['Доход от услуг', `${Math.round(m.service_revenue_rub)} ₽`],
      ['Заказов', m.total_orders],
      ['Ожидают оплаты', m.pending_orders],
      ['Пользователей', m.total_buyers],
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

  if (tab === 'moderation') {
    const queue = adminData.ads.filter((a) => a.status === 'moderation');
    if (queue.length === 0) {
      root.appendChild(el('p', { class: 'muted' }, 'Очередь модерации пуста.'));
    }
    queue.forEach((a) => {
      const card = el('div', { class: 'panel pad' });
      card.appendChild(el('h3', {}, `#${a.id} ${a.title} — ${a.price_rub} ₽`));
      card.appendChild(el('div', { class: 'meta' }, `Продавец: ${a.seller_name || '—'} · ${a.game_name || '—'} · ${a.category_name || '—'}`));
      card.appendChild(el('p', { class: 'muted' }, a.description || 'Без описания'));
      const reason = el('input', { placeholder: 'Причина отклонения (если нужно)' });
      const approve = el('button', { class: 'btn-chrome btn-sm' }, 'Одобрить');
      approve.onclick = async () => {
        await fetch(`/admin/api/ads/${a.id}/moderate`, {
          method: 'POST', credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'approve', reason: '' }),
        });
        await loadAdminOverview();
      };
      const reject = el('button', { class: 'btn-ghost btn-sm' }, 'Отклонить');
      reject.onclick = async () => {
        await fetch(`/admin/api/ads/${a.id}/moderate`, {
          method: 'POST', credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'reject', reason: reason.value || 'Нарушение правил платформы.' }),
        });
        await loadAdminOverview();
      };
      const row = el('div', { class: 'row', style: 'margin-top:10px;gap:8px' });
      row.append(reason, approve, reject);
      card.appendChild(row);
      root.appendChild(card);
    });
    return;
  }

  if (tab === 'ads') {
    const promoteBtn = (a) => {
      const b = el('button', { class: 'btn-ghost btn-sm' }, 'Продвинуть');
      b.onclick = async () => {
        const fd = new FormData();
        fd.append('days', '30');
        await fetch(`/admin/api/ads/${a.id}/promote`, { method: 'POST', credentials: 'same-origin', body: fd });
        await loadAdminOverview();
      };
      return b;
    };
    const delBtn = (a) => {
      const b = el('button', { class: 'btn-ghost btn-sm' }, 'Удалить');
      b.onclick = async () => {
        if (!confirm(`Удалить объявление #${a.id}?`)) return;
        await fetch(`/admin/api/ads/${a.id}`, { method: 'DELETE', credentials: 'same-origin' });
        await loadAdminOverview();
      };
      return b;
    };
    root.appendChild(renderTable(
      ['ID', 'Название', 'Цена', 'Продавец', 'Игра', 'Статус', 'VIP', 'Действия'],
      adminData.ads.map((a) => [`#${a.id}`, a.title, `${a.price_rub} ₽`, a.seller_name || '—', a.game_name || '—', a.status, a.promoted_until ? 'Да' : 'Нет', (() => { const c = el('span'); c.append(promoteBtn(a), document.createTextNode(' '), delBtn(a)); return c; })()])
    ));
    return;
  }

  if (tab === 'store') {
    const form = el('form', { class: 'panel pad form-stack' });
    form.appendChild(el('h3', {}, 'Добавить свой товар («От магазина»)'));
    const inpTitle = el('input', { placeholder: 'Название', required: '1' });
    const selCat = el('select');
    selCat.appendChild(el('option', { value: '' }, 'Без категории'));
    adminData.categories.forEach((c) => selCat.appendChild(el('option', { value: String(c.id) }, c.name)));
    const selGame = el('select');
    selGame.appendChild(el('option', { value: '' }, 'Без игры'));
    adminData.games.forEach((g) => selGame.appendChild(el('option', { value: String(g.id) }, g.name)));
    const inpPrice = el('input', { type: 'number', min: '0', placeholder: 'Цена ₽', required: '1' });
    const inpOld = el('input', { type: 'number', min: '0', placeholder: 'Старая цена ₽' });
    const inpDesc = el('textarea', { rows: '3', placeholder: 'Описание' });
    const inpDelivery = el('input', { placeholder: 'Способ получения' });
    const inpImages = el('input', { type: 'text', placeholder: 'ID файлов изображений через запятую (загрузите во вкладке «Файлы»)' });
    const submit = el('button', { type: 'submit', class: 'btn-chrome btn-sm' }, 'Опубликовать');
    form.append(inpTitle, selCat, selGame, inpPrice, inpOld, inpDesc, inpDelivery, inpImages, submit);
    form.onsubmit = async (e) => {
      e.preventDefault();
      const res = await fetch('/admin/api/ads', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: inpTitle.value,
          category_id: selCat.value ? Number(selCat.value) : null,
          game_id: selGame.value ? Number(selGame.value) : null,
          price_rub: Number(inpPrice.value),
          old_price_rub: inpOld.value ? Number(inpOld.value) : null,
          description: inpDesc.value,
          delivery_method: inpDelivery.value,
          images: inpImages.value.split(',').map((s) => s.trim()).filter(Boolean),
        }),
      });
      if (res.ok) await loadAdminOverview();
      else alert('Не удалось создать товар.');
    };
    root.appendChild(form);
    root.appendChild(renderTable(
      ['ID', 'Название', 'Цена', 'Статус'],
      adminData.ads.filter((a) => a.is_from_store).map((a) => [`#${a.id}`, a.title, `${a.price_rub} ₽`, a.status])
    ));
    return;
  }

  if (tab === 'games') {
    const form = el('form', { class: 'panel pad form-stack' });
    form.appendChild(el('h3', {}, 'Добавить игру'));
    const inpName = el('input', { placeholder: 'Название игры', required: '1' });
    const inpImage = el('input', { placeholder: 'ID файла картинки (загрузите во вкладке «Файлы»)' });
    const inpSort = el('input', { type: 'number', placeholder: 'Порядок', value: '0' });
    const submit = el('button', { type: 'submit', class: 'btn-chrome btn-sm' }, 'Добавить игру');
    form.append(inpName, inpImage, inpSort, submit);
    form.onsubmit = async (e) => {
      e.preventDefault();
      const res = await fetch('/admin/api/games', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: inpName.value, image_file_id: inpImage.value || null, sort_order: Number(inpSort.value || 0), is_active: true }),
      });
      if (res.ok) await loadAdminOverview();
      else alert('Не удалось добавить игру.');
    };
    root.appendChild(form);
    root.appendChild(renderTable(
      ['ID', 'Игра', 'Slug', 'Порядок', 'Активна', 'Картинка', 'Действие'],
      adminData.games.map((g) => {
        const del = el('button', { class: 'btn-ghost btn-sm' }, 'Удалить');
        del.onclick = async () => {
          if (!confirm(`Удалить игру «${g.name}»?`)) return;
          await fetch(`/admin/api/games/${g.id}`, { method: 'DELETE', credentials: 'same-origin' });
          await loadAdminOverview();
        };
        return [`#${g.id}`, g.name, g.slug, g.sort_order, g.is_active ? 'Да' : 'Нет', g.image_file_id ? 'Есть' : 'Нет', del];
      })
    ));
    return;
  }

  if (tab === 'reports') {
    root.appendChild(renderTable(
      ['ID', 'Жалоба на', 'Причина', 'Автор', 'Статус', 'Действие'],
      adminData.reports.map((r) => {
        const resolve = el('button', { class: 'btn-ghost btn-sm' }, 'Решено');
        resolve.onclick = async () => {
          const fd = new FormData();
          fd.append('status', 'resolved');
          fd.append('resolution', 'Проверено модератором.');
          await fetch(`/admin/api/reports/${r.id}`, { method: 'POST', credentials: 'same-origin', body: fd });
          await loadAdminOverview();
        };
        return [`#${r.id}`, r.ad_title || `#${r.ad_id}`, r.reason, r.reporter_name || '—', r.status, resolve];
      })
    ));
    return;
  }

  if (tab === 'tariffs') {
    root.appendChild(renderTable(
      ['Тип', 'Название', 'Цена ₽', 'Stars', 'Дней', 'Активен', 'Действие'],
      adminData.tariffs.map((t) => {
        const priceInput = el('input', { type: 'number', value: String(t.price_rub), style: 'width:90px' });
        const starsInput = el('input', { type: 'number', value: String(t.price_stars), style: 'width:80px' });
        const daysInput = el('input', { type: 'number', value: String(t.duration_days), style: 'width:70px' });
        const save = el('button', { class: 'btn-ghost btn-sm' }, 'Сохранить');
        save.onclick = async () => {
          const res = await fetch('/admin/api/tariffs', {
            method: 'POST', credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              type: t.type, title: t.title,
              price_rub: Number(priceInput.value), price_stars: Number(starsInput.value),
              duration_days: Number(daysInput.value), is_active: t.is_active,
            }),
          });
          if (res.ok) await loadAdminOverview();
          else alert('Не удалось сохранить тариф.');
        };
        return [t.type, t.title, priceInput, starsInput, daysInput, t.is_active ? 'Да' : 'Нет', save];
      })
    ));
    return;
  }

  if (tab === 'service_orders') {
    root.appendChild(renderTable(
      ['ID', 'Пользователь', 'Объявление', 'Услуга', 'Сумма', 'Провайдер', 'Статус', 'Действие'],
      adminData.service_orders.map((s) => {
        const markDone = el('button', { class: 'btn-ghost btn-sm' }, 'Отметить done');
        markDone.onclick = async () => {
          const fd = new FormData();
          fd.append('status', 'done');
          await fetch(`/admin/api/service-orders/${s.id}/status`, { method: 'POST', credentials: 'same-origin', body: fd });
          await loadAdminOverview();
        };
        return [`#${s.id}`, s.user_id || '—', s.ad_id ? `#${s.ad_id}` : '—', s.service_type, `${s.amount_rub} ₽`, s.provider, s.status, markDone];
      })
    ));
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
