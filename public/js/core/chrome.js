import { $, $$, esc, ls } from "./dom.js";
import { getLang, t, applyLang, setLang, onLangChange } from "./i18n.js";
import { getShop } from "./shop.js";

const ICON = {
  bag: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8h14l-1.2 12.1a1 1 0 0 1-1 .9H7.2a1 1 0 0 1-1-.9L5 8Z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/></svg>',
  menu: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4 8h16M4 16h16"/></svg>',
  ig: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8" fill="currentColor"/></svg>',
  tt: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.6 5.8A4.3 4.3 0 0 1 15.5 3h-3.1v12.4a2.6 2.6 0 1 1-2.6-2.6c.3 0 .5 0 .8.1V9.7a5.8 5.8 0 1 0 5 5.7V9.1a7.3 7.3 0 0 0 4.3 1.4V7.4a4.3 4.3 0 0 1-3.3-1.6Z"/></svg>',
  moon: '<svg class="moon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/></svg>',
  sun: '<svg class="sun" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  close: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
};

export function renderChrome() {
  const page = document.body.dataset.page;
  const cur = (p) => (p === page ? ' aria-current="page"' : "");
  const header = $("site-header");
  if (header) {
    header.outerHTML = `
      <div class="announce-stack" id="announce-stack"></div>
      <header class="site-header">
        <div class="wrap header-inner">
          <button class="menu-btn" aria-expanded="false" data-i18n-aria="nav.menu">${ICON.menu}</button>
          <nav class="nav" id="main-nav">
            <a href="/shop"${cur("shop")} data-i18n="nav.shop"></a>
            <a href="/story"${cur("story")} data-i18n="nav.story"></a>
            <a href="/accessories"${cur("accessories")} data-i18n="nav.accessories"></a>
          </nav>
          <a class="logo" href="/" aria-label="Ramla Matcha"><img class="logo-img logo-light" src="/img/logo.png" alt="Ramla رملة Matcha"><img class="logo-img logo-dark" src="/img/logo-darkmode.png" alt="Ramla رملة Matcha"></a>
          <div class="header-actions">
            <div class="lang-toggle" role="group" aria-label="Language"><button data-lang="en" aria-pressed="false">EN</button><button data-lang="ar" aria-pressed="false">ع</button></div>
            <a class="cart-btn" href="/cart" data-i18n-aria="nav.cart">${ICON.bag}<span class="cart-count">0</span></a>
            <button class="theme-btn" type="button" data-i18n-aria="nav.theme">${ICON.moon}${ICON.sun}</button>
          </div>
        </div>
      </header>`;
  }

  const footer = $("site-footer");
  if (footer) {
    footer.outerHTML = `
      <footer class="site-footer">
        <div class="wrap">
          <div class="footer-grid">
            <div>
              <a class="logo" href="/"><img class="logo-img" src="/img/logo-white.png" alt="Ramla رملة Matcha"></a>
              <h4 class="footer-follow-title" data-i18n="foot.follow"></h4>
              <div class="socials" data-socials></div>
            </div>
            <div>
              <h4 data-i18n="foot.shop"></h4>
              <ul><li><a href="/shop" data-i18n="nav.shop"></a></li><li><a href="/accessories" data-i18n="nav.accessories"></a></li><li><a href="/story" data-i18n="nav.story"></a></li><li><a href="/cart" data-i18n="nav.cart"></a></li></ul>
            </div>
            <div>
              <h4 data-i18n="foot.info"></h4>
              <ul><li data-i18n="foot.payment"></li><li><a href="/terms" data-i18n="foot.terms"></a></li></ul>
            </div>
          </div>
          <div class="footer-bottom"><span>© ${new Date().getFullYear()} Ramla رملة Matcha. <span data-i18n="foot.rights"></span></span><span class="footer-legal"><a href="/legal" data-i18n="foot.legal"></a><a href="/terms" data-i18n="foot.terms"></a><a href="/legal#privacy" data-i18n="foot.privacy"></a></span></div>
        </div>
      </footer>`;
    getShop()
      .then((s) => {
        const el = document.querySelector("[data-socials]");
        if (el) el.innerHTML = `<a href="https://instagram.com/${esc(s.instagram)}" target="_blank" rel="noopener" aria-label="Instagram">${ICON.ig}</a><a href="https://tiktok.com/@${esc(s.tiktok)}" target="_blank" rel="noopener" aria-label="TikTok">${ICON.tt}</a>`;
      })
      .catch(() => {});
  }

  document.addEventListener("click", (e) => {
    const langBtn = e.target.closest(".lang-toggle button[data-lang]");
    if (langBtn) setLang(langBtn.dataset.lang);
  });

  const menuBtn = document.querySelector(".menu-btn");
  const nav = $("main-nav");
  menuBtn?.addEventListener("click", () => {
    if (nav) menuBtn.setAttribute("aria-expanded", String(nav.classList.toggle("open")));
  });

  const sh = document.querySelector(".site-header");
  const onScroll = () => sh?.classList.toggle("scrolled", window.scrollY > 10);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

export async function refreshAnnouncements() {
  const stack = $("announce-stack");
  if (!stack) return;
  try {
    const { announcements } = await getShop();
    const lang = getLang();
    stack.innerHTML = (Array.isArray(announcements) ? announcements : [])
      .filter((a) => a?.active)
      .map((a) => ({ level: ["danger", "sand", "normal"].includes(a.level) ? a.level : "normal", text: (a[lang] || a.en || a.ar || "").trim() }))
      .filter((a) => a.text)
      .map((a) => `<div class="announce announce--${a.level}">${esc(a.text)}</div>`)
      .join("");
  } catch {}
}

export function observe() {
  if (!("IntersectionObserver" in window)) {
    $$(".reveal").forEach((el) => el.classList.add("in"));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }),
    { rootMargin: "0px 0px 40px 0px", threshold: 0.01 },
  );
  $$(".reveal:not(.in)").forEach((el) => (el.getBoundingClientRect().top < window.innerHeight + 40 ? el.classList.add("in") : io.observe(el)));
}

