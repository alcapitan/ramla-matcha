"use strict";

const { publicPage } = require("../layout");

const LEGAL_PAGES = {
  notice: {
    page: "legal",
    path: "/legal",
    title: "Legal notice — Ramla رملة Matcha",
    description: "Legal notice and privacy policy of Ramla رملة Matcha.",
  },
  terms: {
    page: "terms",
    path: "/terms",
    title: "Terms of sale — Ramla رملة Matcha",
    description: "Terms of sale and delivery conditions for Ramla رملة Matcha orders across Algeria.",
  },
};

function renderLegal(kind, { baseUrl }) {
  const cfg = LEGAL_PAGES[kind] || LEGAL_PAGES.notice;
  return publicPage({
    page: cfg.page,
    title: cfg.title,
    description: cfg.description,
    canonical: `${baseUrl}${cfg.path}`,
    robots: "noindex, follow",
    scripts: ["/js/legal-content.js"],
    body: `<main class="wrap legal-main" id="legal-root" data-legal-kind="${kind}"></main>`,
  });
}

module.exports = { renderLegal };
