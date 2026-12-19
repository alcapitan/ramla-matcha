"use strict";

const { esc } = require("../utils/format");

const ICONS = {
  "chev-left": '<path d="M15 6l-6 6 6 6"/>',
  "chev-right": '<path d="M9 6l6 6-6 6"/>',
  "ext-link": '<path d="M7 17 17 7M7 7h10v10"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  orders: '<path d="M5 8h14l-1.2 12.1a1 1 0 0 1-1 .9H7.2a1 1 0 0 1-1-.9L5 8Z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
  products: '<path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
  delivery: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  promos: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/>',
};

function svgIcon(name, size = 16, cls = "") {
  const c = cls ? ` class="${esc(cls)}"` : "";
  return `<svg${c} width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ""}</svg>`;
}

function mosaic(items, extraClass = "") {
  const cls = extraClass ? `mosaic ${extraClass}` : "mosaic";
  return `<div class="${cls}">${items
    .map(
      ({ src, alt = "", cls: imgCls = "" }, i) =>
        `<div class="frame m${i + 1} reveal"><img src="${esc(src)}" alt="${esc(alt)}" loading="lazy"${imgCls ? ` class="${esc(imgCls)}"` : ""} /></div>`,
    )
    .join("")}</div>`;
}

function ritualList(items, cls = "ritual-steps") {
  return `<ol class="${cls}">${items
    .map(
      ({ titleKey, bodyKey, titleTag = "h3", titleCls = "", bodyCls = "" }) =>
        `<li class="reveal"><${titleTag}${titleCls ? ` class="${titleCls}"` : ""} data-i18n="${titleKey}"></${titleTag}><p${bodyCls ? ` class="${bodyCls}"` : ""} data-i18n="${bodyKey}"></p></li>`,
    )
    .join("")}</ol>`;
}

function field({ id, label = "", labelI18n = "", control, errI18n = "", cls = "" }) {
  const lbl = labelI18n
    ? `<label for="${id}" data-i18n="${labelI18n}"></label>`
    : label
      ? `<label for="${id}">${esc(label)}</label>`
      : "";
  const err = errI18n ? `<span class="err" data-i18n="${errI18n}"></span>` : "";
  return `<div class="field${cls ? " " + cls : ""}">${lbl}${control}${err}</div>`;
}

function inputField({ id, name, label, labelI18n, type = "text", attrs = "", errI18n = "", cls = "" }) {
  const n = name ? ` name="${name}"` : "";
  const t = type ? ` type="${type}"` : "";
  return field({
    id,
    label,
    labelI18n,
    errI18n,
    cls,
    control: `<input id="${id}"${n}${t}${attrs ? " " + attrs : ""} />`,
  });
}

function textareaField({ id, name, label, labelI18n, rows = 2, attrs = "", cls = "" }) {
  const n = name ? ` name="${name}"` : "";
  return field({
    id,
    label,
    labelI18n,
    cls,
    control: `<textarea id="${id}"${n} rows="${rows}"${attrs ? " " + attrs : ""}></textarea>`,
  });
}

function selectField({ id, name, label, labelI18n, options = [], attrs = "", errI18n = "" }) {
  const n = name ? ` name="${name}"` : "";
  const opts = options
    .map(([v, text]) => `<option value="${esc(v)}">${esc(text)}</option>`)
    .join("");
  return field({
    id,
    label,
    labelI18n,
    errI18n,
    control: `<select id="${id}"${n}${attrs ? " " + attrs : ""}>${opts}</select>`,
  });
}

module.exports = { svgIcon, mosaic, ritualList, field, inputField, textareaField, selectField };
