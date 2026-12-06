"use strict";
/**
 * Repository SQLite pour les sessions administrateur (remplace HTTP Basic Auth).
 */
const crypto = require("crypto");

const DEFAULT_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 jours

function hashToken(token) {
  return crypto.createHash("sha256").update(String(token || "")).digest("hex");
}

function createSessionsRepository(db) {
  const qInsert = db.prepare(
    "INSERT INTO admin_sessions (token_hash, expires_at) VALUES (?, ?)",
  );
  const qGet = db.prepare(
    "SELECT token_hash, expires_at FROM admin_sessions WHERE token_hash = ?",
  );
  const qDelete = db.prepare("DELETE FROM admin_sessions WHERE token_hash = ?");
  const qPurge = db.prepare("DELETE FROM admin_sessions WHERE expires_at <= ?");

  function create(ttlMs = DEFAULT_TTL_MS) {
    const now = Date.now();
    qPurge.run(new Date(now).toISOString());
    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(now + ttlMs).toISOString();
    qInsert.run(hashToken(token), expiresAt);
    return { token, expiresAt };
  }

  function verify(token) {
    if (!token) return false;
    const row = qGet.get(hashToken(token));
    if (!row) return false;
    if (new Date(row.expires_at).getTime() <= Date.now()) {
      qDelete.run(row.token_hash);
      return false;
    }
    return true;
  }

  function destroy(token) {
    if (!token) return false;
    const res = qDelete.run(hashToken(token));
    return res.changes > 0;
  }

  return { create, verify, destroy };
}

module.exports = { createSessionsRepository };
