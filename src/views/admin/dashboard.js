"use strict";

const { adminPage } = require("../layout");
const { svgIcon, inputField, selectField, textareaField } = require("../components");

const KPIS = [
  ["kpi-ca", "CA confirmé", "Confirmées, expédiées et livrées"],
  ["kpi-new", "À confirmer", "En attente de validation WhatsApp"],
  ["kpi-prod", "Catalogue", "Produits actifs dans SQLite"],
  ["kpi-subs", "Communauté", '<a href="/api/admin/subscribers.csv">Exporter les abonnées (CSV)</a>'],
];

const TABS = [
  ["orders", "Commandes", true],
  ["products", "Produits", false],
  ["delivery", "Livraison", false],
  ["promos", "Promos &amp; Abonnées", false],
  ["settings", "Paramètres", false],
];

const LEGAL_FIELDS = [
  ["l-owner", "Propriétaire", "text"],
  ["l-email", "E-mail contact", "email"],
  ["l-phone", "Téléphone", "text"],
  ["l-wa", "WhatsApp", "text"],
  ["l-carrier", "Transporteur", "text"],
  ["l-days", "Délai livraison (jours)", "text"],
  ["l-address", "Adresse", "text"],
  ["l-reg", "N° registre / carte", "text"],
  ["l-nif", "NIF", "text"],
];

const tableCard = (headers, tbodyId, cls = "") =>
  `<div class="table-wrap${cls ? " " + cls : ""}"><table class="tbl"><thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody id="${tbodyId}"></tbody></table></div>`;

