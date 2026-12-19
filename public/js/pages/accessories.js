import { $, esc } from "../core/dom.js";
import { t, onLangChange } from "../core/i18n.js";
import { getShop, productUrl, visual, pname, pdesc, priceHtml, refreshProductNames } from "../core/shop.js";
import { observe } from "../core/chrome.js";

async function render() {
  const { products } = await getShop();
  const acc = products.filter((p) => p.category !== "matcha");
  $("acc-list").innerHTML = acc
    .map((p, i) => `
      <article class="split acc-item ${i % 2 ? "reverse" : ""}" id="${esc(p.id)}">
        <a class="frame ratio-45 acc-frame reveal" href="${productUrl(p)}">${visual(p.image, pname(p))}</a>
        <div>
          <span class="eyebrow reveal">0${i + 1}</span>
          <h2 class="reveal"><a class="acc-title-link" href="${productUrl(p)}" data-pname="${esc(p.id)}">${esc(pname(p))}</a></h2>
          <p class="muted acc-desc reveal" data-pdesc="${esc(p.id)}">${esc(pdesc(p))}</p>
          <div class="hero-cta reveal"><a class="btn" href="${productUrl(p)}">${t("btn.view")}</a>${
            p.inStock ? `<button class="btn ghost" data-add="${esc(p.id)}">${t("btn.add")}</button>` : `<button class="btn ghost" disabled>${t("btn.outOfStock")}</button>`
          }<span class="price">${priceHtml(p)}</span></div>
        </div>
      </article>`)
    .join("");
  refreshProductNames();
  observe();
  if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
}

render();
onLangChange(render);
