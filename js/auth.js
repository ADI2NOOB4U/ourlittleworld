import { demoWebsite, themePresets, STARTER_TEMPLATES, normalizeWebsiteConfig } from "../data/content.js";
import {
  deleteWebsiteMedia,
  duplicateWebsiteMedia,
  deleteDraftFromStorage,
  buildPublishedShareUrl,
} from "./storage.js";

const SESSION_KEY = "our-little-world:creator-session";
const PENDING_KEY = "our-little-world:pending-create";
const API_BASE = document.querySelector('meta[name="api-base"]')?.content?.trim() || "";
let csrfToken = null;

async function apiRequest(path, options = {}) {
  const method = options.method || "GET";
  const headers = new Headers(options.headers || {});
  if (options.body) headers.set("Content-Type", "application/json");
  if (!csrfToken && ["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    const csrfResponse = await fetch(`${API_BASE}/api/auth/csrf`, { credentials: "include" });
    if (!csrfResponse.ok) throw new Error("Security session unavailable");
    const csrfData = await csrfResponse.json();
    csrfToken = csrfData.csrfToken;
  }
  if (csrfToken && method !== "GET") headers.set("X-CSRF-Token", csrfToken);

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      method,
      headers,
      credentials: "include",
    });
  } catch {
    throw new Error("Cannot reach the account server. Check your connection and try again.");
  }

  let data = null;
  try { data = await response.json(); } catch { data = null; }
  if (!response.ok) {
    const error = new Error(data?.message || "The request could not be completed.");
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

function createCreatorDraft(session, templateId = "our-little-world", initialConfig = null, themePresetId = null) {
  const websiteId = createWebsiteId();
  const draftKey = `our-little-world:draft:creator:${session.id}:${websiteId}`;
  const now = new Date().toISOString();
  const starter = STARTER_TEMPLATES[templateId];
  const base = initialConfig ? clone(initialConfig) : clone(demoWebsite);
  const draft = normalizeWebsiteConfig(base);
  if (!initialConfig && starter?.overrides) {
    if (starter.overrides.memories) {
      draft.memories = { ...draft.memories, ...starter.overrides.memories };
    }
    if (starter.overrides.features) {
      draft.features = { ...draft.features, ...starter.overrides.features };
    }
  }
  const chosenPreset = themePresetId || starter?.themePreset;
  if (chosenPreset && themePresets[chosenPreset]) {
    const p = themePresets[chosenPreset];
    draft.appearance.preset = p.id;
    draft.theme.preset = p.id;
    draft.theme.blush = p.blush;
    draft.theme.burgundy = p.burgundy;
    draft.theme.cream = p.cream;
    draft.theme.gold = p.gold;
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
  localStorage.setItem(draftKey, JSON.stringify(draft));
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
    return JSON.parse(sessionStorage.getItem(SESSION_KEY));
  } catch {
    return null;
  }
}

export function initCreatorAuth() {
  const authView = document.querySelector("#auth-view");
  const loginTab = document.querySelector("#auth-login-tab");
  const signupTab = document.querySelector("#auth-signup-tab");
  const loginForm = document.querySelector("#auth-login-form");
  const signupForm = document.querySelector("#auth-signup-form");
  const platformView = document.querySelector("#platform-view");
  const dashboardView = document.querySelector("#dashboard-view");
  const accountButton = document.querySelector("#creator-account");
  const dashboardList = document.querySelector("#dashboard-list");
  const authStatus = document.querySelector("#auth-status");

  let lastAuthFocus = null;
  let lastPlatformFocus = null;
  let lastDashboardFocus = null;

  function setAuthMode(mode) {
    const loggingIn = mode === "login";
    loginTab.setAttribute("aria-selected", String(loggingIn));
    signupTab.setAttribute("aria-selected", String(!loggingIn));
    loginForm.hidden = !loggingIn;
    signupForm.hidden = loggingIn;
  }

  function openAuth(pending = null) {
    if (pending) sessionStorage.setItem(PENDING_KEY, JSON.stringify(pending));
    lastAuthFocus = document.activeElement;
    authView.hidden = false;
    setAuthMode("login");
    const firstInput = loginForm.querySelector("input");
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
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    updateAccountLabel(session.name || "Account");
  }

  function continueAfterAuth() {
    let pending = null;
    try {
      pending = JSON.parse(sessionStorage.getItem(PENDING_KEY));
    } catch {
      pending = null;
    }

    closeAuth({ restoreFocus: false });

    if (pending?.intent === "dashboard") {
      openDashboard();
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
      const session = getCreatorSession();
      const { draftKey } = createCreatorDraft(session, templateId, null, pending?.themePreset || null);

      const url = new URL(window.location.href);
      url.searchParams.delete("action");
      url.searchParams.delete("view");
      url.searchParams.set("mode", "editor");
      url.searchParams.set("creator", session.id);
      url.searchParams.set("source", "template");
      url.searchParams.set("draftKey", draftKey);
      url.hash = "#home";
      window.location.href = url.toString();
    }

    sessionStorage.removeItem(PENDING_KEY);
  }

  function requireAuth(pending) {
    if (getCreatorSession()) {
      if (pending?.intent === "create") {
        const session = getCreatorSession();
        const templateId = pending.templateId || "our-little-world";
        const { draftKey } = createCreatorDraft(session, templateId, null, pending?.themePreset || null);
        const url = new URL(window.location.href);
        url.searchParams.delete("action");
        url.searchParams.delete("view");
        url.searchParams.set("mode", "editor");
        url.searchParams.set("creator", session.id);
        url.searchParams.set("source", "template");
        url.searchParams.set("draftKey", draftKey);
        url.hash = "#home";
        window.location.href = url.toString();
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

  function listCreatorDrafts(session) {
    const prefix = `our-little-world:draft:creator:${session.id}:`;
    const items = [];

    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (!key?.startsWith(prefix)) continue;
      try {
        items.push({ key, config: JSON.parse(localStorage.getItem(key)) });
      } catch {
        // Ignore malformed local drafts.
      }
    }

    return items;
  }

  function openDashboard() {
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
      open.textContent = "Open editor";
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
      rename.textContent = "Rename";
      rename.addEventListener("click", () => {
        const nextName = window.prompt("Rename website:", config.title || "Untitled website");
        if (!nextName || !nextName.trim()) return;
        config.title = nextName.trim();
        if (config.identity) config.identity.browserTitle = nextName.trim();
        config.metadata = { ...(config.metadata || {}), updatedAt: new Date().toISOString(), schemaVersion: 2 };
        localStorage.setItem(key, JSON.stringify(config));
        openDashboard();
      });

      const duplicate = document.createElement("button");
      duplicate.className = "editor-reset";
      duplicate.type = "button";
      duplicate.textContent = "Duplicate";
      duplicate.addEventListener("click", async () => {
        const sourceId = config.id;
        const copySource = clone(config);
        copySource.title = `${config.title || "Untitled website"} (Copy)`;
        copySource.publishing = { ...(copySource.publishing || {}), status: "draft", publishedUrl: null };
        const { websiteId, draftKey: newKey, draft } = createCreatorDraft(
          session,
          copySource.publishing?.templateId || "our-little-world",
          copySource,
        );
        if (sourceId) {
          const idMap = await duplicateWebsiteMedia(sourceId, websiteId);
          remapDuplicatedMedia(draft, idMap);
          localStorage.setItem(newKey, JSON.stringify(draft));
        }
        openDashboard();
      });

      const del = document.createElement("button");
      del.className = "editor-reset dashboard-delete";
      del.type = "button";
      del.textContent = "Delete";
      del.addEventListener("click", async () => {
        const confirmed = window.confirm(`Delete "${config.title || "Untitled website"}" and its local media? This cannot be undone.`);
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
      copyLink.textContent = "Copy link";
      copyLink.addEventListener("click", async () => {
        const { portableUrl } = buildPublishedShareUrl(config, {
          draftKey: key,
          customBaseUrl: config.publishing?.customBaseUrl || "",
        });
        try {
          await navigator.clipboard.writeText(portableUrl);
          copyLink.textContent = "Copied!";
          window.setTimeout(() => { copyLink.textContent = "Copy link"; }, 1600);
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

  loginTab.addEventListener("click", () => setAuthMode("login"));
  signupTab.addEventListener("click", () => setAuthMode("signup"));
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
    submit.disabled = true;
    submit.textContent = "Logging in…";
    authStatus.textContent = "Logging in…";
    try {
      const result = await apiRequest("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: data.get("email").toString().trim(), password: data.get("password").toString() }),
      });
      setSession({ id: result.user.id, name: result.user.username || result.user.email.split("@")[0] || "Creator" });
      authStatus.textContent = "Logged in.";
      continueAfterAuth();
    } catch (error) {
      authStatus.textContent = error.code === "INVALID_CREDENTIALS"
        ? "The email or password is incorrect."
        : error.message;
    } finally {
      submit.disabled = false;
      submit.textContent = "Log in";
    }
  });

  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const submit = signupForm.querySelector('[type="submit"]');
    const data = new FormData(signupForm);
    submit.disabled = true;
    submit.textContent = "Creating account…";
    authStatus.textContent = "Creating account…";
    try {
      const result = await apiRequest("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          username: data.get("name").toString().trim(),
          email: data.get("email").toString().trim(),
          password: data.get("password").toString(),
        }),
      });
      setSession({ id: result.user.id, name: result.user.username || "Creator" });
      authStatus.textContent = "Account created.";
      continueAfterAuth();
    } catch (error) {
      authStatus.textContent = error.code === "EMAIL_IN_USE"
        ? "An account with that email already exists."
        : error.message;
    } finally {
      submit.disabled = false;
      submit.textContent = "Create account";
    }
  });

  document.querySelector("#platform-browse").addEventListener("click", () => openPlatform({ showClose: true }));
  document.querySelector("#platform-close").addEventListener("click", closePlatform);
  document.querySelector("#create-website").addEventListener("click", () => {
    requireAuth({ intent: "create", templateId: "our-little-world" });
  });

  document.querySelector("#creator-account").addEventListener("click", () => {
    openDashboard();
  });

  document.querySelector("#dashboard-close").addEventListener("click", closeDashboard);
  document.querySelector("#dashboard-create").addEventListener("click", () => openPlatform({ showClose: true }));
  document.querySelector("#dashboard-logout").addEventListener("click", async () => {
    try {
      await apiRequest("/api/auth/logout", { method: "POST", body: "{}" });
    } catch (error) {
      authStatus.textContent = error.message;
    } finally {
      sessionStorage.removeItem(SESSION_KEY);
      updateAccountLabel("Account");
      closeDashboard();
    }
  });

  window.addEventListener("our-world:create-template", (event) => {
    requireAuth({
      intent: "create",
      templateId: event.detail?.templateId || "our-little-world",
      themePreset: event.detail?.themePreset || null,
    });
  });

  const session = getCreatorSession();
  if (session) updateAccountLabel(session.name || "Account");

  apiRequest("/api/auth/me")
    .then((result) => {
      setSession({ id: result.user.id, name: result.user.username || result.user.email.split("@")[0] || "Creator" });
    })
    .catch((error) => {
      if (error.status === 401) {
        sessionStorage.removeItem(SESSION_KEY);
        updateAccountLabel("Account");
      } else if (error.status === 503) {
        if (authStatus) authStatus.textContent = "Account server is temporarily unavailable.";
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
