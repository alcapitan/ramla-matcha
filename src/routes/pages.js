import express from "express";
import { SITE_URL } from "../config.js";
import { absUrl } from "../utils/format.js";
import { homeGraph, accessoriesGraph, productGraph, buildSitemapXml } from "../services/seo.js";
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
  const renderHomePage = () => renderHome({ baseUrl, jsonLd: homeGraph(baseUrl, settingsRepo.getAll(), productsRepo.list()) });

  router.get("/sitemap.xml", (_req, res) =>
    res.set("Cache-Control", "public, max-age=3600").type("application/xml; charset=utf-8").send(
      buildSitemapXml(baseUrl, settingsRepo.getAll(), productsRepo.list()),
    ),
  );

  router.get("/", (_req, res) => sendHtml(res, renderHomePage()));

  router.get(["/shop", "/shop/"], (req, res) => {
    const queryId = String(req.query.id || "").trim();
    if (queryId) return res.redirect(301, `/product/${encodeURIComponent(queryId)}`);
    const products = productsRepo.list();
    const flagship = products.find((p) => p.category === "matcha") || products[0];
    return flagship ? res.redirect(302, `/product/${encodeURIComponent(flagship.id)}`) : sendHtml(res, renderProduct());
  });

  router.get("/product/:id", (req, res) => {
    const product = productsRepo.getById(req.params.id);
    if (!product) return sendHtml(res, renderHomePage(), 404);

    const name = product.name?.en || Object.values(product.name || {})[0] || product.id;
    const desc = product.shortDescription?.en || product.description?.en || `${name} — ${product.price} DA, cash on delivery in 58 wilayas.`;
    const canonical = `${baseUrl}/product/${encodeURIComponent(product.id)}`;
    const raw = Array.isArray(product.gallery) && product.gallery.length ? product.gallery : [product.image || "/img/tin.jpg"];
    const images = [...new Set(raw.filter(Boolean))].map((img) => absUrl(baseUrl, img));
    const meta = { name, title: `${name} — Ramla رملة Matcha`, desc, canonical, images, primaryImage: images[0] || absUrl(baseUrl, "/img/tin.jpg") };
    return sendHtml(res, renderProduct({ product, meta, jsonLd: productGraph(baseUrl, product, meta, deliveryRepo) }));
  });

  router.get(["/accessories", "/accessories/"], (_req, res) => {
    const acc = productsRepo.list().filter((p) => p.category === "accessory");
    return sendHtml(res, renderAccessories({ baseUrl, jsonLd: accessoriesGraph(baseUrl, acc) }));
  });

  router.get(["/story", "/story/"], (_req, res) => sendHtml(res, renderStory({ baseUrl })));
  router.get(["/cart", "/cart/"], (_req, res) => sendHtml(res, renderCart()));
  router.get(["/checkout", "/checkout/"], (_req, res) => sendHtml(res, renderCheckout()));
  router.get(["/thanks", "/thanks/"], (_req, res) => sendHtml(res, renderThanks()));
  router.get(["/legal", "/legal/"], (_req, res) => sendHtml(res, renderLegal("notice", { baseUrl })));
  router.get(["/terms", "/terms/"], (_req, res) => sendHtml(res, renderLegal("terms", { baseUrl })));
  router.get(["/unsubscribe", "/unsubscribe/"], (_req, res) => sendHtml(res, renderUnsubscribe()));

  router.renderNotFound = (_req, res) => sendHtml(res, renderHomePage(), 404);
  return router;
}
