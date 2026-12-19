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
  "glow-up-planner": {
    category: "accessory",
    featured: true,
    badge: "new",
    weightGrams: null,
    shortDescription: {
      en: "Your 90 days start now. A guided 90-day planner for your vision, goals, prayers, habits, mood and water.",
      ar: "أيامك الـ90 تبدأ الآن. مخطط 90 يوم لرؤيتك، أهدافك، صلواتك، عاداتك، مزاجك وشرب الماء.",
    },
    description: {
      en: "Your 90 days start now. A guided planner for that girl: set your vision, your 3 goals and 5 habits, then plan every day with your prayers, to-do list, habit tracker, mood and water. Each day brings a small tip to learn something new.",
      ar: "أيامك الـ90 تبدأ الآن. مخطط يرافقك خطوة بخطوة: حددي رؤيتك، 3 أهداف و5 عادات، ثم نظمي كل يوم صلواتك، مهامك، عاداتك، مزاجك وشرب الماء. وكل يوم معلومة صغيرة جديدة.",
    },
  },
  "glow-up-box": {
    category: "bundle",
    featured: true,
    badge: "new",
    weightGrams: null,
    compareAtPrice: 7900,
    shortDescription: {
      en: "The Glow Up Planner and a tin of Ramla ceremonial matcha, together in one gift box.",
      ar: "مخطط Glow Up وعلبة ماتشا رملة سيرومونيال، معًا في علبة هدية واحدة.",
    },
    description: {
      en: "Start every morning with your matcha and plan your day. The Glow Up Planner and a tin of Ramla ceremonial matcha, together in one gift box.",
      ar: "ابدئي صباحك بالماتشا وخططي ليومك. مخطط Glow Up وعلبة ماتشا رملة سيرومونيال، معًا في علبة هدية واحدة.",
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
  {
    id: "glow-up-planner",
    price: 3500,
    image: "/img/glow-up-planner-box.jpg",
    gallery: [
      "/img/glow-up-planner-box.jpg",
      "/img/glow-up-planner-hand.jpg",
      "/img/glow-up-planner-vision.jpg",
      "/img/glow-up-planner-daily.jpg",
      "/img/glow-up-planner-tracker.jpg",
      "/img/glow-up-planner-ramadan.jpg",
    ],
    name: {
      en: "Ramla Glow Up – The 90-Day Planner",
      ar: "مخطط رملة Glow Up – 90 يوم",
    },
  },
  {
    id: "glow-up-box",
    price: 7000,
    compareAtPrice: 7900,
    image: "/img/glow-up-box.jpg",
    gallery: [
      "/img/glow-up-box.jpg",
      "/img/glow-up-box-video.mp4",
      "/img/glow-up-box-contents.jpg",
      "/img/glow-up-box-ritual.jpg",
      "/img/glow-up-planner-vision.jpg",
    ],
    name: {
      en: "The Glow Up Box – Matcha + Planner",
      ar: "علبة Glow Up – ماتشا + مخطط",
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
      active: false,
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
  const markGlowUpMigrated = db.prepare(
    "INSERT OR IGNORE INTO settings (key, value) VALUES ('migration.glow_up_v1', '1')",
  );
  const markGlowUpGalleryMigrated = db.prepare(
    "INSERT OR IGNORE INTO settings (key, value) VALUES ('migration.glow_up_gallery_v1', '1')",
  );
  const markGlowUpBoxGalleryMigrated = db.prepare(
    "INSERT OR IGNORE INTO settings (key, value) VALUES ('migration.glow_up_box_gallery_v1', '1')",
  );

  if (count === 0 && source.length) {
    db.exec("BEGIN");
    try {
      source.forEach((p, index) => insertEntry(p, index));
      markDuoMigrated.run();
      markGlowUpMigrated.run();
      markGlowUpGalleryMigrated.run();
      markGlowUpBoxGalleryMigrated.run();
      db.exec("COMMIT");
      return source.length;
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }

  let added = 0;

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
        added += 1;
      }
      markDuoMigrated.run();
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }

  // Migration idempotente pour les bases existantes : ajoute glow-up-planner et glow-up-box une seule fois.
  const glowUpMigrated = db
    .prepare("SELECT 1 FROM settings WHERE key = 'migration.glow_up_v1'")
    .get();
  if (!glowUpMigrated) {
    const glowUpIds = ["glow-up-planner", "glow-up-box"];
    const checkExists = db.prepare("SELECT 1 FROM products WHERE id = ?");
    const { maxOrder } = db
      .prepare("SELECT COALESCE(MAX(sort_order), -1) AS maxOrder FROM products")
      .get();
    let nextOrder = Number(maxOrder) + 1;

    db.exec("BEGIN");
    try {
      for (const id of glowUpIds) {
        const exists = checkExists.get(id);
        const def = DEFAULT_PRODUCTS.find((p) => p.id === id);
        if (!exists && def) {
          insertEntry(def, nextOrder++);
          added += 1;
        }
      }
      markGlowUpMigrated.run();
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }

  // Migration idempotente pour les bases existantes : ajoute les pages intérieures de glow-up-planner.
  const glowUpGalleryMigrated = db
    .prepare("SELECT 1 FROM settings WHERE key = 'migration.glow_up_gallery_v1'")
    .get();
  if (!glowUpGalleryMigrated) {
    const plannerDef = DEFAULT_PRODUCTS.find((p) => p.id === "glow-up-planner");
    const plannerExists = db
      .prepare("SELECT 1 FROM products WHERE id = 'glow-up-planner'")
      .get();
    db.exec("BEGIN");
    try {
      if (plannerExists && plannerDef && Array.isArray(plannerDef.gallery)) {
        const existingUrls = new Set(
          db
            .prepare("SELECT url FROM product_images WHERE product_id = 'glow-up-planner'")
            .all()
            .map((r) => r.url),
        );
        const { maxPos } = db
          .prepare(
            "SELECT COALESCE(MAX(position), -1) AS maxPos FROM product_images WHERE product_id = 'glow-up-planner'",
          )
          .get();
        let nextPos = Number(maxPos) + 1;
        for (const url of plannerDef.gallery) {
          if (!existingUrls.has(url)) {
            insertImage.run(
              "glow-up-planner",
              url,
              plannerDef.name?.en || "glow-up-planner",
              nextPos++,
            );
          }
        }
      }
      markGlowUpGalleryMigrated.run();
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }

  // Migration idempotente pour les bases existantes : met à jour la galerie de glow-up-box.
  const glowUpBoxGalleryMigrated = db
    .prepare("SELECT 1 FROM settings WHERE key = 'migration.glow_up_box_gallery_v1'")
    .get();
  if (!glowUpBoxGalleryMigrated) {
    const boxDef = DEFAULT_PRODUCTS.find((p) => p.id === "glow-up-box");
    const boxExists = db
      .prepare("SELECT 1 FROM products WHERE id = 'glow-up-box'")
      .get();
    db.exec("BEGIN");
    try {
      if (boxExists && boxDef && Array.isArray(boxDef.gallery)) {
        db.prepare("DELETE FROM product_images WHERE product_id = 'glow-up-box'").run();
        boxDef.gallery.forEach((url, pos) => {
          insertImage.run(
            "glow-up-box",
            url,
            boxDef.name?.en || "glow-up-box",
            pos,
          );
        });
      }
      markGlowUpBoxGalleryMigrated.run();
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }

  return added;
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
  const markBannerMigrated = db.prepare(
    "INSERT OR IGNORE INTO settings (key, value) VALUES ('migration.disable_default_cod_banner_v1', '1')",
  );

  if (count === 0) {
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
      markBannerMigrated.run();
      db.exec("COMMIT");
      return Object.keys(initial).length;
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }

  // Migration idempotente : désactive le bandeau par défaut "Cash on delivery · 58 wilayas".
  const bannerMigrated = db
    .prepare("SELECT 1 FROM settings WHERE key = 'migration.disable_default_cod_banner_v1'")
    .get();
  if (!bannerMigrated) {
    db.exec("BEGIN");
    try {
      const row = db
        .prepare("SELECT value FROM settings WHERE key = 'announcements'")
        .get();
      if (row) {
        const list = JSON.parse(row.value);
        if (Array.isArray(list)) {
          const updated = list.map((b) =>
            b && b.id === "default-cod" ? { ...b, active: false } : b,
          );
          db.prepare("UPDATE settings SET value = ? WHERE key = 'announcements'").run(
            JSON.stringify(updated),
          );
        }
      }
      markBannerMigrated.run();
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }
  return 0;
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
