import express from "express";
import { SITE_URL } from "../config.js";
import { absUrl } from "../utils/format.js";
import { homeGraph, accessoriesGraph, productGraph, buildSitemapXml } from "../services/seo.js";
import { buildAlternates } from "../views/layout.js";
import { renderHome } from "../views/pages/home.js";
import { renderProduct } from "../views/pages/product.js";
import { renderAccessories } from "../views/pages/accessories.js";
import { renderStory } from "../views/pages/story.js";
import { renderCart } from "../views/pages/cart.js";
import { renderCheckout } from "../views/pages/checkout.js";
import { renderThanks } from "../views/pages/thanks.js";
import { renderLegal } from "../views/pages/legal.js";
import { renderUnsubscribe } from "../views/pages/unsubscribe.js";

const sendHtml = (res, html, status = 200) =>
  res.set("Cache-Control", "no-cache").status(status).type("text/html; charset=utf-8").send(html);

export function createPagesRouter({ productsRepo, settingsRepo, deliveryRepo }) {
  const router = express.Router();
  const baseUrl = SITE_URL;

  const renderHomePage = (lang = "en") => {
    const products = productsRepo.list();
    return renderHome({ baseUrl, lang, products, jsonLd: homeGraph(baseUrl, settingsRepo.getAll(), products, lang) });
  };

  function mountLocalized(lang) {
    const p = lang === "ar" ? "/ar" : "";

    router.get(lang === "ar" ? ["/ar", "/ar/"] : "/", (_req, res) => sendHtml(res, renderHomePage(lang)));

    router.get([`${p}/shop`, `${p}/shop/`], (req, res) => {
      const queryId = String(req.query.id || "").trim();
      if (queryId) return res.redirect(301, `${p}/product/${encodeURIComponent(queryId)}`);
      const products = productsRepo.list();
      const flagship = products.find((x) => x.category === "matcha") || products[0];
      return flagship ? res.redirect(302, `${p}/product/${encodeURIComponent(flagship.id)}`) : sendHtml(res, renderProduct({ lang }));
    });

    router.get(`${p}/product/:id`, (req, res) => {
      const product = productsRepo.getById(req.params.id);
      if (!product) return sendHtml(res, renderHomePage(lang), 404);

      const name = product.name?.[lang] || product.name?.en || Object.values(product.name || {})[0] || product.id;
      const fallbackDesc = lang === "ar"
        ? `${name} — ${product.price} د.ج، الدفع عند الاستلام في 58 ولاية.`
        : `${name} — ${product.price} DA, cash on delivery in 58 wilayas.`;
      const desc = product.shortDescription?.[lang] || product.description?.[lang] || product.shortDescription?.en || product.description?.en || fallbackDesc;
      const alternates = buildAlternates(baseUrl, `/product/${encodeURIComponent(product.id)}`);
      const canonical = alternates[lang];
      const raw = Array.isArray(product.gallery) && product.gallery.length ? product.gallery : [product.image || "/img/tin.jpg"];
      const images = [...new Set(raw.filter(Boolean))].map((img) => absUrl(baseUrl, img));
      const meta = { name, title: `${name} — Ramla رملة Matcha`, desc, canonical, images, primaryImage: images[0] || absUrl(baseUrl, "/img/tin.jpg") };
      const jsonLd = productGraph(baseUrl, product, meta, deliveryRepo, lang);
      return sendHtml(res, renderProduct({ product, meta, jsonLd, lang, alternates }));
    });

    router.get([`${p}/accessories`, `${p}/accessories/`], (_req, res) => {
      const acc = productsRepo.list().filter((x) => x.category === "accessory");
      return sendHtml(res, renderAccessories({ baseUrl, lang, jsonLd: accessoriesGraph(baseUrl, acc, lang) }));
    });

    router.get([`${p}/story`, `${p}/story/`], (_req, res) => sendHtml(res, renderStory({ baseUrl, lang })));
  }

  router.get("/sitemap.xml", (_req, res) =>
    res.set("Cache-Control", "public, max-age=3600").type("application/xml; charset=utf-8").send(
      buildSitemapXml(baseUrl, settingsRepo.getAll(), productsRepo.list()),
    ),
  );

  mountLocalized("en");
  mountLocalized("ar");

  router.get(["/cart", "/cart/"], (_req, res) => sendHtml(res, renderCart()));
  router.get(["/checkout", "/checkout/"], (_req, res) => sendHtml(res, renderCheckout()));
  router.get(["/thanks", "/thanks/"], (_req, res) => sendHtml(res, renderThanks()));
  router.get(["/legal", "/legal/"], (_req, res) => sendHtml(res, renderLegal("notice", { baseUrl })));
  router.get(["/terms", "/terms/"], (_req, res) => sendHtml(res, renderLegal("terms", { baseUrl })));
  router.get(["/unsubscribe", "/unsubscribe/"], (_req, res) => sendHtml(res, renderUnsubscribe()));

  router.renderNotFound = (req, res) =>
    sendHtml(res, renderHomePage(req.path === "/ar" || req.path.startsWith("/ar/") ? "ar" : "en"), 404);

  return router;
}
