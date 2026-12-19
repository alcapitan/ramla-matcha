"use strict";

const { publicPage } = require("../layout");

function renderAccessories({ baseUrl, jsonLd }) {
  const canonical = `${baseUrl}/accessories`;
  const title = "Accessories — Ramla رملة Matcha";
  const description = "Bamboo whisk, tote bag and cap — the Ramla رملة Matcha essentials.";

  return publicPage({
    page: "accessories",
    title,
    description,
    canonical,
    og: {
      type: "website",
      url: canonical,
      title,
      description,
      image: `${baseUrl}/img/whisk.jpg`,
    },
    jsonLd,
    scripts: ["/js/pages/accessories.js"],
    body: `<main>
      <section class="wrap page-title center">
        <span class="eyebrow" data-i18n="accp.eyebrow">Accessories</span>
        <h1 data-i18n="accp.title">The <em class="accent">Ramla</em> essentials</h1>
        <p class="muted acc-lead" data-i18n="accp.lead">Whisk it, carry it, wear it. Accessories designed to go with your tin.</p>
      </section>
      <section class="wrap acc-list" id="acc-list"></section>
    </main>`,
  });
}

module.exports = { renderAccessories };
