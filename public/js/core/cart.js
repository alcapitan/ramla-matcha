import { ls } from "./dom.js";
import { t } from "./i18n.js";
import { getProduct, maxQty } from "./shop.js";

const KEY = "ramla_cart";
let toastTimer;

export function showCartToast() {
  let el = document.querySelector(".toast");
  if (!el) {
    el = document.createElement("div");
    el.className = "toast";
    el.setAttribute("role", "status");
    document.body.appendChild(el);
  }
  el.innerHTML = `<span>🍵 ${t("toast.added")}</span><a href="/cart">${t("toast.view")}</a>`;
  requestAnimationFrame(() => el.classList.add("show"));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 3200);
}

const clampCap = (max) => Math.min(50, Math.max(0, Number(max)));

export const cart = {
  items: () => ls.get(KEY, []).filter((i) => i?.id && i.qty > 0),
  qtyOf: (id) => cart.items().find((i) => i.id === id)?.qty || 0,
  count: () => cart.items().reduce((s, i) => s + i.qty, 0),
  save(items) {
    ls.set(KEY, items);
    cart.renderCount(true);
    document.dispatchEvent(new CustomEvent("cartchange"));
  },
  add(id, qty = 1, max = 50) {
    const cap = clampCap(max);
    if (cap <= 0) return false;
    const items = cart.items();
    const found = items.find((i) => i.id === id);
    if (found) {
      if (found.qty >= cap) return false;
      found.qty = Math.min(cap, found.qty + qty);
    } else {
      items.push({ id, qty: Math.min(cap, qty) });
    }
    cart.save(items);
    showCartToast();
    return true;
  },
  set(id, qty, max = 50) {
    const cap = clampCap(max);
    let items = cart.items();
    if (qty <= 0 || cap <= 0) items = items.filter((i) => i.id !== id);
    else {
      const next = Math.min(cap, Math.floor(qty));
      const found = items.find((i) => i.id === id);
      found ? (found.qty = next) : items.push({ id, qty: next });
    }
    cart.save(items);
  },
  clear() {
    ls.set(KEY, []);
    cart.renderCount();
  },
  renderCount(bump = false) {
    const el = document.querySelector(".cart-count");
    if (!el) return;
    const n = cart.count();
    el.textContent = n;
    el.classList.toggle("show", n > 0);
    if (bump) { el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); }
  },
};

export const onCartChange = (fn) => document.addEventListener("cartchange", fn);

export function initCart() {
  cart.renderCount();
  window.addEventListener("storage", (e) => { if (e.key === KEY) cart.renderCount(); });
  document.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-add]");
    if (!btn || btn.disabled) return;
    const id = btn.dataset.add;
    let max = 50;
    try { const p = await getProduct(id); if (p) max = maxQty(p); } catch {}
    const ok = cart.add(id, 1, max);
    if (ok) btn.classList.add("done");
    btn.textContent = t(ok ? "btn.added" : "btn.maxReached");
    setTimeout(() => { btn.classList.remove("done"); btn.textContent = t("btn.add"); }, 1600);
  });
}
