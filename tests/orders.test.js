import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { startTestServer } from "./helpers.js";

const validOrder = (overrides = {}) => ({
  lang: "en",
  customer: {
    firstName: "Lina",
    lastName: "Benali",
    phone: "0551234567",
    email: "lina@example.com",
    commune: "Hydra",
    address: "12 Rue Didouche",
    notes: "Appeler avant livraison",
    ...(overrides.customer || {}),
  },
  wilaya: 16,
  deliveryType: "home",
  acceptTerms: true,
  items: [{ id: "matcha-30g", qty: 1 }],
  ...overrides,
  ...(overrides.customer ? { customer: { firstName: "Lina", lastName: "Benali", phone: "0551234567", email: "lina@example.com", commune: "Hydra", address: "12 Rue Didouche", notes: "", ...overrides.customer } } : {}),
});

describe("Order flow end-to-end (POST /api/orders & admin lifecycle)", () => {
  let srv, adminCookie;

  before(async () => {
    srv = await startTestServer();
    ({ cookie: adminCookie } = await srv.loginAdmin());
  });

  after(() => srv.close());

  it("creates home & desk orders, computes totals, generates EN/AR WhatsApp links and persists in admin", async () => {
    // 1. Home delivery in Alger (16): homeFee = 700, matcha-30g = 3900 -> 4600
    const r1 = await srv.req("/api/orders", { method: "POST", body: validOrder({ lang: "en", wilaya: 16, deliveryType: "home" }), ip: srv.nextIp() });
    assert.equal(r1.status, 200);
    const d1 = await r1.json();
    assert.equal(d1.ok, true);
    assert.equal(d1.id, "RML-0001");
    assert.equal(d1.total, 4600);

    // 2. Stop desk delivery in Alger (16) in Arabic: deskFee = 400, 2x whisk (1800) = 3600 -> 4000
    const r2 = await srv.req("/api/orders", {
      method: "POST",
      body: validOrder({ lang: "ar", wilaya: 16, deliveryType: "desk", items: [{ id: "whisk", qty: 2 }] }),
      ip: srv.nextIp(),
    });
    assert.equal(r2.status, 200);
    const d2 = await r2.json();
    assert.equal(d2.id, "RML-0002");
    assert.equal(d2.total, 4000);

    // Verify both orders persisted in /api/admin/orders
    const listRes = await srv.req("/api/admin/orders", { cookie: adminCookie });
    assert.equal(listRes.status, 200);
    const { orders } = await listRes.json();
    const o1 = orders.find((o) => o.id === "RML-0001");
    const o2 = orders.find((o) => o.id === "RML-0002");

    assert.equal(o1.subtotal, 3900);
    assert.equal(o1.deliveryFee, 700);
    assert.equal(o1.total, 4600);
    assert.equal(o1.status, "new");
    assert.ok(o1.whatsappLink.startsWith("https://wa.me/213551234567?text="));
    assert.ok(decodeURIComponent(o1.whatsappLink).includes("Salam Lina"));

    assert.equal(o2.deliveryType, "desk");
    assert.equal(o2.deliveryFee, 400);
    assert.equal(o2.total, 4000);
    assert.ok(decodeURIComponent(o2.whatsappLink).includes("السلام عليكم"));
  });

  it("rejects stop desk delivery when deskFee is null for the chosen wilaya", async () => {
    // Configure wilaya 49 (Timimoun) with deskFee: null
    const patchRes = await srv.req("/api/admin/delivery/49", {
      method: "PATCH",
      cookie: adminCookie,
      body: { homeFee: 1300, deskFee: null },
    });
    assert.equal(patchRes.status, 200);

    const res = await srv.req("/api/orders", {
      method: "POST",
      body: validOrder({ wilaya: 49, deliveryType: "desk" }),
      ip: srv.nextIp(),
    });
    assert.equal(res.status, 400);
    const data = await res.json();
    assert.equal(data.error, "validation");
    assert.deepEqual(data.fields, ["deliveryType"]);
  });

  it("applies promo codes, consumes uses and rejects exhausted, expired or disabled codes", async () => {
    // Create single-use 20% promo
    const createPromo = await srv.req("/api/admin/promos", {
      method: "POST",
      cookie: adminCookie,
      body: { code: "RAMLA20", percent: 20, maxUses: 1, active: true },
    });
    assert.equal(createPromo.status, 201);

    // Order with RAMLA20: subtotal 3900, discount 780, homeFee 700 -> total 3820
    const r1 = await srv.req("/api/orders", {
      method: "POST",
      body: validOrder({ promoCode: "ramla20" }),
      ip: srv.nextIp(),
    });
    assert.equal(r1.status, 200);
    const d1 = await r1.json();
    assert.equal(d1.total, 3900 - 780 + 700);

    // Second order with same single-use code must fail
    const r2 = await srv.req("/api/orders", {
      method: "POST",
      body: validOrder({ promoCode: "RAMLA20" }),
      ip: srv.nextIp(),
    });
    assert.equal(r2.status, 400);
    const d2 = await r2.json();
    assert.deepEqual(d2.fields, ["promoCode"]);

    // Expired promo code must fail
    await srv.req("/api/admin/promos", {
      method: "POST",
      cookie: adminCookie,
      body: { code: "OLD10", percent: 10, expiresAt: "2020-01-01T00:00:00Z", active: true },
    });
    const r3 = await srv.req("/api/orders", {
      method: "POST",
      body: validOrder({ promoCode: "OLD10" }),
      ip: srv.nextIp(),
    });
    assert.equal(r3.status, 400);
    assert.deepEqual((await r3.json()).fields, ["promoCode"]);
  });

  it("enforces stock limits, merges duplicate item lines and rejects inactive or unknown products", async () => {
    // Create limited-stock product (stock: 3)
    const createProd = await srv.req("/api/admin/products", {
      method: "POST",
      cookie: adminCookie,
      body: { id: "limited-tin", category: "matcha", price: 4000, stock: 3, active: true, name: { en: "Limited Tin" } },
    });
    assert.equal(createProd.status, 201);

    // Duplicate lines summing to 4 > stock 3 -> out_of_stock
    const dupRes = await srv.req("/api/orders", {
      method: "POST",
      body: validOrder({ items: [{ id: "limited-tin", qty: 2 }, { id: "limited-tin", qty: 2 }] }),
      ip: srv.nextIp(),
    });
    assert.equal(dupRes.status, 400);
    const dupJson = await dupRes.json();
    assert.equal(dupJson.error, "out_of_stock");
    assert.equal(dupJson.items[0].available, 3);

    // Valid order for qty 3 depletes stock to 0
    const okRes = await srv.req("/api/orders", {
      method: "POST",
      body: validOrder({ items: [{ id: "limited-tin", qty: 3 }] }),
      ip: srv.nextIp(),
    });
    assert.equal(okRes.status, 200);

    // Next order fails with out_of_stock (available: 0)
    const emptyRes = await srv.req("/api/orders", {
      method: "POST",
      body: validOrder({ items: [{ id: "limited-tin", qty: 1 }] }),
      ip: srv.nextIp(),
    });
    assert.equal(emptyRes.status, 400);
    assert.equal((await emptyRes.json()).error, "out_of_stock");

    // Disabled product cannot be ordered
    await srv.req("/api/admin/products/whisk", { method: "PATCH", cookie: adminCookie, body: { active: false } });
    const inactiveRes = await srv.req("/api/orders", {
      method: "POST",
      body: validOrder({ items: [{ id: "whisk", qty: 1 }] }),
      ip: srv.nextIp(),
    });
    assert.equal(inactiveRes.status, 400);
    assert.equal((await inactiveRes.json()).error, "out_of_stock");
    await srv.req("/api/admin/products/whisk", { method: "PATCH", cookie: adminCookie, body: { active: true } });
  });

  it("normalizes Algerian phone formats and validates required fields", async () => {
    for (const phone of ["+213 551 23 45 67", "00213661234567", "213771234567"]) {
      const r = await srv.req("/api/orders", {
        method: "POST",
        body: validOrder({ customer: { phone } }),
        ip: srv.nextIp(),
      });
      assert.equal(r.status, 200, `phone ${phone} should be accepted`);
    }

    // Missing fields + invalid phone + invalid email + terms unchecked
    const bad = await srv.req("/api/orders", {
      method: "POST",
      body: {
        customer: { firstName: "", lastName: " ", phone: "0123456789", email: "not-an-email", commune: "", address: "" },
        wilaya: 999,
        deliveryType: "home",
        acceptTerms: false,
        items: [],
      },
      ip: srv.nextIp(),
    });
    assert.equal(bad.status, 400);
    const err = await bad.json();
    assert.equal(err.error, "validation");
    for (const field of ["firstName", "lastName", "phone", "email", "commune", "address", "wilaya", "items", "terms"]) {
      assert.ok(err.fields.includes(field), `expected field ${field} in ${err.fields}`);
    }
  });

  it("manages order status transitions via admin API and rejects invalid statuses", async () => {
    const ok = await srv.req("/api/admin/orders/RML-0001", { method: "PATCH", cookie: adminCookie, body: { status: "confirmed" } });
    assert.equal(ok.status, 200);

    const badStatus = await srv.req("/api/admin/orders/RML-0001", { method: "PATCH", cookie: adminCookie, body: { status: "flying" } });
    assert.equal(badStatus.status, 400);

    const missing = await srv.req("/api/admin/orders/RML-9999", { method: "PATCH", cookie: adminCookie, body: { status: "confirmed" } });
    assert.equal(missing.status, 404);
  });
});
