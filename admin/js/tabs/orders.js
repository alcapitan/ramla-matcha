import { $, esc, money, toast, api, apiJson } from "../api.js";

const LABEL = { all: "Toutes", new: "Nouvelles", confirmed: "Confirmées", shipped: "Expédiées", delivered: "Livrées", cancelled: "Annulées" };
const SINGLE = { new: "Nouvelle", confirmed: "Confirmée", shipped: "Expédiée", delivered: "Livrée", cancelled: "Annulée" };
const SVG = {
  phone: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
  pin: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>',
  mail: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>',
  wa: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>',
};

export function createOrdersTab(onChange) {
  let data = { orders: [], subscribers: 0 };
  let filter = "new";

  function render() {
    const o = data.orders;
    const q = ($("order-search").value || "").trim().toLowerCase();
    $("filters").innerHTML = Object.keys(LABEL)
      .map((k) => `<button data-f="${k}" class="${k === filter ? "on" : ""}">${LABEL[k]} (${k === "all" ? o.length : o.filter((x) => x.status === k).length})</button>`)
      .join("");
    const list = (filter === "all" ? o : o.filter((x) => x.status === filter)).filter(
      (x) => !q || `${x.id} ${x.customer.firstName} ${x.customer.lastName} ${x.customer.phone} ${x.wilaya.name} ${x.customer.commune}`.toLowerCase().includes(q),
    );
    $("list").innerHTML = list.length
      ? list.map((x) => `
        <article class="card order" data-status="${esc(x.status)}">
          <div class="card-head">
            <div class="order-head-meta">
              <span class="order-id">${esc(x.id)}</span>
              <span class="badge ${esc(x.status)}">${SINGLE[x.status] || esc(x.status)}</span>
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
            <select data-id="${esc(x.id)}">${Object.keys(SINGLE).map((s) => `<option value="${s}" ${s === x.status ? "selected" : ""}>${SINGLE[s]}</option>`).join("")}</select>
          </div>
        </article>`).join("")
      : '<div class="empty">Aucune commande ne correspond à ce filtre.</div>';
  }

  $("order-search").addEventListener("input", render);
  $("filters").addEventListener("click", (e) => {
    const f = e.target.closest("[data-f]");
    if (f) { filter = f.dataset.f; render(); }
  });
  $("list").addEventListener("change", async (e) => {
    const s = e.target.closest("select[data-id]");
    if (!s) return;
    await apiJson("/api/admin/orders/" + encodeURIComponent(s.dataset.id), "PATCH", { status: s.value });
    const o = data.orders.find((x) => x.id === s.dataset.id);
    if (o) o.status = s.value;
    onChange();
    render();
    toast(`Commande ${s.dataset.id} → ${SINGLE[s.value]}`);
  });

  return {
    getData: () => data,
    async load() {
      data = await (await api("/api/admin/orders")).json();
      onChange();
      render();
    },
  };
}
