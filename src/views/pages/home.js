"use strict";

const { publicPage } = require("../layout");
const { mosaic } = require("../components");

function renderHome({ baseUrl, jsonLd }) {
  const canonical = `${baseUrl}/`;
  const body = `<main>
    <section class="hero">
      <div class="hero-text">
        <span class="eyebrow reveal" data-i18n="hero.eyebrow">Ceremonial grade · Lab-tested</span>
        <h1 class="reveal"><span class="ar-line">رملة</span><span data-i18n="hero.title">Matcha with the <em class="accent">soul</em> of the desert</span></h1>
        <p class="lead reveal" data-i18n="hero.lead">Ramla means “sand” in Arabic. A vibrant ceremonial matcha in a stainless steel tin, made for your morning ritual, your workouts and your calm.</p>
        <div class="hero-cta reveal">
          <a class="btn" href="/product/matcha-30g" data-i18n="hero.cta">Shop the matcha</a>
          <a class="link-arrow" href="/story" data-i18n="hero.cta2">Our story</a>
        </div>
      </div>
      <div class="hero-media">
        <img src="/img/hero.webp" alt="Ramla Matcha tins" fetchpriority="high" />
      </div>
    </section>

    <div class="marquee" aria-hidden="true"><div class="marquee-track" id="marquee"></div></div>

    <section class="section">
      <div class="wrap split">
        <div class="frame ratio-45 reveal"><img src="/img/tin.jpg" alt="Ramla Matcha 30g tin" loading="lazy" /></div>
        <div>
          <span class="eyebrow reveal" data-i18n="feat.eyebrow"></span>
          <h2 class="reveal" data-i18n="feat.title"></h2>
          <p class="muted feat-text reveal" data-i18n="feat.text"></p>
          <div class="stat-row reveal">
            <div><b>30 g</b><span data-i18n="feat.stat2"></span></div>
            <div><b>~10</b><span data-i18n="feat.stat1"></span></div>
            <div><b>58</b><span data-i18n="feat.stat3"></span></div>
          </div>
          <div class="hero-cta feat-cta reveal">
            <a class="btn" id="feat-cta" href="/shop" data-i18n="feat.cta"></a>
            <span class="price" id="feat-price"></span>
          </div>
        </div>
      </div>
    </section>

    <section class="section section--flush-top">
      ${mosaic(
        [
          { src: "/img/model-stairs.webp" },
          { src: "/img/matcha-iced.webp" },
          { src: "/img/tins-stone.jpg" },
          { src: "/img/tins-magazines.webp", cls: "frame-photo-mid" },
        ],
        "wrap",
      )}
    </section>

    <section class="section">
      <div class="wrap split reverse">
        <div class="frame ratio-45 reveal"><img src="/img/street.webp" alt="Ramla Matcha in front of the Grande Poste d'Alger" loading="lazy" /></div>
        <div>
          <span class="eyebrow reveal" data-i18n="storyteaser.eyebrow"></span>
          <h2 class="reveal" data-i18n="storyteaser.title"></h2>
          <p class="muted story-teaser-text reveal" data-i18n="storyteaser.text"></p>
          <a class="btn ghost reveal" href="/story" data-i18n="storyteaser.cta"></a>
        </div>
      </div>
    </section>

    <section class="section section--flush-top">
      <div class="wrap">
        <div class="section-head">
          <div>
            <span class="eyebrow reveal" data-i18n="acc.eyebrow"></span>
            <h2 class="reveal" data-i18n="acc.title"></h2>
          </div>
        </div>
        <div class="products" id="home-products"></div>
      </div>
    </section>

    <section class="section section--deep center">
      <div class="wrap">
        <h2 class="reveal" data-i18n="insta.title"></h2>
        <p class="insta-text reveal" data-i18n="insta.text"></p>
        <a class="btn light reveal" id="insta-btn" href="https://instagram.com/ramla.matchadz" target="_blank" rel="noopener">@ramla.matchadz</a>
      </div>
    </section>
  </main>`;

  return publicPage({
    page: "home",
    title: "Ramla رملة Matcha — Ceremonial matcha, Algeria",
    description:
      "Ramla رملة — ceremonial grade matcha in a stainless steel tin, lab-tested in Europe. Delivered in all 58 wilayas, cash on delivery.",
    canonical,
    og: {
      type: "website",
      url: canonical,
      title: "Ramla رملة Matcha",
      description: "Ceremonial matcha with the soul of the desert. Delivered in 58 wilayas.",
      image: `${baseUrl}/img/hero.webp`,
    },
    jsonLd,
    scripts: ["/js/pages/home.js"],
    body,
  });
}

module.exports = { renderHome };
