"use strict";

const { publicPage } = require("../layout");
const { field, inputField, selectField, textareaField } = require("../components");

function deliveryChoice(type, checked) {
  return `<label><input type="radio" name="deliveryType" value="${type}"${checked ? " checked" : ""} /><span><b data-i18n="co.${type}"></b><small data-i18n="co.${type}Sub"></small><br /><small class="price" data-fee="${type}"></small></span></label>`;
}

function renderCheckout() {
  const body = `<main class="wrap">
    <div class="page-title"><h1 data-i18n="co.title"></h1></div>
    <form class="cart-layout" id="co-form" novalidate>
      <div>
        <div class="form-error" id="form-error" role="alert"></div>

        <section class="form-card">
          <h2><span class="num">1</span><span data-i18n="co.s1"></span></h2>
          <div class="grid-2">
            ${inputField({ id: "firstName", name: "firstName", labelI18n: "co.first", type: "", attrs: 'autocomplete="given-name" required maxlength="60"', errI18n: "co.required" })}
            ${inputField({ id: "lastName", name: "lastName", labelI18n: "co.last", type: "", attrs: 'autocomplete="family-name" required maxlength="60"', errI18n: "co.required" })}
          </div>
          ${field({
            id: "phone",
            labelI18n: "co.phone",
            control: `<div class="phone-wrap"><span class="prefix">🇩🇿 +213</span><input id="phone" name="phone" type="tel" inputmode="tel" autocomplete="tel-national" placeholder="0X XX XX XX XX" required maxlength="20" /></div><small class="muted" data-i18n="co.phoneHint"></small>`,
            errI18n: "co.phoneErr",
          })}
          ${inputField({ id: "email", name: "email", labelI18n: "co.email", type: "email", attrs: 'autocomplete="email" dir="ltr" maxlength="254"', errI18n: "co.emailErr" })}
        </section>

        <section class="form-card">
          <h2><span class="num">2</span><span data-i18n="co.s2"></span></h2>
          <div class="grid-2">
            ${selectField({ id: "wilaya", name: "wilaya", labelI18n: "co.wilaya", attrs: "required", errI18n: "co.required" })}
            ${inputField({ id: "commune", name: "commune", labelI18n: "co.commune", type: "", attrs: 'autocomplete="address-level2" required maxlength="80"', errI18n: "co.required" })}
          </div>
          ${inputField({ id: "address", name: "address", labelI18n: "co.address", type: "", attrs: 'autocomplete="street-address" data-i18n-ph="co.addressPh" required maxlength="240"', errI18n: "co.required" })}
          <div class="field">
            <label data-i18n="co.type"></label>
            <div class="choice">${deliveryChoice("home", true)}${deliveryChoice("desk", false)}</div>
          </div>
          ${textareaField({ id: "notes", name: "notes", labelI18n: "co.notes", rows: 3, attrs: 'maxlength="500"' })}
        </section>
      </div>

      <aside class="summary">
        <h2 data-i18n="cart.summary"></h2>
        <div class="mini-items" id="mini-items"></div>
        <label for="promo" class="promo-label" data-i18n="co.promo"></label>
        <div class="promo">
          <input id="promo" placeholder="RAMLA10-XXXXX" dir="ltr" autocomplete="off" maxlength="30" />
          <button type="button" id="apply" data-i18n="co.apply"></button>
        </div>
        <p class="promo-msg" id="promo-msg" aria-live="polite"></p>
        <div class="line"><span data-i18n="cart.subtotal"></span><span id="sum-sub"></span></div>
        <div class="line discount" id="sum-disc-line" hidden><span data-i18n="co.discount"></span><span id="sum-disc"></span></div>
        <div class="line"><span data-i18n="cart.shipping"></span><span id="sum-ship"></span></div>
        <div class="line total"><span data-i18n="cart.total"></span><span id="sum-total"></span></div>
        <label class="terms-check" id="terms-wrap"><input type="checkbox" id="acceptTerms" required /><span data-i18n="co.terms"></span></label>
        <button class="btn block checkout-submit" type="submit" id="submit" data-i18n="co.confirm"></button>
        <p class="muted checkout-note" data-i18n="co.cod"></p>
      </aside>
    </form>
  </main>`;

  return publicPage({
    page: "checkout",
    title: "Checkout — Ramla رملة Matcha",
    robots: "noindex",
    scripts: ["/js/pages/checkout.js"],
    body,
  });
}

module.exports = { renderCheckout };
