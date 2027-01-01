import {
  themePresets,
  demoWebsite,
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
import { pauseMusicForEmbed, previewTrack, stopPreview, setPlaylistConfig } from "./music.js";
import { renderQrToCanvas, downloadQrPng, getQrByteLength, QR_MAX_BYTES } from "./qr-code.js?v=2";
import { createAnimationsPanel } from "./editor/panels/animations.js";
import { createJustUsPanel } from "./editor/panels/just-us.js";
import { createHandwrittenLetterEditorSection, normalizeHandwrittenConfig, normalizeLoveLetterMode } from "./handwritten-letter.js";
import { normalizeBonusCornerConfig } from "./bonus-corner.js";
import { createNatureEditorSection } from "./nature-editor.js";
import {
  RELATIONSHIP_OPTIONS,
  normalizeRelationshipConfig,
  buildRelationshipSuggestions,
} from "./relationships.js";
import { createPhotoModeEditorSection, normalizePhotoModeConfig } from "./photo-mode.js";
import { createVoiceNotesEditorSection, normalizeVoiceNotesConfig } from "./voice-notes.js";
import { getLanguage, normalizeLanguage, t } from "./i18n.js";
import { getNatureDemoItems } from "../data/nature-demo.js";
import { getParentStoryChapters } from "../data/parents-demo.js";
import { parseMediaEmbed, renderMediaEmbed } from "./embeds.js";
import { attachTabPillGlide, withButtonProgress } from "./cinematic-effects.js";
import { createReferencePhotoEditor } from "./reference-photo.js";
import {
  clone,
  makeId,
  EDITOR_GROUPS,
  EDITOR_GROUP_KEYS,
  EDITOR_TAB_KEYS,
  el,
  makeField,
  makeTextInput,
  makeDateInput,
  makeTextarea,
  makeCheckbox,
  makeEditorFolder,
  moveItem,
} from "./editor/dom.js";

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
  let memoryUploadStatus = "";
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
      const prevTitle = t(`editor.tabs.${EDITOR_TAB_KEYS[prevId]}`) || RENDERERS[prevId]?.title || "Previous";
      backButton.textContent = t("editor.backToSection", { section: prevTitle });
      backButton.setAttribute("aria-label", t("editor.backToSectionAria", { section: prevTitle }));
    } else {
      backButton.textContent = t("editor.back");
      backButton.setAttribute("aria-label", t("editor.exit"));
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
      const title = el("h3", { textContent: t(activeUploads > 0 ? "editor.ui.uploadDialog" : "editor.ui.unsavedDialog") });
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
        el("button", { type: "button", className: "btn-ghost", textContent: t("editor.ui.leaveWithoutSaving"), onClick: () => finish("leave") }),
        el("button", { type: "button", className: "editor-reset", textContent: t("editor.ui.continueEditing"), onClick: () => finish("stay") }),
        el("button", { type: "button", className: "entry-button", textContent: t("editor.ui.saveAndLeave"), onClick: () => finish("save") }),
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
    publishBtn.textContent = t(isPub ? "dashboard.published" : "editor.publish");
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
      if (published?.slug) {
        config.publishing.slug = published.slug;
      }
      if (published?.publicUrl) {
        shareInfo.portableUrl = published.publicUrl;
        config.publishing.publishedUrl = published.publicUrl;
        await persistNow("Draft saved").catch(() => {});
      }
      setStatus(t("editor.settingsUi.publishedOnline"), "saved");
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

  publishBtn?.addEventListener("click", async () => {
    await withButtonProgress(publishBtn, async (setProgress) => {
      setProgress(0.4);
      await publishOnline({ copyToClipboard: true });
      setProgress(0.95);
    }).catch(() => {});
    if (activeSection !== "settings") {
      goToSection("settings");
    } else {
      renderStudio();
    }
  });

  saveBtn?.addEventListener("click", async () => {
    await withButtonProgress(saveBtn, async (setProgress) => {
      setProgress(0.5);
      await persistNow("Draft saved");
    }).catch(() => {});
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

  const TAB_ICON_PATHS = {
    identity: '<circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/>',
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"/>',
    story: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    memories: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 16-5-5L6 20"/>',
    music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    "voice-notes": '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/><path d="M9 21h6"/>',
    letter: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    dates: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    appearance: '<circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r="1.2"/><circle cx="14.5" cy="9.5" r="1.2"/><circle cx="16" cy="14" r="1.2"/><path d="M12 16a2 2 0 0 1-2-2"/>',
    animations: '<path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="m19 16 .9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9L19 16z"/>',
    games: '<rect x="2" y="6" width="20" height="12" rx="4"/><path d="M6 12h4M8 10v4"/><circle cx="15.5" cy="11" r="1"/><circle cx="18" cy="13.5" r="1"/>',
    surprises: '<path d="M20 12v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8"/><rect x="2" y="7" width="20" height="5" rx="1"/><path d="M12 22V7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7Z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7Z"/>',
    "just-us": '<path d="M19.5 12.6 12 20l-7.5-7.4a5 5 0 0 1 7.1-7.1L12 6l.4-.5a5 5 0 0 1 7.1 7.1z"/>',
    "bonus-corner": '<polygon points="12 2 15.1 8.3 22 9.3 17 14.1 18.2 21 12 17.7 5.8 21 7 14.1 2 9.3 8.9 8.3 12 2"/>',
    privacy: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.02 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  };

  function makeTabIcon(sectionId) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.7");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.classList.add("studio-nav-icon");
    svg.innerHTML = TAB_ICON_PATHS[sectionId] || "";
    return svg;
  }

  function renderNav() {
    const nav = el("nav", { className: "studio-nav", "aria-label": t("editor.editorSections") });
    EDITOR_GROUPS.forEach((group) => {
      const groupWrap = el("div", { className: "studio-nav-group" });
      groupWrap.append(el("span", {
        className: "studio-nav-label",
        textContent: t(`editor.groups.${EDITOR_GROUP_KEYS[group.label]}`),
      }));
      group.items.forEach((item) => {
        const key = EDITOR_TAB_KEYS[item.id];
        const btn = el("button", {
          type: "button",
          className: `studio-nav-btn${item.id === activeSection ? " is-active" : ""}`,
          "aria-current": item.id === activeSection ? "page" : undefined,
          onClick: () => {
            goToSection(item.id);
          },
        }, [
          makeTabIcon(item.id),
          el("span", { className: "studio-nav-text", textContent: t(`editor.tabs.${key}`) }),
        ]);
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
    const customRelWrap = makeField(t("editor.customRelationship"), customRelInput);
    customRelWrap.hidden = c.relationship.type !== "custom";
    relSel.addEventListener("change", () => {
      c.relationship = normalizeRelationshipConfig({ type: relSel.value, customLabel: customRelInput.value });
      customRelWrap.hidden = c.relationship.type !== "custom";
      scheduleUpdate();
      renderStudio();
    });
    const applyRelSuggestionsBtn = el("button", {
      type: "button",
      className: "btn-ghost",
      textContent: t("editor.applySuggestions"),
      onClick: () => {
        if (!window.confirm(t("editor.confirmApplyRelationship"))) return;
        const s = buildRelationshipSuggestions(c.relationship.type, c.relationship.customLabel);
        c.title = s.title;
        c.entry.eyebrow = s.entryEyebrow;
        c.entry.copy = s.entryCopy;
        c.home.eyebrow = s.homeEyebrow;
        c.home.intro = s.homeIntro;
        if (s.homeHandwritten) c.home.handwrittenNote = s.homeHandwritten;
        c.loveLetter.title = s.letterTitle;
        c.loveLetter.greeting = s.letterGreeting;
        if (s.letterCopy) c.loveLetter.copy = s.letterCopy;
        c.loveLetter.closing = s.letterClosing;
        const storyTab = Array.isArray(c.tabs) ? c.tabs.find((item) => item.id === "our-story") : null;
        if (storyTab && s.storyLabel) {
          storyTab.label = s.storyLabel;
          storyTab.title = s.storyLabel;
        }
        const surprisesTab = Array.isArray(c.tabs) ? c.tabs.find((item) => item.id === "surprises") : null;
        if (surprisesTab && s.surprisesLabel) {
          surprisesTab.label = s.surprisesLabel;
          surprisesTab.title = s.surprisesLabel;
        }
        const letterTab = Array.isArray(c.tabs) ? c.tabs.find((item) => item.id === "love-letter") : null;
        if (letterTab && s.letterTitle) {
          letterTab.label = s.letterTitle;
          letterTab.title = s.letterTitle;
        }
        if (s.heartRoseMessage && c.heartRose) {
          c.heartRose.message = s.heartRoseMessage;
        }
        if (c.optionalSurprises) {
          if (s.hugMessage) c.optionalSurprises.virtualHugMessage = s.hugMessage;
          if (s.scratchMessage) c.optionalSurprises.scratchCardMessage = s.scratchMessage;
          if (Array.isArray(s.compliments)) c.optionalSurprises.compliments = [...s.compliments];
        }
        if (s.proposal && c.proposal) {
          c.proposal = { ...c.proposal, ...s.proposal };
        }
        if (s.museumRooms && Array.isArray(c.museum?.rooms)) {
          c.museum.rooms = c.museum.rooms.map((room) => ({
            ...room,
            title: s.museumRooms[room.id] || room.title,
          }));
        }
        if (s.group === "nature") {
          c.home.showCounter = false;
          c.home.handwrittenNote = t("editor.form.natureHandwrittenDefault");
          if (c.flowerGarden) c.flowerGarden.showLanguages = false;
        } else if (s.group === "father-to-mother" || s.group === "mother-to-father") {
          c.home.showCounter = true;
          if (c.features) c.features.robloxSurprise = false;
        }
        scheduleUpdate({ immediateSave: true });
        renderStudio();
      },
    });
    const isFatherToMother = c.relationship.type === "father-to-mother";
    const isMotherToFather = c.relationship.type === "mother-to-father";
    const isSpouseParents = isFatherToMother || isMotherToFather;
    const firstPersonLabel = isFatherToMother
      ? t("editor.form.fatherNameLabel")
      : isMotherToFather
        ? t("editor.form.motherNameLabel")
        : t("editor.form.yourName");
    const secondPersonLabel = isFatherToMother
      ? t("editor.form.motherNameLabel")
      : isMotherToFather
        ? t("editor.form.fatherNameLabel")
        : t("editor.form.partnerName");
    const pairHeadingLabel = isSpouseParents ? t("editor.form.familyHeadingLabel") : t("editor.form.coupleName");
    const startDateLabel = isSpouseParents ? t("editor.form.familyStartDate") : t("editor.form.relationshipStart");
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
      el("p", { className: "editor-section-note", textContent: t("editor.form.identityNote") }),
      makeField(t("editor.defaultLanguageLabel"), langSel, t("editor.defaultLanguageHint")),
      makeField(t("editor.form.forWhom"), relSel, t("editor.form.relationshipHelp")),
      customRelWrap,
      applyRelSuggestionsBtn,
      makeField(t("editor.form.websiteTitle"), makeTextInput("st-title", c.title, "Our Little World", (v) => {
        c.title = v;
        if (!c.identity.browserTitle || c.identity.browserTitle === freshTemplate.title) c.identity.browserTitle = v;
        scheduleUpdate();
      })),
      el("details", { className: "studio-advanced" }, [
        el("summary", { textContent: t("editor.form.browserSettings") }),
        makeField(t("editor.form.browserTitle"), makeTextInput("st-browser-title", c.identity.browserTitle, "Our Little World", (v) => {
          c.identity.browserTitle = v;
          scheduleUpdate();
        }), t("editor.form.browserTitleHint")),
      ]),
      el("div", { className: "editor-grid" }, [
        makeField(firstPersonLabel, makeTextInput("st-first", c.names.first, t("editor.form.exampleAlex"), (v) => {
          c.names.first = v;
          scheduleUpdate();
        })),
        makeField(secondPersonLabel, makeTextInput("st-second", c.names.second, t("editor.form.exampleMaya"), (v) => {
          c.names.second = v;
          scheduleUpdate();
        })),
      ]),
      el("div", { className: "editor-grid" }, [
        makeField(pairHeadingLabel, makeTextInput("st-couple", c.identity.coupleName, t("editor.form.exampleCouple"), (v) => {
          c.identity.coupleName = v;
          scheduleUpdate();
        })),
        makeField(t("editor.form.nickname"), makeTextInput("st-nick", c.identity.nickname, t("editor.form.exampleNickname"), (v) => {
          c.identity.nickname = v;
          scheduleUpdate();
        })),
      ]),
      el("div", { className: "editor-grid" }, [
        makeField(startDateLabel, makeDateInput("st-start", c.dates.started, (v) => {
          c.dates.started = v;
          scheduleUpdate();
        })),
        makeField(t("editor.form.anniversary"), makeDateInput("st-anniv", c.dates.anniversary, (v) => {
          c.dates.anniversary = v;
          scheduleUpdate();
        })),
      ]),
      makeField(t("editor.form.welcomeSubtitle"), makeTextInput("st-welcome-sub", c.identity.welcomeSubtitle, t("editor.form.optionalShortLine"), (v) => {
        c.identity.welcomeSubtitle = v;
        scheduleUpdate();
      })),
      makeField(t("editor.form.websiteDescription"), makeTextarea("st-desc", c.identity.description, 2, t("editor.form.privateCorner"), (v) => {
        c.identity.description = v;
        scheduleUpdate();
      })),
      c.relationship?.group === "nature"
        ? createNatureEditorSection({
            config: c,
            scheduleUpdate,
            renderStudio,
            el,
            makeField,
            makeTextInput,
            makeTextarea,
            makeId,
          })
        : null,
    ]);
  }

  function renderHome() {
    const h = config.home;
    const ctaSelect = el("select", { id: "st-home-cta-target" }, [
      el("option", { value: "our-story", textContent: t("nav.story") }),
      el("option", { value: "memories", textContent: t("nav.memories") }),
      el("option", { value: "game-zone", textContent: t("editor.tabs.games") }),
      el("option", { value: "surprises", textContent: t("nav.surprises") }),
      el("option", { value: "love-letter", textContent: t("nav.letter") }),
    ]);
    ctaSelect.value = h.ctaTarget || "our-story";
    ctaSelect.addEventListener("change", () => {
      h.ctaTarget = ctaSelect.value;
      scheduleUpdate();
    });

    return el("div", { className: "studio-section" }, [
      makeField(t("editor.form.eyebrow"), makeTextInput("st-home-eye", h.eyebrow, t("nav.home"), (v) => {
        h.eyebrow = v;
        scheduleUpdate();
      })),
      makeField(t("editor.form.heroHeading"), makeTextInput("st-home-head", h.heading, "Our Little World", (v) => {
        h.heading = v;
        scheduleUpdate();
      })),
      makeField(t("editor.form.heroSubtitle"), makeTextInput("st-home-sub", h.subtitle, t("editor.form.optionalSubtitle"), (v) => {
        h.subtitle = v;
        scheduleUpdate();
      })),
      makeField(t("editor.form.introduction"), makeTextarea("st-home-intro", h.intro, 3, t("editor.form.warmIntro"), (v) => {
        h.intro = v;
        scheduleUpdate();
      })),
      makeField(t("editor.form.handwrittenNote"), makeTextInput("st-home-note", h.handwrittenNote, t("editor.form.handwrittenDefault"), (v) => {
        h.handwrittenNote = v;
        scheduleUpdate();
      })),
      el("div", { className: "editor-grid" }, [
        makeField(t("editor.form.buttonText"), makeTextInput("st-home-cta", h.ctaLabel, t("editor.form.exploreStory"), (v) => {
          h.ctaLabel = v;
          scheduleUpdate();
        })),
        makeField(t("editor.form.buttonDestination"), ctaSelect),
      ]),
      el("fieldset", {}, [
        el("legend", { textContent: t("editor.form.relationshipCounter") }),
        el("small", { className: "field-hint", textContent: t("editor.form.counterHint") }),
        makeCheckbox(t("editor.form.showCounter"), h.showCounter, (v) => {
          h.showCounter = v;
          scheduleUpdate();
        }),
        makeCheckbox(t("editor.form.showTimerAllTabs"), h.showTimerAllTabs !== false, (v) => {
          h.showTimerAllTabs = v;
          scheduleUpdate();
        }),
        el("div", { className: "editor-grid" }, [
          makeField(t("editor.form.timerEyebrow"), makeTextInput("st-home-timer-eye", h.timerEyebrow ?? "", t("editor.form.timerEyebrowPlaceholder"), (v) => {
            h.timerEyebrow = v;
            scheduleUpdate();
          })),
          makeField(t("editor.form.timerPrefix"), makeTextInput("st-home-timer-prefix", h.timerPrefix ?? "", t("editor.form.timerPrefixPlaceholder"), (v) => {
            h.timerPrefix = v;
            scheduleUpdate();
          })),
        ]),
        el("div", { className: "editor-grid" }, [
          makeCheckbox(t("editor.form.years"), h.counterUnits.years, (v) => { h.counterUnits.years = v; scheduleUpdate(); }),
          makeCheckbox(t("editor.form.months"), h.counterUnits.months, (v) => { h.counterUnits.months = v; scheduleUpdate(); }),
          makeCheckbox(t("editor.form.days"), h.counterUnits.days, (v) => { h.counterUnits.days = v; scheduleUpdate(); }),
          makeCheckbox(t("editor.form.hours"), h.counterUnits.hours !== false, (v) => { h.counterUnits.hours = v; scheduleUpdate(); }),
          makeCheckbox(t("editor.form.minutes"), h.counterUnits.minutes !== false, (v) => { h.counterUnits.minutes = v; scheduleUpdate(); }),
          makeCheckbox(t("editor.form.seconds"), h.counterUnits.seconds !== false, (v) => { h.counterUnits.seconds = v; scheduleUpdate(); }),
          makeCheckbox(t("editor.form.totalDays"), h.counterUnits.totalDays, (v) => { h.counterUnits.totalDays = v; scheduleUpdate(); }),
        ]),
      ]),
    ]);
  }

  function renderStory() {
    const story = config.story;
    const listWrap = el("div", { className: "studio-item-list" });

    if (!story.entries.length) {
      listWrap.append(el("div", { className: "studio-empty" }, [
        el("p", { textContent: t("editor.form.noChapters") }),
      ]));
    } else {
      story.entries.forEach((entry, index) => {
        const styleSel = el("select", { "aria-label": t("editor.form.style") }, [
          el("option", { value: "classic", textContent: t("editor.form.classic") }),
          el("option", { value: "accent", textContent: t("editor.form.highlighted") }),
          el("option", { value: "minimal", textContent: t("editor.form.minimal") }),
        ]);
        styleSel.value = entry.style || "classic";
        styleSel.addEventListener("change", () => {
          entry.style = styleSel.value;
          scheduleUpdate();
        });

        const photoInput = el("input", { type: "file", accept: "image/jpeg,image/png,image/webp", className: "sr-only", id: `story-photo-${entry.id}` });
        const photoStatus = el("small", { className: "field-hint", textContent: entry.photoId ? t("editor.form.photoAttached") : (entry.photoUrl ? t("editor.form.photoUrlAttached") : t("editor.form.optionalPhoto")) });
        photoInput.addEventListener("change", async () => {
          const file = photoInput.files?.[0];
          if (!file) return;
          const check = isValidImageFile(file);
          if (!check.valid) {
            photoStatus.textContent = check.error;
            return;
          }
          activeUploads += 1;
          try {
            photoStatus.textContent = t("editor.processingImage");
            const saved = await putMedia(config.id, file, "image");
            entry.photoId = saved.id;
            entry.photoUrl = "";
            story.enabled = true;
            photoStatus.textContent = `Uploaded: ${saved.name}`;
            scheduleUpdate({ immediateSave: true });
            renderStudio();
          } catch (err) {
            photoStatus.textContent = err.message || "Could not save photo.";
          } finally {
            activeUploads = Math.max(0, activeUploads - 1);
          }
        });

        const card = el("div", { className: "studio-item-card" }, [
          el("div", { className: "studio-item-head" }, [
            el("strong", { textContent: entry.title || `${t("editor.form.chapter")} ${index + 1}` }),
            el("div", { className: "studio-item-actions" }, [
              el("button", { type: "button", className: "mini-btn", textContent: "↑", title: t("editor.form.moveUp"), disabled: index === 0 ? "disabled" : undefined, onClick: () => { if (moveItem(story.entries, index, -1)) { story.chronological = false; scheduleUpdate({ immediateSave: true }); renderStudio(); } } }),
              el("button", { type: "button", className: "mini-btn", textContent: "↓", title: t("editor.form.moveDown"), disabled: index === story.entries.length - 1 ? "disabled" : undefined, onClick: () => { if (moveItem(story.entries, index, 1)) { story.chronological = false; scheduleUpdate({ immediateSave: true }); renderStudio(); } } }),
              el("button", { type: "button", className: "mini-btn is-danger", textContent: t("editor.form.delete"), onClick: async () => { if (entry.photoId) await deleteMedia(entry.photoId); story.entries.splice(index, 1); scheduleUpdate({ immediateSave: true }); renderStudio(); } }),
            ]),
          ]),
          makeField(t("editor.form.title"), makeTextInput(`st-story-t-${entry.id}`, entry.title, t("editor.form.firstDay"), (v) => { entry.title = v; scheduleUpdate(); })),
          el("div", { className: "editor-grid" }, [
            makeField(t("editor.form.date"), makeDateInput(`st-story-d-${entry.id}`, entry.date, (v) => { entry.date = v; scheduleUpdate(); })),
            makeField(t("editor.form.style"), styleSel),
          ]),
          makeField(t("editor.form.chapterPlace"), makeTextInput(`st-story-p-${entry.id}`, entry.place || "", t("editor.form.chapterPlacePlaceholder"), (v) => { entry.place = v; scheduleUpdate(); })),
          makeField(t("editor.form.description"), makeTextarea(`st-story-desc-${entry.id}`, entry.description, 2, t("editor.form.specialMoment"), (v) => { entry.description = v; scheduleUpdate(); })),
          el("div", { className: "inline-upload-row" }, [
            el("label", { className: "editor-reset mini-upload-btn", for: `story-photo-${entry.id}`, textContent: entry.photoId ? t("editor.form.replacePhoto") : t("editor.form.attachPhoto") }),
            photoInput,
            entry.photoId ? el("button", { type: "button", className: "mini-btn is-danger", textContent: t("editor.form.remove"), onClick: async () => { await deleteMedia(entry.photoId); entry.photoId = ""; scheduleUpdate({ immediateSave: true }); renderStudio(); } }) : null,
            photoStatus,
          ]),
        ]);
        listWrap.append(card);
      });
    }

    const storyLayoutSel = el("select", { id: "st-story-layout" }, [
      el("option", { value: "timeline", textContent: t("editor.form.storyTimeline") }),
      el("option", { value: "storybook", textContent: t("editor.form.storyStorybook") }),
      el("option", { value: "starlit-cards", textContent: t("editor.form.storyStarlitCards") }),
    ]);
    storyLayoutSel.value = ["storybook", "starlit-cards"].includes(story.layout) ? story.layout : "timeline";
    storyLayoutSel.addEventListener("change", () => {
      story.layout = ["storybook", "starlit-cards"].includes(storyLayoutSel.value) ? storyLayoutSel.value : "timeline";
      scheduleUpdate();
    });

    const storyTab = Array.isArray(config.tabs) ? config.tabs.find((item) => item.id === "our-story") : null;
    const isParentContext = ["father-to-mother", "mother-to-father", "parents"].includes(config.relationship?.group);
    const parentChaptersHint = el("small", { className: "field-hint" });

    return el("div", { className: "studio-section" }, [
      storyTab ? el("div", { className: "editor-grid" }, [
        makeField(t("editor.form.storyHeading"), makeTextInput("st-story-heading", storyTab.title || "", t("editor.form.storyHeadingPlaceholder"), (v) => {
          storyTab.title = v;
          storyTab.label = v || t("nav.story");
          scheduleUpdate();
        })),
        makeField(t("editor.form.storyDescription"), makeTextInput("st-story-desc-main", storyTab.copy || "", t("editor.form.storyDescriptionPlaceholder"), (v) => {
          storyTab.copy = v;
          scheduleUpdate();
        })),
      ]) : null,
      el("div", { className: "editor-grid" }, [
        makeCheckbox(t("editor.form.showTimeline"), story.enabled !== false, (v) => { story.enabled = v; scheduleUpdate(); }),
        makeCheckbox(t("editor.form.chronologicalOrder"), story.chronological !== false, (v) => { story.chronological = v; scheduleUpdate(); }),
      ]),
      makeField(t("editor.form.storyLayout"), storyLayoutSel),
      isParentContext ? el("button", {
        type: "button",
        id: "st-load-parent-chapters",
        className: "editor-reset full-width-btn",
        textContent: t("editor.form.loadParentChapters"),
        onClick: () => {
          const perspective = config.relationship?.type === "mother-to-father" ? "mother-to-father" : "father-to-mother";
          const existingTitles = new Set(story.entries.map((entry) => entry.title));
          const toAdd = getParentStoryChapters(perspective, getLanguage())
            .filter((ch) => !existingTitles.has(ch.title))
            .map((ch) => ({ ...ch, id: makeId("story") }));
          if (toAdd.length) {
            story.entries.push(...toAdd);
            story.enabled = true;
            scheduleUpdate({ immediateSave: true });
            renderStudio();
          } else {
            parentChaptersHint.textContent = t("editor.form.parentChaptersLoaded", { count: 0 });
          }
        },
      }) : null,
      parentChaptersHint,
      el("button", {
        type: "button",
        className: "entry-button full-width-btn",
        textContent: t("editor.form.addChapter"),
        onClick: () => {
          story.entries.push({
            id: makeId("story"),
            title: "",
            date: "",
            place: "",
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
      el("option", { value: "grid", textContent: t("editor.form.balancedGrid") }),
      el("option", { value: "scrapbook", textContent: t("editor.form.scrapbookLights") }),
      el("option", { value: "string-lights", textContent: t("editor.form.stringLightsStyle") }),
      el("option", { value: "editorial", textContent: t("editor.form.editorialFeature") }),
      el("option", { value: "masonry", textContent: t("editor.form.compactColumns") }),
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
      textContent: memoryUploadStatus || t("editor.imageExpiryHint"),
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
      memoryUploadStatus = `Uploading ${files.length} photo${files.length === 1 ? "" : "s"}…`;
      uploadMsg.textContent = memoryUploadStatus;
      activeUploads += 1;
      try {
        for (let i = 0; i < files.length; i += 1) {
          const file = files[i];
          const check = isValidImageFile(file);
          if (!check.valid) {
            errors.push(`${file.name}: ${check.error}`);
            continue;
          }
          try {
            const saved = await putImageWithVariants(config.id, file, (step) => {
              memoryUploadStatus = `(${i + 1}/${files.length}) ${file.name}: ${step}`;
              uploadMsg.textContent = memoryUploadStatus;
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
            config.features.memories = true;
            added += 1;
          } catch (err) {
            errors.push(`${file.name}: ${err.message || "Upload failed."}`);
          }
        }
      } finally {
        activeUploads = Math.max(0, activeUploads - 1);
      }
      fileInput.value = "";
      if (added) scheduleUpdate({ immediateSave: true });
      memoryUploadStatus = errors.length
        ? `Added ${added}. Errors: ${errors.join(" ")}`
        : `Uploaded and optimised ${added} image${added === 1 ? "" : "s"}.`;
      uploadMsg.textContent = memoryUploadStatus;
      if (added) renderStudio();
    });

    const listWrap = el("div", { className: "studio-item-list" });
    if (!memories.items.length) {
      listWrap.append(el("div", { className: "studio-empty" }, [
        el("p", { textContent: t("editor.form.noPhotos") }),
      ]));
    } else {
      memories.items.forEach((item, index) => {
        const thumb = el("img", { className: "studio-thumb", alt: item.title || t("editor.form.memoryPreview") });
        const previewId = getPreferredVariantId(item, "thumb");
        if (item.url) thumb.src = item.url;
        else if (previewId) {
          getMediaUrl(previewId).then(async (url) => {
            if (url) {
              thumb.src = url;
            } else if (item.originalMediaId && item.originalMediaId !== previewId) {
              const fallback = await getMediaUrl(item.originalMediaId);
              if (fallback) thumb.src = fallback;
            }
          });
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
            memoryUploadStatus = `${file.name}: ${check.error}`;
            uploadMsg.textContent = memoryUploadStatus;
            replaceInput.value = "";
            return;
          }
          activeUploads += 1;
          try {
            const oldIds = new Set([
              item.mediaId,
              item.originalMediaId,
              item.variants?.thumb,
              item.variants?.tablet,
              item.variants?.desktop,
            ].filter(Boolean));
            const saved = await putImageWithVariants(config.id, file, (step) => {
              memoryUploadStatus = `Replacing "${item.title || `Memory ${index + 1}`}": ${step}`;
              uploadMsg.textContent = memoryUploadStatus;
            });
            item.mediaId = saved.id;
            item.originalMediaId = saved.originalMediaId;
            item.variants = saved.variants;
            item.url = "";
            item.mimeType = saved.mimeType;
            config.features.memories = true;
            scheduleUpdate({ immediateSave: true });
            const newIds = new Set([saved.id, saved.originalMediaId, ...Object.values(saved.variants || {})]);
            for (const oldId of oldIds) {
              if (!newIds.has(oldId)) await deleteMedia(oldId);
            }
            memoryUploadStatus = `Replaced and optimised: ${saved.name}`;
            uploadMsg.textContent = memoryUploadStatus;
            renderStudio();
          } catch (err) {
            memoryUploadStatus = err.message || "Could not replace photo.";
            uploadMsg.textContent = memoryUploadStatus;
          } finally {
            activeUploads = Math.max(0, activeUploads - 1);
            replaceInput.value = "";
          }
        });

        const card = el("div", { className: "studio-item-card" }, [
          el("div", { className: "studio-item-head" }, [
            el("div", { className: "studio-thumb-head" }, [
              thumb,
              el("strong", { textContent: item.title || `${t("editor.form.memory")} ${index + 1}` }),
            ]),
            el("div", { className: "studio-item-actions" }, [
              el("label", { className: "mini-btn", for: `st-mem-replace-${item.id}`, textContent: t("editor.form.replace") }),
              replaceInput,
              el("button", { type: "button", className: "mini-btn", textContent: "↑", disabled: index === 0 ? "disabled" : undefined, onClick: () => { if (moveItem(memories.items, index, -1)) { scheduleUpdate({ immediateSave: true }); renderStudio(); } } }),
              el("button", { type: "button", className: "mini-btn", textContent: "↓", disabled: index === memories.items.length - 1 ? "disabled" : undefined, onClick: () => { if (moveItem(memories.items, index, 1)) { scheduleUpdate({ immediateSave: true }); renderStudio(); } } }),
              el("button", { type: "button", className: "mini-btn is-danger", textContent: t("editor.form.delete"), onClick: async () => {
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
            makeField(t("editor.form.title"), makeTextInput(`st-mem-t-${item.id}`, item.title, t("editor.form.titlePlaceholder"), (v) => { item.title = v; scheduleUpdate(); })),
            makeField(t("editor.form.date"), makeDateInput(`st-mem-d-${item.id}`, item.date, (v) => { item.date = v; scheduleUpdate(); })),
          ]),
          makeField(t("editor.form.caption"), makeTextInput(`st-mem-c-${item.id}`, item.caption, t("editor.form.captionPlaceholder"), (v) => { item.caption = v; scheduleUpdate(); })),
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

    const loadNatureBtn = el("button", {
      type: "button",
      id: "st-load-nature-demo",
      className: "editor-reset full-width-btn",
      textContent: t("editor.form.loadNaturePhotos"),
      onClick: () => {
        const existingUrls = new Set(memories.items.map((item) => item.url).filter(Boolean));
        const natureItems = getNatureDemoItems(getLanguage())
          .filter((item) => !existingUrls.has(item.url))
          .map((item) => ({ ...item, id: makeId("mem") }));
        if (natureItems.length) {
          memories.items.push(...natureItems);
          config.features.memories = true;
          memoryUploadStatus = t("editor.form.naturePhotosLoaded", { count: natureItems.length });
          scheduleUpdate({ immediateSave: true });
          renderStudio();
        } else {
          memoryUploadStatus = t("editor.form.naturePhotosLoaded", { count: 0 });
          uploadMsg.textContent = memoryUploadStatus;
        }
      },
    });

    const photosFolder = el("details", { className: "studio-folder", open: "open" }, [
      el("summary", { className: "studio-folder-summary" }, [
        el("span", { className: "studio-folder-meta" }, [
          el("strong", { textContent: t("photoMode.editorFolders.photosTitle", { count: memories.items.length }) }),
          el("small", { textContent: t("photoMode.editorFolders.photosSubtitle") }),
        ]),
        el("span", { className: "studio-folder-chevron", "aria-hidden": "true", textContent: "▾" }),
      ]),
      el("div", { className: "studio-folder-body" }, [
        makeField(t("editor.form.galleryLayout"), layoutSel),
        makeCheckbox(t("editor.form.diwaliLightsToggle"), memories.diwaliLights !== false, (v) => {
          memories.diwaliLights = v;
          scheduleUpdate();
        }),
        makeField(t("editor.form.memoriesSignature"), makeTextInput("st-mem-sig", memories.signature || "", t("editor.form.memoriesSignaturePlaceholder"), (v) => {
          memories.signature = v;
          scheduleUpdate();
        })),
        el("div", { className: "upload-drop-area" }, [
          el("label", { className: "entry-button full-width-btn", for: "st-mem-upload", textContent: t("editor.form.uploadPhotos") }),
          loadNatureBtn,
          fileInput,
          uploadTip,
          uploadMsg,
        ]),
        listWrap,
      ]),
    ]);

    return el("div", { className: "studio-section" }, [
      makeCheckbox(t("editor.form.enableMemories"), config.features.memories, (v) => { config.features.memories = v; scheduleUpdate(); }),
      photosFolder,
      photoModeSection,
    ]);
  }

  function renderMusic() {
    const pl = config.playlist;
    const listWrap = el("div", { className: "studio-item-list" });

    if (!pl.tracks.length) {
      listWrap.append(el("div", { className: "studio-empty" }, [
        el("p", { textContent: t("editor.musicUi.noTracks") }),
      ]));
    } else {
      pl.tracks.forEach((track, index) => {
        const audioInput = el("input", { type: "file", accept: "audio/*,.mp3,.wav,.ogg,.m4a,.aac", className: "sr-only", id: `track-audio-${track.id}` });
        const audioHint = el("small", { className: "field-hint", textContent: track.mediaId ? t("editor.musicUi.audioFileAttached") : t("editor.musicUi.audioFormats") });
        const embedPreview = el("div", { className: "studio-embed-preview" });
        if (track.src) {
          renderMediaEmbed(embedPreview, track.src, { title: track.title || "", onInteract: pauseMusicForEmbed });
        }

        audioInput.addEventListener("change", async () => {
          const file = audioInput.files?.[0];
          if (!file) return;
          const check = isValidAudioFile(file);
          if (!check.valid) {
            audioHint.textContent = check.error;
            audioInput.value = "";
            return;
          }
          activeUploads += 1;
          try {
            audioHint.textContent = t("editor.uploadingAudio");
            const oldAudioId = track.mediaId;
            const saved = await putMedia(config.id, file, "audio");
            track.mediaId = saved.id;
            if (!track.title || !track.title.trim()) {
              track.title = file.name.replace(/\.[^.]+$/, "");
            }
            track.src = "";
            config.features.music = true;
            audioHint.textContent = `Uploaded: ${saved.name}`;
            scheduleUpdate({ immediateSave: true });
            if (oldAudioId && oldAudioId !== saved.id) await deleteMedia(oldAudioId);
            renderStudio();
          } catch (err) {
            audioHint.textContent = err.message || "Audio upload failed.";
          } finally {
            activeUploads = Math.max(0, activeUploads - 1);
            audioInput.value = "";
          }
        });

        const coverThumb = el("img", { className: "studio-thumb", alt: track.title ? `${track.title} ${t("recipient.coverArtwork")}` : t("recipient.trackCover") });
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
          activeUploads += 1;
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
            activeUploads = Math.max(0, activeUploads - 1);
            coverInput.value = "";
          }
        });

        const MAX_SONGS_PER_SITE = 10;
        const MAX_PER_PAGE = 10;
        const PRIMARY_ROUTE_IDS = ["home", "our-story", "memories", "music", "surprises", "surprise", "love-letter"];
        const sectionChecks = el("div", { className: "assign-dropdown" });
        const summaryText = () => {
          const assigned = MUSIC_SECTIONS.filter((sec) => Array.isArray(track.sectionAssignments) && track.sectionAssignments.includes(sec.id));
          if (!assigned.length) return t("editor.musicUi.selectPage");
          if (assigned.length <= 2) return `${assigned.map((s) => s.label).join(", ")} (${assigned.length})`;
          return `${assigned[0].label}, ${assigned[1].label} +${assigned.length - 2}`;
        };
        const dropdownTriggerText = el("span", { className: "assign-dropdown-label", textContent: summaryText() });
        const dropdownChevron = el("span", { className: "assign-dropdown-chevron", "aria-hidden": "true", textContent: "▾" });
        const dropdownTrigger = el("button", {
          type: "button",
          className: "assign-dropdown-trigger",
          "aria-expanded": "false",
          "aria-haspopup": "listbox",
        }, [dropdownTriggerText, dropdownChevron]);

        const dropdownList = el("div", { className: "assign-dropdown-list", role: "listbox", "aria-multiselectable": "true" });
        const dropdownHeadCount = el("strong", { className: "assign-dropdown-head-count" });
        const quickChipsWrap = el("div", { className: "music-route-chips", role: "group", "aria-label": t("editor.musicUi.quickRouteTabs") });
        const syncDropdownMeta = () => {
          const assignedCount = MUSIC_SECTIONS.filter((sec) => Array.isArray(track.sectionAssignments) && track.sectionAssignments.includes(sec.id)).length;
          dropdownTriggerText.textContent = summaryText();
          dropdownHeadCount.textContent = `${assignedCount} selected`;
        };

        const renderSectionOptions = () => {
          dropdownList.replaceChildren();
          quickChipsWrap.replaceChildren();
          MUSIC_SECTIONS.filter((sec) => PRIMARY_ROUTE_IDS.includes(sec.id)).forEach((sec) => {
            const active = Array.isArray(track.sectionAssignments) && track.sectionAssignments.includes(sec.id);
            const countOnSec = pl.tracks.filter((tr) => Array.isArray(tr.sectionAssignments) && tr.sectionAssignments.includes(sec.id)).length;
            const disabled = !active && countOnSec >= MAX_PER_PAGE;
            const chip = el("button", {
              type: "button",
              className: `chip-toggle music-route-chip${active ? " is-active" : ""}`,
              "aria-pressed": String(active),
              disabled: disabled ? "disabled" : undefined,
              textContent: sec.label,
              onClick: () => {
                if (!Array.isArray(track.sectionAssignments)) track.sectionAssignments = [];
                if (active) {
                  track.sectionAssignments = track.sectionAssignments.filter((s) => s !== sec.id);
                } else {
                  if (countOnSec >= MAX_PER_PAGE) return;
                  if (!track.sectionAssignments.includes(sec.id)) track.sectionAssignments.push(sec.id);
                }
                scheduleUpdate({ immediateSave: true });
                const sub = trackFolderEl.querySelector(".studio-folder-meta small");
                if (sub) sub.textContent = computeTrackSubtitle();
                renderSectionOptions();
              },
            });
            quickChipsWrap.append(chip);
          });
          MUSIC_SECTIONS.forEach((sec) => {
            const active = Array.isArray(track.sectionAssignments) && track.sectionAssignments.includes(sec.id);
            const countOnSec = pl.tracks.filter((tr) => Array.isArray(tr.sectionAssignments) && tr.sectionAssignments.includes(sec.id)).length;
            const disabled = !active && countOnSec >= MAX_PER_PAGE;
            const cb = el("input", {
              type: "checkbox",
              disabled: disabled ? "disabled" : undefined,
            });
            cb.checked = active;
            const row = el("label", {
              className: `assign-dropdown-option${active ? " is-active" : ""}${disabled ? " is-disabled" : ""}`,
              title: disabled ? t("editor.musicUi.limitReachedHint") : `${sec.label}: ${countOnSec}/${MAX_PER_PAGE}`,
            }, [
              cb,
              el("span", { className: "assign-option-name", textContent: sec.label }),
              el("small", { className: "assign-option-count", textContent: `(${countOnSec}/${MAX_PER_PAGE})` }),
            ]);
            cb.addEventListener("change", () => {
              if (!Array.isArray(track.sectionAssignments)) track.sectionAssignments = [];
              if (cb.checked) {
                if (countOnSec >= MAX_PER_PAGE) {
                  cb.checked = false;
                  return;
                }
                if (!track.sectionAssignments.includes(sec.id)) track.sectionAssignments.push(sec.id);
              } else {
                track.sectionAssignments = track.sectionAssignments.filter((s) => s !== sec.id);
              }
              scheduleUpdate({ immediateSave: true });
              const sub = trackFolderEl.querySelector(".studio-folder-meta small");
              if (sub) sub.textContent = computeTrackSubtitle();
              syncDropdownMeta();
              renderSectionOptions();
            });
            dropdownList.append(row);
          });
          syncDropdownMeta();
        };

        const closeDropdown = () => {
          sectionChecks.classList.remove("is-open");
          dropdownTrigger.setAttribute("aria-expanded", "false");
        };
        const dropdownClearBtn = el("button", {
          type: "button",
          className: "mini-btn assign-dropdown-clear",
          textContent: "Clear",
          onClick: () => {
            track.sectionAssignments = [];
            scheduleUpdate({ immediateSave: true });
            const sub = trackFolderEl.querySelector(".studio-folder-meta small");
            if (sub) sub.textContent = computeTrackSubtitle();
            renderSectionOptions();
          },
        });
        const dropdownDoneBtn = el("button", {
          type: "button",
          className: "mini-btn assign-dropdown-done",
          textContent: "Done",
          onClick: closeDropdown,
        });
        const dropdownPanel = el("div", { className: "assign-dropdown-panel" }, [
          el("div", { className: "assign-dropdown-inner" }, [
            el("div", { className: "assign-dropdown-head" }, [
              dropdownHeadCount,
              el("div", { className: "assign-dropdown-head-actions" }, [
                dropdownClearBtn,
                dropdownDoneBtn,
              ]),
            ]),
            dropdownList,
          ]),
        ]);
        dropdownTrigger.addEventListener("click", () => {
          const opening = !sectionChecks.classList.contains("is-open");
          sectionChecks.classList.toggle("is-open", opening);
          dropdownTrigger.setAttribute("aria-expanded", String(opening));
          if (opening) renderSectionOptions();
        });
        sectionChecks.append(dropdownTrigger, dropdownPanel);

        const isDefault = pl.defaultTrackId === track.id;
        const computeTrackBadge = () => {
          if (track.mediaId) return "Audio";
          const em = track.src ? parseMediaEmbed(track.src) : null;
          if (em?.provider === "spotify") return "Spotify";
          if (em?.provider === "youtube") return "YouTube";
          if (track.src) return "Link";
          return "Upload / link";
        };
        const computeTrackSubtitle = () => {
          const badge = computeTrackBadge();
          const routedLabels = MUSIC_SECTIONS
            .filter((sec) => Array.isArray(track.sectionAssignments) && track.sectionAssignments.includes(sec.id))
            .map((sec) => sec.label);
          const routeSummary = routedLabels.length
            ? (routedLabels.length <= 2 ? routedLabels.join(", ") : `${routedLabels[0]}, ${routedLabels[1]} +${routedLabels.length - 2}`)
            : "";
          const base = track.artist ? `${track.artist} · ${badge}` : badge;
          return routeSummary ? `${base} · ${routeSummary}` : base;
        };
        const trackTitleLabel = track.title || `${t("editor.musicUi.track")} ${index + 1}`;
        const trackFolderEl = makeEditorFolder(
          trackTitleLabel,
          computeTrackSubtitle(),
          [
            el("div", { className: "studio-item-actions" }, [
              el("button", { type: "button", className: "mini-btn", textContent: t("editor.musicUi.preview"), onClick: () => previewTrack(track) }),
              el("button", { type: "button", className: "mini-btn", textContent: "↑", disabled: index === 0 ? "disabled" : undefined, onClick: () => { if (moveItem(pl.tracks, index, -1)) { scheduleUpdate({ immediateSave: true }); renderStudio(); } } }),
              el("button", { type: "button", className: "mini-btn", textContent: "↓", disabled: index === pl.tracks.length - 1 ? "disabled" : undefined, onClick: () => { if (moveItem(pl.tracks, index, 1)) { scheduleUpdate({ immediateSave: true }); renderStudio(); } } }),
              el("button", { type: "button", className: "mini-btn is-danger", textContent: t("editor.form.delete"), onClick: async () => { stopPreview(); if (track.mediaId) await deleteMedia(track.mediaId); if (track.coverMediaId) await deleteMedia(track.coverMediaId); pl.tracks.splice(index, 1); if (pl.defaultTrackId === track.id) pl.defaultTrackId = pl.tracks[0]?.id || ""; scheduleUpdate({ immediateSave: true }); renderStudio(); } }),
            ]),
            el("div", { className: "editor-grid" }, [
              makeField(t("editor.musicUi.trackTitle"), makeTextInput(`st-tr-t-${track.id}`, track.title, t("editor.musicUi.songTitle"), (v) => { track.title = v; scheduleUpdate(); })),
              makeField(t("editor.musicUi.artist"), makeTextInput(`st-tr-a-${track.id}`, track.artist, t("editor.musicUi.artistName"), (v) => {
                track.artist = v;
                const sub = trackFolderEl.querySelector(".studio-folder-meta small");
                if (sub) sub.textContent = computeTrackSubtitle();
                scheduleUpdate();
              })),
            ]),
            makeField(t("editor.musicUi.audioUrl"), makeTextInput(`st-tr-u-${track.id}`, track.src, "Spotify, YouTube, or HTTPS audio link", (v) => {
              track.src = v;
              if (v) track.mediaId = "";
              if (v) {
                const ok = renderMediaEmbed(embedPreview, v, { title: track.title || "", onInteract: pauseMusicForEmbed });
                if (ok) {
                  config.features.music = true;
                  pl.enabled = true;
                }
              } else {
                embedPreview.replaceChildren();
              }
              const sub = trackFolderEl.querySelector(".studio-folder-meta small");
              if (sub) sub.textContent = computeTrackSubtitle();
              scheduleUpdate();
            })),
            el("div", { className: "inline-upload-row" }, [
              coverThumb,
              el("label", { className: "editor-reset mini-upload-btn", for: `track-cover-${track.id}`, textContent: (track.coverMediaId || track.coverUrl) ? t("editor.musicUi.replaceCover") : t("editor.musicUi.addCover") }),
              coverInput,
              (track.coverMediaId || track.coverUrl) ? el("button", { type: "button", className: "mini-btn is-danger", textContent: t("editor.musicUi.removeCover"), onClick: async () => { if (track.coverMediaId) await deleteMedia(track.coverMediaId); track.coverMediaId = ""; track.coverUrl = ""; scheduleUpdate({ immediateSave: true }); renderStudio(); } }) : null,
            ]),
            el("div", { className: "inline-upload-row" }, [
              el("label", { className: "editor-reset mini-upload-btn", for: `track-audio-${track.id}`, textContent: track.mediaId ? t("editor.musicUi.replaceAudio") : t("editor.musicUi.uploadAudio") }),
              audioInput,
              makeCheckbox(t("editor.musicUi.defaultTrack"), isDefault, (v) => {
                pl.defaultTrackId = v ? track.id : "";
                scheduleUpdate({ immediateSave: true });
                renderStudio();
              }),
            ]),
            audioHint,
            embedPreview,
            el("div", { className: "form-field" }, [
              el("label", { textContent: t("editor.musicUi.quickRouteTabs") }),
              quickChipsWrap,
            ]),
            el("div", { className: "form-field" }, [
              el("label", { textContent: t("editor.musicUi.allSections") }),
              sectionChecks,
            ]),
          ],
          { open: index === 0 || pl.tracks.length === 1 },
        );
        renderSectionOptions();
        listWrap.append(trackFolderEl);
      });
    }

    const MAX_SONGS_PER_SITE = 10;
    const MAX_PER_PAGE = 10;
    const siteAtLimit = pl.tracks.length >= MAX_SONGS_PER_SITE;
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
      el("option", { value: "", textContent: reusableTracks.length ? t("editor.musicUi.reuseSong") : t("editor.musicUi.noReusableSongs") }),
      ...reusableTracks.map((track) => el("option", { value: track.id, textContent: `${track.title || t("editor.musicUi.untitled")}${track.artist ? ` — ${track.artist}` : ""}` })),
    ]);

    const pageAssignmentsList = el("div", { className: "studio-item-list" });
    if (!assignedToPage.length) {
      pageAssignmentsList.append(el("div", { className: "studio-empty" }, [
        el("p", { textContent: t("editor.musicUi.noAssignments") }),
      ]));
    } else {
      assignedToPage.forEach((track) => {
        pageAssignmentsList.append(el("div", { className: "inline-upload-row" }, [
          el("strong", { textContent: `${track.title || t("editor.musicUi.untitled")}${track.artist ? ` · ${track.artist}` : ""}` }),
          el("button", {
            type: "button",
            className: "mini-btn is-danger",
            textContent: t("editor.musicUi.removeFromPage"),
            onClick: () => {
              track.sectionAssignments = (track.sectionAssignments || []).filter((s) => s !== selectedPageId);
              scheduleUpdate({ immediateSave: true });
              renderStudio();
            },
          }),
        ]));
      });
    }

    const playerStyleSel = el("select", { id: "st-music-player-style" }, [
      el("option", { value: "turntable", textContent: t("editor.musicUi.playerTurntable") }),
      el("option", { value: "classic", textContent: t("editor.musicUi.playerClassic") }),
    ]);
    playerStyleSel.value = pl.playerStyle === "classic" ? "classic" : "turntable";
    playerStyleSel.addEventListener("change", () => {
      pl.playerStyle = playerStyleSel.value === "classic" ? "classic" : "turntable";
      scheduleUpdate();
    });

    return el("div", { className: "studio-section" }, [
      makeEditorFolder(
        t("editor.musicUi.siteSongsTitle", { count: `${pl.tracks.length}` }),
        t("editor.musicUi.siteSongsSubtitle"),
        [
          el("button", {
            type: "button",
            id: "st-music-add-song",
            className: "entry-button full-width-btn",
            disabled: siteAtLimit ? "disabled" : undefined,
            textContent: siteAtLimit
              ? t("editor.musicUi.siteLimit")
              : t("editor.musicUi.addTrack", { count: `${pl.tracks.length}` }),
            onClick: () => {
              if (pl.tracks.length >= MAX_SONGS_PER_SITE) return;
              const newTrack = {
                id: makeId("track"),
                title: "",
                artist: "",
                src: "",
                mediaId: "",
                coverMediaId: "",
                coverUrl: "",
                sectionAssignments: pageCount < MAX_PER_PAGE ? [selectedPageId] : [],
              };
              pl.tracks.push(newTrack);
              if (!pl.defaultTrackId) pl.defaultTrackId = newTrack.id;
              scheduleUpdate({ immediateSave: true });
              renderStudio();
            },
          }),
          siteAtLimit
            ? el("p", { className: "field-hint", textContent: t("editor.musicUi.siteLimitReachedHint") })
            : null,
          listWrap,
        ],
        { open: true },
      ),
      makeEditorFolder(
        t("editor.musicUi.musicOnPage", { count: `${pageCount}` }),
        t("editor.musicUi.selectPage"),
        [
          makeField(t("editor.musicUi.selectPage"), pageSel),
          pageAtLimit
            ? el("p", { className: "field-hint", textContent: t("editor.musicUi.limitReachedHint") })
            : null,
          pageAssignmentsList,
          el("div", { className: "inline-upload-row" }, [
            reuseSel,
            el("button", {
              type: "button",
              className: "mini-btn",
              disabled: (pageAtLimit || !reusableTracks.length) ? "disabled" : undefined,
              textContent: t("editor.musicUi.assignSong"),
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
        ],
      ),
      makeEditorFolder(
        t("editor.musicUi.playerSettingsTitle"),
        t("editor.musicUi.playerSettingsSubtitle"),
        [
          makeField(t("editor.musicUi.playerStyle"), playerStyleSel),
          makeField(t("editor.musicUi.vinylTopLabel"), makeTextInput("st-vinyl-top", pl.vinylTopText ?? "our little recap", t("editor.musicUi.vinylTopPlaceholder"), (v) => {
            pl.vinylTopText = v;
            scheduleUpdate();
          })),
          makeField(t("editor.musicUi.vinylCenterLabel"), makeTextInput("st-vinyl-center", pl.vinylCenterText || "", t("editor.musicUi.vinylCenterPlaceholder"), (v) => {
            pl.vinylCenterText = v;
            scheduleUpdate();
          })),
          makeField(t("editor.musicUi.vinylBottomLabel"), makeTextInput("st-vinyl-bottom", pl.vinylBottomText ?? "these memories make me smile", t("editor.musicUi.vinylBottomPlaceholder"), (v) => {
            pl.vinylBottomText = v;
            scheduleUpdate();
          })),
          makeCheckbox(t("editor.musicUi.enableMusic"), config.features.music && pl.enabled !== false, (v) => {
            config.features.music = v;
            pl.enabled = v;
            if (!v) stopPreview();
            scheduleUpdate();
          }),
          makeCheckbox(t("editor.musicUi.autoplay"), pl.autoplay, (v) => {
            pl.autoplay = v;
            scheduleUpdate();
          }),
        ],
      ),
    ]);
  }

  function renderLetter() {
    const l = config.loveLetter;
    l.displayMode = normalizeLoveLetterMode(l.displayMode);
    if (!l.handwritten) l.handwritten = normalizeHandwrittenConfig({});
    const enableAndSchedule = (opts) => {
      config.features.loveLetter = true;
      scheduleUpdate(opts);
    };
    const countLabel = el("small", { className: "field-hint char-count", textContent: t("editor.letterUi.characters", { count: (l.copy || "").length }) });
    const bodyTa = makeTextarea("st-letter-body", l.copy, 8, t("editor.letterUi.writeLetter"), (v) => {
      l.copy = v;
      countLabel.textContent = t("editor.letterUi.characters", { count: v.length });
      enableAndSchedule();
    });

    const sigCanvas = el("canvas", {
      id: "st-letter-sig-canvas",
      className: "signature-pad-canvas",
      width: 320,
      height: 96,
      "aria-label": t("editor.letterUi.drawSignature"),
    });
    const sigCtx = sigCanvas.getContext?.("2d");
    if (sigCtx) {
      sigCtx.lineCap = "round";
      sigCtx.lineJoin = "round";
      sigCtx.lineWidth = 2.4;
      sigCtx.strokeStyle = "#d99aa8";
      if (l.signatureImage) {
        const img = new Image();
        img.onload = () => sigCtx.drawImage(img, 0, 0, sigCanvas.width, sigCanvas.height);
        img.src = l.signatureImage;
      }
      let drawing = false;
      const getPos = (e) => {
        const rect = sigCanvas.getBoundingClientRect();
        const scaleX = sigCanvas.width / Math.max(1, rect.width);
        const scaleY = sigCanvas.height / Math.max(1, rect.height);
        return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
      };
      sigCanvas.addEventListener("pointerdown", (e) => {
        drawing = true;
        sigCanvas.setPointerCapture?.(e.pointerId);
        const p = getPos(e);
        sigCtx.beginPath();
        sigCtx.moveTo(p.x, p.y);
      });
      sigCanvas.addEventListener("pointermove", (e) => {
        if (!drawing) return;
        const p = getPos(e);
        sigCtx.lineTo(p.x, p.y);
        sigCtx.stroke();
      });
      const finishStroke = () => {
        if (!drawing) return;
        drawing = false;
        try {
          l.signatureImage = sigCanvas.toDataURL("image/png");
          draft.features.loveLetter = true;
          scheduleUpdate({ immediateSave: true });
        } catch {}
      };
      sigCanvas.addEventListener("pointerup", finishStroke);
      sigCanvas.addEventListener("pointercancel", finishStroke);
      sigCanvas.addEventListener("pointerleave", finishStroke);
    }

    const clearSigBtn = el("button", {
      type: "button",
      className: "mini-btn",
      textContent: t("editor.letterUi.clearSignature"),
      onClick: () => {
        if (sigCtx) sigCtx.clearRect(0, 0, sigCanvas.width, sigCanvas.height);
        l.signatureImage = "";
        scheduleUpdate({ immediateSave: true });
      },
    });

    const modeSelect = el("select", { id: "st-letter-mode" }, [
      el("option", { value: "typed", textContent: t("editor.letterUi.typedOnly") }),
      el("option", { value: "handwritten", textContent: t("editor.letterUi.handwrittenOnly") }),
      el("option", { value: "both", textContent: t("editor.letterUi.both") }),
    ]);
    modeSelect.value = l.displayMode;
    modeSelect.addEventListener("change", () => {
      l.displayMode = normalizeLoveLetterMode(modeSelect.value);
      if (l.displayMode === "handwritten" || l.displayMode === "both") {
        l.handwritten.enabled = true;
      }
      enableAndSchedule();
    });

    const handwrittenSection = createHandwrittenLetterEditorSection({
      loveLetter: l,
      websiteId: config.id || "",
      onChange: (opts) => {
        if (l.handwritten?.pages?.length) {
          config.features.loveLetter = true;
        }
        modeSelect.value = normalizeLoveLetterMode(l.displayMode);
        scheduleUpdate(opts);
      },
      uploadLetterMedia: putHandwrittenLetterMedia,
      deleteMedia,
      getMediaUrl,
    });

    return el("div", { className: "studio-section" }, [
      el("div", { className: "inline-upload-row" }, [
        makeCheckbox(t("editor.letterUi.showTab"), config.features.loveLetter, (v) => { config.features.loveLetter = v; scheduleUpdate(); }),
        el("button", {
          type: "button",
          id: "studio-letter-preview-btn",
          className: "mini-btn",
          textContent: t("editor.letterUi.previewLetter"),
          onClick: () => {
            config.features.loveLetter = true;
            scheduleUpdate();
            closeButton?.click();
            document.querySelector("#tab-love-letter")?.click();
          },
        }),
      ]),
      makeField(t("editor.letterUi.presentation"), modeSelect, t("editor.letterUi.presentationHint")),
      makeEditorFolder(
        t("editor.letterUi.letterTitle"),
        `${(l.copy || "").length} chars`,
        [
          makeField(t("editor.letterUi.letterTitle"), makeTextInput("st-letter-title", l.title, t("nav.letter"), (v) => { l.title = v; enableAndSchedule(); })),
          makeField(t("editor.letterUi.greeting"), makeTextInput("st-letter-greet", l.greeting, t("editor.letterUi.greetingPlaceholder"), (v) => { l.greeting = v; enableAndSchedule(); })),
          el("div", { className: "form-field" }, [
            el("label", { for: "st-letter-body", textContent: t("editor.letterUi.body") }),
            bodyTa,
            countLabel,
          ]),
          el("div", { className: "editor-grid" }, [
            makeField(t("editor.letterUi.closing"), makeTextInput("st-letter-close", l.closing, t("editor.letterUi.closingPlaceholder"), (v) => { l.closing = v; enableAndSchedule(); })),
            makeField(t("editor.letterUi.signature"), makeTextInput("st-letter-sig", l.signature, t("editor.form.yourName"), (v) => { l.signature = v; enableAndSchedule(); })),
          ]),
          el("div", { className: "form-field signature-pad-wrap" }, [
            el("label", { for: "st-letter-sig-canvas", textContent: t("editor.letterUi.drawSignature") }),
            sigCanvas,
            el("div", { className: "signature-pad-actions" }, [
              el("small", { className: "field-hint", textContent: t("editor.letterUi.drawSignatureHint") }),
              clearSigBtn,
            ]),
          ]),
          makeField(t("editor.letterUi.postscript"), makeTextInput("st-letter-note", l.handwrittenNote, t("editor.letterUi.postscriptPlaceholder"), (v) => { l.handwrittenNote = v; enableAndSchedule(); })),
        ],
        { open: l.displayMode !== "handwritten" },
      ),
      makeEditorFolder(
        t("handwritten.editorTitle"),
        `${l.handwritten.pages.length} pages`,
        [handwrittenSection],
        { open: true },
      ),
    ]);
  }

  function renderDates() {
    const list = config.specialDates;
    const listWrap = el("div", { className: "studio-item-list" });

    if (!list.length) {
      listWrap.append(el("div", { className: "studio-empty" }, [
        el("p", { textContent: t("editor.form.noDates") }),
      ]));
    } else {
      list.forEach((ev, index) => {
        const catSel = el("select", {}, [
          el("option", { value: "anniversary", textContent: t("editor.dateUi.anniversary") }),
          el("option", { value: "meeting", textContent: t("editor.dateUi.firstMeeting") }),
          el("option", { value: "first-date", textContent: t("editor.dateUi.firstDate") }),
          el("option", { value: "birthday", textContent: t("editor.dateUi.birthday") }),
          el("option", { value: "trip", textContent: t("editor.dateUi.specialTrip") }),
          el("option", { value: "custom", textContent: t("editor.dateUi.custom") }),
        ]);
        catSel.value = ev.category || "custom";
        catSel.addEventListener("change", () => { ev.category = catSel.value; scheduleUpdate(); });

        listWrap.append(el("div", { className: "studio-item-card" }, [
          el("div", { className: "studio-item-head" }, [
            el("strong", { textContent: ev.name || `${t("editor.form.event")} ${index + 1}` }),
            el("div", { className: "studio-item-actions" }, [
              el("button", { type: "button", className: "mini-btn", textContent: "↑", disabled: index === 0 ? "disabled" : undefined, onClick: () => { if (moveItem(list, index, -1)) { scheduleUpdate({ immediateSave: true }); renderStudio(); } } }),
              el("button", { type: "button", className: "mini-btn", textContent: "↓", disabled: index === list.length - 1 ? "disabled" : undefined, onClick: () => { if (moveItem(list, index, 1)) { scheduleUpdate({ immediateSave: true }); renderStudio(); } } }),
              el("button", { type: "button", className: "mini-btn is-danger", textContent: t("editor.form.delete"), onClick: () => { list.splice(index, 1); scheduleUpdate({ immediateSave: true }); renderStudio(); } }),
            ]),
          ]),
          el("div", { className: "editor-grid" }, [
            makeField(t("editor.dateUi.eventName"), makeTextInput(`st-ev-n-${ev.id}`, ev.name, t("editor.dateUi.anniversary"), (v) => { ev.name = v; scheduleUpdate(); })),
            makeField(t("editor.dateUi.category"), catSel),
          ]),
          makeField(t("editor.form.date"), makeDateInput(`st-ev-d-${ev.id}`, ev.date, (v) => { ev.date = v; scheduleUpdate(); })),
          makeField(t("editor.form.description"), makeTextInput(`st-ev-desc-${ev.id}`, ev.description, t("editor.form.optionalNote"), (v) => { ev.description = v; scheduleUpdate(); })),
          makeCheckbox(t("editor.form.displayOnWebsite"), ev.display !== false, (v) => { ev.display = v; scheduleUpdate(); }),
        ]));
      });
    }

    return el("div", { className: "studio-section" }, [
      el("button", {
        type: "button",
        className: "entry-button full-width-btn",
        textContent: t("editor.dateUi.addDate"),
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
    const picker = el("div", { className: "theme-picker", role: "radiogroup", "aria-label": t("editor.form.colorTheme") });
    const activeId = themePresets[config.appearance?.preset] ? config.appearance.preset : "deep-wine";
    Object.values(themePresets).forEach((preset) => {
      const presetLabel = preset.id === "deep-wine"
        ? ["editor.form.deepWine", "editor.form.deepWineDescription"]
        : preset.id === "warm-cream"
          ? ["editor.form.warmCream", "editor.form.warmCreamDescription"]
          : preset.id === "starlit-sapphire"
            ? ["editor.form.starlitSapphire", "editor.form.starlitSapphireDescription"]
            : ["editor.form.midnightNavy", "editor.form.midnightNavyDescription"];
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
          el("strong", { textContent: t(presetLabel[0]) }),
          el("small", { textContent: t(presetLabel[1]) }),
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
      el("p", { className: "editor-section-note", textContent: t("editor.themeUi.note") }),
      picker,
      makeField(t("editor.themeUi.typography"), fontSel),
      makeField(t("editor.themeUi.background"), atmoSel),
      makeCheckbox(t("editor.themeUi.showDecorations"), config.appearance.showDecorations !== false, (v) => {
        config.appearance.showDecorations = v;
        scheduleUpdate();
      }),
      el("fieldset", {}, [
        el("legend", { textContent: t("editor.themeUi.tune") }),
        el("div", { className: "editor-grid" }, [
          makeField(t("editor.themeUi.primary"), accentInput),
          makeField(t("editor.themeUi.secondary"), secAccentInput),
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
      textContent: t("editor.games.uploadedPhotos", { count: mg.photoMediaIds.length }),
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
      const thumb = el("img", {
        className: "studio-thumb",
        alt: t("editor.games.cardPhotoAlt", { num: mIdx + 1 }),
      });
      getMediaUrl(mediaId).then((url) => { if (url) thumb.src = url; });
      mgMediaStrip.append(el("div", { className: "studio-item-head" }, [
        el("div", { className: "studio-thumb-head" }, [
          thumb,
          el("strong", { textContent: t("editor.games.cardPair", { num: mIdx + 1 }) }),
        ]),
        el("button", {
          type: "button",
          className: "mini-btn is-danger",
          textContent: t("editor.games.remove"),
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
      const correctSel = el("select", { "aria-label": t("editor.games.correctAnswer") }, [0, 1, 2, 3].map((i) => (
        el("option", { value: String(i), textContent: t("editor.games.option", { num: i + 1 }) })
      )));
      correctSel.value = String(q.correctIndex ?? 0);
      correctSel.addEventListener("change", () => { q.correctIndex = Number(correctSel.value); scheduleUpdate(); });

      const optsWrap = el("div", { className: "editor-grid" });
      for (let oIdx = 0; oIdx < 4; oIdx += 1) {
        optsWrap.append(makeField(t("editor.games.option", { num: oIdx + 1 }), makeTextInput(`st-lq-${qIdx}-${oIdx}`, q.options?.[oIdx] || "", t("editor.games.choice", { num: oIdx + 1 }), (v) => {
          if (!Array.isArray(q.options)) q.options = ["", "", "", ""];
          q.options[oIdx] = v;
          scheduleUpdate();
        })));
      }

      quizList.append(el("div", { className: "studio-item-card" }, [
        el("div", { className: "studio-item-head" }, [
          el("strong", {
            textContent: q.prompt === demoWebsite.loveQuiz.questions[qIdx]?.prompt
              ? t(`games.loveQuiz.q${qIdx + 1}Prompt`)
              : q.prompt || `${t("editor.games.question")} ${qIdx + 1}`,
          }),
          el("button", { type: "button", className: "mini-btn is-danger", textContent: t("dashboard.delete"), onClick: () => { lq.questions.splice(qIdx, 1); scheduleUpdate({ immediateSave: true }); renderStudio(); } }),
        ]),
        makeField(t("editor.games.question"), makeTextInput(`st-lq-p-${qIdx}`, q.prompt, t("editor.games.defaultQuestion"), (v) => { q.prompt = v; scheduleUpdate(); })),
        optsWrap,
        makeField(t("editor.games.correctAnswer"), correctSel),
      ]));
    });

    // Catch My Heart difficulty
    const diffSel = el("select", { id: "st-ch-diff" }, [
      el("option", { value: "gentle", textContent: t("editor.games.gentle") }),
      el("option", { value: "classic", textContent: t("editor.games.classic") }),
      el("option", { value: "lively", textContent: t("editor.games.lively") }),
    ]);
    diffSel.value = ch.difficulty || "classic";
    diffSel.addEventListener("change", () => { ch.difficulty = diffSel.value; scheduleUpdate(); });

    const durInput = el("input", { type: "number", id: "st-ch-dur", min: "25", max: "45", step: "5" });
    durInput.value = String(ch.durationSeconds || 35);
    durInput.addEventListener("input", () => { ch.durationSeconds = Number(durInput.value) || 35; scheduleUpdate(); });

    // Unscramble words editor
    const wordList = el("div", { className: "studio-item-list" });
    (ug.words || []).forEach((w, wIdx) => {
      const defaultWordIndex = demoWebsite.unscrambleGame.words.findIndex(
        (defaultWord) => defaultWord.id === w.id && defaultWord.word === w.word,
      );
      const wordValue = defaultWordIndex >= 0
        ? t(`editor.games.defaultWord${defaultWordIndex + 1}`)
        : w.word;
      wordList.append(el("div", { className: "studio-item-card" }, [
        el("div", { className: "studio-item-head" }, [
          el("strong", { textContent: wordValue || `${t("editor.games.word")} ${wIdx + 1}` }),
          el("button", { type: "button", className: "mini-btn is-danger", textContent: t("dashboard.delete"), onClick: () => { ug.words.splice(wIdx, 1); scheduleUpdate({ immediateSave: true }); renderStudio(); } }),
        ]),
        makeField(t("editor.games.word"), makeTextInput(`st-ug-w-${wIdx}`, wordValue, t("games.unscramble.defaultWord1"), (v) => { w.word = v.normalize("NFC").toLocaleUpperCase(); scheduleUpdate(); })),
        makeField(t("editor.games.clue"), makeTextInput(`st-ug-h-${wIdx}`, w.hint, t("editor.games.nicknameHint"), (v) => { w.hint = v; scheduleUpdate(); })),
      ]));
    });

    return el("div", { className: "studio-section" }, [
      makeEditorFolder(
        t("editor.games.memoryMatch"),
        config.features.memoryGame ? "Enabled" : "Off",
        [
          makeCheckbox(t("editor.games.enableMemoryMatch"), config.features.memoryGame, (v) => { config.features.memoryGame = v; mg.enabled = v; scheduleUpdate(); }),
          makeField(t("editor.games.artworkMode"), modeSel),
          el("div", { className: "inline-upload-row" }, [
            el("label", { className: "editor-reset mini-upload-btn", for: "st-mg-upload", textContent: t("editor.games.uploadCardPhotos") }),
            mgUploadInput,
            mgUploadStatus,
          ]),
          mgMediaStrip,
          makeField(t("editor.games.externalPhotoUrls"), makeTextarea("st-mg-urls", (mg.photoUrls || []).join("\n"), 2, "https://…", (v) => {
            mg.photoUrls = v.split(/\n|,/).map((s) => s.trim()).filter(Boolean).slice(0, 6);
            scheduleUpdate();
          })),
          makeField(t("editor.games.completionReveal"), makeTextarea("st-mg-reveal", mg.revealMessage, 2, t("editor.games.defaultRevealPlaceholder"), (v) => { mg.revealMessage = v; scheduleUpdate(); })),
        ],
        { open: true },
      ),
      makeEditorFolder(
        t("editor.games.loveQuiz"),
        `${(lq.questions || []).length} questions`,
        [
          makeCheckbox(t("editor.games.enableLoveQuiz"), config.features.loveQuiz !== false, (v) => { config.features.loveQuiz = v; lq.enabled = v; scheduleUpdate(); }),
          makeField(t("editor.games.finalSuccessMessage"), makeTextInput("st-lq-succ", lq.successMessage, t("editor.games.defaultSuccessPlaceholder"), (v) => { lq.successMessage = v; scheduleUpdate(); })),
          el("button", {
            type: "button",
            className: "editor-reset full-width-btn",
            textContent: t("editor.games.addQuestion"),
            onClick: () => {
              lq.questions.push({ id: makeId("q"), prompt: "", options: ["", "", "", ""], correctIndex: 0 });
              scheduleUpdate({ immediateSave: true });
              renderStudio();
            },
          }),
          quizList,
        ],
      ),
      makeEditorFolder(
        t("editor.games.catchHearts"),
        config.features.catchHearts !== false ? "Enabled" : "Off",
        [
          makeCheckbox(t("editor.games.enableCatchHearts"), config.features.catchHearts !== false, (v) => { config.features.catchHearts = v; ch.enabled = v; scheduleUpdate(); }),
          el("div", { className: "editor-grid" }, [
            makeField(t("editor.games.difficulty"), diffSel),
            makeField(t("editor.games.duration"), durInput),
          ]),
          makeField(t("editor.games.endMessage"), makeTextInput("st-ch-end", ch.endMessage, t("editor.games.defaultEndPlaceholder"), (v) => { ch.endMessage = v; scheduleUpdate(); })),
        ],
      ),
      makeEditorFolder(
        t("editor.games.unscramble"),
        `${(ug.words || []).length} words`,
        [
          makeCheckbox(t("editor.games.enableUnscramble"), config.features.unscrambleGame !== false, (v) => { config.features.unscrambleGame = v; ug.enabled = v; scheduleUpdate(); }),
          makeField(t("editor.games.finalMessage"), makeTextInput("st-ug-fin", ug.finalMessage, t("editor.games.defaultFinalPlaceholder"), (v) => { ug.finalMessage = v; scheduleUpdate(); })),
          el("button", {
            type: "button",
            className: "editor-reset full-width-btn",
            textContent: t("editor.games.addWord"),
            onClick: () => {
              ug.words.push({ id: makeId("w"), word: "", hint: "" });
              scheduleUpdate({ immediateSave: true });
              renderStudio();
            },
          }),
          wordList,
        ],
      ),
    ]);
  }

  function renderSurprises() {
    const p = config.proposal;
    const fg = config.flowerGarden;

    const flowerChecks = el("div", { className: "editor-grid" });
    Object.entries(fg.flowers).forEach(([id, flower]) => {
      const checked = !Array.isArray(fg.enabledFlowers) || fg.enabledFlowers.includes(id);
      const defaultFlower = demoWebsite.flowerGarden.flowers[id];
      const flowerLabel = defaultFlower && flower.label === defaultFlower.label
        ? t(`editor.surprisesUi.${id}`)
        : flower.label;
      flowerChecks.append(makeCheckbox(flowerLabel, checked, (isOn) => {
        const current = new Set(Array.isArray(fg.enabledFlowers) ? fg.enabledFlowers : Object.keys(fg.flowers));
        if (isOn) current.add(id);
        else if (current.size > 1) current.delete(id);
        fg.enabledFlowers = [...current];
        scheduleUpdate({ immediateSave: true });
        renderStudio();
      }));
    });

    const fgPaletteSel = el("select", { id: "st-fg-palette" }, [
      el("option", { value: "theme", textContent: t("editor.surprisesUi.matchTheme") }),
      el("option", { value: "crimson", textContent: t("editor.surprisesUi.crimsonRose") }),
      el("option", { value: "blush", textContent: t("editor.surprisesUi.blushPearl") }),
      el("option", { value: "gold", textContent: t("editor.surprisesUi.champagneGold") }),
      el("option", { value: "lavender", textContent: t("editor.surprisesUi.lavender") }),
    ]);
    fgPaletteSel.value = fg.palette || "theme";
    fgPaletteSel.addEventListener("change", () => { fg.palette = fgPaletteSel.value; scheduleUpdate(); });

    const fgDefaultSel = el("select", { id: "st-fg-default" }, Object.entries(fg.flowers).map(([id, f]) => (
      el("option", { value: id, textContent: demoWebsite.flowerGarden.flowers[id]?.label === f.label ? t(`editor.surprisesUi.${id}`) : f.label })
    )));
    fgDefaultSel.value = fg.defaultFlower || "rose";
    fgDefaultSel.addEventListener("change", () => { fg.defaultFlower = fgDefaultSel.value; scheduleUpdate(); });

    return el("div", { className: "studio-section" }, [
      makeEditorFolder(
        t("editor.surprisesUi.flowerGarden"),
        config.features.flowerGarden ? "Enabled" : "Off",
        [
          makeCheckbox(t("editor.surprisesUi.enableFlowerGarden"), config.features.flowerGarden, (v) => {
            config.features.flowerGarden = v;
            fg.enabled = v;
            scheduleUpdate();
          }),
          makeCheckbox(t("editor.surprisesUi.multilingualPetals"), fg.showLanguages !== false, (v) => {
            fg.showLanguages = v;
            scheduleUpdate();
          }),
          makeCheckbox(t("editor.surprisesUi.autoBloom"), fg.autoBloom !== false, (v) => {
            fg.autoBloom = v;
            scheduleUpdate();
          }),
          el("div", { className: "editor-grid" }, [
            makeField(t("editor.surprisesUi.palette"), fgPaletteSel),
            makeField(t("editor.surprisesUi.defaultFlower"), fgDefaultSel),
          ]),
          makeField(t("editor.surprisesUi.captionMessage"), makeTextInput("st-fg-sub", fg.subtitle, t("editor.surprisesUi.subtitlePlaceholder"), (v) => { fg.subtitle = v; scheduleUpdate(); })),
          el("div", { className: "form-field" }, [
            el("label", { textContent: t("editor.surprisesUi.availableFlowers") }),
            flowerChecks,
          ]),
        ],
        { open: true },
      ),
      makeEditorFolder(
        t("editor.surprisesUi.proposal"),
        config.features.proposal ? "Enabled" : "Off",
        [
          makeCheckbox(t("editor.surprisesUi.enableProposal"), config.features.proposal, (v) => {
            config.features.proposal = v;
            config.features.surprise = v;
            p.enabled = v;
            scheduleUpdate();
          }),
          makeField(t("editor.surprisesUi.proposalQuestion"), makeTextInput("st-p-q", p.title, t("editor.surprisesUi.proposalPlaceholder"), (v) => { p.title = v; scheduleUpdate(); })),
          makeField(t("editor.surprisesUi.supportNote"), makeTextInput("st-p-copy", p.copy, t("editor.surprisesUi.supportPlaceholder"), (v) => { p.copy = v; scheduleUpdate(); })),
          el("div", { className: "editor-grid" }, [
            makeField(t("editor.surprisesUi.yes"), makeTextInput("st-p-yes", p.yesLabel, t("editor.surprisesUi.yesPlaceholder"), (v) => { p.yesLabel = v; scheduleUpdate(); })),
            makeField(t("editor.surprisesUi.no"), makeTextInput("st-p-no", p.noLabel, t("editor.surprisesUi.noPlaceholder"), (v) => { p.noLabel = v; scheduleUpdate(); })),
          ]),
          makeCheckbox(t("editor.surprisesUi.runaway"), p.runawayEnabled !== false, (v) => { p.runawayEnabled = v; scheduleUpdate(); }),
          makeCheckbox(t("editor.surprisesUi.punchAnimation"), p.characterEnabled !== false, (v) => { p.characterEnabled = v; scheduleUpdate(); }),
          makeCheckbox(t("editor.surprisesUi.particleBurst"), p.burstEnabled !== false, (v) => { p.burstEnabled = v; scheduleUpdate(); }),
          makeField(t("editor.surprisesUi.dodgeMessages"), makeTextarea("st-p-msgs", (p.dodgeMessages || []).join("\n"), 2, t("editor.surprisesUi.dodgePlaceholder"), (v) => {
            p.dodgeMessages = v.split(/\n|,/).map((s) => s.trim()).filter(Boolean);
            scheduleUpdate();
          })),
          makeField(t("editor.surprisesUi.acceptanceMessage"), makeTextarea("st-p-acc", p.acceptanceMessage, 2, t("editor.surprisesUi.acceptancePlaceholder"), (v) => { p.acceptanceMessage = v; scheduleUpdate(); })),
          makeField(t("editor.surprisesUi.certificateTitle"), makeTextInput("st-p-cert", p.certificateTitle, t("editor.surprisesUi.certificatePlaceholder"), (v) => { p.certificateTitle = v; scheduleUpdate(); })),
          makeField(t("editor.surprisesUi.specialMessage"), makeTextInput("st-p-spec", p.certificateSpecialMessage, t("editor.surprisesUi.specialPlaceholder"), (v) => { p.certificateSpecialMessage = v; scheduleUpdate(); })),
          makeField(t("editor.surprisesUi.finalMessage"), makeTextInput("st-p-fin", p.certificateFinalMessage, t("editor.surprisesUi.congratulationsPlaceholder"), (v) => { p.certificateFinalMessage = v; scheduleUpdate(); })),
          makeCheckbox(t("editor.surprisesUi.thumbprintEnabled"), p.thumbprintEnabled !== false, (v) => { p.thumbprintEnabled = v; scheduleUpdate(); }),
          makeField(t("editor.surprisesUi.thumbprint"), makeTextInput("st-p-thumb", p.thumbprintFunnyMessage, t("editor.surprisesUi.thumbprintPlaceholder"), (v) => { p.thumbprintFunnyMessage = v; scheduleUpdate(); })),
          makeCheckbox(t("editor.surprisesUi.recipientSignEnabled"), p.recipientSignEnabled !== false, (v) => { p.recipientSignEnabled = v; scheduleUpdate(); }),
          makeField(t("editor.surprisesUi.disclaimer"), makeTextInput("st-p-disc", p.certificateDisclaimer, t("editor.surprisesUi.disclaimerPlaceholder"), (v) => { p.certificateDisclaimer = v; scheduleUpdate(); })),
        ],
      ),
      makeEditorFolder(
        t("editor.surprisesUi.heartRose"),
        config.features.heartRose !== false ? "Liquid Heart · Enabled" : "Off",
        [
          makeCheckbox(t("editor.surprisesUi.enableHeartRose"), config.features.heartRose !== false, (v) => { config.features.heartRose = v; scheduleUpdate(); }),
          makeField(t("editor.surprisesUi.roseMessage"), makeTextInput("st-hr-msg", config.heartRose?.message, t("editor.surprisesUi.roseMessagePlaceholder"), (v) => { config.heartRose.message = v; scheduleUpdate(); })),
        ],
      ),
      makeEditorFolder(
        t("editor.surprisesUi.referencePhotoTitle"),
        config.features.poseCamera !== false ? "Enabled" : "Off",
        [
          makeField(t("editor.surprisesUi.referencePhotoTitle"), createReferencePhotoEditor({
            value: config.poseCamera?.referencePhotoUrl || "",
            labels: {
              title: t("editor.surprisesUi.referencePhotoTitle"),
              placeholder: t("editor.surprisesUi.referencePhotoPlaceholder"),
              apply: t("editor.surprisesUi.referencePhotoApply"),
              clear: t("editor.surprisesUi.referencePhotoClear"),
              loading: t("editor.surprisesUi.referencePhotoLoading"),
              loaded: t("editor.surprisesUi.referencePhotoLoaded"),
              cleared: t("editor.surprisesUi.referencePhotoCleared"),
              failed: t("editor.surprisesUi.referencePhotoFailed"),
              previewAlt: t("editor.surprisesUi.referencePhotoPreviewAlt"),
            },
            onApply: (url) => { config.poseCamera.referencePhotoUrl = url; scheduleUpdate(); },
            onClear: () => { delete config.poseCamera.referencePhotoUrl; scheduleUpdate(); },
          })),
          makeCheckbox(t("editor.surprisesUi.enablePoseCamera"), config.features.poseCamera !== false, (v) => { config.features.poseCamera = v; scheduleUpdate(); }),
          el("p", { className: "field-hint", textContent: t("editor.surprisesUi.referencePhotoCameraHint") }),
        ],
      ),
      makeEditorFolder(
        t("editor.surprisesUi.robloxVideo"),
        config.features.robloxSurprise !== false ? "Enabled" : "Off",
        [
          makeCheckbox(t("editor.surprisesUi.enableRoblox"), config.features.robloxSurprise !== false, (v) => { config.features.robloxSurprise = v; scheduleUpdate(); }),
          makeField(t("editor.surprisesUi.videoUrl"), makeTextInput("st-rbx-url", config.robloxVideo?.src, "https://…/video.mp4", (v) => { config.robloxVideo.src = v; scheduleUpdate(); })),
          makeField(t("editor.surprisesUi.videoCaption"), makeTextInput("st-rbx-cap", config.robloxVideo?.caption, t("editor.surprisesUi.funnyClipPlaceholder"), (v) => { config.robloxVideo.caption = v; scheduleUpdate(); })),
        ],
      ),
      makeEditorFolder(
        t("editor.surprisesUi.littleExtras"),
        config.features.optionalSurprises !== false ? "Enabled" : "Off",
        [
          makeCheckbox(t("editor.surprisesUi.enableExtras"), config.features.optionalSurprises !== false, (v) => { config.features.optionalSurprises = v; scheduleUpdate(); }),
          makeCheckbox(t("editor.surprisesUi.virtualHug"), config.optionalSurprises?.virtualHugEnabled !== false, (v) => { config.optionalSurprises.virtualHugEnabled = v; scheduleUpdate(); }),
          makeCheckbox(t("editor.surprisesUi.scratchCard"), config.optionalSurprises?.scratchCardEnabled !== false, (v) => { config.optionalSurprises.scratchCardEnabled = v; scheduleUpdate(); }),
          makeField(t("editor.surprisesUi.scratchMessage"), makeTextInput("st-sc-msg", config.optionalSurprises?.scratchCardMessage, t("editor.surprisesUi.scratchPlaceholder"), (v) => { config.optionalSurprises.scratchCardMessage = v; scheduleUpdate(); })),
          makeCheckbox(t("editor.surprisesUi.randomCompliments"), config.optionalSurprises?.complimentsEnabled !== false, (v) => { config.optionalSurprises.complimentsEnabled = v; scheduleUpdate(); }),
          makeField(
            t("editor.surprisesUi.customReminders"),
            makeTextarea(
              "st-custom-reminders",
              Array.isArray(config.optionalSurprises?.compliments) ? config.optionalSurprises.compliments.join("\n") : "",
              4,
              t("editor.surprisesUi.reminderPlaceholder"),
              (v) => {
                config.optionalSurprises = config.optionalSurprises || {};
                config.optionalSurprises.compliments = v.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
                scheduleUpdate();
              },
            ),
            t("editor.surprisesUi.reminderHint"),
          ),
        ],
      ),
      makeEditorFolder(
        t("editor.surprisesUi.museumRooms"),
        `${(config.museum?.rooms || []).length} rooms`,
        [
          makeCheckbox(t("editor.surprisesUi.enableMuseum"), config.museum?.enabled !== false, (v) => { config.museum.enabled = v; scheduleUpdate(); }),
          ...(config.museum?.rooms || []).map((room) => {
            const defaultRoom = demoWebsite.museum.rooms.find(
              (item) => item.id === room.id && item.title === room.title,
            );
            const roomTitle = defaultRoom ? t(`editor.surprisesUi.roomTitles.${room.id}`) : room.title;
            return makeField(
              roomTitle,
              makeTextarea(`st-mus-${room.id}`, room.content, 2, t("editor.surprisesUi.roomContent", { title: roomTitle }), (v) => { room.content = v; scheduleUpdate(); }),
            );
          }),
        ],
      ),
    ]);
  }

  function renderPrivacy() {
    const apiBase = getApiBase();
    const shareInfo = buildPublishedShareUrl(config, {
      draftKey,
      customBaseUrl: config.publishing?.customBaseUrl || "",
    });
    const isPublished = config.publishing?.status === "published" && Boolean(config.publishing?.slug || config.publishing?.publishedUrl);
    let previewUrl = shareInfo.portableUrl;
    if (isPublished) {
      if (config.publishing?.slug && !config.publishing?.customBaseUrl) {
        const canonicalPublic = new URL(window.location.origin + window.location.pathname);
        canonicalPublic.searchParams.set("public", config.publishing.slug);
        previewUrl = canonicalPublic.toString();
      } else if (config.publishing?.publishedUrl && !config.publishing.publishedUrl.includes("?w=")) {
        previewUrl = config.publishing.publishedUrl;
      }
    }

    let sessionPassword = "";
    const pwStatusEl = el("small", {
      className: "field-hint",
      textContent: config.password.enabled
        ? t("editor.shareUi.passwordActive")
        : t("editor.shareUi.passwordOff"),
    });

    const pwInput = el("input", {
      id: "st-en-pw",
      type: "password",
      value: "",
      placeholder: t(config.password.enabled ? "editor.shareUi.replaceSecret" : "editor.shareUi.enterSecret"),
      autocomplete: "new-password",
    });

    const togglePwBtn = el("button", {
      type: "button",
      className: "mini-btn",
      textContent: t("editor.shareUi.show"),
      onClick: () => {
        const nextType = pwInput.type === "password" ? "text" : "password";
        pwInput.type = nextType;
        togglePwBtn.textContent = nextType === "password" ? t("editor.shareUi.show") : t("editor.hide");
      },
    });

    function buildInvitation(link, secret) {
      return [
        t("editor.shareUi.invitationIntro"),
        "",
        t("editor.shareUi.openWorld"),
        link || t("editor.shareUi.previewLinkPlaceholder"),
        "",
        t("editor.shareUi.invitationSecret"),
        secret || t("editor.shareUi.passwordPlaceholder"),
        "",
        t("editor.shareUi.invitationReminder"),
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
      textContent: t("editor.shareUi.generate"),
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
      textContent: t("editor.shareUi.savePassword"),
      onClick: async () => {
        const nextPw = pwInput.value.trim();
        if (!nextPw) {
          pwStatusEl.textContent = t("editor.enterSecretFirst");
          return;
        }
        if (nextPw.length < 4) {
          pwStatusEl.textContent = "Passcode must be at least 4 characters long.";
          return;
        }
        if (nextPw.toLowerCase().replace(/\s+/g, "") === "ourlittleworld") {
          pwStatusEl.textContent = "Choose a personal passcode instead of the default demo word.";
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
      textContent: t("editor.shareUi.disableProtection"),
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
      textContent: t("editor.shareUi.copyPreviewLink"),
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
      textContent: t("editor.shareUi.copyPassword"),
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
      textContent: t("editor.shareUi.copyInvitation"),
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
      textContent: t("editor.shareUi.shareInvitation"),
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
    const shareTabBar = el("div", { className: "share-tab-bar", role: "tablist", "aria-label": t("editor.shareUi.sharingMethods") });
    const shareTabBody = el("div", { className: "share-tab-body" });

    const pubBadge = el("span", {
      className: `share-status-pill ${isPublished ? "is-published" : "is-draft"}`,
      textContent: isPublished ? t("editor.shareUi.published") : t("editor.shareUi.unpublished"),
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
      document.createTextNode(` ${t("editor.shareUi.includePasscode")}`),
    ]);
    const emailStatusEl = el("small", { className: "field-hint", textContent: "" });
    const mailtoLink = el("a", {
      className: "editor-reset",
      textContent: t("editor.shareUi.mailFallback"),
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
      textContent: t("editor.shareUi.sendInvitation"),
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
      textContent: t("editor.shareUi.whatsapp"),
    });
    whatsappBtn.addEventListener("click", async (event) => {
      event.preventDefault();
      if (await confirmBeforeShare()) window.open(whatsappBtn.href, "_blank", "noopener,noreferrer");
    });

    function renderShareTab() {
      shareTabBar.replaceChildren();
      [
        { id: "link", label: t("editor.shareUi.link") },
        { id: "email", label: t("editor.shareUi.email") },
        { id: "qr", label: t("editor.shareUi.qrCode") },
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
          makeField(t("editor.shareUi.recipientUrl"), el("input", { type: "text", readonly: "readonly", value: previewUrl })),
          el("div", { className: "inline-upload-row" }, [copyLinkBtn, whatsappBtn, shareInviteBtn]),
          el("small", { className: "field-hint", textContent: t("editor.shareUi.linkHint") }),
        );
      } else if (activeShareTab === "email") {
        updateMailto();
        shareTabBody.append(
          makeField(t("editor.shareUi.recipientEmail"), recipientEmailInput),
          makeField(t("editor.shareUi.invitationMessage"), inviteBox),
          includePwWrap,
          el("div", { className: "inline-upload-row" }, [sendEmailBtn, copyInviteBtn, mailtoLink]),
          emailStatusEl,
        );
      } else {
        const qrUrl = previewUrl;
        const canEncodeQr = Boolean(qrUrl) && getQrByteLength(qrUrl) <= QR_MAX_BYTES && !qrUrl.includes("?w=");
        if (!canEncodeQr) {
          const msg = el("p", {
            className: "field-hint",
            textContent: t("editor.shareUi.qrPublishNeeded"),
          });
          const pubForQrBtn = el("button", {
            type: "button",
            className: "entry-button",
            textContent: t("editor.shareUi.qrPublishBtn"),
            onClick: async () => {
              pubForQrBtn.disabled = true;
              const result = await publishOnline({ copyToClipboard: false });
              if (result) renderStudio();
              else pubForQrBtn.disabled = false;
            },
          });
          shareTabBody.append(msg, el("div", { className: "inline-upload-row" }, [pubForQrBtn]));
        } else {
          const qrCanvas = el("canvas", { className: "share-qr-canvas", "aria-label": "QR code for published website" });
          const dlBtn = el("button", {
            type: "button",
            className: "entry-button",
            textContent: t("editor.shareUi.giftCard"),
            onClick: async () => {
              if (await confirmBeforeShare()) {
                downloadQrPng(qrUrl, `${config.publishing?.slug || "our-little-world"}-card.png`, config.title || "For Someone Special");
              }
            },
          });
          const dlPlainBtn = el("button", {
            type: "button",
            className: "editor-reset",
            textContent: t("editor.shareUi.downloadQr"),
            onClick: async () => {
              if (!(await confirmBeforeShare())) return;
              const offscreen = document.createElement("canvas");
              renderQrToCanvas(offscreen, qrUrl, { size: 640, marginModules: 4 });
              const a = document.createElement("a");
              a.download = `${config.publishing?.slug || "our-little-world"}-qr.png`;
              a.href = offscreen.toDataURL("image/png");
              a.click();
            },
          });
          const qrWrap = el("div", { className: "share-qr-wrap" }, [qrCanvas]);
          const qrDestField = makeField(
            t("editor.shareUi.qrDestination"),
            el("input", { type: "text", readonly: "readonly", value: qrUrl }),
          );
          shareTabBody.append(
            qrWrap,
            qrDestField,
            el("div", { className: "inline-upload-row" }, [dlBtn, dlPlainBtn, copyLinkBtn]),
            el("small", { className: "field-hint", textContent: t("editor.shareUi.qrHint") }),
          );
          requestAnimationFrame(() => {
            renderQrToCanvas(qrCanvas, qrUrl, { size: 240, marginModules: 4 });
          });
        }
      }
    }

    sharePanelWrap.append(shareTabBar, shareTabBody);
    renderShareTab();

    return el("div", { className: "studio-section" }, [
      el("fieldset", {}, [
        el("legend", { textContent: t("editor.shareUi.shareWith") }),
        el("div", { className: "inline-upload-row" }, [
          pubBadge,
          el("a", {
            className: "editor-reset",
            href: previewUrl,
            target: "_blank",
            rel: "noopener noreferrer",
            textContent: t("editor.shareUi.previewWebsite"),
          }),
        ]),
        sharePanelWrap,
      ]),
      el("fieldset", {}, [
        el("legend", { textContent: t("editor.shareUi.secretProtection") }),
        pwStatusEl,
        el("div", { className: "form-field" }, [
          el("label", { for: "st-en-pw", textContent: t("editor.shareUi.secretWord") }),
          el("div", { className: "inline-upload-row" }, [pwInput, togglePwBtn, generateBtn, copyPwBtn]),
        ]),
        el("div", { className: "inline-upload-row" }, [savePwBtn, disablePwBtn]),
      ]),
      el("fieldset", {}, [
        el("legend", { textContent: t("editor.shareUi.guestProtection") }),
        (() => {
          const ga = config.guestAccess || { enabled: false, code: "" };
          const guestStatus = el("small", {
            className: "field-hint",
            textContent: ga.enabled && ga.code
              ? t("editor.shareUi.guestEnabled", { code: ga.code })
              : t("editor.shareUi.guestDisabled"),
          });
          const guestToggle = el("input", { type: "checkbox" });
          guestToggle.checked = Boolean(ga.enabled);
          const guestCodeReadout = el("input", {
            type: "text",
            readonly: "readonly",
            value: ga.enabled && ga.code ? ga.code : t("editor.shareUi.invalidatedGuestPasscode"),
            "aria-label": t("editor.shareUi.currentGuestPasscode"),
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
                ? data.guestAccess.code || t("editor.shareUi.generateGuestPasscode")
                : t("editor.shareUi.invalidatedGuestPasscode");
              guestStatus.textContent = data.guestAccess.enabled
                ? t("editor.shareUi.guestVisible", { code: data.guestAccess.code })
                : t("editor.shareUi.guestOff");
              onChange();
            } catch (err) {
              guestToggle.checked = Boolean(config.guestAccess?.enabled);
              guestStatus.textContent = err.message || "Could not update guest access.";
            }
          }

          guestToggle.addEventListener("change", () => {
            if (guestToggle.checked) {
              const confirmed = window.confirm(
                t("editor.shareUi.confirmGuestVisibility"),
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
            textContent: t("editor.shareUi.regenerateGuest"),
            onClick: () => void updateGuestAccess(true, true),
          });

          return el("div", { className: "studio-guest-access-wrap" }, [
            el("label", { className: "editor-check" }, [
              guestToggle,
              document.createTextNode(` ${t("editor.shareUi.showGuestPasscode")}`),
            ]),
            makeField(t("editor.shareUi.guestPasscodeLabel"), guestCodeReadout),
            el("div", { className: "inline-upload-row" }, [regenBtn]),
            guestStatus,
          ]);
        })(),
      ]),
      el("fieldset", {}, [
        el("legend", { textContent: t("editor.shareUi.recipientGate") }),
        makeCheckbox(t("editor.shareUi.enableEntry"), config.features.entryLock, (v) => { config.features.entryLock = v; scheduleUpdate(); }),
        makeCheckbox(t("editor.shareUi.attribution"), config.privacy?.showAttribution !== false, (v) => {
          config.privacy.showAttribution = v;
          scheduleUpdate();
        }),
      ]),
      makeField(t("editor.shareUi.welcomeHeading"), makeTextInput("st-en-title", config.entry.title, "Our Little World", (v) => { config.entry.title = v; scheduleUpdate(); })),
      makeField(t("editor.shareUi.welcomeText"), makeTextInput("st-en-copy", config.entry.copy, t("editor.shareUi.welcomePlaceholder"), (v) => { config.entry.copy = v; scheduleUpdate(); })),
      makeField(t("editor.shareUi.passwordHint"), makeTextInput("st-en-hint", config.entry.hint, t("editor.shareUi.hintPlaceholder"), (v) => { config.entry.hint = v; scheduleUpdate(); })),
      makeField(t("editor.shareUi.incorrectMessage"), makeTextInput("st-en-err", config.password.wrongMessage, t("editor.shareUi.incorrectPlaceholder"), (v) => { config.password.wrongMessage = v; scheduleUpdate(); })),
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
    const importMsg = el("small", { className: "field-hint", textContent: t("editor.settingsUi.importNote") });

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
    const bestShareUrl = (shareInfo.recommendedMode === "hosted" && shareInfo.canonicalUrl)
      ? shareInfo.canonicalUrl
      : shareInfo.portableUrl;
    if (isPublished && config.publishing?.publishedUrl && shareInfo.recommendedMode !== "hosted") {
      shareInfo.portableUrl = config.publishing.publishedUrl;
    } else {
      shareInfo.portableUrl = bestShareUrl;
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
          ? t("editor.settingsUi.publishedLocal")
          : t("editor.settingsUi.publishedOnline"))
        : t("editor.settingsUi.draftPrivate"),
    });

    const mediaNotice = shareInfo.hasLocalOnlyMedia
      ? el("small", {
        className: "field-hint",
        textContent: t("editor.settingsUi.mediaPrivate"),
      })
      : null;

    return el("div", { className: "studio-section" }, [
      el("fieldset", {}, [
        el("legend", { textContent: t("editor.settingsUi.publish") }),
        el("div", { className: "studio-item-head" }, [
          el("span", {
            className: `dashboard-badge${isPublished ? " is-published" : ""}`,
            textContent: isPublished ? t("editor.settingsUi.statusPublished") : t("editor.settingsUi.statusDraft"),
          }),
          el("button", {
            type: "button",
            className: isPublished ? "editor-reset" : "entry-button",
            textContent: isPublished ? t("editor.settingsUi.revert") : t("editor.settingsUi.publishOnline"),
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
        makeField(t("editor.settingsUi.shareUrl"), urlOutput),
        el("div", { className: "editor-grid" }, [
          el("button", {
            type: "button",
            className: "editor-reset",
            textContent: t("editor.settingsUi.copyLink"),
            onClick: async () => {
              const latest = buildPublishedShareUrl(config, {
                draftKey,
                customBaseUrl: config.publishing?.customBaseUrl || "",
              });
              const preferredUrl = latest.recommendedMode === "hosted" ? latest.canonicalUrl : latest.portableUrl;
              urlOutput.value = isPublished && config.publishing?.publishedUrl && latest.recommendedMode !== "hosted"
                ? config.publishing.publishedUrl
                : preferredUrl;
              try {
                await navigator.clipboard.writeText(urlOutput.value);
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
            textContent: t("editor.settingsUi.openLive"),
            onClick: () => {
              const latest = publishOnline({ copyToClipboard: false });
              const liveUrl = config.publishing?.publishedUrl || latest.localLiveUrl;
              window.open(liveUrl, "_blank", "noopener") || (window.location.href = liveUrl);
            },
          }),
        ]),
        makeField(
          t("editor.settingsUi.customDomain"),
          makeTextInput("st-pub-url", config.publishing?.customBaseUrl || "", "https://your-site.netlify.app", (v) => {
            config.publishing.customBaseUrl = v.trim();
            const updated = buildPublishedShareUrl(config, {
              draftKey,
              customBaseUrl: config.publishing.customBaseUrl,
            });
            const preferred = updated.recommendedMode === "hosted" ? updated.canonicalUrl : updated.portableUrl;
            urlOutput.value = preferred;
            config.publishing.publishedUrl = preferred;
            scheduleUpdate();
          }),
          t("editor.settingsUi.domainHint"),
        ),
        pubUrlMsg,
        mediaNotice,
      ]),
      el("div", { className: "editor-grid" }, [
        el("button", { type: "button", className: "entry-button", textContent: t("editor.settingsUi.saveNow"), onClick: () => persistNow("Saved") }),
        el("button", { type: "button", className: "editor-reset", textContent: t("editor.settingsUi.resetSection"), onClick: resetCurrentSection }),
      ]),
      el("fieldset", {}, [
        el("legend", { textContent: t("editor.settingsUi.exportImport") }),
        el("div", { className: "editor-grid" }, [
          el("button", {
            type: "button",
            className: "editor-reset",
            textContent: t("editor.settingsUi.export"),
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
          el("label", { className: "editor-reset mini-upload-btn", for: "st-import-json", textContent: t("editor.settingsUi.import") }),
        ]),
        importInput,
        importMsg,
      ]),
      el("fieldset", {}, [
        el("legend", { textContent: t("editor.settingsUi.dangerZone") }),
        el("button", {
          type: "button",
          className: "editor-reset dashboard-delete full-width-btn",
          textContent: t("editor.settingsUi.resetWebsite"),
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
        t("editor.voiceUi.show"),
        Boolean(config.features.voiceNotes && vn.enabled),
        (v) => {
          config.features.voiceNotes = v;
          vn.enabled = v;
          scheduleUpdate();
        },
      ),
      makeField(t("editor.voiceUi.title"), makeTextInput("st-vn-title", vn.title, t("editor.voiceUi.defaultTitle"), (v) => { vn.title = v; scheduleUpdate(); })),
      makeField(t("editor.voiceUi.subtitle"), makeTextInput("st-vn-subtitle", vn.subtitle, t("editor.voiceUi.defaultSubtitle"), (v) => { vn.subtitle = v; scheduleUpdate(); })),
      section,
    ]);
  }

  function renderBonusCorner() {
    config.bonusCorner = normalizeBonusCornerConfig(config.bonusCorner);
    const bc = config.bonusCorner;
    return el("div", { className: "studio-section" }, [
      makeCheckbox(
        t("editor.bonusUi.enable"),
        Boolean(config.features.bonusCorner && bc.enabled),
        (v) => {
          config.features.bonusCorner = v;
          bc.enabled = v;
          scheduleUpdate();
        },
      ),
      el("p", {
        className: "field-hint",
        textContent: t("editor.bonusUi.description"),
      }),
      makeField(t("editor.bonusUi.title"), makeTextInput("st-bc-title", bc.title, t("editor.bonusUi.defaultTitle"), (v) => { bc.title = v; scheduleUpdate(); })),
      makeField(t("editor.bonusUi.subtitle"), makeTextInput("st-bc-subtitle", bc.subtitle, t("editor.bonusUi.defaultSubtitle"), (v) => { bc.subtitle = v; scheduleUpdate(); })),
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

  let studioTabGlide = null;
  function renderStudio() {
    syncPublishHeaderBtn();
    syncBackButtonLabel();
    const prevContent = bodyEl.querySelector(".studio-content");
    const prevNav = bodyEl.querySelector(".studio-nav");
    const prevScrollTop = prevContent ? prevContent.scrollTop : 0;
    const prevNavScrollTop = prevNav ? prevNav.scrollTop : 0;
    const prevNavScrollLeft = prevNav ? prevNav.scrollLeft : 0;

    studioTabGlide?.destroy();
    const active = RENDERERS[activeSection] || RENDERERS.identity;
    if (titleEl) titleEl.textContent = t(`editor.tabs.${EDITOR_TAB_KEYS[activeSection]}`);
    const nav = renderNav();
    const content = el("div", { className: "studio-content" }, [...renderStatusBanners(), active.render()]);
    bodyEl.replaceChildren(nav, content);
    studioTabGlide = attachTabPillGlide(nav, ".studio-nav-btn.is-active");

    if (prevScrollTop > 0) content.scrollTop = prevScrollTop;
    if (prevNavScrollTop > 0) nav.scrollTop = prevNavScrollTop;
    if (prevNavScrollLeft > 0) nav.scrollLeft = prevNavScrollLeft;
  }

  renderStudio();

  const modeEditor = new URLSearchParams(window.location.search).get("mode") === "editor";
  if (modeEditor && canEdit) openEditor();
}
