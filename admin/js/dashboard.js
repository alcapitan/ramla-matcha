(function () {
  const LABEL = {
    all: "Toutes",
    new: "Nouvelles",
    confirmed: "Confirmées",
    shipped: "Expédiées",
    delivered: "Livrées",
    cancelled: "Annulées",
  };
  const STATUS_SINGLE = {
    new: "Nouvelle",
    confirmed: "Confirmée",
    shipped: "Expédiée",
    delivered: "Livrée",
    cancelled: "Annulée",
  };
  const SVG = {
    phone: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
    pin: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>',
    mail: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>',
    wa: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>',
  };
  const esc = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  const money = (n) => Number(n).toLocaleString("fr-FR") + " DA";
  const $ = (id) => document.getElementById(id);

  /* ---- Thème clair / sombre ---- */
  const darkQuery = window.matchMedia?.("(prefers-color-scheme: dark)");
  const sysTheme = () => (darkQuery?.matches ? "dark" : "light");
  const isDark = () => (document.documentElement.dataset.theme || sysTheme()) === "dark";
  function applyTheme(t) {
    if (t === "dark" || t === "light") document.documentElement.dataset.theme = t;
    else delete document.documentElement.dataset.theme;
  }
  applyTheme(sessionStorage.getItem("ramla_theme"));
  $("theme-btn").addEventListener("click", () => {
    const next = isDark() ? "light" : "dark";
    const choice = next === sysTheme() ? null : next;
    choice
      ? sessionStorage.setItem("ramla_theme", choice)
      : sessionStorage.removeItem("ramla_theme");
    applyTheme(choice);
  });

  /* ---- Toast ---- */
  let toastTimer;
  function toast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
  }

  let tab = "orders";
  let data = { orders: [], subscribers: 0 };
  let products = [];
  let deliveryRates = [];
  let promos = [];
  let subscribers = [];
  let settings = null;
  let filter = "new";
  let editingId = null;
  let draftBanners = [];

  async function api(url, opts = {}) {
    const r = await fetch(url, { credentials: "same-origin", ...opts });
    if (r.status === 401) {
      location.replace("/admin/login");
      throw new Error("unauthorized");
    }
    return r;
  }

  async function loadOrders() {
    data = await (await api("/api/admin/orders")).json();
    renderKpis();
    renderOrders();
  }

  async function loadProducts() {
    products = (await (await api("/api/admin/products")).json()).products || [];
    renderKpis();
    renderProducts();
  }

  async function loadDelivery() {
    deliveryRates = (await (await api("/api/admin/delivery")).json()).rates || [];
    renderDelivery();
  }

  async function loadPromos() {
    const d = await (await api("/api/admin/promos")).json();
    promos = d.promos || [];
    subscribers = d.subscribers || [];
    renderPromos();
  }

  async function loadSettings() {
    settings = (await (await api("/api/admin/settings")).json()).settings;
    renderSettings();
  }

  function renderKpis() {
    const o = data.orders;
    const ca = o
      .filter((x) => ["confirmed", "shipped", "delivered"].includes(x.status))
      .reduce((s, x) => s + x.total, 0);
    $("kpi-ca").textContent = money(ca);
    $("kpi-new").textContent = String(o.filter((x) => x.status === "new").length);
    $("kpi-prod").textContent = `${products.filter((p) => p.active).length} / ${products.length}`;
    $("kpi-subs").textContent = String(data.subscribers);
  }

  function renderOrders() {
    const o = data.orders;
    const q = ($("order-search").value || "").trim().toLowerCase();
    $("filters").innerHTML = Object.keys(LABEL)
      .map((k) => {
        const n = k === "all" ? o.length : o.filter((x) => x.status === k).length;
        return `<button data-f="${k}" class="${k === filter ? "on" : ""}">${LABEL[k]} (${n})</button>`;
      })
      .join("");
    const list = (filter === "all" ? o : o.filter((x) => x.status === filter)).filter((x) => {
      if (!q) return true;
      return `${x.id} ${x.customer.firstName} ${x.customer.lastName} ${x.customer.phone} ${x.wilaya.name} ${x.customer.commune}`
        .toLowerCase()
        .includes(q);
    });
    $("list").innerHTML = list.length
      ? list
          .map(
            (x) => `
      <article class="card order" data-status="${esc(x.status)}">
        <div class="card-head">
          <div class="order-head-meta">
            <span class="order-id">${esc(x.id)}</span>
            <span class="badge ${esc(x.status)}">${STATUS_SINGLE[x.status] || esc(x.status)}</span>
            <span class="muted order-date">${new Date(x.createdAt).toLocaleString("fr-FR")}</span>
          </div>
          <span class="order-total">${money(x.total)}</span>
        </div>
        <div class="order-body">
          <div class="meta-list">
            <div><b>${esc(x.customer.firstName)} ${esc(x.customer.lastName)}</b> <span class="pill lang-pill">${x.lang === "ar" ? "AR" : "EN"}</span></div>
            <div class="meta-item">${SVG.phone}<a href="tel:${esc(x.customer.phone)}">${esc(x.customer.phone)}</a></div>
            ${x.customer.email ? `<div class="meta-item">${SVG.mail}<span>${esc(x.customer.email)}</span></div>` : ""}
            <div class="meta-item">${SVG.pin}<span>${esc(x.customer.address)}, ${esc(x.customer.commune)} — ${String(x.wilaya.code).padStart(2, "0")} ${esc(x.wilaya.name)} · <b>${x.deliveryType === "home" ? "Domicile" : "Stop desk"}</b></span></div>
          </div>
          <div class="items-box">
            <ul class="items-list">${x.items.map((i) => `<li><span>${i.qty} × ${esc(i.name)}</span><span class="mono">${money(i.lineTotal)}</span></li>`).join("")}</ul>
            <div class="items-breakdown">
              <span>Sous-total ${money(x.subtotal)}${x.discount ? ` · Remise −${money(x.discount)} (${esc(x.promoCode)})` : ""}</span>
              <span>Livraison ${money(x.deliveryFee)}</span>
            </div>
          </div>
        </div>
        ${x.customer.notes ? `<div class="note-box">Note client : ${esc(x.customer.notes)}</div>` : ""}
        <div class="actions">
          <a class="wa-btn" href="${esc(x.whatsappLink)}" target="_blank" rel="noopener">${SVG.wa} Confirmer sur WhatsApp</a>
          <select data-id="${esc(x.id)}">${["new", "confirmed", "shipped", "delivered", "cancelled"].map((s) => `<option value="${s}" ${s === x.status ? "selected" : ""}>${STATUS_SINGLE[s]}</option>`).join("")}</select>
        </div>
      </article>`,
          )
          .join("")
      : '<div class="empty">Aucune commande ne correspond à ce filtre.</div>';
  }

  function renderProducts() {
    $("products-list").innerHTML = products.length
      ? products
          .map((p) => {
            const stockPill =
              p.stock === null
                ? '<span class="pill">Stock illimité</span>'
                : p.stock > 0
                  ? `<span class="badge ok">Stock : ${p.stock}</span>`
                  : '<span class="badge off">Rupture (0)</span>';
            return `
      <article class="card prod-card" data-active="${p.active ? "1" : "0"}">
        <div class="prod-row">
          <img class="prod-thumb" src="${esc(p.image || "/img/logo.png")}" alt="" />
          <div>
            <div class="prod-head-row">
              <div><b class="prod-name">${esc(p.name?.en || p.id)}</b> <span class="mono muted prod-id">${esc(p.id)}</span></div>
              <span class="order-total">${p.compareAtPrice ? `<s class="muted price-old">${money(p.compareAtPrice)}</s>` : ""}${money(p.price)}</span>
            </div>
            <div class="muted prod-short">${esc(p.shortDescription?.en || "")}</div>
            <div class="pills">
              <span class="badge ${p.active ? "ok" : "off"}">${p.active ? "Actif" : "Désactivé"}</span>
              <span class="pill">${esc(p.category)}</span>
              ${stockPill}
              ${p.badge ? `<span class="pill">${esc(p.badge)}</span>` : ""}
              <span class="pill">Ordre ${p.sortOrder}</span>
              <span class="pill">${(p.gallery || []).length} photo(s)</span>
            </div>
          </div>
          <div class="actions">
            <button class="btn sm" data-toggle-product="${esc(p.id)}" data-next="${p.active ? "0" : "1"}">${p.active ? "Désactiver" : "Activer"}</button>
            <button class="btn sm" data-edit-product="${esc(p.id)}">Modifier</button>
            <button class="btn sm danger" data-delete-product="${esc(p.id)}">Supprimer</button>
          </div>
        </div>
      </article>`;
          })
          .join("")
      : '<div class="empty">Aucun produit dans la base SQLite.</div>';
  }

  function renderDelivery() {
    const q = ($("delivery-search").value || "").trim().toLowerCase();
    const filtered = deliveryRates.filter(
      (r) =>
        !q ||
        String(r.code).includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.nameAr.includes(q),
    );
    $("delivery-rows").innerHTML = filtered
      .map(
        (r) => `
      <tr data-wcode="${r.code}">
        <td><span class="mono wilaya-code">${String(r.code).padStart(2, "0")}</span><b>${esc(r.name)}</b> <span class="muted font-ar">${esc(r.nameAr)}</span></td>
        <td><input type="number" min="0" data-field="homeFee" value="${r.homeFee}" /></td>
        <td><input type="number" min="0" data-field="deskFee" value="${r.deskFee ?? ""}" placeholder="Indispo" /></td>
        <td><input type="text" data-field="carrier" value="${esc(r.carrier)}" /></td>
        <td><input type="checkbox" class="tbl-check" data-field="active" ${r.active ? "checked" : ""} /></td>
        <td><button class="btn sm primary" data-save-rate="${r.code}">Sauver</button></td>
      </tr>`,
      )
      .join("");
  }

  function renderPromos() {
    $("promos-rows").innerHTML = promos.length
      ? promos
          .map(
            (p) => `
      <tr>
        <td class="mono fw-700">${esc(p.code)}</td>
        <td class="mono">−${p.percent}%</td>
        <td class="mono">${p.usesCount} / ${p.maxUses ?? "∞"}</td>
        <td>${p.expiresAt ? new Date(p.expiresAt).toLocaleDateString("fr-FR") : "—"}</td>
        <td class="muted">${p.subscriberEmail ? esc(p.subscriberEmail) : "Manuel"}</td>
        <td><span class="badge ${p.active ? "ok" : "off"}">${p.active ? "Actif" : "Désactivé"}</span></td>
        <td class="actions">
          <button class="btn sm" data-toggle-promo="${esc(p.code)}" data-next="${p.active ? "0" : "1"}">${p.active ? "Désactiver" : "Activer"}</button>
          <button class="btn sm danger" data-delete-promo="${esc(p.code)}">Supprimer</button>
        </td>
      </tr>`,
          )
          .join("")
      : '<tr><td colspan="7" class="muted">Aucun code promo.</td></tr>';

    $("subs-count").textContent = subscribers.length;
    $("subs-rows").innerHTML = subscribers.length
      ? subscribers
          .map(
            (s) => `
      <tr>
        <td>${esc(s.email)}</td>
        <td class="mono">${esc(s.code)}</td>
        <td class="mono">${esc(s.lang.toUpperCase())}</td>
        <td>${new Date(s.createdAt).toLocaleDateString("fr-FR")}</td>
        <td>${s.unsubscribedAt ? '<span class="badge off">Désinscrite</span>' : s.used ? '<span class="badge ok">Code utilisé</span>' : '<span class="badge">Active</span>'}</td>
      </tr>`,
          )
          .join("")
      : '<tr><td colspan="5" class="muted">Aucune abonnée.</td></tr>';
  }

  function syncBannersFromDom() {
    const cards = document.querySelectorAll("#banners-list .banner-item");
    if (!cards.length && draftBanners.length) return;
    draftBanners = Array.from(cards).map((el, idx) => ({
      id: el.dataset.bannerId || `banner-${idx + 1}`,
      active: el.querySelector(".b-active").checked,
      level: el.querySelector(".b-level").value,
      en: el.querySelector(".b-en").value.trim(),
      ar: el.querySelector(".b-ar").value.trim(),
    }));
  }

  function renderBanners() {
    const list = $("banners-list");
    if (!draftBanners.length) {
      list.innerHTML =
        '<p class="muted banners-empty">Aucune bannière configurée. Cliquez sur « + Ajouter une bannière » pour en créer une.</p>';
      return;
    }
    list.innerHTML = draftBanners
      .map(
        (b, idx) => `
      <div class="banner-item ${b.active ? "" : "is-off"}" data-banner-id="${esc(b.id)}" data-idx="${idx}">
        <div class="banner-item-head">
          <div class="banner-item-meta">
            <span class="banner-dot banner-dot--${esc(b.level || "normal")}"></span>
            <label class="switch"><input type="checkbox" class="b-active" ${b.active ? "checked" : ""} /> Afficher</label>
            <select class="b-level" aria-label="Apparence de la bannière">
              <option value="normal" ${b.level === "normal" ? "selected" : ""}>Standard (vert matcha)</option>
              <option value="danger" ${b.level === "danger" ? "selected" : ""}>Alerte (terracotta)</option>
              <option value="sand" ${b.level === "sand" ? "selected" : ""}>Sable (doux)</option>
            </select>
          </div>
          <div class="banner-controls">
            <button type="button" class="btn sm" data-banner-up="${idx}" ${idx === 0 ? "disabled" : ""} title="Monter">↑</button>
            <button type="button" class="btn sm" data-banner-down="${idx}" ${idx === draftBanners.length - 1 ? "disabled" : ""} title="Descendre">↓</button>
            <button type="button" class="btn sm danger" data-banner-del="${idx}">Supprimer</button>
          </div>
        </div>
        <div class="form-grid-2 mb-0">
          <div class="field"><label>Message (Anglais)</label><input type="text" class="b-en" value="${esc(b.en || "")}" placeholder="Ex: Cash on delivery · 58 wilayas" /></div>
          <div class="field"><label>Message (Arabe)</label><input type="text" class="b-ar font-ar" dir="rtl" value="${esc(b.ar || "")}" placeholder="مثال: الدفع عند الاستلام · 58 ولاية" /></div>
        </div>
      </div>`,
      )
      .join("");
  }

  function renderSettings() {
    if (!settings) return;
    draftBanners = Array.isArray(settings.announcements)
      ? settings.announcements.map((b) => ({ ...b }))
      : [];
    renderBanners();
    $("s-ig").value = settings.instagram || "";
    $("s-tt").value = settings.tiktok || "";
    const l = settings.legal || {};
    $("l-owner").value = l.ownerName || "";
    $("l-email").value = l.email || "";
    $("l-phone").value = l.phone || "";
    $("l-wa").value = l.whatsapp || "";
    $("l-carrier").value = l.carrier || "";
    $("l-days").value = l.deliveryDays || "";
    $("l-address").value = l.address || "";
    $("l-reg").value = l.registrationNumber || "";
    $("l-nif").value = l.nif || "";
  }

  function openEditor(product) {
    editingId = product ? product.id : null;
    $("editor-title").textContent = product ? `Modifier « ${product.id} »` : "Nouveau produit";
    $("editor-err").hidden = true;
    $("p-id").value = product ? product.id : "";
    $("p-id").disabled = Boolean(product);
    $("p-cat").value = product ? product.category : "accessory";
    $("p-badge").value = product?.badge || "";
    $("p-price").value = product ? product.price : "";
    $("p-compare").value = product?.compareAtPrice ?? "";
    $("p-stock").value = product?.stock ?? "";
    $("p-weight").value = product?.weightGrams ?? "";
    $("p-order").value = product?.sortOrder ?? products.length;
    $("p-active").checked = product ? Boolean(product.active) : true;
    $("p-featured").checked = product ? Boolean(product.featured) : false;
    $("p-name-en").value = product?.name?.en || "";
    $("p-name-ar").value = product?.name?.ar || "";
    $("p-short-en").value = product?.shortDescription?.en || "";
    $("p-short-ar").value = product?.shortDescription?.ar || "";
    $("p-desc-en").value = product?.description?.en || "";
    $("p-desc-ar").value = product?.description?.ar || "";
    $("p-gallery").value = (product?.gallery || []).join("\n");
    $("product-editor").hidden = false;
    $("product-editor").scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function closeEditor() {
    $("product-editor").hidden = true;
    editingId = null;
  }

  function switchTab(next) {
    tab = next;
    document.querySelectorAll(".tab-btn").forEach((b) =>
      b.classList.toggle("on", b.dataset.tab === tab),
    );
    ["orders", "products", "delivery", "promos", "settings"].forEach((t) => {
      $("panel-" + t).hidden = tab !== t;
    });
    $("new-product-btn").hidden = tab !== "products";
    if (tab === "delivery" && !deliveryRates.length) loadDelivery();
    if (tab === "promos") loadPromos();
    if (tab === "settings" && !settings) loadSettings();
  }

  $("logout-btn").addEventListener("click", async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    location.replace("/admin/login");
  });
  $("order-search").addEventListener("input", renderOrders);
  $("delivery-search").addEventListener("input", renderDelivery);
  $("new-product-btn").addEventListener("click", () => openEditor(null));
  $("editor-cancel").addEventListener("click", closeEditor);
  $("editor-cancel-2").addEventListener("click", closeEditor);

  document.addEventListener("click", async (e) => {
    const tb = e.target.closest("[data-tab]");
    if (tb) return switchTab(tb.dataset.tab);

    const f = e.target.closest("[data-f]");
    if (f) {
      filter = f.dataset.f;
      return renderOrders();
    }

    const tog = e.target.closest("[data-toggle-product]");
    if (tog) {
      const next = tog.dataset.next === "1";
      await api("/api/admin/products/" + encodeURIComponent(tog.dataset.toggleProduct), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: next }),
      });
      toast(next ? "Produit activé" : "Produit désactivé");
      return loadProducts();
    }

    const ed = e.target.closest("[data-edit-product]");
    if (ed) {
      const p = products.find((x) => x.id === ed.dataset.editProduct);
      if (p) openEditor(p);
      return;
    }

    const del = e.target.closest("[data-delete-product]");
    if (del) {
      const id = del.dataset.deleteProduct;
      if (!confirm(`Supprimer définitivement le produit « ${id} » ?`)) return;
      await api("/api/admin/products/" + encodeURIComponent(id), { method: "DELETE" });
      if (editingId === id) closeEditor();
      toast("Produit supprimé");
      return loadProducts();
    }

    const saveRate = e.target.closest("[data-save-rate]");
    if (saveRate) {
      const code = saveRate.dataset.saveRate;
      const tr = saveRate.closest("tr");
      const homeFee = Number(tr.querySelector('[data-field="homeFee"]').value);
      const deskRaw = tr.querySelector('[data-field="deskFee"]').value;
      const deskFee = deskRaw === "" ? null : Number(deskRaw);
      const carrier = tr.querySelector('[data-field="carrier"]').value.trim();
      const active = tr.querySelector('[data-field="active"]').checked;
      saveRate.disabled = true;
      const r = await api("/api/admin/delivery/" + code, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ homeFee, deskFee, carrier, active }),
      });
      saveRate.disabled = false;
      if (r.ok) toast(`Tarif wilaya ${String(code).padStart(2, "0")} enregistré`);
      return;
    }

    const togPromo = e.target.closest("[data-toggle-promo]");
    if (togPromo) {
      const code = togPromo.dataset.togglePromo;
      const p = promos.find((x) => x.code === code);
      if (!p) return;
      const next = togPromo.dataset.next === "1";
      await api("/api/admin/promos/" + encodeURIComponent(code), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...p, active: next }),
      });
      toast(next ? `Code ${code} activé` : `Code ${code} désactivé`);
      return loadPromos();
    }

    const delPromo = e.target.closest("[data-delete-promo]");
    if (delPromo) {
      const code = delPromo.dataset.deletePromo;
      if (!confirm(`Supprimer le code promo « ${code} » ?`)) return;
      await api("/api/admin/promos/" + encodeURIComponent(code), { method: "DELETE" });
      toast(`Code ${code} supprimé`);
      return loadPromos();
    }
  });

  $("product-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("editor-err").hidden = true;
    const payload = {
      id: $("p-id").value.trim(),
      category: $("p-cat").value,
      badge: $("p-badge").value || null,
      price: Number($("p-price").value),
      compareAtPrice: $("p-compare").value === "" ? null : Number($("p-compare").value),
      stock: $("p-stock").value === "" ? null : Number($("p-stock").value),
      weightGrams: $("p-weight").value === "" ? null : Number($("p-weight").value),
      sortOrder: Number($("p-order").value) || 0,
      active: $("p-active").checked,
      featured: $("p-featured").checked,
      name: {
        en: $("p-name-en").value.trim(),
        ar: $("p-name-ar").value.trim() || $("p-name-en").value.trim(),
      },
      shortDescription: {
        en: $("p-short-en").value.trim(),
        ar: $("p-short-ar").value.trim(),
      },
      description: {
        en: $("p-desc-en").value.trim(),
        ar: $("p-desc-ar").value.trim(),
      },
      gallery: $("p-gallery")
        .value.split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
    };
    const url = editingId
      ? "/api/admin/products/" + encodeURIComponent(editingId)
      : "/api/admin/products";
    const r = await api(url, {
      method: editingId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const d = await r.json();
    if (!r.ok) {
      $("editor-err").textContent = "Erreur : " + (d.error || "données invalides");
      $("editor-err").hidden = false;
      return;
    }
    closeEditor();
    toast("Produit enregistré");
    await loadProducts();
  });

  $("promo-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("promo-err").hidden = true;
    const payload = {
      code: $("pr-code").value.trim().toUpperCase(),
      percent: Number($("pr-percent").value),
      maxUses: $("pr-max").value === "" ? null : Number($("pr-max").value),
      expiresAt: $("pr-exp").value
        ? new Date($("pr-exp").value + "T23:59:59Z").toISOString()
        : null,
      active: true,
    };
    const r = await api("/api/admin/promos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const d = await r.json();
    if (!r.ok) {
      $("promo-err").textContent = "Erreur : " + (d.error || "invalide");
      $("promo-err").hidden = false;
      return;
    }
    $("promo-form").reset();
    $("pr-percent").value = "15";
    toast(`Code ${payload.code} enregistré`);
    await loadPromos();
  });

  $("btn-add-banner").addEventListener("click", () => {
    syncBannersFromDom();
    if (draftBanners.length >= 10) return toast("Maximum 10 bannières atteint");
    draftBanners.push({
      id: `b-${Date.now().toString(36)}`,
      active: true,
      level: "normal",
      en: "",
      ar: "",
    });
    renderBanners();
    const inputs = document.querySelectorAll("#banners-list .b-en");
    if (inputs.length) inputs[inputs.length - 1].focus();
  });

  $("banners-list").addEventListener("change", (e) => {
    const item = e.target.closest(".banner-item");
    if (!item) return;
    if (e.target.classList.contains("b-active")) {
      item.classList.toggle("is-off", !e.target.checked);
    } else if (e.target.classList.contains("b-level")) {
      const dot = item.querySelector(".banner-dot");
      if (dot) dot.className = `banner-dot banner-dot--${e.target.value}`;
    }
  });

  $("banners-list").addEventListener("click", (e) => {
    const up = e.target.closest("[data-banner-up]");
    if (up) {
      syncBannersFromDom();
      const i = Number(up.dataset.bannerUp);
      if (i > 0) {
        [draftBanners[i - 1], draftBanners[i]] = [draftBanners[i], draftBanners[i - 1]];
        renderBanners();
      }
      return;
    }
    const down = e.target.closest("[data-banner-down]");
    if (down) {
      syncBannersFromDom();
      const i = Number(down.dataset.bannerDown);
      if (i < draftBanners.length - 1) {
        [draftBanners[i], draftBanners[i + 1]] = [draftBanners[i + 1], draftBanners[i]];
        renderBanners();
      }
      return;
    }
    const del = e.target.closest("[data-banner-del]");
    if (del) {
      syncBannersFromDom();
      draftBanners.splice(Number(del.dataset.bannerDel), 1);
      renderBanners();
    }
  });

  $("settings-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("settings-err").hidden = true;
    syncBannersFromDom();
    const payload = {
      instagram: $("s-ig").value.trim(),
      tiktok: $("s-tt").value.trim(),
      announcements: draftBanners,
      legal: {
        ownerName: $("l-owner").value.trim(),
        email: $("l-email").value.trim(),
        phone: $("l-phone").value.trim(),
        whatsapp: $("l-wa").value.trim(),
        carrier: $("l-carrier").value.trim(),
        deliveryDays: $("l-days").value.trim(),
        address: $("l-address").value.trim(),
        registrationNumber: $("l-reg").value.trim(),
        nif: $("l-nif").value.trim(),
        lastUpdated: new Date().toISOString().slice(0, 10),
      },
    };
    const r = await api("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!r.ok) {
      const d = await r.json().catch(() => ({}));
      $("settings-err").textContent = "Erreur : " + (d.error || "invalide");
      $("settings-err").hidden = false;
      return;
    }
    settings = (await r.json()).settings;
    toast("Paramètres enregistrés");
  });

  document.addEventListener("change", async (e) => {
    const s = e.target.closest("select[data-id]");
    if (!s) return;
    await api("/api/admin/orders/" + encodeURIComponent(s.dataset.id), {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: s.value }),
    });
    const o = data.orders.find((x) => x.id === s.dataset.id);
    if (o) o.status = s.value;
    renderKpis();
    renderOrders();
    toast(`Commande ${s.dataset.id} → ${STATUS_SINGLE[s.value]}`);
  });

  Promise.all([loadOrders(), loadProducts()]);
  setInterval(loadOrders, 60000);
})();
