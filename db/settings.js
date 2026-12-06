"use strict";
/**
 * Repository SQLite pour les paramètres globaux (settings clé/valeur JSON).
 */
const { DEFAULT_SETTINGS } = require("./index");

function createSettingsRepository(db) {
  const qGet = db.prepare("SELECT value FROM settings WHERE key = ?");
  const qAll = db.prepare("SELECT key, value FROM settings");
  const qSet = db.prepare(`
    INSERT INTO settings (key, value, updated_at)
    VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    ON CONFLICT(key) DO UPDATE SET
      value      = excluded.value,
      updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  `);

  function get(key, fallback) {
    const row = qGet.get(String(key));
    if (!row) return fallback !== undefined ? fallback : DEFAULT_SETTINGS[key];
    try {
      return JSON.parse(row.value);
    } catch {
      return fallback;
    }
  }

  function getAll() {
    const result = structuredClone(DEFAULT_SETTINGS);
    for (const row of qAll.all()) {
      try {
        result[row.key] = JSON.parse(row.value);
      } catch {
        /* valeur corrompue ignorée */
      }
    }
    return result;
  }

  function set(key, value) {
    qSet.run(String(key), JSON.stringify(value));
    return value;
  }

  function setMany(patch = {}) {
    const allowed = new Set([
      "currency",
      "discountPercent",
      "instagram",
      "tiktok",
      "announcement",
      "legal",
    ]);
    const current = getAll();
    db.exec("BEGIN");
    try {
      for (const [key, val] of Object.entries(patch)) {
        if (!allowed.has(key) || val === undefined) continue;
        if (key === "discountPercent") {
          const n = Math.floor(Number(val));
          if (!Number.isFinite(n) || n < 1 || n > 100) {
            throw new Error("invalid_discount_percent");
          }
          qSet.run(key, JSON.stringify(n));
        } else if (key === "announcement") {
          const next = {
            active: Boolean(val?.active),
            level: val?.level === "normal" ? "normal" : "danger",
            en: String(val?.en ?? current.announcement?.en ?? "").trim(),
            ar: String(val?.ar ?? current.announcement?.ar ?? "").trim(),
          };
          qSet.run(key, JSON.stringify(next));
        } else if (key === "legal") {
          const next = { ...(current.legal || {}), ...(val || {}) };
          qSet.run(key, JSON.stringify(next));
        } else {
          qSet.run(key, JSON.stringify(String(val ?? "").trim()));
        }
      }
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
    return getAll();
  }

  return { get, getAll, set, setMany };
}

module.exports = { createSettingsRepository };
