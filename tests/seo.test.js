import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawn } from "node:child_process";

const ROOT = path.resolve(import.meta.dirname, "..");

describe("SEO, crawlability & HTTP integration", () => {
  it("robots.txt allows /api/shop and does not block noindex utility pages", () => {
    const robots = fs.readFileSync(path.join(ROOT, "public", "robots.txt"), "utf8");
    const allowShopIdx = robots.indexOf("Allow: /api/shop");
    const disallowApiIdx = robots.indexOf("Disallow: /api/");
    assert.ok(allowShopIdx !== -1, "Allow: /api/shop must be present");
    assert.ok(disallowApiIdx !== -1, "Disallow: /api/ must be present");
    assert.ok(allowShopIdx < disallowApiIdx, "Allow: /api/shop should appear before Disallow: /api/");
    for (const p of ["/cart", "/checkout", "/thanks", "/unsubscribe"]) {
      assert.ok(!robots.includes(`Disallow: ${p}`), `robots.txt should not Disallow ${p}`);
    }
    assert.ok(robots.includes("Sitemap: https://ramla-matcha.com/sitemap.xml"));
  });

  it("serves canonical, meta description, robots, JSON-LD, ES modules, APIs and admin login", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ramla-seo-test-"));
    const port = 34000 + Math.floor(Math.random() * 10000);
    const baseUrl = `http://127.0.0.1:${port}`;
    const siteUrl = "https://ramla-matcha.com";

    const child = spawn(process.execPath, [path.join(ROOT, "server.js")], {
      env: {
        ...process.env,
        PORT: String(port),
        DATA_DIR: tmpDir,
        DB_PATH: path.join(tmpDir, "test.db"),
        SITE_URL: siteUrl,
        ADMIN_PASSWORD: "test-secret-password",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });

    try {
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error("Server startup timeout")), 5000);
        child.stdout.on("data", (chunk) => {
          if (String(chunk).includes(`port ${port}`)) { clearTimeout(timeout); resolve(); }
        });
        child.on("exit", (code) => { clearTimeout(timeout); reject(new Error(`Server exited early (${code})`)); });
      });

      for (const [route, expectedCanonical] of [
        ["/", "https://ramla-matcha.com/"],
        ["/accessories", "https://ramla-matcha.com/accessories"],
        ["/story", "https://ramla-matcha.com/story"],
      ]) {
        const res = await fetch(`${baseUrl}${route}`);
        assert.equal(res.status, 200);
        const html = await res.text();
        assert.ok(html.includes(`<link rel="canonical" href="${expectedCanonical}" />`));
        assert.match(html, /<meta[\s\S]*?name="description"/i);
        assert.ok(html.includes("max-image-preview:large"));
        assert.ok(html.includes('<script type="module" src="/js/app.js"></script>'));
        assert.doesNotMatch(html, /noindex/i);
      }

      for (const legalRoute of ["/legal", "/terms"]) {
        const res = await fetch(`${baseUrl}${legalRoute}`);
        assert.equal(res.status, 200);
        const html = await res.text();
        assert.ok(html.includes('content="noindex, follow"'));
        assert.ok(html.includes('<script type="module" src="/js/pages/legal.js"></script>'));
      }

      for (const utilRoute of ["/cart", "/checkout", "/thanks", "/unsubscribe"]) {
        const res = await fetch(`${baseUrl}${utilRoute}`);
        assert.equal(res.status, 200);
        assert.ok((await res.text()).includes('content="noindex"'));
      }

      const homeHtml = await (await fetch(`${baseUrl}/`)).text();
      assert.ok(homeHtml.includes('"@type":"WebSite"'));
      assert.ok(homeHtml.includes('"name":"Ramla Matcha"'));
      assert.ok(homeHtml.includes('"@type":"Organization"'));
      assert.ok(homeHtml.includes('"@type":"ItemList"'));

      const accHtml = await (await fetch(`${baseUrl}/accessories`)).text();
      assert.ok(accHtml.includes('"@type":"BreadcrumbList"'));
      assert.ok(accHtml.includes('"@type":"ItemList"'));

      const duoRes = await fetch(`${baseUrl}/product/matcha-duo`);
      assert.equal(duoRes.status, 200);
      const duoHtml = await duoRes.text();
      assert.match(duoHtml, /<title>.*Duo.*Ramla رملة Matcha<\/title>/i);
      assert.ok(duoHtml.includes('<link rel="canonical" href="https://ramla-matcha.com/product/matcha-duo" />'));
      assert.ok(duoHtml.includes('"@type":"BreadcrumbList"'));
      assert.ok(duoHtml.includes('"@type":"Product"'));
      assert.ok(duoHtml.includes('"priceCurrency":"DZD"'));
      assert.ok(duoHtml.includes('"@type":"OfferShippingDetails"'));
      assert.ok(duoHtml.includes('"addressCountry":"DZ"'));
      assert.match(duoHtml, /<h1 id="pdp-name">[^<]+<\/h1>/);
      assert.match(duoHtml, /<span class="price" id="pdp-price">[^<]+DA<\/span>/);
      assert.match(duoHtml, /<p class="muted" id="pdp-intro">[^<]+<\/p>/);

      assert.equal((await fetch(`${baseUrl}/product/does-not-exist`)).status, 404);

      const shopJson = await (await fetch(`${baseUrl}/api/shop`)).json();
      assert.ok(Array.isArray(shopJson.products) && shopJson.products.length >= 3);

      // Verify ES modules are served cleanly
      for (const asset of [
        "/js/app.js",
        "/js/core/dom.js",
        "/js/core/theme.js",
        "/js/core/i18n.js",
        "/js/core/shop.js",
        "/js/core/cart.js",
        "/js/core/chrome.js",
        "/js/data/i18n.js",
        "/js/data/legal.js",
        "/js/components/gallery.js",
        "/js/pages/home.js",
        "/js/pages/product.js",
        "/js/pages/checkout.js",
        "/js/pages/legal.js",
        "/admin/js/login.js",
      ]) {
        const r = await fetch(`${baseUrl}${asset}`);
        assert.equal(r.status, 200, `${asset} should return 200`);
        assert.match(r.headers.get("content-type") || "", /javascript/, `${asset} should be JS`);
      }

      // Verify order creation API
      const orderRes = await fetch(`${baseUrl}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lang: "en",
          customer: { firstName: "Lina", lastName: "Test", phone: "0551234567", commune: "Alger", address: "Rue Didouche" },
          wilaya: 16,
          deliveryType: "home",
          acceptTerms: true,
          items: [{ id: "matcha-30g", qty: 1 }],
        }),
      });
      assert.equal(orderRes.status, 200);
      const orderJson = await orderRes.json();
      assert.equal(orderJson.ok, true);
      assert.match(orderJson.id, /^RML-\d+$/);

      // Verify admin login + protected dashboard & modules
      const loginRes = await fetch(`${baseUrl}/api/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: "test-secret-password" }),
      });
      assert.equal(loginRes.status, 200);
      const cookie = loginRes.headers.get("set-cookie")?.split(";")[0];
      assert.ok(cookie, "admin login should set session cookie");
      const dashRes = await fetch(`${baseUrl}/admin`, { headers: { cookie } });
      assert.equal(dashRes.status, 200);
      const tabJsRes = await fetch(`${baseUrl}/admin/js/tabs/orders.js`, { headers: { cookie } });
      assert.equal(tabJsRes.status, 200);

      const sitemapXml = await (await fetch(`${baseUrl}/sitemap.xml`)).text();
      assert.ok(sitemapXml.includes("https://ramla-matcha.com/product/matcha-duo"));
      assert.ok(!sitemapXml.includes("/legal"));
      assert.ok(!sitemapXml.includes("/terms"));
    } finally {
      child.kill("SIGTERM");
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
