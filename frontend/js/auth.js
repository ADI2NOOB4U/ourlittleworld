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
import { t } from "./i18n.js";

const SESSION_KEY = "our-little-world:creator-session";
const PENDING_KEY = "our-little-world:pending-create";
const API_BASE = getApiBase();
let csrfToken = null;
let inFlightCsrfPromise = null;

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
        statusEl.textContent = t("auth.connectingServer");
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
    throw new Error("Cannot reach the account server. Check your connection and try again.");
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
  let verificationEmail = "";
  let resendAvailableAt = 0;
  let lastPlatformFocus = null;
  let lastDashboardFocus = null;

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

  function updateAccountLabel(label) {
    const span = accountButton?.querySelector(".action-label");
    if (span) span.textContent = label;
    else if (accountButton) accountButton.textContent = label;
    const landingBtn = document.querySelector("#landing-account-btn");
    if (landingBtn) landingBtn.textContent = label === "Account" ? "Account" : label;
  }

  function setSession(session) {
    inMemorySession = session;
    safeSessionSet(SESSION_KEY, JSON.stringify(session));
    updateAccountLabel(session.name || "Account");
  }

  async function createBackendWebsite(templateId, rawConfig = null, themePresetId = null) {
    const selectedTemplateId = STARTER_TEMPLATES[templateId] ? templateId : "our-little-world";
    const starter = STARTER_TEMPLATES[selectedTemplateId];
    const draft = applyStarterDefaults(
      normalizeWebsiteConfig(rawConfig ? clone(rawConfig) : clone(demoWebsite)),
      selectedTemplateId,
      { applyOverrides: !rawConfig, themePresetId },
    );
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
        authStatus.textContent = t("auth.creatingWebsite");
        const website = await createBackendWebsite(templateId, null, pending?.themePreset || null);
        await openBackendEditor(website);
      } catch (error) {
        authStatus.textContent = error.message;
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
          if (authStatus) authStatus.textContent = error.message;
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

  function setDashboardMessage(message, tone = "error") {
    const current = dashboardList.querySelector("[data-dashboard-message]");
    current?.remove();
    const notice = document.createElement("p");
    notice.className = `dashboard-message is-${tone}`;
    notice.dataset.dashboardMessage = "";
    notice.setAttribute("role", tone === "error" ? "alert" : "status");
    notice.textContent = message;
    dashboardList.prepend(notice);
  }

  function listCreatorDrafts(session) {
    const prefix = `our-little-world:draft:creator:${session.id}:`;
    const items = [];

    try {
      if (typeof localStorage === "undefined") return items;
      for (let index = 0; index < localStorage.length; index += 1) {
        const key = localStorage.key(index);
        if (!key?.startsWith(prefix)) continue;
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

    const welcomeEl = document.querySelector("#dashboard-welcome");
    if (welcomeEl && session.name) {
      welcomeEl.textContent = `Welcome back, ${session.name}. Manage your private drafts and published worlds.`;
    }

    const loading = document.createElement("article");
    loading.className = "dashboard-empty";
    loading.innerHTML = "<h3>Loading websites…</h3><p>Checking your private creator library.</p>";
    dashboardList.append(loading);

    try {
      const { websites } = await apiRequest("/api/websites");
      if (myToken !== dashboardLoadToken) return;

      const seenIds = new Set();
      const uniqueWebsites = [];
      for (const site of Array.isArray(websites) ? websites : []) {
        const key = site?.id || site?.slug;
        if (key && seenIds.has(key)) continue;
        if (key) seenIds.add(key);
        uniqueWebsites.push(site);
      }

      const publishedCount = uniqueWebsites.filter((w) => w.status === "published").length;
      const draftCount = uniqueWebsites.length - publishedCount;
      const totalEl = document.querySelector("#dash-count-total");
      const pubEl = document.querySelector("#dash-count-published");
      const draftEl = document.querySelector("#dash-count-draft");
      if (totalEl) totalEl.textContent = String(uniqueWebsites.length);
      if (pubEl) pubEl.textContent = String(publishedCount);
      if (draftEl) draftEl.textContent = String(draftCount);

      dashboardList.replaceChildren();

      if (!uniqueWebsites.length) {
        const empty = document.createElement("article");
        empty.className = "dashboard-empty";
        empty.innerHTML = "<h3>No websites yet</h3><p>Create your first private draft, add photos and music, then preview and publish when it is ready.</p>";
        dashboardList.append(empty);
        getFocusableElements(dashboardView)[0]?.focus();
        return;
      }

      for (const website of uniqueWebsites) {
        const card = document.createElement("article");
        card.className = "dashboard-item";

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
        title.textContent = website.title || "Untitled website";
        const badges = document.createElement("div");
        badges.className = "dashboard-badges";
        const status = document.createElement("span");
        status.className = `dashboard-badge${website.status === "published" ? " is-published" : ""}`;
        status.textContent = website.status === "published" ? "Published" : "Private draft";
        const pwBadge = document.createElement("span");
        const isPw = Boolean(website.preview_password_enabled && website.has_preview_password);
        pwBadge.className = "dashboard-badge is-subtle";
        pwBadge.textContent = isPw ? "🔒 Password protected" : "Open entry";
        badges.append(status, pwBadge);
        const updated = document.createElement("p");
        updated.className = "dashboard-item-updated";
        const date = new Date(website.updated_at);
        updated.textContent = Number.isNaN(date.getTime()) ? "Recently saved" : `Last edited ${date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`;
        meta.append(title, badges, updated);

        const actions = document.createElement("div");
        actions.className = "dashboard-item-actions";

        const edit = document.createElement("button");
        edit.className = "entry-button";
        edit.type = "button";
        edit.textContent = t("dashboard.edit");
        edit.addEventListener("click", () => openBackendEditor(website));

        const preview = document.createElement("button");
        preview.className = "editor-reset";
        preview.type = "button";
        preview.textContent = t("dashboard.preview");
        preview.addEventListener("click", () => {
          const url = new URL(window.location.href);
          url.searchParams.set("mode", "preview");
          url.searchParams.set("websiteId", website.id);
          url.hash = "#home";
          window.location.href = url.toString();
        });

        const publish = document.createElement("button");
        publish.className = "editor-reset";
        publish.type = "button";
        publish.textContent = website.status === "published" ? "Republish" : "Publish";
        publish.addEventListener("click", async () => {
          publish.disabled = true;
          try {
            const result = await apiRequest(`/api/websites/${website.id}/publish`, { method: "POST", body: "{}" });
            const url = new URL(window.location.origin + window.location.pathname);
            url.searchParams.set("public", result.website.slug);
            await navigator.clipboard?.writeText(url.toString()).catch(() => {});
            await openDashboard();
            setDashboardMessage("Website published.", "success");
          } catch (error) {
            setDashboardMessage(error.message || "The website could not be published.");
          } finally {
            if (publish.isConnected) publish.disabled = false;
          }
        });

        const copy = document.createElement("button");
        copy.className = "editor-reset";
        copy.type = "button";
        copy.textContent = website.status === "published" ? "Share" : "Share (draft)";
        copy.disabled = website.status !== "published";
        if (website.status !== "published") {
          copy.title = "Publish this website first to get a shareable public link.";
        }
        copy.addEventListener("click", async () => {
          if (!website.slug || website.status !== "published") return;
          const url = new URL(window.location.origin + window.location.pathname);
          url.searchParams.set("public", website.slug);
          try { await navigator.clipboard.writeText(url.toString()); copy.textContent = t("dashboard.linkCopied"); }
          catch { window.prompt("Copy published website URL:", url.toString()); }
        });

        const duplicate = document.createElement("button");
        duplicate.className = "editor-reset";
        duplicate.type = "button";
        duplicate.textContent = t("dashboard.duplicate");
        duplicate.addEventListener("click", async () => {
          duplicate.disabled = true;
          try {
            await apiRequest(`/api/websites/${website.id}/duplicate`, { method: "POST", body: "{}" });
            await openDashboard();
            setDashboardMessage("Website duplicated.", "success");
          } catch (error) {
            setDashboardMessage(error.message || "The website could not be duplicated.");
          } finally {
            if (duplicate.isConnected) duplicate.disabled = false;
          }
        });

        const remove = document.createElement("button");
        remove.className = "editor-reset dashboard-delete";
        remove.type = "button";
        remove.textContent = t("dashboard.delete");
        remove.addEventListener("click", async () => {
          if (!window.confirm(t("dashboard.confirmDeleteLocal", { title: website.title || t("dashboard.untitled") }))) return;
          remove.disabled = true;
          try {
            await apiRequest(`/api/websites/${website.id}`, { method: "DELETE" });
            await openDashboard();
            setDashboardMessage("Website deleted.", "success");
          } catch (error) {
            setDashboardMessage(error.message || "The website could not be deleted.");
          } finally {
            if (remove.isConnected) remove.disabled = false;
          }
        });

        const moreWrap = document.createElement("div");
        moreWrap.className = "dashboard-overflow-wrap";

        const moreBtn = document.createElement("button");
        moreBtn.className = "editor-reset dashboard-overflow-btn";
        moreBtn.type = "button";
        moreBtn.textContent = "⋯";
        moreBtn.setAttribute("aria-label", `More actions for ${website.title || "Untitled website"}`);
        moreBtn.setAttribute("aria-haspopup", "menu");
        moreBtn.setAttribute("aria-expanded", "false");

        const menu = document.createElement("div");
        menu.className = "dashboard-overflow-menu";
        menu.setAttribute("role", "menu");
        menu.hidden = true;

        preview.setAttribute("role", "menuitem");
        publish.setAttribute("role", "menuitem");
        duplicate.setAttribute("role", "menuitem");
        remove.setAttribute("role", "menuitem");
        menu.append(preview, publish, duplicate, remove);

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

        actions.append(edit, copy, moreWrap);
        card.append(thumb, meta, actions);
        dashboardList.append(card);
      }

      getFocusableElements(dashboardView)[0]?.focus();
    } catch (error) {
      dashboardList.replaceChildren();
      const failed = document.createElement("article");
      failed.className = "dashboard-empty";
      const heading = document.createElement("h3");
      heading.textContent = t("dashboard.loadError");
      const message = document.createElement("p");
      message.textContent = error.message || "The account server may be unavailable. Try again in a moment.";
      const retry = document.createElement("button");
      retry.className = "entry-button";
      retry.type = "button";
      retry.textContent = t("dashboard.tryAgain");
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
      empty.innerHTML = "<h3>No websites yet</h3><p>Create a fresh copy of the base template to start a private draft.</p>";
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
      title.textContent = config.title || "Untitled website";

      const badges = document.createElement("div");
      badges.className = "dashboard-badges";
      const statusBadge = document.createElement("span");
      const isPub = config.publishing?.status === "published";
      statusBadge.className = `dashboard-badge${isPub ? " is-published" : ""}`;
      statusBadge.textContent = isPub ? "Published online" : "Private draft";
      const themeBadge = document.createElement("span");
      themeBadge.className = "dashboard-badge is-subtle";
      const preset = config.appearance?.preset || config.theme?.preset || "deep-wine";
      themeBadge.textContent = preset.replace(/-/g, " ");
      badges.append(statusBadge, themeBadge);

      const updated = document.createElement("p");
      const updatedDate = config.metadata?.updatedAt ? new Date(config.metadata.updatedAt) : null;
      updated.textContent = updatedDate && !Number.isNaN(updatedDate.getTime())
        ? `Last edited ${updatedDate.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`
        : "Saved locally";

      meta.append(title, badges, updated);

      const actions = document.createElement("div");
      actions.className = "dashboard-item-actions";

      const open = document.createElement("button");
      open.className = "entry-button";
      open.type = "button";
      open.textContent = t("dashboard.openEditor");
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
      rename.textContent = t("dashboard.rename");
      rename.addEventListener("click", () => {
        const nextName = window.prompt("Rename website:", config.title || "Untitled website");
        if (!nextName || !nextName.trim()) return;
        config.title = nextName.trim();
        if (config.identity) config.identity.browserTitle = nextName.trim();
        config.metadata = { ...(config.metadata || {}), updatedAt: new Date().toISOString(), schemaVersion: 2 };
        const saved = safeLocalSet(key, JSON.stringify(config));
        if (!saved.ok) {
          setDashboardMessage(saved.error);
          return;
        }
        openDashboard();
      });

      const duplicate = document.createElement("button");
      duplicate.className = "editor-reset";
      duplicate.type = "button";
      duplicate.textContent = t("dashboard.duplicate");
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
          setDashboardMessage(err?.message || "Could not duplicate draft in browser storage.");
          return;
        }
        const { websiteId, draftKey: newKey, draft } = createdDraft;
        if (sourceId) {
          const idMap = await duplicateWebsiteMedia(sourceId, websiteId);
          remapDuplicatedMedia(draft, idMap);
          const updated = safeLocalSet(newKey, JSON.stringify(draft));
          if (!updated.ok) {
            setDashboardMessage(updated.error);
            return;
          }
        }
        openDashboard();
      });

      const del = document.createElement("button");
      del.className = "editor-reset dashboard-delete";
      del.type = "button";
      del.textContent = t("dashboard.delete");
      del.addEventListener("click", async () => {
        const confirmed = window.confirm(t("dashboard.confirmDeleteLocal", { title: config.title || t("dashboard.untitled") }));
        if (!confirmed) return;
        if (config.id) await deleteWebsiteMedia(config.id);
        deleteDraftFromStorage(key);
        openDashboard();
      });

      const openLive = document.createElement("button");
      openLive.className = "editor-reset";
      openLive.type = "button";
      openLive.textContent = isPub ? "Open live" : "Preview";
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
      copyLink.textContent = t("dashboard.copyLink");
      copyLink.addEventListener("click", async () => {
        const { portableUrl } = buildPublishedShareUrl(config, {
          draftKey: key,
          customBaseUrl: config.publishing?.customBaseUrl || "",
        });
        try {
          await navigator.clipboard.writeText(portableUrl);
          copyLink.textContent = t("dashboard.copied");
          window.setTimeout(() => { copyLink.textContent = t("dashboard.copyLink"); }, 1600);
        } catch {
          window.prompt("Copy shareable website URL:", portableUrl);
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
      button.textContent = show ? "Hide" : "Show";
      button.setAttribute("aria-label", show ? "Hide password" : "Show password");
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
      authStatus.textContent = t("auth.turnstileRequired");
      return;
    }
    submit.disabled = true;
    submit.textContent = t("auth.loggingIn");
    authStatus.textContent = t("auth.loggingIn");
    try {
      const result = await apiRequest("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: data.get("email").toString().trim(),
          password: data.get("password").toString(),
          turnstileToken,
        }),
      });
      setSession({ id: result.user.id, name: result.user.username || result.user.email.split("@")[0] || "Creator" });
      authStatus.textContent = t("auth.loggedIn");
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
        authStatus.textContent = t("auth.verifyBeforeLogin");
      } else {
        authStatus.textContent = error.code === "INVALID_CREDENTIALS"
          ? t("errors.invalidCredentials")
          : error.message;
      }
    } finally {
      authTurnstile.reset();
      submit.disabled = false;
      submit.textContent = t("auth.loginBtn");
    }
  });

  const signupPwInput = document.querySelector("#auth-signup-password");
  const signupConfirmInput = document.querySelector("#auth-signup-confirm-password");
  const signupChecklist = document.querySelector("#signup-password-checklist");
  const signupMatchHint = document.querySelector("#signup-password-match");

  const PASSWORD_RULES = [
    { key: "len", test: (p) => p.length >= 8, label: "At least 8 characters", msg: "Password must be at least 8 characters." },
    { key: "upper", test: (p) => /[A-Z]/.test(p), label: "One uppercase letter (A–Z)", msg: "Password must contain at least one uppercase letter." },
    { key: "lower", test: (p) => /[a-z]/.test(p), label: "One lowercase letter (a–z)", msg: "Password must contain at least one lowercase letter." },
    { key: "num", test: (p) => /[0-9]/.test(p), label: "One number (0–9)", msg: "Password must contain at least one number." },
    { key: "sym", test: (p) => /[^A-Za-z0-9]/.test(p), label: "One special character (!@#$%…)", msg: "Password must contain at least one special character." },
  ];

  function updatePasswordChecklist() {
    const pw = signupPwInput?.value || "";
    const confirmPw = signupConfirmInput?.value || "";
    if (signupChecklist) {
      PASSWORD_RULES.forEach((rule) => {
        const li = signupChecklist.querySelector(`[data-pw-rule="${rule.key}"]`);
        if (!li) return;
        const ok = rule.test(pw);
        li.textContent = `${ok ? "✓" : "○"} ${rule.label}`;
        li.style.color = ok ? "#9ae6b4" : "";
      });
    }
    if (signupMatchHint) {
      if (!confirmPw) {
        signupMatchHint.textContent = "";
      } else if (pw === confirmPw) {
        signupMatchHint.textContent = t("auth.passwordsMatch");
        signupMatchHint.style.color = "#9ae6b4";
      } else {
        signupMatchHint.textContent = t("auth.passwordsMismatch");
        signupMatchHint.style.color = "#f4a7b9";
      }
    }
  }

  signupPwInput?.addEventListener("input", updatePasswordChecklist);
  signupConfirmInput?.addEventListener("input", updatePasswordChecklist);

  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const submit = signupForm.querySelector('[type="submit"]');
    const data = new FormData(signupForm);
    const username = data.get("name").toString().trim();
    const email = data.get("email").toString().trim().toLowerCase();
    const password = data.get("password").toString();
    const confirmPassword = data.get("confirmPassword").toString();
    if (!username) {
      authStatus.textContent = t("auth.nameRequired");
      document.querySelector("#auth-signup-name")?.focus();
      return;
    }
    if (username.length < 2 || username.length > 40) {
      authStatus.textContent = t("auth.nameLength");
      document.querySelector("#auth-signup-name")?.focus();
      return;
    }
    if (!/^[A-Za-z0-9 ._'-]+$/.test(username)) {
      authStatus.textContent = t("auth.nameChars");
      document.querySelector("#auth-signup-name")?.focus();
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      authStatus.textContent = t("auth.emailInvalid");
      document.querySelector("#auth-signup-email")?.focus();
      return;
    }
    const failedRule = PASSWORD_RULES.find((rule) => !rule.test(password));
    if (failedRule) {
      authStatus.textContent = failedRule.msg;
      signupPwInput?.focus();
      return;
    }
    if (password !== confirmPassword) {
      authStatus.textContent = t("auth.passwordsMismatch");
      signupConfirmInput?.focus();
      return;
    }
    await authTurnstile.mount();
    const turnstileToken = authTurnstile.getToken();
    if (authTurnstile.isEnabled() && !turnstileToken) {
      authStatus.textContent = t("auth.turnstileSignupRequired");
      return;
    }
    submit.disabled = true;
    submit.textContent = t("auth.creatingAccount");
    authStatus.textContent = t("auth.creatingAccount");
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
      authStatus.textContent = t("auth.checkEmailCode");
      resendAvailableAt = Date.now() + 60_000;
      updateResendLabel();
    } catch (error) {
      authStatus.textContent = error.code === "EMAIL_IN_USE"
        ? t("errors.emailExists")
        : error.message;
    } finally {
      authTurnstile.reset();
      submit.disabled = false;
      submit.textContent = t("auth.createAccountBtn");
    }
  });

  let resendTimer = null;
  const resendButton = document.querySelector("#auth-resend-code");

  function updateResendLabel() {
    if (!resendButton) return;
    const remaining = Math.max(0, Math.ceil((resendAvailableAt - Date.now()) / 1000));
    resendButton.disabled = remaining > 0;
    resendButton.textContent = remaining > 0 ? `Resend code (${remaining}s)` : "Resend code";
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
      authStatus.textContent = t("auth.enterAllDigits");
      otpDigits.find((digit) => !digit.value)?.focus();
      return;
    }
    const submit = verificationForm.querySelector('[type="submit"]');
    submit.disabled = true;
    submit.textContent = t("auth.verifying");
    try {
      const result = await apiRequest("/api/auth/verify-email", {
        method: "POST",
        body: JSON.stringify({ email: verificationEmail, code }),
      });
      setSession({ id: result.user.id, name: result.user.username || "Creator" });
      authStatus.textContent = t("auth.emailVerified");
      continueAfterAuth();
    } catch (error) {
      authStatus.textContent = error.message;
    } finally {
      submit.disabled = false;
      submit.textContent = t("auth.verifyOtp");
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
      authStatus.textContent = t("auth.codeSentAgain");
      updateResendLabel();
    } catch (error) {
      authStatus.textContent = error.message;
      resendButton.disabled = false;
    }
  });

  document.querySelector("#auth-correct-email")?.addEventListener("click", async () => {
    const email = window.prompt("Correct email address:", verificationEmail);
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
      authStatus.textContent = t("auth.codeSentCorrected");
    } catch (error) {
      authStatus.textContent = error.message;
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
    submit.textContent = t("auth.sending");
    try {
      await apiRequest("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({
          email: recoveryForm.querySelector("input[name=email]").value.trim(),
          turnstileToken: authTurnstile.getToken(),
        }),
      });
      authStatus.textContent = t("auth.recoverySent");
    } catch (error) {
      authStatus.textContent = error.message;
    } finally {
      authTurnstile.reset();
      submit.disabled = false;
      submit.textContent = t("auth.sendRecoveryBtn");
    }
  });

  resetForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const password = document.querySelector("#auth-reset-password").value;
    const confirmPassword = document.querySelector("#auth-reset-confirm-password").value;
    if (password !== confirmPassword) {
      authStatus.textContent = t("auth.passwordsMismatch");
      return;
    }
    const submit = resetForm.querySelector('[type="submit"]');
    submit.disabled = true;
    submit.textContent = t("auth.resetting");
    try {
      await apiRequest("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({
          token: new URLSearchParams(window.location.search).get("token"),
          password,
          turnstileToken: authTurnstile.getToken(),
        }),
      });
      authStatus.textContent = t("auth.passwordResetDone");
      window.history.replaceState({}, "", window.location.pathname);
      loginTab.hidden = false;
      signupTab.hidden = false;
      setAuthMode("login");
    } catch (error) {
      authStatus.textContent = error.message;
    } finally {
      authTurnstile.reset();
      submit.disabled = false;
      submit.textContent = t("auth.resetPassword");
    }
  });

  async function handleGoogleCredential(response) {
    authStatus.textContent = t("auth.googleSigningIn");
    try {
      const authenticated = Boolean(getCreatorSession());
      const result = await apiRequest(authenticated ? "/api/auth/google/link" : "/api/auth/google", {
        method: "POST",
        body: JSON.stringify({ credential: response.credential }),
      });
      setSession({ id: result.user.id, name: result.user.username || "Creator" });
      authStatus.textContent = t("auth.googleSignedIn");
      continueAfterAuth();
    } catch (error) {
      authStatus.textContent = error.code === "ACCOUNT_LINK_REQUIRED"
        ? "This email has an existing account. Sign in with your password, then use Account linking to connect Google."
        : error.message;
    }
  }

  let googleInitStarted = false;
  let googleClientIdCache = "";

  function isSecureForGoogle() {
    const h = window.location.hostname;
    return window.isSecureContext || h === "localhost" || h === "127.0.0.1";
  }

  function waitForGoogleGsi(timeoutMs = 6000) {
    if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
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
          slot.innerHTML = '<small class="field-hint">Google Sign-In requires HTTPS or localhost. Use email and password over local Wi-Fi HTTP.</small>';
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
          slot.innerHTML = '<small class="field-hint">Google Sign-In could not load right now. Use email and password below.</small>';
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

  ensureGoogleButtonsRendered();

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
    button.disabled = true;
    try {
      const website = await createBackendWebsite("our-little-world");
      await openBackendEditor(website);
    } catch (error) {
      setDashboardMessage(error.message || "A new website could not be created.");
    } finally {
      if (button.isConnected) button.disabled = false;
    }
  });
  document.querySelector("#dashboard-logout").addEventListener("click", async () => {
    closeDashAccountMenu();
    try {
      await apiRequest("/api/auth/logout", { method: "POST", body: "{}" });
    } catch (error) {
      setDashboardMessage(error.message || "Could not sign out. Please try again.");
      return;
    }
    inMemorySession = null;
    safeSessionRemove(SESSION_KEY);
    updateAccountLabel("Account");
    closeDashboard();
  });

  window.addEventListener("our-world:create-template", (event) => {
    requireAuth({
      intent: "create",
      templateId: event.detail?.templateId || "our-little-world",
      themePreset: event.detail?.themePreset || null,
    });
  });

  apiRequest("/api/auth/me")
    .then((result) => {
      setSession({ id: result.user.id, name: result.user.username || result.user.email.split("@")[0] || "Creator" });
    })
    .catch((error) => {
      if (error.status === 401) {
        inMemorySession = null;
        safeSessionRemove(SESSION_KEY);
        updateAccountLabel("Account");
      } else if (error.status === 503) {
        if (authStatus) authStatus.textContent = t("auth.serverUnavailable");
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
