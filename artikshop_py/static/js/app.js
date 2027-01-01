// ARTIKSHOP Storefront Vanilla JS (Cart & UX)

// --- Telegram Mini App: разворачиваем на весь экран и красим под тему -----
(function initTelegram() {
  const tg = window.Telegram && window.Telegram.WebApp;
  if (!tg) return;
  try {
    tg.ready();
    tg.expand();
    if (tg.setHeaderColor) tg.setHeaderColor('#040405');
    if (tg.setBackgroundColor) tg.setBackgroundColor('#040405');
    if (tg.disableVerticalSwipes) tg.disableVerticalSwipes();
  } catch (e) { /* вне Telegram — игнорируем */ }
})();

function getCart() {
  try { return JSON.parse(localStorage.getItem('artik_cart') || '[]'); } catch { return []; }
}
function saveCart(items) {
  localStorage.setItem('artik_cart', JSON.stringify(items));
  updateCartBadge();
}
function addToCart(type, refId, title, priceRub) {
  const cart = getCart();
  const idx = cart.findIndex((i) => i.type === type && i.refId === refId);
  if (idx >= 0) cart[idx].qty += 1;
  else cart.push({ type, refId, title, priceRub: Number(priceRub), qty: 1 });
  saveCart(cart);
}
function removeFromCart(type, refId) {
  saveCart(getCart().filter((i) => !(i.type === type && i.refId === refId)));
  renderCartPage();
}
function updateCartBadge() {
  const el = document.getElementById('cart-count');
  if (el) el.textContent = String(getCart().reduce((s, i) => s + i.qty, 0));
}
function renderCartPage() {
  const box = document.getElementById('cart-items');
  const totalEl = document.getElementById('cart-total');
  if (!box || !totalEl) return;
  const cart = getCart();
  if (cart.length === 0) {
    box.innerHTML = '<div class="panel empty"><p class="muted">Корзина пуста.</p></div>';
    totalEl.textContent = '0 ₽';
    return;
  }
  let total = 0;
  box.innerHTML = '';
  for (const item of cart) {
    total += item.priceRub * item.qty;
    const row = document.createElement('div');
    row.className = 'panel pad row';
    const info = document.createElement('span');
    info.textContent = `${item.title} × ${item.qty} — ${Math.round(item.priceRub * item.qty)} ₽`;
    const btn = document.createElement('button');
    btn.className = 'btn-ghost btn-sm';
    btn.textContent = 'Удалить';
    btn.onclick = () => removeFromCart(item.type, item.refId);
    row.append(info, btn);
    box.appendChild(row);
  }
  totalEl.textContent = `${Math.round(total)} ₽`;
}
document.addEventListener('DOMContentLoaded', () => {
  updateCartBadge();
  renderCartPage();
});

// --- Доска объявлений: тосты, избранное, галерея, превью фото -------------
function showToast(message) {
  const box = document.getElementById('toast');
  if (!box) return;
  box.textContent = message;
  box.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => box.classList.remove('show'), 2400);
}

async function toggleFavorite(adId, btn) {
  try {
    const fd = new FormData();
    fd.append('ad_id', adId);
    const res = await fetch('/api/favorites/toggle', { method: 'POST', credentials: 'same-origin', body: fd });
    if (res.status === 401) { window.location.href = '/login'; return; }
    if (!res.ok) { showToast('Не удалось обновить избранное'); return; }
    const data = await res.json();
    if (btn) btn.classList.toggle('active', Boolean(data.active));
    showToast(data.active ? 'Добавлено в избранное' : 'Удалено из избранного');
  } catch {
    showToast('Ошибка сети');
  }
}

function setGallery(src) {
  const el = document.getElementById('gallery-main');
  if (el) el.src = src;
}

function previewImages(input) {
  const box = document.getElementById('img-preview');
  if (!box) return;
  box.innerHTML = '';
  Array.from(input.files || []).slice(0, 5).forEach((file) => {
    const url = URL.createObjectURL(file);
    const img = document.createElement('img');
    img.src = url;
    img.alt = file.name;
    img.onload = () => URL.revokeObjectURL(url);
    box.appendChild(img);
  });
}

