/**
 * Central lightweight i18n engine for Our Little World (English + Hindi).
 *
 * - Zero external dependencies.
 * - Nested key lookup with English fallback and missing-key tracking.
 * - Interpolation ({{var}}) and simple pluralization (_one / _other).
 * - Separate persistence scopes for creator/platform UI vs published recipient sites.
 * - Safe API error code localization (never renders raw backend strings blindly).
 * - Dynamic SEO metadata updates (document.title, description, Open Graph, Twitter).
 * - Never translates or alters user-written content.
 */

export const SUPPORTED_LANGUAGES = ["en", "hi"];
export const DEFAULT_LANGUAGE = "en";
const GLOBAL_STORAGE_KEY = "olw_lang";

const DICTS = {};
const dictPromises = new Map();
const listeners = new Set();
const missingKeys = new Set();

let currentLang = DEFAULT_LANGUAGE;
let currentScope = "global";
let activeSeoMeta = null;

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

function isDevEnvironment() {
  if (typeof window === "undefined") return false;
  const host = String(window.location?.hostname || "");
  return host === "localhost" || host === "127.0.0.1";
}

function recordMissingKey(lang, key) {
  const entry = `${lang}:${key}`;
  missingKeys.add(entry);
  if (isDevEnvironment() && typeof console !== "undefined" && typeof console.warn === "function") {
    console.warn(`[i18n] Missing translation key: ${entry}`);
  }
}

export function getMissingTranslations() {
  return [...missingKeys].sort();
}

export function resetMissingTranslations() {
  missingKeys.clear();
}

export function getLanguage() {
  return currentLang;
}

export function getScope() {
  return currentScope;
}

export function getLocaleTag(lang = currentLang) {
  return normalizeLanguage(lang) === "hi" ? "hi-IN" : "en-IN";
}

export function t(key, vars = {}, lang = null) {
  const targetLang = lang ? normalizeLanguage(lang) : currentLang;
  const dict = DICTS[targetLang] || DICTS.en || DICTS.hi || {};

  let resolvedKey = key;
  if (vars && typeof vars.count === "number") {
    const suffix = vars.count === 1 ? "_one" : "_other";
    if (lookup(dict, `${key}${suffix}`) !== undefined || (DICTS.en && lookup(DICTS.en, `${key}${suffix}`) !== undefined)) {
      resolvedKey = `${key}${suffix}`;
    }
  }

  let value = lookup(dict, resolvedKey);
  if (value === undefined && targetLang !== "en" && DICTS.en) {
    recordMissingKey(targetLang, resolvedKey);
    value = lookup(DICTS.en, resolvedKey);
  }
  if (typeof value !== "string") {
    recordMissingKey(targetLang, resolvedKey);
    return key;
  }

  return value.replace(/\{\{(\w+)\}\}/g, (_, token) => (
    vars && Object.prototype.hasOwnProperty.call(vars, token) ? String(vars[token]) : ""
  ));
}

/**
 * Safely maps known API error codes or HTTP statuses to localized user-facing messages.
 * Unknown errors always return the localized fallback message (never raw backend SQL/details).
 */
const ERROR_CODE_MAP = {
  UNAUTHORIZED: "errors.unauthorized",
  FORBIDDEN: "errors.forbidden",
  ADMIN_REQUIRED: "errors.adminRequired",
  CSRF_INVALID: "errors.csrfInvalid",
  CSRF_NETWORK_ERROR: "errors.network",
  CSRF_FETCH_FAILED: "errors.securitySession",
  CSRF_INVALID_RESPONSE: "errors.securitySession",
  TURNSTILE_REQUIRED: "errors.turnstileRequired",
  TURNSTILE_FAILED: "errors.turnstileFailed",
  TURNSTILE_EXPIRED: "errors.turnstileExpired",
  INVALID_CREDENTIALS: "errors.invalidCredentials",
  EMAIL_EXISTS: "errors.emailExists",
  EMAIL_IN_USE: "errors.emailExists",
  EMAIL_NOT_VERIFIED: "errors.emailNotVerified",
  OTP_INVALID: "errors.otpInvalid",
  OTP_EXPIRED: "errors.otpExpired",
  RATE_LIMITED: "errors.rateLimited",
  VALIDATION_ERROR: "errors.validationError",
  MEDIA_INVALID_TYPE: "errors.mediaInvalidType",
  MEDIA_TOO_LARGE: "errors.mediaTooLarge",
  MEDIA_NOT_FOUND: "errors.mediaNotFound",
  STORAGE_ERROR: "errors.storageError",
  MIGRATION_PENDING: "admin.migrationPending",
  POLICY_VERSION_MISMATCH: "cookie.policyUpdated",
  NOT_FOUND: "errors.notFound",
  NETWORK_ERROR: "errors.network",
};

