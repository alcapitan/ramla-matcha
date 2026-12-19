import { $, esc, toast, api, apiJson } from "../api.js";

export function createDeliveryTab() {
  let rates = [];

  function render() {
    const q = ($("delivery-search").value || "").trim().toLowerCase();
    const list = rates.filter((r) => !q || String(r.code).includes(q) || r.name.toLowerCase().includes(q) || r.nameAr.includes(q));
    $("delivery-rows").innerHTML = list.map((r) => `
      <tr data-wcode="${r.code}">
        <td><span class="mono wilaya-code">${String(r.code).padStart(2, "0")}</span><b>${esc(r.name)}</b> <span class="muted font-ar">${esc(r.nameAr)}</span></td>
        <td><input type="number" min="0" data-field="homeFee" value="${r.homeFee}" /></td>
        <td><input type="number" min="0" data-field="deskFee" value="${r.deskFee ?? ""}" placeholder="Indispo" /></td>
        <td><input type="text" data-field="carrier" value="${esc(r.carrier)}" /></td>
        <td><input type="checkbox" class="tbl-check" data-field="active" ${r.active ? "checked" : ""} /></td>
        <td><button class="btn sm primary" data-save-rate="${r.code}">Sauver</button></td>
      </tr>`).join("");
  }

  $("delivery-search").addEventListener("input", render);
  $("delivery-rows").addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-save-rate]");
    if (!btn) return;
    const code = btn.dataset.saveRate, tr = btn.closest("tr");
    const deskRaw = tr.querySelector('[data-field="deskFee"]').value;
    btn.disabled = true;
    const r = await apiJson("/api/admin/delivery/" + code, "PATCH", {
      homeFee: Number(tr.querySelector('[data-field="homeFee"]').value),
      deskFee: deskRaw === "" ? null : Number(deskRaw),
      carrier: tr.querySelector('[data-field="carrier"]').value.trim(),
      active: tr.querySelector('[data-field="active"]').checked,
    });
    btn.disabled = false;
    if (r.ok) toast(`Tarif wilaya ${String(code).padStart(2, "0")} enregistré`);
  });

  return {
    isLoaded: () => rates.length > 0,
    async load() {
      rates = (await (await api("/api/admin/delivery")).json()).rates || [];
      render();
    },
  };
}
