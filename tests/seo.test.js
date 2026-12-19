"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { spawn } = require("node:child_process");

const ROOT = path.join(__dirname, "..");

describe("SEO & crawlability configuration", () => {
  it("robots.txt allows /api/shop and does not block noindex utility pages", () => {
    const robots = fs.readFileSync(path.join(ROOT, "public", "robots.txt"), "utf8");
    const allowShopIdx = robots.indexOf("Allow: /api/shop");
    const disallowApiIdx = robots.indexOf("Disallow: /api/");
    assert.ok(allowShopIdx !== -1, "Allow: /api/shop must be present");
    assert.ok(disallowApiIdx !== -1, "Disallow: /api/ must be present");
    assert.ok(allowShopIdx < disallowApiIdx, "Allow: /api/shop should appear before Disallow: /api/");
    for (const p of ["/cart", "/checkout", "/thanks", "/unsubscribe"]) {
      assert.ok(!robots.includes(`Disallow: ${p}`), `robots.txt should not Disallow ${p} (already noindex)`);
    }
    assert.ok(robots.includes("Sitemap: https://ramla-matcha.com/sitemap.xml"));
  });

  it("serves canonical, meta description, robots directives, rich JSON-LD and excludes legal pages from sitemap", async () => {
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
      },
      stdio: ["ignore", "pipe", "pipe"],
    });

    try {
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error("Server startup timeout")), 5000);
        child.stdout.on("data", (chunk) => {
          if (String(chunk).includes(`port ${port}`)) {
            clearTimeout(timeout);
            resolve();
          }
        });
        child.on("exit", (code) => {
          clearTimeout(timeout);
          reject(new Error(`Server exited early with code ${code}`));
        });
      });

      const indexablePages = [
        ["/", "https://ramla-matcha.com/"],
        ["/accessories", "https://ramla-matcha.com/accessories"],
        ["/story", "https://ramla-matcha.com/story"],
      ];
      for (const [route, expectedCanonical] of indexablePages) {
        const res = await fetch(`${baseUrl}${route}`);
        assert.equal(res.status, 200, `${route} should return 200`);
        const html = await res.text();
        assert.ok(
          html.includes(`<link rel="canonical" href="${expectedCanonical}" />`),
          `${route} missing canonical ${expectedCanonical}`,
        );
        assert.match(html, /<meta[\s\S]*?name="description"/i, `${route} missing meta description`);
        assert.ok(html.includes("max-image-preview:large"), `${route} missing max-image-preview:large`);
        assert.doesNotMatch(html, /noindex/i, `${route} must not contain noindex`);
      }

      for (const legalRoute of ["/legal", "/terms"]) {
        const res = await fetch(`${baseUrl}${legalRoute}`);
        assert.equal(res.status, 200, `${legalRoute} should return 200`);
        const html = await res.text();
        assert.ok(html.includes('content="noindex, follow"'), `${legalRoute} should be noindex, follow`);
      }

      for (const utilRoute of ["/cart", "/checkout", "/thanks", "/unsubscribe"]) {
        const res = await fetch(`${baseUrl}${utilRoute}`);
        assert.equal(res.status, 200, `${utilRoute} should return 200`);
        const html = await res.text();
        assert.ok(html.includes('content="noindex"'), `${utilRoute} should be noindex`);
      }

      const homeRes = await fetch(`${baseUrl}/`);
      assert.equal(homeRes.status, 200);
      const homeHtml = await homeRes.text();
      assert.ok(homeHtml.includes('"@type":"WebSite"'));
      assert.ok(homeHtml.includes('"name":"Ramla Matcha"'));
      assert.ok(homeHtml.includes('"@type":"Organization"'));
      assert.ok(homeHtml.includes('"@type":"ItemList"'));

      const accRes = await fetch(`${baseUrl}/accessories`);
      assert.equal(accRes.status, 200);
      const accHtml = await accRes.text();
      assert.ok(accHtml.includes('"@type":"BreadcrumbList"'));
      assert.ok(accHtml.includes('"@type":"ItemList"'));

      const duoRes = await fetch(`${baseUrl}/product/matcha-duo`);
      assert.equal(duoRes.status, 200);
      const duoHtml = await duoRes.text();
      assert.match(duoHtml, /<title>.*Duo.*Ramla رملة Matcha<\/title>/i);
      assert.ok(duoHtml.includes('<link rel="canonical" href="https://ramla-matcha.com/product/matcha-duo" />'));
      assert.ok(duoHtml.includes('<script type="application/ld+json">'));
      assert.ok(duoHtml.includes('"@type":"BreadcrumbList"'));
      assert.ok(duoHtml.includes('"@type":"Product"'));
      assert.ok(duoHtml.includes('"priceCurrency":"DZD"'));
      assert.ok(duoHtml.includes('"@type":"OfferShippingDetails"'));
      assert.ok(duoHtml.includes('"addressCountry":"DZ"'));
      assert.match(duoHtml, /<h1 id="pdp-name">[^<]+<\/h1>/);
      assert.match(duoHtml, /<span class="price" id="pdp-price">[^<]+DA<\/span>/);
      assert.match(duoHtml, /<p class="muted" id="pdp-intro">[^<]+<\/p>/);

      const missingRes = await fetch(`${baseUrl}/product/does-not-exist`);
      assert.equal(missingRes.status, 404);

      const shopApiRes = await fetch(`${baseUrl}/api/shop`);
      assert.equal(shopApiRes.status, 200);
      const shopJson = await shopApiRes.json();
      assert.ok(Array.isArray(shopJson.products) && shopJson.products.length >= 3);

      const sitemapRes = await fetch(`${baseUrl}/sitemap.xml`);
      assert.equal(sitemapRes.status, 200);
      const sitemapXml = await sitemapRes.text();
      assert.ok(sitemapXml.includes("https://ramla-matcha.com/product/matcha-duo"));
      assert.ok(!sitemapXml.includes("/legal"), "sitemap should not include /legal");
      assert.ok(!sitemapXml.includes("/terms"), "sitemap should not include /terms");
    } finally {
      child.kill("SIGTERM");
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
