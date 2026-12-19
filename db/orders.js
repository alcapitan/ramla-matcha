import { tx } from "./sqlite.js";

const ALLOWED_STATUSES = new Set(["new", "confirmed", "shipped", "delivered", "cancelled"]);

export function createOrdersRepository(db) {
  const qMaxSeq = db.prepare("SELECT COALESCE(MAX(seq), 0) AS maxSeq FROM orders");
  const qInsertOrder = db.prepare(`
    INSERT INTO orders (
      id, status, lang, first_name, last_name, phone, email, commune, address, notes,
      wilaya_code, wilaya_name, delivery_type, subtotal, discount, promo_code,
      delivery_fee, total, whatsapp_link, terms_accepted_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const qInsertItem = db.prepare(
    "INSERT INTO order_items (order_id, product_id, product_name, qty, unit_price, line_total) VALUES (?, ?, ?, ?, ?, ?)",
  );
  const qList = db.prepare("SELECT * FROM orders ORDER BY seq DESC");
  const qGet = db.prepare("SELECT * FROM orders WHERE id = ?");
  const qItems = db.prepare("SELECT product_id, product_name, qty, unit_price, line_total FROM order_items WHERE order_id = ? ORDER BY id ASC");
  const qStatus = db.prepare("UPDATE orders SET status = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?");

  function hydrate(r) {
    if (!r) return null;
    return {
      id: r.id, status: r.status, lang: r.lang, createdAt: r.created_at,
      updatedAt: r.updated_at, termsAcceptedAt: r.terms_accepted_at,
      customer: {
        firstName: r.first_name, lastName: r.last_name, phone: r.phone,
        email: r.email, commune: r.commune, address: r.address, notes: r.notes,
      },
      wilaya: { code: r.wilaya_code, name: r.wilaya_name },
      deliveryType: r.delivery_type,
      items: qItems.all(r.id).map((it) => ({
        id: it.product_id, name: it.product_name, qty: it.qty, unitPrice: it.unit_price, lineTotal: it.line_total,
      })),
      subtotal: r.subtotal, discount: r.discount, promoCode: r.promo_code,
      deliveryFee: r.delivery_fee, total: r.total, whatsappLink: r.whatsapp_link,
    };
  }

  function create(o) {
    const now = new Date().toISOString();
    return tx(db, () => {
      const id = o.id || `RML-${String(qMaxSeq.get().maxSeq + 1).padStart(4, "0")}`;
      const wa = typeof o.buildWhatsappLink === "function" ? o.buildWhatsappLink(id) : o.whatsappLink || "";
      qInsertOrder.run(
        id, o.status || "new", o.lang === "ar" ? "ar" : "en",
        o.customer.firstName, o.customer.lastName, o.customer.phone, o.customer.email || "",
        o.customer.commune, o.customer.address, o.customer.notes || "",
        o.wilaya.code, o.wilaya.name, o.deliveryType,
        o.subtotal, o.discount || 0, o.promoCode || null, o.deliveryFee, o.total, wa,
        o.termsAcceptedAt || now, now,
      );
      for (const it of o.items) qInsertItem.run(id, it.id, it.name, it.qty, it.unitPrice, it.lineTotal);
      return hydrate(qGet.get(id));
    });
  }

  return {
    create,
    list: () => qList.all().map(hydrate),
    getById: (id) => hydrate(qGet.get(String(id || ""))),
    updateStatus(id, status) {
      if (!ALLOWED_STATUSES.has(status)) throw new Error("bad_status");
      return qStatus.run(status, String(id || "")).changes > 0;
    },
    ALLOWED_STATUSES,
  };
}
