import { $, esc, toast, api, apiJson } from "../api.js";

const LEGAL_MAP = [
  ["l-owner", "ownerName"], ["l-email", "email"], ["l-phone", "phone"],
  ["l-wa", "whatsapp"], ["l-carrier", "carrier"], ["l-days", "deliveryDays"],
  ["l-address", "address"], ["l-reg", "registrationNumber"], ["l-nif", "nif"],
];

export function createSettingsTab() {
  let settings = null;
  let draftBanners = [];

  function syncBanners() {
    const cards = document.querySelectorAll("#banners-list .banner-item");
    if (!cards.length && draftBanners.length) return;
    draftBanners = [...cards].map((el, idx) => ({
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
      list.innerHTML = '<p class="muted banners-empty">Aucune bannière configurée. Cliquez sur « + Ajouter une bannière » pour en créer une.</p>';
      return;
    }
    list.innerHTML = draftBanners.map((b, idx) => `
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
      </div>`).join("");
  }

  function render() {
    if (!settings) return;
    draftBanners = Array.isArray(settings.announcements) ? settings.announcements.map((b) => ({ ...b })) : [];
    renderBanners();
    $("s-ig").value = settings.instagram || "";
    $("s-tt").value = settings.tiktok || "";
    const l = settings.legal || {};
    LEGAL_MAP.forEach(([id, key]) => ($(id).value = l[key] || ""));
  }

  $("btn-add-banner").addEventListener("click", () => {
    syncBanners();
    if (draftBanners.length >= 10) return toast("Maximum 10 bannières atteint");
    draftBanners.push({ id: `b-${Date.now().toString(36)}`, active: true, level: "normal", en: "", ar: "" });
    renderBanners();
    const inputs = document.querySelectorAll("#banners-list .b-en");
    inputs[inputs.length - 1]?.focus();
  });

  $("banners-list").addEventListener("change", (e) => {
    const item = e.target.closest(".banner-item");
    if (!item) return;
    if (e.target.classList.contains("b-active")) item.classList.toggle("is-off", !e.target.checked);
    else if (e.target.classList.contains("b-level")) {
      const dot = item.querySelector(".banner-dot");
      if (dot) dot.className = `banner-dot banner-dot--${e.target.value}`;
    }
  });

  $("banners-list").addEventListener("click", (e) => {
    const up = e.target.closest("[data-banner-up]");
    const down = e.target.closest("[data-banner-down]");
    const del = e.target.closest("[data-banner-del]");
    if (!up && !down && !del) return;
    syncBanners();
    if (up) {
      const i = Number(up.dataset.bannerUp);
      if (i > 0) [draftBanners[i - 1], draftBanners[i]] = [draftBanners[i], draftBanners[i - 1]];
    } else if (down) {
      const i = Number(down.dataset.bannerDown);
      if (i < draftBanners.length - 1) [draftBanners[i], draftBanners[i + 1]] = [draftBanners[i + 1], draftBanners[i]];
    } else {
      draftBanners.splice(Number(del.dataset.bannerDel), 1);
    }
    renderBanners();
  });

  $("settings-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("settings-err").hidden = true;
    syncBanners();
    const legal = Object.fromEntries(LEGAL_MAP.map(([id, key]) => [key, $(id).value.trim()]));
    legal.lastUpdated = new Date().toISOString().slice(0, 10);
    const r = await apiJson("/api/admin/settings", "PATCH", {
      instagram: $("s-ig").value.trim(),
      tiktok: $("s-tt").value.trim(),
      announcements: draftBanners,
      legal,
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

  return {
    isLoaded: () => Boolean(settings),
    async load() {
      settings = (await (await api("/api/admin/settings")).json()).settings;
      render();
    },
  };
}
