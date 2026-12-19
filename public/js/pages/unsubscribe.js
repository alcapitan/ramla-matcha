(function () {
  const R = window.Ramla;
  const q = new URLSearchParams(location.search);
  const btn = document.getElementById("u-btn");

  const show = (title, text) => {
    const t = document.getElementById("u-title");
    const p = document.getElementById("u-text");
    t.dataset.i18n = title;
    p.dataset.i18n = text;
    t.innerHTML = R.t(title);
    p.innerHTML = R.t(text);
    btn.hidden = true;
  };

  if (!q.get("e") || !q.get("t")) {
    show("unsub.badTitle", "unsub.badText");
    return;
  }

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
})();
