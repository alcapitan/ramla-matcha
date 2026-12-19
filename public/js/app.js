import { initTheme } from "./core/theme.js";
import { applyLang, onLangChange } from "./core/i18n.js";
import { refreshProductNames } from "./core/shop.js";
import { initCart } from "./core/cart.js";
import { renderChrome, refreshAnnouncements, observe, initPopup } from "./core/chrome.js";

initTheme();
renderChrome();
applyLang();
refreshAnnouncements();
initCart();
observe();
initPopup();

onLangChange(() => {
  refreshProductNames().catch(() => {});
  refreshAnnouncements();
});
