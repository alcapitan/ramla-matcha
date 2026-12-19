import { $ } from "/js/core/dom.js";

const form = $("login-form"), err = $("err"), btn = $("submit");

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  err.hidden = true;
  btn.disabled = true;
  try {
    const r = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: $("password").value }),
    });
    if (!r.ok) {
      const d = await r.json().catch(() => ({}));
      err.textContent = d.error === "too_many_requests" ? "Trop de tentatives. Réessaye dans quelques minutes." : "Mot de passe incorrect.";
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
