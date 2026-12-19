import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { ROOT, startTestServer } from "./helpers.js";

describe("SEO, crawlability, SSR i18n & bilingual hreflang", () => {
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

  it("serves canonical, hreflang, SSR i18n copy, JSON-LD, bilingual /ar/* routes, sitemap and ES modules", async () => {
    const srv = await startTestServer();
    try {
      const bilingualPairs = [
        ["/", "/ar", "https://ramla-matcha.com/", "https://ramla-matcha.com/ar"],
        ["/accessories", "/ar/accessories", "https://ramla-matcha.com/accessories", "https://ramla-matcha.com/ar/accessories"],
        ["/story", "/ar/story", "https://ramla-matcha.com/story", "https://ramla-matcha.com/ar/story"],
        ["/product/matcha-duo", "/ar/product/matcha-duo", "https://ramla-matcha.com/product/matcha-duo", "https://ramla-matcha.com/ar/product/matcha-duo"],
      ];

      for (const [enPath, arPath, enUrl, arUrl] of bilingualPairs) {
        const enHtml = await (await srv.req(enPath)).text();
        assert.ok(enHtml.includes('<html lang="en" dir="ltr">'), `${enPath} missing lang="en" dir="ltr"`);
        assert.ok(enHtml.includes(`<link rel="canonical" href="${enUrl}" />`), `${enPath} missing canonical`);
        assert.ok(enHtml.includes(`<link rel="alternate" hreflang="en" href="${enUrl}" />`));
        assert.ok(enHtml.includes(`<link rel="alternate" hreflang="ar-DZ" href="${arUrl}" />`));
        assert.ok(enHtml.includes(`<link rel="alternate" hreflang="x-default" href="${enUrl}" />`));
        assert.ok(enHtml.includes('<meta property="og:locale" content="en_US" />'));
        assert.match(enHtml, /<meta[\s\S]*?name="description"/i);
        assert.ok(enHtml.includes("max-image-preview:large"));
        assert.doesNotMatch(enHtml, /noindex/i);
        assert.doesNotMatch(enHtml, /data-i18n="[^"]+"><\//, `${enPath} should pre-fill all data-i18n tags in SSR`);

        const arRes = await srv.req(arPath);
        assert.equal(arRes.status, 200, `${arPath} should return 200`);
        const arHtml = await arRes.text();
        assert.ok(arHtml.includes('<html lang="ar" dir="rtl">'), `${arPath} missing lang="ar" dir="rtl"`);
        assert.ok(arHtml.includes(`<link rel="canonical" href="${arUrl}" />`), `${arPath} missing self canonical`);
        assert.ok(arHtml.includes(`<link rel="alternate" hreflang="en" href="${enUrl}" />`));
        assert.ok(arHtml.includes(`<link rel="alternate" hreflang="ar-DZ" href="${arUrl}" />`));
        assert.ok(arHtml.includes('<meta property="og:locale" content="ar_DZ" />'));
        assert.doesNotMatch(arHtml, /data-i18n="[^"]+"><\//, `${arPath} should pre-fill all data-i18n tags in SSR`);
      }

      // Check actual SSR prose in EN and AR
      const homeEn = await (await srv.req("/")).text();
      assert.ok(homeEn.includes("Your daily dose of"));
      assert.ok(homeEn.includes('"@type":"WebSite"') && homeEn.includes('"@type":"Organization"') && homeEn.includes('"@type":"ItemList"'));

      const homeAr = await (await srv.req("/ar")).text();
      assert.ok(homeAr.includes('ماتشا بـ<em class="accent">روح</em> الصحراء'));
      assert.ok(homeAr.includes("جرعتك اليومية"));

      const duoEn = await (await srv.req("/product/matcha-duo")).text();
      assert.match(duoEn, /<title>.*Duo.*Ramla رملة Matcha<\/title>/i);
      assert.ok(duoEn.includes('"@type":"Product"') && duoEn.includes('"@type":"OfferShippingDetails"'));
      assert.match(duoEn, /<h1 id="pdp-name">[^<]+<\/h1>/);
      assert.match(duoEn, /<span class="price" id="pdp-price">[^<]+DA<\/span>/);
      assert.match(duoEn, /<p class="muted" id="pdp-intro">[^<]+<\/p>/);

      const duoAr = await (await srv.req("/ar/product/matcha-duo")).text();
      assert.ok(duoAr.includes("ماتشا ديو"), "/ar/product/matcha-duo should SSR Arabic product name");
      assert.ok(duoAr.includes("https://ramla-matcha.com/ar/product/matcha-duo"));

      // Localized /ar/shop redirects
      const arShop = await srv.req("/ar/shop");
      assert.equal(arShop.status, 302);
      assert.equal(arShop.headers.get("location"), "/ar/product/matcha-30g");
      const arShopId = await srv.req("/ar/shop?id=whisk");
      assert.equal(arShopId.status, 301);
      assert.equal(arShopId.headers.get("location"), "/ar/product/whisk");

      for (const legalRoute of ["/legal", "/terms"]) {
        const html = await (await srv.req(legalRoute)).text();
        assert.ok(html.includes('content="noindex, follow"'));
        assert.ok(html.includes('<script type="module" src="/js/pages/legal.js"></script>'));
      }
      for (const utilRoute of ["/cart", "/checkout", "/thanks", "/unsubscribe"]) {
        assert.ok((await (await srv.req(utilRoute)).text()).includes('content="noindex"'));
      }

      assert.equal((await srv.req("/product/does-not-exist")).status, 404);
      assert.equal((await srv.req("/ar/product/does-not-exist")).status, 404);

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
      assert.ok(sitemapXml.includes('xmlns:xhtml="http://www.w3.org/1999/xhtml"'));
      assert.ok(sitemapXml.includes("https://ramla-matcha.com/product/matcha-duo"));
      assert.ok(sitemapXml.includes("https://ramla-matcha.com/ar/product/matcha-duo"));
      assert.ok(sitemapXml.includes('hreflang="ar-DZ"'));
      assert.ok(!sitemapXml.includes("/legal") && !sitemapXml.includes("/terms"));
    } finally {
      srv.close();
    }
  });
});
