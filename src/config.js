import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export const ROOT_DIR = path.resolve(import.meta.dirname, "..");
export const PORT = Number(process.env.PORT) || 3000;
export const DATA_DIR = process.env.DATA_DIR || path.join(ROOT_DIR, "data");
export const DB_PATH = process.env.DB_PATH || path.join(DATA_DIR, "ramla.db");
export const CONFIG_PATH = process.env.SHOP_CONFIG || path.join(ROOT_DIR, "config", "shop.json");
export const SITE_URL = (process.env.SITE_URL || `http://localhost:${PORT}`).replace(/\/+$/, "");
export const OWNER_EMAIL = process.env.OWNER_EMAIL || "";
export const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "";
export const SMTP_READY = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
export const MAIL_FROM =
  process.env.MAIL_FROM || (process.env.SMTP_USER ? `Ramla Matcha <${process.env.SMTP_USER}>` : "");

fs.mkdirSync(DATA_DIR, { recursive: true });
const secretFile = path.join(DATA_DIR, "secret.key");
if (!fs.existsSync(secretFile)) {
  fs.writeFileSync(secretFile, crypto.randomBytes(32).toString("hex"), { mode: 0o600 });
}
export const APP_SECRET = process.env.APP_SECRET || fs.readFileSync(secretFile, "utf8").trim();
