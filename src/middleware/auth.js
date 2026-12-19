import crypto from "node:crypto";
import { ADMIN_PASSWORD } from "../config.js";

const SESSION_COOKIE = "ramla_admin_session";
const sha = (v) => Buffer.from(crypto.createHash("sha256").update(String(v)).digest("hex"));

export function parseCookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || "").split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k) out[k] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

export const checkAdminPassword = (pass) =>
  Boolean(ADMIN_PASSWORD && pass) && crypto.timingSafeEqual(sha(pass), sha(ADMIN_PASSWORD));

export function createAuth(sessionsRepo) {
  function isAuthenticated(req) {
    const cookies = parseCookies(req);
    if (cookies[SESSION_COOKIE] && sessionsRepo.verify(cookies[SESSION_COOKIE])) return true;
    const [scheme, value] = (req.headers.authorization || "").split(" ");
    if (scheme === "Basic" && value) {
      const pass = Buffer.from(value, "base64").toString().split(":").slice(1).join(":");
      if (checkAdminPassword(pass)) return true;
    }
    return false;
  }

  function adminAuth(req, res, next) {
    if (!ADMIN_PASSWORD) return res.status(503).send("Admin désactivé : définis ADMIN_PASSWORD dans .env");
    if (isAuthenticated(req)) return next();
    return req.path.startsWith("/api/") ? res.status(401).json({ error: "unauthorized" }) : res.redirect(302, "/admin/login");
  }

  return { SESSION_COOKIE, parseCookies, checkAdminPassword, isAuthenticated, adminAuth };
}
