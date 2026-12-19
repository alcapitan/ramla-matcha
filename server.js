import "dotenv/config";
import path from "node:path";
import express from "express";
import { PORT, DB_PATH, DATA_DIR, CONFIG_PATH, SMTP_READY, OWNER_EMAIL, ADMIN_PASSWORD } from "./src/config.js";
import { initDatabase } from "./db/index.js";
import { createAuth } from "./src/middleware/auth.js";
import { createApiRouter } from "./src/routes/api.js";
import { createAdminRouter } from "./src/routes/admin.js";
import { createPagesRouter } from "./src/routes/pages.js";

const repos = initDatabase({ dbPath: DB_PATH, dataDir: DATA_DIR, configPath: CONFIG_PATH });
const auth = createAuth(repos.sessionsRepo);
const app = express();

app.set("trust proxy", true);
app.disable("x-powered-by");
app.use(express.json({ limit: "50kb" }));

// Redirection canonique : /page.html -> /page
app.use((req, res, next) => {
  if ((req.method === "GET" || req.method === "HEAD") && req.path.endsWith(".html")) {
    let clean = req.path.replace(/\.html$/, "");
    if (clean === "/index" || clean === "") clean = "/";
    const q = req.url.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
    return res.redirect(301, clean + q);
  }
  res.set("X-Content-Type-Options", "nosniff");
  res.set("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

const pagesRouter = createPagesRouter(repos);
app.use(createApiRouter(repos));
app.use(createAdminRouter({ auth, ...repos }));
app.use(pagesRouter);

const LONG_CACHE = new Set([".webp", ".png", ".jpg", ".jpeg", ".gif", ".svg", ".ico", ".woff", ".woff2"]);
app.use(
  express.static(path.join(import.meta.dirname, "public"), {
    setHeaders(res, filePath) {
      const ext = path.extname(filePath).toLowerCase();
      res.setHeader("Cache-Control", LONG_CACHE.has(ext) ? "public, max-age=604800" : "no-cache");
    },
  }),
);
app.use(pagesRouter.renderNotFound);

app.listen(PORT, () => {
  console.log(`Ramla Matcha en ligne sur le port ${PORT} (SQLite: ${DB_PATH})`);
  if (!SMTP_READY) console.log("⚠ SMTP non configuré : les codes promo s'afficheront à l'écran au lieu d'être envoyés par e-mail.");
  if (!OWNER_EMAIL) console.log("⚠ OWNER_EMAIL vide : pas de notification e-mail des commandes (elles restent visibles sur /admin).");
  if (!ADMIN_PASSWORD) console.log("⚠ ADMIN_PASSWORD vide : /admin est désactivé.");
});
