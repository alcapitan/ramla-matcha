"use strict";
/**
 * Ramla رملة Matcha — point d'entrée Express (100 % SQLite).
 */
require("dotenv").config();

const path = require("path");
const express = require("express");
const { PORT, DB_PATH, SMTP_READY, OWNER_EMAIL, ADMIN_PASSWORD } = require("./src/config");
const { initDatabase } = require("./src/db");
const { createAuth } = require("./src/middleware/auth");
const { createApiRouter } = require("./src/routes/api");
const { createAdminRouter } = require("./src/routes/admin");
const { createPagesRouter } = require("./src/routes/pages");

const repos = initDatabase();
const auth = createAuth(repos.sessionsRepo);

const app = express();
app.set("trust proxy", true);
app.disable("x-powered-by");
app.use(express.json({ limit: "50kb" }));

// Redirection canonique : /page.html -> /page
app.use((req, res, next) => {
  if ((req.method === "GET" || req.method === "HEAD") && req.path.endsWith(".html")) {
    let cleanPath = req.path.replace(/\.html$/, "");
    if (cleanPath === "/index" || cleanPath === "") cleanPath = "/";
    const query = req.url.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
    return res.redirect(301, cleanPath + query);
  }
  next();
});

app.use((req, res, next) => {
  res.set("X-Content-Type-Options", "nosniff");
  res.set("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

const pagesRouter = createPagesRouter(repos);
app.use(createApiRouter(repos));
app.use(createAdminRouter({ auth, ...repos }));
app.use(pagesRouter);

const LONG_CACHE_EXTS = new Set([
  ".webp", ".png", ".jpg", ".jpeg", ".gif", ".svg", ".ico", ".woff", ".woff2",
]);
app.use(
  express.static(path.join(__dirname, "public"), {
    setHeaders(res, filePath) {
      const ext = path.extname(filePath).toLowerCase();
      res.setHeader(
        "Cache-Control",
        LONG_CACHE_EXTS.has(ext) ? "public, max-age=604800" : "no-cache",
      );
    },
  }),
);

app.use(pagesRouter.renderNotFound);

app.listen(PORT, () => {
  console.log(`Ramla Matcha en ligne sur le port ${PORT} (SQLite: ${DB_PATH})`);
  if (!SMTP_READY) {
    console.log("⚠ SMTP non configuré : les codes promo s'afficheront à l'écran au lieu d'être envoyés par e-mail.");
  }
  if (!OWNER_EMAIL) {
    console.log("⚠ OWNER_EMAIL vide : pas de notification e-mail des commandes (elles restent visibles sur /admin).");
  }
  if (!ADMIN_PASSWORD) {
    console.log("⚠ ADMIN_PASSWORD vide : /admin est désactivé.");
  }
});
