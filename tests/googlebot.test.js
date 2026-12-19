import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { startTestServer } from "./helpers.js";

const SITE = "https://ramla-matcha.com";
const GOOGLEBOT_UA = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";

function parseRobots(txt) {
  const rules = [];
  let sitemapUrl = null;
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    if (!line) continue;
    const [k, ...rest] = line.split(":");
    const key = k.trim().toLowerCase();
    const val = rest.join(":").trim();
    if (key === "allow" || key === "disallow") rules.push({ type: key, path: val });
    else if (key === "sitemap") sitemapUrl = val;
  }
  return {
    sitemapUrl,
    isAllowed(pathname) {
      // Googlebot uses longest matching prefix; Allow wins on tie
      let best = null;
      for (const r of rules) {
        if (!r.path || !pathname.startsWith(r.path)) continue;
        if (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.type === "allow")) {
          best = r;
        }
      }
      return !best || best.type === "allow";
    },
  };
}

const stripTags = (html) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const toLocalPath = (url) => (url.startsWith(SITE) ? url.slice(SITE.length) || "/" : url);

function extractAlternates(html) {
  const map = new Map();
  for (const m of html.matchAll(/<link\s+rel="alternate"\s+hreflang="([^"]+)"\s+href="([^"]+)"\s*\/?>/gi)) {
    map.set(m[1], m[2]);
  }
  return map;
}

function extractJsonLd(html) {
  const out = [];
  for (const m of html.matchAll(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/gi)) {
    out.push(JSON.parse(m[1]));
  }
  return out;
}

