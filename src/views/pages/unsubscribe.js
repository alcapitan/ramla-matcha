"use strict";

const { publicPage } = require("../layout");

const LANG_BOOTSTRAP = `<script>try{const l=new URLSearchParams(location.search).get("l");if(l==="ar"||l==="en")localStorage.setItem("ramla_lang",JSON.stringify(l))}catch{}</script>`;

function renderUnsubscribe() {
  return publicPage({
    page: "thanks",
    title: "Unsubscribe — Ramla رملة Matcha",
    robots: "noindex",
    headExtra: LANG_BOOTSTRAP,
    scripts: ["/js/pages/unsubscribe.js"],
    body: `<main class="thanks">
      <div class="unsub-wrap">
        <h1 id="u-title" data-i18n="unsub.title"></h1>
        <p class="muted unsub-text" id="u-text" data-i18n="unsub.text"></p>
        <button class="btn" id="u-btn" data-i18n="unsub.btn"></button>
        <p class="unsub-back"><a class="link-arrow" href="/" data-i18n="ty.cta"></a></p>
      </div>
    </main>`,
  });
}

module.exports = { renderUnsubscribe };
