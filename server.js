"use strict";
/**
 * Ramla رملة Matcha — serveur de la boutique (100 % SQLite).
 * - Sert le site statique (public/)
 * - Toutes les données métier sont dans DATA_DIR/ramla.db :
 *   products, delivery_rates, promo_codes, subscribers, orders, settings, admin_sessions
 * - Import automatique idempotent au premier démarrage depuis les anciens fichiers JSON/JS.
 */
require("dotenv").config();

const express = require("express");
const nodemailer = require("nodemailer");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const {
  openDatabase,
  seedProductsFromLegacy,
  seedDeliveryRates,
  seedSettings,
  seedSubscribersAndPromos,
  seedOrders,
} = require("./db");
const { createProductRepository } = require("./db/products");
const { createSettingsRepository } = require("./db/settings");
const { createDeliveryRepository } = require("./db/delivery");
const { createPromosRepository } = require("./db/promos");
const { createOrdersRepository } = require("./db/orders");
const { createSessionsRepository } = require("./db/sessions");

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");
const CONFIG_PATH =
  process.env.SHOP_CONFIG || path.join(__dirname, "config", "shop.json");
const SITE_URL = (process.env.SITE_URL || `http://localhost:${PORT}`).replace(
  /\/$/,
  "",
);
const OWNER_EMAIL = process.env.OWNER_EMAIL || "";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "";
const SMTP_READY = Boolean(
  process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS,
);

fs.mkdirSync(DATA_DIR, { recursive: true });

/* ---------- helpers fichiers legacy (import unique au 1er démarrage) ---------- */
function readJsonIfExists(filePath) {
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (e) {
    console.error(`[seed] ${filePath} illisible :`, e.message);
    return null;
  }
}

/* ---------- initialisation SQLite + repositories ---------- */
const DB_PATH = process.env.DB_PATH || path.join(DATA_DIR, "ramla.db");
const db = openDatabase(DB_PATH);

const legacyShop = readJsonIfExists(CONFIG_PATH) || {};
const legacyWilayas = fs.existsSync(path.join(__dirname, "wilayas.js"))
  ? require("./wilayas")
  : [];
const legacySubscribers = readJsonIfExists(path.join(DATA_DIR, "subscribers.json"));
const legacyOrders = readJsonIfExists(path.join(DATA_DIR, "orders.json"));

const seeded = {
  products: seedProductsFromLegacy(db, legacyShop.products),
  delivery: seedDeliveryRates(
    db,
    legacyWilayas,
    legacyShop.delivery,
    legacyShop.legal?.carrier || "RedEx",
  ),
  settings: seedSettings(db, legacyShop),
  subscribers: seedSubscribersAndPromos(
    db,
    legacySubscribers,
    Number(legacyShop.discountPercent) || 10,
  ),
  orders: seedOrders(db, legacyOrders),
};
const importedSummary = Object.entries(seeded)
  .filter(([, n]) => n > 0)
  .map(([k, n]) => `${k}=${n}`)
  .join(", ");
if (importedSummary) {
  console.log(`[db] Migration initiale vers ${DB_PATH} : ${importedSummary}`);
}

const productsRepo = createProductRepository(db);
const settingsRepo = createSettingsRepository(db);
const deliveryRepo = createDeliveryRepository(db);
const promosRepo = createPromosRepository(db);
const ordersRepo = createOrdersRepository(db);
const sessionsRepo = createSessionsRepository(db);

/* ---------- clé secrète (désinscription newsletter) ---------- */
const SECRET_FILE = path.join(DATA_DIR, "secret.key");
if (!fs.existsSync(SECRET_FILE))
  fs.writeFileSync(SECRET_FILE, crypto.randomBytes(32).toString("hex"), {
    mode: 0o600,
  });
const APP_SECRET =
  process.env.APP_SECRET || fs.readFileSync(SECRET_FILE, "utf8").trim();

const unsubToken = (email) =>
  crypto
    .createHmac("sha256", APP_SECRET)
    .update("unsub:" + email)
    .digest("base64url")
    .slice(0, 32);

function unsubUrl(email, lang) {
  const e = Buffer.from(email).toString("base64url");
  return `${SITE_URL}/unsubscribe?e=${e}&t=${unsubToken(email)}&l=${lang === "ar" ? "ar" : "en"}`;
}

function checkUnsub(e, t) {
  let email = "";
  try {
    email = Buffer.from(String(e || ""), "base64url")
      .toString("utf8")
      .toLowerCase();
  } catch {
    return null;
  }
  const good = Buffer.from(unsubToken(email));
  const given = Buffer.from(String(t || ""));
  return email &&
    good.length === given.length &&
    crypto.timingSafeEqual(good, given)
    ? email
    : null;
}

