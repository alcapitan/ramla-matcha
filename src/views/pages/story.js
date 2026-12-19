import { publicPage, buildAlternates } from "../layout.js";
import { ritualList } from "../components.js";

const PROMISES = [1, 2, 3].map((i) => ({
  titleKey: `story.promise.${i}.t`, bodyKey: `story.promise.${i}`,
  titleTag: "p", titleCls: "promise-heading", bodyCls: "promise-body",
}));

const META = {
  en: {
    title: "Our Story — Ramla رملة Matcha",
    description: "Ramla means sand in Arabic. The story of an Algerian matcha brand built on the desert and on our culture.",
  },
  ar: {
    title: "قصّتنا — رملة Ramla Matcha",
    description: "رملة تعني الرمل بالعربية. قصّة علامة ماتشا جزائرية مستوحاة من الصحراء وثقافتنا.",
  },
};

export function renderStory({ baseUrl, lang = "en" }) {
  const m = META[lang] || META.en;
  const alternates = buildAlternates(baseUrl, "/story");
  const canonical = alternates[lang] || alternates.en;
  const p = lang === "ar" ? "/ar" : "";

  return publicPage({
    page: "story",
    lang,
    title: m.title,
    description: m.description,
    canonical,
    alternates,
    og: { type: "website", url: canonical, title: m.title, description: m.description, image: `${baseUrl}/img/street.webp` },
    body: `<main>
    <section class="story-hero">
      <img src="/img/stairs-wide.webp" alt="Stone stairs and Ramla Matcha tins" fetchpriority="high" />
      <div class="caption">
        <span class="eyebrow" data-i18n="story.eyebrow"></span>
        <h1 data-i18n="story.title"></h1>
      </div>
    </section>

    <section class="section">
      <div class="wrap"><div class="prose">
        <p class="dropcap reveal" data-i18n="story.p1"></p>
        <p class="reveal" data-i18n="story.p2"></p>
      </div></div>
    </section>

    <section class="section section--flush-top">
      <div class="wrap split">
        <div class="frame ratio-45 reveal"><img src="/img/wall.webp" alt="" loading="lazy" /></div>
        <div class="frame ratio-45 reveal"><img src="/img/model-walk.webp" alt="" loading="lazy" /></div>
      </div>
    </section>

    <section class="section section--ivory">
      <div class="wrap split">
        <div class="frame ratio-45 reveal"><img src="/img/photo.webp" alt="" loading="lazy" /></div>
        <div>
          <span class="eyebrow reveal">01</span>
          <h2 class="reveal" data-i18n="story.tin.t"></h2>
          <p class="muted story-lead reveal" data-i18n="story.tin.p"></p>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="wrap split reverse">
        <div class="frame ratio-45 reveal"><img src="/img/bench.webp" alt="" loading="lazy" /></div>
        <div>
          <span class="eyebrow reveal">02</span>
          <h2 class="reveal" data-i18n="story.name.t"></h2>
          <p class="muted story-lead reveal" data-i18n="story.name.p"></p>
        </div>
      </div>
    </section>

    <section class="section section--flush-top">
      <div class="wrap">
        <h2 class="story-promise-title reveal center" data-i18n="story.promise.t"></h2>
        ${ritualList(PROMISES, "ritual-steps story-promises")}
      </div>
    </section>

    <section class="section section--deep">
      <div class="wrap center">
        <p class="pullquote reveal" data-i18n="story.quote"></p>
        <p class="pullquote-mark reveal">رملة</p>
      </div>
    </section>

    <section class="section">
      <div class="wrap split">
        <div class="frame ratio-45 reveal">
          <img src="/img/street.webp" alt="Thank you for being part of our matcha community" loading="lazy" class="story-community-img" />
        </div>
        <div class="center">
          <img class="logo-img logo-light story-logo-mark" src="/img/logo.png" alt="Ramla رملة Matcha" />
          <img class="logo-img logo-dark story-logo-mark" src="/img/logo-darkmode.png" alt="Ramla رملة Matcha" />
          <div class="reveal"><a class="btn" href="${p}/shop" data-i18n="story.cta"></a></div>
        </div>
      </div>
    </section>
  </main>`,
  });
}
