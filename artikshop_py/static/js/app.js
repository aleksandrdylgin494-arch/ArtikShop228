// ARTIKSHOP Storefront Vanilla JS (Cart & UX)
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