/* ---------- e-mail ---------- */
const mailer = SMTP_READY
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 465,
      secure: (process.env.SMTP_SECURE || "true") === "true",
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    })
  : null;
const MAIL_FROM =
  process.env.MAIL_FROM ||
  (process.env.SMTP_USER ? `Ramla Matcha <${process.env.SMTP_USER}>` : "");

async function sendMail(opts) {
  if (!mailer) {
    console.log(
      "[mail] SMTP non configuré — e-mail non envoyé :",
      opts.subject,
      "→",
      opts.to,
    );
    return false;
  }
  await mailer.sendMail({ from: MAIL_FROM, ...opts });
  return true;
}

const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const fmt = (n) =>
  `\u2066${Number(n)
    .toLocaleString("fr-FR")
    .replace(/[\s\u00a0\u202f]/g, "\u202F")}\u2069 DA`;

function welcomeEmail(lang, email, instagram) {
  const ar = lang === "ar";
  const t = ar
    ? {
        sub: "أهلًا بكِ في رملة 🍵",
        hi: "أهلًا بكِ في مجتمع رملة",
        p: "شكرًا لاشتراككِ في نشرتنا. سنكتب لكِ بين الحين والآخر لنشارككِ وصفات الماتشا وعودة المنتجات والإصدارات الجديدة من رملة.",
        cta: "تصفّحي المتجر",
        dir: "rtl",
        why: "تصلك هذه الرسالة لأنكِ سجّلتِ في نشرة موقع رملة.",
        unsub: "إلغاء الاشتراك",
      }
    : {
        sub: "Welcome to Ramla 🍵",
        hi: "Welcome to the Ramla community",
        p: "Thank you for joining our newsletter. We’ll write now and then to share matcha recipes, restocks, and new drops from Ramla.",
        cta: "Explore the shop",
        dir: "ltr",
        why: "You are receiving this email because you subscribed to the Ramla newsletter.",
        unsub: "Unsubscribe",
      };
  const unsub = unsubUrl(email, lang);
  const html = `<!doctype html><html dir="${t.dir}"><body style="margin:0;background:#EFE9DD;font-family:Georgia,serif;color:#1B1B18">
  <table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:40px 16px">
  <table width="520" cellpadding="0" cellspacing="0" style="max-width:520px;background:#F8F4EC;border-radius:18px;overflow:hidden">
  <tr><td><img src="${SITE_URL}/img/hero.webp" width="520" style="display:block;width:100%;height:260px;object-fit:cover" alt=""></td></tr>
  <tr><td style="padding:36px 36px 40px;text-align:center">
    <img style="height: 52px;margin-bottom:18px;" src="${SITE_URL}/img/logo.png" alt="Ramla رملة Matcha logo">
    <h1 style="font-size:22px;font-weight:normal;margin:0 0 12px">${t.hi}</h1>
    <p style="font-size:15px;line-height:1.6;margin:0 0 28px;color:#4a4a42">${t.p}</p>
    <a href="${SITE_URL}/shop" style="display:inline-block;background:#1E4A2C;color:#F8F4EC;text-decoration:none;padding:14px 34px;border-radius:999px;font-size:14px;letter-spacing:1px">${t.cta}</a>
  </td></tr></table>
  <p style="font-size:12px;color:#8a8a7e;margin-top:18px">@${esc(instagram)}</p>
  <p style="font-size:11px;line-height:1.6;color:#8a8a7e;margin:6px 0 0">${t.why}<br>
    <a href="${esc(unsub)}" style="color:#8a8a7e;text-decoration:underline">${t.unsub}</a></p>
  </td></tr></table></body></html>`;
  return {
    subject: t.sub,
    html,
    text: `${t.hi}\n\n${t.p}\n\n${SITE_URL}/shop\n\n--\n${t.why}\n${t.unsub}: ${unsub}`,
    headers: {
      "List-Unsubscribe": `<${unsub}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  };
}

function ownerOrderEmail(o, carrier) {
  const rows = o.items
    .map(
      (i) =>
        `<tr><td style="padding:6px 0">${esc(i.name)} × ${i.qty}</td><td align="right">${fmt(i.lineTotal)}</td></tr>`,
    )
    .join("");
  const html = `<div style="font-family:Arial,sans-serif;color:#1B1B18;max-width:560px">
  <h2 style="color:#1E4A2C">Nouvelle commande ${esc(o.id)}</h2>
  <p><b>${esc(o.customer.firstName)} ${esc(o.customer.lastName)}</b><br>
  📞 ${esc(o.customer.phone)}<br>${o.customer.email ? "✉️ " + esc(o.customer.email) + "<br>" : ""}
  📍 ${esc(o.customer.address)}, ${esc(o.customer.commune)} — ${esc(o.wilaya.code)} ${esc(o.wilaya.name)}<br>
  🚚 ${o.deliveryType === "home" ? "Livraison à domicile" : `Stop desk (bureau ${esc(carrier || "RedEx")})`}</p>
  ${o.customer.notes ? `<p><i>Note : ${esc(o.customer.notes)}</i></p>` : ""}
  <table width="100%" style="border-top:1px solid #ddd;border-bottom:1px solid #ddd">${rows}</table>
  <p>Sous-total : ${fmt(o.subtotal)}<br>${o.discount ? `Remise (${esc(o.promoCode)}) : −${fmt(o.discount)}<br>` : ""}Livraison : ${fmt(o.deliveryFee)}<br>
  <b style="font-size:18px">Total à encaisser : ${fmt(o.total)}</b></p>
  <p><a href="${esc(o.whatsappLink)}" style="background:#25D366;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none">Confirmer sur WhatsApp</a></p>
  <p style="font-size:12px;color:#888">Toutes les commandes : ${SITE_URL}/admin</p></div>`;
  return { subject: `🍵 Nouvelle commande ${o.id} — ${fmt(o.total)}`, html };
}

/* ---------- helpers ---------- */
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;
function normalizePhone(raw) {
  let p = String(raw || "").replace(/[\s.\-()]/g, "");
  if (p.startsWith("+213")) p = "0" + p.slice(4);
  else if (p.startsWith("00213")) p = "0" + p.slice(5);
  else if (p.startsWith("213") && p.length === 12) p = "0" + p.slice(3);
  return /^0[5-7]\d{8}$/.test(p) ? p : null;
}
const waNumber = (localPhone) => "213" + localPhone.slice(1);

function parseCookies(req) {
  const out = {};
  const raw = req.headers.cookie || "";
  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

function checkAdminPassword(pass) {
  if (!ADMIN_PASSWORD || !pass) return false;
  const a = Buffer.from(
    crypto.createHash("sha256").update(String(pass)).digest("hex"),
  );
  const b = Buffer.from(
    crypto.createHash("sha256").update(ADMIN_PASSWORD).digest("hex"),
  );
  return crypto.timingSafeEqual(a, b);
}

function rateLimit(max, windowMs) {
  const hits = new Map();
  return (req, res, next) => {
    const key = req.ip;
    const now = Date.now();
    const arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
    if (arr.length >= max)
      return res.status(429).json({ error: "too_many_requests" });
    arr.push(now);
    hits.set(key, arr);
    if (hits.size > 5000) hits.clear();
    next();
  };
}

/* ---------- app ---------- */
const app = express();
app.set("trust proxy", true);
app.disable("x-powered-by");
app.use(express.json({ limit: "50kb" }));

// Redirection canonique : /page.html -> /page (GET/HEAD uniquement)
app.use((req, res, next) => {
  if (
    (req.method === "GET" || req.method === "HEAD") &&
    req.path.endsWith(".html")
  ) {
    let cleanPath = req.path.replace(/\.html$/, "");
    if (cleanPath === "/index" || cleanPath === "") cleanPath = "/";
    const query = req.url.includes("?")
      ? req.url.slice(req.url.indexOf("?"))
      : "";
    return res.redirect(301, cleanPath + query);
  }
  next();
});

app.use((req, res, next) => {
  res.set("X-Content-Type-Options", "nosniff");
  res.set("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

app.get("/healthz", (req, res) => res.json({ ok: true }));

/* ---------- API publique (100 % SQLite) ---------- */
app.get("/api/shop", (req, res) => {
  const settings = settingsRepo.getAll();
  const wilayas = deliveryRepo.list();
  res.json({
    currency: settings.currency,
    discountPercent: settings.discountPercent,
    instagram: settings.instagram,
    tiktok: settings.tiktok,
    announcements: settings.announcements,
    products: productsRepo.list(),
    wilayas,
    legal: settings.legal || {},
  });
});

app.post("/api/subscribe", rateLimit(8, 10 * 60 * 1000), async (req, res) => {
  const email = String(req.body.email || "")
    .trim()
    .toLowerCase();
  const lang = req.body.lang === "ar" ? "ar" : "en";
  if (!EMAIL_RE.test(email) || email.length > 254)
    return res.status(400).json({ error: "invalid_email" });

  const settings = settingsRepo.getAll();
  promosRepo.subscribe(email, lang);

  try {
    const sent = await sendMail({
      to: email,
      ...welcomeEmail(lang, email, settings.instagram),
    });
    res.json({ ok: true, emailed: sent });
  } catch (e) {
    console.error("[subscribe] envoi échoué", e.message);
    res.json({ ok: true, emailed: false });
  }
});

app.post("/api/validate-code", rateLimit(30, 10 * 60 * 1000), (req, res) => {
  const check = promosRepo.validateCode(req.body.code);
  if (!check.valid) return res.json({ valid: false, reason: check.reason });
  res.json({ valid: true, percent: check.percent });
});

app.post("/api/orders", rateLimit(10, 10 * 60 * 1000), async (req, res) => {
  const b = req.body || {};
  const c = b.customer || {};
  const clean = (v, max) =>
    String(v ?? "")
      .trim()
      .slice(0, max);
  const customer = {
    firstName: clean(c.firstName, 60),
    lastName: clean(c.lastName, 60),
    phone: normalizePhone(c.phone),
    email: clean(c.email, 254).toLowerCase(),
    commune: clean(c.commune, 80),
    address: clean(c.address, 240),
    notes: clean(c.notes, 500),
  };
  const errors = [];
  if (!customer.firstName) errors.push("firstName");
  if (!customer.lastName) errors.push("lastName");
  if (!customer.phone) errors.push("phone");
  if (customer.email && !EMAIL_RE.test(customer.email)) errors.push("email");
  if (!customer.commune) errors.push("commune");
  if (!customer.address) errors.push("address");

  const wilaya = deliveryRepo.getByCode(b.wilaya);
  if (!wilaya) errors.push("wilaya");
  const deliveryType = b.deliveryType === "desk" ? "desk" : "home";

  // Recalcul intégral côté serveur depuis SQLite (agrégation par produit + vérification stricte du stock)
  const requestedQty = new Map();
  for (const it of Array.isArray(b.items) ? b.items.slice(0, 20) : []) {
    const id = String(it?.id || "").trim();
    const qty = Math.floor(Number(it?.qty));
    if (!id || !(qty >= 1 && qty <= 50)) continue;
    requestedQty.set(id, (requestedQty.get(id) || 0) + qty);
  }
  const items = [];
  const stockIssues = [];
  for (const [id, qty] of requestedQty.entries()) {
    const p = productsRepo.getById(id);
    if (!p) {
      stockIssues.push({ id, available: 0 });
      continue;
    }
    if (qty > 50 || (p.stock !== null && p.stock < qty)) {
      stockIssues.push({ id: p.id, available: p.stock ?? 50 });
      continue;
    }
    items.push({
      id: p.id,
      name: p.name.en || Object.values(p.name)[0] || p.id,
      qty,
      unitPrice: p.price,
      lineTotal: p.price * qty,
    });
  }
  if (stockIssues.length) {
    return res
      .status(400)
      .json({ error: "out_of_stock", fields: ["items"], items: stockIssues });
  }
  if (!items.length) errors.push("items");
  if (b.acceptTerms !== true) errors.push("terms");
  if (errors.length)
    return res.status(400).json({ error: "validation", fields: errors });

  const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
  let discount = 0;
  let promoCode = null;
  if (b.promoCode) {
    const check = promosRepo.validateCode(b.promoCode);
    if (!check.valid)
      return res
        .status(400)
        .json({ error: "validation", fields: ["promoCode"] });
    discount = Math.round((subtotal * check.percent) / 100);
    promoCode = check.code;
  }

  const fee = deliveryType === "desk" ? wilaya.deskFee : wilaya.homeFee;
  if (fee == null)
    return res
      .status(400)
      .json({ error: "validation", fields: ["deliveryType"] });
  const total = subtotal - discount + fee;
  const lang = b.lang === "ar" ? "ar" : "en";
  const itemsText = items.map((i) => `${i.qty} × ${i.name}`).join(", ");

  const order = ordersRepo.create({
    lang,
    customer,
    wilaya: { code: wilaya.code, name: wilaya.name },
    deliveryType,
    items,
    subtotal,
    discount,
    promoCode,
    deliveryFee: fee,
    total,
    buildWhatsappLink: (id) => {
      const waMsg =
        lang === "ar"
          ? `السلام عليكم ${customer.firstName} 🌿\nهنا رملة ماتشا. شكرًا على طلبك ${id}:\n${itemsText}\nالمجموع: ${fmt(total)} (الدفع عند الاستلام)\nالعنوان: ${customer.address}، ${customer.commune}، ${wilaya.nameAr}\nهل تؤكدين الطلب؟`
          : `Salam ${customer.firstName} 🌿\nIt's Ramla Matcha. Thank you for your order ${id}:\n${itemsText}\nTotal: ${fmt(total)} (cash on delivery)\nAddress: ${customer.address}, ${customer.commune}, ${wilaya.name}\nCan you confirm your order?`;
      return `https://wa.me/${waNumber(customer.phone)}?text=${encodeURIComponent(waMsg)}`;
    },
  });

  for (const item of items) {
    productsRepo.decrementStock(item.id, item.qty);
  }
  if (promoCode) {
    promosRepo.consumeCode(promoCode);
  }

  if (OWNER_EMAIL)
    sendMail({ to: OWNER_EMAIL, ...ownerOrderEmail(order, wilaya.carrier) }).catch(
      (e) => console.error("[order] mail propriétaire", e.message),
    );
  console.log(
    `[order] ${order.id} — ${customer.firstName} ${customer.lastName} — ${fmt(total)}`,
  );
  res.json({ ok: true, id: order.id, total });
});

