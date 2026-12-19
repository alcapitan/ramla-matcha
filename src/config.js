"use strict";

const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const ROOT_DIR = path.join(__dirname, "..");
const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT_DIR, "data");
const DB_PATH = process.env.DB_PATH || path.join(DATA_DIR, "ramla.db");
const CONFIG_PATH =
  process.env.SHOP_CONFIG || path.join(ROOT_DIR, "config", "shop.json");
const SITE_URL = (process.env.SITE_URL || `http://localhost:${PORT}`).replace(
  /\/+$/,
  "",
);
const OWNER_EMAIL = process.env.OWNER_EMAIL || "";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "";
const SMTP_READY = Boolean(
  process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS,
);
const MAIL_FROM =
  process.env.MAIL_FROM ||
  (process.env.SMTP_USER ? `Ramla Matcha <${process.env.SMTP_USER}>` : "");

fs.mkdirSync(DATA_DIR, { recursive: true });

const SECRET_FILE = path.join(DATA_DIR, "secret.key");
if (!fs.existsSync(SECRET_FILE)) {
  fs.writeFileSync(SECRET_FILE, crypto.randomBytes(32).toString("hex"), {
    mode: 0o600,
  });
}
const APP_SECRET =
  process.env.APP_SECRET || fs.readFileSync(SECRET_FILE, "utf8").trim();

module.exports = {
  ROOT_DIR,
  PORT,
  DATA_DIR,
  DB_PATH,
  CONFIG_PATH,
  SITE_URL,
  OWNER_EMAIL,
  ADMIN_PASSWORD,
  SMTP_READY,
  MAIL_FROM,
  APP_SECRET,
};
