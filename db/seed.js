import { tx, runMigration } from "./sqlite.js";
import { DEFAULT_PRODUCTS, DEFAULT_PRODUCTS_BY_ID, DEFAULT_SETTINGS } from "./defaults.js";

const PRODUCT_MIGRATIONS = [
  "migration.matcha_duo_v1",
  "migration.glow_up_v1",
  "migration.glow_up_gallery_v1",
  "migration.glow_up_box_gallery_v1",
];

export function seedProductsFromLegacy(db, legacyProducts) {
  const source = Array.isArray(legacyProducts) && legacyProducts.length ? legacyProducts : DEFAULT_PRODUCTS;
  const { count } = db.prepare("SELECT COUNT(*) AS count FROM products").get();

  const insProd = db.prepare(`
    INSERT INTO products (id, category, price, compare_at_price, stock, active, featured, badge, weight_grams, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insTr = db.prepare(
    "INSERT INTO product_translations (product_id, lang, name, short_description, description) VALUES (?, ?, ?, ?, ?)",
  );
  const insImg = db.prepare(
    "INSERT INTO product_images (product_id, url, alt, position) VALUES (?, ?, ?, ?)",
  );
  const hasProd = db.prepare("SELECT 1 FROM products WHERE id = ?");

  const insertEntry = (p, sortOrder) => {
    const def = DEFAULT_PRODUCTS_BY_ID.get(p.id) || {};
    const category = p.category || def.category || (p.id.startsWith("matcha") ? "matcha" : "accessory");
    const active = (p.active ?? def.active ?? true) ? 1 : 0;
    insProd.run(
      p.id, category, Number(p.price) || 0, p.compareAtPrice ?? def.compareAtPrice ?? null,
      null, active, (p.featured ?? def.featured) ? 1 : 0, p.badge ?? def.badge ?? null,
      p.weightGrams ?? def.weightGrams ?? null, sortOrder,
    );
    const names = p.name || {};
    const shortDesc = p.shortDescription || def.shortDescription || {};
    const desc = p.description || def.description || {};
    for (const lang of new Set([...Object.keys(names), ...Object.keys(shortDesc)])) {
      insTr.run(p.id, lang, names[lang] || names.en || p.id, shortDesc[lang] || "", desc[lang] || shortDesc[lang] || "");
    }
    const gallery = Array.isArray(p.gallery) && p.gallery.length ? p.gallery : p.image ? [p.image] : [];
    gallery.forEach((url, pos) => insImg.run(p.id, url, names.en || p.id, pos));
  };

  if (count === 0 && source.length) {
    return tx(db, () => {
      source.forEach((p, i) => insertEntry(p, i));
      const mark = db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES (?, '1')");
      PRODUCT_MIGRATIONS.forEach((k) => mark.run(k));
      return source.length;
    });
  }

  let added = 0;
  added += runMigration(db, "migration.matcha_duo_v1", () => {
    const def = DEFAULT_PRODUCTS_BY_ID.get("matcha-duo");
    if (hasProd.get("matcha-duo") || !def) return 0;
    db.prepare("UPDATE products SET sort_order = 2 WHERE id = 'whisk' AND sort_order <= 1").run();
    insertEntry(def, 1);
    return 1;
  });

  added += runMigration(db, "migration.glow_up_v1", () => {
    let next = Number(db.prepare("SELECT COALESCE(MAX(sort_order), -1) AS m FROM products").get().m) + 1;
    let n = 0;
    for (const id of ["glow-up-planner", "glow-up-box"]) {
      const def = DEFAULT_PRODUCTS_BY_ID.get(id);
      if (!hasProd.get(id) && def) { insertEntry(def, next++); n++; }
    }
    return n;
  });

  runMigration(db, "migration.glow_up_gallery_v1", () => {
    const def = DEFAULT_PRODUCTS_BY_ID.get("glow-up-planner");
    if (!hasProd.get("glow-up-planner") || !def?.gallery) return;
    const existing = new Set(
      db.prepare("SELECT url FROM product_images WHERE product_id = 'glow-up-planner'").all().map((r) => r.url),
    );
    let pos = Number(db.prepare("SELECT COALESCE(MAX(position), -1) AS m FROM product_images WHERE product_id = 'glow-up-planner'").get().m) + 1;
    for (const url of def.gallery) {
      if (!existing.has(url)) insImg.run("glow-up-planner", url, def.name?.en || "glow-up-planner", pos++);
    }
  });

  runMigration(db, "migration.glow_up_box_gallery_v1", () => {
    const def = DEFAULT_PRODUCTS_BY_ID.get("glow-up-box");
    if (!hasProd.get("glow-up-box") || !def?.gallery) return;
    db.prepare("DELETE FROM product_images WHERE product_id = 'glow-up-box'").run();
    def.gallery.forEach((url, pos) => insImg.run("glow-up-box", url, def.name?.en || "glow-up-box", pos));
  });

  return added;
}

export function seedDeliveryRates(db, wilayas = [], cfg = {}, carrier = "RedEx") {
  const { count } = db.prepare("SELECT COUNT(*) AS count FROM delivery_rates").get();
  if (count > 0 || !Array.isArray(wilayas) || !wilayas.length) return 0;

  const defHome = Number(cfg.home ?? 750);
  const defDesk = cfg.desk === null ? null : Number(cfg.desk ?? 450);
  const overrides = cfg.overrides || {};
  const ins = db.prepare(
    "INSERT INTO delivery_rates (wilaya_code, name, name_ar, home_fee, desk_fee, carrier, active) VALUES (?, ?, ?, ?, ?, ?, 1)",
  );

  return tx(db, () => {
    for (const w of wilayas) {
      const ov = overrides[String(w.code)];
      const home = ov && "home" in ov ? ov.home : defHome;
      const desk = ov && "desk" in ov ? ov.desk : defDesk;
      ins.run(w.code, w.name, w.nameAr, home, desk, carrier);
    }
    return wilayas.length;
  });
}

export function seedSettings(db, shopConfig = {}) {
  const { count } = db.prepare("SELECT COUNT(*) AS count FROM settings").get();
  if (count === 0) {
    const initial = {
      currency: shopConfig.currency || DEFAULT_SETTINGS.currency,
      discountPercent: Number(shopConfig.discountPercent) || DEFAULT_SETTINGS.discountPercent,
      instagram: shopConfig.instagram || DEFAULT_SETTINGS.instagram,
      tiktok: shopConfig.tiktok || DEFAULT_SETTINGS.tiktok,
      announcements: Array.isArray(shopConfig.announcements) ? shopConfig.announcements : DEFAULT_SETTINGS.announcements,
      legal: { ...DEFAULT_SETTINGS.legal, ...(shopConfig.legal || {}) },
    };
    const ins = db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)");
    return tx(db, () => {
      for (const [k, v] of Object.entries(initial)) ins.run(k, JSON.stringify(v));
      ins.run("migration.disable_default_cod_banner_v1", "1");
      return Object.keys(initial).length;
    });
  }

  runMigration(db, "migration.disable_default_cod_banner_v1", () => {
    const row = db.prepare("SELECT value FROM settings WHERE key = 'announcements'").get();
    if (!row) return;
    const list = JSON.parse(row.value);
    if (!Array.isArray(list)) return;
    const updated = list.map((b) => (b?.id === "default-cod" ? { ...b, active: false } : b));
    db.prepare("UPDATE settings SET value = ? WHERE key = 'announcements'").run(JSON.stringify(updated));
  });
  return 0;
}

export function seedSubscribersAndPromos(db, legacy = {}, defaultPercent = 10) {
  const { count } = db.prepare("SELECT COUNT(*) AS count FROM subscribers").get();
  const entries = legacy && typeof legacy === "object" ? Object.entries(legacy) : [];
  if (count > 0 || !entries.length) return 0;

  const insSub = db.prepare("INSERT OR IGNORE INTO subscribers (email, lang, created_at, unsubscribed_at) VALUES (?, ?, ?, ?)");
  const insPromo = db.prepare(
    "INSERT OR IGNORE INTO promo_codes (code, percent, max_uses, uses_count, active, subscriber_email, created_at) VALUES (?, ?, 1, ?, 1, ?, ?)",
  );

  return tx(db, () => {
    for (const [email, s] of entries) {
      const clean = String(email).trim().toLowerCase();
      if (!clean) continue;
      const at = s.createdAt || new Date().toISOString();
      insSub.run(clean, s.lang === "ar" ? "ar" : "en", at, s.unsubscribedAt || null);
      if (s.code) insPromo.run(String(s.code).trim().toUpperCase(), defaultPercent, s.usedBy ? 1 : 0, clean, at);
    }
    return entries.length;
  });
}

export function seedOrders(db, legacy) {
  const { count } = db.prepare("SELECT COUNT(*) AS count FROM orders").get();
  const list = Array.isArray(legacy?.list) ? legacy.list : [];
  if (count > 0 || !list.length) return 0;

  const insOrder = db.prepare(`
    INSERT OR IGNORE INTO orders (
      seq, id, status, lang, first_name, last_name, phone, email, commune, address, notes,
      wilaya_code, wilaya_name, delivery_type, subtotal, discount, promo_code,
      delivery_fee, total, whatsapp_link, terms_accepted_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insItem = db.prepare(
    "INSERT INTO order_items (order_id, product_id, product_name, qty, unit_price, line_total) VALUES (?, ?, ?, ?, ?, ?)",
  );

  const ordered = [...list].reverse();
  return tx(db, () => {
    ordered.forEach((o, idx) => {
      const m = String(o.id || "").match(/(\d+)$/);
      const now = new Date().toISOString();
      insOrder.run(
        m ? Number(m[1]) : idx + 1, o.id, o.status || "new", o.lang === "ar" ? "ar" : "en",
        o.customer?.firstName || "", o.customer?.lastName || "", o.customer?.phone || "",
        o.customer?.email || "", o.customer?.commune || "", o.customer?.address || "", o.customer?.notes || "",
        Number(o.wilaya?.code) || 16, o.wilaya?.name || "", o.deliveryType === "desk" ? "desk" : "home",
        Number(o.subtotal) || 0, Number(o.discount) || 0, o.promoCode || null,
        Number(o.deliveryFee) || 0, Number(o.total) || 0, o.whatsappLink || "",
        o.termsAcceptedAt || o.createdAt || now, o.createdAt || now, o.updatedAt || null,
      );
      for (const it of Array.isArray(o.items) ? o.items : []) {
        insItem.run(o.id, it.id || "unknown", it.name || it.id || "item", Number(it.qty) || 1, Number(it.unitPrice) || 0, Number(it.lineTotal) || 0);
      }
    });
    return ordered.length;
  });
}