/* ---------- désinscription newsletter ---------- */
function doUnsubscribe(req, res) {
  const email = checkUnsub(
    req.query.e || req.body?.e,
    req.query.t || req.body?.t,
  );
  if (!email) return res.status(400).json({ error: "invalid_link" });
  if (promosRepo.unsubscribe(email)) {
    console.log("[newsletter] désinscription", email);
  }
  res.json({ ok: true });
}
app.post("/api/unsubscribe", rateLimit(20, 10 * 60 * 1000), doUnsubscribe);
app.post("/unsubscribe", rateLimit(20, 10 * 60 * 1000), doUnsubscribe);

/* ---------- authentification admin (sessions SQLite) ---------- */
const SESSION_COOKIE = "ramla_admin_session";

function isAuthenticated(req) {
  const cookies = parseCookies(req);
  if (cookies[SESSION_COOKIE] && sessionsRepo.verify(cookies[SESSION_COOKIE])) {
    return true;
  }
  // Fallback Basic Auth optionnel pour scripts CLI / automation
  const [scheme, value] = (req.headers.authorization || "").split(" ");
  if (scheme === "Basic" && value) {
    const pass = Buffer.from(value, "base64")
      .toString()
      .split(":")
      .slice(1)
      .join(":");
    if (checkAdminPassword(pass)) return true;
  }
  return false;
}

