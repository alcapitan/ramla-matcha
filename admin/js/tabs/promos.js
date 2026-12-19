import { $, esc, toast, api, apiJson } from "../api.js";

export function createPromosTab() {
  let promos = [], subscribers = [];

  function render() {
    $("promos-rows").innerHTML = promos.length
      ? promos.map((p) => `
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
        </tr>`).join("")
      : '<tr><td colspan="7" class="muted">Aucun code promo.</td></tr>';

    $("subs-count").textContent = subscribers.length;
    $("subs-rows").innerHTML = subscribers.length
      ? subscribers.map((s) => `
        <tr>
          <td>${esc(s.email)}</td>
          <td class="mono">${esc(s.code)}</td>
          <td class="mono">${esc(s.lang.toUpperCase())}</td>
          <td>${new Date(s.createdAt).toLocaleDateString("fr-FR")}</td>
          <td>${s.unsubscribedAt ? '<span class="badge off">Désinscrite</span>' : s.used ? '<span class="badge ok">Code utilisé</span>' : '<span class="badge">Active</span>'}</td>
        </tr>`).join("")
      : '<tr><td colspan="5" class="muted">Aucune abonnée.</td></tr>';
  }

  async function load() {
    const d = await (await api("/api/admin/promos")).json();
    promos = d.promos || [];
    subscribers = d.subscribers || [];
    render();
  }

  $("promos-rows").addEventListener("click", async (e) => {
    const tog = e.target.closest("[data-toggle-promo]");
    if (tog) {
      const code = tog.dataset.togglePromo, p = promos.find((x) => x.code === code);
      if (!p) return;
      const next = tog.dataset.next === "1";
      await apiJson("/api/admin/promos/" + encodeURIComponent(code), "PATCH", { ...p, active: next });
      toast(next ? `Code ${code} activé` : `Code ${code} désactivé`);
      return load();
    }
    const del = e.target.closest("[data-delete-promo]");
    if (del) {
      const code = del.dataset.deletePromo;
      if (!confirm(`Supprimer le code promo « ${code} » ?`)) return;
      await api("/api/admin/promos/" + encodeURIComponent(code), { method: "DELETE" });
      toast(`Code ${code} supprimé`);
      return load();
    }
  });

  $("promo-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("promo-err").hidden = true;
    const payload = {
      code: $("pr-code").value.trim().toUpperCase(),
      percent: Number($("pr-percent").value),
      maxUses: $("pr-max").value === "" ? null : Number($("pr-max").value),
      expiresAt: $("pr-exp").value ? new Date($("pr-exp").value + "T23:59:59Z").toISOString() : null,
      active: true,
    };
    const r = await apiJson("/api/admin/promos", "POST", payload);
    const d = await r.json();
    if (!r.ok) { $("promo-err").textContent = "Erreur : " + (d.error || "invalide"); $("promo-err").hidden = false; return; }
    $("promo-form").reset();
    $("pr-percent").value = "15";
    toast(`Code ${payload.code} enregistré`);
    await load();
  });

  return { load };
}
