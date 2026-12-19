const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export const $ = (id) => document.getElementById(id);
export const $$ = (sel, root = document) => root.querySelectorAll(sel);
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ESC[c]);

const wrapStorage = (backend) => ({
  get(key, fallback = null) {
    try {
      const raw = backend.getItem(key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, val) {
    try {
      val === undefined ? backend.removeItem(key) : backend.setItem(key, JSON.stringify(val));
    } catch {}
  },
  remove(key) {
    try { backend.removeItem(key); } catch {}
  },
});

export const ls = wrapStorage(localStorage);
export const ss = wrapStorage(sessionStorage);