function adminAuth(req, res, next) {
  if (!ADMIN_PASSWORD)
    return res
      .status(503)
      .send("Admin désactivé : définis ADMIN_PASSWORD dans .env");
  if (isAuthenticated(req)) return next();
  if (req.path.startsWith("/api/")) {
    return res.status(401).json({ error: "unauthorized" });
  }
  return res.redirect(302, "/admin/login");
}

app.get("/admin/login.css", (req, res) => {
  res.set("Cache-Control", "no-cache");
  res.sendFile(path.join(__dirname, "admin", "login.css"));
});

app.get("/admin/login", (req, res) => {
  if (!ADMIN_PASSWORD)
    return res
      .status(503)
      .send("Admin désactivé : définis ADMIN_PASSWORD dans .env");
  if (isAuthenticated(req)) return res.redirect(302, "/admin");
  res.sendFile(path.join(__dirname, "admin", "login.html"));
});

app.post("/api/admin/login", rateLimit(10, 15 * 60 * 1000), (req, res) => {
  if (!ADMIN_PASSWORD)
    return res.status(503).json({ error: "admin_disabled" });
  if (!checkAdminPassword(req.body?.password)) {
    return res.status(401).json({ error: "invalid_password" });
  }
  const session = sessionsRepo.create();
  const secureFlag = req.secure || req.headers["x-forwarded-proto"] === "https" ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE}=${encodeURIComponent(session.token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${7 * 24 * 3600}${secureFlag}`,
  );
  res.json({ ok: true, expiresAt: session.expiresAt });
});

app.post("/api/admin/logout", (req, res) => {
  const cookies = parseCookies(req);
  if (cookies[SESSION_COOKIE]) {
    sessionsRepo.destroy(cookies[SESSION_COOKIE]);
  }
  res.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`,
  );
  res.json({ ok: true });
});

