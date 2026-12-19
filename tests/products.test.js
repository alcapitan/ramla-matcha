import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { openDatabase, seedProductsFromLegacy, DEFAULT_PRODUCTS } from "../db/index.js";
import { createProductRepository } from "../db/products.js";

describe("SQLite products repository", () => {
  it("seeds default products idempotently when shop.json has no products", () => {
    const db = openDatabase(":memory:");
    const first = seedProductsFromLegacy(db, undefined);
    const second = seedProductsFromLegacy(db, undefined);

    assert.equal(first, DEFAULT_PRODUCTS.length);
    assert.equal(second, 0);

    const repo = createProductRepository(db);
    assert.equal(repo.list().length, 3);
    assert.equal(repo.list({ includeInactive: true }).length, 5);
    assert.equal(repo.getById("glow-up-planner"), null);
    assert.equal(repo.getById("glow-up-box"), null);

    const duo = repo.getById("matcha-duo");
    assert.equal(duo.category, "matcha");
    assert.equal(duo.price, 7400);
    assert.equal(duo.compareAtPrice, 8800);
    assert.equal(duo.badge, "new");
    assert.equal(duo.weightGrams, 60);
    assert.equal(duo.image, "/img/matcha-duo.jpg");

    const planner = repo.getById("glow-up-planner", { includeInactive: true });
    assert.equal(planner.active, false);
    assert.equal(planner.category, "accessory");
    assert.equal(planner.price, 3500);
    assert.equal(planner.compareAtPrice, null);
    assert.equal(planner.badge, "new");
    assert.equal(planner.image, "/img/glow-up-planner-box.jpg");
    assert.deepEqual(planner.gallery, [
      "/img/glow-up-planner-box.jpg",
      "/img/glow-up-planner-hand.jpg",
      "/img/glow-up-planner-vision.jpg",
      "/img/glow-up-planner-daily.jpg",
      "/img/glow-up-planner-tracker.jpg",
      "/img/glow-up-planner-ramadan.jpg",
    ]);

    const glowBox = repo.getById("glow-up-box", { includeInactive: true });
    assert.equal(glowBox.active, false);
    assert.equal(glowBox.category, "bundle");
    assert.equal(glowBox.price, 7000);
    assert.equal(glowBox.compareAtPrice, 7900);
    assert.equal(glowBox.badge, "new");
    assert.equal(glowBox.image, "/img/glow-up-box.jpg");
    assert.deepEqual(glowBox.gallery, [
      "/img/glow-up-box.jpg",
      "/img/glow-up-box-video.mp4",
      "/img/glow-up-box-contents.jpg",
      "/img/glow-up-box-ritual.jpg",
      "/img/glow-up-planner-vision.jpg",
    ]);

    const matcha = repo.getById("matcha-30g");
    assert.equal(matcha.category, "matcha");
    assert.equal(matcha.price, 3900);
    assert.equal(matcha.badge, "bestseller");
    assert.equal(matcha.weightGrams, 30);
    assert.equal(matcha.gallery.length, 6);
    assert.equal(matcha.image, "/img/tin.jpg");
    assert.ok(matcha.shortDescription.en.length > 10);
    assert.ok(matcha.shortDescription.ar.length > 10);
    db.close();
  });

  it("can disable and re-enable a product", () => {
    const db = openDatabase(":memory:");
    seedProductsFromLegacy(db);
    const repo = createProductRepository(db);

    assert.equal(repo.setActive("whisk", false), true);
    assert.equal(repo.list().length, 2);
    assert.equal(repo.getById("whisk"), null);

    const hidden = repo.getById("whisk", { includeInactive: true });
    assert.equal(hidden.active, false);
    assert.equal(repo.list({ includeInactive: true }).length, 5);

    assert.equal(repo.setActive("whisk", true), true);
    assert.equal(repo.getById("whisk").active, true);
    db.close();
  });

  it("supports upsert, ordering, compareAtPrice, stock and deletion", () => {
    const db = openDatabase(":memory:");
    const repo = createProductRepository(db);

    const created = repo.upsert({
      id: "starter-kit",
      category: "bundle",
      price: 5200,
      compareAtPrice: 5700,
      stock: 5,
      featured: true,
      badge: "new",
      sortOrder: -1,
      gallery: ["/img/tin.jpg", "/img/whisk.jpg"],
      name: { en: "Starter Kit", ar: "طقم البداية", fr: "Kit Découverte" },
      shortDescription: { en: "Matcha + Chasen", ar: "ماتشا + مخفقة" },
    });

    assert.equal(created.id, "starter-kit");
    assert.equal(created.compareAtPrice, 5700);
    assert.equal(created.inStock, true);
    assert.equal(created.name.fr, "Kit Découverte");
    assert.deepEqual(created.gallery, ["/img/tin.jpg", "/img/whisk.jpg"]);

    assert.equal(repo.decrementStock("starter-kit", 3), true);
    assert.equal(repo.getById("starter-kit").stock, 2);
    assert.equal(repo.decrementStock("starter-kit", 3), false);
    assert.equal(repo.getById("starter-kit").stock, 2);

    assert.equal(repo.remove("starter-kit"), true);
    assert.equal(repo.getById("starter-kit", { includeInactive: true }), null);
    db.close();
  });

  it("rejects invalid product payloads", () => {
    const db = openDatabase(":memory:");
    const repo = createProductRepository(db);

    assert.throws(() => repo.upsert({ id: "Bad ID!", price: 100, name: { en: "X" } }), /invalid_product_id/);
    assert.throws(() => repo.upsert({ id: "ok", price: -10, name: { en: "X" } }), /invalid_price/);
    assert.throws(() => repo.upsert({ id: "ok", price: 1000, compareAtPrice: 900, name: { en: "X" } }), /invalid_compare_at_price/);
    assert.throws(() => repo.upsert({ id: "ok", price: 1000, category: "invalid", name: { en: "X" } }), /invalid_category/);
    db.close();
  });
});
