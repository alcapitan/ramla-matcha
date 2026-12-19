import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { startTestServer } from "./helpers.js";

describe("Admin auth, CRUD propagation & newsletter/promos API", () => {
  let srv;

  before(async () => {
    srv = await startTestServer();
  });

  after(() => srv.close());

  it("enforces admin authentication, cookie lifecycle and Basic auth fallback", async () => {
    // Unauthenticated API -> 401, HTML -> 302 /admin/login
    assert.equal((await srv.req("/api/admin/orders")).status, 401);
    const dashAnon = await srv.req("/admin");
    assert.equal(dashAnon.status, 302);
    assert.equal(dashAnon.headers.get("location"), "/admin/login");

    // Wrong password -> 401
    const badLogin = await srv.loginAdmin("wrong-pass");
    assert.equal(badLogin.res.status, 401);

    // Valid login -> 200 + HttpOnly cookie
    const { res, cookie } = await srv.loginAdmin();
    assert.equal(res.status, 200);
    assert.match(res.headers.get("set-cookie") || "", /HttpOnly/);
    assert.equal((await srv.req("/api/admin/orders", { cookie })).status, 200);

    // Logout destroys session
    assert.equal((await srv.req("/api/admin/logout", { method: "POST", cookie })).status, 200);
    assert.equal((await srv.req("/api/admin/orders", { cookie })).status, 401);

    // Basic auth fallback works
    const basic = "Basic " + Buffer.from(`admin:${srv.adminPassword}`).toString("base64");
    assert.equal((await srv.req("/api/admin/orders", { headers: { authorization: basic } })).status, 200);
  });

  it("propagates admin product, delivery and settings updates to public /api/shop", async () => {
    const { cookie } = await srv.loginAdmin();

    // Add a product
    const pRes = await srv.req("/api/admin/products", {
      method: "POST",
      cookie,
      body: { id: "tote-bag", category: "accessory", price: 2200, active: true, name: { en: "Ramla Tote", ar: "حقيبة رملة" } },
    });
    assert.equal(pRes.status, 201);

    // Update wilaya 16 homeFee
    const dRes = await srv.req("/api/admin/delivery/16", { method: "PATCH", cookie, body: { homeFee: 650, deskFee: 350 } });
    assert.equal(dRes.status, 200);

    // Update settings banners
    const sRes = await srv.req("/api/admin/settings", {
      method: "PATCH",
      cookie,
      body: { announcements: [{ id: "promo", active: true, level: "sand", en: "New drop!", ar: "إصدار جديد!" }] },
    });
    assert.equal(sRes.status, 200);

    // Verify public /api/shop reflects all 3 updates
    const shop = await (await srv.req("/api/shop")).json();
    assert.ok(shop.products.some((p) => p.id === "tote-bag"));
    assert.equal(shop.wilayas.find((w) => w.code === 16).homeFee, 650);
    assert.equal(shop.announcements[0].en, "New drop!");

    // Delete product
    assert.equal((await srv.req("/api/admin/products/tote-bag", { method: "DELETE", cookie })).status, 200);
    assert.equal((await srv.req("/api/admin/products/tote-bag", { method: "DELETE", cookie })).status, 404);
  });

  it("handles newsletter subscribe, promo validation, invalid unsubscribe and CSV export", async () => {
    const { cookie } = await srv.loginAdmin();

    // Subscribe invalid vs valid
    assert.equal((await srv.req("/api/subscribe", { method: "POST", body: { email: "bad" }, ip: srv.nextIp() })).status, 400);
    const subRes = await srv.req("/api/subscribe", { method: "POST", body: { email: "amina@example.com", lang: "ar" }, ip: srv.nextIp() });
    assert.equal(subRes.status, 200);

    // Validate promo code API
    await srv.req("/api/admin/promos", { method: "POST", cookie, body: { code: "WELCOME15", percent: 15, active: true } });
    const vOk = await (await srv.req("/api/validate-code", { method: "POST", body: { code: "welcome15" }, ip: srv.nextIp() })).json();
    assert.deepEqual(vOk, { valid: true, percent: 15 });
    const vBad = await (await srv.req("/api/validate-code", { method: "POST", body: { code: "NOPE" }, ip: srv.nextIp() })).json();
    assert.equal(vBad.valid, false);

    // Invalid unsubscribe link rejected
    const unsubBad = await srv.req("/api/unsubscribe", { method: "POST", body: { e: "YW1pbmFAZXhhbXBsZS5jb20", t: "tampered" }, ip: srv.nextIp() });
    assert.equal(unsubBad.status, 400);

    // Subscribers CSV contains subscribed email
    const csvRes = await srv.req("/api/admin/subscribers.csv", { cookie });
    assert.equal(csvRes.status, 200);
    const csv = await csvRes.text();
    assert.ok(csv.includes("amina@example.com"));
  });
});