/* ---------- endpoints admin ---------- */
app.use(
  "/admin/css",
  adminAuth,
  express.static(path.join(__dirname, "admin", "css"), {
    setHeaders(res) {
      res.setHeader("Cache-Control", "no-cache");
    },
  }),
);
app.get("/admin/admin.css", adminAuth, (req, res) => {
  res.set("Cache-Control", "no-cache");
  res.sendFile(path.join(__dirname, "admin", "admin.css"));
});

app.get(["/admin", "/admin/"], adminAuth, (req, res) =>
  res.sendFile(path.join(__dirname, "admin", "index.html")),
);

app.get("/api/admin/orders", adminAuth, (req, res) => {
  res.json({
    orders: ordersRepo.list(),
    subscribers: promosRepo.countSubscribers(),
  });
});

app.patch("/api/admin/orders/:id", adminAuth, (req, res) => {
  try {
    const ok = ordersRepo.updateStatus(req.params.id, req.body?.status);
    if (!ok) return res.status(404).json({ error: "not_found" });
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err.message || "bad_status" });
  }
});

app.get("/api/admin/products", adminAuth, (req, res) => {
  res.json({ products: productsRepo.list({ includeInactive: true }) });
});
app.post("/api/admin/products", adminAuth, (req, res) => {
  try {
    const product = productsRepo.upsert(req.body || {});
    res.status(201).json({ ok: true, product });
  } catch (err) {
    res.status(400).json({ error: err.message || "invalid_product" });
  }
});
app.patch("/api/admin/products/:id", adminAuth, (req, res) => {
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
    const merged = { ...existing, ...req.body, id: existing.id };
    const product = productsRepo.upsert(merged);
    res.json({ ok: true, product });
  } catch (err) {
    res.status(400).json({ error: err.message || "invalid_product" });
  }
});
app.delete("/api/admin/products/:id", adminAuth, (req, res) => {
  if (!productsRepo.remove(req.params.id))
    return res.status(404).json({ error: "not_found" });
  res.json({ ok: true });
});

