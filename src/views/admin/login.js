"use strict";

const { adminPage } = require("../layout");

function renderAdminLogin() {
  return adminPage({
    title: "Connexion — Ramla رملة Admin",
    stylesheet: "/admin/login.css",
    scripts: ["/admin/js/login.js"],
    body: `<main class="card">
      <div class="logo-wrap">
        <img class="logo-light" src="/img/logo.png" alt="Ramla رملة Matcha" />
        <img class="logo-dark" src="/img/logo-darkmode.png" alt="Ramla رملة Matcha" />
      </div>
      <span class="eyebrow">Back-office</span>
      <h1>Espace gestion</h1>
      <p class="sub">Commandes, catalogue et paramètres de la boutique</p>
      <p class="err" id="err" hidden></p>
      <form id="login-form">
        <label for="password">Mot de passe</label>
        <input id="password" type="password" autocomplete="current-password" placeholder="••••••••••••" required autofocus />
        <button type="submit" id="submit">Se connecter</button>
      </form>
      <a class="back" href="/">← Retour à la boutique</a>
    </main>`,
  });
}

module.exports = { renderAdminLogin };