export function translateError(errorOrCode, fallbackKey = "auth.genericError", lang = null) {
  const code = typeof errorOrCode === "string"
    ? errorOrCode
    : String(errorOrCode?.code || errorOrCode?.error || "").trim();
  const status = typeof errorOrCode === "object" && errorOrCode ? Number(errorOrCode.status) : 0;

  if (code && ERROR_CODE_MAP[code]) {
    return t(ERROR_CODE_MAP[code], {}, lang);
  }
  if (status === 401) return t("errors.unauthorized", {}, lang);
  if (status === 403) return t("errors.forbidden", {}, lang);
  if (status === 404) return t("errors.notFound", {}, lang);
  if (status === 413) return t("errors.mediaTooLarge", {}, lang);
  if (status === 429) return t("errors.rateLimited", {}, lang);
  if (status === 503) return t("errors.serviceUnavailable", {}, lang);
  return t(fallbackKey, {}, lang);
}

/**
 * Updates document.title and SEO/social meta tags dynamically when the language changes.
 * Keeps canonical URLs and routes untouched.
 */
export function setSeoMeta({ titleKey = null, descriptionKey = null, titleVars = {}, descriptionVars = {} } = {}) {
  activeSeoMeta = { titleKey, descriptionKey, titleVars, descriptionVars };
  applySeoMeta();
}

function applySeoMeta() {
  if (typeof document === "undefined" || !activeSeoMeta) return;
  const { titleKey, descriptionKey, titleVars, descriptionVars } = activeSeoMeta;

  if (titleKey) {
    const title = t(titleKey, titleVars);
    document.title = title;
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute("content", title);
    const twTitle = document.querySelector('meta[name="twitter:title"]');
    if (twTitle) twTitle.setAttribute("content", title);
  }

  if (descriptionKey) {
    const desc = t(descriptionKey, descriptionVars);
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute("content", desc);
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute("content", desc);
    const twDesc = document.querySelector('meta[name="twitter:description"]');
    if (twDesc) twDesc.setAttribute("content", desc);
  }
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

  scopeRoot.querySelectorAll("[data-i18n-value]").forEach((node) => {
    const key = node.getAttribute("data-i18n-value");
    if (key) node.setAttribute("value", t(key));
  });

  scopeRoot.querySelectorAll("[data-i18n-title]").forEach((node) => {
    const key = node.getAttribute("data-i18n-title");
    if (key) node.setAttribute("title", t(key));
  });

  scopeRoot.querySelectorAll("[data-i18n-alt]").forEach((node) => {
    const key = node.getAttribute("data-i18n-alt");
    if (key) node.setAttribute("alt", t(key));
  });

  scopeRoot.querySelectorAll("[data-i18n-aria]").forEach((node) => {
    const key = node.getAttribute("data-i18n-aria");
    if (key) node.setAttribute("aria-label", t(key));
  });

  scopeRoot.querySelectorAll("[data-i18n-aria-description]").forEach((node) => {
    const key = node.getAttribute("data-i18n-aria-description");
    if (key) node.setAttribute("aria-description", t(key));
  });

  scopeRoot.querySelectorAll("[data-i18n-aria-valuetext]").forEach((node) => {
    const key = node.getAttribute("data-i18n-aria-valuetext");
    if (key) node.setAttribute("aria-valuetext", t(key));
  });

  scopeRoot.querySelectorAll(".olw-lang-btn").forEach((btn) => {
    const active = btn.getAttribute("data-lang") === currentLang;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", active ? "true" : "false");
  });

  applySeoMeta();
}

