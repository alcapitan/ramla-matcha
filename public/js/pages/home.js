import { $ } from "../core/dom.js";
import { t, onLangChange } from "../core/i18n.js";
import { getShop, getFlagship, productUrl, priceHtml, productCard, refreshProductNames } from "../core/shop.js";
import { observe } from "../core/chrome.js";

function renderMarquee() {
  const items = [1, 3, 4, 5].map((i) => `<span>${t("marquee." + i)}</span>`).join("");
  $("marquee").innerHTML = items.repeat(4);
}

async function renderProducts() {
  const shop = await getShop();
  const instaBtn = $("insta-btn");
  if (instaBtn && shop.instagram) {
    instaBtn.href = "https://instagram.com/" + shop.instagram;
    instaBtn.textContent = "@" + shop.instagram;
  }
  const flagship = await getFlagship();
  if (flagship) {
    const featPrice = $("feat-price");
    if (featPrice) { featPrice.dataset.price = flagship.id; featPrice.innerHTML = priceHtml(flagship); }
    const featCta = $("feat-cta");
    if (featCta) featCta.href = productUrl(flagship);
  }
  $("home-products").innerHTML = shop.products.filter((p) => !flagship || p.id !== flagship.id).map(productCard).join("");
  refreshProductNames();
  observe();
}

renderMarquee();
renderProducts().catch(console.error);
onLangChange(() => {
  renderMarquee();
  refreshProductNames().catch(() => {});
});
