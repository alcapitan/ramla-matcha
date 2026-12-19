import { $ } from "../core/dom.js";
import { t } from "../core/i18n.js";

const q = new URLSearchParams(location.search);
const btn = $("u-btn");

function show(title, text) {
  const h = $("u-title"), p = $("u-text");
  h.dataset.i18n = title;
  p.dataset.i18n = text;
  h.innerHTML = t(title);
  p.innerHTML = t(text);
  btn.hidden = true;
}

if (!q.get("e") || !q.get("t")) {
  show("unsub.badTitle", "unsub.badText");
} else {
  btn.addEventListener("click", async () => {
    btn.disabled = true;
    try {
      const r = await fetch("/api/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ e: q.get("e"), t: q.get("t") }),
      });
      if (!r.ok) throw new Error();
      show("unsub.okTitle", "unsub.okText");
    } catch {
      show("unsub.badTitle", "unsub.badText");
    }
  });
}
