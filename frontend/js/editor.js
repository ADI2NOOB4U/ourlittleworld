import {
  themePresets,
  MUSIC_SECTIONS,
  normalizeWebsiteConfig,
  validateImportedConfig,
} from "../data/content.js";
import {
  putMedia,
  putImageWithVariants,
  putHandwrittenLetterMedia,
  putVoiceNoteMedia,
  deleteMedia,
  getMediaUrl,
  getPreferredVariantId,
  pruneUnusedMediaUrls,
  buildPublishedShareUrl,
  isValidImageFile,
  isValidAudioFile,
  saveDraftToStorage,
} from "./storage.js";
import { getApiBase } from "./api-base.js";
import { previewTrack, stopPreview, setPlaylistConfig } from "./music.js";
import { renderQrToCanvas, downloadQrPng } from "./qr-code.js";
import { createAnimationsPanel } from "./editor/panels/animations.js";
import { createJustUsPanel } from "./editor/panels/just-us.js";
import { createHandwrittenLetterEditorSection, normalizeHandwrittenConfig, normalizeLoveLetterMode } from "./handwritten-letter.js";
import { normalizeBonusCornerConfig } from "./bonus-corner.js";
import {
  RELATIONSHIP_OPTIONS,
  normalizeRelationshipConfig,
  buildRelationshipSuggestions,
} from "./relationships.js";
import { createPhotoModeEditorSection, normalizePhotoModeConfig } from "./photo-mode.js";
import { createVoiceNotesEditorSection, normalizeVoiceNotesConfig } from "./voice-notes.js";
import { normalizeLanguage, t } from "./i18n.js";
import { parseMediaEmbed, renderMediaEmbed } from "./embeds.js";

const clone = (value) => JSON.parse(JSON.stringify(value));

