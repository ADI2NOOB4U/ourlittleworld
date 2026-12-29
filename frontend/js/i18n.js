/**
 * Central lightweight i18n engine for Our Little World (English + Hindi).
 *
 * - Zero external dependencies.
 * - Nested key lookup with English fallback.
 * - Interpolation ({{var}}) and simple pluralization (_one / _other).
 * - Separate persistence scopes for creator/platform UI vs published recipient sites.
 * - Never translates or alters user-written content.
 */

import { en } from "../data/i18n/en.js";
import { hi } from "../data/i18n/hi.js";

export const SUPPORTED_LANGUAGES = ["en", "hi"];
export const DEFAULT_LANGUAGE = "en";
const GLOBAL_STORAGE_KEY = "olw_lang";

const DICTS = { en, hi };
const listeners = new Set();

let currentLang = DEFAULT_LANGUAGE;
let currentScope = "global";

function storageKeyForScope(scope) {
  return scope && scope !== "global" ? `olw_lang_site:${scope}` : GLOBAL_STORAGE_KEY;
}

export function normalizeLanguage(lang) {
  const clean = String(lang || "").trim().toLowerCase().slice(0, 2);
  return SUPPORTED_LANGUAGES.includes(clean) ? clean : DEFAULT_LANGUAGE;
}

function readStoredLanguage(scope = "global") {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(storageKeyForScope(scope));
    return raw && SUPPORTED_LANGUAGES.includes(raw) ? raw : null;
  } catch {
    return null;
  }
}

function writeStoredLanguage(lang, scope = "global") {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKeyForScope(scope), lang);
  } catch {
    // Ignore storage quota/private mode errors
  }
}

function lookup(dict, key) {
  if (!dict || !key) return undefined;
  return String(key).split(".").reduce((acc, part) => (
    acc && typeof acc === "object" && Object.prototype.hasOwnProperty.call(acc, part)
      ? acc[part]
      : undefined
  ), dict);
}

export function getLanguage() {
  return currentLang;
}

export function getLocaleTag(lang = currentLang) {
  return normalizeLanguage(lang) === "hi" ? "hi-IN" : "en-IN";
}

export function tc(englishText, vars = {}, lang = null) {
  const targetLang = lang ? normalizeLanguage(lang) : currentLang;
  const source = String(englishText ?? "");
  const dictionary = DICTS[targetLang]?.copy || DICTS.en.copy || {};
  let value = dictionary[source] ?? source;
  return String(value).replace(/\\{\\{(\\w+)\\}\\}/g, (_, token) => (
    vars && Object.prototype.hasOwnProperty.call(vars, token) ? String(vars[token]) : ""
  ));
}

export function t(key, vars = {}, lang = null) {
  const targetLang = lang ? normalizeLanguage(lang) : currentLang;
  const dict = DICTS[targetLang] || DICTS.en;

  let resolvedKey = key;
  if (vars && typeof vars.count === "number") {
    const suffix = vars.count === 1 ? "_one" : "_other";
    if (lookup(dict, `${key}${suffix}`) !== undefined || lookup(DICTS.en, `${key}${suffix}`) !== undefined) {
      resolvedKey = `${key}${suffix}`;
    }
  }

  let value = lookup(dict, resolvedKey);
  if (value === undefined && targetLang !== "en") {
    value = lookup(DICTS.en, resolvedKey);
  }
  if (typeof value !== "string") return key;

  return value.replace(/\{\{(\w+)\}\}/g, (_, token) => (
    vars && Object.prototype.hasOwnProperty.call(vars, token) ? String(vars[token]) : ""
  ));
}

export function formatLocaleDate(value, options = {}, lang = null) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  try {
    return new Intl.DateTimeFormat(getLocaleTag(lang || currentLang), options).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function formatLocaleNumber(value, lang = null) {
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value ?? "");
  try {
    return new Intl.NumberFormat(getLocaleTag(lang || currentLang)).format(num);
  } catch {
    return String(num);
  }
}

