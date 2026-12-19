import { tx, parseNullableInt } from "./sqlite.js";

const VALID_CATEGORIES = new Set(["matcha", "accessory", "bundle"]);
const VALID_BADGES = new Set(["bestseller", "essential", "new"]);

export function createProductRepository(db) {
  const qListAll = db.prepare("SELECT * FROM products ORDER BY sort_order ASC, id ASC");
  const qListActive = db.prepare("SELECT * FROM products WHERE active = 1 ORDER BY sort_order ASC, id ASC");
  const qGetById = db.prepare("SELECT * FROM products WHERE id = ?");
  const qTranslations = db.prepare("SELECT lang, name, short_description, description FROM product_translations WHERE product_id = ?");
  const qImages = db.prepare("SELECT url, alt, position FROM product_images WHERE product_id = ? ORDER BY position ASC, id ASC");
  const qUpsert = db.prepare(`
    INSERT INTO products (id, category, price, compare_at_price, stock, active, featured, badge, weight_grams, sort_order, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    ON CONFLICT(id) DO UPDATE SET
      category = excluded.category, price = excluded.price, compare_at_price = excluded.compare_at_price,
      stock = excluded.stock, active = excluded.active, featured = excluded.featured,
      badge = excluded.badge, weight_grams = excluded.weight_grams, sort_order = excluded.sort_order,
      updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  `);
  const qDelTr = db.prepare("DELETE FROM product_translations WHERE product_id = ?");
  const qInsTr = db.prepare("INSERT INTO product_translations (product_id, lang, name, short_description, description) VALUES (?, ?, ?, ?, ?)");
  const qDelImg = db.prepare("DELETE FROM product_images WHERE product_id = ?");
  const qInsImg = db.prepare("INSERT INTO product_images (product_id, url, alt, position) VALUES (?, ?, ?, ?)");
  const qSetActive = db.prepare("UPDATE products SET active = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?");
  const qDecStock = db.prepare("UPDATE products SET stock = stock - ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND stock IS NOT NULL AND stock >= ?");
  const qDel = db.prepare("DELETE FROM products WHERE id = ?");

  function hydrate(row) {
    if (!row) return null;
    const name = {}, shortDescription = {}, description = {};
    for (const tr of qTranslations.all(row.id)) {
      name[tr.lang] = tr.name;
      shortDescription[tr.lang] = tr.short_description;
      description[tr.lang] = tr.description;
    }
    const gallery = qImages.all(row.id).map((im) => im.url);
    return {
      id: row.id, category: row.category, price: row.price, compareAtPrice: row.compare_at_price,
      stock: row.stock, inStock: row.stock === null || row.stock > 0,
      active: Boolean(row.active), featured: Boolean(row.featured),
      badge: row.badge, weightGrams: row.weight_grams, sortOrder: row.sort_order,
      image: gallery[0] || "", gallery, name, shortDescription, description,
      createdAt: row.created_at, updatedAt: row.updated_at,
    };
  }

  function list({ includeInactive = false, category = null } = {}) {
    const rows = (includeInactive ? qListAll : qListActive).all();
    return (category ? rows.filter((r) => r.category === category) : rows).map(hydrate);
  }

  function getById(id, { includeInactive = false } = {}) {
    const row = qGetById.get(String(id || ""));
    return row && (includeInactive || row.active) ? hydrate(row) : null;
  }

  function upsert(input) {
    const id = String(input.id || "").trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(id)) throw new Error("invalid_product_id");

    const category = input.category || "accessory";
    if (!VALID_CATEGORIES.has(category)) throw new Error("invalid_category");

    const price = Math.round(Number(input.price));
    if (!Number.isFinite(price) || price < 0) throw new Error("invalid_price");

    const compareAtPrice = parseNullableInt(input.compareAtPrice, { min: price, round: true, err: "invalid_compare_at_price" });
    const stock = parseNullableInt(input.stock, { min: 0, err: "invalid_stock" });
    const weightGrams = parseNullableInt(input.weightGrams, { min: 1, err: "invalid_weight_grams" });
    const badge = input.badge || null;
    if (badge !== null && !VALID_BADGES.has(badge)) throw new Error("invalid_badge");

    const active = input.active === false || input.active === 0 ? 0 : 1;
    const featured = input.featured ? 1 : 0;
    const sortOrder = Number.isFinite(Number(input.sortOrder)) ? Math.floor(Number(input.sortOrder)) : 0;

    const names = input.name || {}, shortDescs = input.shortDescription || {}, descs = input.description || {};
    const langs = new Set([...Object.keys(names), ...Object.keys(shortDescs), ...Object.keys(descs)]);
    if (!langs.size || !String(names.en || Object.values(names)[0] || "").trim()) throw new Error("invalid_name");

    const gallery = Array.isArray(input.gallery) && input.gallery.length ? input.gallery : input.image ? [input.image] : [];

    tx(db, () => {
      qUpsert.run(id, category, price, compareAtPrice, stock, active, featured, badge, weightGrams, sortOrder);
      qDelTr.run(id);
      for (const lang of langs) {
        const clean = String(lang).trim().toLowerCase();
        if (clean) qInsTr.run(id, clean, String(names[lang] || names.en || id).trim(), String(shortDescs[lang] || "").trim(), String(descs[lang] || shortDescs[lang] || "").trim());
      }
      qDelImg.run(id);
      gallery.forEach((item, pos) => {
        const url = typeof item === "string" ? item : item?.url;
        const alt = typeof item === "string" ? String(names.en || id) : String(item?.alt || names.en || id);
        if (url && String(url).trim()) qInsImg.run(id, String(url).trim(), alt.trim(), pos);
      });
    });

    return getById(id, { includeInactive: true });
  }

  return {
    list,
    getById,
    upsert,
    setActive: (id, active) => qSetActive.run(active ? 1 : 0, String(id || "")).changes > 0,
    decrementStock: (id, qty) => qDecStock.run(qty, String(id || ""), qty).changes > 0,
    remove: (id) => qDel.run(String(id || "")).changes > 0,
  };
}
