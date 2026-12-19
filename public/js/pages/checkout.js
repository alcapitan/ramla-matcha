import { $, $$, esc, ls } from "../core/dom.js";
import { getLang, t, money, onLangChange } from "../core/i18n.js";
import { getShop, pname, maxQty } from "../core/shop.js";
import { cart, onCartChange } from "../core/cart.js";

const shop = await getShop();
const form = $("co-form");
let promo = null;

const getItems = () => cart.items().map((i) => ({ ...i, p: shop.products.find((p) => p.id === i.id) })).filter((i) => i.p);
const getWilaya = () => shop.wilayas.find((w) => String(w.code) === String($("wilaya").value)) || null;
const feeFor = (type) => { const w = getWilaya(); return w ? (type === "desk" ? w.deskFee : w.homeFee) : null; };

function validPhone(v) {
  let p = v.replace(/[\s.\-()]/g, "");
  if (p.startsWith("+213")) p = "0" + p.slice(4);
  else if (p.startsWith("00213")) p = "0" + p.slice(5);
  else if (/^[5-7]\d{8}$/.test(p)) p = "0" + p;
  return /^0[5-7]\d{8}$/.test(p) ? p : null;
}

if (!getItems().length) {
  location.replace("/cart");
} else {
  function renderWilayas() {
    const sel = $("wilaya"), cur = sel.value;
    sel.innerHTML =
      `<option value="">${t("co.wilayaPick")}</option>` +
      shop.wilayas.map((w) => `<option value="${w.code}">${String(w.code).padStart(2, "0")} — ${esc(getLang() === "ar" ? w.nameAr : w.name)}</option>`).join("");
    sel.value = cur;
  }

  function renderSummary() {
    const items = getItems();
    if (!items.length) return location.replace("/cart");

    const overbooked = items.some((i) => i.qty > maxQty(i.p));
    const errEl = $("form-error"), submitBtn = $("submit");
    if (overbooked) {
      errEl.textContent = t("stock.overbooked");
      errEl.classList.add("show");
      submitBtn.disabled = true;
    } else if (errEl.textContent === t("stock.overbooked")) {
      errEl.classList.remove("show");
      submitBtn.disabled = false;
    }

    $("mini-items").innerHTML = items.map((i) => {
      const max = maxQty(i.p);
      const warn = i.qty > max ? `<div class="checkout-item-warn">${max <= 0 ? t("btn.outOfStock") : t("stock.limit").replace("{{n}}", String(max))}</div>` : "";
      return `<div class="line"><span>${esc(pname(i.p))} × ${i.qty}${warn}</span><span>${money(i.p.price * i.qty)}</span></div>`;
    }).join("");

    const sub = items.reduce((s, i) => s + i.p.price * i.qty, 0);
    const disc = promo ? Math.round((sub * promo.percent) / 100) : 0;
    const hasW = Boolean(getWilaya());
    const deskRadio = form.querySelector('input[name="deliveryType"][value="desk"]');
    const deskOff = hasW && feeFor("desk") == null;
    deskRadio.disabled = deskOff;
    deskRadio.closest("label").style.opacity = deskOff ? ".45" : "";
    if (deskOff && deskRadio.checked) form.querySelector('input[name="deliveryType"][value="home"]').checked = true;

    const fee = hasW ? feeFor(form.deliveryType.value) : null;
    $("sum-sub").textContent = money(sub);
    $("sum-disc-line").hidden = !disc;
    $("sum-disc").textContent = "−" + money(disc);
    $("sum-ship").textContent = fee == null ? t("co.pickWilaya") : money(fee);
    $("sum-ship").style.fontFamily = fee == null ? "inherit" : "";
    $("sum-total").textContent = money(sub - disc + (fee || 0));
    $$("[data-fee]").forEach((el) => {
      if (!hasW) { el.textContent = ""; return; }
      const v = feeFor(el.dataset.fee);
      el.textContent = v == null ? t("co.unavailable") : money(v);
    });
  }

  async function applyPromo(silent) {
    const code = $("promo").value.trim().toUpperCase();
    const msg = $("promo-msg");
    promo = null;
    msg.className = "promo-msg";
    msg.textContent = "";
    if (!code) return renderSummary();
    try {
      const r = await fetch("/api/validate-code", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
      const d = await r.json();
      if (d.valid) {
        promo = { code, percent: d.percent };
        msg.className = "promo-msg ok";
        msg.textContent = t("co.promoOk").replace("10", String(d.percent));
      } else if (!silent) {
        msg.className = "promo-msg bad";
        msg.textContent = t(d.reason === "used" ? "co.promoUsed" : "co.promoUnknown");
      }
    } catch {}
    renderSummary();
  }

  function validate() {
    let ok = true;
    const mark = (id, bad) => { $(id).closest(".field").classList.toggle("invalid", bad); if (bad) ok = false; };
    ["firstName", "lastName", "commune", "address", "wilaya"].forEach((id) => mark(id, !$(id).value.trim()));
    mark("phone", !validPhone($("phone").value));
    const em = $("email").value.trim();
    mark("email", Boolean(em) && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em));
    const accepted = $("acceptTerms").checked;
    $("terms-wrap").classList.toggle("invalid", !accepted);
    return ok && accepted;
  }

  renderWilayas();
  renderSummary();
  const savedCode = ls.get("ramla_code");
  if (savedCode) { $("promo").value = savedCode; applyPromo(true); }

  $("apply").addEventListener("click", () => applyPromo(false));
  $("promo").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); applyPromo(false); } });
  $("wilaya").addEventListener("change", renderSummary);
  form.addEventListener("change", (e) => { if (e.target.name === "deliveryType") renderSummary(); });
  form.addEventListener("input", (e) => e.target.closest(".field.invalid")?.classList.remove("invalid"));
  $("acceptTerms").addEventListener("change", () => $("terms-wrap").classList.remove("invalid"));
  onLangChange(() => { renderWilayas(); renderSummary(); if ($("promo-msg").textContent) applyPromo(false); });
  onCartChange(renderSummary);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = $("form-error");
    err.classList.remove("show");
    if (getItems().some((i) => i.qty > maxQty(i.p))) {
      err.textContent = t("stock.overbooked");
      err.classList.add("show");
      return err.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    if (!validate()) {
      err.textContent = $("acceptTerms").checked ? t("co.fixErrors") : t("co.termsErr");
      err.classList.add("show");
      return document.querySelector(".field.invalid input, .field.invalid select")?.focus();
    }
    const btn = $("submit");
    btn.disabled = true;
    btn.textContent = t("co.sending");
    try {
      const r = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lang: getLang(),
          customer: {
            firstName: $("firstName").value, lastName: $("lastName").value,
            phone: validPhone($("phone").value), email: $("email").value,
            commune: $("commune").value, address: $("address").value, notes: $("notes").value,
          },
          wilaya: $("wilaya").value,
          deliveryType: form.deliveryType.value,
          acceptTerms: $("acceptTerms").checked,
          items: cart.items().map(({ id, qty }) => ({ id, qty })),
          promoCode: promo?.code ?? null,
        }),
      });
      const d = await r.json();
      if (!r.ok) {
        d.fields?.forEach((f) => $(f)?.closest(".field")?.classList.add("invalid"));
        if (d.fields?.includes("promoCode")) {
          promo = null;
          $("promo-msg").className = "promo-msg bad";
          $("promo-msg").textContent = t("co.promoUsed");
          renderSummary();
        }
        throw new Error(d.error || "server");
      }
      cart.clear();
      ls.remove("ramla_code");
      location.href = "/thanks?id=" + encodeURIComponent(d.id);
    } catch (ex) {
      err.textContent = ex.message === "out_of_stock" ? t("stock.overbooked") : ex.message === "validation" ? t("co.fixErrors") : t("co.serverErr");
      err.classList.add("show");
      btn.disabled = false;
      btn.textContent = t("co.confirm");
      err.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  });
}
