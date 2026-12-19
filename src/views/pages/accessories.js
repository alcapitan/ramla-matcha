import { publicPage, buildAlternates } from "../layout.js";

const META = {
  en: {
    title: "Accessories — Ramla رملة Matcha",
    description: "Bamboo whisk, tote bag and cap — the Ramla رملة Matcha essentials.",
  },
  ar: {
    title: "الإكسسوارات — رملة Ramla Matcha",
    description: "مخفقة الخيزران (تشاسن)، مخطط 90 يوم ومستلزمات رملة لتحضير الماتشا.",
  },
};

export function renderAccessories({ baseUrl, jsonLd, lang = "en" }) {
  const m = META[lang] || META.en;
  const alternates = buildAlternates(baseUrl, "/accessories");
  const canonical = alternates[lang] || alternates.en;

  return publicPage({
    page: "accessories",
    lang,
    title: m.title,
    description: m.description,
    canonical,
    alternates,
    og: { type: "website", url: canonical, title: m.title, description: m.description, image: `${baseUrl}/img/whisk.jpg` },
    jsonLd,
    scripts: ["/js/pages/accessories.js"],
    body: `<main>
      <section class="wrap page-title center">
        <span class="eyebrow" data-i18n="accp.eyebrow"></span>
        <h1 data-i18n="accp.title"></h1>
        <p class="muted acc-lead" data-i18n="accp.lead"></p>
      </section>
      <section class="wrap acc-list" id="acc-list"></section>
    </main>`,
  });
}
