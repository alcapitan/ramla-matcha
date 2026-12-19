"use strict";

const { esc, fmt } = require("../../utils/format");
const { publicPage } = require("../layout");
const { mosaic, ritualList, svgIcon } = require("../components");

const RITUAL_ITEMS = [1, 2, 3].map((i) => ({ titleKey: `ritual.s${i}.t`, bodyKey: `ritual.s${i}.p` }));
const BENEFIT_ITEMS = [1, 2, 3, 4, 5, 6].map((i) => ({
  titleKey: `shop.benefits.s${i}.t`,
  bodyKey: `shop.benefits.s${i}.p`,
}));

function renderProduct({ product = null, meta = {}, jsonLd = null } = {}) {
  const name = meta.name || "";
  const priceText = product ? fmt(product.price) : "";
  const intro = meta.desc || "";

  const body = `<main>
    <section class="wrap pdp">
      <div>
        <div class="gallery-main" id="gallery">
          <button class="gallery-nav prev" aria-label="Previous">${svgIcon("chev-left", 18)}</button>
          <button class="gallery-nav next" aria-label="Next">${svgIcon("chev-right", 18)}</button>
          <div class="gallery-dots"></div>
        </div>
        <div class="thumbs" id="thumbs"></div>
      </div>

      <div class="pdp-info">
        <h1 id="pdp-name">${esc(name)}</h1>
        <span class="price" id="pdp-price">${esc(priceText)}</span>
        <p class="muted" id="pdp-intro">${esc(intro)}</p>
        <div class="badges" id="pdp-badges"></div>
        <div class="qty-add">
          <div class="qty" role="group" data-i18n-aria="shop.qty">
            <button type="button" data-step="-1" aria-label="−">−</button>
            <input id="qty" type="number" inputmode="numeric" min="1" max="50" value="1" aria-label="Quantity" />
            <button type="button" data-step="1" aria-label="+">+</button>
          </div>
          <button class="btn" id="add" data-i18n="btn.add"></button>
        </div>
        <div class="pdp-details">
          <h2 class="pdp-details-title" data-i18n="shop.d1.t"></h2>
          <div class="content" id="pdp-details"></div>
        </div>
      </div>
    </section>

    <section class="section" data-matcha-only>
      <div class="wrap">
        <div class="center pdp-section-head"><h2 class="reveal" data-i18n="ritual.title"></h2></div>
        ${ritualList(RITUAL_ITEMS)}
      </div>
    </section>

    <section class="section" data-matcha-only>
      <div class="wrap">
        <div class="center pdp-section-head"><h2 class="reveal" data-i18n="shop.benefits.title"></h2></div>
        ${ritualList(BENEFIT_ITEMS)}
      </div>
    </section>

    <section class="section" data-matcha-only>
      <div class="wrap">
        <h2 class="pdp-gallery-title reveal center" data-i18n="shop.gallery"></h2>
        ${mosaic([
          { src: "/img/field.jpg" },
          { src: "/img/matcha-hot.webp" },
          { src: "/img/tins-stone.jpg" },
          { src: "/img/machine.jpg", alt: "How to make the perfect matcha" },
        ])}
      </div>
    </section>

    <section class="section section--flush-top">
      <div class="wrap">
        <h2 class="pdp-pair-title reveal" data-i18n="shop.pair"></h2>
        <div class="products" id="pair"></div>
      </div>
    </section>
  </main>`;

  return publicPage({
    page: "shop",
    title: meta.title || "Ceremonial Matcha 30g — Ramla رملة Matcha",
    description:
      meta.desc ||
      "Ceremonial grade matcha in a stainless steel tin. 3 900 DA, cash on delivery in 58 wilayas.",
    canonical: meta.canonical || "",
    og: product
      ? {
          type: "product",
          url: meta.canonical,
          title: meta.title,
          description: meta.desc,
          image: meta.primaryImage,
        }
      : { image: "/img/tin.jpg" },
    jsonLd,
    scripts: ["/js/pages/product.js"],
    body,
  });
}

module.exports = { renderProduct };
