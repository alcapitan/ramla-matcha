"use strict";
/**
 * Repository SQLite pour les paramètres globaux (settings clé/valeur JSON).
 */
const { DEFAULT_SETTINGS } = require("./index");

const VALID_LEVELS = new Set(["normal", "danger", "sand"]);

function normalizeAnnouncements(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  return list.slice(0, 10).map((item, idx) => {
    let id = String(item?.id || `banner-${idx + 1}`)
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, "")
      .slice(0, 40);
    if (!id || seen.has(id)) id = `banner-${idx + 1}`;
    seen.add(id);
    const level = VALID_LEVELS.has(item?.level) ? item.level : "normal";
    return {
      id,
      active: Boolean(item?.active),
      level,
      en: String(item?.en ?? "").trim().slice(0, 240),
      ar: String(item?.ar ?? "").trim().slice(0, 240),
    };
  });
}

function createSettingsRepository(db) {
  const qGet = db.prepare("SELECT value FROM settings WHERE key = ?");
  const qAll = db.prepare("SELECT key, value FROM settings");
  const qDel = db.prepare("DELETE FROM settings WHERE key = ?");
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
    const stored = new Set();
    for (const row of qAll.all()) {
      try {
        result[row.key] = JSON.parse(row.value);
        stored.add(row.key);
      } catch {
        /* valeur corrompue ignorée */
      }
    }
    // Migration douce depuis l'ancienne clé unique `announcement`
    if (!stored.has("announcements") && stored.has("announcement") && result.announcement) {
      const legacy = result.announcement;
      const base = structuredClone(DEFAULT_SETTINGS.announcements);
      if (legacy.en || legacy.ar) {
        const migrated = {
          id: "migrated-announcement",
          active: Boolean(legacy.active),
          level: VALID_LEVELS.has(legacy.level) ? legacy.level : "danger",
          en: String(legacy.en || "").trim(),
          ar: String(legacy.ar || "").trim(),
        };
        result.announcements = migrated.active ? [migrated, ...base] : [...base, migrated];
      } else {
        result.announcements = base;
      }
    } else {
      result.announcements = normalizeAnnouncements(result.announcements);
    }
    delete result.announcement;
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
      "announcements",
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
        } else if (key === "announcements") {
          if (!Array.isArray(val)) throw new Error("invalid_announcements");
          qSet.run(key, JSON.stringify(normalizeAnnouncements(val)));
          qDel.run("announcement");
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
