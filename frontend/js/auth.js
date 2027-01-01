import { demoWebsite, STARTER_TEMPLATES, normalizeWebsiteConfig } from "../data/content.js";
import { applyStarterDefaults } from "./creator-template.js";
import {
  deleteWebsiteMedia,
  duplicateWebsiteMedia,
  deleteDraftFromStorage,
  buildPublishedShareUrl,
} from "./storage.js";
import { getApiBase } from "./api-base.js";
import { createTurnstileWidget } from "./turnstile.js";
import { openCreatorInsightsDialog } from "./creator-insights.js";
import {
  formatLocaleDate,
  formatLocaleNumber,
  onLanguageChange,
  t,
  translateError,
} from "./i18n.js";
import { attachHoldToConfirm, withButtonProgress } from "./cinematic-effects.js";

const SESSION_KEY = "our-little-world:creator-session";
const PENDING_KEY = "our-little-world:pending-create";
const API_BASE = getApiBase();
let csrfToken = null;
let inFlightCsrfPromise = null;
let sessionRestorePromise = null;

function setI18nText(node, key) {
  if (!node) return;
  node.dataset.i18n = key;
  node.textContent = t(key);
}

function getImageExpiryDate(website) {
  if (!website?.earliest_image_expiry) return null;
  const date = new Date(website.earliest_image_expiry);
  if (Number.isNaN(date.getTime())) return null;
  return formatLocaleDate(date, { month: "short", day: "numeric", year: "numeric" });
}

function confirmImageExpiryBeforeShare(website) {
  const date = getImageExpiryDate(website);
  if (!date) return true;
  return window.confirm(t("dashboard.shareImageExpiryConfirm", { date }));
}

function confirmWebsiteDeletion(website) {
  const returnFocus = document.activeElement;
  const title = website.title || t("dashboard.untitled");
  const dialog = document.createElement("dialog");
  dialog.className = "website-delete-dialog";
  const heading = document.createElement("h2");
  const warning = document.createElement("p");
  const actions = document.createElement("div");
  actions.className = "website-delete-dialog-actions";
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.className = "editor-reset";
  cancel.textContent = t("dashboard.deleteStageCancel");
  const proceed = document.createElement("button");
  proceed.type = "button";
  proceed.className = "entry-button";
  proceed.textContent = t("dashboard.deleteStageContinue");
  const stageOne = document.createElement("div");
  stageOne.append(heading, warning);
  actions.append(cancel, proceed);
  stageOne.append(actions);
  const stageTwo = document.createElement("div");
  stageTwo.hidden = true;
  const prompt = document.createElement("p");
  prompt.textContent = t("dashboard.deleteStagePrompt");
  const statusHint = document.createElement("small");
  statusHint.className = "field-hint";
  statusHint.textContent = t("dashboard.holdToConfirmHint");
  const secondActions = document.createElement("div");
  secondActions.className = "website-delete-dialog-actions";
  const back = document.createElement("button");
  back.type = "button";
  back.className = "editor-reset";
  back.textContent = t("dashboard.deleteStageBack");
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "dashboard-delete-confirm hold-confirm-btn";
  remove.textContent = t("dashboard.deleteStageFinal");
  remove.setAttribute("aria-label", t("dashboard.deleteStageFinal"));
  secondActions.append(back, remove);
  stageTwo.append(prompt, statusHint, secondActions);
  dialog.append(stageOne, stageTwo);
  document.body.append(dialog);
  heading.textContent = t("dashboard.deleteStageTitle", { title });
  warning.textContent = t("dashboard.deleteStageWarning");

  return new Promise((resolve) => {
    let settled = false;
    let detachHold = () => {};
    const finish = (confirmed) => {
      if (settled) return;
      settled = true;
      detachHold();
      if (dialog.open) dialog.close();
      dialog.remove();
      returnFocus?.focus?.();
      resolve(confirmed);
    };
    detachHold = attachHoldToConfirm(remove, {
      durationMs: 1200,
      onProgress: (p) => {
        if (p > 0 && p < 1) {
          statusHint.textContent = t("dashboard.holdToConfirmActive", { percent: Math.round(p * 100) });
        }
      },
      onCancel: () => {
        statusHint.textContent = t("dashboard.holdToConfirmHint");
      },
      onConfirm: () => finish(true),
    });
    dialog.addEventListener("cancel", (event) => { event.preventDefault(); finish(false); });
    cancel.addEventListener("click", () => finish(false));
    proceed.addEventListener("click", () => {
      stageOne.hidden = true;
      stageTwo.hidden = false;
      remove.focus();
    });
    back.addEventListener("click", () => {
      stageTwo.hidden = true;
      stageOne.hidden = false;
      proceed.focus();
    });
    dialog.showModal();
  });
}

function confirmBulkWebsiteDeletion(items, { deleteAll = false } = {}) {
  const returnFocus = document.activeElement;
  const count = items.length;
  const dialog = document.createElement("dialog");
  dialog.className = "website-delete-dialog";
  const heading = document.createElement("h2");
  const warning = document.createElement("p");
  const actions = document.createElement("div");
  actions.className = "website-delete-dialog-actions";
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.className = "editor-reset";
  cancel.textContent = t("dashboard.deleteStageCancel");
  const proceed = document.createElement("button");
  proceed.type = "button";
  proceed.className = "entry-button";
  proceed.textContent = t("dashboard.deleteStageContinue");
  const stageOne = document.createElement("div");
  stageOne.append(heading, warning);
  actions.append(cancel, proceed);
  stageOne.append(actions);
  const stageTwo = document.createElement("div");
  stageTwo.hidden = true;
  const prompt = document.createElement("p");
  prompt.textContent = t("dashboard.bulkDeletePrompt");
  const statusHint = document.createElement("small");
  statusHint.className = "field-hint";
  statusHint.textContent = t("dashboard.holdToConfirmHint");
  const secondActions = document.createElement("div");
  secondActions.className = "website-delete-dialog-actions";
  const back = document.createElement("button");
  back.type = "button";
  back.className = "editor-reset";
  back.textContent = t("dashboard.deleteStageBack");
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "dashboard-delete-confirm hold-confirm-btn";
  remove.textContent = t("dashboard.bulkDeleteFinal", { count: formatLocaleNumber(count) });
  remove.setAttribute("aria-label", remove.textContent);
  secondActions.append(back, remove);
  stageTwo.append(prompt, statusHint, secondActions);
  dialog.append(stageOne, stageTwo);
  document.body.append(dialog);
  heading.textContent = t(deleteAll ? "dashboard.bulkDeleteAllTitle" : "dashboard.bulkDeleteTitle", { count: formatLocaleNumber(count) });
  warning.textContent = t("dashboard.bulkDeleteWarning");

  return new Promise((resolve) => {
    let settled = false;
    let detachHold = () => {};
    const finish = (confirmed) => {
      if (settled) return;
      settled = true;
      detachHold();
      if (dialog.open) dialog.close();
      dialog.remove();
      returnFocus?.focus?.();
      resolve(confirmed);
    };
    detachHold = attachHoldToConfirm(remove, {
      durationMs: 1200,
      onProgress: (p) => {
        if (p > 0 && p < 1) {
          statusHint.textContent = t("dashboard.holdToConfirmActive", { percent: Math.round(p * 100) });
        }
      },
      onCancel: () => {
        statusHint.textContent = t("dashboard.holdToConfirmHint");
      },
      onConfirm: () => finish(true),
    });
    dialog.addEventListener("cancel", (event) => { event.preventDefault(); finish(false); });
    cancel.addEventListener("click", () => finish(false));
    proceed.addEventListener("click", () => {
      stageOne.hidden = true;
      stageTwo.hidden = false;
      remove.focus();
    });
    back.addEventListener("click", () => {
      stageTwo.hidden = true;
      stageOne.hidden = false;
      proceed.focus();
    });
    dialog.showModal();
  });
}

async function fetchCsrfToken({ force = false } = {}) {
  if (!force && csrfToken) return csrfToken;
  if (inFlightCsrfPromise) return inFlightCsrfPromise;

  inFlightCsrfPromise = (async () => {
    let csrfResponse;
    try {
      csrfResponse = await fetch(`${API_BASE}/api/auth/csrf`, { credentials: "include" });
    } catch {
      const error = new Error("Security session unavailable (network error). Check your connection and try again.");
      error.code = "CSRF_NETWORK_ERROR";
      throw error;
    }
    if (!csrfResponse.ok) {
      const error = new Error(`Security session unavailable (HTTP ${csrfResponse.status}).`);
      error.status = csrfResponse.status;
      error.code = "CSRF_FETCH_FAILED";
      throw error;
    }
    const csrfData = await csrfResponse.json().catch(() => null);
    if (!csrfData?.csrfToken) {
      const error = new Error("Security session unavailable (invalid response).");
      error.status = csrfResponse.status;
      error.code = "CSRF_INVALID_RESPONSE";
      throw error;
    }
    csrfToken = csrfData.csrfToken;
    return csrfToken;
  })().finally(() => {
    inFlightCsrfPromise = null;
  });

  return inFlightCsrfPromise;
}

