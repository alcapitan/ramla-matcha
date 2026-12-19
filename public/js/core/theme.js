import { $$ } from "./dom.js";

const KEY = "ramla_theme";
const darkQuery = window.matchMedia?.("(prefers-color-scheme: dark)") ?? null;
const sysTheme = () => (darkQuery?.matches ? "dark" : "light");

const getChoice = () => {
  try { return sessionStorage.getItem(KEY); } catch { return null; }
};
const setChoice = (v) => {
  try { v ? sessionStorage.setItem(KEY, v) : sessionStorage.removeItem(KEY); } catch {}
};

export const isDark = () => (document.documentElement.dataset.theme || sysTheme()) === "dark";

function applyTheme(t) {
  if (t === "dark" || t === "light") document.documentElement.dataset.theme = t;
  else delete document.documentElement.dataset.theme;
  $$('meta[name="theme-color"]').forEach((m) => (m.content = isDark() ? "#12150F" : "#EFE9DD"));
}

export function initTheme() {
  try { localStorage.removeItem(KEY); } catch {}
  applyTheme(getChoice());
  darkQuery?.addEventListener?.("change", () => applyTheme(getChoice()));
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".theme-btn")) return;
    const next = isDark() ? "light" : "dark";
    const choice = next === sysTheme() ? null : next;
    setChoice(choice);
    applyTheme(choice);
  });
}
