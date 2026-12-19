"use strict";

const crypto = require("crypto");
const nodemailer = require("nodemailer");
const { SITE_URL, SMTP_READY, MAIL_FROM, APP_SECRET } = require("../config");
const { esc, fmt } = require("../utils/format");

const mailer = SMTP_READY
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 465,
      secure: (process.env.SMTP_SECURE || "true") === "true",
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    })
  : null;

async function sendMail(opts) {
  if (!mailer) {
    console.log(
      "[mail] SMTP non configuré — e-mail non envoyé :",
      opts.subject,
      "→",
      opts.to,
    );
    return false;
  }
  await mailer.sendMail({ from: MAIL_FROM, ...opts });
  return true;
}

const unsubToken = (email) =>
  crypto
    .createHmac("sha256", APP_SECRET)
    .update("unsub:" + email)
    .digest("base64url")
    .slice(0, 32);

function unsubUrl(email, lang) {
  const e = Buffer.from(email).toString("base64url");
  return `${SITE_URL}/unsubscribe?e=${e}&t=${unsubToken(email)}&l=${lang === "ar" ? "ar" : "en"}`;
}

function checkUnsub(e, t) {
  let email = "";
  try {
    email = Buffer.from(String(e || ""), "base64url")
      .toString("utf8")
      .toLowerCase();
  } catch {
    return null;
  }
  const good = Buffer.from(unsubToken(email));
  const given = Buffer.from(String(t || ""));
  return email &&
    good.length === given.length &&
    crypto.timingSafeEqual(good, given)
    ? email
    : null;
}

function welcomeEmail(lang, email, instagram) {
  const t =
    lang === "ar"
      ? {
          sub: "أهلًا بكِ في رملة 🍵",
          hi: "أهلًا بكِ في مجتمع رملة",
          p: "شكرًا لاشتراككِ في نشرتنا. سنكتب لكِ بين الحين والآخر لنشارككِ وصفات الماتشا وعودة المنتجات والإصدارات الجديدة من رملة.",
          cta: "تصفّحي المتجر",
          dir: "rtl",
          why: "تصلك هذه الرسالة لأنكِ سجّلتِ في نشرة موقع رملة.",
          unsub: "إلغاء الاشتراك",
        }
      : {
          sub: "Welcome to Ramla 🍵",
          hi: "Welcome to the Ramla community",
          p: "Thank you for joining our newsletter. We’ll write now and then to share matcha recipes, restocks, and new drops from Ramla.",
          cta: "Explore the shop",
          dir: "ltr",
          why: "You are receiving this email because you subscribed to the Ramla newsletter.",
          unsub: "Unsubscribe",
        };
  const unsub = unsubUrl(email, lang);
  const html = `<!doctype html><html dir="${t.dir}"><body style="margin:0;background:#EFE9DD;font-family:Georgia,serif;color:#1B1B18">
  <table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:40px 16px">
  <table width="520" cellpadding="0" cellspacing="0" style="max-width:520px;background:#F8F4EC;border-radius:18px;overflow:hidden">
  <tr><td><img src="${SITE_URL}/img/hero.webp" width="520" style="display:block;width:100%;height:260px;object-fit:cover" alt=""></td></tr>
  <tr><td style="padding:36px 36px 40px;text-align:center">
    <img style="height:52px;margin-bottom:18px" src="${SITE_URL}/img/logo.png" alt="Ramla رملة Matcha logo">
    <h1 style="font-size:22px;font-weight:normal;margin:0 0 12px">${t.hi}</h1>
    <p style="font-size:15px;line-height:1.6;margin:0 0 28px;color:#4a4a42">${t.p}</p>
    <a href="${SITE_URL}/shop" style="display:inline-block;background:#1E4A2C;color:#F8F4EC;text-decoration:none;padding:14px 34px;border-radius:999px;font-size:14px;letter-spacing:1px">${t.cta}</a>
  </td></tr></table>
  <p style="font-size:12px;color:#8a8a7e;margin-top:18px">@${esc(instagram)}</p>
  <p style="font-size:11px;line-height:1.6;color:#8a8a7e;margin:6px 0 0">${t.why}<br>
    <a href="${esc(unsub)}" style="color:#8a8a7e;text-decoration:underline">${t.unsub}</a></p>
  </td></tr></table></body></html>`;
  return {
    subject: t.sub,
    html,
    text: `${t.hi}\n\n${t.p}\n\n${SITE_URL}/shop\n\n--\n${t.why}\n${t.unsub}: ${unsub}`,
    headers: {
      "List-Unsubscribe": `<${unsub}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  };
}

function ownerOrderEmail(o, carrier) {
  const rows = o.items
    .map(
      (i) =>
        `<tr><td style="padding:6px 0">${esc(i.name)} × ${i.qty}</td><td align="right">${fmt(i.lineTotal)}</td></tr>`,
    )
    .join("");
  const html = `<div style="font-family:Arial,sans-serif;color:#1B1B18;max-width:560px">
  <h2 style="color:#1E4A2C">Nouvelle commande ${esc(o.id)}</h2>
  <p><b>${esc(o.customer.firstName)} ${esc(o.customer.lastName)}</b><br>
  📞 ${esc(o.customer.phone)}<br>${o.customer.email ? "✉️ " + esc(o.customer.email) + "<br>" : ""}
  📍 ${esc(o.customer.address)}, ${esc(o.customer.commune)} — ${esc(o.wilaya.code)} ${esc(o.wilaya.name)}<br>
  🚚 ${o.deliveryType === "home" ? "Livraison à domicile" : `Stop desk (bureau ${esc(carrier || "RedEx")})`}</p>
  ${o.customer.notes ? `<p><i>Note : ${esc(o.customer.notes)}</i></p>` : ""}
  <table width="100%" style="border-top:1px solid #ddd;border-bottom:1px solid #ddd">${rows}</table>
  <p>Sous-total : ${fmt(o.subtotal)}<br>${o.discount ? `Remise (${esc(o.promoCode)}) : −${fmt(o.discount)}<br>` : ""}Livraison : ${fmt(o.deliveryFee)}<br>
  <b style="font-size:18px">Total à encaisser : ${fmt(o.total)}</b></p>
  <p><a href="${esc(o.whatsappLink)}" style="background:#25D366;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none">Confirmer sur WhatsApp</a></p>
  <p style="font-size:12px;color:#888">Toutes les commandes : ${SITE_URL}/admin</p></div>`;
  return { subject: `🍵 Nouvelle commande ${o.id} — ${fmt(o.total)}`, html };
}

module.exports = { sendMail, checkUnsub, welcomeEmail, ownerOrderEmail };