async function apiRequest(path, options = {}, _retried = false) {
  const method = options.method || "GET";
  const headers = new Headers(options.headers || {});
  if (options.body) headers.set("Content-Type", "application/json");
  const needsCsrf = ["POST", "PUT", "PATCH", "DELETE"].includes(method);
  if (needsCsrf) {
    const token = await fetchCsrfToken();
    headers.set("X-CSRF-Token", token);
  }

  let response;
  const coldStartTimer = typeof window !== "undefined" && path.startsWith("/api/auth/")
    ? window.setTimeout(() => {
      const statusEl = document.querySelector("#auth-status");
      if (statusEl && document.querySelector("#auth-view") && !document.querySelector("#auth-view").hidden) {
        setI18nText(statusEl, "auth.connectingServer");
      }
    }, 3000)
    : null;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      method,
      headers,
      credentials: "include",
    });
  } catch {
    const error = new Error("Cannot reach the account server. Check your connection and try again.");
    error.code = "NETWORK_ERROR";
    throw error;
  } finally {
    if (coldStartTimer) window.clearTimeout(coldStartTimer);
  }

  let data = null;
  try { data = await response.json(); } catch { data = null; }

  // Safe single refresh-and-retry if the cached CSRF token expired or rotated
  if (needsCsrf && !_retried && response.status === 403 && data?.error === "CSRF_INVALID") {
    csrfToken = null;
    await fetchCsrfToken({ force: true });
    return apiRequest(path, options, true);
  }

  if (path === "/api/auth/logout" && response.ok) {
    csrfToken = null;
  }

  if (!response.ok) {
    const error = new Error(data?.message || `The request could not be completed (HTTP ${response.status}).`);
    error.status = response.status;
    error.code = data?.error;
    throw error;
  }
  return data;
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function createCreatorId(email) {
  const normalized = String(email || "").trim().toLowerCase();
  const bytes = new TextEncoder().encode(normalized);
  return `u-${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}

function createWebsiteId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `site-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

let inMemorySession = null;

function safeSessionGet(key) {
  try {
    return typeof sessionStorage !== "undefined" ? sessionStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeSessionSet(key, value) {
  try {
    if (typeof sessionStorage === "undefined") return false;
    sessionStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeSessionRemove(key) {
  try {
    if (typeof sessionStorage !== "undefined") sessionStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

function safeLocalSet(key, value) {
  try {
    if (typeof localStorage === "undefined") {
      return { ok: false, error: "Browser storage is unavailable on this device." };
    }
    localStorage.setItem(key, value);
    return { ok: true, error: "" };
  } catch (err) {
    return {
      ok: false,
      error: err?.name === "QuotaExceededError"
        ? "Browser storage is full. Try removing unused drafts or media."
        : "Browser storage is unavailable on this device.",
    };
  }
}

function createCreatorDraft(session, templateId = "our-little-world", initialConfig = null, themePresetId = null) {
  const websiteId = createWebsiteId();
  const draftKey = `our-little-world:draft:creator:${session.id}:${websiteId}`;
  const now = new Date().toISOString();
  const base = initialConfig ? clone(initialConfig) : clone(demoWebsite);
  const draft = applyStarterDefaults(normalizeWebsiteConfig(base), templateId, {
    applyOverrides: !initialConfig,
    themePresetId,
  });
  if (!initialConfig) {
    draft.password = { ...(draft.password || {}), enabled: false, placeholder: "" };
  }
  draft.id = websiteId;
  draft.metadata = {
    schemaVersion: 2,
    createdAt: now,
    updatedAt: now,
  };
  draft.publishing = {
    ...(draft.publishing || {}),
    templateId,
    status: "draft",
    slug: `${templateId}-${websiteId.slice(0, 8)}`,
  };
  const saved = safeLocalSet(draftKey, JSON.stringify(draft));
  if (!saved.ok) throw new Error(saved.error);
  return { websiteId, draftKey, draft };
}

function remapDuplicatedMedia(config, idMap) {
  if (!idMap || !idMap.size) return config;
  const mapId = (id) => (id && idMap.has(id) ? idMap.get(id) : id);
  if (Array.isArray(config.story?.entries)) {
    config.story.entries = config.story.entries.map((e) => ({ ...e, photoId: mapId(e.photoId) }));
  }
  if (Array.isArray(config.memories?.items)) {
    config.memories.items = config.memories.items.map((m) => ({ ...m, mediaId: mapId(m.mediaId) }));
  }
  if (Array.isArray(config.playlist?.tracks)) {
    config.playlist.tracks = config.playlist.tracks.map((t) => ({ ...t, mediaId: mapId(t.mediaId) }));
  }
  if (Array.isArray(config.memoryGame?.photoMediaIds)) {
    config.memoryGame.photoMediaIds = config.memoryGame.photoMediaIds.map((id) => mapId(id));
  }
  return config;
}

function getFocusableElements(container) {
  if (!container) return [];
  return [...container.querySelectorAll(
    'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
  )].filter((el) => !el.hidden && el.offsetParent !== null);
}

function trapFocus(event, container) {
  if (event.key !== "Tab") return;
  const focusable = getFocusableElements(container);
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

export function getCreatorSession() {
  try {
    const raw = safeSessionGet(SESSION_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Fall back to in-memory server-verified session if sessionStorage is unavailable/corrupt
  }
  return inMemorySession;
}

export function initCreatorAuth() {
  const authView = document.querySelector("#auth-view");
  const loginTab = document.querySelector("#auth-login-tab");
  const signupTab = document.querySelector("#auth-signup-tab");
  const loginForm = document.querySelector("#auth-login-form");
  const signupForm = document.querySelector("#auth-signup-form");
  const verificationForm = document.querySelector("#auth-verification-form");
  const recoveryForm = document.querySelector("#auth-recovery-form");
  const resetForm = document.querySelector("#auth-reset-form");
  const platformView = document.querySelector("#platform-view");
  const dashboardView = document.querySelector("#dashboard-view");
  const accountButton = document.querySelector("#creator-account");
  const dashboardList = document.querySelector("#dashboard-list");
  const authStatus = document.querySelector("#auth-status");

  let lastAuthFocus = null;
  let authStatusError = null;
  let verificationEmail = "";
  let resendAvailableAt = 0;
  let lastPlatformFocus = null;
  let lastDashboardFocus = null;

  function setAuthStatus(key) {
    authStatusError = null;
    if (!authStatus) return;
    setI18nText(authStatus, key);
  }

  function setAuthError(error) {
    authStatusError = error;
    if (!authStatus) return;
    authStatus.removeAttribute("data-i18n");
    authStatus.textContent = translateError(error);
  }

  function setAuthMode(mode) {
    loginTab.hidden = false;
    signupTab.hidden = false;
    const loggingIn = mode === "login";
    loginTab.setAttribute("aria-selected", String(loggingIn));
    signupTab.setAttribute("aria-selected", String(!loggingIn));
    loginForm.hidden = !loggingIn;
    signupForm.hidden = loggingIn;
    verificationForm.hidden = true;
    recoveryForm.hidden = true;
    resetForm.hidden = true;
  }

  function openAuth(pending = null) {
    if (pending) safeSessionSet(PENDING_KEY, JSON.stringify(pending));
    lastAuthFocus = document.activeElement;
    authView.hidden = false;
    const initialMode = pending?.intent === "create" ? "signup" : "login";
    setAuthMode(initialMode);
    updatePasswordChecklist();
    authTurnstile.mount();
    ensureGoogleButtonsRendered();
    const activeForm = initialMode === "signup" ? signupForm : loginForm;
    const firstInput = activeForm.querySelector("input");
    (firstInput || getFocusableElements(authView)[0])?.focus();
  }

  function closeAuth({ restoreFocus = true } = {}) {
    if (authView.hidden) return;
    authView.hidden = true;
    if (restoreFocus && lastAuthFocus?.focus) {
      lastAuthFocus.focus();
    }
    lastAuthFocus = null;
  }

  let currentAccountName = null;
  function updateAccountLabel(name = currentAccountName) {
    currentAccountName = name;
    const span = accountButton?.querySelector(".action-label");
    const accountText = name || t("dashboard.account");
    if (span) {
      if (name) span.removeAttribute("data-i18n");
      else span.dataset.i18n = "dashboard.account";
      span.textContent = accountText;
    } else if (accountButton) {
      accountButton.textContent = accountText;
    }
    const landingBtn = document.querySelector("#landing-account-btn");
    if (landingBtn) {
      if (name) landingBtn.removeAttribute("data-i18n");
      else landingBtn.dataset.i18n = "dashboard.account";
      landingBtn.textContent = accountText;
    }
  }

  function setSession(session) {
    inMemorySession = session;
    safeSessionSet(SESSION_KEY, JSON.stringify(session));
    updateAccountLabel(session.name || null);
  }

  async function createBackendWebsite(templateId, rawConfig = null, themePresetId = null) {
    const selectedTemplateId = STARTER_TEMPLATES[templateId] ? templateId : "our-little-world";
    const starter = STARTER_TEMPLATES[selectedTemplateId];
    const draft = applyStarterDefaults(
      normalizeWebsiteConfig(rawConfig ? clone(rawConfig) : clone(demoWebsite)),
      selectedTemplateId,
      { applyOverrides: !rawConfig, themePresetId },
    );
    if (!rawConfig) {
      draft.password = { ...(draft.password || {}), enabled: false, placeholder: "" };
    }
    if (!draft.publishing) draft.publishing = {};
    draft.publishing.templateId = selectedTemplateId || starter?.id || "our-little-world";
    draft.publishing.status = "draft";
    draft.publishing.publishedUrl = null;
    const result = await apiRequest("/api/websites", {
      method: "POST",
      body: JSON.stringify({
        title: draft.title || "Untitled website",
        draftConfig: normalizeWebsiteConfig(draft),
      }),
    });
    return result.website;
  }

  async function openBackendEditor(website) {
    const url = new URL(window.location.href);
    url.searchParams.delete("action");
    url.searchParams.delete("view");
    url.searchParams.set("mode", "editor");
    url.searchParams.set("websiteId", website.id);
    url.hash = "#home";
    window.location.href = url.toString();
  }

  async function continueAfterAuth() {
    let pending = null;
    try {
      const raw = safeSessionGet(PENDING_KEY);
      pending = raw ? JSON.parse(raw) : null;
    } catch {
      pending = null;
    }

    closeAuth({ restoreFocus: false });

    if (pending?.intent === "dashboard") {
      openDashboard();
    } else if (pending?.intent === "resume-editor") {
      safeSessionRemove(PENDING_KEY);
      window.location.reload();
      return;
    } else if (pending?.intent === "edit-draft") {
      const url = new URL(window.location.href);
      url.searchParams.set("mode", "editor");
      url.searchParams.set("creator", getCreatorSession().id);
      url.searchParams.set("source", "draft");
      if (pending.draftKey) url.searchParams.set("draftKey", pending.draftKey);
      url.hash = "#home";
      window.location.href = url.toString();
    } else {
      const templateId = pending?.templateId || "our-little-world";
      try {
        setAuthStatus("auth.creatingWebsite");
        const website = await createBackendWebsite(templateId, null, pending?.themePreset || null);
        await openBackendEditor(website);
      } catch (error) {
        setAuthError(error);
      }
    }

    safeSessionRemove(PENDING_KEY);
  }

  async function requireAuth(pending) {
    if (getCreatorSession()) {
      if (pending?.intent === "create") {
        const templateId = pending.templateId || "our-little-world";
        try {
          const website = await createBackendWebsite(templateId, null, pending.themePreset || null);
          await openBackendEditor(website);
        } catch (error) {
          if (authStatus) setAuthError(error);
        }
      } else if (pending?.intent === "dashboard") {
        openDashboard();
      }
      return;
    }
    openAuth(pending);
  }

  function openPlatform({ showClose = true } = {}) {
    lastPlatformFocus = document.activeElement;
    dashboardView.hidden = true;
    const closeBtn = document.querySelector("#platform-close");
    if (closeBtn) closeBtn.hidden = !showClose;
    platformView.hidden = false;
    window.dispatchEvent(new CustomEvent("our-world:platform-open", { detail: { showClose } }));
    getFocusableElements(platformView)[0]?.focus();
  }

  function closePlatform() {
    const closeBtn = document.querySelector("#platform-close");
    if (platformView.hidden || closeBtn?.hidden) return;
    platformView.hidden = true;
    window.dispatchEvent(new CustomEvent("our-world:platform-close"));
    if (lastPlatformFocus?.focus) lastPlatformFocus.focus();
    lastPlatformFocus = null;
  }

  function closeDashboard() {
    if (dashboardView.hidden) return;
    dashboardView.hidden = true;
    if (lastDashboardFocus?.focus) lastDashboardFocus.focus();
    lastDashboardFocus = null;
  }

  let dashboardMessageError = null;
  let dashboardMessageKey = "";
  let dashboardMessageTone = "error";
  let dashboardMessageVars = null;
  function setDashboardMessage(key, tone = "error", error = null, vars = null) {
    dashboardMessageKey = key;
    dashboardMessageTone = tone;
    dashboardMessageError = error;
    dashboardMessageVars = vars;
    const current = dashboardList.querySelector("[data-dashboard-message]");
    current?.remove();
    const notice = document.createElement("p");
    notice.className = `dashboard-message is-${tone}`;
    notice.dataset.dashboardMessage = "";
    notice.dataset.i18n = key;
    notice.setAttribute("role", tone === "error" ? "alert" : "status");
    notice.textContent = error ? translateError(error, key) : (vars ? t(key, vars) : t(key));
    dashboardList.prepend(notice);
  }

  function renderDashboardMessage() {
    const notice = dashboardList.querySelector("[data-dashboard-message]");
    if (!notice) return;
    notice.className = `dashboard-message is-${dashboardMessageTone}`;
    notice.textContent = dashboardMessageError
      ? translateError(dashboardMessageError, dashboardMessageKey)
      : (dashboardMessageVars ? t(dashboardMessageKey, dashboardMessageVars) : t(dashboardMessageKey));
  }

  function listCreatorDrafts(session) {
    const ownerIds = new Set([session.id, session.email ? createCreatorId(session.email) : null].filter(Boolean));
    const prefixes = [...ownerIds].map((ownerId) => `our-little-world:draft:creator:${ownerId}:`);
    const items = [];

    try {
      if (typeof localStorage === "undefined") return items;
      for (let index = 0; index < localStorage.length; index += 1) {
        const key = localStorage.key(index);
        if (!key || !prefixes.some((prefix) => key.startsWith(prefix))) continue;
        try {
          const parsed = JSON.parse(localStorage.getItem(key));
          if (parsed && typeof parsed === "object") items.push({ key, config: parsed });
        } catch {
          // Ignore malformed local drafts.
        }
      }
    } catch {
      // Storage unavailable (SecurityError / private browsing)
    }

    return items;
  }

  let dashboardLoadToken = 0;

  document.addEventListener("click", (ev) => {
    document.querySelectorAll(".dashboard-overflow-menu:not([hidden])").forEach((openMenu) => {
      if (!openMenu.parentElement?.contains(ev.target)) {
        openMenu.hidden = true;
        openMenu.previousElementSibling?.setAttribute("aria-expanded", "false");
      }
    });
  });

  async function openDashboard() {
    if (sessionRestorePromise) await sessionRestorePromise;
    const session = getCreatorSession();
    if (!session) {
      openAuth({ intent: "dashboard" });
      return;
    }

    const myToken = ++dashboardLoadToken;
    lastDashboardFocus = document.activeElement;
    platformView.hidden = true;
    dashboardView.hidden = false;
    dashboardList.replaceChildren();
    for (const selector of ["#dash-count-total", "#dash-count-published", "#dash-count-draft"]) {
      const count = document.querySelector(selector);
      if (count) count.textContent = "—";
    }

    const welcomeEl = document.querySelector("#dashboard-welcome");
    if (welcomeEl && session.name) {
      welcomeEl.removeAttribute("data-i18n");
      welcomeEl.dataset.dashboardWelcomeName = session.name;
      welcomeEl.textContent = t("dashboard.welcomeWithName", { name: session.name });
    }

    const loadingLabel = document.createElement("span");
    loadingLabel.className = "sr-only";
    loadingLabel.dataset.i18n = "dashboard.loading";
    loadingLabel.textContent = t("dashboard.loading");
    dashboardList.append(loadingLabel);
    for (let i = 0; i < 3; i += 1) {
      const skel = document.createElement("article");
      skel.className = "fx-skeleton-card";
      skel.setAttribute("aria-hidden", "true");
      const skelThumb = document.createElement("div");
      skelThumb.className = "fx-skeleton-thumb";
      const skelBody = document.createElement("div");
      skelBody.className = "fx-skeleton-body";
      const line1 = document.createElement("div");
      line1.className = "fx-skeleton-line is-title";
      const line2 = document.createElement("div");
      line2.className = "fx-skeleton-line";
      const line3 = document.createElement("div");
      line3.className = "fx-skeleton-line is-short";
      skelBody.append(line1, line2, line3);
      skel.append(skelThumb, skelBody);
      dashboardList.append(skel);
    }

    try {
      const response = await apiRequest("/api/websites", { cache: "no-store" });
      if (myToken !== dashboardLoadToken) return;
      if (!response || !Array.isArray(response.websites)) {
        const error = new Error("The account server returned an invalid website list.");
        error.code = "INVALID_WEBSITE_LIST";
        error.status = 502;
        throw error;
      }

      const seenIds = new Set();
      const uniqueWebsites = [];
      for (const site of response.websites) {
        const key = site?.id || site?.slug;
        if (key && seenIds.has(key)) continue;
        if (key) seenIds.add(key);
        uniqueWebsites.push(site);
      }
      for (const { key, config } of listCreatorDrafts(session)) {
        const websiteId = config.id || key.slice(key.lastIndexOf(":") + 1);
        if (seenIds.has(websiteId)) continue;
        seenIds.add(websiteId);
        uniqueWebsites.push({
          id: websiteId,
          title: config.title || t("dashboard.untitled"),
          slug: config.publishing?.slug || null,
          status: config.publishing?.status === "published" ? "published" : "draft",
          draft_config: config,
          published_config: null,
          created_at: config.metadata?.createdAt || config.metadata?.updatedAt || null,
          updated_at: config.metadata?.updatedAt || config.metadata?.createdAt || null,
          deletion_state: "active",
          localDraftKey: key,
        });
      }

      const publishedCount = uniqueWebsites.filter((w) => w.status === "published").length;
      const draftCount = uniqueWebsites.length - publishedCount;
      const totalEl = document.querySelector("#dash-count-total");
      const pubEl = document.querySelector("#dash-count-published");
      const draftEl = document.querySelector("#dash-count-draft");
      if (totalEl) totalEl.textContent = formatLocaleNumber(uniqueWebsites.length);
      if (pubEl) pubEl.textContent = formatLocaleNumber(publishedCount);
      if (draftEl) draftEl.textContent = formatLocaleNumber(draftCount);

      dashboardList.replaceChildren();

      const bulkBar = document.querySelector("#dashboard-bulk-bar");
      const selectAllCheckbox = document.querySelector("#dashboard-select-all");
      const selectedCountEl = document.querySelector("#dashboard-selected-count");
      const deleteSelectedBtn = document.querySelector("#dashboard-delete-selected");
      const deleteAllBtn = document.querySelector("#dashboard-delete-all");

      if (!uniqueWebsites.length) {
        if (bulkBar) bulkBar.hidden = true;
        const empty = document.createElement("article");
        empty.className = "dashboard-empty";
        empty.innerHTML = `<h3 data-i18n="dashboard.emptyTitle">${t("dashboard.emptyTitle")}</h3><p data-i18n="dashboard.emptyDraftCopy">${t("dashboard.emptyDraftCopy")}</p>`;
        dashboardList.append(empty);
        getFocusableElements(dashboardView)[0]?.focus();
        return;
      }

      const selectedKeys = new Set();
      const websiteKey = (site) => site.localDraftKey || site.id;
      const syncBulkBar = () => {
        if (!bulkBar) return;
        const total = uniqueWebsites.length;
        const count = selectedKeys.size;
        bulkBar.hidden = total === 0;
        if (selectAllCheckbox) {
          selectAllCheckbox.checked = count > 0 && count === total;
          selectAllCheckbox.indeterminate = count > 0 && count < total;
        }
        if (selectedCountEl) {
          selectedCountEl.textContent = count > 0
            ? t("dashboard.selectedCount", { count: formatLocaleNumber(count) })
            : "";
        }
        if (deleteSelectedBtn) deleteSelectedBtn.disabled = count === 0;
        if (deleteAllBtn) deleteAllBtn.disabled = total === 0;
      };
      const runBulkDelete = async (items, { deleteAll = false } = {}) => {
        if (!items.length) return;
        if (!await confirmBulkWebsiteDeletion(items, { deleteAll })) return;
        const triggerBtn = deleteAll ? deleteAllBtn : deleteSelectedBtn;
        const originalLabel = triggerBtn ? triggerBtn.textContent : "";
        if (deleteSelectedBtn) deleteSelectedBtn.disabled = true;
        if (deleteAllBtn) deleteAllBtn.disabled = true;
        if (selectAllCheckbox) selectAllCheckbox.disabled = true;
        let deleted = 0;
        let failed = 0;
        for (let i = 0; i < items.length; i += 1) {
          const site = items[i];
          if (triggerBtn) {
            triggerBtn.textContent = t("dashboard.bulkDeleteWorking", {
              done: formatLocaleNumber(i + 1),
              total: formatLocaleNumber(items.length),
            });
          }
          try {
            if (site.localDraftKey) {
              if (site.id) await deleteWebsiteMedia(site.id);
              deleteDraftFromStorage(site.localDraftKey);
            } else {
              await apiRequest(`/api/websites/${site.id}`, { method: "DELETE" });
            }
            deleted += 1;
          } catch {
            failed += 1;
          }
        }
        if (triggerBtn) triggerBtn.textContent = originalLabel;
        if (selectAllCheckbox) selectAllCheckbox.disabled = false;
        await openDashboard();
        if (failed > 0) {
          setDashboardMessage("dashboard.bulkDeletePartial", "error", null, {
            deleted: formatLocaleNumber(deleted),
            total: formatLocaleNumber(items.length),
            failed: formatLocaleNumber(failed),
          });
        } else {
          setDashboardMessage("dashboard.bulkDeleteSuccess", "success", null, {
            count: formatLocaleNumber(deleted),
          });
        }
      };

      if (selectAllCheckbox) {
        selectAllCheckbox.checked = false;
        selectAllCheckbox.indeterminate = false;
        selectAllCheckbox.disabled = false;
        selectAllCheckbox.onchange = () => {
          selectedKeys.clear();
          const checked = selectAllCheckbox.checked;
          dashboardList.querySelectorAll(".dashboard-item").forEach((node) => {
            const box = node.querySelector(".dashboard-select-input");
            if (box) box.checked = checked;
            node.classList.toggle("is-selected", checked);
          });
          if (checked) {
            uniqueWebsites.forEach((site) => selectedKeys.add(websiteKey(site)));
          }
          syncBulkBar();
        };
      }
      if (deleteSelectedBtn) {
        deleteSelectedBtn.onclick = () => {
          const items = uniqueWebsites.filter((site) => selectedKeys.has(websiteKey(site)));
          runBulkDelete(items, { deleteAll: false });
        };
      }
      if (deleteAllBtn) {
        deleteAllBtn.onclick = () => {
          runBulkDelete([...uniqueWebsites], { deleteAll: true });
        };
      }
      syncBulkBar();

      for (const website of uniqueWebsites) {
        const card = document.createElement("article");
        card.className = "dashboard-item";
        card.dataset.fxSkeleton = "true";

        const selectWrap = document.createElement("label");
        selectWrap.className = "dashboard-select-wrap";
        const selectBox = document.createElement("input");
        selectBox.type = "checkbox";
        selectBox.className = "dashboard-select-input";
        selectBox.setAttribute("aria-label", t("dashboard.selectWebsite", { title: website.title || t("dashboard.untitled") }));
        selectBox.addEventListener("change", () => {
          const key = websiteKey(website);
          if (selectBox.checked) selectedKeys.add(key);
          else selectedKeys.delete(key);
          card.classList.toggle("is-selected", selectBox.checked);
          syncBulkBar();
        });
        selectWrap.append(selectBox);

        const thumb = document.createElement("div");
        thumb.className = "dashboard-item-thumb";
        const presetId = website.draft_config?.appearance?.preset || website.draft_config?.theme?.preset || "deep-wine";
        thumb.dataset.themePreset = presetId;
        thumb.setAttribute("aria-hidden", "true");
        const thumbLabel = document.createElement("span");
        thumbLabel.textContent = (website.title || "W").trim().slice(0, 1).toUpperCase();
        thumb.append(thumbLabel);

        const meta = document.createElement("div");
        meta.className = "dashboard-item-meta";
        const title = document.createElement("h3");
        title.textContent = website.title || t("dashboard.untitled");
        const badges = document.createElement("div");
        badges.className = "dashboard-badges";
        const status = document.createElement("span");
        status.className = `dashboard-badge${website.status === "published" ? " is-published" : ""}`;
        if (website.deletion_state === "pending") {
          setI18nText(status, "dashboard.deletionPendingRetry");
          status.classList.add("is-subtle");
        } else {
          setI18nText(status, website.status === "published" ? "dashboard.published" : "dashboard.privateDraft");
        }
        const pwBadge = document.createElement("span");
        const isPw = Boolean(website.preview_password_enabled && website.has_preview_password);
        pwBadge.className = "dashboard-badge is-subtle";
        if (isPw) {
          const lock = document.createElement("span");
          lock.setAttribute("aria-hidden", "true");
          lock.textContent = "🔒 ";
          const label = document.createElement("span");
          setI18nText(label, "dashboard.passwordProtected");
          pwBadge.append(lock, label);
        } else {
          setI18nText(pwBadge, "dashboard.openEntry");
        }
        badges.append(status, pwBadge);
        const updated = document.createElement("p");
        updated.className = "dashboard-item-updated";
        const date = new Date(website.updated_at);
        if (Number.isNaN(date.getTime())) {
          setI18nText(updated, "dashboard.recentlySaved");
        } else {
          updated.dataset.updatedDate = date.toISOString();
          updated.textContent = t("dashboard.lastEdited", {
            date: formatLocaleDate(date, { month: "short", day: "numeric", year: "numeric" }),
          });
        }
        meta.append(title, badges, updated);
        const imageExpiryDate = getImageExpiryDate(website);
        if (imageExpiryDate) {
          const expiry = document.createElement("p");
          expiry.className = "dashboard-item-updated";
          expiry.dataset.i18n = "dashboard.imageExpiryNotice";
          expiry.textContent = t("dashboard.imageExpiryNotice", { date: imageExpiryDate });
          meta.append(expiry);
        }

        const actions = document.createElement("div");
        actions.className = "dashboard-item-actions";

        const edit = document.createElement("button");
        edit.className = "entry-button";
        edit.type = "button";
        setI18nText(edit, "dashboard.edit");
        edit.addEventListener("click", () => {
          if (!website.localDraftKey) {
            openBackendEditor(website);
            return;
          }
          const url = new URL(window.location.href);
          url.searchParams.set("mode", "editor");
          url.searchParams.set("creator", session.id);
          url.searchParams.set("source", "draft");
          url.searchParams.set("draftKey", website.localDraftKey);
          url.hash = "#home";
          window.location.href = url.toString();
        });

        const preview = document.createElement("button");
        preview.className = "editor-reset";
        preview.type = "button";
        setI18nText(preview, "dashboard.preview");
        preview.addEventListener("click", () => {
          const url = new URL(window.location.href);
          url.searchParams.set("mode", "preview");
          if (website.localDraftKey) {
            url.searchParams.set("creator", session.id);
            url.searchParams.set("draftKey", website.localDraftKey);
            url.searchParams.delete("websiteId");
          } else {
            url.searchParams.set("websiteId", website.id);
          }
          url.hash = "#home";
          window.location.href = url.toString();
        });

        const publish = document.createElement("button");
        publish.className = "editor-reset";
        publish.type = "button";
        setI18nText(publish, website.status === "published" ? "dashboard.republish" : "editor.publish");
        publish.addEventListener("click", async () => {
          if (website.localDraftKey) {
            const url = new URL(window.location.href);
            url.searchParams.set("mode", "editor");
            url.searchParams.set("creator", session.id);
            url.searchParams.set("source", "draft");
            url.searchParams.set("draftKey", website.localDraftKey);
            url.hash = "#home";
            window.location.href = url.toString();
            return;
          }
          if (!confirmImageExpiryBeforeShare(website)) return;
          publish.disabled = true;
          try {
            const result = await apiRequest(`/api/websites/${website.id}/publish`, { method: "POST", body: "{}" });
            const url = new URL(window.location.origin + window.location.pathname);
            url.searchParams.set("public", result.website.slug);
            await navigator.clipboard?.writeText(url.toString()).catch(() => {});
            await openDashboard();
            setDashboardMessage("dashboard.websitePublished", "success");
          } catch (error) {
            setDashboardMessage("dashboard.publishError", "error", error);
          } finally {
            if (publish.isConnected) publish.disabled = false;
          }
        });

        const copy = document.createElement("button");
        copy.className = "editor-reset";
        copy.type = "button";
        setI18nText(copy, website.status === "published" ? "dashboard.share" : "dashboard.shareDraft");
        copy.disabled = website.status !== "published";
        if (website.status !== "published") {
          copy.dataset.i18nTitle = "dashboard.publishFirst";
          copy.title = t("dashboard.publishFirst");
        }
        copy.addEventListener("click", async () => {
          if (!website.slug || website.status !== "published") return;
          if (!confirmImageExpiryBeforeShare(website)) return;
          if (website.localDraftKey) {
            const shareInfo = buildPublishedShareUrl(website.draft_config, {
              draftKey: website.localDraftKey,
              customBaseUrl: website.draft_config?.publishing?.customBaseUrl || "",
            });
            const shareUrl = shareInfo.recommendedMode === "hosted" ? shareInfo.canonicalUrl : shareInfo.portableUrl;
            try { await navigator.clipboard.writeText(shareUrl); setI18nText(copy, "dashboard.linkCopied"); }
            catch { window.prompt(t("dashboard.copyPublishedUrl"), shareUrl); }
            return;
          }
          const url = new URL(window.location.origin + window.location.pathname);
          url.searchParams.set("public", website.slug);
          try { await navigator.clipboard.writeText(url.toString()); setI18nText(copy, "dashboard.linkCopied"); }
          catch { window.prompt(t("dashboard.copyPublishedUrl"), url.toString()); }
        });

        const duplicate = document.createElement("button");
        duplicate.className = "editor-reset";
        duplicate.type = "button";
        setI18nText(duplicate, "dashboard.duplicate");
        duplicate.addEventListener("click", async () => {
          duplicate.disabled = true;
          try {
            if (website.localDraftKey) {
              const copySource = clone(website.draft_config);
              copySource.title = `${copySource.title || t("dashboard.untitled")} (Copy)`;
              copySource.publishing = { ...(copySource.publishing || {}), status: "draft", publishedUrl: null };
              const createdDraft = createCreatorDraft(session, copySource.publishing?.templateId || "our-little-world", copySource);
              const idMap = website.id ? await duplicateWebsiteMedia(website.id, createdDraft.websiteId) : null;
              remapDuplicatedMedia(createdDraft.draft, idMap);
              const saved = safeLocalSet(createdDraft.draftKey, JSON.stringify(createdDraft.draft));
              if (!saved.ok) throw new Error(saved.error);
              await openDashboard();
              setDashboardMessage("dashboard.websiteDuplicated", "success");
              return;
            }
            await apiRequest(`/api/websites/${website.id}/duplicate`, { method: "POST", body: "{}" });
            await openDashboard();
            setDashboardMessage("dashboard.websiteDuplicated", "success");
          } catch (error) {
            setDashboardMessage("dashboard.duplicateError", "error", error);
          } finally {
            if (duplicate.isConnected) duplicate.disabled = false;
          }
        });

        const remove = document.createElement("button");
        remove.className = "editor-reset dashboard-delete";
        remove.type = "button";
        setI18nText(remove, "dashboard.delete");
        remove.addEventListener("click", async () => {
          if (!await confirmWebsiteDeletion(website)) return;
          remove.disabled = true;
          remove.textContent = t("dashboard.deleteStageWorking");
          try {
            if (website.localDraftKey) {
              if (website.id) await deleteWebsiteMedia(website.id);
              deleteDraftFromStorage(website.localDraftKey);
            } else {
              await apiRequest(`/api/websites/${website.id}`, { method: "DELETE" });
            }
            await openDashboard();
            setDashboardMessage("dashboard.websiteDeleted", "success");
          } catch (error) {
            setDashboardMessage("dashboard.deleteError", "error", error);
          } finally {
            if (remove.isConnected) {
              remove.disabled = false;
              setI18nText(remove, "dashboard.delete");
            }
          }
        });

        const moreWrap = document.createElement("div");
        moreWrap.className = "dashboard-overflow-wrap";

        const moreBtn = document.createElement("button");
        moreBtn.className = "editor-reset dashboard-overflow-btn";
        moreBtn.type = "button";
        moreBtn.textContent = "⋯";
        moreBtn.setAttribute("aria-label", t("dashboard.moreActions", { title: website.title || t("dashboard.untitled") }));
        moreBtn.setAttribute("aria-haspopup", "menu");
        moreBtn.setAttribute("aria-expanded", "false");

        const menu = document.createElement("div");
        menu.className = "dashboard-overflow-menu";
        menu.setAttribute("role", "menu");
        menu.hidden = true;

        preview.setAttribute("role", "menuitem");
        publish.setAttribute("role", "menuitem");
        duplicate.setAttribute("role", "menuitem");
        const insightsBtn = document.createElement("button");
        insightsBtn.className = "editor-reset";
        insightsBtn.type = "button";
        insightsBtn.setAttribute("role", "menuitem");
        insightsBtn.textContent = "Insights";
        insightsBtn.addEventListener("click", () => {
          closeMenu();
          void openCreatorInsightsDialog({ website, apiRequest });
        });
        actions.append(remove);
        if (website.localDraftKey) menu.append(preview, duplicate);
        else menu.append(preview, publish, insightsBtn, duplicate);

        const closeMenu = ({ restoreFocus = false } = {}) => {
          menu.hidden = true;
          moreBtn.setAttribute("aria-expanded", "false");
          if (restoreFocus) moreBtn.focus();
        };

        moreBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          const willOpen = menu.hidden;
          document.querySelectorAll(".dashboard-overflow-menu:not([hidden])").forEach((m) => {
            m.hidden = true;
            m.previousElementSibling?.setAttribute("aria-expanded", "false");
          });
          menu.hidden = !willOpen;
          moreBtn.setAttribute("aria-expanded", String(willOpen));
          if (willOpen) duplicate.focus();
        });

        menu.addEventListener("keydown", (ev) => {
          if (ev.key === "Escape") {
            ev.stopPropagation();
            closeMenu({ restoreFocus: true });
          }
        });

        moreWrap.append(moreBtn, menu);

        if (website.deletion_state === "pending") actions.append(remove);
        else actions.append(edit, copy, remove, moreWrap);
        card.append(selectWrap, thumb, meta, actions);
        dashboardList.append(card);
      }

      getFocusableElements(dashboardView)[0]?.focus();
    } catch (error) {
      dashboardList.replaceChildren();
      const failed = document.createElement("article");
      failed.className = "dashboard-empty";
      const heading = document.createElement("h3");
      setI18nText(heading, "dashboard.loadError");
      const message = document.createElement("p");
      message.textContent = translateError(error, "dashboard.networkUnavailable");
      const retry = document.createElement("button");
      retry.className = "entry-button";
      retry.type = "button";
      setI18nText(retry, "dashboard.tryAgain");
      retry.addEventListener("click", () => openDashboard());
      failed.append(heading, message, retry);
      dashboardList.append(failed);
    }
  }

  function openDashboardLegacy() {
    const session = getCreatorSession();
    if (!session) {
      openAuth({ intent: "dashboard" });
      return;
    }

    lastDashboardFocus = document.activeElement;
    platformView.hidden = true;
    dashboardView.hidden = false;

    const drafts = listCreatorDrafts(session);
    dashboardList.replaceChildren();

    if (!drafts.length) {
      const empty = document.createElement("article");
      empty.className = "dashboard-empty";
      empty.innerHTML = `<h3 data-i18n="dashboard.emptyTitle">${t("dashboard.emptyTitle")}</h3><p data-i18n="dashboard.emptyTemplateCopy">${t("dashboard.emptyTemplateCopy")}</p>`;
      dashboardList.append(empty);
      return;
    }

    drafts.sort((a, b) => {
      const ta = Date.parse(a.config?.metadata?.updatedAt || "") || 0;
      const tb = Date.parse(b.config?.metadata?.updatedAt || "") || 0;
      return tb - ta;
    });

    drafts.forEach(({ key, config }) => {
      const card = document.createElement("article");
      card.className = "dashboard-item";

      const meta = document.createElement("div");
      meta.className = "dashboard-item-meta";

      const title = document.createElement("h3");
      title.textContent = config.title || t("dashboard.untitled");

      const badges = document.createElement("div");
      badges.className = "dashboard-badges";
      const statusBadge = document.createElement("span");
      const isPub = config.publishing?.status === "published";
      statusBadge.className = `dashboard-badge${isPub ? " is-published" : ""}`;
      setI18nText(statusBadge, isPub ? "dashboard.publishedOnline" : "dashboard.privateDraft");
      const themeBadge = document.createElement("span");
      themeBadge.className = "dashboard-badge is-subtle";
      const preset = config.appearance?.preset || config.theme?.preset || "deep-wine";
      themeBadge.textContent = preset.replace(/-/g, " ");
      badges.append(statusBadge, themeBadge);

      const updated = document.createElement("p");
      const updatedDate = config.metadata?.updatedAt ? new Date(config.metadata.updatedAt) : null;
      if (updatedDate && !Number.isNaN(updatedDate.getTime())) {
        updated.dataset.updatedDate = updatedDate.toISOString();
        updated.textContent = t("dashboard.lastEdited", {
          date: formatLocaleDate(updatedDate, { month: "short", day: "numeric", year: "numeric" }),
        });
      } else {
        setI18nText(updated, "dashboard.savedLocally");
      }

      meta.append(title, badges, updated);

      const actions = document.createElement("div");
      actions.className = "dashboard-item-actions";

      const open = document.createElement("button");
      open.className = "entry-button";
      open.type = "button";
      setI18nText(open, "dashboard.openEditor");
      open.addEventListener("click", () => {
        const url = new URL(window.location.href);
        url.searchParams.set("mode", "editor");
        url.searchParams.set("creator", session.id);
        url.searchParams.set("source", "draft");
        url.searchParams.set("draftKey", key);
        url.hash = "#home";
        window.location.href = url.toString();
      });

      const rename = document.createElement("button");
      rename.className = "editor-reset";
      rename.type = "button";
      setI18nText(rename, "dashboard.rename");
      rename.addEventListener("click", () => {
        const nextName = window.prompt(t("dashboard.renamePrompt"), config.title || t("dashboard.untitled"));
        if (!nextName || !nextName.trim()) return;
        config.title = nextName.trim();
        if (config.identity) config.identity.browserTitle = nextName.trim();
        config.metadata = { ...(config.metadata || {}), updatedAt: new Date().toISOString(), schemaVersion: 2 };
        const saved = safeLocalSet(key, JSON.stringify(config));
        if (!saved.ok) {
          setDashboardMessage("errors.storageError");
          return;
        }
        openDashboard();
      });

      const duplicate = document.createElement("button");
      duplicate.className = "editor-reset";
      duplicate.type = "button";
      setI18nText(duplicate, "dashboard.duplicate");
      duplicate.addEventListener("click", async () => {
        const sourceId = config.id;
        const copySource = clone(config);
        copySource.title = `${config.title || "Untitled website"} (Copy)`;
        copySource.publishing = { ...(copySource.publishing || {}), status: "draft", publishedUrl: null };
        let createdDraft;
        try {
          createdDraft = createCreatorDraft(
            session,
            copySource.publishing?.templateId || "our-little-world",
            copySource,
          );
        } catch (err) {
          setDashboardMessage("dashboard.localDuplicateError");
          return;
        }
        const { websiteId, draftKey: newKey, draft } = createdDraft;
        if (sourceId) {
          const idMap = await duplicateWebsiteMedia(sourceId, websiteId);
          remapDuplicatedMedia(draft, idMap);
          const updated = safeLocalSet(newKey, JSON.stringify(draft));
          if (!updated.ok) {
            setDashboardMessage("errors.storageError");
            return;
          }
        }
        openDashboard();
      });

      const del = document.createElement("button");
      del.className = "editor-reset dashboard-delete";
      del.type = "button";
      setI18nText(del, "dashboard.delete");
      del.addEventListener("click", async () => {
        if (!await confirmWebsiteDeletion(config)) return;
        if (config.id) await deleteWebsiteMedia(config.id);
        deleteDraftFromStorage(key);
        openDashboard();
      });

      const openLive = document.createElement("button");
      openLive.className = "editor-reset";
      openLive.type = "button";
      setI18nText(openLive, isPub ? "dashboard.openLive" : "dashboard.preview");
      openLive.addEventListener("click", () => {
        const { localLiveUrl } = buildPublishedShareUrl(config, {
          draftKey: key,
          customBaseUrl: config.publishing?.customBaseUrl || "",
        });
        window.location.href = localLiveUrl;
      });

      const copyLink = document.createElement("button");
      copyLink.className = "editor-reset";
      copyLink.type = "button";
      setI18nText(copyLink, "dashboard.copyLink");
      copyLink.addEventListener("click", async () => {
        const shareInfo = buildPublishedShareUrl(config, {
          draftKey: key,
          customBaseUrl: config.publishing?.customBaseUrl || "",
        });
        const shareUrl = shareInfo.recommendedMode === "hosted" ? shareInfo.canonicalUrl : shareInfo.portableUrl;
        try {
          await navigator.clipboard.writeText(shareUrl);
          setI18nText(copyLink, "dashboard.copied");
          window.setTimeout(() => { setI18nText(copyLink, "dashboard.copyLink"); }, 1600);
        } catch {
          window.prompt(t("dashboard.copyPublishedUrl"), shareUrl);
        }
      });

      actions.append(open, openLive, copyLink, rename, duplicate, del);
      card.append(meta, actions);
      dashboardList.append(card);
    });

    getFocusableElements(dashboardView)[0]?.focus();
  }

  document.querySelectorAll("[data-password-toggle]").forEach((button) => {
    button.addEventListener("click", () => {
      const input = document.querySelector(`#${button.dataset.passwordToggle}`);
      if (!input) return;
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      const key = show ? "auth.hidePassword" : "auth.showPassword";
      setI18nText(button, key);
      button.dataset.i18nAria = key;
      button.setAttribute("aria-label", t(key));
      input.focus();
    });
  });

  const authTurnstile = createTurnstileWidget(document.querySelector("#auth-turnstile"));

  loginTab.addEventListener("click", () => { setAuthMode("login"); authTurnstile.mount(); });
  signupTab.addEventListener("click", () => { setAuthMode("signup"); authTurnstile.mount(); });
  document.querySelector("#auth-close").addEventListener("click", () => closeAuth());

  authView.addEventListener("keydown", (event) => {
    trapFocus(event, authView);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (!authView.hidden) {
      event.preventDefault();
      closeAuth();
    } else if (!dashboardView.hidden) {
      event.preventDefault();
      closeDashboard();
    } else if (!platformView.hidden) {
      event.preventDefault();
      closePlatform();
    }
  });

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const submit = loginForm.querySelector('[type="submit"]');
    const data = new FormData(loginForm);
    await authTurnstile.mount();
    const turnstileToken = authTurnstile.getToken();
    if (authTurnstile.isEnabled() && !turnstileToken) {
      setAuthStatus("auth.turnstileRequired");
      return;
    }
    submit.disabled = true;
    setI18nText(submit, "auth.loggingIn");
    setAuthStatus("auth.loggingIn");
    try {
      const result = await apiRequest("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: data.get("email").toString().trim(),
          password: data.get("password").toString(),
          turnstileToken,
        }),
      });
      setSession({ id: result.user.id, email: result.user.email, name: result.user.username || result.user.email.split("@")[0] || "Creator" });
      setAuthStatus("auth.loggedIn");
      continueAfterAuth();
    } catch (error) {
      if (error.code === "EMAIL_NOT_VERIFIED") {
        verificationEmail = data.get("email").toString().trim();
        document.querySelector("#auth-verification-email").textContent = verificationEmail;
        loginForm.hidden = true;
        signupForm.hidden = true;
        loginTab.hidden = true;
        signupTab.hidden = true;
        verificationForm.hidden = false;
        resendAvailableAt = 0;
        otpDigits.forEach((digit) => { digit.value = ""; });
        otpDigits[0]?.focus();
        setAuthStatus("auth.verifyBeforeLogin");
      } else {
        setAuthError(error);
      }
    } finally {
      authTurnstile.reset();
      submit.disabled = false;
      setI18nText(submit, "auth.loginBtn");
    }
  });

  const signupPwInput = document.querySelector("#auth-signup-password");
  const signupConfirmInput = document.querySelector("#auth-signup-confirm-password");
  const signupChecklist = document.querySelector("#signup-password-checklist");
  const signupMatchHint = document.querySelector("#signup-password-match");

  const PASSWORD_RULES = [
    { key: "len", test: (p) => p.length >= 8, labelKey: "auth.passwordRules.length", msgKey: "auth.passwordRules.lengthError" },
    { key: "upper", test: (p) => /[A-Z]/.test(p), labelKey: "auth.passwordRules.uppercase", msgKey: "auth.passwordRules.uppercaseError" },
    { key: "lower", test: (p) => /[a-z]/.test(p), labelKey: "auth.passwordRules.lowercase", msgKey: "auth.passwordRules.lowercaseError" },
    { key: "num", test: (p) => /[0-9]/.test(p), labelKey: "auth.passwordRules.number", msgKey: "auth.passwordRules.numberError" },
    { key: "sym", test: (p) => /[^A-Za-z0-9]/.test(p), labelKey: "auth.passwordRules.special", msgKey: "auth.passwordRules.specialError" },
  ];

  function updatePasswordChecklist() {
    const pw = signupPwInput?.value || "";
    const confirmPw = signupConfirmInput?.value || "";
    if (signupChecklist) {
      PASSWORD_RULES.forEach((rule) => {
        const li = signupChecklist.querySelector(`[data-pw-rule="${rule.key}"]`);
        if (!li) return;
        const ok = rule.test(pw);
        li.textContent = `${ok ? "✓" : "○"} ${t(rule.labelKey)}`;
        li.style.color = ok ? "#9ae6b4" : "";
      });
    }
    if (signupMatchHint) {
      if (!confirmPw) {
        signupMatchHint.removeAttribute("data-i18n");
        signupMatchHint.textContent = "";
      } else if (pw === confirmPw) {
        setI18nText(signupMatchHint, "auth.passwordsMatch");
        signupMatchHint.style.color = "#9ae6b4";
      } else {
        setI18nText(signupMatchHint, "auth.passwordsMismatch");
        signupMatchHint.style.color = "#f4a7b9";
      }
    }
  }

  signupPwInput?.addEventListener("input", updatePasswordChecklist);
  signupConfirmInput?.addEventListener("input", updatePasswordChecklist);
  updatePasswordChecklist();

  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const submit = signupForm.querySelector('[type="submit"]');
    const data = new FormData(signupForm);
    const username = data.get("name").toString().trim();
    const email = data.get("email").toString().trim().toLowerCase();
    const password = data.get("password").toString();
    const confirmPassword = data.get("confirmPassword").toString();
    if (!username) {
      setAuthStatus("auth.nameRequired");
      document.querySelector("#auth-signup-name")?.focus();
      return;
    }
    if (username.length < 2 || username.length > 40) {
      setAuthStatus("auth.nameLength");
      document.querySelector("#auth-signup-name")?.focus();
      return;
    }
    if (!/^[A-Za-z0-9 ._'-]+$/.test(username)) {
      setAuthStatus("auth.nameChars");
      document.querySelector("#auth-signup-name")?.focus();
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setAuthStatus("auth.emailInvalid");
      document.querySelector("#auth-signup-email")?.focus();
      return;
    }
    const failedRule = PASSWORD_RULES.find((rule) => !rule.test(password));
    if (failedRule) {
      setAuthStatus(failedRule.msgKey);
      signupPwInput?.focus();
      return;
    }
    if (password !== confirmPassword) {
      setAuthStatus("auth.passwordsMismatch");
      signupConfirmInput?.focus();
      return;
    }
    await authTurnstile.mount();
    const turnstileToken = authTurnstile.getToken();
    if (authTurnstile.isEnabled() && !turnstileToken) {
      setAuthStatus("auth.turnstileSignupRequired");
      return;
    }
    submit.disabled = true;
    setI18nText(submit, "auth.creatingAccount");
    setAuthStatus("auth.creatingAccount");
    try {
      const result = await apiRequest("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          username: data.get("name").toString().trim(),
          email: data.get("email").toString().trim(),
          password,
          turnstileToken,
        }),
      });
      verificationEmail = result.email;
      document.querySelector("#auth-verification-email").textContent = verificationEmail;
      loginTab.hidden = true;
      signupTab.hidden = true;
      loginForm.hidden = true;
      signupForm.hidden = true;
      verificationForm.hidden = false;
      verificationForm.querySelector(".otp-digit")?.focus();
      setAuthStatus("auth.checkEmailCode");
      resendAvailableAt = Date.now() + 60_000;
      updateResendLabel();
    } catch (error) {
      setAuthError(error);
    } finally {
      authTurnstile.reset();
      submit.disabled = false;
      setI18nText(submit, "auth.createAccountBtn");
    }
  });

  let resendTimer = null;
  const resendButton = document.querySelector("#auth-resend-code");

  function updateResendLabel() {
    if (!resendButton) return;
    const remaining = Math.max(0, Math.ceil((resendAvailableAt - Date.now()) / 1000));
    resendButton.disabled = remaining > 0;
    resendButton.textContent = remaining > 0
      ? t("auth.resendCodeCountdown", { seconds: formatLocaleNumber(remaining) })
      : t("auth.resendCode");
  }

  resendTimer = window.setInterval(updateResendLabel, 1000);

  const otpDigits = [...document.querySelectorAll(".otp-digit")];
  otpDigits.forEach((digit, index) => {
    digit.addEventListener("input", () => {
      digit.value = digit.value.replace(/\D/g, "").slice(-1);
      if (digit.value && otpDigits[index + 1]) otpDigits[index + 1].focus();
    });
    digit.addEventListener("keydown", (event) => {
      if (event.key === "Backspace" && !digit.value && otpDigits[index - 1]) otpDigits[index - 1].focus();
    });
  });
  otpDigits[0]?.addEventListener("paste", (event) => {
    const code = event.clipboardData?.getData("text")?.replace(/\D/g, "").slice(0, 6);
    if (!code) return;
    event.preventDefault();
    otpDigits.forEach((digit, index) => { digit.value = code[index] || ""; });
    otpDigits[Math.min(code.length, 6) - 1]?.focus();
  });

  verificationForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const code = otpDigits.map((digit) => digit.value).join("");
    if (!/^\d{6}$/.test(code)) {
      setAuthStatus("auth.enterAllDigits");
      otpDigits.find((digit) => !digit.value)?.focus();
      return;
    }
    const submit = verificationForm.querySelector('[type="submit"]');
    submit.disabled = true;
    setI18nText(submit, "auth.verifying");
    try {
      const result = await apiRequest("/api/auth/verify-email", {
        method: "POST",
        body: JSON.stringify({ email: verificationEmail, code }),
      });
      setSession({ id: result.user.id, email: result.user.email, name: result.user.username || "Creator" });
      setAuthStatus("auth.emailVerified");
      continueAfterAuth();
    } catch (error) {
      setAuthError(error);
    } finally {
      submit.disabled = false;
      setI18nText(submit, "auth.verifyOtp");
    }
  });

  resendButton?.addEventListener("click", async () => {
    if (Date.now() < resendAvailableAt) return;
    resendButton.disabled = true;
    try {
      await apiRequest("/api/auth/resend-verification", {
        method: "POST",
        body: JSON.stringify({ email: verificationEmail, turnstileToken: authTurnstile.getToken() }),
      });
      authTurnstile.reset();
      resendAvailableAt = Date.now() + 60_000;
      setAuthStatus("auth.codeSentAgain");
      updateResendLabel();
    } catch (error) {
      setAuthError(error);
      resendButton.disabled = false;
    }
  });

  document.querySelector("#auth-correct-email")?.addEventListener("click", async () => {
    const email = window.prompt(t("auth.correctEmailPrompt"), verificationEmail);
    if (!email || email.trim().toLowerCase() === verificationEmail) return;
    try {
      const result = await apiRequest("/api/auth/verification-email", {
        method: "POST",
        body: JSON.stringify({ email: email.trim().toLowerCase(), turnstileToken: authTurnstile.getToken() }),
      });
      authTurnstile.reset();
      verificationEmail = result.email;
      document.querySelector("#auth-verification-email").textContent = verificationEmail;
      otpDigits.forEach((digit) => { digit.value = ""; });
      otpDigits[0]?.focus();
      resendAvailableAt = Date.now() + 60_000;
      setAuthStatus("auth.codeSentCorrected");
    } catch (error) {
      setAuthError(error);
    }
  });

  document.querySelector("#auth-forgot-password")?.addEventListener("click", () => {
    loginForm.hidden = true;
    signupForm.hidden = true;
    verificationForm.hidden = true;
    resetForm.hidden = true;
    recoveryForm.hidden = false;
    loginTab.hidden = true;
    signupTab.hidden = true;
  });

  document.querySelector("#auth-recovery-back")?.addEventListener("click", () => {
    loginTab.hidden = false;
    signupTab.hidden = false;
    setAuthMode("login");
  });

  recoveryForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const submit = recoveryForm.querySelector('[type="submit"]');
    submit.disabled = true;
    setI18nText(submit, "auth.sending");
    try {
      await apiRequest("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({
          email: recoveryForm.querySelector("input[name=email]").value.trim(),
          turnstileToken: authTurnstile.getToken(),
        }),
      });
      setAuthStatus("auth.recoverySent");
    } catch (error) {
      setAuthError(error);
    } finally {
      authTurnstile.reset();
      submit.disabled = false;
      setI18nText(submit, "auth.sendRecoveryBtn");
    }
  });

  resetForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const password = document.querySelector("#auth-reset-password").value;
    const confirmPassword = document.querySelector("#auth-reset-confirm-password").value;
    if (password !== confirmPassword) {
      setAuthStatus("auth.passwordsMismatch");
      return;
    }
    const submit = resetForm.querySelector('[type="submit"]');
    submit.disabled = true;
    setI18nText(submit, "auth.resetting");
    try {
      await apiRequest("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({
          token: new URLSearchParams(window.location.search).get("token"),
          password,
          turnstileToken: authTurnstile.getToken(),
        }),
      });
      setAuthStatus("auth.passwordResetDone");
      window.history.replaceState({}, "", window.location.pathname);
      loginTab.hidden = false;
      signupTab.hidden = false;
      setAuthMode("login");
    } catch (error) {
      setAuthError(error);
    } finally {
      authTurnstile.reset();
      submit.disabled = false;
      setI18nText(submit, "auth.resetPassword");
    }
  });

  async function handleGoogleCredential(response) {
    setAuthStatus("auth.googleSigningIn");
    try {
      const authenticated = Boolean(getCreatorSession());
      const result = await apiRequest(authenticated ? "/api/auth/google/link" : "/api/auth/google", {
        method: "POST",
        body: JSON.stringify({ credential: response.credential }),
      });
      setSession({ id: result.user.id, email: result.user.email, name: result.user.username || "Creator" });
      setAuthStatus("auth.googleSignedIn");
      continueAfterAuth();
    } catch (error) {
      if (error.code === "ACCOUNT_LINK_REQUIRED") setAuthStatus("auth.googleLinkRequired");
      else setAuthError(error);
    }
  }

  let googleInitStarted = false;
  let googleClientIdCache = "";

  function isSecureForGoogle() {
    const h = window.location.hostname;
    return window.isSecureContext || h === "localhost" || h === "127.0.0.1";
  }

  function waitForGoogleGsi(timeoutMs = 8000) {
    if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
    if (!document.querySelector('script[data-olw-gsi="1"]')) {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.dataset.olwGsi = "1";
      document.head.append(script);
    }
    return new Promise((resolve) => {
      const started = Date.now();
      const timer = window.setInterval(() => {
        if (window.google?.accounts?.id) {
          window.clearInterval(timer);
          resolve(window.google.accounts.id);
        } else if (Date.now() - started >= timeoutMs) {
          window.clearInterval(timer);
          resolve(null);
        }
      }, 150);
    });
  }

  async function ensureGoogleButtonsRendered() {
    const slots = ["google-login-slot", "google-signup-slot"]
      .map((id) => document.querySelector(`#${id}`))
      .filter(Boolean);
    if (!slots.length) return;

    if (!isSecureForGoogle()) {
      slots.forEach((slot) => {
        if (!slot.hasChildNodes()) {
          slot.innerHTML = `<small class="field-hint" data-i18n="auth.googleHttpsHelp">${t("auth.googleHttpsHelp")}</small>`;
        }
      });
      return;
    }

    if (!googleClientIdCache) {
      googleClientIdCache = document.querySelector('meta[name="google-client-id"]')?.content?.trim() || "";
      if (!googleClientIdCache) {
        try {
          const cfg = await fetch(`${API_BASE}/api/auth/google/config`).then((r) => (r.ok ? r.json() : null));
          googleClientIdCache = cfg?.clientId?.trim() || "";
        } catch {
          googleClientIdCache = "";
        }
      }
    }
    if (!googleClientIdCache) return;

    const gsi = await waitForGoogleGsi();
    if (!gsi) {
      slots.forEach((slot) => {
        if (!slot.hasChildNodes()) {
          slot.innerHTML = `<small class="field-hint" data-i18n="auth.googleUnavailable">${t("auth.googleUnavailable")}</small>`;
        }
      });
      return;
    }

    if (!googleInitStarted) {
      gsi.initialize({ client_id: googleClientIdCache, callback: handleGoogleCredential });
      googleInitStarted = true;
    }

    slots.forEach((slot) => {
      if (slot.querySelector("iframe")) return;
      const w = Math.min(320, Math.max(220, slot.clientWidth || 280));
      gsi.renderButton(slot, {
        theme: "filled_black",
        size: "large",
        width: w,
        text: slot.id.includes("signup") ? "signup_with" : "signin_with",
      });
    });
  }

  // Google Sign-In script is lazy-loaded only when the auth modal opens.

  const resetToken = new URLSearchParams(window.location.search).get("token");
  if (resetToken) {
    loginTab.hidden = true;
    signupTab.hidden = true;
    loginForm.hidden = true;
    signupForm.hidden = true;
    verificationForm.hidden = true;
    recoveryForm.hidden = true;
    resetForm.hidden = false;
    authView.hidden = false;
  }

  document.querySelector("#platform-browse").addEventListener("click", () => openPlatform({ showClose: true }));
  document.querySelector("#platform-close").addEventListener("click", closePlatform);
  document.querySelector("#create-website").addEventListener("click", () => {
    requireAuth({ intent: "create", templateId: "our-little-world" });
  });

  document.querySelector("#creator-account")?.addEventListener("click", () => {
    openDashboard();
  });

  document.querySelector("#landing-account-btn")?.addEventListener("click", () => {
    openDashboard();
  });

  const dashAccountToggle = document.querySelector("#dashboard-account-toggle");
  const dashAccountMenu = document.querySelector("#dashboard-account-menu");
  function closeDashAccountMenu({ restoreFocus = false } = {}) {
    if (!dashAccountMenu || dashAccountMenu.hidden) return;
    dashAccountMenu.hidden = true;
    dashAccountToggle?.setAttribute("aria-expanded", "false");
    if (restoreFocus) dashAccountToggle?.focus();
  }
  dashAccountToggle?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    if (!dashAccountMenu) return;
    const willOpen = dashAccountMenu.hidden;
    dashAccountMenu.hidden = !willOpen;
    dashAccountToggle.setAttribute("aria-expanded", String(willOpen));
    if (willOpen) dashAccountMenu.querySelector("button")?.focus();
  });
  dashAccountMenu?.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") {
      ev.stopPropagation();
      closeDashAccountMenu({ restoreFocus: true });
    }
  });
  document.addEventListener("click", (ev) => {
    if (dashAccountMenu && !dashAccountMenu.hidden && !dashAccountToggle?.parentElement?.contains(ev.target)) {
      closeDashAccountMenu();
    }
  });

  document.querySelector("#dashboard-close").addEventListener("click", () => {
    closeDashAccountMenu();
    closeDashboard();
  });
  document.querySelector("#dashboard-create").addEventListener("click", async () => {
    const button = document.querySelector("#dashboard-create");
    try {
      await withButtonProgress(button, async (setProgress) => {
        setProgress(0.45);
        const website = await createBackendWebsite("our-little-world");
        setProgress(0.85);
        await openBackendEditor(website);
      });
    } catch (error) {
      setDashboardMessage("dashboard.createError", "error", error);
    }
  });
  document.querySelector("#dashboard-logout").addEventListener("click", async () => {
    closeDashAccountMenu();
    try {
      await apiRequest("/api/auth/logout", { method: "POST", body: "{}" });
    } catch (error) {
      setDashboardMessage("dashboard.logoutError", "error", error);
      return;
    }
    inMemorySession = null;
    safeSessionRemove(SESSION_KEY);
    updateAccountLabel(null);
    closeDashboard();
  });

  window.addEventListener("our-world:create-template", (event) => {
    requireAuth({
      intent: "create",
      templateId: event.detail?.templateId || "our-little-world",
      themePreset: event.detail?.themePreset || null,
    });
  });

  onLanguageChange(() => {
    updateAccountLabel();
    updatePasswordChecklist();
    updateResendLabel();
    if (authStatusError && authStatus) {
      authStatus.textContent = translateError(authStatusError);
    }
    const welcomeEl = document.querySelector("#dashboard-welcome");
    if (welcomeEl?.dataset.dashboardWelcomeName) {
      welcomeEl.textContent = t("dashboard.welcomeWithName", {
        name: welcomeEl.dataset.dashboardWelcomeName,
      });
    }
    dashboardList.querySelectorAll("[data-updated-date]").forEach((node) => {
      node.textContent = t("dashboard.lastEdited", {
        date: formatLocaleDate(node.dataset.updatedDate, { month: "short", day: "numeric", year: "numeric" }),
      });
    });
    renderDashboardMessage();
    if (!dashboardView.hidden) openDashboard();
  });

  sessionRestorePromise = apiRequest("/api/auth/me", { cache: "no-store" })
    .then((result) => {
      setSession({ id: result.user.id, email: result.user.email, name: result.user.username || result.user.email.split("@")[0] || "Creator" });
    })
    .catch((error) => {
      if (error.status === 401) {
        inMemorySession = null;
        safeSessionRemove(SESSION_KEY);
        updateAccountLabel(null);
      } else if (error.status === 503) {
        if (authStatus) setAuthStatus("auth.serverUnavailable");
      }
    });

  return {
    isAuthenticated: () => Boolean(getCreatorSession()),
    requireAuth,
    getSession: getCreatorSession,
    openDashboard,
    openPlatform,
    createDraftFromConfig: (templateId, rawConfig) => {
      const session = getCreatorSession();
      if (!session) return null;
      return createCreatorDraft(session, templateId || "our-little-world", rawConfig);
    },
  };
}
