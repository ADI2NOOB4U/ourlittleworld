import {
  themePresets,
  MUSIC_SECTIONS,
  normalizeWebsiteConfig,
  validateImportedConfig,
} from "../data/content.js";
import {
  putMedia,
  deleteMedia,
  getMediaUrl,
  pruneUnusedMediaUrls,
  buildPublishedShareUrl,
  isValidImageFile,
  isValidAudioFile,
  saveDraftToStorage,
} from "./storage.js";
import { previewTrack, stopPreview, setPlaylistConfig } from "./music.js";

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
      { id: "letter", label: "Love Letter" },
    ],
  },
  {
    label: "Personalization",
    items: [
      { id: "dates", label: "Special Dates" },
      { id: "appearance", label: "Appearance" },
    ],
  },
  {
    label: "Interactive",
    items: [
      { id: "games", label: "Games" },
      { id: "surprises", label: "Surprises" },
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
  canEdit = false,
  onEditRequest = () => {},
  onImportAsNew = null,
  onChange = () => {},
}) {
  const panel = document.querySelector("#editor-panel");
  const toggle = document.querySelector("#editor-toggle");
  const closeButton = document.querySelector("#editor-close");
  const bodyEl = document.querySelector("#studio-body");
  const titleEl = document.querySelector("#studio-active-title");
  const statusEl = document.querySelector("#editor-status");
  const publishBtn = document.querySelector("#studio-publish-btn");

  if (!panel || !bodyEl) return;

  let activeSection = "identity";
  let lastEditorFocus = null;
  let saveTimer = null;

  function setStatus(text, tone = "saved") {
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.dataset.tone = tone;
  }

  function persistNow(label = "Saved") {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    const result = saveDraftToStorage(draftKey, config);
    if (result.ok) setStatus(label, "saved");
    else setStatus(result.error, "error");
    return result;
  }

  function syncPublishHeaderBtn() {
    if (!publishBtn) return;
    const isPub = config.publishing?.status === "published";
    publishBtn.textContent = isPub ? "Published" : "Publish";
    publishBtn.setAttribute("aria-pressed", String(isPub));
  }

  function publishOnline({ copyToClipboard = true } = {}) {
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
    persistNow("Published online!");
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
      activeSection = "settings";
    }
    renderStudio();
  });

  function scheduleUpdate({ immediateRender = true, immediateSave = false } = {}) {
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
    }, 350);
  }

  function openEditor() {
    if (!panel.hidden) return;
    lastEditorFocus = document.activeElement;
    panel.hidden = false;
    toggle?.setAttribute("aria-expanded", "true");
    renderStudio();
    closeButton?.focus();
  }

  function closeEditor() {
    if (panel.hidden) return;
    panel.hidden = true;
    toggle?.setAttribute("aria-expanded", "false");
    if (lastEditorFocus?.focus) lastEditorFocus.focus();
    lastEditorFocus = null;
  }

  toggle?.addEventListener("click", () => {
    if (!canEdit) {
      onEditRequest();
      return;
    }
    panel.hidden ? openEditor() : closeEditor();
  });

  closeButton?.addEventListener("click", closeEditor);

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
            activeSection = item.id;
            renderStudio();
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
    return el("div", { className: "studio-section" }, [
      el("p", { className: "editor-section-note", textContent: "Set the core identity for this website. Empty fields fall back to clean defaults." }),
      makeField("Website title", makeTextInput("st-title", c.title, "Our Little World", (v) => {
        c.title = v;
        if (!c.identity.browserTitle || c.identity.browserTitle === freshTemplate.title) c.identity.browserTitle = v;
        scheduleUpdate();
      })),
      makeField("Browser page title", makeTextInput("st-browser-title", c.identity.browserTitle, "Our Little World", (v) => {
        c.identity.browserTitle = v;
        scheduleUpdate();
      })),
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
            photoStatus.textContent = "Processing image…";
            if (entry.photoId) await deleteMedia(entry.photoId);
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

    const uploadMsg = el("small", { className: "field-hint", textContent: "JPG, PNG, or WEBP up to 10 MB. Stored locally in IndexedDB (not cloud storage)." });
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
      uploadMsg.textContent = `Processing ${files.length} image${files.length === 1 ? "" : "s"}…`;
      let added = 0;
      const errors = [];
      for (const file of files) {
        const check = isValidImageFile(file);
        if (!check.valid) {
          errors.push(`${file.name}: ${check.error}`);
          continue;
        }
        try {
          const saved = await putMedia(config.id, file, "image");
          memories.items.push({
            id: makeId("mem"),
            title: file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "),
            caption: "",
            date: "",
            mediaId: saved.id,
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
        : `Uploaded ${added} image${added === 1 ? "" : "s"}.`;
      if (added) renderStudio();
    });

    const listWrap = el("div", { className: "studio-item-list" });
    if (!memories.items.length) {
      listWrap.append(el("div", { className: "studio-empty" }, [
        el("p", { textContent: "No memories uploaded yet. Upload your first photo above." }),
      ]));
    } else {
      memories.items.forEach((item, index) => {
        const thumb = el("img", { className: "studio-thumb", alt: item.title || "Memory preview" });
        if (item.url) thumb.src = item.url;
        else if (item.mediaId) {
          getMediaUrl(item.mediaId).then((url) => { if (url) thumb.src = url; });
        }

        const card = el("div", { className: "studio-item-card" }, [
          el("div", { className: "studio-item-head" }, [
            el("div", { className: "studio-thumb-head" }, [
              thumb,
              el("strong", { textContent: item.title || `Memory ${index + 1}` }),
            ]),
            el("div", { className: "studio-item-actions" }, [
              el("button", { type: "button", className: "mini-btn", textContent: "↑", disabled: index === 0 ? "disabled" : undefined, onClick: () => { if (moveItem(memories.items, index, -1)) { scheduleUpdate({ immediateSave: true }); renderStudio(); } } }),
              el("button", { type: "button", className: "mini-btn", textContent: "↓", disabled: index === memories.items.length - 1 ? "disabled" : undefined, onClick: () => { if (moveItem(memories.items, index, 1)) { scheduleUpdate({ immediateSave: true }); renderStudio(); } } }),
              el("button", { type: "button", className: "mini-btn is-danger", textContent: "Delete", onClick: async () => { if (item.mediaId) await deleteMedia(item.mediaId); memories.items.splice(index, 1); scheduleUpdate({ immediateSave: true }); renderStudio(); } }),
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

    return el("div", { className: "studio-section" }, [
      makeCheckbox("Enable Memories gallery", config.features.memories, (v) => { config.features.memories = v; scheduleUpdate(); }),
      makeField("Gallery layout", layoutSel),
      el("div", { className: "upload-drop-area" }, [
        el("label", { className: "entry-button full-width-btn", for: "st-mem-upload", textContent: "+ Upload photos" }),
        fileInput,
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
        const audioHint = el("small", { className: "field-hint", textContent: track.mediaId ? "Local audio file stored in IndexedDB" : "Use a direct HTTPS audio URL or upload a local file" });

        audioInput.addEventListener("change", async () => {
          const file = audioInput.files?.[0];
          if (!file) return;
          const check = isValidAudioFile(file);
          if (!check.valid) {
            audioHint.textContent = check.error;
            return;
          }
          try {
            audioHint.textContent = "Processing audio…";
            if (track.mediaId) await deleteMedia(track.mediaId);
            const saved = await putMedia(config.id, file, "audio");
            track.mediaId = saved.id;
            if (!track.title) track.title = file.name.replace(/\.[^.]+$/, "");
            track.src = "";
            audioHint.textContent = `Uploaded: ${saved.name}`;
            scheduleUpdate({ immediateSave: true });
            renderStudio();
          } catch (err) {
            audioHint.textContent = err.message || "Audio upload failed.";
          }
        });

        const sectionChecks = el("div", { className: "section-chip-grid" });
        MUSIC_SECTIONS.forEach((sec) => {
          const active = Array.isArray(track.sectionAssignments) && track.sectionAssignments.includes(sec.id);
          sectionChecks.append(el("button", {
            type: "button",
            className: `chip-toggle${active ? " is-active" : ""}`,
            "aria-pressed": String(active),
            textContent: sec.label,
            onClick: () => {
              if (!Array.isArray(track.sectionAssignments)) track.sectionAssignments = [];
              if (active) {
                track.sectionAssignments = track.sectionAssignments.filter((s) => s !== sec.id);
              } else {
                // Keep one track assigned per section for clarity.
                pl.tracks.forEach((other) => {
                  if (other.id !== track.id && Array.isArray(other.sectionAssignments)) {
                    other.sectionAssignments = other.sectionAssignments.filter((s) => s !== sec.id);
                  }
                });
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
              el("button", { type: "button", className: "mini-btn is-danger", textContent: "Delete", onClick: async () => { stopPreview(); if (track.mediaId) await deleteMedia(track.mediaId); pl.tracks.splice(index, 1); if (pl.defaultTrackId === track.id) pl.defaultTrackId = pl.tracks[0]?.id || ""; scheduleUpdate({ immediateSave: true }); renderStudio(); } }),
            ]),
          ]),
          el("div", { className: "editor-grid" }, [
            makeField("Track title", makeTextInput(`st-tr-t-${track.id}`, track.title, "Song title", (v) => { track.title = v; scheduleUpdate(); })),
            makeField("Artist", makeTextInput(`st-tr-a-${track.id}`, track.artist, "Artist name", (v) => { track.artist = v; scheduleUpdate(); })),
          ]),
          makeField("Audio URL", makeTextInput(`st-tr-u-${track.id}`, track.src, "https://…/song.mp3", (v) => { track.src = v; if (v) track.mediaId = ""; scheduleUpdate(); })),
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
          el("div", { className: "form-field" }, [
            el("label", { textContent: "Assign to sections" }),
            sectionChecks,
          ]),
        ]));
      });
    }

    return el("div", { className: "studio-section" }, [
      el("p", { className: "editor-section-note", textContent: "Uses the single persistent audio player with smooth crossfade. Only use audio you have rights to share." }),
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
      el("button", {
        type: "button",
        className: "entry-button full-width-btn",
        textContent: "+ Add track",
        onClick: () => {
          const newTrack = {
            id: makeId("track"),
            title: "",
            artist: "",
            src: "",
            mediaId: "",
            sectionAssignments: [],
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
    const countLabel = el("small", { className: "field-hint char-count", textContent: `${(l.copy || "").length} characters` });
    const bodyTa = makeTextarea("st-letter-body", l.copy, 8, "Write from the heart… Line breaks are preserved.", (v) => {
      l.copy = v;
      countLabel.textContent = `${v.length} characters`;
      scheduleUpdate();
    });

    return el("div", { className: "studio-section" }, [
      makeCheckbox("Show Love Letter tab", config.features.loveLetter, (v) => { config.features.loveLetter = v; scheduleUpdate(); }),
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
    return el("div", { className: "studio-section" }, [
      el("div", { className: "demo-auth-note" }, [
        el("strong", { textContent: "Saved on this device only: " }),
        document.createTextNode("This secret word runs in the browser using localStorage and is NOT secure server-side protection. It is separate from your creator account login."),
      ]),
      el("fieldset", {}, [
        el("legend", { textContent: "Recipient entry gate" }),
        makeCheckbox("Enable entry lock screen", config.features.entryLock, (v) => { config.features.entryLock = v; scheduleUpdate(); }),
        makeCheckbox("Require secret word", config.password.enabled, (v) => { config.password.enabled = v; scheduleUpdate(); }),
        makeCheckbox("Show discreet 'Made with Our Little World' attribution", config.privacy?.showAttribution !== false, (v) => {
          config.privacy.showAttribution = v;
          scheduleUpdate();
        }),
      ]),
      makeField("Welcome heading", makeTextInput("st-en-title", config.entry.title, "Our Little World", (v) => { config.entry.title = v; scheduleUpdate(); })),
      makeField("Welcome text", makeTextInput("st-en-copy", config.entry.copy, "Somewhere only the two of us know.", (v) => { config.entry.copy = v; scheduleUpdate(); })),
      makeField("Secret word", makeTextInput("st-en-pw", config.password.placeholder, "ourlittleworld", (v) => { config.password.placeholder = v; scheduleUpdate(); })),
      makeField("Optional hint", makeTextInput("st-en-hint", config.entry.hint, "Where we met…", (v) => { config.entry.hint = v; scheduleUpdate(); })),
      makeField("Incorrect-entry message", makeTextInput("st-en-err", config.password.wrongMessage, "Try again…", (v) => { config.password.wrongMessage = v; scheduleUpdate(); })),
    ]);
  }

  function resetCurrentSection() {
    const fresh = normalizeWebsiteConfig(freshTemplate);
    if (!window.confirm(`Reset the "${activeSection}" section to template defaults?`)) return;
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
    const importMsg = el("small", { className: "field-hint", textContent: "Note: JSON exports include website configuration only. Uploaded photos & audio files stay in your browser's IndexedDB." });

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
        const asNew = onImportAsNew && window.confirm("Import as a NEW website draft?\nClick OK for New Draft, or Cancel to replace the current website.");
        if (asNew) {
          const created = onImportAsNew(validation.config);
          if (created?.draftKey) {
            const url = new URL(window.location.href);
            url.searchParams.set("draftKey", created.draftKey);
            window.location.href = url.toString();
            return;
          }
        }
        if (!window.confirm("Replace the current website configuration with this imported JSON?")) return;
        const keepId = config.id;
        Object.keys(config).forEach((k) => delete config[k]);
        Object.assign(config, validation.config);
        config.id = keepId;
        scheduleUpdate({ immediateSave: true });
        renderStudio();
        importMsg.textContent = "Configuration imported successfully.";
      } catch {
        importMsg.textContent = "Invalid JSON file. Could not import.";
      } finally {
        importInput.value = "";
      }
    });

    const isPublished = config.publishing?.status === "published";
    const shareInfo = buildPublishedShareUrl(config, {
      draftKey,
      customBaseUrl: config.publishing?.customBaseUrl || "",
    });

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
        textContent: "Note: Uploaded local photos/audio stay inside this browser's IndexedDB. For cross-device sharing via URL, paste HTTPS image/audio URLs.",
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
                syncPublishHeaderBtn();
                renderStudio();
              } else {
                publishOnline({ copyToClipboard: true });
                renderStudio();
              }
            },
          }),
        ]),
        makeField("Shareable published URL (?w=)", urlOutput),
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
              urlOutput.value = latest.portableUrl;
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
              window.open(latest.localLiveUrl, "_blank", "noopener") || (window.location.href = latest.localLiveUrl);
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
            if (!window.confirm("Reset the entire website configuration back to template defaults?")) return;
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

  const RENDERERS = {
    identity: { title: "Website Identity", render: renderIdentity },
    home: { title: "Home Page", render: renderHome },
    story: { title: "Our Story Timeline", render: renderStory },
    memories: { title: "Memories Gallery", render: renderMemories },
    music: { title: "Music & Playlist", render: renderMusic },
    letter: { title: "Love Letter", render: renderLetter },
    dates: { title: "Special Dates", render: renderDates },
    appearance: { title: "Appearance & Themes", render: renderAppearance },
    games: { title: "Games", render: renderGames },
    surprises: { title: "Surprises", render: renderSurprises },
    privacy: { title: "Privacy & Entry Gate", render: renderPrivacy },
    settings: { title: "Website Settings", render: renderSettings },
  };

  function renderStudio() {
    syncPublishHeaderBtn();
    const active = RENDERERS[activeSection] || RENDERERS.identity;
    if (titleEl) titleEl.textContent = active.title;
    const content = el("div", { className: "studio-content" }, [active.render()]);
    bodyEl.replaceChildren(renderNav(), content);
  }

  renderStudio();

  const modeEditor = new URLSearchParams(window.location.search).get("mode") === "editor";
  if (modeEditor && canEdit) openEditor();
}
