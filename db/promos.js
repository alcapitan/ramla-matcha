import crypto from "node:crypto";
import { tx, parseNullableInt } from "./sqlite.js";

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const generatePromoCode = (prefix = "RAMLA10") =>
  `${prefix}-${[...crypto.randomBytes(5)].map((b) => ALPHABET[b % ALPHABET.length]).join("")}`;

const hydratePromo = (r) =>
  r
    ? {
        code: r.code, percent: r.percent, maxUses: r.max_uses, usesCount: r.uses_count,
        expiresAt: r.expires_at, active: Boolean(r.active),
        subscriberEmail: r.subscriber_email, createdAt: r.created_at,
      }
    : null;

export function createPromosRepository(db) {
  const qGetSub = db.prepare("SELECT * FROM subscribers WHERE email = ?");
  const qUpsertSub = db.prepare(`
    INSERT INTO subscribers (email, lang, unsubscribed_at) VALUES (?, ?, NULL)
    ON CONFLICT(email) DO UPDATE SET lang = excluded.lang, unsubscribed_at = NULL
  `);
  const qUnsub = db.prepare("UPDATE subscribers SET unsubscribed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE email = ? AND unsubscribed_at IS NULL");
  const qSubPromo = db.prepare("SELECT * FROM promo_codes WHERE subscriber_email = ? ORDER BY created_at DESC LIMIT 1");
  const qGetPromo = db.prepare("SELECT * FROM promo_codes WHERE code = ?");
  const qListPromos = db.prepare("SELECT * FROM promo_codes ORDER BY subscriber_email IS NOT NULL ASC, created_at DESC");
  const qUpsertPromo = db.prepare(`
    INSERT INTO promo_codes (code, percent, max_uses, uses_count, expires_at, active, subscriber_email)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(code) DO UPDATE SET
      percent = excluded.percent, max_uses = excluded.max_uses,
      expires_at = excluded.expires_at, active = excluded.active
  `);
  const qConsumePromo = db.prepare("UPDATE promo_codes SET uses_count = uses_count + 1 WHERE code = ? AND active = 1 AND (max_uses IS NULL OR uses_count < max_uses)");
  const qDelPromo = db.prepare("DELETE FROM promo_codes WHERE code = ?");
  const qListSubs = db.prepare(`
    SELECT s.email, s.lang, s.created_at, s.unsubscribed_at, p.code, p.uses_count, p.max_uses
    FROM subscribers s LEFT JOIN promo_codes p ON p.subscriber_email = s.email
    ORDER BY s.created_at DESC
  `);
  const qCountSubs = db.prepare("SELECT COUNT(*) AS count FROM subscribers");

  function subscribe(email, lang, defaultPercent = 0) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanLang = lang === "ar" ? "ar" : "en";
    return tx(db, () => {
      qUpsertSub.run(cleanEmail, cleanLang);
      let promo = null;
      if (defaultPercent > 0) {
        promo = qSubPromo.get(cleanEmail);
        if (!promo) {
          let code = generatePromoCode(`RAMLA${defaultPercent}`);
          while (qGetPromo.get(code)) code = generatePromoCode(`RAMLA${defaultPercent}`);
          qUpsertPromo.run(code, defaultPercent, 1, 0, null, 1, cleanEmail);
          promo = qGetPromo.get(code);
        }
      }
      const alreadyUsed = Boolean(promo && promo.max_uses !== null && promo.uses_count >= promo.max_uses);
      return { email: cleanEmail, lang: cleanLang, code: promo?.code ?? null, alreadyUsed };
    });
  }

  function validateCode(rawCode) {
    const code = String(rawCode || "").trim().toUpperCase();
    const row = code ? qGetPromo.get(code) : null;
    if (!row || !row.active) return { valid: false, reason: "unknown" };
    if (row.expires_at && new Date(row.expires_at).getTime() < Date.now()) return { valid: false, reason: "expired" };
    if (row.max_uses !== null && row.uses_count >= row.max_uses) return { valid: false, reason: "used" };
    return { valid: true, code: row.code, percent: row.percent };
  }

  function upsertPromo(input) {
    const code = String(input.code || "").trim().toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9_-]{1,31}$/.test(code)) throw new Error("invalid_code");
    const percent = Math.floor(Number(input.percent));
    if (!Number.isFinite(percent) || percent < 1 || percent > 100) throw new Error("invalid_percent");
    const maxUses = parseNullableInt(input.maxUses, { min: 1, err: "invalid_max_uses" });
    let expiresAt = null;
    if (input.expiresAt) {
      const d = new Date(input.expiresAt);
      if (Number.isNaN(d.getTime())) throw new Error("invalid_expires_at");
      expiresAt = d.toISOString();
    }
    const active = input.active === false || input.active === 0 ? 0 : 1;
    const existing = qGetPromo.get(code);
    qUpsertPromo.run(code, percent, maxUses, existing?.uses_count ?? 0, expiresAt, active, existing?.subscriber_email ?? null);
    return hydratePromo(qGetPromo.get(code));
  }

  return {
    subscribe,
    unsubscribe: (email) => qUnsub.run(String(email || "").trim().toLowerCase()).changes > 0,
    validateCode,
    consumeCode: (code) => qConsumePromo.run(String(code || "").trim().toUpperCase()).changes > 0,
    listPromos: () => qListPromos.all().map(hydratePromo),
    upsertPromo,
    deletePromo: (code) => qDelPromo.run(String(code || "").trim().toUpperCase()).changes > 0,
    listSubscribers: () =>
      qListSubs.all().map((r) => ({
        email: r.email, lang: r.lang, createdAt: r.created_at, unsubscribedAt: r.unsubscribed_at,
        code: r.code || "", used: Boolean(r.max_uses !== null && r.uses_count >= r.max_uses),
      })),
    countSubscribers: () => qCountSubs.get().count,
    getSubscriber: (email) => qGetSub.get(String(email || "").trim().toLowerCase()) || null,
  };
}
