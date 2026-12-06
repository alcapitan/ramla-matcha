"use strict";
/**
 * Repository SQLite pour les tarifs de livraison par wilaya (1..58).
 */

function createDeliveryRepository(db) {
  const qListAll = db.prepare(
    "SELECT * FROM delivery_rates ORDER BY wilaya_code ASC",
  );
  const qListActive = db.prepare(
    "SELECT * FROM delivery_rates WHERE active = 1 ORDER BY wilaya_code ASC",
  );
  const qGet = db.prepare(
    "SELECT * FROM delivery_rates WHERE wilaya_code = ?",
  );
  const qUpdate = db.prepare(`
    UPDATE delivery_rates
    SET home_fee   = ?,
        desk_fee   = ?,
        carrier    = ?,
        active     = ?,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE wilaya_code = ?
  `);

  function hydrate(r) {
    if (!r) return null;
    return {
      code: r.wilaya_code,
      name: r.name,
      nameAr: r.name_ar,
      homeFee: r.home_fee,
      deskFee: r.desk_fee,
      carrier: r.carrier,
      active: Boolean(r.active),
      updatedAt: r.updated_at,
    };
  }

  function list({ includeInactive = false } = {}) {
    return (includeInactive ? qListAll : qListActive).all().map(hydrate);
  }

  function getByCode(code, { includeInactive = false } = {}) {
    const row = qGet.get(Number(code));
    if (!row) return null;
    if (!includeInactive && !row.active) return null;
    return hydrate(row);
  }

  function update(code, patch = {}) {
    const existing = getByCode(code, { includeInactive: true });
    if (!existing) return null;

    const homeFee =
      patch.homeFee !== undefined ? Math.round(Number(patch.homeFee)) : existing.homeFee;
    if (!Number.isFinite(homeFee) || homeFee < 0) {
      throw new Error("invalid_home_fee");
    }

    let deskFee = existing.deskFee;
    if (patch.deskFee !== undefined) {
      if (patch.deskFee === null || patch.deskFee === "") {
        deskFee = null;
      } else {
        deskFee = Math.round(Number(patch.deskFee));
        if (!Number.isFinite(deskFee) || deskFee < 0) {
          throw new Error("invalid_desk_fee");
        }
      }
    }

    const carrier =
      patch.carrier !== undefined
        ? String(patch.carrier || "RedEx").trim() || "RedEx"
        : existing.carrier;
    const active =
      patch.active !== undefined ? (patch.active ? 1 : 0) : existing.active ? 1 : 0;

    qUpdate.run(homeFee, deskFee, carrier, active, existing.code);
    return getByCode(existing.code, { includeInactive: true });
  }

  return { list, getByCode, update };
}

module.exports = { createDeliveryRepository };
