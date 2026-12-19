const isVideo = (src) => /\.(mp4|webm|mov)$/i.test(src);

export function createGallery(container, thumbsEl, sources, label) {
  const dots = container.querySelector(".gallery-dots");
  const navEl = container.querySelector(".gallery-nav");

  sources.forEach((src, i) => {
    const el = document.createElement(isVideo(src) ? "video" : "img");
    el.src = src;
    if (isVideo(src)) {
      Object.assign(el, { muted: false, loop: true, playsInline: true, controls: true, preload: "metadata" });
      el.setAttribute("aria-label", label);
    } else {
      el.alt = label;
      el.decoding = "async";
      if (i > 1) el.loading = "lazy";
    }
    container.insertBefore(el, navEl);
  });

  const hasMulti = sources.length > 1;
  container.querySelector(".prev").hidden = !hasMulti;
  container.querySelector(".next").hidden = !hasMulti;
  dots.hidden = !hasMulti;
  thumbsEl.hidden = !hasMulti;

  if (hasMulti) {
    thumbsEl.innerHTML = sources
      .map((src, i) =>
        isVideo(src)
          ? `<button aria-label="${i + 1}"><video src="${src}#t=0.1" muted preload="metadata" playsinline></video><span class="thumb-play" aria-hidden="true">▶</span></button>`
          : `<button aria-label="${i + 1}"><img src="${src}" alt="" loading="lazy"></button>`,
      )
      .join("");
    dots.innerHTML = sources.map(() => "<span></span>").join("");
  }

  const slides = [...container.querySelectorAll("img, video")];
  let idx = 0;

  function show(i) {
    if (!slides.length) return;
    idx = (i + slides.length) % slides.length;
    slides.forEach((el, k) => {
      const active = k === idx;
      el.classList.toggle("active", active);
      if (el.tagName === "VIDEO") active ? el.play().catch(() => {}) : el.pause();
    });
    [...thumbsEl.children].forEach((b, k) => b.setAttribute("aria-current", String(k === idx)));
    [...dots.children].forEach((d, k) => d.classList.toggle("active", k === idx));
  }

  const isRtl = () => document.documentElement.dir === "rtl";
  container.querySelector(".prev").onclick = () => show(idx - 1);
  container.querySelector(".next").onclick = () => show(idx + 1);
  [...thumbsEl.children].forEach((b, k) => (b.onclick = () => show(k)));

  let x0 = null;
  container.addEventListener("touchstart", (e) => (x0 = e.touches[0].clientX), { passive: true });
  container.addEventListener("touchend", (e) => {
    if (x0 == null || !hasMulti) return;
    const dx = e.changedTouches[0].clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 40) show(idx + (dx < 0 !== isRtl() ? 1 : -1));
  });

  show(0);
  return {
    setLabel(nextLabel) {
      slides.forEach((el) => (el.tagName === "VIDEO" ? el.setAttribute("aria-label", nextLabel) : (el.alt = nextLabel)));
    },
  };
}
