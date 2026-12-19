"use strict";

const fs = require("fs");
const path = require("path");
const { ROOT_DIR, DATA_DIR, DB_PATH, CONFIG_PATH } = require("./config");
const {
  openDatabase,
  seedProductsFromLegacy,
  seedDeliveryRates,
  seedSettings,
  seedSubscribersAndPromos,
  seedOrders,
} = require("../db");
const { createProductRepository } = require("../db/products");
const { createSettingsRepository } = require("../db/settings");
const { createDeliveryRepository } = require("../db/delivery");
const { createPromosRepository } = require("../db/promos");
const { createOrdersRepository } = require("../db/orders");
const { createSessionsRepository } = require("../db/sessions");

function readJsonIfExists(filePath) {
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (e) {
    console.error(`[seed] ${filePath} illisible :`, e.message);
    return null;
  }
}

function initDatabase() {
  const db = openDatabase(DB_PATH);
  const legacyShop = readJsonIfExists(CONFIG_PATH) || {};
  const wilayasPath = path.join(ROOT_DIR, "wilayas.js");
  const legacyWilayas = fs.existsSync(wilayasPath) ? require(wilayasPath) : [];
  const legacySubscribers = readJsonIfExists(
    path.join(DATA_DIR, "subscribers.json"),
  );
  const legacyOrders = readJsonIfExists(path.join(DATA_DIR, "orders.json"));

  const seeded = {
    products: seedProductsFromLegacy(db, legacyShop.products),
    delivery: seedDeliveryRates(
      db,
      legacyWilayas,
      legacyShop.delivery,
      legacyShop.legal?.carrier || "RedEx",
    ),
    settings: seedSettings(db, legacyShop),
    subscribers: seedSubscribersAndPromos(
      db,
      legacySubscribers,
      Number(legacyShop.discountPercent) || 10,
    ),
    orders: seedOrders(db, legacyOrders),
  };

  const summary = Object.entries(seeded)
    .filter(([, n]) => n > 0)
    .map(([k, n]) => `${k}=${n}`)
    .join(", ");
  if (summary) {
    console.log(`[db] Migration initiale vers ${DB_PATH} : ${summary}`);
  }

  return {
    db,
    productsRepo: createProductRepository(db),
    settingsRepo: createSettingsRepository(db),
    deliveryRepo: createDeliveryRepository(db),
    promosRepo: createPromosRepository(db),
    ordersRepo: createOrdersRepository(db),
    sessionsRepo: createSessionsRepository(db),
  };
}

module.exports = { initDatabase };
