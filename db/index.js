"use strict";
/**
 * Connexion SQLite (module natif node:sqlite de Node.js 26).
 * - Mode WAL + clés étrangères activées.
 * - Initialisation automatique du schéma + migration idempotente des fichiers legacy
 *   (config/shop.json, wilayas.js, data/orders.json, data/subscribers.json).
 */
const { DatabaseSync } = require("node:sqlite");
const fs = require("fs");
const path = require("path");

const SCHEMA_SQL = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");

const LEGACY_METADATA = {
  "matcha-30g": {
    category: "matcha",
    featured: true,
    badge: "bestseller",
    weightGrams: 30,
    shortDescription: {
      en: "Ceremonial grade matcha in our signature stainless steel tin. Vibrant, smooth, lab-tested in Europe.",
      ar: "ماتشا سيريمونيال في علبتنا المميّزة من الفولاذ المقاوم للصدأ. زاهية، ناعمة، ومُختبَرة في أوروبا.",
    },
    description: {
      en: "A bright green, naturally smooth matcha with a gentle sweetness and no bitterness. Whisk it with hot water, or make it an iced latte. One tin makes about 10 servings.",
      ar: "ماتشا بلون أخضر زاهٍ، ناعمة بطبيعتها مع حلاوة خفيفة ودون مرارة. اخفقيها مع الماء الساخن أو حضّريها لاتيه مثلّج. تكفي العلبة لحوالي 10 أكواب.",
    },
  },
  "matcha-duo": {
    category: "matcha",
    featured: true,
    badge: "new",
    weightGrams: 60,
    compareAtPrice: 8800,
    shortDescription: {
      en: "Twice the matcha, for those who can't go a day without it 💚",
      ar: "ضعف الماتشا، لمن لا يستطيع أن يمرّ يومه بدونها 💚",
    },
    description: {
      en: "Two tins of Ramla ceremonial grade matcha, lab-tested in Europe, in our stainless steel tins that protect it from light and air. Perfect if you drink matcha every day, or to share one with someone you love.",
      ar: "علبتان من ماتشا رملة لعشاق الماتشا، مختبرة في مخابر أوروبية، في علبنا من الفولاذ المقاوم للصدأ التي تحميها من الضوء والهواء. مثالية إذا كنتِ تشربين الماتشا كل يوم، أو لتهدي واحدة لشخص تحبّينه.",
    },
  },
  whisk: {
    category: "accessory",
    featured: true,
    badge: "essential",
    weightGrams: null,
    shortDescription: {
      en: "Handcrafted bamboo chasen with 100 fine prongs, for a silky, frothy matcha every time.",
      ar: "مخفقة تشاسن مصنوعة يدويًا من الخيزران بمئة سنّ رفيع، لماتشا حريرية برغوة مثالية في كل مرة.",
    },
    description: {
      en: "Handcrafted bamboo chasen with 100 fine prongs, for a silky, frothy matcha every time.",
      ar: "مخفقة تشاسن مصنوعة يدويًا من الخيزران بمئة سنّ رفيع، لماتشا حريرية برغوة مثالية في كل مرة.",
    },
  },
};

const DEFAULT_PRODUCTS = [
  {
    id: "matcha-30g",
    price: 3900,
    image: "/img/tin.jpg",
    gallery: [
      "/img/tin.jpg",
      "/img/hands-tins.webp",
      "/img/tins-stone.jpg",
      "/img/matcha-iced.webp",
      "/img/matcha-hot.webp",
      "/img/powder.webp",
    ],
    name: {
      en: "Ceremonial Matcha — 30g",
      ar: "ماتشا سيريمونيال — 30 غ",
    },
  },
  {
    id: "matcha-duo",
    price: 7400,
    compareAtPrice: 8800,
    image: "/img/matcha-duo.jpg",
    gallery: [
      "/img/matcha-duo.jpg",
      "/img/tins-stone.jpg",
      "/img/matcha-iced.webp",
      "/img/matcha-hot.webp",
      "/img/powder.webp",
    ],
    name: {
      en: "Matcha Duo · 2 × 30g",
      ar: "ماتشا ديو · 2 × 30 غ",
    },
  },
  {
    id: "whisk",
    price: 1800,
    image: "/img/whisk.jpg",
    name: {
      en: "Bamboo Whisk (Chasen)",
      ar: "مخفقة الخيزران (تشاسن)",
    },
  },
];

const DEFAULT_SETTINGS = {
  currency: "DZD",
  discountPercent: 10,
  instagram: "ramla.matchadz",
  tiktok: "ramla.matchadz",
  announcements: [
    {
      id: "default-cod",
      active: true,
      level: "normal",
      en: "Cash on delivery · 58 wilayas",
      ar: "الدفع عند الاستلام · 58 ولاية",
    },
  ],
  legal: {
    brand: "Ramla رملة Matcha",
    ownerName: "Isra MARREF",
    status: "Auto-entrepreneur (Algérie)",
    registrationNumber: "110408300742526398",
    nif: "110040117074250003",
    address: "Batna (05), Algérie",
    phone: "+33 6 50 35 84 72",
    whatsapp: "+33 6 50 35 84 72",
    email: "contact@ramla-matcha.com",
    domain: "ramla-matcha.com",
    hostName: "Hetzner Online GmbH",
    hostAddress: "Industriestr. 25, 91710 Gunzenhausen, Germany",
    carrier: "RedEx",
    deliveryDays: "1 - 4",
    lastUpdated: "2026-11-01",
  },
};

