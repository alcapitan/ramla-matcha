"use strict";
/**
 * Repository SQLite pour les commandes et lignes de commande.
 */
const ALLOWED_STATUSES = new Set([
  "new",
  "confirmed",
  "shipped",
  "delivered",
  "cancelled",
]);

function createOrdersRepository(db) {
  const qMaxSeq = db.prepare("SELECT COALESCE(MAX(seq), 0) AS maxSeq FROM orders");
  const qInsertOrder = db.prepare(`
    INSERT INTO orders (
      id, status, lang, first_name, last_name, phone, email, commune, address, notes,
      wilaya_code, wilaya_name, delivery_type, subtotal, discount, promo_code,
      delivery_fee, total, whatsapp_link, terms_accepted_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const qInsertItem = db.prepare(`
    INSERT INTO order_items (order_id, product_id, product_name, qty, unit_price, line_total)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const qListOrders = db.prepare("SELECT * FROM orders ORDER BY seq DESC");
  const qGetOrder = db.prepare("SELECT * FROM orders WHERE id = ?");
  const qItemsForOrder = db.prepare(
    "SELECT product_id, product_name, qty, unit_price, line_total FROM order_items WHERE order_id = ? ORDER BY id ASC",
  );
  const qUpdateStatus = db.prepare(`
    UPDATE orders
    SET status     = ?,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE id = ?
  `);

  function hydrate(row) {
    if (!row) return null;
    const items = qItemsForOrder.all(row.id).map((it) => ({
      id: it.product_id,
      name: it.product_name,
      qty: it.qty,
      unitPrice: it.unit_price,
      lineTotal: it.line_total,
    }));
    return {
      id: row.id,
      status: row.status,
      lang: row.lang,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      termsAcceptedAt: row.terms_accepted_at,
      customer: {
        firstName: row.first_name,
        lastName: row.last_name,
        phone: row.phone,
        email: row.email,
        commune: row.commune,
        address: row.address,
        notes: row.notes,
      },
      wilaya: {
        code: row.wilaya_code,
        name: row.wilaya_name,
      },
      deliveryType: row.delivery_type,
      items,
      subtotal: row.subtotal,
      discount: row.discount,
      promoCode: row.promo_code,
      deliveryFee: row.delivery_fee,
      total: row.total,
      whatsappLink: row.whatsapp_link,
    };
  }

  function nextOrderId() {
    const next = qMaxSeq.get().maxSeq + 1;
    return `RML-${String(next).padStart(4, "0")}`;
  }

  function create(orderData) {
    const now = new Date().toISOString();
    db.exec("BEGIN");
    try {
      const id = orderData.id || nextOrderId();
      const whatsappLink =
        typeof orderData.buildWhatsappLink === "function"
          ? orderData.buildWhatsappLink(id)
          : orderData.whatsappLink || "";

      qInsertOrder.run(
        id,
        orderData.status || "new",
        orderData.lang === "ar" ? "ar" : "en",
        orderData.customer.firstName,
        orderData.customer.lastName,
        orderData.customer.phone,
        orderData.customer.email || "",
        orderData.customer.commune,
        orderData.customer.address,
        orderData.customer.notes || "",
        orderData.wilaya.code,
        orderData.wilaya.name,
        orderData.deliveryType,
        orderData.subtotal,
        orderData.discount || 0,
        orderData.promoCode || null,
        orderData.deliveryFee,
        orderData.total,
        whatsappLink,
        orderData.termsAcceptedAt || now,
        now,
      );

      for (const it of orderData.items) {
        qInsertItem.run(id, it.id, it.name, it.qty, it.unitPrice, it.lineTotal);
      }
      db.exec("COMMIT");
      return hydrate(qGetOrder.get(id));
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }

  function list() {
    return qListOrders.all().map(hydrate);
  }

  function getById(id) {
    return hydrate(qGetOrder.get(String(id || "")));
  }

  function updateStatus(id, status) {
    if (!ALLOWED_STATUSES.has(status)) {
      throw new Error("bad_status");
    }
    const res = qUpdateStatus.run(status, String(id || ""));
    return res.changes > 0;
  }

  return { create, list, getById, updateStatus, ALLOWED_STATUSES };
}

module.exports = { createOrdersRepository };
