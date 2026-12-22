import { publicPage, buildAlternates } from "../layout.js";
import { mosaic } from "../components.js";

const META = {
  en: {
    title: "Ramla رملة Matcha — Ceremonial matcha, Algeria",
    description: "Ramla رملة — ceremonial grade matcha in a stainless steel tin, lab-tested in Europe. Delivered in all 58 wilayas, cash on delivery.",
    ogTitle: "Ramla رملة Matcha",
    ogDesc: "Ceremonial matcha with the soul of the desert. Delivered in 58 wilayas.",
  },
  ar: {
    title: "رملة Ramla Matcha — ماتشا سيريمونيال في الجزائر",
    description: "رملة — ماتشا سيريمونيال عالية الجودة في علبة من الفولاذ المقاوم للصدأ، مختبرة في أوروبا. توصيل إلى 58 ولاية والدفع عند الاستلام.",
    ogTitle: "رملة Ramla Matcha",
    ogDesc: "ماتشا سيريمونيال بروح الصحراء. توصيل إلى 58 ولاية في الجزائر.",
  },
};

export function renderHome({ baseUrl, jsonLd, lang = "en", products = [] }) {
  const m = META[lang] || META.en;
  const alternates = buildAlternates(baseUrl, "/");
  const canonical = alternates[lang] || alternates.en;
  const p = lang === "ar" ? "/ar" : "";
  const activeIds = new Set(products.map((x) => x.id));
  const showGlowPromo = activeIds.has("glow-up-box") && activeIds.has("glow-up-planner");

  return publicPage({
    page: "home",
    lang,
    title: m.title,
    description: m.description,
    canonical,
    alternates,
    og: { type: "website", url: canonical, title: m.ogTitle, description: m.ogDesc, image: `${baseUrl}/img/hero.webp` },
    jsonLd,
    scripts: ["/js/pages/home.js"],
    body: `<main>
    <section class="hero">
      <div class="hero-text">
        <span class="eyebrow reveal" data-i18n="hero.eyebrow"></span>
        <h1 class="reveal"><span class="ar-line">رملة</span><span data-i18n="hero.title"></span></h1>
        <p class="lead reveal" data-i18n="hero.lead"></p>
        <div class="hero-cta reveal">
          <a class="btn" href="${p}/product/matcha-30g" data-i18n="hero.cta"></a>
          <a class="link-arrow" href="${p}/story" data-i18n="hero.cta2"></a>
        </div>
      </div>
      <div class="hero-media">
        <img src="/img/hero.webp" alt="Ramla Matcha tins" fetchpriority="high" />
      </div>
    </section>

    <div class="marquee" aria-hidden="true"><div class="marquee-track" id="marquee"></div></div>

${showGlowPromo ? `    <section class="section">
      <div class="wrap split reverse">
        <div class="frame ratio-45 reveal"><img src="/img/glow-up-box.jpg" alt="The Glow Up Box — Matcha and 90-Day Planner" loading="lazy" /></div>
        <div>
          <span class="eyebrow reveal" data-i18n="glow.eyebrow"></span>
          <h2 class="reveal" data-i18n="glow.title"></h2>
          <p class="muted glow-text reveal" data-i18n="glow.text"></p>
          <div class="hero-cta glow-cta reveal">
            <a class="btn" href="${p}/product/glow-up-box" data-i18n="glow.cta"></a>
            <a class="link-arrow" href="${p}/product/glow-up-planner" data-i18n="glow.cta2"></a>
          </div>
        </div>
      </div>
    </section>

` : ""}    <section class="section">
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
            <a class="btn" id="feat-cta" href="${p}/shop" data-i18n="feat.cta"></a>
            <span class="price" id="feat-price"></span>
          </div>
        </div>
      </div>
    </section>

    <section class="section section--flush-top">
      ${mosaic([
        { src: "/img/model-stairs.webp" },
        { src: "/img/matcha-iced.webp" },
        { src: "/img/tins-stone.jpg" },
        { src: "/img/tins-magazines.webp", cls: "frame-photo-mid" },
      ], "wrap")}
    </section>

    <section class="section">
      <div class="wrap split reverse">
        <div class="frame ratio-45 reveal"><img src="/img/street.webp" alt="Ramla Matcha in front of the Grande Poste d'Alger" loading="lazy" /></div>
        <div>
          <span class="eyebrow reveal" data-i18n="storyteaser.eyebrow"></span>
          <h2 class="reveal" data-i18n="storyteaser.title"></h2>
          <p class="muted story-teaser-text reveal" data-i18n="storyteaser.text"></p>
          <a class="btn ghost reveal" href="${p}/story" data-i18n="storyteaser.cta"></a>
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
  </main>`,
  });
}
