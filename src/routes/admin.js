import path from "node:path";
import express from "express";
import { ROOT_DIR, ADMIN_PASSWORD } from "../config.js";
import { rateLimit } from "../middleware/rateLimit.js";
import { renderAdminLogin } from "../views/admin/login.js";
import { renderAdminDashboard } from "../views/admin/dashboard.js";

const tryJson = (res, fn, fallbackErr, status = 200) => {
  try {
    const out = fn();
    return out === null ? res.status(404).json({ error: "not_found" }) : res.status(status).json(out);
  } catch (err) {
    return res.status(400).json({ error: err.message || fallbackErr });
  }
};

export function createAdminRouter({ auth, productsRepo, settingsRepo, deliveryRepo, promosRepo, ordersRepo, sessionsRepo }) {
  const router = express.Router();
  const { SESSION_COOKIE, parseCookies, checkAdminPassword, isAuthenticated, adminAuth } = auth;
  const adminDir = path.join(ROOT_DIR, "admin");
  const noCache = (sub) => express.static(path.join(adminDir, sub), { setHeaders: (res) => res.setHeader("Cache-Control", "no-cache") });
  const sendAdminFile = (rel) => (_req, res) => res.set("Cache-Control", "no-cache").sendFile(path.join(adminDir, rel));

  // Login (public)
  router.get("/admin/login.css", sendAdminFile("login.css"));
  router.get("/admin/js/login.js", sendAdminFile("js/login.js"));
  router.get("/admin/login", (req, res) => {
    if (!ADMIN_PASSWORD) return res.status(503).send("Admin désactivé : définis ADMIN_PASSWORD dans .env");
    if (isAuthenticated(req)) return res.redirect(302, "/admin");
    res.set("Cache-Control", "no-cache").type("text/html; charset=utf-8").send(renderAdminLogin());
  });

  router.post("/api/admin/login", rateLimit(10, 15 * 60 * 1000), (req, res) => {
    if (!ADMIN_PASSWORD) return res.status(503).json({ error: "admin_disabled" });
    if (!checkAdminPassword(req.body?.password)) return res.status(401).json({ error: "invalid_password" });
    const session = sessionsRepo.create();
    const secure = req.secure || req.headers["x-forwarded-proto"] === "https" ? "; Secure" : "";
    res.setHeader("Set-Cookie", `${SESSION_COOKIE}=${encodeURIComponent(session.token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${7 * 24 * 3600}${secure}`);
    res.json({ ok: true, expiresAt: session.expiresAt });
  });

  router.post("/api/admin/logout", (req, res) => {
    const token = parseCookies(req)[SESSION_COOKIE];
    if (token) sessionsRepo.destroy(token);
    res.setHeader("Set-Cookie", `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`);
    res.json({ ok: true });
  });

  // Dashboard & assets protégés
  router.use("/admin/css", adminAuth, noCache("css"));
  router.use("/admin/js", adminAuth, noCache("js"));
  router.get("/admin/admin.css", adminAuth, sendAdminFile("admin.css"));
  router.get(["/admin", "/admin/"], adminAuth, (_req, res) =>
    res.set("Cache-Control", "no-cache").type("text/html; charset=utf-8").send(renderAdminDashboard()),
  );

  // API admin
  router.get("/api/admin/orders", adminAuth, (_req, res) =>
    res.json({ orders: ordersRepo.list(), subscribers: promosRepo.countSubscribers() }),
  );
  router.patch("/api/admin/orders/:id", adminAuth, (req, res) =>
    tryJson(res, () => (ordersRepo.updateStatus(req.params.id, req.body?.status) ? { ok: true } : null), "bad_status"),
  );

  router.get("/api/admin/products", adminAuth, (_req, res) =>
    res.json({ products: productsRepo.list({ includeInactive: true }) }),
  );
  router.post("/api/admin/products", adminAuth, (req, res) =>
    tryJson(res, () => ({ ok: true, product: productsRepo.upsert(req.body || {}) }), "invalid_product", 201),
  );
  router.patch("/api/admin/products/:id", adminAuth, (req, res) =>
    tryJson(res, () => {
      const existing = productsRepo.getById(req.params.id, { includeInactive: true });
      if (!existing) return null;
      const body = req.body || {};
      if (Object.keys(body).length === 1 && "active" in body) {
        productsRepo.setActive(existing.id, Boolean(body.active));
        return { ok: true, product: productsRepo.getById(existing.id, { includeInactive: true }) };
      }
      return { ok: true, product: productsRepo.upsert({ ...existing, ...body, id: existing.id }) };
    }, "invalid_product"),
  );
  router.delete("/api/admin/products/:id", adminAuth, (req, res) =>
    productsRepo.remove(req.params.id) ? res.json({ ok: true }) : res.status(404).json({ error: "not_found" }),
  );

  router.get("/api/admin/delivery", adminAuth, (_req, res) =>
    res.json({ rates: deliveryRepo.list({ includeInactive: true }) }),
  );
  router.patch("/api/admin/delivery/:code", adminAuth, (req, res) =>
    tryJson(res, () => {
      const rate = deliveryRepo.update(req.params.code, req.body || {});
      return rate ? { ok: true, rate } : null;
    }, "invalid_rate"),
  );

  router.get("/api/admin/promos", adminAuth, (_req, res) =>
    res.json({ promos: promosRepo.listPromos(), subscribers: promosRepo.listSubscribers() }),
  );
  router.post("/api/admin/promos", adminAuth, (req, res) =>
    tryJson(res, () => ({ ok: true, promo: promosRepo.upsertPromo(req.body || {}) }), "invalid_promo", 201),
  );
  router.patch("/api/admin/promos/:code", adminAuth, (req, res) =>
    tryJson(res, () => ({ ok: true, promo: promosRepo.upsertPromo({ ...(req.body || {}), code: req.params.code }) }), "invalid_promo"),
  );
  router.delete("/api/admin/promos/:code", adminAuth, (req, res) =>
    promosRepo.deletePromo(req.params.code) ? res.json({ ok: true }) : res.status(404).json({ error: "not_found" }),
  );

  router.get("/api/admin/settings", adminAuth, (_req, res) => res.json({ settings: settingsRepo.getAll() }));
  router.patch("/api/admin/settings", adminAuth, (req, res) =>
    tryJson(res, () => ({ ok: true, settings: settingsRepo.setMany(req.body || {}) }), "invalid_settings"),
  );

  router.get("/api/admin/subscribers.csv", adminAuth, (_req, res) => {
    const rows = promosRepo.listSubscribers().map((s) => `${s.email},${s.code},${s.lang},${s.createdAt},${s.used ? "oui" : ""},${s.unsubscribedAt || ""}`);
    res.type("text/csv").attachment("abonnees-ramla.csv").send("email,code,langue,date,utilise,desinscrite_le\n" + rows.join("\n"));
  });

  return router;
}
