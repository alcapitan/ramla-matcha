"use strict";

const { publicPage } = require("../layout");

function renderCart() {
  return publicPage({
    page: "cart",
    title: "Cart — Ramla رملة Matcha",
    robots: "noindex",
    scripts: ["/js/pages/cart.js"],
    body: `<main class="wrap">
      <div class="page-title"><h1 data-i18n="cart.title"></h1></div>
      <div id="cart-root"></div>
    </main>`,
  });
}

module.exports = { renderCart };
