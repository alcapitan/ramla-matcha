import crypto from "node:crypto";

const DEFAULT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const hashToken = (token) => crypto.createHash("sha256").update(String(token || "")).digest("hex");

export function createSessionsRepository(db) {
  const qInsert = db.prepare("INSERT INTO admin_sessions (token_hash, expires_at) VALUES (?, ?)");
  const qGet = db.prepare("SELECT token_hash, expires_at FROM admin_sessions WHERE token_hash = ?");
  const qDelete = db.prepare("DELETE FROM admin_sessions WHERE token_hash = ?");
  const qPurge = db.prepare("DELETE FROM admin_sessions WHERE expires_at <= ?");

  return {
    create(ttlMs = DEFAULT_TTL_MS) {
      const now = Date.now();
      qPurge.run(new Date(now).toISOString());
      const token = crypto.randomBytes(32).toString("hex");
      const expiresAt = new Date(now + ttlMs).toISOString();
      qInsert.run(hashToken(token), expiresAt);
      return { token, expiresAt };
    },
    verify(token) {
      if (!token) return false;
      const row = qGet.get(hashToken(token));
      if (!row) return false;
      if (new Date(row.expires_at).getTime() <= Date.now()) {
        qDelete.run(row.token_hash);
        return false;
      }
      return true;
    },
    destroy: (token) => Boolean(token) && qDelete.run(hashToken(token)).changes > 0,
  };
}