app.get("/api/admin/delivery", adminAuth, (req, res) => {
  res.json({ rates: deliveryRepo.list({ includeInactive: true }) });
});
app.patch("/api/admin/delivery/:code", adminAuth, (req, res) => {
  try {
    const rate = deliveryRepo.update(req.params.code, req.body || {});
    if (!rate) return res.status(404).json({ error: "not_found" });
    res.json({ ok: true, rate });
  } catch (err) {
    res.status(400).json({ error: err.message || "invalid_rate" });
  }
});

app.get("/api/admin/promos", adminAuth, (req, res) => {
  res.json({
    promos: promosRepo.listPromos(),
    subscribers: promosRepo.listSubscribers(),
  });
});
app.post("/api/admin/promos", adminAuth, (req, res) => {
  try {
    const promo = promosRepo.upsertPromo(req.body || {});
    res.status(201).json({ ok: true, promo });
  } catch (err) {
    res.status(400).json({ error: err.message || "invalid_promo" });
  }
});
app.patch("/api/admin/promos/:code", adminAuth, (req, res) => {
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
app.delete("/api/admin/promos/:code", adminAuth, (req, res) => {
  if (!promosRepo.deletePromo(req.params.code))
    return res.status(404).json({ error: "not_found" });
  res.json({ ok: true });
});

app.get("/api/admin/settings", adminAuth, (req, res) => {
  res.json({ settings: settingsRepo.getAll() });
});
app.patch("/api/admin/settings", adminAuth, (req, res) => {
  try {
    const settings = settingsRepo.setMany(req.body || {});
    res.json({ ok: true, settings });
  } catch (err) {
    res.status(400).json({ error: err.message || "invalid_settings" });
  }
});

app.get("/api/admin/subscribers.csv", adminAuth, (req, res) => {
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

/* ---------- fichiers statiques & SEO ---------- */
const safeJsonLd = (obj) => JSON.stringify(obj).replace(/</g, "\\u003c");
const absUrl = (baseUrl, raw) =>
  /^https?:\/\//i.test(raw)
    ? raw
    : `${baseUrl}${String(raw || "").startsWith("/") ? raw : "/" + raw}`;

app.get("/sitemap.xml", (req, res) => {
  const settings = settingsRepo.getAll();
  const baseUrl = SITE_URL.replace(/\/+$/, "");
  const legalUpdated =
    settings.legal?.lastUpdated && /^\d{4}-\d{2}-\d{2}$/.test(settings.legal.lastUpdated)
      ? settings.legal.lastUpdated
      : new Date().toISOString().slice(0, 10);
  const products = productsRepo.list();
  const urls = [
    { loc: `${baseUrl}/`, lastmod: legalUpdated },
    ...products.map((p) => ({
      loc: `${baseUrl}/product/${encodeURIComponent(p.id)}`,
      lastmod: (p.updatedAt || p.createdAt || "").slice(0, 10) || legalUpdated,
    })),
    { loc: `${baseUrl}/accessories`, lastmod: legalUpdated },
    { loc: `${baseUrl}/story`, lastmod: legalUpdated },
  ];
  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls
      .map(
        (u) =>
          `  <url>\n    <loc>${esc(u.loc)}</loc>\n    <lastmod>${esc(u.lastmod)}</lastmod>\n  </url>`,
      )
      .join("\n") +
    `\n</urlset>\n`;
  res.set("Cache-Control", "public, max-age=3600");
  res.type("application/xml; charset=utf-8").send(xml);
});
app.get(["/shop", "/shop/"], (req, res) => {
  const queryId = String(req.query.id || "").trim();
  if (queryId) {
    return res.redirect(301, `/product/${encodeURIComponent(queryId)}`);
  }
  const products = productsRepo.list();
  const flagship =
    products.find((p) => p.category === "matcha") || products[0];
  if (!flagship) {
    res.set("Cache-Control", "no-cache");
    return res.sendFile(path.join(__dirname, "public", "shop.html"));
  }
  return res.redirect(302, `/product/${encodeURIComponent(flagship.id)}`);
});

const INDEX_TEMPLATE_PATH = path.join(__dirname, "public", "index.html");
const ACCESSORIES_TEMPLATE_PATH = path.join(__dirname, "public", "accessories.html");
const SHOP_TEMPLATE_PATH = path.join(__dirname, "public", "shop.html");

function minDeliveryFee() {
  const rates = deliveryRepo.list();
  const fees = rates
    .flatMap((r) => [r.deskFee, r.homeFee])
    .filter((f) => typeof f === "number" && f >= 0);
  return fees.length ? Math.min(...fees) : 450;
}

function buildShippingDetails(minFee) {
  return {
    "@type": "OfferShippingDetails",
    shippingRate: {
      "@type": "MonetaryAmount",
      value: minFee,
      currency: "DZD",
    },
    shippingDestination: {
      "@type": "DefinedRegion",
      addressCountry: "DZ",
    },
    deliveryTime: {
      "@type": "ShippingDeliveryTime",
      handlingTime: {
        "@type": "QuantitativeValue",
        minValue: 0,
        maxValue: 1,
        unitCode: "DAY",
      },
      transitTime: {
        "@type": "QuantitativeValue",
        minValue: 1,
        maxValue: 4,
        unitCode: "DAY",
      },
    },
  };
}

function renderHomeHtml(baseUrl) {
  const tpl = fs.readFileSync(INDEX_TEMPLATE_PATH, "utf8");
  const settings = settingsRepo.getAll();
  const products = productsRepo.list();
  const sameAs = [];
  if (settings.instagram) sameAs.push(`https://instagram.com/${settings.instagram}`);
  if (settings.tiktok) sameAs.push(`https://tiktok.com/@${settings.tiktok}`);

  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${baseUrl}/#website`,
        url: `${baseUrl}/`,
        name: "Ramla Matcha",
        alternateName: "Ramla رملة Matcha",
        inLanguage: ["en", "ar"],
      },
      {
        "@type": "Organization",
        "@id": `${baseUrl}/#organization`,
        name: "Ramla Matcha",
        alternateName: "Ramla رملة Matcha",
        url: `${baseUrl}/`,
        logo: absUrl(baseUrl, "/img/logo.png"),
        ...(sameAs.length ? { sameAs } : {}),
      },
      {
        "@type": "ItemList",
        name: "Ramla Matcha Collection",
        itemListElement: products.map((p, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          url: `${baseUrl}/product/${encodeURIComponent(p.id)}`,
          name: p.name?.en || Object.values(p.name || {})[0] || p.id,
          image: absUrl(baseUrl, p.image || "/img/tin.jpg"),
        })),
      },
    ],
  };

  return tpl.replace(
    "</head>",
    `        <script type="application/ld+json">${safeJsonLd(graph)}</script>\n    </head>`,
  );
}

