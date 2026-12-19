import { $, esc } from "/js/core/dom.js";

export { $, esc };
export const money = (n) => Number(n).toLocaleString("fr-FR") + " DA";

let toastTimer;
export function toast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}

export async function api(url, opts = {}) {
  const r = await fetch(url, { credentials: "same-origin", ...opts });
  if (r.status === 401) {
    location.replace("/admin/login");
    throw new Error("unauthorized");
  }
  return r;
}

export const apiJson = (url, method, body) =>
  api(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