describe("Googlebot crawl simulation (robots, sitemap, hreflang, links, assets & JSON-LD)", () => {
  let srv;

  before(async () => {
    srv = await startTestServer({ SITE_URL: SITE });
  });

  after(() => srv.close());

  it("crawls robots.txt -> sitemap.xml with valid 200s, unique meta, strict hreflang reciprocity & valid JSON-LD", async () => {
    const robotsRes = await srv.req("/robots.txt", { headers: { "user-agent": GOOGLEBOT_UA } });
    assert.equal(robotsRes.status, 200);
    const robots = parseRobots(await robotsRes.text());
    assert.equal(robots.sitemapUrl, `${SITE}/sitemap.xml`);
    assert.equal(robots.isAllowed("/api/shop"), true, "Googlebot WRS must be allowed to fetch /api/shop");
    assert.equal(robots.isAllowed("/api/orders"), false, "Private APIs should be disallowed");

    const smRes = await srv.req("/sitemap.xml", { headers: { "user-agent": GOOGLEBOT_UA } });
    assert.equal(smRes.status, 200);
    const smXml = await smRes.text();
    const locs = [...smXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.ok(locs.length >= 10, `expected EN+AR sitemap entries, got ${locs.length}`);

    const titles = new Map();
    const descriptions = new Map();
    const pageAlternates = new Map();

    for (const loc of locs) {
      const localPath = toLocalPath(loc);
      assert.equal(robots.isAllowed(localPath), true, `sitemap URL ${localPath} blocked by robots.txt`);

      const res = await srv.req(localPath, { headers: { "user-agent": GOOGLEBOT_UA } });
      assert.equal(res.status, 200, `sitemap URL ${localPath} returned ${res.status} (must be 200)`);
      const html = await res.text();

      // Must be indexable (no noindex)
      const robotsMeta = html.match(/<meta\s+name="robots"\s+content="([^"]+)"/i)?.[1] || "";
      assert.ok(!/noindex/i.test(robotsMeta), `sitemap URL ${localPath} has noindex`);

      // Self-referencing canonical
      const canonical = html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i)?.[1];
      assert.equal(canonical, loc, `${localPath} canonical (${canonical}) must match sitemap loc (${loc})`);

      // Unique non-empty <title> and <meta description>
      const title = html.match(/<title>([^<]+)<\/title>/i)?.[1]?.trim() || "";
      assert.ok(title.length >= 10, `${localPath} title too short: "${title}"`);
      assert.ok(!titles.has(title), `duplicate <title> "${title}" on ${localPath} and ${titles.get(title)}`);
      titles.set(title, localPath);

      const desc = html.match(/<meta\s+name="description"\s+content="([^"]+)"/i)?.[1]?.trim() || "";
      assert.ok(desc.length >= 20, `${localPath} meta description too short`);
      assert.ok(!descriptions.has(desc), `duplicate meta description on ${localPath} and ${descriptions.get(desc)}`);
      descriptions.set(desc, localPath);

      // Exactly one non-empty <h1>
      const h1s = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)];
      assert.equal(h1s.length, 1, `${localPath} should have exactly one <h1>, found ${h1s.length}`);
      assert.ok(stripTags(h1s[0][1]).length > 0, `${localPath} <h1> is empty in SSR HTML`);

      // No empty data-i18n elements left unhydrated
      assert.doesNotMatch(html, /data-i18n="[^"]+"><\//, `${localPath} has empty SSR data-i18n tag`);

      // Collect hreflang alternates for reciprocity verification
      const alts = extractAlternates(html);
      assert.ok(alts.has("en") && alts.has("ar-DZ") && alts.has("x-default"), `${localPath} missing hreflang tags`);
      assert.ok([...alts.values()].includes(loc), `${localPath} hreflang must self-reference ${loc}`);
      pageAlternates.set(loc, alts);

      // Validate JSON-LD blocks
      const blocks = extractJsonLd(html);
      if (localPath.includes("/product/")) {
        const graph = blocks.flatMap((b) => b["@graph"] || [b]);
        const prod = graph.find((n) => n["@type"] === "Product");
        assert.ok(prod, `${localPath} missing Product JSON-LD`);
        assert.ok(prod.name && prod.sku && prod.description, `${localPath} incomplete Product JSON-LD`);
        assert.equal(prod.offers?.priceCurrency, "DZD");
        assert.ok(typeof prod.offers?.price === "number" && prod.offers.price >= 0);
        assert.match(prod.offers?.availability || "", /^https:\/\/schema\.org\/(InStock|OutOfStock)$/);
        assert.equal(prod.offers?.shippingDetails?.shippingDestination?.addressCountry, "DZ");
        assert.ok(String(prod.offers?.url).startsWith("https://"), `${localPath} offer url must be absolute`);
      }
    }

    // Strict hreflang reciprocity: if A -> B, then B -> A
    for (const [locA, altsA] of pageAlternates) {
      for (const [lang, locB] of altsA) {
        if (lang === "x-default") continue;
        const altsB = pageAlternates.get(locB);
        assert.ok(altsB, `hreflang target ${locB} (from ${locA}) is missing from sitemap`);
        assert.ok(
          [...altsB.values()].includes(locA),
          `broken hreflang reciprocity: ${locA} points to ${locB}, but ${locB} does not link back`,
        );
      }
    }
  });

  it("crawls internal links & media assets with zero 404s, zero redirect chains and proper noindex on utility pages", async () => {
    const robots = parseRobots(await (await srv.req("/robots.txt")).text());
    const queue = ["/", "/ar"];
    const visited = new Set();
    const checkedAssets = new Set();

    while (queue.length) {
      const startPath = queue.shift();
      if (visited.has(startPath)) continue;
      visited.add(startPath);

      let current = startPath;
      let hops = 0;
      let res = await srv.req(current, { headers: { "user-agent": GOOGLEBOT_UA } });
      while (res.status >= 300 && res.status < 400) {
        hops++;
        assert.ok(hops <= 1, `redirect chain (>1 hop) starting at ${startPath}`);
        current = res.headers.get("location");
        res = await srv.req(current, { headers: { "user-agent": GOOGLEBOT_UA } });
      }
      assert.equal(res.status, 200, `broken internal link: ${startPath} -> ${current} (${res.status})`);
      if (!(res.headers.get("content-type") || "").includes("text/html")) continue;

      const html = await res.text();
      // Discover internal <a href="/...">
      for (const m of html.matchAll(/<a\b[^>]*\bhref="(\/[^"#]*)"/gi)) {
        const href = m[1];
        if (!visited.has(href) && !href.startsWith("/api/") && !href.startsWith("/admin")) {
          queue.push(href);
        }
      }
      // Verify all local images & scripts load cleanly (200)
      for (const m of html.matchAll(/\b(?:src)="(\/[^"?#]+)"/gi)) {
        const asset = m[1];
        if (checkedAssets.has(asset)) continue;
        checkedAssets.add(asset);
        const aRes = await srv.req(asset, { headers: { "user-agent": GOOGLEBOT_UA } });
        assert.equal(aRes.status, 200, `broken asset ${asset} referenced on ${current}`);
      }
    }

    // Utility & legal pages must NOT be blocked by robots.txt so Googlebot can read their noindex
    for (const util of ["/cart", "/checkout", "/thanks", "/unsubscribe", "/legal", "/terms"]) {
      assert.equal(robots.isAllowed(util), true, `${util} must not be disallowed in robots.txt (needs to read noindex)`);
      const html = await (await srv.req(util, { headers: { "user-agent": GOOGLEBOT_UA } })).text();
      assert.match(html, /<meta\s+name="robots"\s+content="[^"]*noindex/i, `${util} must have noindex`);
    }
  });
});
