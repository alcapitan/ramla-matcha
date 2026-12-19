"use strict";

const { publicPage } = require("../layout");

const STEPS = [
  ["💬", "ty.s1"],
  ["📦", "ty.s2"],
  ["💵", "ty.s3"],
];

function renderThanks() {
  return publicPage({
    page: "thanks",
    title: "Thank you — Ramla رملة Matcha",
    robots: "noindex",
    scripts: ["/js/pages/thanks.js"],
    body: `<main class="thanks">
      <div>
        <h1 data-i18n="ty.title"></h1>
        <p class="muted thanks-lead" data-i18n="ty.lead"></p>
        <div>
          <span class="muted thanks-id-label" data-i18n="ty.id"></span><br />
          <span class="order-id" id="oid" dir="ltr"></span>
        </div>
        <div class="steps">${STEPS.map(([ic, key]) => `<div><span class="ic">${ic}</span><span data-i18n="${key}"></span></div>`).join("")}</div>
        <a class="btn" href="/" data-i18n="ty.cta"></a>
      </div>
    </main>`,
  });
}

module.exports = { renderThanks };