function renderAdminDashboard() {
  const body = `<header class="topbar">
    <div class="wrap topbar-inner">
      <a class="brand" href="/admin">
        <img class="logo-light" src="/img/logo.png" alt="Ramla رملة Matcha" />
        <img class="logo-dark" src="/img/logo-darkmode.png" alt="Ramla رملة Matcha" />
        <span class="brand-tag">Admin</span>
      </a>
      <div class="topbar-actions">
        <a class="icon-btn" href="/" target="_blank" rel="noopener"><span>Boutique</span>${svgIcon("ext-link", 14)}</a>
        <button class="icon-btn theme-btn" id="theme-btn" type="button" aria-label="Changer de thème">${svgIcon("moon", 17, "moon")}${svgIcon("sun", 17, "sun")}</button>
        <button class="icon-btn" id="logout-btn" type="button">${svgIcon("logout", 15)}<span>Sortir</span></button>
      </div>
    </div>
  </header>

  <main class="wrap">
    <section class="kpi-grid" id="kpis">
      ${KPIS.map(([id, label, sub]) => `<div class="kpi"><div class="kpi-label">${label}</div><div class="kpi-val" id="${id}">—</div><div class="kpi-sub">${sub}</div></div>`).join("")}
    </section>

    <div class="nav-bar">
      <nav class="tabs" role="tablist">
        ${TABS.map(([id, label, on]) => `<button class="tab-btn${on ? " on" : ""}" data-tab="${id}">${svgIcon(id, 16)} ${label}</button>`).join("")}
      </nav>
      <button class="btn primary sm mb-8" id="new-product-btn" hidden>+ Nouveau produit</button>
    </div>

    <section id="panel-orders">
      <div class="toolbar">
        <div class="filters" id="filters"></div>
        <input class="search-input" id="order-search" type="search" placeholder="Rechercher (nom, tél, RML-)..." />
      </div>
      <div id="list"></div>
    </section>

    <section id="panel-products" hidden>
      <div class="card" id="product-editor" hidden>
        <div class="card-head">
          <h2 class="card-title" id="editor-title">Produit</h2>
          <button class="btn sm" type="button" id="editor-cancel">Fermer</button>
        </div>
        <div class="err-banner" id="editor-err" hidden></div>
        <form id="product-form">
          <div class="form-grid">
            ${inputField({ id: "p-id", label: "Slug / ID", attrs: 'required pattern="[a-z0-9][a-z0-9-]{0,63}" placeholder="ex. matcha-30g"' })}
            ${selectField({ id: "p-cat", label: "Catégorie", options: [["matcha", "Matcha"], ["accessory", "Accessoire"], ["bundle", "Coffret / Bundle"]] })}
            ${selectField({ id: "p-badge", label: "Badge", options: [["", "Aucun"], ["bestseller", "Bestseller"], ["essential", "Essentiel"], ["new", "Nouveau"]] })}
            ${inputField({ id: "p-price", label: "Prix (DZD)", type: "number", attrs: 'min="0" required' })}
            ${inputField({ id: "p-compare", label: "Prix barré (optionnel)", type: "number", attrs: 'min="0" placeholder="Aucun"' })}
            ${inputField({ id: "p-stock", label: "Stock (vide = illimité)", type: "number", attrs: 'min="0" placeholder="Illimité"' })}
            ${inputField({ id: "p-weight", label: "Poids (g)", type: "number", attrs: 'min="1" placeholder="ex. 30"' })}
            ${inputField({ id: "p-order", label: "Ordre d'affichage", type: "number", attrs: 'value="0"' })}
          </div>
          <div class="switch-row">
            <label class="switch"><input type="checkbox" id="p-active" checked /> Produit actif (visible et commandable)</label>
            <label class="switch"><input type="checkbox" id="p-featured" /> Mis en avant</label>
          </div>
          <div class="form-grid-2">
            ${inputField({ id: "p-name-en", label: "Nom (Anglais)", attrs: "required" })}
            ${inputField({ id: "p-name-ar", label: "Nom (Arabe)", attrs: 'class="font-ar" dir="rtl"' })}
            ${textareaField({ id: "p-short-en", label: "Description courte (EN)", rows: 2 })}
            ${textareaField({ id: "p-short-ar", label: "Description courte (AR)", rows: 2, attrs: 'class="font-ar" dir="rtl"' })}
            ${textareaField({ id: "p-desc-en", label: "Description fiche produit (EN)", rows: 3 })}
            ${textareaField({ id: "p-desc-ar", label: "Description fiche produit (AR)", rows: 3, attrs: 'class="font-ar" dir="rtl"' })}
          </div>
          ${textareaField({ id: "p-gallery", label: "Galerie d'images (1 URL par ligne, la première est l'image principale)", rows: 4, attrs: 'placeholder="/img/tin.jpg"', cls: "mb-18" })}
          <div class="actions">
            <button class="btn primary" type="submit">Enregistrer</button>
            <button class="btn" type="button" id="editor-cancel-2">Annuler</button>
          </div>
        </form>
      </div>
      <div id="products-list"></div>
    </section>

    <section id="panel-delivery" hidden>
      <div class="toolbar">
        <h2 class="card-title">Tarifs des 58 wilayas</h2>
        <input class="search-input" id="delivery-search" type="search" placeholder="Filtrer une wilaya (code ou nom)..." />
      </div>
      ${tableCard(["Wilaya", "Domicile (DA)", "Stop desk (DA)", "Transporteur", "Actif", ""], "delivery-rows")}
    </section>

    <section id="panel-promos" hidden>
      <div class="card">
        <div class="card-head"><h2 class="card-title">Nouveau code promotionnel</h2></div>
        <div class="err-banner" id="promo-err" hidden></div>
        <form id="promo-form" class="form-grid mb-0 promo-form">
          ${inputField({ id: "pr-code", label: "Code", attrs: 'required placeholder="RAMLA20"' })}
          ${inputField({ id: "pr-percent", label: "Remise (%)", type: "number", attrs: 'min="1" max="100" value="15" required' })}
          ${inputField({ id: "pr-max", label: "Limite d'utilisations", type: "number", attrs: 'min="1" placeholder="Illimité"' })}
          ${inputField({ id: "pr-exp", label: "Date d'expiration", type: "date" })}
          <div class="field"><button class="btn primary" type="submit">Enregistrer le code</button></div>
        </form>
      </div>

      <div class="toolbar mt-24"><h2 class="card-title">Codes promo</h2></div>
      ${tableCard(["Code", "Remise", "Utilisations", "Expiration", "Origine", "Statut", ""], "promos-rows", "mb-28")}

      <div class="toolbar">
        <h2 class="card-title">Abonnées newsletter (<span id="subs-count">0</span>)</h2>
        <a class="btn sm" href="/api/admin/subscribers.csv">Télécharger CSV</a>
      </div>
      ${tableCard(["E-mail", "Code", "Langue", "Inscrite le", "Statut"], "subs-rows")}
    </section>

    <section id="panel-settings" hidden>
      <div class="err-banner" id="settings-err" hidden></div>
      <form id="settings-form">
        <div class="card">
          <div class="card-head">
            <div>
              <h2 class="card-title">Bannières d'annonce</h2>
              <p class="muted section-hint">Ajoutez, réordonnez ou désactivez les bannières affichées en haut de la boutique.</p>
            </div>
            <button type="button" class="btn sm" id="btn-add-banner">+ Ajouter une bannière</button>
          </div>
          <div id="banners-list" class="banners-list"></div>
        </div>

        <div class="card">
          <div class="card-head"><h2 class="card-title">Réseaux sociaux</h2></div>
          <div class="form-grid mb-0">
            ${inputField({ id: "s-ig", label: "Instagram (sans @)" })}
            ${inputField({ id: "s-tt", label: "TikTok (sans @)" })}
          </div>
        </div>

        <div class="card">
          <div class="card-head"><h2 class="card-title">Mentions légales</h2></div>
          <div class="form-grid mb-0">
            ${LEGAL_FIELDS.map(([id, label, type]) => inputField({ id, label, type })).join("")}
          </div>
        </div>

        <button class="btn primary" type="submit">Enregistrer les paramètres</button>
      </form>
    </section>
  </main>
  <div class="toast" id="toast" role="status"></div>`;

  return adminPage({
    title: "Administration — Ramla رملة Matcha",
    stylesheet: "/admin/admin.css",
    scripts: ["/admin/js/dashboard.js"],
    body,
  });
}

module.exports = { renderAdminDashboard };
