"use strict";

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;

const ESC_MAP = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ESC_MAP[c]);

const fmt = (n) =>
  `\u2066${Number(n)
    .toLocaleString("fr-FR")
    .replace(/[\s\u00a0\u202f]/g, "\u202F")}\u2069 DA`;

function normalizePhone(raw) {
  let p = String(raw || "").replace(/[\s.\-()]/g, "");
  if (p.startsWith("+213")) p = "0" + p.slice(4);
  else if (p.startsWith("00213")) p = "0" + p.slice(5);
  else if (p.startsWith("213") && p.length === 12) p = "0" + p.slice(3);
  return /^0[5-7]\d{8}$/.test(p) ? p : null;
}

const waNumber = (localPhone) => "213" + localPhone.slice(1);

const absUrl = (baseUrl, raw) =>
  /^https?:\/\//i.test(raw)
    ? raw
    : `${baseUrl}${String(raw || "").startsWith("/") ? raw : "/" + raw}`;

module.exports = { EMAIL_RE, esc, fmt, normalizePhone, waNumber, absUrl };
