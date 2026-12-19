import express from "express";
import { OWNER_EMAIL } from "../config.js";
import { EMAIL_RE, fmt, normalizePhone, waNumber } from "../utils/format.js";
import { rateLimit } from "../middleware/rateLimit.js";
import { sendMail, checkUnsub, welcomeEmail, ownerOrderEmail } from "../services/mail.js";

const clean = (v, max) => String(v ?? "").trim().slice(0, max);

function buildWaLink(lang, id, customer, wilaya, itemsText, total) {
  const msg =
    lang === "ar"
      ? `السلام عليكم ${customer.firstName} 🌿\nهنا رملة ماتشا. شكرًا على طلبك ${id}:\n${itemsText}\nالمجموع: ${fmt(total)} (الدفع عند الاستلام)\nالعنوان: ${customer.address}، ${customer.commune}، ${wilaya.nameAr}\nهل تؤكدين الطلب؟`
      : `Salam ${customer.firstName} 🌿\nIt's Ramla Matcha. Thank you for your order ${id}:\n${itemsText}\nTotal: ${fmt(total)} (cash on delivery)\nAddress: ${customer.address}, ${customer.commune}, ${wilaya.name}\nCan you confirm your order?`;
  return `https://wa.me/${waNumber(customer.phone)}?text=${encodeURIComponent(msg)}`;
}

function resolveOrderItems(rawItems, productsRepo) {
  const requested = new Map();
  for (const it of Array.isArray(rawItems) ? rawItems.slice(0, 20) : []) {
    const id = String(it?.id || "").trim();
    const qty = Math.floor(Number(it?.qty));
    if (id && qty >= 1 && qty <= 50) requested.set(id, (requested.get(id) || 0) + qty);
  }
  const items = [], stockIssues = [];
  for (const [id, qty] of requested) {
    const p = productsRepo.getById(id);
    if (!p) stockIssues.push({ id, available: 0 });
    else if (qty > 50 || (p.stock !== null && p.stock < qty)) stockIssues.push({ id: p.id, available: p.stock ?? 50 });
    else items.push({ id: p.id, name: p.name.en || Object.values(p.name)[0] || p.id, qty, unitPrice: p.price, lineTotal: p.price * qty });
  }
  return { items, stockIssues };
}

export function createApiRouter({ productsRepo, settingsRepo, deliveryRepo, promosRepo, ordersRepo }) {
  const router = express.Router();

  router.get("/healthz", (_req, res) => res.json({ ok: true }));

  router.get("/api/shop", (_req, res) => {
    const s = settingsRepo.getAll();
    res.json({
      currency: s.currency, discountPercent: s.discountPercent,
      instagram: s.instagram, tiktok: s.tiktok, announcements: s.announcements,
      products: productsRepo.list(), wilayas: deliveryRepo.list(), legal: s.legal || {},
    });
  });

  router.post("/api/subscribe", rateLimit(8, 10 * 60 * 1000), async (req, res) => {
    const email = clean(req.body?.email, 255).toLowerCase();
    const lang = req.body?.lang === "ar" ? "ar" : "en";
    if (!EMAIL_RE.test(email) || email.length > 254) return res.status(400).json({ error: "invalid_email" });
    const settings = settingsRepo.getAll();
    promosRepo.subscribe(email, lang);
    try {
      const emailed = await sendMail({ to: email, ...welcomeEmail(lang, email, settings.instagram) });
      res.json({ ok: true, emailed });
    } catch (e) {
      console.error("[subscribe] envoi échoué", e.message);
      res.json({ ok: true, emailed: false });
    }
  });

  router.post("/api/validate-code", rateLimit(30, 10 * 60 * 1000), (req, res) => {
    const check = promosRepo.validateCode(req.body?.code);
    res.json(check.valid ? { valid: true, percent: check.percent } : { valid: false, reason: check.reason });
  });

  router.post("/api/orders", rateLimit(10, 10 * 60 * 1000), async (req, res) => {
    const b = req.body || {}, c = b.customer || {};
    const customer = {
      firstName: clean(c.firstName, 60), lastName: clean(c.lastName, 60),
      phone: normalizePhone(c.phone), email: clean(c.email, 254).toLowerCase(),
      commune: clean(c.commune, 80), address: clean(c.address, 240), notes: clean(c.notes, 500),
    };
    const errors = ["firstName", "lastName", "phone", "commune", "address"].filter((k) => !customer[k]);
    if (customer.email && !EMAIL_RE.test(customer.email)) errors.push("email");

    const wilaya = deliveryRepo.getByCode(b.wilaya);
    if (!wilaya) errors.push("wilaya");
    const deliveryType = b.deliveryType === "desk" ? "desk" : "home";

    const { items, stockIssues } = resolveOrderItems(b.items, productsRepo);
    if (stockIssues.length) return res.status(400).json({ error: "out_of_stock", fields: ["items"], items: stockIssues });
    if (!items.length) errors.push("items");
    if (b.acceptTerms !== true) errors.push("terms");
    if (errors.length) return res.status(400).json({ error: "validation", fields: errors });

    const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
    let discount = 0, promoCode = null;
    if (b.promoCode) {
      const check = promosRepo.validateCode(b.promoCode);
      if (!check.valid) return res.status(400).json({ error: "validation", fields: ["promoCode"] });
      discount = Math.round((subtotal * check.percent) / 100);
      promoCode = check.code;
    }

    const fee = deliveryType === "desk" ? wilaya.deskFee : wilaya.homeFee;
    if (fee == null) return res.status(400).json({ error: "validation", fields: ["deliveryType"] });
    const total = subtotal - discount + fee;
    const lang = b.lang === "ar" ? "ar" : "en";
    const itemsText = items.map((i) => `${i.qty} × ${i.name}`).join(", ");

    const order = ordersRepo.create({
      lang, customer, wilaya: { code: wilaya.code, name: wilaya.name },
      deliveryType, items, subtotal, discount, promoCode, deliveryFee: fee, total,
      buildWhatsappLink: (id) => buildWaLink(lang, id, customer, wilaya, itemsText, total),
    });

    items.forEach((it) => productsRepo.decrementStock(it.id, it.qty));
    if (promoCode) promosRepo.consumeCode(promoCode);
    if (OWNER_EMAIL) {
      sendMail({ to: OWNER_EMAIL, ...ownerOrderEmail(order, wilaya.carrier) }).catch((e) =>
        console.error("[order] mail propriétaire", e.message),
      );
    }
    console.log(`[order] ${order.id} — ${customer.firstName} ${customer.lastName} — ${fmt(total)}`);
    res.json({ ok: true, id: order.id, total });
  });

  const doUnsub = (req, res) => {
    const email = checkUnsub(req.query.e || req.body?.e, req.query.t || req.body?.t);
    if (!email) return res.status(400).json({ error: "invalid_link" });
    if (promosRepo.unsubscribe(email)) console.log("[newsletter] désinscription", email);
    res.json({ ok: true });
  };
  router.post(["/api/unsubscribe", "/unsubscribe"], rateLimit(20, 10 * 60 * 1000), doUnsub);

  return router;
}