export function initPopup() {
  if (ls.get("ramla_popup_done", false) || ["checkout", "thanks"].includes(document.body.dataset.page)) return;
  const m = document.createElement("div");
  m.className = "modal";
  m.setAttribute("role", "dialog");
  m.setAttribute("aria-modal", "true");
  m.setAttribute("aria-labelledby", "pop-title");
  m.innerHTML = `
    <div class="modal-backdrop"></div>
    <div class="modal-card">
      <button class="modal-close" data-i18n-aria="pop.close">${ICON.close}</button>
      <div class="lang-toggle modal-lang" role="group" aria-label="Language"><button data-lang="en" aria-pressed="false">EN</button><button data-lang="ar" aria-pressed="false">ع</button></div>
      <div class="modal-media"><img src="/img/hero.webp" alt=""></div>
      <div class="modal-body">
        <div class="pop-form">
          <span class="eyebrow">Ramla رملة</span>
          <h2 id="pop-title" data-i18n="pop.title"></h2>
          <p data-i18n="pop.text"></p>
          <form novalidate>
            <label class="sr-only" for="pop-email" data-i18n="pop.email"></label>
            <input id="pop-email" type="email" autocomplete="email" required data-i18n-ph="pop.email" dir="ltr">
            <p class="promo-msg bad" aria-live="polite"></p>
            <button class="btn block" type="submit" data-i18n="pop.cta"></button>
          </form>
          <p class="modal-fine muted" data-i18n="pop.fine"></p>
        </div>
        <div class="modal-success" hidden></div>
      </div>
    </div>`;
  document.body.appendChild(m);
  applyLang(m);

  const onKey = (e) => { if (e.key === "Escape") close(); };
  const close = () => {
    m.classList.remove("open");
    ls.set("ramla_popup_done", true);
    document.removeEventListener("keydown", onKey);
    setTimeout(() => m.remove(), 500);
  };
  m.querySelector(".modal-close").addEventListener("click", close);
  m.querySelector(".modal-backdrop").addEventListener("click", close);
  document.addEventListener("keydown", onKey);
  onLangChange(() => applyLang(m));

  const form = m.querySelector("form");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = form.querySelector("input"), msg = form.querySelector(".promo-msg"), btn = form.querySelector("button");
    const email = input.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { msg.textContent = t("pop.err"); input.focus(); return; }
    msg.textContent = "";
    btn.disabled = true;
    btn.textContent = t("pop.sending");
    try {
      const r = await fetch("/api/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, lang: getLang() }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "err");
      ls.set("ramla_popup_done", true);
      const ok = m.querySelector(".modal-success");
      ok.innerHTML = `<h2>${t("pop.okTitle")}</h2><p>${t("pop.okText")}</p><button class="btn">${t("pop.shop")}</button>`;
      ok.querySelector(".btn").addEventListener("click", () => { close(); if (document.body.dataset.page !== "shop") location.href = "/shop"; });
      m.querySelector(".pop-form").hidden = true;
      ok.hidden = false;
    } catch {
      msg.textContent = t("pop.err");
      btn.disabled = false;
      btn.textContent = t("pop.cta");
    }
  });
  setTimeout(() => m.classList.add("open"), 6000);
}