function openDatabase(dbPath) {
  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
  `);
  db.exec(SCHEMA_SQL);
  return db;
}

function seedProductsFromLegacy(db, legacyProducts) {
  const source =
    Array.isArray(legacyProducts) && legacyProducts.length
      ? legacyProducts
      : DEFAULT_PRODUCTS;
  const { count } = db.prepare("SELECT COUNT(*) AS count FROM products").get();

  const insertProduct = db.prepare(`
    INSERT INTO products (
      id, category, price, compare_at_price, stock, active, featured, badge, weight_grams, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertTranslation = db.prepare(`
    INSERT INTO product_translations (product_id, lang, name, short_description, description)
    VALUES (?, ?, ?, ?, ?)
  `);
  const insertImage = db.prepare(`
    INSERT INTO product_images (product_id, url, alt, position)
    VALUES (?, ?, ?, ?)
  `);

  function insertEntry(p, sortOrder) {
    const meta = LEGACY_METADATA[p.id] || {};
    const category =
      meta.category || (p.id.startsWith("matcha") ? "matcha" : "accessory");
    insertProduct.run(
      p.id,
      category,
      Number(p.price) || 0,
      meta.compareAtPrice ?? p.compareAtPrice ?? null,
      null,
      1,
      meta.featured ? 1 : 0,
      meta.badge || null,
      meta.weightGrams ?? null,
      sortOrder,
    );

    const names = p.name || {};
    const langs = new Set([
      ...Object.keys(names),
      ...Object.keys(meta.shortDescription || {}),
    ]);
    for (const lang of langs) {
      insertTranslation.run(
        p.id,
        lang,
        names[lang] || names.en || p.id,
        meta.shortDescription?.[lang] || "",
        meta.description?.[lang] || meta.shortDescription?.[lang] || "",
      );
    }

    const gallery =
      Array.isArray(p.gallery) && p.gallery.length
        ? p.gallery
        : p.image
          ? [p.image]
          : [];
    gallery.forEach((url, pos) => {
      insertImage.run(p.id, url, names.en || p.id, pos);
    });
  }

  const markDuoMigrated = db.prepare(
    "INSERT OR IGNORE INTO settings (key, value) VALUES ('migration.matcha_duo_v1', '1')",
  );

  if (count === 0 && source.length) {
    db.exec("BEGIN");
    try {
      source.forEach((p, index) => insertEntry(p, index));
      markDuoMigrated.run();
      db.exec("COMMIT");
      return source.length;
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }

  // Migration idempotente pour les bases existantes : ajoute matcha-duo une seule fois.
  const migrated = db
    .prepare("SELECT 1 FROM settings WHERE key = 'migration.matcha_duo_v1'")
    .get();
  if (!migrated) {
    const duoExists = db
      .prepare("SELECT 1 FROM products WHERE id = 'matcha-duo'")
      .get();
    const duoDef = DEFAULT_PRODUCTS.find((p) => p.id === "matcha-duo");
    db.exec("BEGIN");
    try {
      if (!duoExists && duoDef) {
        db.prepare(
          "UPDATE products SET sort_order = 2 WHERE id = 'whisk' AND sort_order <= 1",
        ).run();
        insertEntry(duoDef, 1);
      }
      markDuoMigrated.run();
      db.exec("COMMIT");
      return !duoExists && duoDef ? 1 : 0;
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }

  return 0;
}

function seedDeliveryRates(db, wilayas = [], deliveryConfig = {}, carrier = "RedEx") {
  const { count } = db.prepare("SELECT COUNT(*) AS count FROM delivery_rates").get();
  if (count > 0 || !Array.isArray(wilayas) || !wilayas.length) return 0;

  const defaultHome = Number(deliveryConfig.home ?? 750);
  const defaultDesk =
    deliveryConfig.desk === null ? null : Number(deliveryConfig.desk ?? 450);
  const overrides = deliveryConfig.overrides || {};

  const insert = db.prepare(`
    INSERT INTO delivery_rates (wilaya_code, name, name_ar, home_fee, desk_fee, carrier, active)
    VALUES (?, ?, ?, ?, ?, ?, 1)
  `);

  db.exec("BEGIN");
  try {
    for (const w of wilayas) {
      const ov = overrides[String(w.code)];
      const home =
        ov && Object.prototype.hasOwnProperty.call(ov, "home")
          ? ov.home
          : defaultHome;
      const desk =
        ov && Object.prototype.hasOwnProperty.call(ov, "desk")
          ? ov.desk
          : defaultDesk;
      insert.run(w.code, w.name, w.nameAr, home, desk, carrier);
    }
    db.exec("COMMIT");
    return wilayas.length;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

function seedSettings(db, shopConfig = {}) {
  const { count } = db.prepare("SELECT COUNT(*) AS count FROM settings").get();
  if (count > 0) return 0;

  const initial = {
    currency: shopConfig.currency || DEFAULT_SETTINGS.currency,
    discountPercent:
      Number(shopConfig.discountPercent) || DEFAULT_SETTINGS.discountPercent,
    instagram: shopConfig.instagram || DEFAULT_SETTINGS.instagram,
    tiktok: shopConfig.tiktok || DEFAULT_SETTINGS.tiktok,
    announcements: Array.isArray(shopConfig.announcements)
      ? shopConfig.announcements
      : DEFAULT_SETTINGS.announcements,
    legal: { ...DEFAULT_SETTINGS.legal, ...(shopConfig.legal || {}) },
  };

  const insert = db.prepare(
    "INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)",
  );
  db.exec("BEGIN");
  try {
    for (const [k, v] of Object.entries(initial)) {
      insert.run(k, JSON.stringify(v));
    }
    db.exec("COMMIT");
    return Object.keys(initial).length;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

function seedSubscribersAndPromos(db, legacySubscribers = {}, defaultPercent = 10) {
  const { count } = db.prepare("SELECT COUNT(*) AS count FROM subscribers").get();
  if (count > 0 || !legacySubscribers || typeof legacySubscribers !== "object") {
    return 0;
  }
  const entries = Object.entries(legacySubscribers);
  if (!entries.length) return 0;

  const insSub = db.prepare(`
    INSERT OR IGNORE INTO subscribers (email, lang, created_at, unsubscribed_at)
    VALUES (?, ?, ?, ?)
  `);
  const insPromo = db.prepare(`
    INSERT OR IGNORE INTO promo_codes (code, percent, max_uses, uses_count, active, subscriber_email, created_at)
    VALUES (?, ?, 1, ?, 1, ?, ?)
  `);

  db.exec("BEGIN");
  try {
    for (const [email, s] of entries) {
      const cleanEmail = String(email).trim().toLowerCase();
      if (!cleanEmail) continue;
      const createdAt = s.createdAt || new Date().toISOString();
      insSub.run(cleanEmail, s.lang === "ar" ? "ar" : "en", createdAt, s.unsubscribedAt || null);
      if (s.code) {
        insPromo.run(
          String(s.code).trim().toUpperCase(),
          defaultPercent,
          s.usedBy ? 1 : 0,
          cleanEmail,
          createdAt,
        );
      }
    }
    db.exec("COMMIT");
    return entries.length;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

function seedOrders(db, legacyOrders) {
  const { count } = db.prepare("SELECT COUNT(*) AS count FROM orders").get();
  const list = Array.isArray(legacyOrders?.list) ? legacyOrders.list : [];
  if (count > 0 || !list.length) return 0;

  const insOrder = db.prepare(`
    INSERT OR IGNORE INTO orders (
      seq, id, status, lang, first_name, last_name, phone, email, commune, address, notes,
      wilaya_code, wilaya_name, delivery_type, subtotal, discount, promo_code,
      delivery_fee, total, whatsapp_link, terms_accepted_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insItem = db.prepare(`
    INSERT INTO order_items (order_id, product_id, product_name, qty, unit_price, line_total)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  // Insère dans l'ordre chronologique (le plus ancien d'abord)
  const ordered = [...list].reverse();
  db.exec("BEGIN");
  try {
    ordered.forEach((o, idx) => {
      const match = String(o.id || "").match(/(\d+)$/);
      const seq = match ? Number(match[1]) : idx + 1;
      insOrder.run(
        seq,
        o.id,
        o.status || "new",
        o.lang === "ar" ? "ar" : "en",
        o.customer?.firstName || "",
        o.customer?.lastName || "",
        o.customer?.phone || "",
        o.customer?.email || "",
        o.customer?.commune || "",
        o.customer?.address || "",
        o.customer?.notes || "",
        Number(o.wilaya?.code) || 16,
        o.wilaya?.name || "",
        o.deliveryType === "desk" ? "desk" : "home",
        Number(o.subtotal) || 0,
        Number(o.discount) || 0,
        o.promoCode || null,
        Number(o.deliveryFee) || 0,
        Number(o.total) || 0,
        o.whatsappLink || "",
        o.termsAcceptedAt || o.createdAt || new Date().toISOString(),
        o.createdAt || new Date().toISOString(),
        o.updatedAt || null,
      );
      for (const it of Array.isArray(o.items) ? o.items : []) {
        insItem.run(
          o.id,
          it.id || "unknown",
          it.name || it.id || "item",
          Number(it.qty) || 1,
          Number(it.unitPrice) || 0,
          Number(it.lineTotal) || 0,
        );
      }
    });
    db.exec("COMMIT");
    return ordered.length;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

module.exports = {
  openDatabase,
  seedProductsFromLegacy,
  seedDeliveryRates,
  seedSettings,
  seedSubscribersAndPromos,
  seedOrders,
  DEFAULT_PRODUCTS,
  DEFAULT_SETTINGS,
};
