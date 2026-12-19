import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { ROOT, startTestServer } from "./helpers.js";

describe("SEO, crawlability & ES module assets", () => {
  it("robots.txt allows /api/shop and does not block noindex utility pages", () => {
    const robots = fs.readFileSync(path.join(ROOT, "public", "robots.txt"), "utf8");
    const allowShopIdx = robots.indexOf("Allow: /api/shop");
    const disallowApiIdx = robots.indexOf("Disallow: /api/");
    assert.ok(allowShopIdx !== -1 && disallowApiIdx !== -1 && allowShopIdx < disallowApiIdx);
    for (const p of ["/cart", "/checkout", "/thanks", "/unsubscribe"]) {
      assert.ok(!robots.includes(`Disallow: ${p}`), `robots.txt should not Disallow ${p}`);
    }
    assert.ok(robots.includes("Sitemap: https://ramla-matcha.com/sitemap.xml"));
  });

  it("serves canonical, meta description, robots, JSON-LD, sitemap and ES modules", async () => {
    const srv = await startTestServer();
    try {
      for (const [route, expectedCanonical] of [
        ["/", "https://ramla-matcha.com/"],
        ["/accessories", "https://ramla-matcha.com/accessories"],
        ["/story", "https://ramla-matcha.com/story"],
      ]) {
        const res = await srv.req(route);
        assert.equal(res.status, 200);
        const html = await res.text();
        assert.ok(html.includes(`<link rel="canonical" href="${expectedCanonical}" />`));
        assert.match(html, /<meta[\s\S]*?name="description"/i);
        assert.ok(html.includes("max-image-preview:large"));
        assert.ok(html.includes('<script type="module" src="/js/app.js"></script>'));
        assert.doesNotMatch(html, /noindex/i);
      }

      for (const legalRoute of ["/legal", "/terms"]) {
        const html = await (await srv.req(legalRoute)).text();
        assert.ok(html.includes('content="noindex, follow"'));
        assert.ok(html.includes('<script type="module" src="/js/pages/legal.js"></script>'));
      }

      for (const utilRoute of ["/cart", "/checkout", "/thanks", "/unsubscribe"]) {
        assert.ok((await (await srv.req(utilRoute)).text()).includes('content="noindex"'));
      }

      const homeHtml = await (await srv.req("/")).text();
      assert.ok(homeHtml.includes('"@type":"WebSite"'));
      assert.ok(homeHtml.includes('"name":"Ramla Matcha"'));
      assert.ok(homeHtml.includes('"@type":"Organization"'));
      assert.ok(homeHtml.includes('"@type":"ItemList"'));

      const accHtml = await (await srv.req("/accessories")).text();
      assert.ok(accHtml.includes('"@type":"BreadcrumbList"'));
      assert.ok(accHtml.includes('"@type":"ItemList"'));

      const duoRes = await srv.req("/product/matcha-duo");
      assert.equal(duoRes.status, 200);
      const duoHtml = await duoRes.text();
      assert.match(duoHtml, /<title>.*Duo.*Ramla رملة Matcha<\/title>/i);
      assert.ok(duoHtml.includes('<link rel="canonical" href="https://ramla-matcha.com/product/matcha-duo" />'));
      assert.ok(duoHtml.includes('"@type":"Product"'));
      assert.ok(duoHtml.includes('"priceCurrency":"DZD"'));
      assert.ok(duoHtml.includes('"@type":"OfferShippingDetails"'));
      assert.match(duoHtml, /<h1 id="pdp-name">[^<]+<\/h1>/);
      assert.match(duoHtml, /<span class="price" id="pdp-price">[^<]+DA<\/span>/);
      assert.match(duoHtml, /<p class="muted" id="pdp-intro">[^<]+<\/p>/);

      assert.equal((await srv.req("/product/does-not-exist")).status, 404);

      for (const asset of [
        "/js/app.js", "/js/core/dom.js", "/js/core/theme.js", "/js/core/i18n.js",
        "/js/core/shop.js", "/js/core/cart.js", "/js/core/chrome.js",
        "/js/data/i18n.js", "/js/data/legal.js", "/js/components/gallery.js",
        "/js/pages/home.js", "/js/pages/product.js", "/js/pages/checkout.js",
        "/js/pages/legal.js", "/admin/js/login.js",
      ]) {
        const r = await srv.req(asset);
        assert.equal(r.status, 200, `${asset} should return 200`);
        assert.match(r.headers.get("content-type") || "", /javascript/);
      }

      const sitemapXml = await (await srv.req("/sitemap.xml")).text();
      assert.ok(sitemapXml.includes("https://ramla-matcha.com/product/matcha-duo"));
      assert.ok(!sitemapXml.includes("/legal") && !sitemapXml.includes("/terms"));
    } finally {
      srv.close();
    }
  });
});