function renderAccessoriesHtml(baseUrl) {
  const tpl = fs.readFileSync(ACCESSORIES_TEMPLATE_PATH, "utf8");
  const accessories = productsRepo
    .list()
    .filter((p) => p.category === "accessory");
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Ramla Matcha", item: `${baseUrl}/` },
          { "@type": "ListItem", position: 2, name: "Accessories", item: `${baseUrl}/accessories` },
        ],
      },
      ...(accessories.length
        ? [
            {
              "@type": "ItemList",
              name: "Ramla Matcha Accessories",
              itemListElement: accessories.map((p, idx) => ({
                "@type": "ListItem",
                position: idx + 1,
                url: `${baseUrl}/product/${encodeURIComponent(p.id)}`,
                name: p.name?.en || Object.values(p.name || {})[0] || p.id,
                image: absUrl(baseUrl, p.image || "/img/whisk.jpg"),
              })),
            },
          ]
        : []),
    ],
  };

  return tpl.replace(
    "</head>",
    `        <script type="application/ld+json">${safeJsonLd(graph)}</script>\n    </head>`,
  );
}

function renderProductHtml(product, baseUrl) {
  const tpl = fs.readFileSync(SHOP_TEMPLATE_PATH, "utf8");
  const name =
    product.name?.en || Object.values(product.name || {})[0] || product.id;
  const title = `${name} — Ramla رملة Matcha`;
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
  const primaryImage = images[0] || absUrl(baseUrl, "/img/tin.jpg");
  const isAccessory = product.category === "accessory";
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Ramla Matcha", item: `${baseUrl}/` },
          ...(isAccessory
            ? [{ "@type": "ListItem", position: 2, name: "Accessories", item: `${baseUrl}/accessories` }]
            : []),
          {
            "@type": "ListItem",
            position: isAccessory ? 3 : 2,
            name,
            item: canonical,
          },
        ],
      },
      {
        "@type": "Product",
        name,
        sku: product.id,
        description: desc,
        image: images.length > 1 ? images : primaryImage,
        brand: { "@type": "Brand", name: "Ramla Matcha" },
        offers: {
          "@type": "Offer",
          url: canonical,
          priceCurrency: "DZD",
          price: product.price,
          itemCondition: "https://schema.org/NewCondition",
          availability: product.inStock
            ? "https://schema.org/InStock"
            : "https://schema.org/OutOfStock",
          shippingDetails: buildShippingDetails(minDeliveryFee()),
        },
      },
    ],
  };
  const extraHead = [
    `        <link rel="canonical" href="${esc(canonical)}" />`,
    `        <meta property="og:type" content="product" />`,
    `        <meta property="og:url" content="${esc(canonical)}" />`,
    `        <meta property="og:title" content="${esc(title)}" />`,
    `        <meta property="og:description" content="${esc(desc)}" />`,
    `        <script type="application/ld+json">${safeJsonLd(graph)}</script>`,
  ].join("\n");

  return tpl
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`)
    .replace(
      /<meta\s+name="description"[\s\S]*?\/>/,
      `<meta name="description" content="${esc(desc)}" />`,
    )
    .replace(
      /<meta\s+property="og:image"[\s\S]*?\/>/,
      `<meta property="og:image" content="${esc(primaryImage)}" />`,
    )
    .replace("</head>", `${extraHead}\n    </head>`)
    .replace(
      '<h1 id="pdp-name"></h1>',
      `<h1 id="pdp-name">${esc(name)}</h1>`,
    )
    .replace(
      '<span class="price" id="pdp-price"></span>',
      `<span class="price" id="pdp-price">${esc(fmt(product.price))}</span>`,
    )
    .replace(
      '<p class="muted" id="pdp-intro"></p>',
      `<p class="muted" id="pdp-intro">${esc(desc)}</p>`,
    );
}

app.get("/", (req, res) => {
  res.set("Cache-Control", "no-cache");
  const baseUrl = SITE_URL.replace(/\/+$/, "");
  return res.type("text/html; charset=utf-8").send(renderHomeHtml(baseUrl));
});
app.get(["/accessories", "/accessories/"], (req, res) => {
  res.set("Cache-Control", "no-cache");
  const baseUrl = SITE_URL.replace(/\/+$/, "");
  return res.type("text/html; charset=utf-8").send(renderAccessoriesHtml(baseUrl));
});
app.get("/product/:id", (req, res) => {
  const product = productsRepo.getById(req.params.id);
  res.set("Cache-Control", "no-cache");
  if (!product) {
    return res
      .status(404)
      .sendFile(path.join(__dirname, "public", "index.html"));
  }
  const baseUrl = SITE_URL.replace(/\/+$/, "");
  return res.type("text/html; charset=utf-8").send(renderProductHtml(product, baseUrl));
});
const LONG_CACHE_EXTS = new Set([
  ".webp",
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".svg",
  ".ico",
  ".woff",
  ".woff2",
]);
app.use(
  express.static(path.join(__dirname, "public"), {
    extensions: ["html"],
    setHeaders(res, filePath) {
      const ext = path.extname(filePath).toLowerCase();
      if (LONG_CACHE_EXTS.has(ext)) {
        res.setHeader("Cache-Control", "public, max-age=604800");
      } else {
        res.setHeader("Cache-Control", "no-cache");
      }
    },
  }),
);
app.use((req, res) => {
  res.set("Cache-Control", "no-cache");
  return res.status(404).sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`Ramla Matcha en ligne sur le port ${PORT} (SQLite: ${DB_PATH})`);
  if (!SMTP_READY)
    console.log(
      "⚠ SMTP non configuré : les codes promo s'afficheront à l'écran au lieu d'être envoyés par e-mail.",
    );
  if (!OWNER_EMAIL)
    console.log(
      "⚠ OWNER_EMAIL vide : pas de notification e-mail des commandes (elles restent visibles sur /admin).",
    );
  if (!ADMIN_PASSWORD)
    console.log("⚠ ADMIN_PASSWORD vide : /admin est désactivé.");
});
