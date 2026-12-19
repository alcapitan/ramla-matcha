(async function () {
  const R = window.Ramla;
  const root = document.getElementById("cart-root");

  async function render() {
    const shop = await R.shop();
    const items = R.cart
      .items()
      .map((i) => ({ ...i, p: shop.products.find((p) => p.id === i.id) }))
      .filter((i) => i.p);
    if (!items.length) {
      root.innerHTML = `<div class="empty"><div class="icon">🍵</div><p class="muted">${R.t("cart.empty")}</p><a class="btn" href="/shop">${R.t("cart.emptyCta")}</a></div>`;
      return;
    }
    const subtotal = items.reduce((s, i) => s + i.p.price * i.qty, 0);
    const overbooked = items.some((i) => i.qty > R.maxQty(i.p));
    root.innerHTML = `<div class="cart-layout">
      <div>${items
        .map((i) => {
          const max = R.maxQty(i.p);
          const warn =
            i.qty > max
              ? `<p class="cart-stock-warn">${max <= 0 ? R.t("btn.outOfStock") : R.t("stock.limit").replace("{{n}}", String(max))}</p>`
              : "";
          return `
        <div class="cart-line">
          <a class="thumb" href="${R.productUrl(i.p)}">${R.visual(i.p.image, R.pname(i.p))}</a>
          <div>
            <h3>${R.esc(R.pname(i.p))}</h3>
            <div class="cart-line-controls">
              <div class="qty"><button data-set="${R.esc(i.id)}" data-q="${i.qty - 1}" data-max="${max}" aria-label="−">−</button><input value="${i.qty}" readonly aria-label="Quantity"><button data-set="${R.esc(i.id)}" data-q="${i.qty + 1}" data-max="${max}" ${i.qty >= max ? "disabled" : ""} aria-label="+">+</button></div>
              <button class="remove" data-set="${R.esc(i.id)}" data-q="0" data-max="${max}">${R.t("cart.remove")}</button>
            </div>
            ${warn}
          </div>
          <div class="line-total">${R.money(i.p.price * i.qty)}</div>
        </div>`;
        })
        .join("")}
        <p class="cart-continue"><a class="link-arrow" href="/shop">${R.t("cart.continue")}</a></p>
      </div>
      <div class="cart-summary-col">
        <div class="cod-note"><span>💵</span><span>${R.t("shop.cod")}</span></div>
        <aside class="summary">
          <h2>${R.t("cart.summary")}</h2>
          <div class="line"><span>${R.t("cart.subtotal")}</span><span>${R.money(subtotal)}</span></div>
          <div class="line"><span>${R.t("cart.shipping")}</span><span class="muted cart-ship-note">${R.t("cart.shippingNext")}</span></div>
          <div class="line total"><span>${R.t("cart.total")}</span><span>${R.money(subtotal)}</span></div>
          ${overbooked ? `<p class="cart-overbooked">${R.t("stock.overbooked")}</p><button class="btn block cart-cta--warn" disabled>${R.t("cart.checkout")}</button>` : `<a class="btn block cart-cta" href="/checkout">${R.t("cart.checkout")}</a>`}
        </aside>
      </div>
    </div>`;
  }

  root.addEventListener("click", (e) => {
    const b = e.target.closest("[data-set]");
    if (!b || b.disabled) return;
    R.cart.set(b.dataset.set, Number(b.dataset.q), Number(b.dataset.max || 50));
  });

  render();
  document.addEventListener("cartchange", render);
  document.addEventListener("langchange", render);
})();
