(async function () {
  const R = window.Ramla;
  const shop = await R.shop();
  const form = document.getElementById("co-form");
  const $ = (id) => document.getElementById(id);
  let promo = null;

  const items = () =>
    R.cart
      .items()
      .map((i) => ({ ...i, p: shop.products.find((p) => p.id === i.id) }))
      .filter((i) => i.p);
  if (!items().length) {
    location.replace("/cart");
    return;
  }

  function selectedWilaya() {
    const code = $("wilaya").value;
    if (!code) return null;
    return shop.wilayas.find((w) => String(w.code) === String(code)) || null;
  }

  function feeFor(type) {
    const w = selectedWilaya();
    if (!w) return null;
    return type === "desk" ? w.deskFee : w.homeFee;
  }

  const fee = () => ($("wilaya").value ? feeFor(form.deliveryType.value) : null);

  function wilayas() {
    const sel = $("wilaya");
    const cur = sel.value;
    sel.innerHTML =
      `<option value="">${R.t("co.wilayaPick")}</option>` +
      shop.wilayas
        .map(
          (w) =>
            `<option value="${w.code}">${String(w.code).padStart(2, "0")} — ${R.esc(R.lang() === "ar" ? w.nameAr : w.name)}</option>`,
        )
        .join("");
    sel.value = cur;
  }

  function summary() {
    const its = items();
    if (!its.length) {
      location.replace("/cart");
      return;
    }
    const overbooked = its.filter((i) => i.qty > R.maxQty(i.p));
    const errEl = $("form-error");
    const submitBtn = $("submit");
    if (overbooked.length) {
      errEl.textContent = R.t("stock.overbooked");
      errEl.classList.add("show");
      submitBtn.disabled = true;
    } else if (errEl.textContent === R.t("stock.overbooked")) {
      errEl.classList.remove("show");
      submitBtn.disabled = false;
    }
    $("mini-items").innerHTML = its
      .map((i) => {
        const max = R.maxQty(i.p);
        const warn =
          i.qty > max
            ? `<div class="checkout-item-warn">${max <= 0 ? R.t("btn.outOfStock") : R.t("stock.limit").replace("{{n}}", String(max))}</div>`
            : "";
        return `<div class="line"><span>${R.esc(R.pname(i.p))} × ${i.qty}${warn}</span><span>${R.money(i.p.price * i.qty)}</span></div>`;
      })
      .join("");
    const sub = its.reduce((s, i) => s + i.p.price * i.qty, 0);
    const disc = promo ? Math.round((sub * promo.percent) / 100) : 0;

    const deskRadio = form.querySelector('input[name="deliveryType"][value="desk"]');
    const hasWilaya = Boolean(selectedWilaya());
    const deskOff = hasWilaya && feeFor("desk") == null;
    deskRadio.disabled = deskOff;
    deskRadio.closest("label").style.opacity = deskOff ? ".45" : "";
    if (deskOff && deskRadio.checked) {
      form.querySelector('input[name="deliveryType"][value="home"]').checked = true;
    }

    const f = fee();
    $("sum-sub").textContent = R.money(sub);
    $("sum-disc-line").hidden = !disc;
    $("sum-disc").textContent = "−" + R.money(disc);
    $("sum-ship").textContent = f == null ? R.t("co.pickWilaya") : R.money(f);
    $("sum-ship").style.fontFamily = f == null ? "inherit" : "";
    $("sum-total").textContent = R.money(sub - disc + (f || 0));
    document.querySelectorAll("[data-fee]").forEach((el) => {
      if (!hasWilaya) {
        el.textContent = "";
        return;
      }
      const v = feeFor(el.dataset.fee);
      el.textContent = v == null ? R.t("co.unavailable") : R.money(v);
    });
  }

  async function applyPromo(silent) {
    const code = $("promo").value.trim().toUpperCase();
    const msg = $("promo-msg");
    promo = null;
    msg.className = "promo-msg";
    msg.textContent = "";
    if (!code) {
      summary();
      return;
    }
    try {
      const r = await fetch("/api/validate-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const d = await r.json();
      if (d.valid) {
        promo = { code, percent: d.percent };
        msg.className = "promo-msg ok";
        msg.textContent = R.t("co.promoOk").replace("10", String(d.percent));
      } else if (!silent) {
        msg.className = "promo-msg bad";
        msg.textContent = R.t(d.reason === "used" ? "co.promoUsed" : "co.promoUnknown");
      }
    } catch {
      /* réseau */
    }
    summary();
  }

  function validPhone(v) {
    let p = v.replace(/[\s.\-()]/g, "");
    if (p.startsWith("+213")) p = "0" + p.slice(4);
    else if (p.startsWith("00213")) p = "0" + p.slice(5);
    else if (/^[5-7]\d{8}$/.test(p)) p = "0" + p;
    return /^0[5-7]\d{8}$/.test(p) ? p : null;
  }

  function validate() {
    let ok = true;
    const mark = (id, bad) => {
      $(id).closest(".field").classList.toggle("invalid", bad);
      if (bad) ok = false;
    };
    ["firstName", "lastName", "commune", "address", "wilaya"].forEach((id) =>
      mark(id, !$(id).value.trim()),
    );
    mark("phone", !validPhone($("phone").value));
    const em = $("email").value.trim();
    mark("email", !!em && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em));
    const t = $("acceptTerms").checked;
    $("terms-wrap").classList.toggle("invalid", !t);
    if (!t) ok = false;
    return ok;
  }

  wilayas();
  summary();
  try {
    const saved = JSON.parse(localStorage.getItem("ramla_code"));
    if (saved) {
      $("promo").value = saved;
      applyPromo(true);
    }
  } catch {}

  $("apply").addEventListener("click", () => applyPromo(false));
  $("promo").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      applyPromo(false);
    }
  });
  $("wilaya").addEventListener("change", summary);
  form.addEventListener("change", (e) => {
    if (e.target.name === "deliveryType") summary();
  });
  form.addEventListener("input", (e) => {
    const f = e.target.closest(".field.invalid");
    if (f) f.classList.remove("invalid");
  });
  $("acceptTerms").addEventListener("change", () =>
    $("terms-wrap").classList.remove("invalid"),
  );
  document.addEventListener("langchange", () => {
    wilayas();
    summary();
    if ($("promo-msg").textContent) applyPromo(false);
  });
  document.addEventListener("cartchange", summary);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = $("form-error");
    err.classList.remove("show");
    if (items().some((i) => i.qty > R.maxQty(i.p))) {
      err.textContent = R.t("stock.overbooked");
      err.classList.add("show");
      err.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (!validate()) {
      err.textContent = $("acceptTerms").checked
        ? R.t("co.fixErrors")
        : R.t("co.termsErr");
      err.classList.add("show");
      document.querySelector(".field.invalid input, .field.invalid select")?.focus();
      return;
    }
    const btn = $("submit");
    btn.disabled = true;
    btn.textContent = R.t("co.sending");
    const body = {
      lang: R.lang(),
      customer: {
        firstName: $("firstName").value,
        lastName: $("lastName").value,
        phone: validPhone($("phone").value),
        email: $("email").value,
        commune: $("commune").value,
        address: $("address").value,
        notes: $("notes").value,
      },
      wilaya: $("wilaya").value,
      deliveryType: form.deliveryType.value,
      acceptTerms: $("acceptTerms").checked,
      items: R.cart.items().map(({ id, qty }) => ({ id, qty })),
      promoCode: promo ? promo.code : null,
    };
    try {
      const r = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const d = await r.json();
      if (!r.ok) {
        if (d.fields) {
          d.fields.forEach((f) => {
            const el = $(f);
            if (el) el.closest(".field")?.classList.add("invalid");
          });
          if (d.fields.includes("promoCode")) {
            promo = null;
            $("promo-msg").className = "promo-msg bad";
            $("promo-msg").textContent = R.t("co.promoUsed");
            summary();
          }
        }
        throw new Error(d.error || "server");
      }
      R.cart.clear();
      try {
        localStorage.removeItem("ramla_code");
      } catch {}
      location.href = "/thanks?id=" + encodeURIComponent(d.id);
    } catch (ex) {
      err.textContent =
        ex.message === "out_of_stock"
          ? R.t("stock.overbooked")
          : ex.message === "validation"
            ? R.t("co.fixErrors")
            : R.t("co.serverErr");
      err.classList.add("show");
      btn.disabled = false;
      btn.textContent = R.t("co.confirm");
      err.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  });
})();