function announceLanguageChange(lang) {
  if (typeof document === "undefined") return;
  let region = document.getElementById("olw-lang-live");
  if (!region) {
    region = document.createElement("div");
    region.id = "olw-lang-live";
    region.className = "sr-only";
    region.setAttribute("role", "status");
    region.setAttribute("aria-live", "polite");
    document.body.append(region);
  }
  region.textContent = t("lang.switched", {}, lang);
}

export function applyTranslations(root = null) {
  if (typeof document === "undefined") return;
  const scopeRoot = root || document;
  document.documentElement.lang = currentLang;

  scopeRoot.querySelectorAll("[data-i18n]").forEach((node) => {
    const key = node.getAttribute("data-i18n");
    if (key) node.textContent = t(key);
  });

  scopeRoot.querySelectorAll("[data-i18n-placeholder]").forEach((node) => {
    const key = node.getAttribute("data-i18n-placeholder");
    if (key) node.setAttribute("placeholder", t(key));
  });

  scopeRoot.querySelectorAll("[data-i18n-aria]").forEach((node) => {
    const key = node.getAttribute("data-i18n-aria");
    if (key) node.setAttribute("aria-label", t(key));
  });

  scopeRoot.querySelectorAll("[data-i18n-title]").forEach((node) => {
    const key = node.getAttribute("data-i18n-title");
    if (key) node.setAttribute("title", t(key));
  });

  scopeRoot.querySelectorAll("[data-i18n-alt]").forEach((node) => {
    const key = node.getAttribute("data-i18n-alt");
    if (key) node.setAttribute("alt", t(key));
  });

  scopeRoot.querySelectorAll("[data-i18n-aria-description]").forEach((node) => {
    const key = node.getAttribute("data-i18n-aria-description");
    if (key) node.setAttribute("aria-description", t(key));
  });

  scopeRoot.querySelectorAll("[data-i18n-meta]").forEach((node) => {
    const key = node.getAttribute("data-i18n-meta");
    if (key) node.setAttribute("content", t(key));
  });

  scopeRoot.querySelectorAll(".olw-lang-btn").forEach((btn) => {
    const active = btn.getAttribute("data-lang") === currentLang;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", active ? "true" : "false");
  });
}

export function onLanguageChange(callback) {
  if (typeof callback !== "function") return () => {};
  listeners.add(callback);
  return () => listeners.delete(callback);
}

export function setLanguage(lang, { persist = true, scope = null, announce = true } = {}) {
  const next = normalizeLanguage(lang);
  if (scope) currentScope = scope;
  currentLang = next;
  if (persist) writeStoredLanguage(next, currentScope);
  applyTranslations();
  if (announce) announceLanguageChange(next);
  listeners.forEach((cb) => {
    try { cb(next); } catch {}
  });
  return next;
}

export function initI18n({ scope = "global", defaultLanguage = DEFAULT_LANGUAGE } = {}) {
  currentScope = scope;
  const stored = readStoredLanguage(scope);
  currentLang = stored || normalizeLanguage(defaultLanguage);
  applyTranslations();
  return currentLang;
}

/**
 * Renders an accessible segmented language switcher displaying "English" and "हिन्दी"
 * (never relying on flags as sole identifiers).
 */
export function mountLanguageSelector(container, { scope = null } = {}) {
  if (!container || typeof document === "undefined") return null;
  const wrap = document.createElement("div");
  wrap.className = "olw-lang-switch";
  wrap.setAttribute("role", "group");
  wrap.setAttribute("aria-label", t("lang.label"));

  [
    { code: "en", label: "English" },
    { code: "hi", label: "हिन्दी" },
  ].forEach(({ code, label }) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `olw-lang-btn${currentLang === code ? " is-active" : ""}`;
    btn.setAttribute("data-lang", code);
    btn.setAttribute("lang", code);
    btn.setAttribute("aria-pressed", currentLang === code ? "true" : "false");
    btn.textContent = currentLang === "hi" ? (code === "en" ? "EN" : "HI") : (code === "en" ? "EN" : "HI");
    btn.addEventListener("click", () => {
      setLanguage(code, { persist: true, scope: scope || currentScope, announce: true });
    });
    wrap.append(btn);
  });

  container.replaceChildren(wrap);
  return wrap;
}
