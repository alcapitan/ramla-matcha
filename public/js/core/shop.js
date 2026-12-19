import { $, $$, esc } from "./dom.js";
import { getLang, t, money } from "./i18n.js";

let shopPromise;
const svgCache = {};

export const getShop = () =>
  (shopPromise ||= fetch("/api/shop").then((r) => {
    if (!r.ok) throw new Error("shop");
    return r.json();
  }));

export const getProduct = async (id) => (await getShop()).products.find((p) => p.id === id);

export const getFlagship = async () => {
  const { products } = await getShop();
  return products.find((p) => p.category === "matcha") || products[0] || null;
};

export const productUrl = (p) => (getLang() === "ar" ? "/ar" : "") + "/product/" + encodeURIComponent(p.id);
export const pname = (p) => p.name?.[getLang()] || p.name?.en || Object.values(p.name || {})[0] || p.id;
export const pdesc = (p) => p.shortDescription?.[getLang()] || p.shortDescription?.en || p.description?.[getLang()] || p.description?.en || "";
export const plongdesc = (p) => p.description?.[getLang()] || p.description?.en || pdesc(p);
export const priceHtml = (p) => (p.compareAtPrice ? `<s class="price-old">${money(p.compareAtPrice)}</s>${money(p.price)}` : money(p.price));
export const maxQty = (p) => (p?.stock != null ? Math.min(50, Math.max(0, Number(p.stock))) : 50);

export function visual(src, alt) {
  if (!src.endsWith(".svg")) return `<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async">`;
  const id = "v" + Math.random().toString(36).slice(2);
  (svgCache[src] ||= fetch(src).then((r) => r.text())).then((txt) => {
    const el = $(id);
    if (el) el.outerHTML = txt.replace("<svg", `<svg aria-label="${esc(alt)}" preserveAspectRatio="xMidYMid slice"`);
  });
  return `<span id="${id}" class="visual-placeholder"></span>`;
}

export function productCard(p) {
  const id = esc(p.id);
  const badge = p.badge ? `<span class="tag" data-i18n="tag.${esc(p.badge)}">${t("tag." + p.badge)}</span>` : "";
  const btn = p.inStock
    ? `<button class="add-mini" data-add="${id}" data-i18n="btn.add">${t("btn.add")}</button>`
    : `<button class="add-mini" disabled data-i18n="btn.outOfStock">${t("btn.outOfStock")}</button>`;
  return `<article class="product-card reveal" id="card-${id}">
    <a class="visual" href="${productUrl(p)}">${visual(p.image, pname(p))}${badge}</a>
    <h3 data-pname="${id}">${esc(pname(p))}</h3>
    <p class="desc" data-pdesc="${id}">${esc(pdesc(p))}</p>
    <div class="row"><span class="price" data-price="${id}">${priceHtml(p)}</span>${btn}</div>
  </article>`;
}

export async function refreshProductNames() {
  const byId = new Map((await getShop()).products.map((p) => [p.id, p]));
  $$("[data-pname]").forEach((el) => { const p = byId.get(el.dataset.pname); if (p) el.textContent = pname(p); });
  $$("[data-pdesc]").forEach((el) => { const p = byId.get(el.dataset.pdesc); if (p) el.textContent = pdesc(p); });
  $$("[data-price]").forEach((el) => { const p = byId.get(el.dataset.price); if (p) el.innerHTML = priceHtml(p); });
}
