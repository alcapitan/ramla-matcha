import { $, esc } from "../core/dom.js";
import { t, money, onLangChange } from "../core/i18n.js";
import { getShop, productUrl, visual, pname, maxQty } from "../core/shop.js";
import { cart, onCartChange } from "../core/cart.js";

const root = $("cart-root");

async function render() {
  const { products } = await getShop();
  const items = cart.items().map((i) => ({ ...i, p: products.find((p) => p.id === i.id) })).filter((i) => i.p);
  if (!items.length) {
    root.innerHTML = `<div class="empty"><div class="icon">🍵</div><p class="muted">${t("cart.empty")}</p><a class="btn" href="/shop">${t("cart.emptyCta")}</a></div>`;
    return;
  }
  const subtotal = items.reduce((s, i) => s + i.p.price * i.qty, 0);
  const overbooked = items.some((i) => i.qty > maxQty(i.p));
  root.innerHTML = `<div class="cart-layout">
    <div>${items.map((i) => {
      const max = maxQty(i.p);
      const warn = i.qty > max ? `<p class="cart-stock-warn">${max <= 0 ? t("btn.outOfStock") : t("stock.limit").replace("{{n}}", String(max))}</p>` : "";
      return `<div class="cart-line">
        <a class="thumb" href="${productUrl(i.p)}">${visual(i.p.image, pname(i.p))}</a>
        <div>
          <h3>${esc(pname(i.p))}</h3>
          <div class="cart-line-controls">
            <div class="qty"><button data-set="${esc(i.id)}" data-q="${i.qty - 1}" data-max="${max}" aria-label="−">−</button><input value="${i.qty}" readonly aria-label="Quantity"><button data-set="${esc(i.id)}" data-q="${i.qty + 1}" data-max="${max}" ${i.qty >= max ? "disabled" : ""} aria-label="+">+</button></div>
            <button class="remove" data-set="${esc(i.id)}" data-q="0" data-max="${max}">${t("cart.remove")}</button>
          </div>
          ${warn}
        </div>
        <div class="line-total">${money(i.p.price * i.qty)}</div>
      </div>`;
    }).join("")}<p class="cart-continue"><a class="link-arrow" href="/shop">${t("cart.continue")}</a></p></div>
    <div class="cart-summary-col">
      <div class="cod-note"><span>💵</span><span>${t("shop.cod")}</span></div>
      <aside class="summary">
        <h2>${t("cart.summary")}</h2>
        <div class="line"><span>${t("cart.subtotal")}</span><span>${money(subtotal)}</span></div>
        <div class="line"><span>${t("cart.shipping")}</span><span class="muted cart-ship-note">${t("cart.shippingNext")}</span></div>
        <div class="line total"><span>${t("cart.total")}</span><span>${money(subtotal)}</span></div>
        ${overbooked ? `<p class="cart-overbooked">${t("stock.overbooked")}</p><button class="btn block cart-cta--warn" disabled>${t("cart.checkout")}</button>` : `<a class="btn block cart-cta" href="/checkout">${t("cart.checkout")}</a>`}
      </aside>
    </div>
  </div>`;
}

root.addEventListener("click", (e) => {
  const b = e.target.closest("[data-set]");
  if (b && !b.disabled) cart.set(b.dataset.set, Number(b.dataset.q), Number(b.dataset.max || 50));
});

render();
onCartChange(render);
onLangChange(render);
