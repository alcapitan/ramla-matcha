"use strict";
/**
 * Repository SQLite pour le catalogue produits.
 * Centralise : prix, prix barré, stock, activation/désactivation, catégorie,
 * ordre d'affichage, badge, traductions multi-langues et galerie d'images.
 */

const VALID_CATEGORIES = new Set(["matcha", "accessory", "bundle"]);
const VALID_BADGES = new Set(["bestseller", "essential", "new"]);

function createProductRepository(db) {
  const qListAll = db.prepare(`
    SELECT * FROM products
    ORDER BY sort_order ASC, id ASC
  `);
  const qListActive = db.prepare(`
    SELECT * FROM products
    WHERE active = 1
    ORDER BY sort_order ASC, id ASC
  `);
  const qGetById = db.prepare("SELECT * FROM products WHERE id = ?");
  const qTranslations = db.prepare(
    "SELECT lang, name, short_description, description FROM product_translations WHERE product_id = ?",
  );
  const qImages = db.prepare(
    "SELECT url, alt, position FROM product_images WHERE product_id = ? ORDER BY position ASC, id ASC",
  );

  const qUpsertProduct = db.prepare(`
    INSERT INTO products (
      id, category, price, compare_at_price, stock, active, featured, badge, weight_grams, sort_order, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    ON CONFLICT(id) DO UPDATE SET
      category         = excluded.category,
      price            = excluded.price,
      compare_at_price = excluded.compare_at_price,
      stock            = excluded.stock,
      active           = excluded.active,
      featured         = excluded.featured,
      badge            = excluded.badge,
      weight_grams     = excluded.weight_grams,
      sort_order       = excluded.sort_order,
      updated_at       = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  `);
  const qDeleteTranslations = db.prepare(
    "DELETE FROM product_translations WHERE product_id = ?",
  );
  const qInsertTranslation = db.prepare(`
    INSERT INTO product_translations (product_id, lang, name, short_description, description)
    VALUES (?, ?, ?, ?, ?)
  `);
  const qDeleteImages = db.prepare(
    "DELETE FROM product_images WHERE product_id = ?",
  );
  const qInsertImage = db.prepare(`
    INSERT INTO product_images (product_id, url, alt, position)
    VALUES (?, ?, ?, ?)
  `);
  const qSetActive = db.prepare(`
    UPDATE products
    SET active = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE id = ?
  `);
  const qDecrementStock = db.prepare(`
    UPDATE products
    SET stock = stock - ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE id = ? AND stock IS NOT NULL AND stock >= ?
  `);
  const qDeleteProduct = db.prepare("DELETE FROM products WHERE id = ?");

  function hydrate(row) {
    if (!row) return null;
    const translations = qTranslations.all(row.id);
    const images = qImages.all(row.id);

    const name = {};
    const shortDescription = {};
    const description = {};
    for (const tr of translations) {
      name[tr.lang] = tr.name;
      shortDescription[tr.lang] = tr.short_description;
      description[tr.lang] = tr.description;
    }

    const gallery = images.map((im) => im.url);
    return {
      id: row.id,
      category: row.category,
      price: row.price,
      compareAtPrice: row.compare_at_price,
      stock: row.stock,
      inStock: row.stock === null || row.stock > 0,
      active: Boolean(row.active),
      featured: Boolean(row.featured),
      badge: row.badge,
      weightGrams: row.weight_grams,
      sortOrder: row.sort_order,
      image: gallery[0] || "",
      gallery,
      name,
      shortDescription,
      description,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  function list({ includeInactive = false, category = null } = {}) {
    const rows = (includeInactive ? qListAll : qListActive).all();
    const filtered = category
      ? rows.filter((r) => r.category === category)
      : rows;
    return filtered.map(hydrate);
  }

  function getById(id, { includeInactive = false } = {}) {
    const row = qGetById.get(String(id || ""));
    if (!row) return null;
    if (!includeInactive && !row.active) return null;
    return hydrate(row);
  }

  function upsert(input) {
    const id = String(input.id || "")
      .trim()
      .toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(id)) {
      throw new Error("invalid_product_id");
    }

    const category = input.category || "accessory";
    if (!VALID_CATEGORIES.has(category)) {
      throw new Error("invalid_category");
    }

    const price = Math.round(Number(input.price));
    if (!Number.isFinite(price) || price < 0) {
      throw new Error("invalid_price");
    }

    const compareAtPrice =
      input.compareAtPrice == null || input.compareAtPrice === ""
        ? null
        : Math.round(Number(input.compareAtPrice));
    if (
      compareAtPrice !== null &&
      (!Number.isFinite(compareAtPrice) || compareAtPrice < price)
    ) {
      throw new Error("invalid_compare_at_price");
    }

    const stock =
      input.stock == null || input.stock === ""
        ? null
        : Math.floor(Number(input.stock));
    if (stock !== null && (!Number.isFinite(stock) || stock < 0)) {
      throw new Error("invalid_stock");
    }

    const badge = input.badge || null;
    if (badge !== null && !VALID_BADGES.has(badge)) {
      throw new Error("invalid_badge");
    }

    const weightGrams =
      input.weightGrams == null || input.weightGrams === ""
        ? null
        : Math.floor(Number(input.weightGrams));
    if (weightGrams !== null && (!Number.isFinite(weightGrams) || weightGrams <= 0)) {
      throw new Error("invalid_weight_grams");
    }

    const active = input.active === false || input.active === 0 ? 0 : 1;
    const featured = input.featured ? 1 : 0;
    const sortOrder = Number.isFinite(Number(input.sortOrder))
      ? Math.floor(Number(input.sortOrder))
      : 0;

    const names = input.name || {};
    const shortDescriptions = input.shortDescription || {};
    const descriptions = input.description || {};
    const langs = new Set([
      ...Object.keys(names),
      ...Object.keys(shortDescriptions),
      ...Object.keys(descriptions),
    ]);
    if (!langs.size || !String(names.en || Object.values(names)[0] || "").trim()) {
      throw new Error("invalid_name");
    }

    const gallery = Array.isArray(input.gallery) && input.gallery.length
      ? input.gallery
      : input.image
        ? [input.image]
        : [];

    db.exec("BEGIN");
    try {
      qUpsertProduct.run(
        id,
        category,
        price,
        compareAtPrice,
        stock,
        active,
        featured,
        badge,
        weightGrams,
        sortOrder,
      );

      qDeleteTranslations.run(id);
      for (const lang of langs) {
        const cleanLang = String(lang).trim().toLowerCase();
        if (!cleanLang) continue;
        qInsertTranslation.run(
          id,
          cleanLang,
          String(names[lang] || names.en || id).trim(),
          String(shortDescriptions[lang] || "").trim(),
          String(descriptions[lang] || shortDescriptions[lang] || "").trim(),
        );
      }

      qDeleteImages.run(id);
      gallery.forEach((item, pos) => {
        const url = typeof item === "string" ? item : item?.url;
        const alt =
          typeof item === "string"
            ? String(names.en || id)
            : String(item?.alt || names.en || id);
        if (url && String(url).trim()) {
          qInsertImage.run(id, String(url).trim(), alt.trim(), pos);
        }
      });

      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    return getById(id, { includeInactive: true });
  }

  function setActive(id, active) {
    const res = qSetActive.run(active ? 1 : 0, String(id || ""));
    return res.changes > 0;
  }

  function decrementStock(id, qty) {
    const res = qDecrementStock.run(qty, String(id || ""), qty);
    return res.changes > 0;
  }

  function remove(id) {
    const res = qDeleteProduct.run(String(id || ""));
    return res.changes > 0;
  }

  return {
    list,
    getById,
    upsert,
    setActive,
    decrementStock,
    remove,
  };
}

module.exports = { createProductRepository };