export function onLanguageChange(callback) {
  if (typeof callback !== "function") return () => {};
  listeners.add(callback);
  return () => listeners.delete(callback);
}

async function loadDict(lang) {
  const clean = normalizeLanguage(lang);
  if (DICTS[clean]) return DICTS[clean];
  if (!dictPromises.has(clean)) {
    const loader = clean === "hi"
      ? import("../data/i18n/hi.js?v=3")
      : import("../data/i18n/en.js?v=3");
    dictPromises.set(
      clean,
      loader.then((mod) => {
        const dict = mod[clean] || mod.default;
        if (dict) DICTS[clean] = dict;
        return dict;
      }).finally(() => {
        dictPromises.delete(clean);
      }),
    );
  }
  return dictPromises.get(clean);
}

export async function ensureLanguageLoaded(lang) {
  return loadDict(lang);
}

function commitLanguage(next, { persist = true, announce = true } = {}) {
  currentLang = next;
  if (persist) writeStoredLanguage(next, currentScope);
  applyTranslations();
  if (announce) announceLanguageChange(next);
  listeners.forEach((cb) => {
    try { cb(next); } catch {}
  });
  return next;
}

export function setLanguage(lang, { persist = true, scope = null, announce = true } = {}) {
  const next = normalizeLanguage(lang);
  if (scope) currentScope = scope;
  if (DICTS[next]) {
    return commitLanguage(next, { persist, announce });
  }
  if (typeof document !== "undefined") {
    document.querySelectorAll(".olw-lang-switch").forEach((el) => el.setAttribute("aria-busy", "true"));
  }
  void loadDict(next)
    .then(() => {
      commitLanguage(next, { persist, announce });
    })
    .catch(() => {
      // Keep active language intact if dictionary fetch fails
    })
    .finally(() => {
      if (typeof document !== "undefined") {
        document.querySelectorAll(".olw-lang-switch").forEach((el) => el.removeAttribute("aria-busy"));
      }
    });
  return next;
}

export function initI18n({ scope = "global", defaultLanguage = DEFAULT_LANGUAGE } = {}) {
  currentScope = scope;
  const stored = readStoredLanguage(scope);
  const desired = stored || normalizeLanguage(defaultLanguage);
  if (DICTS[desired]) {
    currentLang = desired;
    applyTranslations();
    return currentLang;
  }
  // Dictionary for a scoped/override language not yet cached: load lazily and re-apply
  currentLang = DICTS.en ? "en" : (DICTS.hi ? "hi" : desired);
  applyTranslations();
  void loadDict(desired).then(() => {
    commitLanguage(desired, { persist: false, announce: false });
  }).catch(() => {});
  return desired;
}

// Preload active dictionary immediately (both in Node so synchronous tests keep working unchanged)
if (typeof window === "undefined") {
  await Promise.all([loadDict("en"), loadDict("hi")]);
} else {
  const initialLang = readStoredLanguage("global") || DEFAULT_LANGUAGE;
  await loadDict(initialLang);
  currentLang = initialLang;
}

/**
 * Renders an accessible compact EN / HI language switcher.
 * Displays exactly "EN" and "HI" with descriptive accessible names and active state.
 */
export function mountLanguageSelector(container, { scope = null } = {}) {
  if (!container || typeof document === "undefined") return null;
  const wrap = document.createElement("div");
  wrap.className = "olw-lang-switch";
  wrap.setAttribute("role", "group");
  wrap.setAttribute("aria-label", t("lang.label"));

  [
    { code: "en", label: "EN", fullName: "English" },
    { code: "hi", label: "HI", fullName: "हिन्दी" },
  ].forEach(({ code, label, fullName }) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `olw-lang-btn${currentLang === code ? " is-active" : ""}`;
    btn.setAttribute("data-lang", code);
    btn.setAttribute("lang", code);
    btn.setAttribute("aria-label", fullName);
    btn.setAttribute("title", fullName);
    btn.setAttribute("aria-pressed", currentLang === code ? "true" : "false");
    btn.textContent = label;
    btn.addEventListener("click", () => {
      setLanguage(code, { persist: true, scope: scope || currentScope, announce: true });
    });
    wrap.append(btn);
  });

  container.replaceChildren(wrap);
  return wrap;
}
