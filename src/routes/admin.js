"use strict";

const path = require("path");
const express = require("express");
const { ROOT_DIR, ADMIN_PASSWORD } = require("../config");
const { rateLimit } = require("../middleware/rateLimit");
const { renderAdminLogin } = require("../views/admin/login");
const { renderAdminDashboard } = require("../views/admin/dashboard");

function createAdminRouter({
  auth,
  productsRepo,
  settingsRepo,
  deliveryRepo,
  promosRepo,
  ordersRepo,
  sessionsRepo,
}) {
  const router = express.Router();
  const { SESSION_COOKIE, parseCookies, checkAdminPassword, isAuthenticated, adminAuth } = auth;
  const adminDir = path.join(ROOT_DIR, "admin");
  const noCacheStatic = (sub) =>
    express.static(path.join(adminDir, sub), {
      setHeaders(res) {
        res.setHeader("Cache-Control", "no-cache");
      },
    });

  /* ---------- login (public) ---------- */
  router.get("/admin/login.css", (req, res) => {
    res.set("Cache-Control", "no-cache");
    res.sendFile(path.join(adminDir, "login.css"));
  });
  router.get("/admin/js/login.js", (req, res) => {
    res.set("Cache-Control", "no-cache");
    res.sendFile(path.join(adminDir, "js", "login.js"));
  });
  router.get("/admin/login", (req, res) => {
    if (!ADMIN_PASSWORD) {
      return res
        .status(503)
        .send("Admin désactivé : définis ADMIN_PASSWORD dans .env");
    }
    if (isAuthenticated(req)) return res.redirect(302, "/admin");
    res.set("Cache-Control", "no-cache");
    res.type("text/html; charset=utf-8").send(renderAdminLogin());
  });

  router.post("/api/admin/login", rateLimit(10, 15 * 60 * 1000), (req, res) => {
    if (!ADMIN_PASSWORD) return res.status(503).json({ error: "admin_disabled" });
    if (!checkAdminPassword(req.body?.password)) {
      return res.status(401).json({ error: "invalid_password" });
    }
    const session = sessionsRepo.create();
    const secureFlag =
      req.secure || req.headers["x-forwarded-proto"] === "https" ? "; Secure" : "";
    res.setHeader(
      "Set-Cookie",
      `${SESSION_COOKIE}=${encodeURIComponent(session.token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${7 * 24 * 3600}${secureFlag}`,
    );
    res.json({ ok: true, expiresAt: session.expiresAt });
  });

  router.post("/api/admin/logout", (req, res) => {
    const cookies = parseCookies(req);
    if (cookies[SESSION_COOKIE]) sessionsRepo.destroy(cookies[SESSION_COOKIE]);
    res.setHeader(
      "Set-Cookie",
      `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`,
    );
    res.json({ ok: true });
  });

  /* ---------- dashboard & assets (protégés) ---------- */
  router.use("/admin/css", adminAuth, noCacheStatic("css"));
  router.use("/admin/js", adminAuth, noCacheStatic("js"));
  router.get("/admin/admin.css", adminAuth, (req, res) => {
    res.set("Cache-Control", "no-cache");
    res.sendFile(path.join(adminDir, "admin.css"));
  });
  router.get(["/admin", "/admin/"], adminAuth, (req, res) => {
    res.set("Cache-Control", "no-cache");
    res.type("text/html; charset=utf-8").send(renderAdminDashboard());
  });

  /* ---------- API admin ---------- */
  router.get("/api/admin/orders", adminAuth, (req, res) => {
    res.json({
      orders: ordersRepo.list(),
      subscribers: promosRepo.countSubscribers(),
    });
  });
  router.patch("/api/admin/orders/:id", adminAuth, (req, res) => {
    try {
      if (!ordersRepo.updateStatus(req.params.id, req.body?.status)) {
        return res.status(404).json({ error: "not_found" });
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err.message || "bad_status" });
    }
  });

  router.get("/api/admin/products", adminAuth, (req, res) => {
    res.json({ products: productsRepo.list({ includeInactive: true }) });
  });
  router.post("/api/admin/products", adminAuth, (req, res) => {
    try {
      res.status(201).json({ ok: true, product: productsRepo.upsert(req.body || {}) });
    } catch (err) {
      res.status(400).json({ error: err.message || "invalid_product" });
    }
  });
  router.patch("/api/admin/products/:id", adminAuth, (req, res) => {
    const existing = productsRepo.getById(req.params.id, { includeInactive: true });
    if (!existing) return res.status(404).json({ error: "not_found" });
    try {
      if (Object.keys(req.body || {}).length === 1 && "active" in req.body) {
        productsRepo.setActive(existing.id, Boolean(req.body.active));
        return res.json({
          ok: true,
          product: productsRepo.getById(existing.id, { includeInactive: true }),
        });
      }
      const product = productsRepo.upsert({ ...existing, ...req.body, id: existing.id });
      res.json({ ok: true, product });
    } catch (err) {
      res.status(400).json({ error: err.message || "invalid_product" });
    }
  });
  router.delete("/api/admin/products/:id", adminAuth, (req, res) => {
    if (!productsRepo.remove(req.params.id)) {
      return res.status(404).json({ error: "not_found" });
    }
    res.json({ ok: true });
  });

  router.get("/api/admin/delivery", adminAuth, (req, res) => {
    res.json({ rates: deliveryRepo.list({ includeInactive: true }) });
  });
  router.patch("/api/admin/delivery/:code", adminAuth, (req, res) => {
    try {
      const rate = deliveryRepo.update(req.params.code, req.body || {});
      if (!rate) return res.status(404).json({ error: "not_found" });
      res.json({ ok: true, rate });
    } catch (err) {
      res.status(400).json({ error: err.message || "invalid_rate" });
    }
  });

  router.get("/api/admin/promos", adminAuth, (req, res) => {
    res.json({
      promos: promosRepo.listPromos(),
      subscribers: promosRepo.listSubscribers(),
    });
  });
  router.post("/api/admin/promos", adminAuth, (req, res) => {
    try {
      res.status(201).json({ ok: true, promo: promosRepo.upsertPromo(req.body || {}) });
    } catch (err) {
      res.status(400).json({ error: err.message || "invalid_promo" });
    }
  });
  router.patch("/api/admin/promos/:code", adminAuth, (req, res) => {
    try {
      const promo = promosRepo.upsertPromo({
        ...(req.body || {}),
        code: req.params.code,
      });
      res.json({ ok: true, promo });
    } catch (err) {
      res.status(400).json({ error: err.message || "invalid_promo" });
    }
  });
  router.delete("/api/admin/promos/:code", adminAuth, (req, res) => {
    if (!promosRepo.deletePromo(req.params.code)) {
      return res.status(404).json({ error: "not_found" });
    }
    res.json({ ok: true });
  });

  router.get("/api/admin/settings", adminAuth, (req, res) => {
    res.json({ settings: settingsRepo.getAll() });
  });
  router.patch("/api/admin/settings", adminAuth, (req, res) => {
    try {
      res.json({ ok: true, settings: settingsRepo.setMany(req.body || {}) });
    } catch (err) {
      res.status(400).json({ error: err.message || "invalid_settings" });
    }
  });

  router.get("/api/admin/subscribers.csv", adminAuth, (req, res) => {
    const rows = promosRepo
      .listSubscribers()
      .map(
        (s) =>
          `${s.email},${s.code},${s.lang},${s.createdAt},${s.used ? "oui" : ""},${s.unsubscribedAt || ""}`,
      );
    res
      .type("text/csv")
      .attachment("abonnees-ramla.csv")
      .send("email,code,langue,date,utilise,desinscrite_le\n" + rows.join("\n"));
  });

  return router;
}

module.exports = { createAdminRouter };
