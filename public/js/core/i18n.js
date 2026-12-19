import { I18N } from "../data/i18n.js";
import { $$, ls } from "./dom.js";

let current = ls.get("ramla_lang") || ((navigator.language || "").startsWith("ar") ? "ar" : "en");
if (!I18N[current]) current = "en";

export const getLang = () => current;
export const t = (key) => I18N[current]?.[key] ?? I18N.en[key] ?? key;

export const money = (n) =>
  `\u2066${Math.round(n).toLocaleString("fr-FR").replace(/[\s\u00a0\u202f]/g, "\u202F")}\u2069 ${t("currency")}`;

export function applyLang(root = document) {
  document.documentElement.lang = current;
  document.documentElement.dir = current === "ar" ? "rtl" : "ltr";
  $$("[data-i18n]", root).forEach((el) => (el.innerHTML = t(el.dataset.i18n)));
  $$("[data-i18n-ph]", root).forEach((el) => (el.placeholder = t(el.dataset.i18nPh)));
  $$("[data-i18n-aria]", root).forEach((el) => el.setAttribute("aria-label", t(el.dataset.i18nAria)));
  $$(".lang-toggle button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === current)));
}

export function setLang(next) {
  if (next === current || !I18N[next]) return;
  current = next;
  ls.set("ramla_lang", next);
  applyLang();
  document.dispatchEvent(new CustomEvent("langchange"));
}

export const onLangChange = (fn) => document.addEventListener("langchange", fn);
