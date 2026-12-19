(async function () {
  const R = window.Ramla;
  const shop = await R.shop();
  const pathMatch = location.pathname.match(/^\/product\/([^/]+)/);
  const requestedId = pathMatch
    ? decodeURIComponent(pathMatch[1])
    : new URLSearchParams(location.search).get("id");
  const p = requestedId
    ? shop.products.find((x) => x.id === requestedId)
    : await R.flagship();

  if (!p) {
    document
      .querySelectorAll("[data-matcha-only]")
      .forEach((el) => (el.hidden = true));
    document.querySelector(".pdp").innerHTML =
      `<div class="empty pdp-empty"><p class="muted">${R.t("shop.unavailable")}</p><a class="btn" href="/shop">${R.t("nav.shop")}</a></div>`;
    return;
  }

  const isMatcha = p.category === "matcha";
  document
    .querySelectorAll("[data-matcha-only]")
    .forEach((el) => (el.hidden = !isMatcha));

  const g = document.getElementById("gallery");
  const thumbs = document.getElementById("thumbs");
  const dots = g.querySelector(".gallery-dots");
  const gallery =
    p.gallery && p.gallery.length ? p.gallery : [p.image].filter(Boolean);
  const isVideo = (src) => /\.(mp4|webm|mov)$/i.test(src);

  gallery.forEach((src, i) => {
    const navEl = g.querySelector(".gallery-nav");
    if (isVideo(src)) {
      const vid = document.createElement("video");
      vid.src = src;
      vid.muted = false;
      vid.loop = true;
      vid.playsInline = true;
      vid.controls = true;
      vid.preload = "metadata";
      vid.setAttribute("aria-label", R.pname(p));
      g.insertBefore(vid, navEl);
    } else {
      const img = document.createElement("img");
      img.src = src;
      img.alt = R.pname(p);
      img.decoding = "async";
      if (i > 1) img.loading = "lazy";
      g.insertBefore(img, navEl);
    }
  });

  const hasMulti = gallery.length > 1;
  g.querySelector(".prev").hidden = !hasMulti;
  g.querySelector(".next").hidden = !hasMulti;
  dots.hidden = !hasMulti;
  thumbs.hidden = !hasMulti;
  if (hasMulti) {
    thumbs.innerHTML = gallery
      .map((src, i) =>
        isVideo(src)
          ? `<button aria-label="${i + 1}"><video src="${src}#t=0.1" muted preload="metadata" playsinline></video><span class="thumb-play" aria-hidden="true">▶</span></button>`
          : `<button aria-label="${i + 1}"><img src="${src}" alt="" loading="lazy"></button>`,
      )
      .join("");
    dots.innerHTML = gallery.map(() => "<span></span>").join("");
  }

  const slides = [...g.querySelectorAll("img, video")];
  let idx = 0;
  function show(i) {
    if (!slides.length) return;
    idx = (i + slides.length) % slides.length;
    slides.forEach((el, k) => {
      const active = k === idx;
      el.classList.toggle("active", active);
      if (el.tagName === "VIDEO") {
        if (active) el.play().catch(() => {});
        else el.pause();
      }
    });
    [...thumbs.children].forEach((b, k) =>
      b.setAttribute("aria-current", String(k === idx)),
    );
    [...dots.children].forEach((d, k) =>
      d.classList.toggle("active", k === idx),
    );
  }

  const rtl = () => document.documentElement.dir === "rtl";
  g.querySelector(".prev").onclick = () => show(idx - 1);
  g.querySelector(".next").onclick = () => show(idx + 1);
  [...thumbs.children].forEach((b, k) => (b.onclick = () => show(k)));

  let x0 = null;
  g.addEventListener("touchstart", (e) => (x0 = e.touches[0].clientX), {
    passive: true,
  });
  g.addEventListener("touchend", (e) => {
    if (x0 == null || !hasMulti) return;
    const dx = e.changedTouches[0].clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 40) show(idx + (dx < 0 !== rtl() ? 1 : -1));
  });
  show(0);

  const maxQty = R.maxQty(p);
  const qty = document.getElementById("qty");
  const minusBtn = document.querySelector('[data-step="-1"]');
  const plusBtn = document.querySelector('[data-step="1"]');
  const addBtn = document.getElementById("add");
  qty.max = String(Math.max(1, maxQty));

  function syncStepButtons() {
    const v = parseInt(qty.value, 10) || 1;
    if (minusBtn) minusBtn.disabled = !p.inStock || v <= 1;
    if (plusBtn) plusBtn.disabled = !p.inStock || v >= maxQty;
  }

  function syncFromCart() {
    const inCart = R.cart.qtyOf(p.id);
    qty.value = inCart > 0 && maxQty > 0 ? String(Math.min(maxQty, inCart)) : "1";
    syncStepButtons();
  }

  const clamp = () => {
    qty.value = String(
      Math.max(1, Math.min(Math.max(1, maxQty), parseInt(qty.value, 10) || 1)),
    );
    syncStepButtons();
  };

  document.querySelectorAll("[data-step]").forEach((b) =>
    b.addEventListener("click", () => {
      qty.value = (parseInt(qty.value, 10) || 1) + Number(b.dataset.step);
      clamp();
    }),
  );
  qty.addEventListener("change", clamp);
  qty.addEventListener("input", syncStepButtons);

  const CUSTOM_DETAILS = {
    "matcha-duo": "shop.d1.duo.c",
    "glow-up-planner": "shop.d1.planner.c",
    "glow-up-box": "shop.d1.glowbox.c",
  };

  function renderProductInfo() {
    const name = R.pname(p);
    document.title = `${name} — Ramla رملة Matcha`;
    slides.forEach((el) => {
      if (el.tagName === "VIDEO") el.setAttribute("aria-label", name);
      else el.alt = name;
    });
    document.getElementById("pdp-name").textContent = name;
    document.getElementById("pdp-price").innerHTML = R.priceHtml(p);
    document.getElementById("pdp-intro").textContent = R.plongdesc(p);

    const badgesEl = document.getElementById("pdp-badges");
    const badges = [];
    if (isMatcha) badges.push(`<span>${R.t("shop.badge1")}</span>`);
    else if (p.badge) badges.push(`<span>${R.t("tag." + p.badge)}</span>`);
    badgesEl.innerHTML = badges.join("");
    badgesEl.hidden = !badges.length;

    const detailsEl = document.getElementById("pdp-details");
    if (CUSTOM_DETAILS[p.id]) {
      detailsEl.innerHTML = R.t(CUSTOM_DETAILS[p.id]);
    } else if (isMatcha) {
      detailsEl.innerHTML = R.t("shop.d1.c");
    } else {
      const extra = p.weightGrams ? `<li>${p.weightGrams} g</li>` : "";
      detailsEl.innerHTML = `<ul><li>${R.esc(name)}</li>${extra}<li>${R.esc(R.pdesc(p))}</li></ul>`;
    }

    const inCart = R.cart.qtyOf(p.id);
    if (!p.inStock || maxQty <= 0) {
      addBtn.disabled = true;
      addBtn.style.opacity = ".5";
      addBtn.textContent = R.t("btn.outOfStock");
    } else {
      addBtn.disabled = false;
      addBtn.style.opacity = "";
      addBtn.textContent = inCart > 0 ? R.t("btn.updateCart") : R.t("btn.add");
    }
    syncStepButtons();
  }

  addBtn.addEventListener("click", (e) => {
    if (!p.inStock || maxQty <= 0) return;
    clamp();
    R.cart.set(p.id, Number(qty.value), maxQty);
    R.toast();
    const b = e.currentTarget;
    b.textContent = R.t("btn.added");
    setTimeout(() => renderProductInfo(), 1600);
  });

  const RECOMMENDED = {
    "matcha-30g": ["matcha-duo", "glow-up-box", "whisk"],
    "matcha-duo": ["matcha-30g", "glow-up-box", "whisk"],
    "glow-up-box": ["whisk", "glow-up-planner"],
    "glow-up-planner": ["glow-up-box"],
    whisk: ["matcha-30g", "matcha-duo", "glow-up-box"],
  };

  function pair() {
    const pairEl = document.getElementById("pair");
    const byId = new Map(shop.products.map((item) => [item.id, item]));
    const ids = RECOMMENDED[p.id];
    const list = ids
      ? ids.map((id) => byId.get(id)).filter(Boolean)
      : shop.products.filter((item) => item.id !== p.id);
    pairEl.innerHTML = list.map(R.productCard).join("");
    const section = pairEl.closest("section");
    if (section) section.hidden = !list.length;
    R.observe();
  }

  syncFromCart();
  renderProductInfo();
  pair();
  document.addEventListener("cartchange", () => {
    syncFromCart();
    renderProductInfo();
  });
  document.addEventListener("langchange", () => {
    renderProductInfo();
    pair();
  });
})();
