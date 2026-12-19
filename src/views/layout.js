import { esc } from "../utils/format.js";
import { I18N } from "../../public/js/data/i18n.js";

const PUBLIC_FONTS =
  "https://fonts.googleapis.com/css2?family=Aref+Ruqaa:wght@700&family=Courier+Prime&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600&family=Fraunces:ital,opsz,wght,SOFT@0,9..144,300..900,100;1,9..144,300..600,100&family=IBM+Plex+Sans+Arabic:wght@400;500;600&display=swap";
const ADMIN_FONTS =
  "https://fonts.googleapis.com/css2?family=Courier+Prime&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600&family=Fraunces:opsz,wght,SOFT@9..144,400..600,100&family=IBM+Plex+Sans+Arabic:wght@400;500&display=swap";

const safeJsonLd = (obj) => JSON.stringify(obj).replace(/</g, "\\u003c");
const moduleScripts = (list) => list.map((src) => `<script type="module" src="${esc(src)}"></script>`).join("\n    ");

export const tServer = (lang, key) => I18N[lang]?.[key] ?? I18N.en[key] ?? key;

export function fillI18n(html, lang = "en") {
  return html
    .replace(/(<([a-z0-9-]+)\b[^>]*\bdata-i18n="([^"]+)"[^>]*>)([\s\S]*?)(<\/\2>)/gi, (_, open, _tag, key, _inner, close) =>
      `${open}${tServer(lang, key)}${close}`,
    )
    .replace(/<([a-z0-9-]+)\b([^>]*\bdata-i18n-ph="([^"]+)"[^>]*)>/gi, (m, tag, attrs, key) =>
      /\bplaceholder=/i.test(attrs) ? m : `<${tag}${attrs} placeholder="${esc(tServer(lang, key))}">`,
    )
    .replace(/<([a-z0-9-]+)\b([^>]*\bdata-i18n-aria="([^"]+)"[^>]*)>/gi, (m, tag, attrs, key) =>
      /\baria-label=/i.test(attrs) ? m : `<${tag}${attrs} aria-label="${esc(tServer(lang, key))}">`,
    );
}

export function buildAlternates(baseUrl, enPath) {
  const cleanEn = enPath === "/" ? "/" : enPath.replace(/\/+$/, "");
  const arPath = cleanEn === "/" ? "/ar" : `/ar${cleanEn}`;
  return {
    en: `${baseUrl}${cleanEn}`,
    ar: `${baseUrl}${arPath}`,
  };
}

export function publicPage({
  page, lang = "en", title, description = "", canonical = "", alternates = null,
  robots = "index, follow, max-image-preview:large", og = null, jsonLd = null,
  headExtra = "", scripts = [], body,
}) {
  const dir = lang === "ar" ? "rtl" : "ltr";
  const altTags = alternates
    ? [
        `<link rel="alternate" hreflang="en" href="${esc(alternates.en)}" />`,
        `<link rel="alternate" hreflang="ar-DZ" href="${esc(alternates.ar)}" />`,
        `<link rel="alternate" hreflang="ar" href="${esc(alternates.ar)}" />`,
        `<link rel="alternate" hreflang="x-default" href="${esc(alternates.en)}" />`,
      ].join("\n    ")
    : "";

  const ogTags = og
    ? [
        ...["type", "url", "title", "description", "image"]
          .filter((k) => og[k])
          .map((k) => `<meta property="og:${k}" content="${esc(og[k])}" />`),
        `<meta property="og:locale" content="${lang === "ar" ? "ar_DZ" : "en_US"}" />`,
      ].join("\n    ")
    : "";

  return `<!doctype html>
<html lang="${esc(lang)}" dir="${dir}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>${esc(title)}</title>
    ${description ? `<meta name="description" content="${esc(description)}" />` : ""}
    <meta name="robots" content="${esc(robots)}" />
    <meta name="theme-color" content="#EFE9DD" />
    ${canonical ? `<link rel="canonical" href="${esc(canonical)}" />` : ""}
    ${altTags}
    ${ogTags}
    <link rel="icon" href="/img/logo.png" type="image/png" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link rel="stylesheet" href="${PUBLIC_FONTS}" />
    <link rel="stylesheet" href="/css/style.css" />
    ${jsonLd ? `<script type="application/ld+json">${safeJsonLd(jsonLd)}</script>` : ""}
    ${headExtra}
  </head>
  <body data-page="${esc(page)}">
    <div id="site-header"></div>
    ${fillI18n(body, lang)}
    <div id="site-footer"></div>
    ${moduleScripts(["/js/app.js", ...scripts])}
  </body>
</html>`;
}

export function adminPage({ title, stylesheet, scripts = [], body }) {
  return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex, nofollow" />
    <title>${esc(title)}</title>
    <link rel="icon" href="/img/logo.png" type="image/png" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link rel="stylesheet" href="${ADMIN_FONTS}" />
    <link rel="stylesheet" href="${esc(stylesheet)}" />
  </head>
  <body>
    ${body}
    ${moduleScripts(scripts)}
  </body>
</html>`;
}
