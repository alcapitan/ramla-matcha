import { $, esc, money, toast, api, apiJson } from "../api.js";

const numOrNull = (id) => ($(id).value === "" ? null : Number($(id).value));

export function createProductsTab(onChange) {
  let products = [];
  let editingId = null;

  function render() {
    $("products-list").innerHTML = products.length
      ? products.map((p) => {
          const stock = p.stock === null ? '<span class="pill">Stock illimité</span>' : p.stock > 0 ? `<span class="badge ok">Stock : ${p.stock}</span>` : '<span class="badge off">Rupture (0)</span>';
          return `<article class="card prod-card" data-active="${p.active ? "1" : "0"}">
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
                  <span class="pill">${esc(p.category)}</span>${stock}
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
        }).join("")
      : '<div class="empty">Aucun produit dans la base SQLite.</div>';
  }

  function openEditor(p) {
    editingId = p?.id ?? null;
    $("editor-title").textContent = p ? `Modifier « ${p.id} »` : "Nouveau produit";
    $("editor-err").hidden = true;
    $("p-id").value = p?.id || "";
    $("p-id").disabled = Boolean(p);
    $("p-cat").value = p?.category || "accessory";
    $("p-badge").value = p?.badge || "";
    $("p-price").value = p ? p.price : "";
    $("p-compare").value = p?.compareAtPrice ?? "";
    $("p-stock").value = p?.stock ?? "";
    $("p-weight").value = p?.weightGrams ?? "";
    $("p-order").value = p?.sortOrder ?? products.length;
    $("p-active").checked = p ? Boolean(p.active) : true;
    $("p-featured").checked = Boolean(p?.featured);
    $("p-name-en").value = p?.name?.en || "";
    $("p-name-ar").value = p?.name?.ar || "";
    $("p-short-en").value = p?.shortDescription?.en || "";
    $("p-short-ar").value = p?.shortDescription?.ar || "";
    $("p-desc-en").value = p?.description?.en || "";
    $("p-desc-ar").value = p?.description?.ar || "";
    $("p-gallery").value = (p?.gallery || []).join("\n");
    $("product-editor").hidden = false;
    $("product-editor").scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  const closeEditor = () => { $("product-editor").hidden = true; editingId = null; };

  async function load() {
    products = (await (await api("/api/admin/products")).json()).products || [];
    onChange();
    render();
  }

  $("new-product-btn").addEventListener("click", () => openEditor(null));
  $("editor-cancel").addEventListener("click", closeEditor);
  $("editor-cancel-2").addEventListener("click", closeEditor);

  $("products-list").addEventListener("click", async (e) => {
    const tog = e.target.closest("[data-toggle-product]");
    if (tog) {
      const next = tog.dataset.next === "1";
      await apiJson("/api/admin/products/" + encodeURIComponent(tog.dataset.toggleProduct), "PATCH", { active: next });
      toast(next ? "Produit activé" : "Produit désactivé");
      return load();
    }
    const ed = e.target.closest("[data-edit-product]");
    if (ed) { const p = products.find((x) => x.id === ed.dataset.editProduct); if (p) openEditor(p); return; }
    const del = e.target.closest("[data-delete-product]");
    if (del) {
      const id = del.dataset.deleteProduct;
      if (!confirm(`Supprimer définitivement le produit « ${id} » ?`)) return;
      await api("/api/admin/products/" + encodeURIComponent(id), { method: "DELETE" });
      if (editingId === id) closeEditor();
      toast("Produit supprimé");
      return load();
    }
  });

  $("product-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("editor-err").hidden = true;
    const nameEn = $("p-name-en").value.trim();
    const payload = {
      id: $("p-id").value.trim(), category: $("p-cat").value, badge: $("p-badge").value || null,
      price: Number($("p-price").value), compareAtPrice: numOrNull("p-compare"),
      stock: numOrNull("p-stock"), weightGrams: numOrNull("p-weight"),
      sortOrder: Number($("p-order").value) || 0, active: $("p-active").checked, featured: $("p-featured").checked,
      name: { en: nameEn, ar: $("p-name-ar").value.trim() || nameEn },
      shortDescription: { en: $("p-short-en").value.trim(), ar: $("p-short-ar").value.trim() },
      description: { en: $("p-desc-en").value.trim(), ar: $("p-desc-ar").value.trim() },
      gallery: $("p-gallery").value.split("\n").map((s) => s.trim()).filter(Boolean),
    };
    const url = editingId ? "/api/admin/products/" + encodeURIComponent(editingId) : "/api/admin/products";
    const r = await apiJson(url, editingId ? "PATCH" : "POST", payload);
    const d = await r.json();
    if (!r.ok) { $("editor-err").textContent = "Erreur : " + (d.error || "données invalides"); $("editor-err").hidden = false; return; }
    closeEditor();
    toast("Produit enregistré");
    await load();
  });

  return { getProducts: () => products, load };
}
