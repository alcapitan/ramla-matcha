import fs from "node:fs";
import path from "node:path";
import wilayas from "../wilayas.js";
import { openDatabase } from "./sqlite.js";
import {
  seedProductsFromLegacy,
  seedDeliveryRates,
  seedSettings,
  seedSubscribersAndPromos,
  seedOrders,
} from "./seed.js";
import { createProductRepository } from "./products.js";
import { createSettingsRepository } from "./settings.js";
import { createDeliveryRepository } from "./delivery.js";
import { createPromosRepository } from "./promos.js";
import { createOrdersRepository } from "./orders.js";
import { createSessionsRepository } from "./sessions.js";

export { openDatabase } from "./sqlite.js";
export { DEFAULT_PRODUCTS, DEFAULT_SETTINGS } from "./defaults.js";
export {
  seedProductsFromLegacy,
  seedDeliveryRates,
  seedSettings,
  seedSubscribersAndPromos,
  seedOrders,
} from "./seed.js";

function readJson(filePath) {
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (e) {
    console.error(`[seed] ${filePath} illisible :`, e.message);
    return null;
  }
}

export function initDatabase({ dbPath, dataDir, configPath }) {
  const db = openDatabase(dbPath);
  const shop = readJson(configPath) || {};
  const seeded = {
    products: seedProductsFromLegacy(db, shop.products),
    delivery: seedDeliveryRates(db, wilayas, shop.delivery, shop.legal?.carrier || "RedEx"),
    settings: seedSettings(db, shop),
    subscribers: seedSubscribersAndPromos(db, readJson(path.join(dataDir, "subscribers.json")), Number(shop.discountPercent) || 10),
    orders: seedOrders(db, readJson(path.join(dataDir, "orders.json"))),
  };
  const summary = Object.entries(seeded).filter(([, n]) => n > 0).map(([k, n]) => `${k}=${n}`).join(", ");
  if (summary) console.log(`[db] Migration initiale vers ${dbPath} : ${summary}`);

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
