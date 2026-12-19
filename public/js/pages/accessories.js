(async function () {
  const R = window.Ramla;

  async function render() {
    const shop = await R.shop();
    const acc = shop.products.filter((p) => p.category !== "matcha");
    document.getElementById("acc-list").innerHTML = acc
      .map(
        (p, i) => `
      <article class="split acc-item ${i % 2 ? "reverse" : ""}" id="${R.esc(p.id)}">
        <a class="frame ratio-45 acc-frame reveal" href="${R.productUrl(p)}">${R.visual(p.image, R.pname(p))}</a>
        <div>
          <span class="eyebrow reveal">0${i + 1}</span>
          <h2 class="reveal"><a class="acc-title-link" href="${R.productUrl(p)}" data-pname="${R.esc(p.id)}">${R.esc(R.pname(p))}</a></h2>
          <p class="muted acc-desc reveal" data-pdesc="${R.esc(p.id)}">${R.esc(R.pdesc(p))}</p>
          <div class="hero-cta reveal"><a class="btn" href="${R.productUrl(p)}">${R.t("btn.view")}</a>${p.inStock ? `<button class="btn ghost" data-add="${R.esc(p.id)}">${R.t("btn.add")}</button>` : `<button class="btn ghost" disabled>${R.t("btn.outOfStock")}</button>`}<span class="price">${R.priceHtml(p)}</span></div>
        </div>
      </article>`,
      )
      .join("");
    R.refreshProductNames();
    R.observe();
    if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
  }

  render();
  document.addEventListener("langchange", render);
})();
