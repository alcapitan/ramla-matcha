import { $, esc } from "../core/dom.js";
import { getLang, onLangChange } from "../core/i18n.js";
import { getShop } from "../core/shop.js";
import { LEGAL } from "../data/legal.js";

const root = $("legal-root");
const doc = root?.dataset.legalKind;

if (root && doc) {
  let legal = {};
  try { legal = (await getShop()).legal || {}; } catch {}
  if (!legal.domain) legal.domain = location.host;

  const fill = (txt) =>
    txt.replace(/\{\{(\w+)\}\}/g, (_, k) => (legal[k] ? esc(legal[k]) : `<mark class="todo">[${k}]</mark>`));

  function draw() {
    const d = (LEGAL[getLang()] || LEGAL.en)[doc];
    document.title = `${d.title} — Ramla رملة Matcha`;
    root.innerHTML = `<header class="page-title"><span class="eyebrow">Ramla رملة</span><h1>${d.title}</h1>
      <p class="muted legal-updated">${fill(d.updated)}</p></header>
      <article class="legal">${fill(d.body)}</article>`;
    if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
  }

  draw();
  onLangChange(draw);
}
