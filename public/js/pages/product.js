import { $, $$, esc } from "../core/dom.js";
import { t, onLangChange } from "../core/i18n.js";
import { getShop, getFlagship, pname, pdesc, plongdesc, priceHtml, maxQty, productCard } from "../core/shop.js";
import { cart, showCartToast, onCartChange } from "../core/cart.js";
import { observe } from "../core/chrome.js";
import { createGallery } from "../components/gallery.js";

const CUSTOM_DETAILS = {
  "matcha-duo": "shop.d1.duo.c",
  "glow-up-planner": "shop.d1.planner.c",
  "glow-up-box": "shop.d1.glowbox.c",
};

const RECOMMENDED = {
  "matcha-30g": ["matcha-duo", "glow-up-box", "whisk"],
  "matcha-duo": ["matcha-30g", "glow-up-box", "whisk"],
  "glow-up-box": ["whisk", "glow-up-planner"],
  "glow-up-planner": ["glow-up-box"],
  whisk: ["matcha-30g", "matcha-duo", "glow-up-box"],
};

const shop = await getShop();
const match = location.pathname.match(/^(?:\/ar)?\/product\/([^/]+)/);
const reqId = match ? decodeURIComponent(match[1]) : new URLSearchParams(location.search).get("id");
const p = reqId ? shop.products.find((x) => x.id === reqId) : await getFlagship();

if (!p) {
  $$("[data-matcha-only]").forEach((el) => (el.hidden = true));
  document.querySelector(".pdp").innerHTML =
    `<div class="empty pdp-empty"><p class="muted">${t("shop.unavailable")}</p><a class="btn" href="/shop">${t("nav.shop")}</a></div>`;
} else {
  const isMatcha = p.category === "matcha";
  $$("[data-matcha-only]").forEach((el) => (el.hidden = !isMatcha));

  const sources = p.gallery?.length ? p.gallery : [p.image].filter(Boolean);
  const gallery = createGallery($("gallery"), $("thumbs"), sources, pname(p));

  const limit = maxQty(p);
  const qty = $("qty"), addBtn = $("add");
  const minusBtn = document.querySelector('[data-step="-1"]');
  const plusBtn = document.querySelector('[data-step="1"]');
  qty.max = String(Math.max(1, limit));

  const syncSteps = () => {
    const v = parseInt(qty.value, 10) || 1;
    if (minusBtn) minusBtn.disabled = !p.inStock || v <= 1;
    if (plusBtn) plusBtn.disabled = !p.inStock || v >= limit;
  };
  const clamp = () => {
    qty.value = String(Math.max(1, Math.min(Math.max(1, limit), parseInt(qty.value, 10) || 1)));
    syncSteps();
  };
  const syncFromCart = () => {
    const inCart = cart.qtyOf(p.id);
    qty.value = inCart > 0 && limit > 0 ? String(Math.min(limit, inCart)) : "1";
    syncSteps();
  };

  $$("[data-step]").forEach((b) =>
    b.addEventListener("click", () => { qty.value = (parseInt(qty.value, 10) || 1) + Number(b.dataset.step); clamp(); }),
  );
  qty.addEventListener("change", clamp);
  qty.addEventListener("input", syncSteps);

  function renderInfo() {
    const name = pname(p);
    document.title = `${name} — Ramla رملة Matcha`;
    gallery.setLabel(name);
    $("pdp-name").textContent = name;
    $("pdp-price").innerHTML = priceHtml(p);
    $("pdp-intro").textContent = plongdesc(p);

    const badgesEl = $("pdp-badges");
    const badge = isMatcha ? t("shop.badge1") : p.badge ? t("tag." + p.badge) : "";
    badgesEl.innerHTML = badge ? `<span>${badge}</span>` : "";
    badgesEl.hidden = !badge;

    const detailsEl = $("pdp-details");
    if (CUSTOM_DETAILS[p.id]) detailsEl.innerHTML = t(CUSTOM_DETAILS[p.id]);
    else if (isMatcha) detailsEl.innerHTML = t("shop.d1.c");
    else detailsEl.innerHTML = `<ul><li>${esc(name)}</li>${p.weightGrams ? `<li>${p.weightGrams} g</li>` : ""}<li>${esc(pdesc(p))}</li></ul>`;

    const unavailable = !p.inStock || limit <= 0;
    addBtn.disabled = unavailable;
    addBtn.style.opacity = unavailable ? ".5" : "";
    addBtn.textContent = unavailable ? t("btn.outOfStock") : cart.qtyOf(p.id) > 0 ? t("btn.updateCart") : t("btn.add");
    syncSteps();
  }

  function renderPair() {
    const pairEl = $("pair");
    const byId = new Map(shop.products.map((item) => [item.id, item]));
    const ids = RECOMMENDED[p.id];
    const list = ids ? ids.map((id) => byId.get(id)).filter(Boolean) : shop.products.filter((item) => item.id !== p.id);
    pairEl.innerHTML = list.map(productCard).join("");
    const section = pairEl.closest("section");
    if (section) section.hidden = !list.length;
    observe();
  }

  addBtn.addEventListener("click", () => {
    if (!p.inStock || limit <= 0) return;
    clamp();
    cart.set(p.id, Number(qty.value), limit);
    showCartToast();
    addBtn.textContent = t("btn.added");
    setTimeout(renderInfo, 1600);
  });

  syncFromCart();
  renderInfo();
  renderPair();
  onCartChange(() => { syncFromCart(); renderInfo(); });
  onLangChange(() => { renderInfo(); renderPair(); });
}
