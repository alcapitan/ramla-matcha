import { initTheme } from "/js/core/theme.js";
import { $, money } from "./api.js";
import { createOrdersTab } from "./tabs/orders.js";
import { createProductsTab } from "./tabs/products.js";
import { createDeliveryTab } from "./tabs/delivery.js";
import { createPromosTab } from "./tabs/promos.js";
import { createSettingsTab } from "./tabs/settings.js";

initTheme();

const TABS = ["orders", "products", "delivery", "promos", "settings"];

function renderKpis() {
  const { orders, subscribers } = ordersTab.getData();
  const products = productsTab.getProducts();
  const ca = orders
    .filter((x) => ["confirmed", "shipped", "delivered"].includes(x.status))
    .reduce((s, x) => s + x.total, 0);
  $("kpi-ca").textContent = money(ca);
  $("kpi-new").textContent = String(orders.filter((x) => x.status === "new").length);
  $("kpi-prod").textContent = `${products.filter((p) => p.active).length} / ${products.length}`;
  $("kpi-subs").textContent = String(subscribers);
}

const ordersTab = createOrdersTab(renderKpis);
const productsTab = createProductsTab(renderKpis);
const deliveryTab = createDeliveryTab();
const promosTab = createPromosTab();
const settingsTab = createSettingsTab();

function switchTab(next) {
  document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("on", b.dataset.tab === next));
  TABS.forEach((t) => ($("panel-" + t).hidden = next !== t));
  $("new-product-btn").hidden = next !== "products";
  if (next === "delivery" && !deliveryTab.isLoaded()) deliveryTab.load();
  if (next === "promos") promosTab.load();
  if (next === "settings" && !settingsTab.isLoaded()) settingsTab.load();
}

document.querySelector(".tabs").addEventListener("click", (e) => {
  const tb = e.target.closest("[data-tab]");
  if (tb) switchTab(tb.dataset.tab);
});

$("logout-btn").addEventListener("click", async () => {
  await fetch("/api/admin/logout", { method: "POST" });
  location.replace("/admin/login");
});

Promise.all([ordersTab.load(), productsTab.load()]);
setInterval(() => ordersTab.load(), 60000);
