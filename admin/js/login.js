(function () {
  const form = document.getElementById("login-form");
  const err = document.getElementById("err");
  const btn = document.getElementById("submit");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    err.hidden = true;
    btn.disabled = true;
    try {
      const r = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: document.getElementById("password").value,
        }),
      });
      if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        err.textContent =
          d.error === "too_many_requests"
            ? "Trop de tentatives. Réessaye dans quelques minutes."
            : "Mot de passe incorrect.";
        err.hidden = false;
        btn.disabled = false;
        return;
      }
      location.replace("/admin");
    } catch {
      err.textContent = "Erreur réseau.";
      err.hidden = false;
      btn.disabled = false;
    }
  });
})();
