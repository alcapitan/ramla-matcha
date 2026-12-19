"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const wilayas = require("../wilayas");
const {
  openDatabase,
  seedDeliveryRates,
  seedSettings,
  seedSubscribersAndPromos,
  seedOrders,
} = require("../db");
const { createDeliveryRepository } = require("../db/delivery");
const { createSettingsRepository } = require("../db/settings");
const { createPromosRepository } = require("../db/promos");
const { createOrdersRepository } = require("../db/orders");
const { createSessionsRepository } = require("../db/sessions");

describe("SQLite delivery, settings, promos, orders & sessions", () => {
  it("seeds 58 wilayas and updates rates dynamically", () => {
    const db = openDatabase(":memory:");
    const n = seedDeliveryRates(db, wilayas, {
      home: 750,
      desk: 450,
      overrides: { "16": { home: 700, desk: 400 }, "49": { home: 1300, desk: null } },
    });
    assert.equal(n, 58);

    const repo = createDeliveryRepository(db);
    assert.equal(repo.list().length, 58);
    assert.equal(repo.getByCode(16).homeFee, 700);
    assert.equal(repo.getByCode(49).deskFee, null);

    const updated = repo.update(16, { homeFee: 650, deskFee: 350, carrier: "Yalidine" });
    assert.equal(updated.homeFee, 650);
    assert.equal(updated.carrier, "Yalidine");
    db.close();
  });

  it("manages settings including multiple announcement banners and legacy migration", () => {
    const db = openDatabase(":memory:");
    seedSettings(db, { instagram: "ramla.test" });
    const repo = createSettingsRepository(db);

    assert.equal(repo.get("instagram"), "ramla.test");
    assert.equal(repo.getAll().announcements.length, 1);
    assert.equal(repo.getAll().announcements[0].active, false);

    const next = repo.setMany({
      discountPercent: 15,
      announcements: [
        { id: "b1", active: true, level: "danger", en: "Closed soon", ar: "إغلاق قريب" },
        { id: "b2", active: true, level: "sand", en: "Free gift!", ar: "هدية!" },
      ],
    });
    assert.equal(next.discountPercent, 15);
    assert.equal(next.announcements.length, 2);
    assert.equal(next.announcements[0].level, "danger");
    assert.equal(next.announcements[1].en, "Free gift!");
    assert.equal(next.announcements[1].level, "sand");

    // Legacy singular `announcement` migration when `announcements` key is absent
    const dbLegacy = openDatabase(":memory:");
    dbLegacy
      .prepare("INSERT INTO settings (key, value) VALUES (?, ?)")
      .run(
        "announcement",
        JSON.stringify({ active: true, level: "danger", en: "Holiday", ar: "عطلة" }),
      );
    const legacyRepo = createSettingsRepository(dbLegacy);
    const migrated = legacyRepo.getAll().announcements;
    assert.equal(migrated.length, 2);
    assert.equal(migrated[0].en, "Holiday");
    assert.equal(migrated[1].id, "default-cod");
    dbLegacy.close();
    db.close();
  });

  it("manages subscribers, single-use and multi-use promo codes", () => {
    const db = openDatabase(":memory:");
    seedSubscribersAndPromos(db, {
      "old@example.com": { code: "RAMLA10-OLD01", lang: "en", createdAt: "2026-01-01T00:00:00Z", usedBy: null },
    });
    const repo = createPromosRepository(db);

    assert.equal(repo.validateCode("RAMLA10-OLD01").valid, true);
    assert.equal(repo.consumeCode("RAMLA10-OLD01"), true);
    assert.equal(repo.validateCode("RAMLA10-OLD01").reason, "used");

    const plainSub = repo.subscribe("plain@example.com", "en");
    assert.equal(plainSub.code, null);
    assert.equal(plainSub.alreadyUsed, false);
    assert.equal(repo.unsubscribe("plain@example.com"), true);

    const sub = repo.subscribe("new@example.com", "ar", 10);
    assert.ok(sub.code.startsWith("RAMLA10-"));
    assert.equal(repo.validateCode(sub.code).valid, true);
    assert.equal(repo.unsubscribe("new@example.com"), true);

    repo.upsertPromo({ code: "EID20", percent: 20, maxUses: 2, active: true });
    assert.equal(repo.validateCode("EID20").percent, 20);
    assert.equal(repo.consumeCode("EID20"), true);
    assert.equal(repo.validateCode("EID20").valid, true);
    assert.equal(repo.consumeCode("EID20"), true);
    assert.equal(repo.validateCode("EID20").reason, "used");
    db.close();
  });

  it("creates orders, normalizes items and updates status", () => {
    const db = openDatabase(":memory:");
    seedOrders(db, {
      seq: 1,
      list: [
        {
          id: "RML-0001",
          status: "delivered",
          lang: "en",
          customer: { firstName: "Amina", lastName: "B", phone: "0550000001", commune: "Alger", address: "Rue 1" },
          wilaya: { code: 16, name: "Alger" },
          deliveryType: "home",
          items: [{ id: "matcha-30g", name: "Matcha", qty: 1, unitPrice: 3900, lineTotal: 3900 }],
          subtotal: 3900,
          discount: 0,
          deliveryFee: 700,
          total: 4600,
          whatsappLink: "https://wa.me/213550000001",
        },
      ],
    });
    const repo = createOrdersRepository(db);
    const created = repo.create({
      lang: "ar",
      customer: { firstName: "Sara", lastName: "K", phone: "0661234567", commune: "Oran", address: "Bd 2" },
      wilaya: { code: 31, name: "Oran" },
      deliveryType: "desk",
      items: [{ id: "whisk", name: "Whisk", qty: 2, unitPrice: 1800, lineTotal: 3600 }],
      subtotal: 3600,
      discount: 0,
      deliveryFee: 450,
      total: 4050,
      buildWhatsappLink: (id) => `https://wa.me/213661234567?text=${id}`,
    });

    assert.equal(created.id, "RML-0002");
    assert.equal(repo.list().length, 2);
    assert.equal(repo.updateStatus("RML-0002", "confirmed"), true);
    assert.equal(repo.getById("RML-0002").status, "confirmed");
    db.close();
  });

  it("creates, verifies and destroys admin sessions", () => {
    const db = openDatabase(":memory:");
    const sessions = createSessionsRepository(db);

    const { token } = sessions.create(60_000);
    assert.equal(sessions.verify(token), true);
    assert.equal(sessions.verify("wrong-token"), false);
    assert.equal(sessions.destroy(token), true);
    assert.equal(sessions.verify(token), false);
    db.close();
  });
});