const makeId = (prefix) => (
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? `${prefix}-${crypto.randomUUID().slice(0, 8)}`
    : `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
);

const EDITOR_GROUPS = [
  {
    label: "General",
    items: [
      { id: "identity", label: "Identity" },
      { id: "home", label: "Home" },
      { id: "story", label: "Our Story" },
      { id: "memories", label: "Memories" },
      { id: "music", label: "Music" },
      { id: "voice-notes", label: "Voice Notes" },
      { id: "letter", label: "Love Letter" },
    ],
  },
  {
    label: "Personalization",
    items: [
      { id: "dates", label: "Special Dates" },
      { id: "appearance", label: "Appearance" },
      { id: "animations", label: "Animation Studio" },
    ],
  },
  {
    label: "Interactive",
    items: [
      { id: "games", label: "Games" },
      { id: "surprises", label: "Surprises" },
      { id: "just-us", label: "Just Us" },
      { id: "bonus-corner", label: "Bonus Corner" },
    ],
  },
  {
    label: "Settings",
    items: [
      { id: "privacy", label: "Privacy" },
      { id: "settings", label: "Website" },
    ],
  },
];

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => {
    if (k === "className") node.className = v;
    else if (k === "textContent") node.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (v !== undefined && v !== null) {
      node.setAttribute(k, String(v));
    }
  });
  children.forEach((child) => {
    if (child == null) return;
    node.append(typeof child === "string" ? document.createTextNode(child) : child);
  });
  return node;
}

function makeField(labelText, inputEl, hint = "") {
  const wrap = el("div", { className: "form-field" });
  const label = el("label", { textContent: labelText });
  if (inputEl.id) label.setAttribute("for", inputEl.id);
  wrap.append(label, inputEl);
  if (hint) wrap.append(el("small", { className: "field-hint", textContent: hint }));
  return wrap;
}

function makeTextInput(id, value, placeholder = "", onInput = null) {
  const input = el("input", { id, type: "text", placeholder });
  input.value = value ?? "";
  if (onInput) input.addEventListener("input", () => onInput(input.value));
  return input;
}

function makeDateInput(id, value, onChange = null) {
  const input = el("input", { id, type: "date" });
  input.value = value ?? "";
  if (onChange) input.addEventListener("change", () => onChange(input.value));
  return input;
}

function makeTextarea(id, value, rows = 3, placeholder = "", onInput = null) {
  const ta = el("textarea", { id, rows, placeholder });
  ta.value = value ?? "";
  if (onInput) ta.addEventListener("input", () => onInput(ta.value));
  return ta;
}

function makeCheckbox(labelText, checked, onChange) {
  const input = el("input", { type: "checkbox" });
  input.checked = Boolean(checked);
  input.addEventListener("change", () => onChange(input.checked));
  return el("label", { className: "editor-check" }, [input, document.createTextNode(` ${labelText}`)]);
}

function moveItem(arr, index, delta) {
  const target = index + delta;
  if (target < 0 || target >= arr.length) return false;
  const [item] = arr.splice(index, 1);
  arr.splice(target, 0, item);
  return true;
}

export function initEditor({
  config,
  freshTemplate,
  draftKey,
  serverUpdatedAt = null,
  canEdit = false,
  onEditRequest = () => {},
  onImportAsNew = null,
  onChange = () => {},
  onSave = null,
  onPublish = null,
  onBeforeShare = null,
  onUnpublish = null,
  onPreview = null,
  onPreviewEffect = null,
}) {
  const panel = document.querySelector("#editor-panel");
  const toggle = document.querySelector("#editor-toggle");
  const closeButton = document.querySelector("#editor-close");
  const backButton = document.querySelector("#studio-back-btn");
  const bodyEl = document.querySelector("#studio-body");
  const titleEl = document.querySelector("#studio-active-title");
  const statusEl = document.querySelector("#editor-status");
  const saveBtn = document.querySelector("#studio-save-btn");
  const previewBtn = document.querySelector("#studio-preview-btn");
  const publishBtn = document.querySelector("#studio-publish-btn");

  if (!panel || !bodyEl) return;

  const VALID_SECTIONS = new Set(EDITOR_GROUPS.flatMap((g) => g.items.map((i) => i.id)));
  const urlSection = new URLSearchParams(window.location.search).get("editorSection");
  let activeSection = urlSection && VALID_SECTIONS.has(urlSection) ? urlSection : "identity";
  const sectionHistory = [activeSection];

  let lastEditorFocus = null;
  let saveTimer = null;
  let retryTimer = null;
  let retryAttempts = 0;
  let saveSeq = 0;
  let completedSeq = 0;
  let isDirty = false;
  let activeUploads = 0;
  let knownServerUpdatedAt = serverUpdatedAt || null;
  let pendingRecoveryDraft = null;
  let conflictServerWebsite = null;

  // Check for a newer local recovery copy without overwriting a newer server draft
  try {
    const rawLocal = localStorage.getItem(draftKey);
    if (rawLocal) {
      const parsedLocal = JSON.parse(rawLocal);
      const localMs = Date.parse(parsedLocal?.metadata?.updatedAt || "");
      const serverMs = Date.parse(knownServerUpdatedAt || "");
      if (Number.isFinite(localMs) && (!Number.isFinite(serverMs) || localMs > serverMs + 2000)) {
        pendingRecoveryDraft = parsedLocal;
      }
    }
  } catch {
    pendingRecoveryDraft = null;
  }

  function setStatus(text, tone = "saved") {
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.dataset.tone = tone;
  }

  async function confirmBeforeShare() {
    if (!onBeforeShare) return true;
    try {
      return await onBeforeShare();
    } catch (error) {
      setStatus(error.message || "Could not verify image expiry before sharing.", "error");
      return false;
    }
  }

  function syncBackButtonLabel() {
    if (!backButton) return;
    if (sectionHistory.length > 1) {
      const prevId = sectionHistory[sectionHistory.length - 2];
      const prevTitle = RENDERERS[prevId]?.title || "Previous";
      backButton.textContent = `← ${prevTitle}`;
      backButton.setAttribute("aria-label", `Back to ${prevTitle}`);
    } else {
      backButton.textContent = "← Back";
      backButton.setAttribute("aria-label", "Exit Creator Studio");
    }
  }

  function pushSectionUrl(sectionId, replace = false) {
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get("editorSection") === sectionId && !replace) return;
      url.searchParams.set("editorSection", sectionId);
      const fn = replace ? "replaceState" : "pushState";
      window.history[fn]({ editorSection: sectionId }, "", url.toString());
    } catch {
      // Ignore history API restrictions
    }
  }

  function goToSection(sectionId, { pushHistory = true } = {}) {
    if (!VALID_SECTIONS.has(sectionId) || sectionId === activeSection) return;
    activeSection = sectionId;
    if (pushHistory) {
      if (sectionHistory[sectionHistory.length - 1] !== sectionId) {
        sectionHistory.push(sectionId);
      }
      pushSectionUrl(sectionId, false);
    }
    renderStudio();
  }

  function showUnsavedGuard() {
    return new Promise((resolve) => {
      const backdrop = el("div", { className: "unsaved-guard-backdrop", role: "dialog", "aria-modal": "true" });
      const title = el("h3", { textContent: activeUploads > 0 ? "Upload still in progress" : "Unsaved changes" });
      const desc = el("p", {
        textContent: activeUploads > 0
          ? "A media upload is still finishing. Leaving now may interrupt it."
          : "Your latest changes have not been saved to the server yet. What would you like to do?",
      });
      const finish = (choice) => {
        backdrop.remove();
        resolve(choice);
      };
      const actions = el("div", { className: "unsaved-guard-actions" }, [
        el("button", { type: "button", className: "btn-ghost", textContent: "Leave without saving", onClick: () => finish("leave") }),
        el("button", { type: "button", className: "editor-reset", textContent: "Continue editing", onClick: () => finish("stay") }),
        el("button", { type: "button", className: "entry-button", textContent: "Save and leave", onClick: () => finish("save") }),
      ]);
      const dialog = el("div", { className: "unsaved-guard-dialog" }, [title, desc, actions]);
      backdrop.append(dialog);
      document.body.append(backdrop);
      dialog.querySelector(".entry-button")?.focus();
    });
  }

  async function confirmCanLeave() {
    if (!isDirty && activeUploads === 0) return true;
    const choice = await showUnsavedGuard();
    if (choice === "stay") return false;
    if (choice === "save") {
      const res = await persistNow("Saved");
      return Boolean(res?.ok && !res?.conflict && !res?.failed);
    }
    return true;
  }

  async function persistNow(label = "Saved", { force = false } = {}) {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    const seq = ++saveSeq;
    const snapshot = cloneConfig(config);
    const localResult = saveDraftToStorage(draftKey, snapshot);
    if (!localResult.ok) {
      setStatus(localResult.error, "error");
      return { ...localResult, failed: true };
    }
    setStatus("Saving…", "saving");
    let savedWebsite = null;
    try {
      if (onSave) {
        savedWebsite = await onSave(snapshot, {
          expectedUpdatedAt: force ? null : knownServerUpdatedAt,
          force,
        });
        if (savedWebsite?.updated_at) {
          knownServerUpdatedAt = savedWebsite.updated_at;
        }
      }
      // Ignore stale responses if a newer save has already started
      if (seq < completedSeq) return localResult;
      completedSeq = seq;
      if (seq === saveSeq) {
        isDirty = false;
        retryAttempts = 0;
        conflictServerWebsite = null;
        setStatus(savedWebsite?.localOnly ? "Saved on this device" : label, "saved");
      }
      return { ...localResult, savedWebsite };
    } catch (error) {
      if (seq < saveSeq) return localResult;
      if (error?.status === 409) {
        conflictServerWebsite = error?.payload?.website || { updated_at: null };
        setStatus("Conflict — reload needed", "error");
        renderStudio();
        return { ok: false, conflict: true, error: error.message };
      }
      const status = Number(error?.status || 0);
      const isPermanent = [400, 401, 403, 404, 413, 422].includes(status);
      if (isPermanent) {
        retryAttempts = 0;
        setStatus(error?.message ? `Save failed: ${error.message}` : `Save failed (HTTP ${status})`, "error");
        return { ok: false, failed: true, permanent: true, error: error.message || "Could not save" };
      }
      const MAX_RETRY_ATTEMPTS = 3;
      retryAttempts += 1;
      if (retryAttempts > MAX_RETRY_ATTEMPTS) {
        setStatus("Save failed — click Save to retry", "error");
        return { ok: false, failed: true, error: error.message || "Could not save" };
      }
      const delay = Math.min(15000, 2000 * Math.pow(2, Math.min(retryAttempts - 1, 3)));
      setStatus(`Save failed — retrying (${retryAttempts}/${MAX_RETRY_ATTEMPTS})…`, "error");
      retryTimer = window.setTimeout(() => {
        if (isDirty) void persistNow("Saved");
      }, delay);
      return { ok: false, failed: true, error: error.message || "Could not save" };
    }
  }

  window.addEventListener("online", () => {
    if (isDirty && !conflictServerWebsite) {
      void persistNow("Saved");
    }
  });

  window.addEventListener("beforeunload", (event) => {
    if (!isDirty && activeUploads === 0) return;
    event.preventDefault();
    event.returnValue = "";
  });

  window.addEventListener("popstate", (event) => {
    if (panel.hidden) return;
    const nextSection = event.state?.editorSection || new URLSearchParams(window.location.search).get("editorSection");
    if (nextSection && VALID_SECTIONS.has(nextSection) && nextSection !== activeSection) {
      activeSection = nextSection;
      renderStudio();
    }
  });

  function cloneConfig(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function syncPublishHeaderBtn() {
    if (!publishBtn) return;
    const isPub = config.publishing?.status === "published";
    publishBtn.textContent = isPub ? "Published" : "Publish";
    publishBtn.setAttribute("aria-pressed", String(isPub));
  }

  async function publishOnline({ copyToClipboard = true } = {}) {
    if (!(await confirmBeforeShare())) return null;
    const previousPublishing = cloneConfig(config.publishing || {});
    config.publishing = {
      ...(config.publishing || {}),
      status: "published",
      publishedAt: new Date().toISOString(),
    };
    const shareInfo = buildPublishedShareUrl(config, {
      draftKey,
      customBaseUrl: config.publishing?.customBaseUrl || "",
    });
    config.publishing.publishedUrl = shareInfo.portableUrl;
    const saved = await persistNow("Draft saved");
    if (!saved?.ok || saved?.conflict || saved?.failed) {
      config.publishing = previousPublishing;
      saveDraftToStorage(draftKey, config);
      syncPublishHeaderBtn();
      onChange();
      return null;
    }
    try {
      const published = onPublish ? await onPublish(cloneConfig(config)) : null;
      if (published?.publicUrl) {
        shareInfo.portableUrl = published.publicUrl;
        config.publishing.publishedUrl = published.publicUrl;
      }
      setStatus("Published online!", "saved");
    } catch (error) {
      config.publishing = previousPublishing;
      saveDraftToStorage(draftKey, config);
      isDirty = true;
      const restored = await persistNow("Draft restored");
      const message = restored?.failed
        ? `${error.message || "Could not publish."} The draft is saved locally; server sync will retry.`
        : error.message || "Could not publish";
      setStatus(message, "error");
      syncPublishHeaderBtn();
      onChange();
      return null;
    }
    syncPublishHeaderBtn();
    onChange();
    if (copyToClipboard && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(shareInfo.portableUrl).catch(() => {});
    }
    return shareInfo;
  }

  publishBtn?.addEventListener("click", () => {
    publishOnline({ copyToClipboard: true });
    if (activeSection !== "settings") {
      goToSection("settings");
    } else {
      renderStudio();
    }
  });

  saveBtn?.addEventListener("click", () => {
    persistNow("Draft saved");
  });

  previewBtn?.addEventListener("click", async () => {
    const ok = await confirmCanLeave();
    if (!ok) return;
    if (!onPreview) return;
    previewBtn.disabled = true;
    try {
      await onPreview(cloneConfig(config));
    } catch (error) {
      setStatus(error.message || "Could not save the draft before previewing.", "error");
    } finally {
      if (previewBtn.isConnected) previewBtn.disabled = false;
    }
  });

  backButton?.addEventListener("click", async () => {
    if (sectionHistory.length > 1) {
      sectionHistory.pop();
      const prev = sectionHistory[sectionHistory.length - 1];
      activeSection = prev;
      pushSectionUrl(prev, true);
      renderStudio();
      return;
    }
    const ok = await confirmCanLeave();
    if (!ok) return;
    closeEditor();
  });

  function scheduleUpdate({ immediateRender = true, immediateSave = false } = {}) {
    isDirty = true;
    if (immediateRender) {
      setPlaylistConfig(config.playlist, config.tracks);
      onChange();
    }
    if (immediateSave) {
      persistNow("Saved");
      return;
    }
    setStatus("Saving…", "saving");
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => {
      persistNow("Saved");
    }, 450);
  }

  function openEditor() {
    if (!panel.hidden) return;
    lastEditorFocus = document.activeElement;
    panel.hidden = false;
    document.body.classList.add("in-editor-studio");
    toggle?.setAttribute("aria-expanded", "true");
    pushSectionUrl(activeSection, true);
    renderStudio();
    closeButton?.focus();
  }

  async function closeEditor() {
    if (panel.hidden) return;
    panel.hidden = true;
    document.body.classList.remove("in-editor-studio");
    toggle?.setAttribute("aria-expanded", "false");
    if (lastEditorFocus?.focus) lastEditorFocus.focus();
    lastEditorFocus = null;
  }

  // Accessible manual save keyboard shortcut (Ctrl/Cmd+S) since visible Save Draft button was removed
  document.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s" && !panel.hidden && canEdit) {
      event.preventDefault();
      void persistNow("Saved", { force: false });
    }
  });

  toggle?.addEventListener("click", async () => {
    if (!canEdit) {
      onEditRequest();
      return;
    }
    if (panel.hidden) {
      openEditor();
    } else if (await confirmCanLeave()) {
      closeEditor();
    }
  });

  closeButton?.addEventListener("click", async () => {
    if (await confirmCanLeave()) closeEditor();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || panel.hidden) return;
    const authOpen = !document.querySelector("#auth-view")?.hidden;
    const dashboardOpen = !document.querySelector("#dashboard-view")?.hidden;
    const platformOpen = !document.querySelector("#platform-view")?.hidden;
    const lightboxOpen = !document.querySelector("#lightbox-modal")?.hidden;
    if (authOpen || dashboardOpen || platformOpen || lightboxOpen) return;
    event.preventDefault();
    closeEditor();
  });

  document.querySelector("#make-copy")?.addEventListener("click", () => {
    window.dispatchEvent(new CustomEvent("our-world:create-template", {
      detail: { templateId: freshTemplate.publishing?.slug || "our-little-world" },
    }));
  });

  function renderNav() {
    const nav = el("nav", { className: "studio-nav", "aria-label": "Editor sections" });
    EDITOR_GROUPS.forEach((group) => {
      const groupWrap = el("div", { className: "studio-nav-group" });
      groupWrap.append(el("span", { className: "studio-nav-label", textContent: group.label }));
      group.items.forEach((item) => {
        const btn = el("button", {
          type: "button",
          className: `studio-nav-btn${item.id === activeSection ? " is-active" : ""}`,
          "aria-current": item.id === activeSection ? "page" : undefined,
          textContent: item.label,
          onClick: () => {
            goToSection(item.id);
          },
        });
        groupWrap.append(btn);
      });
      nav.append(groupWrap);
    });
    return nav;
  }

  function renderIdentity() {
    const c = config;
    c.relationship = normalizeRelationshipConfig(c.relationship);
    const relSel = el("select", { id: "st-rel-type" }, RELATIONSHIP_OPTIONS.map((opt) => (
      el("option", { value: opt.id, textContent: opt.label })
    )));
    relSel.value = c.relationship.type;
    const customRelInput = makeTextInput("st-rel-custom", c.relationship.customLabel, "e.g. My Mentor, My Cousin…", (v) => {
      c.relationship.customLabel = v;
      scheduleUpdate();
    });
    const customRelWrap = makeField("Custom relationship label", customRelInput);
    customRelWrap.hidden = c.relationship.type !== "custom";
    relSel.addEventListener("change", () => {
      c.relationship = normalizeRelationshipConfig({ type: relSel.value, customLabel: customRelInput.value });
      customRelWrap.hidden = c.relationship.type !== "custom";
      scheduleUpdate();
    });
    const applyRelSuggestionsBtn = el("button", {
      type: "button",
      className: "btn-ghost",
      textContent: "Apply suggested wording for this relationship",
      onClick: () => {
        if (!window.confirm(t("editor.confirmApplyRelationship"))) return;
        const s = buildRelationshipSuggestions(c.relationship.type, c.relationship.customLabel);
        c.title = s.title;
        c.entry.eyebrow = s.entryEyebrow;
        c.entry.copy = s.entryCopy;
        c.home.eyebrow = s.homeEyebrow;
        c.home.intro = s.homeIntro;
        c.loveLetter.title = s.letterTitle;
        c.loveLetter.greeting = s.letterGreeting;
        c.loveLetter.closing = s.letterClosing;
        scheduleUpdate({ immediateSave: true });
        renderStudio();
      },
    });
    const langSel = el("select", { id: "st-default-lang" }, [
      el("option", { value: "en", textContent: "English" }),
      el("option", { value: "hi", textContent: "हिन्दी (Hindi)" }),
    ]);
    langSel.value = normalizeLanguage(c.defaultLanguage);
    langSel.addEventListener("change", () => {
      c.defaultLanguage = normalizeLanguage(langSel.value);
      scheduleUpdate();
    });
    return el("div", { className: "studio-section" }, [
      el("p", { className: "editor-section-note", textContent: "Set the core identity for this website. Empty fields fall back to clean defaults." }),
      makeField(t("editor.defaultLanguageLabel"), langSel, t("editor.defaultLanguageHint")),
      makeField("Who is this website for?", relSel, "Works for partners, best friends, parents, family, or any custom relationship."),
      customRelWrap,
      applyRelSuggestionsBtn,
      makeField("Website title", makeTextInput("st-title", c.title, "Our Little World", (v) => {
        c.title = v;
        if (!c.identity.browserTitle || c.identity.browserTitle === freshTemplate.title) c.identity.browserTitle = v;
        scheduleUpdate();
      })),
      el("details", { className: "studio-advanced" }, [
        el("summary", { textContent: "Advanced settings" }),
        makeField("Browser page title", makeTextInput("st-browser-title", c.identity.browserTitle, "Our Little World", (v) => {
          c.identity.browserTitle = v;
          scheduleUpdate();
        }), "Optional title shown in the browser tab and bookmarks."),
      ]),
      el("div", { className: "editor-grid" }, [
        makeField("Your name", makeTextInput("st-first", c.names.first, "e.g. Alex", (v) => {
          c.names.first = v;
          scheduleUpdate();
        })),
        makeField("Partner's name", makeTextInput("st-second", c.names.second, "e.g. Maya", (v) => {
          c.names.second = v;
          scheduleUpdate();
        })),
      ]),
      el("div", { className: "editor-grid" }, [
        makeField("Couple display name", makeTextInput("st-couple", c.identity.coupleName, "Alex & Maya", (v) => {
          c.identity.coupleName = v;
          scheduleUpdate();
        })),
        makeField("Optional nickname", makeTextInput("st-nick", c.identity.nickname, "e.g. My person", (v) => {
          c.identity.nickname = v;
          scheduleUpdate();
        })),
      ]),
      el("div", { className: "editor-grid" }, [
        makeField("Relationship start date", makeDateInput("st-start", c.dates.started, (v) => {
          c.dates.started = v;
          scheduleUpdate();
        })),
        makeField("Anniversary date", makeDateInput("st-anniv", c.dates.anniversary, (v) => {
          c.dates.anniversary = v;
          scheduleUpdate();
        })),
      ]),
      makeField("Welcome subtitle", makeTextInput("st-welcome-sub", c.identity.welcomeSubtitle, "Optional short line", (v) => {
        c.identity.welcomeSubtitle = v;
        scheduleUpdate();
      })),
      makeField("Website description", makeTextarea("st-desc", c.identity.description, 2, "A private corner crafted for two.", (v) => {
        c.identity.description = v;
        scheduleUpdate();
      })),
    ]);
  }

  function renderHome() {
    const h = config.home;
    const ctaSelect = el("select", { id: "st-home-cta-target" }, [
      el("option", { value: "our-story", textContent: "Our Story" }),
      el("option", { value: "memories", textContent: "Memories" }),
      el("option", { value: "game-zone", textContent: "Game Zone" }),
      el("option", { value: "surprises", textContent: "Surprises" }),
      el("option", { value: "love-letter", textContent: "Love Letter" }),
    ]);
    ctaSelect.value = h.ctaTarget || "our-story";
    ctaSelect.addEventListener("change", () => {
      h.ctaTarget = ctaSelect.value;
      scheduleUpdate();
    });

    return el("div", { className: "studio-section" }, [
      makeField("Eyebrow label", makeTextInput("st-home-eye", h.eyebrow, "Welcome home", (v) => {
        h.eyebrow = v;
        scheduleUpdate();
      })),
      makeField("Main hero heading", makeTextInput("st-home-head", h.heading, "Our Little World", (v) => {
        h.heading = v;
        scheduleUpdate();
      })),
      makeField("Hero subtitle", makeTextInput("st-home-sub", h.subtitle, "Optional subtitle", (v) => {
        h.subtitle = v;
        scheduleUpdate();
      })),
      makeField("Introductory paragraph", makeTextarea("st-home-intro", h.intro, 3, "Write a warm intro…", (v) => {
        h.intro = v;
        scheduleUpdate();
      })),
      makeField("Handwritten note", makeTextInput("st-home-note", h.handwrittenNote, "a quiet world, just for two", (v) => {
        h.handwrittenNote = v;
        scheduleUpdate();
      })),
      el("div", { className: "editor-grid" }, [
        makeField("Main button text", makeTextInput("st-home-cta", h.ctaLabel, "Explore our story", (v) => {
          h.ctaLabel = v;
          scheduleUpdate();
        })),
        makeField("Button destination", ctaSelect),
      ]),
      el("fieldset", {}, [
        el("legend", { textContent: "Relationship counter" }),
        el("small", { className: "field-hint", textContent: "Calculated from the Relationship Start Date in Identity. Hidden automatically if no date is set." }),
        makeCheckbox("Show relationship counter", h.showCounter, (v) => {
          h.showCounter = v;
          scheduleUpdate();
        }),
        el("div", { className: "editor-grid" }, [
          makeCheckbox("Years", h.counterUnits.years, (v) => { h.counterUnits.years = v; scheduleUpdate(); }),
          makeCheckbox("Months", h.counterUnits.months, (v) => { h.counterUnits.months = v; scheduleUpdate(); }),
          makeCheckbox("Days", h.counterUnits.days, (v) => { h.counterUnits.days = v; scheduleUpdate(); }),
          makeCheckbox("Total days", h.counterUnits.totalDays, (v) => { h.counterUnits.totalDays = v; scheduleUpdate(); }),
        ]),
      ]),
    ]);
  }

  function renderStory() {
    const story = config.story;
    const listWrap = el("div", { className: "studio-item-list" });

    if (!story.entries.length) {
      listWrap.append(el("div", { className: "studio-empty" }, [
        el("p", { textContent: "No timeline chapters yet. Add your first milestone below." }),
      ]));
    } else {
      story.entries.forEach((entry, index) => {
        const styleSel = el("select", { "aria-label": "Visual style" }, [
          el("option", { value: "classic", textContent: "Classic" }),
          el("option", { value: "accent", textContent: "Highlighted" }),
          el("option", { value: "minimal", textContent: "Minimal" }),
        ]);
        styleSel.value = entry.style || "classic";
        styleSel.addEventListener("change", () => {
          entry.style = styleSel.value;
          scheduleUpdate();
        });

        const photoInput = el("input", { type: "file", accept: "image/jpeg,image/png,image/webp", className: "sr-only", id: `story-photo-${entry.id}` });
        const photoStatus = el("small", { className: "field-hint", textContent: entry.photoId ? "Photo attached" : (entry.photoUrl ? "Photo URL attached" : "Optional photo") });
        photoInput.addEventListener("change", async () => {
          const file = photoInput.files?.[0];
          if (!file) return;
          const check = isValidImageFile(file);
          if (!check.valid) {
            photoStatus.textContent = check.error;
            return;
          }
          try {
            photoStatus.textContent = t("editor.processingImage");
            const saved = await putMedia(config.id, file, "image");
            entry.photoId = saved.id;
            entry.photoUrl = "";
            photoStatus.textContent = `Uploaded: ${saved.name}`;
            scheduleUpdate({ immediateSave: true });
            renderStudio();
          } catch (err) {
            photoStatus.textContent = err.message || "Could not save photo.";
          }
        });

        const card = el("div", { className: "studio-item-card" }, [
          el("div", { className: "studio-item-head" }, [
            el("strong", { textContent: entry.title || `Chapter ${index + 1}` }),
            el("div", { className: "studio-item-actions" }, [
              el("button", { type: "button", className: "mini-btn", textContent: "↑", title: "Move up", disabled: index === 0 ? "disabled" : undefined, onClick: () => { if (moveItem(story.entries, index, -1)) { story.chronological = false; scheduleUpdate({ immediateSave: true }); renderStudio(); } } }),
              el("button", { type: "button", className: "mini-btn", textContent: "↓", title: "Move down", disabled: index === story.entries.length - 1 ? "disabled" : undefined, onClick: () => { if (moveItem(story.entries, index, 1)) { story.chronological = false; scheduleUpdate({ immediateSave: true }); renderStudio(); } } }),
              el("button", { type: "button", className: "mini-btn is-danger", textContent: "Delete", onClick: async () => { if (entry.photoId) await deleteMedia(entry.photoId); story.entries.splice(index, 1); scheduleUpdate({ immediateSave: true }); renderStudio(); } }),
            ]),
          ]),
          makeField("Title", makeTextInput(`st-story-t-${entry.id}`, entry.title, "The day we met", (v) => { entry.title = v; scheduleUpdate(); })),
          el("div", { className: "editor-grid" }, [
            makeField("Date", makeDateInput(`st-story-d-${entry.id}`, entry.date, (v) => { entry.date = v; scheduleUpdate(); })),
            makeField("Style", styleSel),
          ]),
          makeField("Description", makeTextarea(`st-story-desc-${entry.id}`, entry.description, 2, "What made this moment special?", (v) => { entry.description = v; scheduleUpdate(); })),
          el("div", { className: "inline-upload-row" }, [
            el("label", { className: "editor-reset mini-upload-btn", for: `story-photo-${entry.id}`, textContent: entry.photoId ? "Replace photo" : "Attach photo" }),
            photoInput,
            entry.photoId ? el("button", { type: "button", className: "mini-btn is-danger", textContent: "Remove", onClick: async () => { await deleteMedia(entry.photoId); entry.photoId = ""; scheduleUpdate({ immediateSave: true }); renderStudio(); } }) : null,
            photoStatus,
          ]),
        ]);
        listWrap.append(card);
      });
    }

    return el("div", { className: "studio-section" }, [
      el("div", { className: "editor-grid" }, [
        makeCheckbox("Show timeline", story.enabled !== false, (v) => { story.enabled = v; scheduleUpdate(); }),
        makeCheckbox("Chronological order", story.chronological !== false, (v) => { story.chronological = v; scheduleUpdate(); }),
      ]),
      el("button", {
        type: "button",
        className: "entry-button full-width-btn",
        textContent: "+ Add timeline chapter",
        onClick: () => {
          story.entries.push({
            id: makeId("story"),
            title: "",
            date: "",
            description: "",
            photoId: "",
            photoUrl: "",
            style: "classic",
          });
          scheduleUpdate({ immediateSave: true });
          renderStudio();
        },
      }),
      listWrap,
    ]);
  }

  function renderMemories() {
    const memories = config.memories;
    const layoutSel = el("select", { id: "st-mem-layout" }, [
      el("option", { value: "grid", textContent: "Balanced Grid" }),
      el("option", { value: "editorial", textContent: "Editorial Feature" }),
      el("option", { value: "masonry", textContent: "Compact Columns" }),
    ]);
    layoutSel.value = memories.layout || "grid";
    layoutSel.addEventListener("change", () => {
      memories.layout = layoutSel.value;
      scheduleUpdate();
    });

    const uploadTip = el("small", {
      className: "field-hint",
      "data-i18n": "editor.imageExpiryWarning",
      textContent: t("editor.imageExpiryWarning"),
    });
    const uploadMsg = el("small", {
      className: "field-hint",
      "data-i18n": "editor.imageExpiryHint",
      textContent: t("editor.imageExpiryHint"),
    });
    const fileInput = el("input", {
      type: "file",
      id: "st-mem-upload",
      accept: "image/jpeg,image/png,image/webp",
      multiple: "multiple",
      className: "sr-only",
    });

    fileInput.addEventListener("change", async () => {
      const files = [...(fileInput.files || [])];
      if (!files.length) return;
      let added = 0;
      const errors = [];
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        const check = isValidImageFile(file);
        if (!check.valid) {
          errors.push(`${file.name}: ${check.error}`);
          continue;
        }
        try {
          const saved = await putImageWithVariants(config.id, file, (step) => {
            uploadMsg.textContent = `(${i + 1}/${files.length}) ${file.name}: ${step}`;
          });
          memories.items.push({
            id: makeId("mem"),
            title: file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "),
            caption: "",
            date: "",
            mediaId: saved.id,
            originalMediaId: saved.originalMediaId,
            variants: saved.variants,
            url: "",
            mimeType: saved.mimeType,
          });
          added += 1;
        } catch (err) {
          errors.push(`${file.name}: ${err.message || "Upload failed."}`);
        }
      }
      fileInput.value = "";
      if (added) scheduleUpdate({ immediateSave: true });
      uploadMsg.textContent = errors.length
        ? `Added ${added}. Errors: ${errors.join(" ")}`
        : `Uploaded and optimised ${added} image${added === 1 ? "" : "s"}.`;
      if (added) renderStudio();
    });

    const listWrap = el("div", { className: "studio-item-list" });
    if (!memories.items.length) {
      listWrap.append(el("div", { className: "studio-empty" }, [
        el("p", { textContent: "No photographs added yet. Upload your first favourite moment above." }),
      ]));
    } else {
      memories.items.forEach((item, index) => {
        const thumb = el("img", { className: "studio-thumb", alt: item.title || "Memory preview" });
        const previewId = getPreferredVariantId(item, "thumb");
        if (item.url) thumb.src = item.url;
        else if (previewId) {
          getMediaUrl(previewId).then((url) => { if (url) thumb.src = url; });
        }

        const replaceInput = el("input", {
          type: "file",
          id: `st-mem-replace-${item.id}`,
          accept: "image/jpeg,image/png,image/webp",
          className: "sr-only",
        });
        replaceInput.addEventListener("change", async () => {
          const file = replaceInput.files?.[0];
          if (!file) return;
          const check = isValidImageFile(file);
          if (!check.valid) {
            uploadMsg.textContent = `${file.name}: ${check.error}`;
            replaceInput.value = "";
            return;
          }
          try {
            const oldIds = new Set([
              item.mediaId,
              item.originalMediaId,
              item.variants?.thumb,
              item.variants?.tablet,
              item.variants?.desktop,
            ].filter(Boolean));
            const saved = await putImageWithVariants(config.id, file, (step) => {
              uploadMsg.textContent = `Replacing "${item.title || `Memory ${index + 1}`}": ${step}`;
            });
            item.mediaId = saved.id;
            item.originalMediaId = saved.originalMediaId;
            item.variants = saved.variants;
            item.url = "";
            item.mimeType = saved.mimeType;
            scheduleUpdate({ immediateSave: true });
            const newIds = new Set([saved.id, saved.originalMediaId, ...Object.values(saved.variants || {})]);
            for (const oldId of oldIds) {
              if (!newIds.has(oldId)) await deleteMedia(oldId);
            }
            uploadMsg.textContent = `Replaced and optimised: ${saved.name}`;
            renderStudio();
          } catch (err) {
            uploadMsg.textContent = err.message || "Could not replace photo.";
          } finally {
            replaceInput.value = "";
          }
        });

        const card = el("div", { className: "studio-item-card" }, [
          el("div", { className: "studio-item-head" }, [
            el("div", { className: "studio-thumb-head" }, [
              thumb,
              el("strong", { textContent: item.title || `Memory ${index + 1}` }),
            ]),
            el("div", { className: "studio-item-actions" }, [
              el("label", { className: "mini-btn", for: `st-mem-replace-${item.id}`, textContent: "Replace" }),
              replaceInput,
              el("button", { type: "button", className: "mini-btn", textContent: "↑", disabled: index === 0 ? "disabled" : undefined, onClick: () => { if (moveItem(memories.items, index, -1)) { scheduleUpdate({ immediateSave: true }); renderStudio(); } } }),
              el("button", { type: "button", className: "mini-btn", textContent: "↓", disabled: index === memories.items.length - 1 ? "disabled" : undefined, onClick: () => { if (moveItem(memories.items, index, 1)) { scheduleUpdate({ immediateSave: true }); renderStudio(); } } }),
              el("button", { type: "button", className: "mini-btn is-danger", textContent: "Delete", onClick: async () => {
                const toDelete = new Set([
                  item.mediaId,
                  item.originalMediaId,
                  item.variants?.thumb,
                  item.variants?.tablet,
                  item.variants?.desktop,
                ].filter(Boolean));
                for (const id of toDelete) await deleteMedia(id);
                memories.items.splice(index, 1);
                scheduleUpdate({ immediateSave: true });
                renderStudio();
              } }),
            ]),
          ]),
          el("div", { className: "editor-grid" }, [
            makeField("Title", makeTextInput(`st-mem-t-${item.id}`, item.title, "A favorite day", (v) => { item.title = v; scheduleUpdate(); })),
            makeField("Date", makeDateInput(`st-mem-d-${item.id}`, item.date, (v) => { item.date = v; scheduleUpdate(); })),
          ]),
          makeField("Caption", makeTextInput(`st-mem-c-${item.id}`, item.caption, "Write a short caption…", (v) => { item.caption = v; scheduleUpdate(); })),
        ]);
        listWrap.append(card);
      });
    }

    memories.photoMode = normalizePhotoModeConfig(memories.photoMode);
    const photoModeSection = createPhotoModeEditorSection({
      memories,
      websiteId: config.id || "",
      onChange: scheduleUpdate,
      uploadImage: putImageWithVariants,
      getMediaUrl,
    });

    return el("div", { className: "studio-section" }, [
      makeCheckbox("Enable Memories gallery", config.features.memories, (v) => { config.features.memories = v; scheduleUpdate(); }),
      photoModeSection,
      makeField("Gallery layout", layoutSel),
      el("div", { className: "upload-drop-area" }, [
        el("label", { className: "entry-button full-width-btn", for: "st-mem-upload", textContent: "+ Upload photos" }),
        fileInput,
        uploadTip,
        uploadMsg,
      ]),
      listWrap,
    ]);
  }

  function renderMusic() {
    const pl = config.playlist;
    const listWrap = el("div", { className: "studio-item-list" });

    if (!pl.tracks.length) {
      listWrap.append(el("div", { className: "studio-empty" }, [
        el("p", { textContent: "No tracks added yet. Add a track URL or upload your own audio file." }),
      ]));
    } else {
      pl.tracks.forEach((track, index) => {
        const audioInput = el("input", { type: "file", accept: "audio/*,.mp3,.wav,.ogg,.m4a,.aac", className: "sr-only", id: `track-audio-${track.id}` });
        const audioHint = el("small", { className: "field-hint", textContent: track.mediaId ? "Server-hosted audio file attached to this website" : "MP3, M4A, WAV, or OGG up to 25 MB, direct HTTPS audio URL, or a YouTube / Spotify link" });
        const embedPreview = el("div", { className: "studio-embed-preview" });
        if (track.src && parseMediaEmbed(track.src)) {
          renderMediaEmbed(embedPreview, track.src, { title: track.title || "Track embed preview" });
        }

        audioInput.addEventListener("change", async () => {
          const file = audioInput.files?.[0];
          if (!file) return;
          const check = isValidAudioFile(file);
          if (!check.valid) {
            audioHint.textContent = check.error;
            return;
          }
          try {
            audioHint.textContent = t("editor.uploadingAudio");
            const oldAudioId = track.mediaId;
            const saved = await putMedia(config.id, file, "audio");
            track.mediaId = saved.id;
            if (!track.title || !track.title.trim()) {
              track.title = file.name.replace(/\.[^.]+$/, "");
            }
            track.src = "";
            audioHint.textContent = `Uploaded: ${saved.name}`;
            scheduleUpdate({ immediateSave: true });
            if (oldAudioId && oldAudioId !== saved.id) await deleteMedia(oldAudioId);
            renderStudio();
          } catch (err) {
            audioHint.textContent = err.message || "Audio upload failed.";
          } finally {
            audioInput.value = "";
          }
        });

        const coverThumb = el("img", { className: "studio-thumb", alt: track.title ? `${track.title} cover artwork` : "Track cover artwork" });
        if (track.coverUrl) coverThumb.src = track.coverUrl;
        else if (track.coverMediaId) {
          getMediaUrl(track.coverMediaId).then((url) => { if (url) coverThumb.src = url; });
        } else {
          coverThumb.hidden = true;
        }
        const coverInput = el("input", { type: "file", accept: "image/jpeg,image/png,image/webp", className: "sr-only", id: `track-cover-${track.id}` });
        coverInput.addEventListener("change", async () => {
          const file = coverInput.files?.[0];
          if (!file) return;
          const check = isValidImageFile(file);
          if (!check.valid) {
            audioHint.textContent = check.error;
            coverInput.value = "";
            return;
          }
          try {
            audioHint.textContent = t("editor.uploadingCover");
            const oldCoverId = track.coverMediaId;
            const saved = await putMedia(config.id, file, "image");
            track.coverMediaId = saved.id;
            track.coverUrl = "";
            scheduleUpdate({ immediateSave: true });
            if (oldCoverId && oldCoverId !== saved.id) await deleteMedia(oldCoverId);
            renderStudio();
          } catch (err) {
            audioHint.textContent = err.message || "Cover upload failed.";
          } finally {
            coverInput.value = "";
          }
        });

        const sectionChecks = el("div", { className: "section-chip-grid" });
        MUSIC_SECTIONS.forEach((sec) => {
          const active = Array.isArray(track.sectionAssignments) && track.sectionAssignments.includes(sec.id);
          const countOnSec = pl.tracks.filter((t) => Array.isArray(t.sectionAssignments) && t.sectionAssignments.includes(sec.id)).length;
          sectionChecks.append(el("button", {
            type: "button",
            className: `chip-toggle${active ? " is-active" : ""}`,
            "aria-pressed": String(active),
            disabled: (!active && countOnSec >= 5) ? "disabled" : undefined,
            title: !active && countOnSec >= 5 ? "You've reached the 5-song limit for this page." : `${sec.label}: ${countOnSec}/5`,
            textContent: `${sec.label} (${countOnSec}/5)`,
            onClick: () => {
              if (!Array.isArray(track.sectionAssignments)) track.sectionAssignments = [];
              if (active) {
                track.sectionAssignments = track.sectionAssignments.filter((s) => s !== sec.id);
              } else {
                if (countOnSec >= 5) return;
                track.sectionAssignments.push(sec.id);
              }
              scheduleUpdate({ immediateSave: true });
              renderStudio();
            },
          }));
        });

        const isDefault = pl.defaultTrackId === track.id;
        listWrap.append(el("div", { className: "studio-item-card" }, [
          el("div", { className: "studio-item-head" }, [
            el("strong", { textContent: track.title || `Track ${index + 1}` }),
            el("div", { className: "studio-item-actions" }, [
              el("button", { type: "button", className: "mini-btn", textContent: "▶ Preview", onClick: () => previewTrack(track) }),
              el("button", { type: "button", className: "mini-btn", textContent: "↑", disabled: index === 0 ? "disabled" : undefined, onClick: () => { if (moveItem(pl.tracks, index, -1)) { scheduleUpdate({ immediateSave: true }); renderStudio(); } } }),
              el("button", { type: "button", className: "mini-btn", textContent: "↓", disabled: index === pl.tracks.length - 1 ? "disabled" : undefined, onClick: () => { if (moveItem(pl.tracks, index, 1)) { scheduleUpdate({ immediateSave: true }); renderStudio(); } } }),
              el("button", { type: "button", className: "mini-btn is-danger", textContent: "Delete", onClick: async () => { stopPreview(); if (track.mediaId) await deleteMedia(track.mediaId); if (track.coverMediaId) await deleteMedia(track.coverMediaId); pl.tracks.splice(index, 1); if (pl.defaultTrackId === track.id) pl.defaultTrackId = pl.tracks[0]?.id || ""; scheduleUpdate({ immediateSave: true }); renderStudio(); } }),
            ]),
          ]),
          el("div", { className: "editor-grid" }, [
            makeField("Track title", makeTextInput(`st-tr-t-${track.id}`, track.title, "Song title", (v) => { track.title = v; scheduleUpdate(); })),
            makeField("Artist", makeTextInput(`st-tr-a-${track.id}`, track.artist, "Artist name", (v) => { track.artist = v; scheduleUpdate(); })),
          ]),
          makeField("Audio, YouTube, or Spotify URL", makeTextInput(`st-tr-u-${track.id}`, track.src, "https://…/song.mp3, YouTube, or Spotify link", (v) => {
            track.src = v;
            if (v) track.mediaId = "";
            if (v && parseMediaEmbed(v)) renderMediaEmbed(embedPreview, v, { title: track.title || "Track embed preview" });
            else embedPreview.replaceChildren();
            scheduleUpdate();
          })),
          el("div", { className: "inline-upload-row" }, [
            coverThumb,
            el("label", { className: "editor-reset mini-upload-btn", for: `track-cover-${track.id}`, textContent: (track.coverMediaId || track.coverUrl) ? "Replace cover" : "Add cover art" }),
            coverInput,
            (track.coverMediaId || track.coverUrl) ? el("button", { type: "button", className: "mini-btn is-danger", textContent: "Remove cover", onClick: async () => { if (track.coverMediaId) await deleteMedia(track.coverMediaId); track.coverMediaId = ""; track.coverUrl = ""; scheduleUpdate({ immediateSave: true }); renderStudio(); } }) : null,
          ]),
          el("div", { className: "inline-upload-row" }, [
            el("label", { className: "editor-reset mini-upload-btn", for: `track-audio-${track.id}`, textContent: track.mediaId ? "Replace audio" : "Upload audio file" }),
            audioInput,
            makeCheckbox("Default track", isDefault, (v) => {
              pl.defaultTrackId = v ? track.id : "";
              scheduleUpdate({ immediateSave: true });
              renderStudio();
            }),
          ]),
          audioHint,
          embedPreview,
          el("div", { className: "form-field" }, [
            el("label", { textContent: "Assign to sections" }),
            sectionChecks,
          ]),
        ]));
      });
    }

    const MAX_PER_PAGE = 5;
    if (!config._editorMusicPage) config._editorMusicPage = "home";
    const selectedPageId = config._editorMusicPage;
    const assignedToPage = pl.tracks.filter(
      (t) => Array.isArray(t.sectionAssignments) && t.sectionAssignments.includes(selectedPageId)
    );
    const pageCount = assignedToPage.length;
    const pageAtLimit = pageCount >= MAX_PER_PAGE;

    const pageSel = el("select", { id: "st-music-page-select" }, MUSIC_SECTIONS.map((s) => {
      const cnt = pl.tracks.filter((t) => Array.isArray(t.sectionAssignments) && t.sectionAssignments.includes(s.id)).length;
      return el("option", { value: s.id, textContent: `${s.label} (${cnt}/${MAX_PER_PAGE})` });
    }));
    pageSel.value = selectedPageId;
    pageSel.addEventListener("change", () => {
      config._editorMusicPage = pageSel.value;
      renderStudio();
    });

    const reusableTracks = pl.tracks.filter(
      (t) => !Array.isArray(t.sectionAssignments) || !t.sectionAssignments.includes(selectedPageId)
    );
    const reuseSel = el("select", { id: "st-music-reuse-select", disabled: (pageAtLimit || !reusableTracks.length) ? "disabled" : undefined }, [
      el("option", { value: "", textContent: reusableTracks.length ? "Select an uploaded song to reuse…" : "No other songs available" }),
      ...reusableTracks.map((t) => el("option", { value: t.id, textContent: `${t.title || "Untitled track"}${t.artist ? ` — ${t.artist}` : ""}` })),
    ]);

    const pageAssignmentsList = el("div", { className: "studio-item-list" });
    if (!assignedToPage.length) {
      pageAssignmentsList.append(el("div", { className: "studio-empty" }, [
        el("p", { textContent: "No songs assigned to this page yet. Add a new track or reuse an uploaded song below." }),
      ]));
    } else {
      assignedToPage.forEach((track) => {
        pageAssignmentsList.append(el("div", { className: "inline-upload-row" }, [
          el("strong", { textContent: `${track.title || "Untitled track"}${track.artist ? ` · ${track.artist}` : ""}` }),
          el("button", {
            type: "button",
            className: "mini-btn is-danger",
            textContent: "Remove from page",
            onClick: () => {
              track.sectionAssignments = (track.sectionAssignments || []).filter((s) => s !== selectedPageId);
              scheduleUpdate({ immediateSave: true });
              renderStudio();
            },
          }),
        ]));
      });
    }

    return el("div", { className: "studio-section" }, [
      el("p", { className: "editor-section-note", textContent: "Assign up to 5 songs independently to each page. Uploaded songs can be reused across multiple pages without re-uploading." }),
      el("div", { className: "editor-grid" }, [
        makeCheckbox("Enable music", config.features.music && pl.enabled !== false, (v) => {
          config.features.music = v;
          pl.enabled = v;
          if (!v) stopPreview();
          scheduleUpdate();
        }),
        makeCheckbox("Autoplay after interaction", pl.autoplay, (v) => {
          pl.autoplay = v;
          scheduleUpdate();
        }),
      ]),
      el("fieldset", {}, [
        el("legend", { textContent: `Music on this page: ${pageCount} / ${MAX_PER_PAGE}` }),
        makeField("Select a page to manage its music", pageSel),
        pageAtLimit
          ? el("p", { className: "field-hint", textContent: "You've reached the 5-song limit for this page. Remove a song to add another." })
          : null,
        pageAssignmentsList,
        el("div", { className: "inline-upload-row" }, [
          reuseSel,
          el("button", {
            type: "button",
            className: "mini-btn",
            disabled: (pageAtLimit || !reusableTracks.length) ? "disabled" : undefined,
            textContent: "+ Assign existing song",
            onClick: () => {
              if (pageAtLimit || !reuseSel.value) return;
              const target = pl.tracks.find((t) => t.id === reuseSel.value);
              if (!target) return;
              if (!Array.isArray(target.sectionAssignments)) target.sectionAssignments = [];
              if (!target.sectionAssignments.includes(selectedPageId)) {
                target.sectionAssignments.push(selectedPageId);
                scheduleUpdate({ immediateSave: true });
                renderStudio();
              }
            },
          }),
        ]),
      ]),
      el("button", {
        type: "button",
        className: "entry-button full-width-btn",
        disabled: pageAtLimit ? "disabled" : undefined,
        textContent: pageAtLimit ? "Page limit reached (5 / 5)" : "+ Add & assign track to this page",
        onClick: () => {
          if (pageAtLimit) return;
          const newTrack = {
            id: makeId("track"),
            title: "",
            artist: "",
            src: "",
            mediaId: "",
            coverMediaId: "",
            coverUrl: "",
            sectionAssignments: [selectedPageId],
          };
          pl.tracks.push(newTrack);
          if (!pl.defaultTrackId) pl.defaultTrackId = newTrack.id;
          scheduleUpdate({ immediateSave: true });
          renderStudio();
        },
      }),
      listWrap,
    ]);
  }

  function renderLetter() {
    const l = config.loveLetter;
    l.displayMode = normalizeLoveLetterMode(l.displayMode);
    if (!l.handwritten) l.handwritten = normalizeHandwrittenConfig({});
    const countLabel = el("small", { className: "field-hint char-count", textContent: `${(l.copy || "").length} characters` });
    const bodyTa = makeTextarea("st-letter-body", l.copy, 8, "Write from the heart… Line breaks are preserved.", (v) => {
      l.copy = v;
      countLabel.textContent = `${v.length} characters`;
      scheduleUpdate();
    });

    const modeSelect = el("select", { id: "st-letter-mode" }, [
      el("option", { value: "typed", textContent: "Typed Love Letter only" }),
      el("option", { value: "handwritten", textContent: "Handwritten Letter only" }),
      el("option", { value: "both", textContent: "Both Typed & Handwritten together" }),
    ]);
    modeSelect.value = l.displayMode;
    modeSelect.addEventListener("change", () => {
      l.displayMode = normalizeLoveLetterMode(modeSelect.value);
      if (l.displayMode === "handwritten" || l.displayMode === "both") {
        l.handwritten.enabled = true;
      }
      scheduleUpdate();
    });

    const handwrittenSection = createHandwrittenLetterEditorSection({
      loveLetter: l,
      websiteId: config.id || "",
      onChange: scheduleUpdate,
      uploadLetterMedia: putHandwrittenLetterMedia,
      deleteMedia,
      getMediaUrl,
    });

    return el("div", { className: "studio-section" }, [
      makeCheckbox("Show Love Letter tab", config.features.loveLetter, (v) => { config.features.loveLetter = v; scheduleUpdate(); }),
      makeField("Letter presentation", modeSelect, "Choose whether recipients see a typed letter, your handwritten pages, or both together."),
      makeField("Letter title", makeTextInput("st-letter-title", l.title, "Love Letter", (v) => { l.title = v; scheduleUpdate(); })),
      makeField("Greeting", makeTextInput("st-letter-greet", l.greeting, "My dearest,", (v) => { l.greeting = v; scheduleUpdate(); })),
      el("div", { className: "form-field" }, [
        el("label", { for: "st-letter-body", textContent: "Letter body" }),
        bodyTa,
        countLabel,
      ]),
      el("div", { className: "editor-grid" }, [
        makeField("Closing", makeTextInput("st-letter-close", l.closing, "Always yours,", (v) => { l.closing = v; scheduleUpdate(); })),
        makeField("Signature", makeTextInput("st-letter-sig", l.signature, "Your name", (v) => { l.signature = v; scheduleUpdate(); })),
      ]),
      makeField("Handwritten postscript", makeTextInput("st-letter-note", l.handwrittenNote, "P.S. Thank you for being you.", (v) => { l.handwrittenNote = v; scheduleUpdate(); })),
      handwrittenSection,
    ]);
  }

  function renderDates() {
    const list = config.specialDates;
    const listWrap = el("div", { className: "studio-item-list" });

    if (!list.length) {
      listWrap.append(el("div", { className: "studio-empty" }, [
        el("p", { textContent: "No special dates added yet. Add anniversaries, birthdays, or milestones." }),
      ]));
    } else {
      list.forEach((ev, index) => {
        const catSel = el("select", {}, [
          el("option", { value: "anniversary", textContent: "Anniversary" }),
          el("option", { value: "meeting", textContent: "First meeting" }),
          el("option", { value: "first-date", textContent: "First date" }),
          el("option", { value: "birthday", textContent: "Birthday" }),
          el("option", { value: "trip", textContent: "Special trip" }),
          el("option", { value: "custom", textContent: "Custom" }),
        ]);
        catSel.value = ev.category || "custom";
        catSel.addEventListener("change", () => { ev.category = catSel.value; scheduleUpdate(); });

        listWrap.append(el("div", { className: "studio-item-card" }, [
          el("div", { className: "studio-item-head" }, [
            el("strong", { textContent: ev.name || `Event ${index + 1}` }),
            el("div", { className: "studio-item-actions" }, [
              el("button", { type: "button", className: "mini-btn", textContent: "↑", disabled: index === 0 ? "disabled" : undefined, onClick: () => { if (moveItem(list, index, -1)) { scheduleUpdate({ immediateSave: true }); renderStudio(); } } }),
              el("button", { type: "button", className: "mini-btn", textContent: "↓", disabled: index === list.length - 1 ? "disabled" : undefined, onClick: () => { if (moveItem(list, index, 1)) { scheduleUpdate({ immediateSave: true }); renderStudio(); } } }),
              el("button", { type: "button", className: "mini-btn is-danger", textContent: "Delete", onClick: () => { list.splice(index, 1); scheduleUpdate({ immediateSave: true }); renderStudio(); } }),
            ]),
          ]),
          el("div", { className: "editor-grid" }, [
            makeField("Event name", makeTextInput(`st-ev-n-${ev.id}`, ev.name, "Our Anniversary", (v) => { ev.name = v; scheduleUpdate(); })),
            makeField("Category", catSel),
          ]),
          makeField("Date", makeDateInput(`st-ev-d-${ev.id}`, ev.date, (v) => { ev.date = v; scheduleUpdate(); })),
          makeField("Description", makeTextInput(`st-ev-desc-${ev.id}`, ev.description, "Optional note", (v) => { ev.description = v; scheduleUpdate(); })),
          makeCheckbox("Display on website", ev.display !== false, (v) => { ev.display = v; scheduleUpdate(); }),
        ]));
      });
    }

    return el("div", { className: "studio-section" }, [
      el("button", {
        type: "button",
        className: "entry-button full-width-btn",
        textContent: "+ Add special date",
        onClick: () => {
          list.push({
            id: makeId("date"),
            name: "",
            date: "",
            category: "anniversary",
            description: "",
            display: true,
          });
          scheduleUpdate({ immediateSave: true });
          renderStudio();
        },
      }),
      listWrap,
    ]);
  }

  function renderAppearance() {
    const picker = el("div", { className: "theme-picker", role: "radiogroup", "aria-label": "Color theme" });
    const activeId = themePresets[config.appearance?.preset] ? config.appearance.preset : "deep-wine";
    Object.values(themePresets).forEach((preset) => {
      const btn = el("button", {
        type: "button",
        className: `theme-card-option${preset.id === activeId ? " is-active" : ""}`,
        "data-theme-option": preset.id,
        role: "radio",
        "aria-checked": String(preset.id === activeId),
        onClick: () => {
          config.appearance.preset = preset.id;
          config.theme.preset = preset.id;
          config.theme.blush = preset.blush;
          config.theme.burgundy = preset.burgundy;
          config.theme.cream = preset.cream;
          config.theme.gold = preset.gold;
          scheduleUpdate({ immediateSave: true });
          renderStudio();
        },
      }, [
        el("div", { className: "theme-option-info" }, [
          el("strong", { textContent: preset.name }),
          el("small", { textContent: preset.description }),
        ]),
        el("div", { className: "theme-swatches", "aria-hidden": "true" }, preset.swatches.map((hex) => {
          const d = el("span", { className: "theme-swatch" });
          d.style.backgroundColor = hex;
          return d;
        })),
      ]);
      picker.append(btn);
    });

    const fontSel = el("select", { id: "st-font" }, [
      el("option", { value: "editorial", textContent: "Editorial (Cormorant + DM Sans)" }),
      el("option", { value: "classic", textContent: "Classic Serif (Georgia + DM Sans)" }),
      el("option", { value: "modern", textContent: "Modern Clean (DM Sans)" }),
    ]);
    fontSel.value = config.appearance.fontPairing || "editorial";
    fontSel.addEventListener("change", () => { config.appearance.fontPairing = fontSel.value; scheduleUpdate(); });

    const atmoSel = el("select", { id: "st-atmo" }, [
      el("option", { value: "ambient", textContent: "Ambient Glow + Grain" }),
      el("option", { value: "minimal", textContent: "Minimal Calm" }),
      el("option", { value: "starlight", textContent: "Soft Starlight" }),
    ]);
    atmoSel.value = config.appearance.atmosphere || "ambient";
    atmoSel.addEventListener("change", () => { config.appearance.atmosphere = atmoSel.value; scheduleUpdate(); });

    const accentInput = el("input", { type: "color", id: "st-accent" });
    accentInput.value = config.theme.burgundy || themePresets[activeId].burgundy;
    accentInput.addEventListener("input", () => {
      config.theme.burgundy = accentInput.value;
      scheduleUpdate();
    });

    const secAccentInput = el("input", { type: "color", id: "st-accent-sec" });
    secAccentInput.value = config.theme.gold || themePresets[activeId].gold;
    secAccentInput.addEventListener("input", () => {
      config.theme.gold = secAccentInput.value;
      scheduleUpdate();
    });

    return el("div", { className: "studio-section" }, [
      el("p", { className: "editor-section-note", textContent: "Every theme updates navigation, cards, games, Flower Garden, Proposal, and editor together." }),
      picker,
      makeField("Typography pairing", fontSel),
      makeField("Background atmosphere", atmoSel),
      makeCheckbox("Show ornamental dividers & accents", config.appearance.showDecorations !== false, (v) => {
        config.appearance.showDecorations = v;
        scheduleUpdate();
      }),
      el("fieldset", {}, [
        el("legend", { textContent: "Fine-tune accents" }),
        el("div", { className: "editor-grid" }, [
          makeField("Primary accent", accentInput),
          makeField("Secondary accent", secAccentInput),
        ]),
      ]),
    ]);
  }

  function renderGames() {
    const mg = config.memoryGame;
    const lq = config.loveQuiz;
    const ch = config.catchHearts;
    const ug = config.unscrambleGame;

    const modeSel = el("select", { id: "st-mg-mode" }, [
      el("option", { value: "built-in", textContent: "Built-in romantic symbols" }),
      el("option", { value: "photos", textContent: "Custom photos (need 6 photos or URLs)" }),
    ]);
    modeSel.value = mg.artworkMode || "built-in";
    modeSel.addEventListener("change", () => { mg.artworkMode = modeSel.value; scheduleUpdate(); });

    if (!Array.isArray(mg.photoMediaIds)) mg.photoMediaIds = [];
    const mgUploadInput = el("input", {
      type: "file",
      id: "st-mg-upload",
      accept: "image/jpeg,image/png,image/webp",
      multiple: "multiple",
      className: "sr-only",
    });
    const mgUploadStatus = el("small", {
      className: "field-hint",
      textContent: `${mg.photoMediaIds.length}/6 uploaded photos · JPG, PNG, or WEBP`,
    });
    mgUploadInput.addEventListener("change", async () => {
      const files = [...(mgUploadInput.files || [])].slice(0, Math.max(0, 6 - mg.photoMediaIds.length));
      if (!files.length) return;
      for (const file of files) {
        const check = isValidImageFile(file);
        if (!check.valid) {
          mgUploadStatus.textContent = check.error;
          continue;
        }
        try {
          const saved = await putMedia(config.id, file, "image");
          mg.photoMediaIds.push(saved.id);
        } catch (err) {
          mgUploadStatus.textContent = err.message || "Upload failed.";
        }
      }
      mgUploadInput.value = "";
      if (mg.photoMediaIds.length >= 6) mg.artworkMode = "photos";
      scheduleUpdate({ immediateSave: true });
      renderStudio();
    });

    const mgMediaStrip = el("div", { className: "studio-item-list" });
    mg.photoMediaIds.forEach((mediaId, mIdx) => {
      const thumb = el("img", { className: "studio-thumb", alt: `Card photo ${mIdx + 1}` });
      getMediaUrl(mediaId).then((url) => { if (url) thumb.src = url; });
      mgMediaStrip.append(el("div", { className: "studio-item-head" }, [
        el("div", { className: "studio-thumb-head" }, [
          thumb,
          el("strong", { textContent: `Card pair ${mIdx + 1}` }),
        ]),
        el("button", {
          type: "button",
          className: "mini-btn is-danger",
          textContent: "Remove",
          onClick: async () => {
            await deleteMedia(mediaId);
            mg.photoMediaIds.splice(mIdx, 1);
            scheduleUpdate({ immediateSave: true });
            renderStudio();
          },
        }),
      ]));
    });

    // Love Quiz questions editor
    const quizList = el("div", { className: "studio-item-list" });
    (lq.questions || []).forEach((q, qIdx) => {
      const correctSel = el("select", { "aria-label": "Correct answer" }, [0, 1, 2, 3].map((i) => (
        el("option", { value: String(i), textContent: `Option ${i + 1}` })
      )));
      correctSel.value = String(q.correctIndex ?? 0);
      correctSel.addEventListener("change", () => { q.correctIndex = Number(correctSel.value); scheduleUpdate(); });

      const optsWrap = el("div", { className: "editor-grid" });
      for (let oIdx = 0; oIdx < 4; oIdx += 1) {
        optsWrap.append(makeField(`Option ${oIdx + 1}`, makeTextInput(`st-lq-${qIdx}-${oIdx}`, q.options?.[oIdx] || "", `Choice ${oIdx + 1}`, (v) => {
          if (!Array.isArray(q.options)) q.options = ["", "", "", ""];
          q.options[oIdx] = v;
          scheduleUpdate();
        })));
      }

      quizList.append(el("div", { className: "studio-item-card" }, [
        el("div", { className: "studio-item-head" }, [
          el("strong", { textContent: q.prompt || `Question ${qIdx + 1}` }),
          el("button", { type: "button", className: "mini-btn is-danger", textContent: "Delete", onClick: () => { lq.questions.splice(qIdx, 1); scheduleUpdate({ immediateSave: true }); renderStudio(); } }),
        ]),
        makeField("Question", makeTextInput(`st-lq-p-${qIdx}`, q.prompt, "Where did we first meet?", (v) => { q.prompt = v; scheduleUpdate(); })),
        optsWrap,
        makeField("Correct answer", correctSel),
      ]));
    });

    // Catch My Heart difficulty
    const diffSel = el("select", { id: "st-ch-diff" }, [
      el("option", { value: "gentle", textContent: "Gentle" }),
      el("option", { value: "classic", textContent: "Classic" }),
      el("option", { value: "lively", textContent: "Lively" }),
    ]);
    diffSel.value = ch.difficulty || "classic";
    diffSel.addEventListener("change", () => { ch.difficulty = diffSel.value; scheduleUpdate(); });

    const durInput = el("input", { type: "number", id: "st-ch-dur", min: "25", max: "45", step: "5" });
    durInput.value = String(ch.durationSeconds || 35);
    durInput.addEventListener("input", () => { ch.durationSeconds = Number(durInput.value) || 35; scheduleUpdate(); });

    // Unscramble words editor
    const wordList = el("div", { className: "studio-item-list" });
    (ug.words || []).forEach((w, wIdx) => {
      wordList.append(el("div", { className: "studio-item-card" }, [
        el("div", { className: "studio-item-head" }, [
          el("strong", { textContent: w.word || `Word ${wIdx + 1}` }),
          el("button", { type: "button", className: "mini-btn is-danger", textContent: "Delete", onClick: () => { ug.words.splice(wIdx, 1); scheduleUpdate({ immediateSave: true }); renderStudio(); } }),
        ]),
        makeField("Word (supports Unicode & accents)", makeTextInput(`st-ug-w-${wIdx}`, w.word, "FOREVER", (v) => { w.word = v.normalize("NFC").toLocaleUpperCase(); scheduleUpdate(); })),
        makeField("Clue / hint", makeTextInput(`st-ug-h-${wIdx}`, w.hint, "A nickname or special memory", (v) => { w.hint = v; scheduleUpdate(); })),
      ]));
    });

    return el("div", { className: "studio-section" }, [
      el("fieldset", {}, [
        el("legend", { textContent: "Memory Match" }),
        makeCheckbox("Enable Memory Match", config.features.memoryGame, (v) => { config.features.memoryGame = v; mg.enabled = v; scheduleUpdate(); }),
        makeField("Artwork mode", modeSel),
        el("div", { className: "inline-upload-row" }, [
          el("label", { className: "editor-reset mini-upload-btn", for: "st-mg-upload", textContent: "+ Upload card photos" }),
          mgUploadInput,
          mgUploadStatus,
        ]),
        mgMediaStrip,
        makeField("Or external photo URLs (one per line, up to 6)", makeTextarea("st-mg-urls", (mg.photoUrls || []).join("\n"), 2, "https://…", (v) => {
          mg.photoUrls = v.split(/\n|,/).map((s) => s.trim()).filter(Boolean).slice(0, 6);
          scheduleUpdate();
        })),
        makeField("Completion reveal message", makeTextarea("st-mg-reveal", mg.revealMessage, 2, "Every little piece found its match.", (v) => { mg.revealMessage = v; scheduleUpdate(); })),
      ]),
      el("fieldset", {}, [
        el("legend", { textContent: "The Love Quiz" }),
        makeCheckbox("Enable The Love Quiz", config.features.loveQuiz !== false, (v) => { config.features.loveQuiz = v; lq.enabled = v; scheduleUpdate(); }),
        makeField("Final success message", makeTextInput("st-lq-succ", lq.successMessage, "You really do notice all the little things.", (v) => { lq.successMessage = v; scheduleUpdate(); })),
        el("button", {
          type: "button",
          className: "editor-reset full-width-btn",
          textContent: "+ Add quiz question",
          onClick: () => {
            lq.questions.push({ id: makeId("q"), prompt: "", options: ["", "", "", ""], correctIndex: 0 });
            scheduleUpdate({ immediateSave: true });
            renderStudio();
          },
        }),
        quizList,
      ]),
      el("fieldset", {}, [
        el("legend", { textContent: "Catch My Heart" }),
        makeCheckbox("Enable Catch My Heart", config.features.catchHearts !== false, (v) => { config.features.catchHearts = v; ch.enabled = v; scheduleUpdate(); }),
        el("div", { className: "editor-grid" }, [
          makeField("Difficulty", diffSel),
          makeField("Duration (25–45s)", durInput),
        ]),
        makeField("End message", makeTextInput("st-ch-end", ch.endMessage, "You caught so many!", (v) => { ch.endMessage = v; scheduleUpdate(); })),
      ]),
      el("fieldset", {}, [
        el("legend", { textContent: "Unscramble Our Love" }),
        makeCheckbox("Enable Unscramble Our Love", config.features.unscrambleGame !== false, (v) => { config.features.unscrambleGame = v; ug.enabled = v; scheduleUpdate(); }),
        makeField("Final message", makeTextInput("st-ug-fin", ug.finalMessage, "Every word leads back to us.", (v) => { ug.finalMessage = v; scheduleUpdate(); })),
        el("button", {
          type: "button",
          className: "editor-reset full-width-btn",
          textContent: "+ Add word",
          onClick: () => {
            ug.words.push({ id: makeId("w"), word: "", hint: "" });
            scheduleUpdate({ immediateSave: true });
            renderStudio();
          },
        }),
        wordList,
      ]),
    ]);
  }

  function renderSurprises() {
    const p = config.proposal;
    const fg = config.flowerGarden;

    const flowerChecks = el("div", { className: "editor-grid" });
    Object.entries(fg.flowers).forEach(([id, flower]) => {
      const checked = !Array.isArray(fg.enabledFlowers) || fg.enabledFlowers.includes(id);
      flowerChecks.append(makeCheckbox(flower.label, checked, (isOn) => {
        const current = new Set(Array.isArray(fg.enabledFlowers) ? fg.enabledFlowers : Object.keys(fg.flowers));
        if (isOn) current.add(id);
        else if (current.size > 1) current.delete(id);
        fg.enabledFlowers = [...current];
        scheduleUpdate({ immediateSave: true });
        renderStudio();
      }));
    });

    const fgPaletteSel = el("select", { id: "st-fg-palette" }, [
      el("option", { value: "theme", textContent: "Match active theme" }),
      el("option", { value: "crimson", textContent: "Deep Crimson Rose" }),
      el("option", { value: "blush", textContent: "Soft Blush & Pearl" }),
      el("option", { value: "gold", textContent: "Sunlit Champagne Gold" }),
      el("option", { value: "lavender", textContent: "Midnight Lavender" }),
    ]);
    fgPaletteSel.value = fg.palette || "theme";
    fgPaletteSel.addEventListener("change", () => { fg.palette = fgPaletteSel.value; scheduleUpdate(); });

    const fgDefaultSel = el("select", { id: "st-fg-default" }, Object.entries(fg.flowers).map(([id, f]) => (
      el("option", { value: id, textContent: f.label })
    )));
    fgDefaultSel.value = fg.defaultFlower || "rose";
    fgDefaultSel.addEventListener("change", () => { fg.defaultFlower = fgDefaultSel.value; scheduleUpdate(); });

    return el("div", { className: "studio-section" }, [
      el("fieldset", {}, [
        el("legend", { textContent: "Flower Garden (50 Languages)" }),
        makeCheckbox("Enable Flower Garden", config.features.flowerGarden, (v) => {
          config.features.flowerGarden = v;
          fg.enabled = v;
          scheduleUpdate();
        }),
        makeCheckbox("Display 50 multilingual phrases on petals", fg.showLanguages !== false, (v) => {
          fg.showLanguages = v;
          scheduleUpdate();
        }),
        makeCheckbox("Bloom automatically on open", fg.autoBloom !== false, (v) => {
          fg.autoBloom = v;
          scheduleUpdate();
        }),
        el("div", { className: "editor-grid" }, [
          makeField("Color palette", fgPaletteSel),
          makeField("Default flower", fgDefaultSel),
        ]),
        makeField("Caption message", makeTextInput("st-fg-sub", fg.subtitle, "50 languages. One feeling.", (v) => { fg.subtitle = v; scheduleUpdate(); })),
        el("div", { className: "form-field" }, [
          el("label", { textContent: "Available flower types" }),
          flowerChecks,
        ]),
      ]),
      el("fieldset", {}, [
        el("legend", { textContent: "Rose Proposal" }),
        makeCheckbox("Enable Rose Proposal", config.features.proposal, (v) => {
          config.features.proposal = v;
          config.features.surprise = v;
          p.enabled = v;
          scheduleUpdate();
        }),
        makeField("Proposal question", makeTextInput("st-p-q", p.title, "Will you be mine?", (v) => { p.title = v; scheduleUpdate(); })),
        makeField("Supporting note", makeTextInput("st-p-copy", p.copy, "There is no rush.", (v) => { p.copy = v; scheduleUpdate(); })),
        el("div", { className: "editor-grid" }, [
          makeField("Yes label", makeTextInput("st-p-yes", p.yesLabel, "Yes", (v) => { p.yesLabel = v; scheduleUpdate(); })),
          makeField("No label", makeTextInput("st-p-no", p.noLabel, "No", (v) => { p.noLabel = v; scheduleUpdate(); })),
        ]),
        makeCheckbox("Playful runaway No button", p.runawayEnabled !== false, (v) => { p.runawayEnabled = v; scheduleUpdate(); }),
        makeCheckbox("Punch-impact animation", p.characterEnabled !== false, (v) => { p.characterEnabled = v; scheduleUpdate(); }),
        makeCheckbox("Impact particle burst", p.burstEnabled !== false, (v) => { p.burstEnabled = v; scheduleUpdate(); }),
        makeField("Dodge messages (one per line)", makeTextarea("st-p-msgs", (p.dodgeMessages || []).join("\n"), 2, "Oops!\nMissed me!", (v) => {
          p.dodgeMessages = v.split(/\n|,/).map((s) => s.trim()).filter(Boolean);
          scheduleUpdate();
        })),
        makeField("Yes acceptance message", makeTextarea("st-p-acc", p.acceptanceMessage, 2, "You made this little world brighter.", (v) => { p.acceptanceMessage = v; scheduleUpdate(); })),
        makeField("Certificate title", makeTextInput("st-p-cert", p.certificateTitle, "Certificate of Bond — 2027", (v) => { p.certificateTitle = v; scheduleUpdate(); })),
        makeField("Special message", makeTextInput("st-p-spec", p.certificateSpecialMessage, "You were the bestest part of my 2026.", (v) => { p.certificateSpecialMessage = v; scheduleUpdate(); })),
        makeField("Final message", makeTextInput("st-p-fin", p.certificateFinalMessage, "Congratulations!", (v) => { p.certificateFinalMessage = v; scheduleUpdate(); })),
        makeField("Thumbprint funny message", makeTextInput("st-p-thumb", p.thumbprintFunnyMessage, "Gawar saale, thumb lagate hain 😂", (v) => { p.thumbprintFunnyMessage = v; scheduleUpdate(); })),
        makeField("Disclaimer", makeTextInput("st-p-disc", p.certificateDisclaimer, "Legally invalid, emotionally binding 😂", (v) => { p.certificateDisclaimer = v; scheduleUpdate(); })),
      ]),
      el("fieldset", {}, [
        el("legend", { textContent: "Heart Burst & Animated Rose" }),
        makeCheckbox("Enable Heart Burst & Rose", config.features.heartRose !== false, (v) => { config.features.heartRose = v; scheduleUpdate(); }),
        makeField("Rose message", makeTextInput("st-hr-msg", config.heartRose?.message, "You were the bestest part of my 2026.", (v) => { config.heartRose.message = v; scheduleUpdate(); })),
      ]),
      el("fieldset", {}, [
        el("legend", { textContent: "Pose Recreation Camera" }),
        makeCheckbox("Enable Pose Camera", config.features.poseCamera !== false, (v) => { config.features.poseCamera = v; scheduleUpdate(); }),
        makeField("Reference photo URL", makeTextInput("st-pose-url", config.poseCamera?.referencePhotoUrl, "https://…/pose.jpg", (v) => { config.poseCamera.referencePhotoUrl = v; scheduleUpdate(); })),
      ]),
      el("fieldset", {}, [
        el("legend", { textContent: "Roblox Surprise Video (9:16 MP4)" }),
        makeCheckbox("Enable Roblox Surprise", config.features.robloxSurprise !== false, (v) => { config.features.robloxSurprise = v; scheduleUpdate(); }),
        makeField("Video URL (compressed MP4)", makeTextInput("st-rbx-url", config.robloxVideo?.src, "https://…/video.mp4", (v) => { config.robloxVideo.src = v; scheduleUpdate(); })),
        makeField("Caption", makeTextInput("st-rbx-cap", config.robloxVideo?.caption, "A funny 30-second clip", (v) => { config.robloxVideo.caption = v; scheduleUpdate(); })),
      ]),
      el("fieldset", {}, [
        el("legend", { textContent: "Little Extras" }),
        makeCheckbox("Enable Little Extras section", config.features.optionalSurprises !== false, (v) => { config.features.optionalSurprises = v; scheduleUpdate(); }),
        makeCheckbox("Virtual Hug", config.optionalSurprises?.virtualHugEnabled !== false, (v) => { config.optionalSurprises.virtualHugEnabled = v; scheduleUpdate(); }),
        makeCheckbox("Secret Scratch Card", config.optionalSurprises?.scratchCardEnabled !== false, (v) => { config.optionalSurprises.scratchCardEnabled = v; scheduleUpdate(); }),
        makeField("Scratch card message", makeTextInput("st-sc-msg", config.optionalSurprises?.scratchCardMessage, "You are my favorite home.", (v) => { config.optionalSurprises.scratchCardMessage = v; scheduleUpdate(); })),
        makeCheckbox("Random Compliments", config.optionalSurprises?.complimentsEnabled !== false, (v) => { config.optionalSurprises.complimentsEnabled = v; scheduleUpdate(); }),
        makeField(
          "Your custom reminders (one per line)",
          makeTextarea(
            "st-custom-reminders",
            Array.isArray(config.optionalSurprises?.compliments) ? config.optionalSurprises.compliments.join("\n") : "",
            4,
            "Write personal reminders saved to your website…",
            (v) => {
              config.optionalSurprises = config.optionalSurprises || {};
              config.optionalSurprises.compliments = v.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
              scheduleUpdate();
            },
          ),
          "Saved to your backend draft and available across devices. Visitors can also add private notes on their own device.",
        ),
      ]),
      el("fieldset", {}, [
        el("legend", { textContent: "Relationship Museum Rooms" }),
        makeCheckbox("Enable Relationship Museum", config.museum?.enabled !== false, (v) => { config.museum.enabled = v; scheduleUpdate(); }),
        ...(config.museum?.rooms || []).map((room) => makeField(
          room.title,
          makeTextarea(`st-mus-${room.id}`, room.content, 2, `Write what belongs in "${room.title}"…`, (v) => { room.content = v; scheduleUpdate(); }),
        )),
      ]),
    ]);
  }

  function renderPrivacy() {
    const apiBase = getApiBase();
    const shareInfo = buildPublishedShareUrl(config, {
      draftKey,
      customBaseUrl: config.publishing?.customBaseUrl || "",
    });
    const previewUrl = (config.publishing?.status === "published" && config.publishing?.publishedUrl)
      ? config.publishing.publishedUrl
      : shareInfo.portableUrl;

    let sessionPassword = "";
    const pwStatusEl = el("small", {
      className: "field-hint",
      textContent: config.password.enabled
        ? "Password protection is active (stored securely hashed on the server). Set a new secret word below to share or update it."
        : "Password protection is currently off. Anyone with your published link can open this website.",
    });

    const pwInput = el("input", {
      id: "st-en-pw",
      type: "password",
      value: "",
      placeholder: config.password.enabled ? "Enter a new secret word to replace" : "Enter a secret word",
      autocomplete: "new-password",
    });

    const togglePwBtn = el("button", {
      type: "button",
      className: "mini-btn",
      textContent: "Show",
      onClick: () => {
        const nextType = pwInput.type === "password" ? "text" : "password";
        pwInput.type = nextType;
        togglePwBtn.textContent = nextType === "password" ? "Show" : "Hide";
      },
    });

    function buildInvitation(link, secret) {
      return [
        "I made something special for you ❤️",
        "",
        "Open our little world here:",
        link || "[PREVIEW LINK]",
        "",
        "Our secret word:",
        secret || "[SECRET PASSWORD]",
        "",
        "Don't forget our little secret.",
      ].join("\n");
    }

    const inviteBox = el("textarea", {
      id: "st-share-invitation",
      rows: 8,
      value: buildInvitation(previewUrl, "[SECRET PASSWORD]"),
    });

    function syncInviteSecret(secret) {
      sessionPassword = secret;
      inviteBox.value = buildInvitation(previewUrl, secret || "[SECRET PASSWORD]");
    }

    async function updateServerPreviewPassword(enabled, password, hint) {
      const csrfRes = await fetch(`${apiBase}/api/auth/csrf`, { credentials: "include" });
      if (!csrfRes.ok) throw new Error("Security session unavailable.");
      const { csrfToken } = await csrfRes.json();
      const res = await fetch(`${apiBase}/api/websites/${encodeURIComponent(config.id)}/preview-password`, {
        method: "PUT",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({ enabled, password, hint }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.message || "Could not update preview password.");
      return data;
    }

    const generateBtn = el("button", {
      type: "button",
      className: "mini-btn",
      textContent: "Generate",
      onClick: () => {
        const words = ["velvet", "moonlight", "keepsake", "lantern", "starlight", "meadow", "petals", "autumn"];
        const w1 = words[Math.floor(Math.random() * words.length)];
        const num = Math.floor(10 + Math.random() * 89);
        const generated = `${w1}-${num}`;
        pwInput.value = generated;
        pwInput.type = "text";
        togglePwBtn.textContent = t("editor.hide");
        syncInviteSecret(generated);
      },
    });

    const savePwBtn = el("button", {
      type: "button",
      className: "entry-button",
      textContent: "Save password",
      onClick: async () => {
        const nextPw = pwInput.value.trim();
        if (!nextPw) {
          pwStatusEl.textContent = t("editor.enterSecretFirst");
          return;
        }
        try {
          pwStatusEl.textContent = t("editor.savingPassword");
          await updateServerPreviewPassword(true, nextPw, config.entry.hint || "");
          config.features.entryLock = true;
          config.password.enabled = true;
          delete config.password.placeholder;
          syncInviteSecret(nextPw);
          scheduleUpdate({ immediateSave: true });
          pwStatusEl.textContent = t("editor.passwordSaved");
        } catch (err) {
          pwStatusEl.textContent = err.message || "Could not save password.";
        }
      },
    });

    const disablePwBtn = el("button", {
      type: "button",
      className: "editor-reset",
      textContent: "Disable protection",
      onClick: async () => {
        try {
          pwStatusEl.textContent = t("editor.disablingPassword");
          await updateServerPreviewPassword(false, "", config.entry.hint || "");
          config.password.enabled = false;
          delete config.password.placeholder;
          pwInput.value = "";
          syncInviteSecret("");
          scheduleUpdate({ immediateSave: true });
          pwStatusEl.textContent = t("editor.passwordDisabled");
        } catch (err) {
          pwStatusEl.textContent = err.message || "Could not disable password protection.";
        }
      },
    });

    const copyLinkBtn = el("button", {
      type: "button",
      className: "mini-btn",
      textContent: "Copy preview link",
      onClick: async () => {
        if (!(await confirmBeforeShare())) return;
        try {
          await navigator.clipboard.writeText(previewUrl);
          copyLinkBtn.textContent = t("editor.copied");
          window.setTimeout(() => { copyLinkBtn.textContent = t("editor.copyPreviewLink"); }, 1800);
        } catch {}
      },
    });

    const copyPwBtn = el("button", {
      type: "button",
      className: "mini-btn",
      textContent: "Copy password",
      onClick: async () => {
        const val = pwInput.value.trim() || sessionPassword;
        if (!val) {
          pwStatusEl.textContent = t("editor.enterSecretToCopy");
          return;
        }
        try {
          await navigator.clipboard.writeText(val);
          copyPwBtn.textContent = t("editor.copied");
          window.setTimeout(() => { copyPwBtn.textContent = t("editor.copyPassword"); }, 1800);
        } catch {}
      },
    });

    const copyInviteBtn = el("button", {
      type: "button",
      className: "entry-button",
      textContent: "Copy invitation",
      onClick: async () => {
        if (!(await confirmBeforeShare())) return;
        try {
          await navigator.clipboard.writeText(inviteBox.value);
          copyInviteBtn.textContent = t("editor.invitationCopied");
          window.setTimeout(() => { copyInviteBtn.textContent = t("editor.copyInvitation"); }, 1800);
        } catch {}
      },
    });

    const shareInviteBtn = el("button", {
      type: "button",
      className: "editor-reset",
      textContent: "Share invitation",
      onClick: async () => {
        if (!(await confirmBeforeShare())) return;
        if (navigator.share) {
          try {
            await navigator.share({ title: config.title || "Our Little World", text: inviteBox.value });
            return;
          } catch {}
        }
        try {
          await navigator.clipboard.writeText(inviteBox.value);
          copyInviteBtn.textContent = t("editor.invitationCopied");
          window.setTimeout(() => { copyInviteBtn.textContent = t("editor.copyInvitation"); }, 1800);
        } catch {}
      },
    });

    // Build the 3-tab "Share with Her" panel: Email | Link | QR Code
    let activeShareTab = "link";
    const sharePanelWrap = el("div", { className: "share-panel-wrap" });
    const shareTabBar = el("div", { className: "share-tab-bar", role: "tablist", "aria-label": "Sharing methods" });
    const shareTabBody = el("div", { className: "share-tab-body" });

    const isPublished = config.publishing?.status === "published" && Boolean(previewUrl);
    const pubBadge = el("span", {
      className: `share-status-pill ${isPublished ? "is-published" : "is-draft"}`,
      textContent: isPublished ? "Published" : "Unpublished draft",
    });

    const recipientEmailInput = el("input", {
      id: "st-invite-email",
      type: "email",
      placeholder: t("editor.recipientEmailPlaceholder"),
      autocomplete: "email",
    });
    const includePwCheck = el("input", { type: "checkbox" });
    const includePwWrap = el("label", { className: "editor-check" }, [
      includePwCheck,
      document.createTextNode(" Include secret word in email body (less private than sending separately)"),
    ]);
    const emailStatusEl = el("small", { className: "field-hint", textContent: "" });
    const mailtoLink = el("a", {
      className: "editor-reset",
      textContent: "Open in Mail App (Fallback)",
      href: "#",
      hidden: "hidden",
    });

    const updateMailto = () => {
      const to = recipientEmailInput.value.trim();
      const bodyText = inviteBox.value;
      const subject = `${config.title || "Our Little World"} — A little world made for you`;
      mailtoLink.href = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyText)}`;
    };

    const sendEmailBtn = el("button", {
      type: "button",
      className: "entry-button",
      textContent: "Send email invitation",
      onClick: async () => {
        const to = recipientEmailInput.value.trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
          emailStatusEl.textContent = t("editor.invalidRecipientEmail");
          return;
        }
        if (!isPublished) {
          emailStatusEl.textContent = t("editor.publishFirstEmail");
          return;
        }
        if (!(await confirmBeforeShare())) return;
        sendEmailBtn.disabled = true;
        sendEmailBtn.textContent = t("editor.sending");
        emailStatusEl.textContent = "";
        try {
          const csrfRes = await fetch(`${apiBase}/api/auth/csrf`, { credentials: "include" });
          if (!csrfRes.ok) throw new Error("Security session unavailable.");
          const { csrfToken } = await csrfRes.json();
          const currentPw = pwInput.value.trim() || sessionPassword;
          const res = await fetch(`${apiBase}/api/websites/${encodeURIComponent(config.id)}/invite`, {
            method: "POST",
            credentials: "include",
            headers: {
              "Content-Type": "application/json",
              "X-CSRF-Token": csrfToken,
            },
            body: JSON.stringify({
              recipientEmail: to,
              message: inviteBox.value,
              includePasscode: Boolean(includePwCheck.checked && currentPw),
              passcode: includePwCheck.checked ? currentPw : "",
            }),
          });
          const data = await res.json().catch(() => null);
          if (data?.development) {
            emailStatusEl.textContent = data.message || "Email dev mode active. Use the mail app fallback below.";
            updateMailto();
            mailtoLink.hidden = false;
          } else if (res.ok && data?.delivered) {
            emailStatusEl.textContent = `Invitation sent to ${to}!`;
            mailtoLink.hidden = true;
          } else {
            emailStatusEl.textContent = data?.message || "Could not send email. Use the mail app fallback below.";
            updateMailto();
            mailtoLink.hidden = false;
          }
        } catch (err) {
          emailStatusEl.textContent = err.message || "Could not send email right now.";
          updateMailto();
          mailtoLink.hidden = false;
        } finally {
          sendEmailBtn.disabled = false;
          sendEmailBtn.textContent = t("editor.sendEmailInvitation");
        }
      },
    });

    const whatsappBtn = el("a", {
      className: "entry-button",
      href: `https://wa.me/?text=${encodeURIComponent(`${config.title || "Our Little World"} — I made something special for you ❤️\n${previewUrl}`)}`,
      target: "_blank",
      rel: "noopener noreferrer",
      textContent: "Share on WhatsApp",
    });
    whatsappBtn.addEventListener("click", async (event) => {
      event.preventDefault();
      if (await confirmBeforeShare()) window.open(whatsappBtn.href, "_blank", "noopener,noreferrer");
    });

    function renderShareTab() {
      shareTabBar.replaceChildren();
      [
        { id: "link", label: "Link" },
        { id: "email", label: "Email" },
        { id: "qr", label: "QR Code" },
      ].forEach((tab) => {
        const btn = el("button", {
          type: "button",
          role: "tab",
          className: `share-tab-btn${activeShareTab === tab.id ? " is-active" : ""}`,
          "aria-selected": String(activeShareTab === tab.id),
          textContent: tab.label,
          onClick: () => {
            activeShareTab = tab.id;
            renderShareTab();
          },
        });
        shareTabBar.append(btn);
      });

      shareTabBody.replaceChildren();
      if (activeShareTab === "link") {
        shareTabBody.append(
          makeField("Published recipient URL (no login needed)", el("input", { type: "text", readonly: "readonly", value: previewUrl })),
          el("div", { className: "inline-upload-row" }, [copyLinkBtn, whatsappBtn, shareInviteBtn]),
          el("small", { className: "field-hint", textContent: "The link never includes your passcode. Recipients enter it on the romantic entry gate." }),
        );
      } else if (activeShareTab === "email") {
        updateMailto();
        shareTabBody.append(
          makeField("Recipient email address", recipientEmailInput),
          makeField("Personal invitation message", inviteBox),
          includePwWrap,
          el("div", { className: "inline-upload-row" }, [sendEmailBtn, copyInviteBtn, mailtoLink]),
          emailStatusEl,
        );
      } else {
        const qrCanvas = el("canvas", { className: "share-qr-canvas", "aria-label": "QR code for published website" });
        const dlBtn = el("button", {
          type: "button",
          className: "entry-button",
          textContent: "Download Gift Card PNG",
          onClick: async () => {
            if (await confirmBeforeShare()) {
              downloadQrPng(previewUrl, `${config.publishing?.slug || "our-little-world"}-card.png`, config.title || "For Someone Special");
            }
          },
        });
        const dlPlainBtn = el("button", {
          type: "button",
          className: "editor-reset",
          textContent: "Download QR PNG",
          onClick: async () => {
            if (!(await confirmBeforeShare())) return;
            const a = document.createElement("a");
            a.download = `${config.publishing?.slug || "our-little-world"}-qr.png`;
            a.href = qrCanvas.toDataURL("image/png");
            a.click();
          },
        });
        const qrWrap = el("div", { className: "share-qr-wrap" }, [qrCanvas]);
        shareTabBody.append(
          qrWrap,
          el("div", { className: "inline-upload-row" }, [dlBtn, dlPlainBtn, copyLinkBtn]),
          el("small", { className: "field-hint", textContent: "Encodes only the published website URL — never your passcode. Works as long as your site stays published." }),
        );
        requestAnimationFrame(() => {
          renderQrToCanvas(qrCanvas, previewUrl, { size: 220, showHeart: true });
        });
      }
    }

    sharePanelWrap.append(shareTabBar, shareTabBody);
    renderShareTab();

    return el("div", { className: "studio-section" }, [
      el("fieldset", {}, [
        el("legend", { textContent: "Share with Her" }),
        el("div", { className: "inline-upload-row" }, [
          pubBadge,
          el("a", {
            className: "editor-reset",
            href: previewUrl,
            target: "_blank",
            rel: "noopener noreferrer",
            textContent: "Preview website",
          }),
        ]),
        sharePanelWrap,
      ]),
      el("fieldset", {}, [
        el("legend", { textContent: "Secret Word / Passcode Protection" }),
        pwStatusEl,
        el("div", { className: "form-field" }, [
          el("label", { for: "st-en-pw", textContent: "Secret word" }),
          el("div", { className: "inline-upload-row" }, [pwInput, togglePwBtn, generateBtn, copyPwBtn]),
        ]),
        el("div", { className: "inline-upload-row" }, [savePwBtn, disablePwBtn]),
      ]),
      el("fieldset", {}, [
        el("legend", { textContent: "Guest Access Passcode" }),
        (() => {
          const ga = config.guestAccess || { enabled: false, code: "" };
          const guestStatus = el("small", {
            className: "field-hint",
            textContent: ga.enabled && ga.code
              ? `Guest access is ON. Current guest code: ${ga.code}. Anyone who can open the entry page can see this guest passcode — keep your personal passcode private above.`
              : "Guest access is OFF. Only someone with your personal passcode can unlock this website.",
          });
          const guestToggle = el("input", { type: "checkbox" });
          guestToggle.checked = Boolean(ga.enabled);
          const guestCodeReadout = el("input", {
            type: "text",
            readonly: "readonly",
            value: ga.enabled && ga.code ? ga.code : "(disabled; previous code invalid)",
            "aria-label": "Current guest passcode",
          });

          async function updateGuestAccess(enabled, regenerate = false, showToVisitors = undefined) {
            try {
              guestStatus.textContent = t("editor.updatingGuestAccess");
              const csrfRes = await fetch(`${apiBase}/api/auth/csrf`, { credentials: "include" });
              if (!csrfRes.ok) throw new Error("Security session unavailable.");
              const { csrfToken } = await csrfRes.json();
              const res = await fetch(`${apiBase}/api/websites/${encodeURIComponent(config.id)}/guest-access`, {
                method: "PUT",
                credentials: "include",
                headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
                body: JSON.stringify({ enabled, regenerate, ...(showToVisitors !== undefined ? { showToVisitors } : {}) }),
              });
              const data = await res.json().catch(() => null);
              if (!res.ok) throw new Error(data?.message || "Could not update guest access.");
              config.guestAccess = data.guestAccess;
              guestToggle.checked = Boolean(data.guestAccess.enabled);
              guestCodeReadout.value = data.guestAccess.enabled
                ? data.guestAccess.code || "(enable to generate)"
                : "(disabled; previous code invalid)";
              guestStatus.textContent = data.guestAccess.enabled
                ? `Guest access is ON. Current guest code: ${data.guestAccess.code}. Anyone who opens the entry page can see this code.`
                : "Guest access is OFF. Previous guest codes no longer work.";
              onChange();
            } catch (err) {
              guestToggle.checked = Boolean(config.guestAccess?.enabled);
              guestStatus.textContent = err.message || "Could not update guest access.";
            }
          }

          guestToggle.addEventListener("change", () => {
            if (guestToggle.checked) {
              const confirmed = window.confirm(
                "Anyone visiting this website can see the displayed passcode. This makes the passcode non-secret. Do not use this option for confidential or private content.",
              );
              if (!confirmed) {
                guestToggle.checked = false;
                return;
              }
            }
            void updateGuestAccess(guestToggle.checked, false, guestToggle.checked);
          });

          const regenBtn = el("button", {
            type: "button",
            className: "editor-reset",
            textContent: "Regenerate guest code",
            onClick: () => void updateGuestAccess(true, true),
          });

          return el("div", { className: "studio-guest-access-wrap" }, [
            el("label", { className: "editor-check" }, [
              guestToggle,
              document.createTextNode(" Show guest passcode to visitors"),
            ]),
            makeField("Guest passcode (displayed on entry page)", guestCodeReadout),
            el("div", { className: "inline-upload-row" }, [regenBtn]),
            guestStatus,
          ]);
        })(),
      ]),
      el("fieldset", {}, [
        el("legend", { textContent: "Recipient entry gate" }),
        makeCheckbox("Enable welcome entry screen", config.features.entryLock, (v) => { config.features.entryLock = v; scheduleUpdate(); }),
        makeCheckbox("Show discreet 'Made with Our Little World' attribution", config.privacy?.showAttribution !== false, (v) => {
          config.privacy.showAttribution = v;
          scheduleUpdate();
        }),
      ]),
      makeField("Welcome heading", makeTextInput("st-en-title", config.entry.title, "Our Little World", (v) => { config.entry.title = v; scheduleUpdate(); })),
      makeField("Welcome text", makeTextInput("st-en-copy", config.entry.copy, "Somewhere only the two of us know.", (v) => { config.entry.copy = v; scheduleUpdate(); })),
      makeField("Optional password hint", makeTextInput("st-en-hint", config.entry.hint, "Where we met…", (v) => { config.entry.hint = v; scheduleUpdate(); })),
      makeField("Incorrect-entry message", makeTextInput("st-en-err", config.password.wrongMessage, "Try again…", (v) => { config.password.wrongMessage = v; scheduleUpdate(); })),
    ]);
  }

  function resetCurrentSection() {
    const fresh = normalizeWebsiteConfig(freshTemplate);
    if (!window.confirm(t("editor.confirmResetSection", { section: activeSection }))) return;
    switch (activeSection) {
      case "identity":
        config.title = fresh.title;
        config.identity = fresh.identity;
        config.names = fresh.names;
        config.dates = fresh.dates;
        break;
      case "home":
        config.home = fresh.home;
        break;
      case "story":
        config.story = fresh.story;
        break;
      case "memories":
        config.memories = fresh.memories;
        break;
      case "music":
        config.playlist = fresh.playlist;
        break;
      case "letter":
        config.loveLetter = fresh.loveLetter;
        break;
      case "dates":
        config.specialDates = fresh.specialDates;
        break;
      case "appearance":
        config.appearance = fresh.appearance;
        config.theme = fresh.theme;
        break;
      case "games":
        config.memoryGame = fresh.memoryGame;
        config.loveQuiz = fresh.loveQuiz;
        config.catchHearts = fresh.catchHearts;
        config.unscrambleGame = fresh.unscrambleGame;
        config.features.memoryGame = fresh.features.memoryGame;
        config.features.loveQuiz = fresh.features.loveQuiz;
        config.features.catchHearts = fresh.features.catchHearts;
        config.features.unscrambleGame = fresh.features.unscrambleGame;
        break;
      case "surprises":
        config.flowerGarden = fresh.flowerGarden;
        config.proposal = fresh.proposal;
        config.features.flowerGarden = fresh.features.flowerGarden;
        config.features.proposal = fresh.features.proposal;
        break;
      case "privacy":
        config.entry = fresh.entry;
        config.password = fresh.password;
        config.features.entryLock = fresh.features.entryLock;
        break;
      default:
        break;
    }
    scheduleUpdate({ immediateSave: true });
    pruneUnusedMediaUrls(config);
    renderStudio();
  }

  function renderSettings() {
    const importInput = el("input", { type: "file", id: "st-import-json", accept: "application/json,.json", className: "sr-only" });
    const importMsg = el("small", { className: "field-hint", textContent: "Note: JSON exports include website configuration only. Uploaded photos and audio files are stored server-side with the private website." });

    importInput.addEventListener("change", async () => {
      const file = importInput.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const validation = validateImportedConfig(parsed);
        if (!validation.valid) {
          importMsg.textContent = `Import rejected: ${validation.errors.join(" ")}`;
          return;
        }
        const asNew = onImportAsNew && window.confirm(t("editor.confirmImportAsNew"));
        if (asNew) {
          const created = onImportAsNew(validation.config);
          if (created?.draftKey) {
            const url = new URL(window.location.href);
            url.searchParams.set("draftKey", created.draftKey);
            window.location.href = url.toString();
            return;
          }
        }
        if (!window.confirm(t("editor.confirmImportReplace"))) return;
        const keepId = config.id;
        Object.keys(config).forEach((k) => delete config[k]);
        Object.assign(config, validation.config);
        config.id = keepId;
        scheduleUpdate({ immediateSave: true });
        renderStudio();
        importMsg.textContent = t("editor.importSuccess");
      } catch {
        importMsg.textContent = t("editor.importInvalidJson");
      } finally {
        importInput.value = "";
      }
    });

    const isPublished = config.publishing?.status === "published";
    const shareInfo = buildPublishedShareUrl(config, {
      draftKey,
      customBaseUrl: config.publishing?.customBaseUrl || "",
    });
    if (isPublished && config.publishing?.publishedUrl) {
      shareInfo.portableUrl = config.publishing.publishedUrl;
    }

    const urlOutput = el("input", {
      id: "st-pub-share-url",
      type: "text",
      readonly: "readonly",
      value: shareInfo.portableUrl,
    });

    const pubUrlMsg = el("small", {
      className: "field-hint",
      textContent: isPublished
        ? (shareInfo.isLocalHost
          ? "Published state active! Running on local server—deploy this folder to Netlify, Vercel, or GitHub Pages to share online."
          : "Published online! Share the portable link below with your partner.")
        : "Currently a private draft. Click Publish online to activate your live shareable link.",
    });

    const mediaNotice = shareInfo.hasLocalOnlyMedia
      ? el("small", {
        className: "field-hint",
        textContent: "Uploaded photos and audio are stored server-side and remain private until their website is published.",
      })
      : null;

    return el("div", { className: "studio-section" }, [
      el("fieldset", {}, [
        el("legend", { textContent: "Publish Online & Share Link" }),
        el("div", { className: "studio-item-head" }, [
          el("span", {
            className: `dashboard-badge${isPublished ? " is-published" : ""}`,
            textContent: isPublished ? "Status: Published online" : "Status: Private draft",
          }),
          el("button", {
            type: "button",
            className: isPublished ? "editor-reset" : "entry-button",
            textContent: isPublished ? "Revert to draft" : "Publish online",
            onClick: () => {
              if (isPublished) {
                config.publishing.status = "draft";
                persistNow("Reverted to draft");
                if (onUnpublish) onUnpublish().catch((error) => setStatus(error.message || "Could not unpublish", "error"));
                syncPublishHeaderBtn();
                renderStudio();
              } else {
                publishOnline({ copyToClipboard: true });
                renderStudio();
              }
            },
          }),
        ]),
        makeField("Shareable published URL", urlOutput),
        el("div", { className: "editor-grid" }, [
          el("button", {
            type: "button",
            className: "editor-reset",
            textContent: "Copy shareable link",
            onClick: async () => {
              const latest = buildPublishedShareUrl(config, {
                draftKey,
                customBaseUrl: config.publishing?.customBaseUrl || "",
              });
              urlOutput.value = isPublished && config.publishing?.publishedUrl
                ? config.publishing.publishedUrl
                : latest.portableUrl;
              try {
                await navigator.clipboard.writeText(latest.portableUrl);
                setStatus("Share link copied!", "saved");
              } catch {
                urlOutput.select();
                setStatus("Copy link from box", "saved");
              }
            },
          }),
          el("button", {
            type: "button",
            className: "entry-button",
            textContent: "Open live site",
            onClick: () => {
              const latest = publishOnline({ copyToClipboard: false });
              const liveUrl = config.publishing?.publishedUrl || latest.localLiveUrl;
              window.open(liveUrl, "_blank", "noopener") || (window.location.href = liveUrl);
            },
          }),
        ]),
        makeField(
          "Custom hosted domain (optional)",
          makeTextInput("st-pub-url", config.publishing?.customBaseUrl || "", "https://your-site.netlify.app", (v) => {
            config.publishing.customBaseUrl = v.trim();
            const updated = buildPublishedShareUrl(config, {
              draftKey,
              customBaseUrl: config.publishing.customBaseUrl,
            });
            urlOutput.value = updated.portableUrl;
            config.publishing.publishedUrl = updated.portableUrl;
            scheduleUpdate();
          }),
          "Used as the link prefix when sharing a locally built site onto a public host.",
        ),
        pubUrlMsg,
        mediaNotice,
      ]),
      el("div", { className: "editor-grid" }, [
        el("button", { type: "button", className: "entry-button", textContent: "Save now", onClick: () => persistNow("Saved") }),
        el("button", { type: "button", className: "editor-reset", textContent: "Reset section", onClick: resetCurrentSection }),
      ]),
      el("fieldset", {}, [
        el("legend", { textContent: "Export & Import JSON" }),
        el("div", { className: "editor-grid" }, [
          el("button", {
            type: "button",
            className: "editor-reset",
            textContent: "Export JSON",
            onClick: () => {
              const payload = JSON.stringify(config, null, 2);
              const blob = new Blob([payload], { type: "application/json" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              const safeName = (config.title || "our-little-world").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "website";
              a.href = url;
              a.download = `${safeName}.json`;
              a.click();
              URL.revokeObjectURL(url);
              setStatus("Exported JSON", "saved");
            },
          }),
          el("label", { className: "editor-reset mini-upload-btn", for: "st-import-json", textContent: "Import JSON" }),
        ]),
        importInput,
        importMsg,
      ]),
      el("fieldset", {}, [
        el("legend", { textContent: "Danger zone" }),
        el("button", {
          type: "button",
          className: "editor-reset dashboard-delete full-width-btn",
          textContent: "Reset entire website to template",
          onClick: () => {
            if (!window.confirm(t("editor.confirmResetAll"))) return;
            const keepId = config.id;
            const fresh = normalizeWebsiteConfig(freshTemplate);
            fresh.id = keepId;
            Object.keys(config).forEach((k) => delete config[k]);
            Object.assign(config, fresh);
            scheduleUpdate({ immediateSave: true });
            renderStudio();
          },
        }),
      ]),
    ]);
  }

  const renderAnimations = createAnimationsPanel({
    config,
    el,
    makeField,
    scheduleUpdate,
    renderStudio: () => renderStudio(),
    onPreviewEffect,
  });

  let activeVoiceNotesEl = null;
  function renderVoiceNotes() {
    if (typeof activeVoiceNotesEl?.cleanup === "function") {
      activeVoiceNotesEl.cleanup();
      activeVoiceNotesEl = null;
    }
    config.voiceNotes = normalizeVoiceNotesConfig(config.voiceNotes);
    const vn = config.voiceNotes;
    const section = createVoiceNotesEditorSection({
      voiceNotes: vn,
      relationshipGroup: config.relationship?.group || "custom",
      websiteId: config.id || "",
      onChange: scheduleUpdate,
      uploadVoiceNote: putVoiceNoteMedia,
      deleteMedia,
      getMediaUrl,
    });
    activeVoiceNotesEl = section;
    return el("div", { className: "studio-section" }, [
      makeCheckbox(
        "Show Voice Notes section",
        Boolean(config.features.voiceNotes && vn.enabled),
        (v) => {
          config.features.voiceNotes = v;
          vn.enabled = v;
          scheduleUpdate();
        },
      ),
      makeField("Section title", makeTextInput("st-vn-title", vn.title, "Voice Notes", (v) => { vn.title = v; scheduleUpdate(); })),
      makeField("Subtitle", makeTextInput("st-vn-subtitle", vn.subtitle, "Some memories deserve to be heard, not just remembered.", (v) => { vn.subtitle = v; scheduleUpdate(); })),
      section,
    ]);
  }

  function renderBonusCorner() {
    config.bonusCorner = normalizeBonusCornerConfig(config.bonusCorner);
    const bc = config.bonusCorner;
    return el("div", { className: "studio-section" }, [
      makeCheckbox(
        "Enable Long-Distance Bonus Corner (Still Together, Miles Apart)",
        Boolean(config.features.bonusCorner && bc.enabled),
        (v) => {
          config.features.bonusCorner = v;
          bc.enabled = v;
          scheduleUpdate();
        },
      ),
      el("p", {
        className: "field-hint",
        textContent: "Adds an optional section under Surprises featuring online games, 50 questions, 30 virtual dates, movie night picks, and a couple activity generator.",
      }),
      makeField("Section title", makeTextInput("st-bc-title", bc.title, "Still Together, Miles Apart", (v) => { bc.title = v; scheduleUpdate(); })),
      makeField("Subtitle", makeTextInput("st-bc-subtitle", bc.subtitle, "Little activities, shared adventures and movie nights for two.", (v) => { bc.subtitle = v; scheduleUpdate(); })),
    ]);
  }

  const renderJustUs = createJustUsPanel({
    config,
    el,
    makeField,
    makeTextInput,
    makeTextarea,
    makeCheckbox,
    scheduleUpdate,
    renderStudio: () => renderStudio(),
  });

  const RENDERERS = {
    identity: { title: "Website Identity", render: renderIdentity },
    home: { title: "Home Page", render: renderHome },
    story: { title: "Our Story Timeline", render: renderStory },
    memories: { title: "Memories Gallery", render: renderMemories },
    music: { title: "Music & Playlist", render: renderMusic },
    letter: { title: "Love Letter", render: renderLetter },
    dates: { title: "Special Dates", render: renderDates },
    appearance: { title: "Appearance & Themes", render: renderAppearance },
    animations: { title: "Animation Studio", render: renderAnimations },
    games: { title: "Games", render: renderGames },
    surprises: { title: "Surprises", render: renderSurprises },
    "just-us": { title: "Just Us", render: renderJustUs },
    "bonus-corner": { title: "Long-Distance Bonus Corner", render: renderBonusCorner },
    "voice-notes": { title: "Voice Notes", render: renderVoiceNotes },
    privacy: { title: "Privacy & Entry Gate", render: renderPrivacy },
    settings: { title: "Website Settings", render: renderSettings },
  };

  function renderStatusBanners() {
    const nodes = [];
    if (pendingRecoveryDraft) {
      const banner = el("div", { className: "studio-recovery-banner", role: "status" }, [
        el("span", { textContent: "A newer local recovery draft was found on this device." }),
        el("div", { className: "studio-recovery-actions" }, [
          el("button", {
            type: "button",
            className: "entry-button",
            textContent: "Restore local copy",
            onClick: () => {
              const keepId = config.id;
              const restored = normalizeWebsiteConfig(pendingRecoveryDraft);
              restored.id = keepId;
              Object.keys(config).forEach((k) => delete config[k]);
              Object.assign(config, restored);
              pendingRecoveryDraft = null;
              scheduleUpdate({ immediateSave: true });
              renderStudio();
            },
          }),
          el("button", {
            type: "button",
            className: "btn-ghost",
            textContent: "Discard",
            onClick: () => {
              pendingRecoveryDraft = null;
              saveDraftToStorage(draftKey, config);
              renderStudio();
            },
          }),
        ]),
      ]);
      nodes.push(banner);
    }
    if (conflictServerWebsite) {
      const conflictBanner = el("div", { className: "studio-recovery-banner", role: "alert" }, [
        el("span", { textContent: "This draft was updated in another tab or session." }),
        el("div", { className: "studio-recovery-actions" }, [
          el("button", {
            type: "button",
            className: "entry-button",
            textContent: "Reload latest",
            onClick: () => window.location.reload(),
          }),
          el("button", {
            type: "button",
            className: "btn-ghost",
            textContent: "Overwrite with mine",
            onClick: () => {
              conflictServerWebsite = null;
              void persistNow("Saved", { force: true });
              renderStudio();
            },
          }),
        ]),
      ]);
      nodes.push(conflictBanner);
    }
    return nodes;
  }

  function renderStudio() {
    syncPublishHeaderBtn();
    syncBackButtonLabel();
    const prevContent = bodyEl.querySelector(".studio-content");
    const prevNav = bodyEl.querySelector(".studio-nav");
    const prevScrollTop = prevContent ? prevContent.scrollTop : 0;
    const prevNavScrollTop = prevNav ? prevNav.scrollTop : 0;
    const prevNavScrollLeft = prevNav ? prevNav.scrollLeft : 0;

    const active = RENDERERS[activeSection] || RENDERERS.identity;
    if (titleEl) titleEl.textContent = active.title;
    const nav = renderNav();
    const content = el("div", { className: "studio-content" }, [...renderStatusBanners(), active.render()]);
    bodyEl.replaceChildren(nav, content);

    if (prevScrollTop > 0) content.scrollTop = prevScrollTop;
    if (prevNavScrollTop > 0) nav.scrollTop = prevNavScrollTop;
    if (prevNavScrollLeft > 0) nav.scrollLeft = prevNavScrollLeft;
  }

  renderStudio();

  const modeEditor = new URLSearchParams(window.location.search).get("mode") === "editor";
  if (modeEditor && canEdit) openEditor();
}
