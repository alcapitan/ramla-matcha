"use strict";

const express = require("express");
const { SITE_URL } = require("../config");
const { absUrl } = require("../utils/format");
const {
  homeGraph,
  accessoriesGraph,
  productGraph,
  buildSitemapXml,
} = require("../services/seo");
const { renderHome } = require("../views/pages/home");
const { renderProduct } = require("../views/pages/product");
const { renderAccessories } = require("../views/pages/accessories");
const { renderStory } = require("../views/pages/story");
const { renderCart } = require("../views/pages/cart");
const { renderCheckout } = require("../views/pages/checkout");
const { renderThanks } = require("../views/pages/thanks");
const { renderLegal } = require("../views/pages/legal");
const { renderUnsubscribe } = require("../views/pages/unsubscribe");

const sendHtml = (res, html, status = 200) => {
  res.set("Cache-Control", "no-cache");
  return res.status(status).type("text/html; charset=utf-8").send(html);
};

function createPagesRouter({ productsRepo, settingsRepo, deliveryRepo }) {
  const router = express.Router();
  const baseUrl = SITE_URL;

  const renderHomePage = () =>
    renderHome({
      baseUrl,
      jsonLd: homeGraph(baseUrl, settingsRepo.getAll(), productsRepo.list()),
    });

  router.get("/sitemap.xml", (req, res) => {
    const xml = buildSitemapXml(baseUrl, settingsRepo.getAll(), productsRepo.list());
    res.set("Cache-Control", "public, max-age=3600");
    res.type("application/xml; charset=utf-8").send(xml);
  });

  router.get("/", (req, res) => sendHtml(res, renderHomePage()));

  router.get(["/shop", "/shop/"], (req, res) => {
    const queryId = String(req.query.id || "").trim();
    if (queryId) return res.redirect(301, `/product/${encodeURIComponent(queryId)}`);
    const products = productsRepo.list();
    const flagship = products.find((p) => p.category === "matcha") || products[0];
    if (!flagship) return sendHtml(res, renderProduct());
    return res.redirect(302, `/product/${encodeURIComponent(flagship.id)}`);
  });

  router.get("/product/:id", (req, res) => {
    const product = productsRepo.getById(req.params.id);
    if (!product) return sendHtml(res, renderHomePage(), 404);

    const name = product.name?.en || Object.values(product.name || {})[0] || product.id;
    const desc =
      product.shortDescription?.en ||
      product.description?.en ||
      `${name} — ${product.price} DA, cash on delivery in 58 wilayas.`;
    const canonical = `${baseUrl}/product/${encodeURIComponent(product.id)}`;
    const rawGallery =
      Array.isArray(product.gallery) && product.gallery.length
        ? product.gallery
        : [product.image || "/img/tin.jpg"];
    const images = [...new Set(rawGallery.filter(Boolean))].map((img) =>
      absUrl(baseUrl, img),
    );
    const meta = {
      name,
      title: `${name} — Ramla رملة Matcha`,
      desc,
      canonical,
      images,
      primaryImage: images[0] || absUrl(baseUrl, "/img/tin.jpg"),
    };
    const jsonLd = productGraph(baseUrl, product, meta, deliveryRepo);
    return sendHtml(res, renderProduct({ product, meta, jsonLd }));
  });

  router.get(["/accessories", "/accessories/"], (req, res) => {
    const accessories = productsRepo.list().filter((p) => p.category === "accessory");
    return sendHtml(
      res,
      renderAccessories({ baseUrl, jsonLd: accessoriesGraph(baseUrl, accessories) }),
    );
  });

  router.get(["/story", "/story/"], (req, res) => sendHtml(res, renderStory({ baseUrl })));
  router.get(["/cart", "/cart/"], (req, res) => sendHtml(res, renderCart()));
  router.get(["/checkout", "/checkout/"], (req, res) => sendHtml(res, renderCheckout()));
  router.get(["/thanks", "/thanks/"], (req, res) => sendHtml(res, renderThanks()));
  router.get(["/legal", "/legal/"], (req, res) => sendHtml(res, renderLegal("notice", { baseUrl })));
  router.get(["/terms", "/terms/"], (req, res) => sendHtml(res, renderLegal("terms", { baseUrl })));
  router.get(["/unsubscribe", "/unsubscribe/"], (req, res) =>
    sendHtml(res, renderUnsubscribe()),
  );

  router.renderNotFound = (req, res) => sendHtml(res, renderHomePage(), 404);

  return router;
}

module.exports = { createPagesRouter };
