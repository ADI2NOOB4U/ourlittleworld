/**
 * Photo Mode Template Gallery, Interactive Preview, Custom Photo Creator,
 * and Two-Picture Overlay Reveal.
 *
 * - Pure DOM construction (textContent only; zero unsafe innerHTML).
 * - Non-destructive: switching templates never deletes uploaded photos.
 * - Zero AI face-swapping or identity manipulation; pure composition layout.
 * - Public previews use bundled CSS/SVG demo scenes only (never user uploads).
 * - Ordinary photos retain the standard 10-day retention policy.
 */

import { t } from "./i18n.js";

export const PHOTO_TEMPLATES = [
  {
    id: "polaroid-memories",
    name: "Polaroid Memories",
    description: "Overlapping Polaroid-style pictures with warm handwritten captions.",
    interaction: "Tap any Polaroid to gently lift and inspect the full caption.",
    accent: "#e8c4a2",
    previewTone: "tone-warm",
    layoutKey: "polaroid",
  },
  {
    id: "filmstrip-memories",
    name: "Filmstrip Memories",
    description: "Cinematic film frames with sprocket perforations and soft grain.",
    interaction: "Scroll smoothly through framed cinema strips of your favorite days.",
    accent: "#d99aa8",
    previewTone: "tone-wine",
    layoutKey: "filmstrip",
  },
  {
    id: "scrapbook",
    name: "Scrapbook",
    description: "Layered photos, taped corners, small notes, and textured paper accents.",
    interaction: "Tap pasted memories to bring them forward on the keepsake page.",
    accent: "#e5b887",
    previewTone: "tone-paper",
    layoutKey: "scrapbook",
  },
  {
    id: "memory-collage",
    name: "Memory Collage",
    description: "Flexible photo grid mixing hero frames and compact companion shots.",
    interaction: "Tap any tile in the collage to open it in full view.",
    accent: "#d48a9c",
    previewTone: "tone-plum",
    layoutKey: "collage",
  },
  {
    id: "our-timeline",
    name: "Our Timeline",
    description: "Chronological photo story arranged with dates and concise notes.",
    interaction: "Follow each chapter vertically with crisp date markers.",
    accent: "#c9a87c",
    previewTone: "tone-cream",
    layoutKey: "timeline",
  },
  {
    id: "photo-booth",
    name: "Photo Booth",
    description: "Playful vertical photo-booth strips made for candid moments.",
    interaction: "Browse stacked strips with instant captions beneath each shot.",
    accent: "#f0b8c3",
    previewTone: "tone-rose",
    layoutKey: "photobooth",
  },
  {
    id: "floating-memories",
    name: "Floating Memories",
    description: "Layered floating photo cards with subtle depth and gentle shadow.",
    interaction: "Hover or tap cards to bring each memory softly into focus.",
    accent: "#b89cc8",
    previewTone: "tone-midnight",
    layoutKey: "floating",
  },
  {
    id: "magazine-cover",
    name: "Magazine Cover",
    description: "Editorial cover layout pairing a bold serif headline with featured photos.",
    interaction: "Read your memories like a private print issue.",
    accent: "#e8c4a2",
    previewTone: "tone-editorial",
    layoutKey: "magazine",
  },
  {
    id: "framed-memories",
    name: "Framed Memories",
    description: "Museum-style framed prints with balanced matting and quiet spacing.",
    interaction: "Open each framed print for calm full-screen viewing.",
    accent: "#d8c3a5",
    previewTone: "tone-gallery",
    layoutKey: "framed",
  },
  {
    id: "secret-reveal",
    name: "Secret Reveal",
    description: "Tap a front photo card to softly reveal a hidden second memory beneath.",
    interaction: "Click or tap the card (or press Enter/Space) to reveal the secret photo.",
    accent: "#d66882",
    previewTone: "tone-wine",
    layoutKey: "secret-reveal",
  },
  {
    id: "two-picture-overlay",
    name: "Two-Picture Overlay",
    description: "Show a main photo first, then reveal a second photo layered beautifully on top.",
    interaction: "Tap to reveal another memory as a Polaroid, circle, card, or heart overlay.",
    accent: "#e07b91",
    previewTone: "tone-rose",
    layoutKey: "two-picture-overlay",
  },
  {
    id: "custom-creation",
    name: "Custom Creation",
    description: "Design your own composition with custom positions, frames, opacity, and layers.",
    interaction: "Arrange photos freely and save reusable custom layouts on this website.",
    accent: "#c9a87c",
    previewTone: "tone-midnight",
    layoutKey: "custom",
    translationKey: "customCreation",
  },
];

export const OVERLAY_STYLES = [
  { id: "floating-polaroid", label: "Floating Polaroid" },
  { id: "picture-in-picture", label: "Picture-in-Picture" },
  { id: "soft-card", label: "Soft Rounded Card" },
  { id: "circular", label: "Circular Portrait" },
  { id: "heart", label: "Heart Frame" },
  { id: "sticker", label: "Memory Sticker" },
];

export const OVERLAY_POSITIONS = [
  { id: "bottom-right", label: "Bottom right" },
  { id: "bottom-left", label: "Bottom left" },
  { id: "top-right", label: "Top right" },
  { id: "top-left", label: "Top left" },
  { id: "center", label: "Center" },
];

export const OVERLAY_ANIMATIONS = [
  { id: "fade", label: "Soft fade" },
  { id: "slide", label: "Gentle slide" },
  { id: "pop", label: "Subtle pop" },
];

export const FRAME_SHAPES = [
  { id: "rounded", label: "Rounded" },
  { id: "rectangle", label: "Rectangle" },
  { id: "polaroid", label: "Polaroid" },
  { id: "circle", label: "Circular" },
];

export const DEFAULT_OVERLAY_CONFIG = {
  mainMediaId: "",
  mainUrl: "",
  overlayMediaId: "",
  overlayUrl: "",
  style: "floating-polaroid",
  position: "bottom-right",
  sizePct: 42,
  rotation: 4,
  opacity: 0.96,
  animation: "pop",
  caption: "",
  revealLabel: "Tap to reveal another memory",
  behavior: "toggle",
};

const clampNum = (v, min, max, fallback) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
};

const safeText = (v, max = 240) => (typeof v === "string" ? v.slice(0, max) : "");

function localizedRevealLabel(label) {
  return label === DEFAULT_OVERLAY_CONFIG.revealLabel ? t("photoMode.revealLabel") : label;
}

function rejectBase64Url(v) {
  if (typeof v !== "string") return "";
  const trimmed = v.trim();
  if (/^data:/i.test(trimmed)) return "";
  try {
    const u = new URL(trimmed);
    return u.protocol === "https:" ? u.href : "";
  } catch {
    return trimmed.startsWith("/") && !trimmed.startsWith("//") ? trimmed : "";
  }
}

export function getPhotoTemplate(id) {
  return PHOTO_TEMPLATES.find((t) => t.id === id) || null;
}

function localizePhotoTemplate(template) {
  const key = template.translationKey || template.layoutKey.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
  return {
    ...template,
    name: t(`photoMode.templates.${key}`),
    description: t(`photoMode.templateDescriptions.${key}`),
    interaction: t(`photoMode.templateInteractions.${key}`),
  };
}

export function normalizeOverlayConfig(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  return {
    mainMediaId: safeText(src.mainMediaId, 80),
    mainUrl: rejectBase64Url(src.mainUrl),
    overlayMediaId: safeText(src.overlayMediaId, 80),
    overlayUrl: rejectBase64Url(src.overlayUrl),
    style: OVERLAY_STYLES.some((s) => s.id === src.style) ? src.style : "floating-polaroid",
    position: OVERLAY_POSITIONS.some((p) => p.id === src.position) ? src.position : "bottom-right",
    sizePct: Math.round(clampNum(src.sizePct, 24, 72, 42)),
    rotation: Math.round(clampNum(src.rotation, -25, 25, 4)),
    opacity: Math.round(clampNum(src.opacity, 0.2, 1, 0.96) * 100) / 100,
    animation: OVERLAY_ANIMATIONS.some((a) => a.id === src.animation) ? src.animation : "pop",
    caption: safeText(src.caption, 180),
    revealLabel: safeText(src.revealLabel, 80) || "Tap to reveal another memory",
    behavior: src.behavior === "stay" ? "stay" : "toggle",
  };
}

export function normalizeCustomLayer(raw, index = 0) {
  if (!raw || typeof raw !== "object") return null;
  const mediaId = safeText(raw.mediaId, 80);
  const url = rejectBase64Url(raw.url);
  if (!mediaId && !url) return null;
  return {
    id: safeText(raw.id, 60) || `layer-${index + 1}`,
    mediaId,
    url,
    frame: FRAME_SHAPES.some((f) => f.id === raw.frame) ? raw.frame : "rounded",
    x: Math.round(clampNum(raw.x, 0, 85, 8 + (index % 3) * 18)),
    y: Math.round(clampNum(raw.y, 0, 85, 8 + Math.floor(index / 3) * 22)),
    widthPct: Math.round(clampNum(raw.widthPct, 18, 92, 42)),
    rotation: Math.round(clampNum(raw.rotation, -25, 25, 0)),
    zoom: Math.round(clampNum(raw.zoom, 1, 2.2, 1) * 100) / 100,
    opacity: Math.round(clampNum(raw.opacity, 0.2, 1, 1) * 100) / 100,
    zIndex: Math.round(clampNum(raw.zIndex, 1, 50, index + 1)),
    caption: safeText(raw.caption, 140),
    date: safeText(raw.date, 40),
    note: safeText(raw.note, 200),
  };
}

export function normalizeSavedCustomTemplate(raw, index = 0) {
  if (!raw || typeof raw !== "object") return null;
  const name = safeText(raw.name, 80).trim();
  if (!name) return null;
  const layers = Array.isArray(raw.layers)
    ? raw.layers.map((l, i) => normalizeCustomLayer(l, i)).filter(Boolean).slice(0, 12)
    : [];
  return {
    id: safeText(raw.id, 60) || `tpl-${index + 1}`,
    name,
    background: safeText(raw.background, 40) || "deep-wine",
    layers,
    savedAt: safeText(raw.savedAt, 40) || new Date().toISOString(),
  };
}

export function normalizePhotoModeConfig(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const validIds = new Set(PHOTO_TEMPLATES.map((t) => t.id));
  const selectedTemplate = validIds.has(src.selectedTemplate) ? src.selectedTemplate : "";
  const customLayers = Array.isArray(src.customLayers)
    ? src.customLayers.map((l, i) => normalizeCustomLayer(l, i)).filter(Boolean).slice(0, 12)
    : [];
  const savedCustomTemplates = Array.isArray(src.savedCustomTemplates)
    ? src.savedCustomTemplates.map((t, i) => normalizeSavedCustomTemplate(t, i)).filter(Boolean).slice(0, 8)
    : [];
  return {
    selectedTemplate,
    customBackground: safeText(src.customBackground, 40) || "deep-wine",
    overlay: normalizeOverlayConfig(src.overlay),
    customLayers,
    savedCustomTemplates,
  };
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => {
    if (k === "className") node.className = v;
    else if (k === "textContent") node.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (v !== undefined && v !== null && v !== false) {
      node.setAttribute(k, v === true ? "" : String(v));
    }
  });
  children.forEach((child) => {
    if (child == null) return;
    node.append(typeof child === "string" ? document.createTextNode(child) : child);
  });
  return node;
}

function makeDemoScene(label, paletteClass, note = "") {
  return el("div", { className: `pm-demo-art ${paletteClass}` }, [
    el("span", { className: "pm-demo-sun", "aria-hidden": "true" }),
    el("span", { className: "pm-demo-hill", "aria-hidden": "true" }),
    el("span", { className: "pm-demo-label", textContent: label }),
    note ? el("small", { className: "pm-demo-note", textContent: note }) : null,
  ]);
}

function buildTemplateThumbnail(tpl) {
  const stage = el("div", { className: `pm-thumb pm-thumb-${tpl.id} ${tpl.previewTone}`, "aria-hidden": "true" });
  if (tpl.id === "two-picture-overlay" || tpl.id === "secret-reveal") {
    stage.append(
      el("div", { className: "pm-mini-frame pm-mini-main" }, [el("span", { textContent: "Photo 1" })]),
      el("div", { className: "pm-mini-frame pm-mini-overlay" }, [el("span", { textContent: "Photo 2" })]),
    );
  } else if (tpl.id === "filmstrip-memories") {
    stage.append(
      el("div", { className: "pm-mini-strip" }, [
        el("span", { className: "pm-mini-cell" }),
        el("span", { className: "pm-mini-cell" }),
        el("span", { className: "pm-mini-cell" }),
      ]),
    );
  } else if (tpl.id === "photo-booth") {
    stage.append(
      el("div", { className: "pm-mini-booth" }, [
        el("span", { className: "pm-mini-cell" }),
        el("span", { className: "pm-mini-cell" }),
        el("span", { className: "pm-mini-cell" }),
      ]),
    );
  } else {
    stage.append(
      el("div", { className: "pm-mini-frame pm-mf-a" }),
      el("div", { className: "pm-mini-frame pm-mf-b" }),
      el("div", { className: "pm-mini-frame pm-mf-c" }),
    );
  }
  return stage;
}

/**
 * Interactive Two-Picture Overlay Reveal component (used in both public demos and published sites).
 */
export function createOverlayRevealElement({
  overlayConfig,
  mainSrc = "",
  overlaySrc = "",
  isDemo = false,
} = {}) {
  const cfg = normalizeOverlayConfig(overlayConfig);
  let revealed = false;

  const root = el("div", {
    className: `pm-overlay-widget pos-${cfg.position} style-${cfg.style} anim-${cfg.animation}`,
    role: "button",
    tabIndex: "0",
    "aria-pressed": "false",
    "aria-label": localizedRevealLabel(cfg.revealLabel),
  });

  const mainWrap = el("div", { className: "pm-overlay-main" });
  if (isDemo || !mainSrc) {
    mainWrap.append(makeDemoScene(t("photoMode.editor.mainPhoto"), "pm-art-dusk", t("photoMode.editor.firstMemory")));
  } else {
    mainWrap.append(el("img", { src: mainSrc, alt: t("photoMode.editor.mainPhoto"), loading: "lazy" }));
  }

  const secondWrap = el("div", { className: "pm-overlay-second" });
  secondWrap.style.width = `${cfg.sizePct}%`;
  secondWrap.style.setProperty("--ov-rot", `${cfg.rotation}deg`);
  secondWrap.style.setProperty("--ov-opacity", String(cfg.opacity));

  if (isDemo || !overlaySrc) {
    secondWrap.append(makeDemoScene(t("photoMode.editor.overlayPhoto"), "pm-art-rose", cfg.caption || t("photoMode.editor.togetherCaption")));
  } else {
    secondWrap.append(el("img", { src: overlaySrc, alt: cfg.caption || t("photoMode.editor.overlayPhoto"), loading: "lazy" }));
  }
  if (cfg.caption) {
    secondWrap.append(el("span", { className: "pm-overlay-caption", textContent: cfg.caption }));
  }

  const hint = el("span", { className: "pm-overlay-hint", textContent: localizedRevealLabel(cfg.revealLabel) });

  function toggle() {
    if (cfg.behavior === "stay" && revealed) return;
    revealed = !revealed;
    root.classList.toggle("is-revealed", revealed);
    root.setAttribute("aria-pressed", revealed ? "true" : "false");
    hint.textContent = revealed
      ? (cfg.behavior === "stay" ? t("photoMode.revealed") : t("photoMode.hideOverlay"))
      : localizedRevealLabel(cfg.revealLabel);
  }

  root.addEventListener("click", toggle);
  root.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter" || ev.key === " ") {
      ev.preventDefault();
      toggle();
    }
  });

  root.append(mainWrap, secondWrap, hint);
  return root;
}

/**
 * Full-size interactive Template Preview modal (uses safe demo content only).
 */
export function openPhotoTemplatePreview(tpl, { onUseTemplate = null } = {}) {
  if (!tpl || typeof document === "undefined") return null;
  tpl = localizePhotoTemplate(tpl);
  let deviceMode = "desktop";

  const viewport = el("div", { className: "pm-preview-viewport is-desktop" });

  function renderDemoStage() {
    viewport.replaceChildren();
    viewport.className = `pm-preview-viewport is-${deviceMode}`;
    if (tpl.id === "two-picture-overlay" || tpl.id === "secret-reveal") {
      viewport.append(createOverlayRevealElement({
        isDemo: true,
        overlayConfig: {
          style: tpl.id === "secret-reveal" ? "soft-card" : "floating-polaroid",
          position: tpl.id === "secret-reveal" ? "center" : "bottom-right",
          sizePct: tpl.id === "secret-reveal" ? 68 : 44,
          rotation: tpl.id === "secret-reveal" ? 0 : 5,
          animation: "pop",
          caption: tpl.id === "secret-reveal" ? "Hidden memory revealed" : "Together in one frame",
          revealLabel: "Tap to reveal another memory",
        },
      }));
    } else {
      const demoGrid = el("div", { className: `pm-demo-layout layout-${tpl.layoutKey}` }, [
        makeDemoScene("First golden hour", "pm-art-dusk", "June 12"),
        makeDemoScene("Coffee & laughter", "pm-art-rose", "July 04"),
        makeDemoScene("Quiet evening walk", "pm-art-cream", "August 19"),
      ]);
      viewport.append(demoGrid);
    }
  }

  const desktopBtn = el("button", {
    type: "button",
    className: "pm-pill is-active",
    textContent: "Desktop",
    onClick: () => {
      deviceMode = "desktop";
      desktopBtn.classList.add("is-active");
      mobileBtn.classList.remove("is-active");
      renderDemoStage();
    },
  });
  const mobileBtn = el("button", {
    type: "button",
    className: "pm-pill",
    textContent: "Mobile",
    onClick: () => {
      deviceMode = "mobile";
      mobileBtn.classList.add("is-active");
      desktopBtn.classList.remove("is-active");
      renderDemoStage();
    },
  });

  function close() {
    document.removeEventListener("keydown", onKey);
    overlay.remove();
  }
  function onKey(ev) {
    if (ev.key === "Escape") close();
  }

  const overlay = el("div", {
    className: "pm-modal-overlay",
    role: "dialog",
    "aria-modal": "true",
    "aria-label": `${tpl.name} preview`,
  }, [
    el("div", { className: "pm-modal-card" }, [
      el("div", { className: "pm-modal-head" }, [
        el("div", {}, [
          el("p", { className: "pm-kicker", textContent: t("photoMode.previewKicker") }),
          el("h2", { textContent: tpl.name }),
          el("p", { className: "pm-desc", textContent: tpl.interaction }),
        ]),
        el("div", { className: "pm-device-toggle" }, [desktopBtn, mobileBtn]),
      ]),
      viewport,
      el("div", { className: "pm-modal-foot" }, [
        el("button", { type: "button", className: "btn-ghost", textContent: t("photoMode.back"), onClick: close }),
        onUseTemplate ? el("button", {
          type: "button",
          className: "entry-button",
          textContent: t("photoMode.useTemplate"),
          onClick: () => { close(); onUseTemplate(tpl); },
        }) : null,
      ]),
    ]),
  ]);

  document.body.append(overlay);
  document.addEventListener("keydown", onKey);
  renderDemoStage();
  return { close };
}

/**
 * Renders the public Photo Mode showcase on the main landing page (demo data only).
 */
function openPhotoTemplatesExplorer({ onUseTemplate = null, triggerEl = null } = {}) {
  if (typeof document === "undefined") return null;
  document.querySelector(".pm-explorer-dialog")?.remove();

  const dialog = el("dialog", {
    className: "pm-explorer-dialog",
    "aria-label": t("photoMode.publicHeading"),
  });

  const closeExplorer = () => {
    if (dialog.open) dialog.close();
    dialog.remove();
    triggerEl?.focus?.();
  };

  const closeBtn = el("button", {
    type: "button",
    className: "btn-ghost pm-explorer-close",
    textContent: t("photoMode.backToHome"),
    "aria-label": t("photoMode.backToHome"),
    onClick: closeExplorer,
  });

  const grid = el("div", { className: "pm-gallery-grid pm-explorer-grid" });
  PHOTO_TEMPLATES.forEach((sourceTpl) => {
    const tpl = localizePhotoTemplate(sourceTpl);
    grid.append(el("article", { className: "pm-card" }, [
      buildTemplateThumbnail(tpl),
      el("div", { className: "pm-card-body" }, [
        el("h3", { textContent: tpl.name }),
        el("p", { textContent: tpl.description }),
        el("div", { className: "pm-card-actions" }, [
          el("button", {
            type: "button",
            className: "btn-ghost",
            textContent: t("photoMode.preview"),
            onClick: () => openPhotoTemplatePreview(tpl, {
              onUseTemplate: onUseTemplate ? (selected) => {
                closeExplorer();
                onUseTemplate(selected);
              } : null,
            }),
          }),
          onUseTemplate ? el("button", {
            type: "button",
            className: "entry-button",
            textContent: t("photoMode.useTemplate"),
            onClick: () => {
              closeExplorer();
              onUseTemplate(tpl);
            },
          }) : null,
        ]),
      ]),
    ]));
  });

  dialog.append(
    el("div", { className: "pm-explorer-shell" }, [
      el("div", { className: "pm-explorer-head" }, [
        el("div", { className: "pm-explorer-title" }, [
          el("p", { className: "eyebrow", textContent: t("photoMode.publicEyebrow") }),
          el("h2", { textContent: t("photoMode.publicHeading") }),
          el("p", { textContent: t("photoMode.publicSubtitle") }),
        ]),
        closeBtn,
      ]),
      el("div", { className: "pm-explorer-body" }, [grid]),
    ]),
  );

  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeExplorer();
  });

  document.body.append(dialog);
  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.setAttribute("open", "");
  closeBtn.focus();
  return dialog;
}

export function renderPublicPhotoShowcase({ mount, onUseTemplate = null } = {}) {
  if (!mount || typeof document === "undefined") return null;

  const exploreBtn = el("button", {
    type: "button",
    className: "entry-button pm-explore-btn",
    textContent: t("photoMode.exploreTemplates"),
    onClick: () => openPhotoTemplatesExplorer({ onUseTemplate, triggerEl: exploreBtn }),
  });

  mount.replaceChildren(
    el("div", { className: "pm-public-cta" }, [
      el("div", { className: "pm-public-cta-copy" }, [
        el("p", { className: "eyebrow", textContent: t("photoMode.publicEyebrow") }),
        el("h2", { textContent: t("photoMode.publicHeading") }),
        el("p", { textContent: t("photoMode.publicSubtitle") }),
      ]),
      exploreBtn,
    ]),
  );
  return { count: PHOTO_TEMPLATES.length };
}

/**
 * Renders a user's saved custom composition layers inside published/preview websites.
 */
export function renderCustomPhotoComposition({ mount, layers = [], background = "deep-wine", getMediaUrl } = {}) {
  if (!mount || typeof document === "undefined") return null;
  mount.replaceChildren();
  const safeLayers = (Array.isArray(layers) ? layers : [])
    .map((l, i) => normalizeCustomLayer(l, i))
    .filter(Boolean)
    .sort((a, b) => a.zIndex - b.zIndex);
  if (!safeLayers.length) {
    mount.hidden = true;
    return null;
  }
  mount.hidden = false;

  const canvas = el("div", { className: `pm-custom-canvas bg-${background}` });
  safeLayers.forEach((layer) => {
    const card = el("figure", { className: `pm-custom-layer frame-${layer.frame}` });
    card.style.left = `${layer.x}%`;
    card.style.top = `${layer.y}%`;
    card.style.width = `${layer.widthPct}%`;
    card.style.zIndex = String(layer.zIndex);
    card.style.opacity = String(layer.opacity);
    card.style.transform = `rotate(${layer.rotation}deg)`;

    const imgWrap = el("div", { className: "pm-custom-img-wrap" });
    const img = el("img", { alt: layer.caption || "Custom memory photo", loading: "lazy" });
    img.style.transform = `scale(${layer.zoom})`;
    if (layer.url) img.src = layer.url;
    else if (layer.mediaId && getMediaUrl) {
      getMediaUrl(layer.mediaId).then((u) => { if (u) img.src = u; }).catch(() => {});
    }
    imgWrap.append(img);
    card.append(imgWrap);

    if (layer.caption || layer.date || layer.note) {
      card.append(el("figcaption", {}, [
        layer.caption ? el("strong", { textContent: layer.caption }) : null,
        layer.date ? el("small", { textContent: layer.date }) : null,
        layer.note ? el("span", { textContent: layer.note }) : null,
      ]));
    }
    canvas.append(card);
  });

  mount.append(canvas);
  return { count: safeLayers.length };
}

/**
 * Renders the Photo Mode Template Gallery + Two-Picture Overlay editor
 * + Custom Photo Creator inside the existing Memories editor panel.
 */
export function createPhotoModeEditorSection({
  memories,
  websiteId,
  onChange,
  uploadImage,
  getMediaUrl,
}) {
  if (!memories.photoMode) memories.photoMode = normalizePhotoModeConfig({});
  const pm = memories.photoMode;
  const statusEl = el("small", { className: "field-hint", role: "status", "aria-live": "polite" });

  const applyTemplate = (template) => {
    const tpl = localizePhotoTemplate(template);
    const hasCustomWork = pm.customLayers.length > 0 || (pm.selectedTemplate && pm.selectedTemplate !== tpl.id);
    if (hasCustomWork && !window.confirm(t("photoMode.confirmSwitchTemplate", { name: tpl.name }))) {
      return;
    }
    pm.selectedTemplate = tpl.id;
    memories.layout = tpl.layoutKey;
    statusEl.textContent = t("photoMode.templateApplied", { name: tpl.name });
    onChange?.();
    renderAll();
  };

  const galleryWrap = el("div", { className: "pm-editor-gallery" });
  const overlayWrap = el("div", { className: "pm-editor-subsection" });
  const customWrap = el("div", { className: "pm-editor-subsection" });

  function makeRange(labelText, value, min, max, step, onInput) {
    const input = el("input", { type: "range", min: String(min), max: String(max), step: String(step) });
    input.value = String(value);
    const badge = el("span", { textContent: String(value) });
    input.addEventListener("input", () => {
      badge.textContent = input.value;
      onInput(Number(input.value));
      onChange?.();
    });
    return el("label", { className: "pm-range-field" }, [
      el("span", {}, [labelText, " ", badge]),
      input,
    ]);
  }

  function renderGallery() {
    galleryWrap.replaceChildren();
    PHOTO_TEMPLATES.forEach((sourceTpl) => {
      const tpl = localizePhotoTemplate(sourceTpl);
      const selected = pm.selectedTemplate === tpl.id;
      galleryWrap.append(el("article", { className: `pm-card${selected ? " is-selected" : ""}` }, [
        buildTemplateThumbnail(tpl),
        el("div", { className: "pm-card-body" }, [
          el("strong", { textContent: tpl.name }),
          el("small", { textContent: tpl.description }),
          el("div", { className: "pm-card-actions" }, [
            el("button", {
              type: "button",
              className: "btn-ghost",
              textContent: t("photoMode.preview"),
              onClick: () => openPhotoTemplatePreview(tpl, { onUseTemplate: applyTemplate }),
            }),
            el("button", {
              type: "button",
              className: selected ? "btn-ghost" : "entry-button",
              textContent: selected ? t("photoMode.active") : t("photoMode.useTemplate"),
              onClick: () => applyTemplate(tpl),
            }),
          ]),
        ]),
      ]));
    });
  }

  function renderOverlayEditor() {
    overlayWrap.replaceChildren();
    const ov = pm.overlay;
    const previewBox = el("div", { className: "pm-overlay-preview-box" });

    async function refreshPreview() {
      const mainSrc = ov.mainUrl || (ov.mainMediaId && getMediaUrl ? await getMediaUrl(ov.mainMediaId).catch(() => "") : "");
      const overlaySrc = ov.overlayUrl || (ov.overlayMediaId && getMediaUrl ? await getMediaUrl(ov.overlayMediaId).catch(() => "") : "");
      previewBox.replaceChildren(createOverlayRevealElement({
        overlayConfig: ov,
        mainSrc,
        overlaySrc,
        isDemo: !mainSrc && !overlaySrc,
      }));
    }

    const pickUpload = (slotLabel, onSaved) => {
      const input = el("input", { type: "file", accept: "image/jpeg,image/png,image/webp", hidden: true });
      const button = el("button", { type: "button", className: "btn-ghost", textContent: `Upload ${slotLabel}` });
      button.addEventListener("click", () => input.click());
      input.addEventListener("change", async () => {
        const file = input.files?.[0];
        if (!file) return;
        if (!websiteId || !uploadImage) {
          statusEl.textContent = "Open or save a cloud website from your dashboard before uploading photos.";
          input.value = "";
          return;
        }
        button.disabled = true;
        statusEl.textContent = t("photoMode.editor.uploading", { label: slotLabel });
        try {
          const saved = await uploadImage(websiteId, file, (step) => {
            statusEl.textContent = `${t("photoMode.editor.uploading", { label: slotLabel })} ${step}`;
          });
          onSaved(saved);
          statusEl.textContent = t("photoMode.editor.uploaded", { label: slotLabel });
          onChange?.();
          void refreshPreview();
        } catch (err) {
          statusEl.textContent = err?.message || "Upload failed.";
        }
        button.disabled = false;
        input.value = "";
      });
      return el("div", {}, [
        button,
        input,
      ]);
    };

    const styleSel = el("select", {}, OVERLAY_STYLES.map((s) => el("option", { value: s.id, textContent: t(`photoMode.editor.styles.${s.id}`) })));
    styleSel.value = ov.style;
    styleSel.addEventListener("change", () => { ov.style = styleSel.value; onChange?.(); void refreshPreview(); });

    const posSel = el("select", {}, OVERLAY_POSITIONS.map((p) => el("option", { value: p.id, textContent: t(`photoMode.editor.positions.${p.id}`) })));
    posSel.value = ov.position;
    posSel.addEventListener("change", () => { ov.position = posSel.value; onChange?.(); void refreshPreview(); });

    const animSel = el("select", {}, OVERLAY_ANIMATIONS.map((a) => el("option", { value: a.id, textContent: t(`photoMode.editor.animations.${a.id}`) })));
    animSel.value = ov.animation;
    animSel.addEventListener("change", () => { ov.animation = animSel.value; onChange?.(); void refreshPreview(); });

    const behSel = el("select", {}, [
      el("option", { value: "toggle", textContent: t("photoMode.editor.toggleBehavior") }),
      el("option", { value: "stay", textContent: t("photoMode.editor.stayBehavior") }),
    ]);
    behSel.value = ov.behavior;
    behSel.addEventListener("change", () => { ov.behavior = behSel.value; onChange?.(); void refreshPreview(); });

    const capInput = el("input", { type: "text", placeholder: t("photoMode.overlayCaptionPlaceholder") });
    capInput.value = ov.caption || "";
    capInput.addEventListener("input", () => { ov.caption = capInput.value; onChange?.(); void refreshPreview(); });

    overlayWrap.append(
      el("h4", { textContent: t("photoMode.editor.overlayHeading") }),
      el("p", { className: "field-hint", textContent: t("photoMode.editor.overlayDescription") }),
      el("div", { className: "pm-upload-pair" }, [
        pickUpload(t("photoMode.editor.mainPhoto"), (s) => { ov.mainMediaId = s.id; ov.mainUrl = ""; }),
        pickUpload(t("photoMode.editor.overlayPhoto"), (s) => { ov.overlayMediaId = s.id; ov.overlayUrl = ""; }),
      ]),
      el("div", { className: "pm-controls-grid" }, [
        el("label", {}, [t("photoMode.editor.style"), styleSel]),
        el("label", {}, [t("photoMode.editor.position"), posSel]),
        el("label", {}, [t("photoMode.editor.animation"), animSel]),
        el("label", {}, [t("photoMode.editor.tapBehavior"), behSel]),
        makeRange(t("photoMode.editor.size"), ov.sizePct, 24, 72, 1, (v) => { ov.sizePct = v; void refreshPreview(); }),
        makeRange(t("photoMode.editor.rotation"), ov.rotation, -25, 25, 1, (v) => { ov.rotation = v; void refreshPreview(); }),
        makeRange(t("photoMode.editor.opacity"), ov.opacity, 0.2, 1, 0.05, (v) => { ov.opacity = v; void refreshPreview(); }),
      ]),
      capInput,
      previewBox,
    );
    void refreshPreview();
  }

  function renderCustomCreator() {
    customWrap.replaceChildren();
    const previewCanvas = el("div", { className: "pm-custom-preview-mount" });
    const updatePreview = () => renderCustomPhotoComposition({
      mount: previewCanvas,
      layers: pm.customLayers,
      background: pm.customBackground,
      getMediaUrl,
    });

    const addInput = el("input", { type: "file", accept: "image/jpeg,image/png,image/webp", multiple: true, hidden: true });
    addInput.addEventListener("change", async () => {
      const files = [...(addInput.files || [])];
      if (!files.length || !websiteId || !uploadImage) return;
      for (const file of files) {
        try {
          const saved = await uploadImage(websiteId, file);
          pm.customLayers.push(normalizeCustomLayer({
            id: `layer-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
            mediaId: saved.id,
            frame: "polaroid",
            caption: "",
          }, pm.customLayers.length));
          statusEl.textContent = t("photoMode.layerAdded");
        } catch (err) {
          statusEl.textContent = err?.message || t("photoMode.editor.layerUploadFailed");
        }
      }
      addInput.value = "";
      onChange?.();
      renderCustomCreator();
    });

    const saveNameInput = el("input", { type: "text", placeholder: t("photoMode.customTemplatePlaceholder") });
    const saveBtn = el("button", {
      type: "button",
      className: "btn-ghost",
      textContent: t("photoMode.saveTemplate"),
      onClick: () => {
        const name = saveNameInput.value.trim();
        if (!name) { statusEl.textContent = t("photoMode.customTemplateNameRequired"); return; }
        pm.savedCustomTemplates.push(normalizeSavedCustomTemplate({
          id: `tpl-${Date.now().toString(36)}`,
          name,
          background: pm.customBackground,
          layers: pm.customLayers,
          savedAt: new Date().toISOString(),
        }));
        saveNameInput.value = "";
        statusEl.textContent = t("photoMode.editor.saved", { name });
        onChange?.();
        renderCustomCreator();
      },
    });

    const layerControls = el("div", { className: "pm-layer-list" });
    pm.customLayers.forEach((layer, idx) => {
      const frameSel = el("select", {}, FRAME_SHAPES.map((f) => el("option", { value: f.id, textContent: t(`photoMode.editor.frames.${f.id}`) })));
      frameSel.value = layer.frame;
      frameSel.addEventListener("change", () => { layer.frame = frameSel.value; onChange?.(); updatePreview(); });

      const cap = el("input", { type: "text", placeholder: t("photoMode.layerCaptionPlaceholder") });
      cap.value = layer.caption || "";
      cap.addEventListener("input", () => { layer.caption = cap.value; onChange?.(); updatePreview(); });

      layerControls.append(el("div", { className: "pm-layer-row" }, [
        el("strong", { textContent: `${t("photoMode.editor.layer")} ${idx + 1}` }),
        el("div", { className: "pm-controls-grid" }, [
          el("label", {}, [t("photoMode.editor.frame"), frameSel]),
          makeRange(t("photoMode.editor.xPosition"), layer.x, 0, 85, 1, (v) => { layer.x = v; updatePreview(); }),
          makeRange(t("photoMode.editor.yPosition"), layer.y, 0, 85, 1, (v) => { layer.y = v; updatePreview(); }),
          makeRange(t("photoMode.editor.size"), layer.widthPct, 18, 92, 1, (v) => { layer.widthPct = v; updatePreview(); }),
          makeRange(t("photoMode.editor.rotate"), layer.rotation, -25, 25, 1, (v) => { layer.rotation = v; updatePreview(); }),
          makeRange(t("photoMode.editor.zoom"), layer.zoom, 1, 2.2, 0.1, (v) => { layer.zoom = v; updatePreview(); }),
          makeRange(t("photoMode.editor.opacity"), layer.opacity, 0.2, 1, 0.05, (v) => { layer.opacity = v; updatePreview(); }),
        ]),
        cap,
        el("button", {
          type: "button",
          className: "btn-ghost",
          textContent: t("photoMode.editor.removeLayer"),
          onClick: () => {
            pm.customLayers.splice(idx, 1);
            onChange?.();
            renderCustomCreator();
          },
        }),
      ]));
    });

    const savedList = pm.savedCustomTemplates.length
      ? el("div", { className: "pm-saved-list" }, [
        el("small", { className: "field-hint", textContent: t("photoMode.editor.savedTemplates") }),
        ...pm.savedCustomTemplates.map((st) => el("button", {
          type: "button",
          className: "btn-ghost",
          textContent: t("photoMode.editor.load", { name: st.name }),
          onClick: () => {
            pm.customBackground = st.background;
            pm.customLayers = st.layers.map((l, i) => normalizeCustomLayer(l, i)).filter(Boolean);
            pm.selectedTemplate = "custom-creation";
            memories.layout = "custom";
            statusEl.textContent = t("photoMode.editor.loaded", { name: st.name });
            onChange?.();
            renderCustomCreator();
          },
        })),
      ])
      : null;

    customWrap.append(
      el("h4", { textContent: t("photoMode.editor.customCreator") }),
      el("div", { className: "pm-upload-pair" }, [
        el("button", { type: "button", className: "entry-button", textContent: t("photoMode.editor.addLayer"), onClick: () => addInput.click() }),
        addInput,
        saveNameInput,
        saveBtn,
      ]),
      previewCanvas,
      layerControls,
      savedList,
    );
    updatePreview();
  }

  const activeTemplateName = () => {
    const found = PHOTO_TEMPLATES.find((item) => item.id === pm.selectedTemplate) || PHOTO_TEMPLATES[0];
    return found ? localizePhotoTemplate(found).name : "";
  };

  const makeFolder = (title, subtitleElOrText, bodyEl, onFirstOpen) => {
    const subtitleNode = typeof subtitleElOrText === "string"
      ? el("small", { textContent: subtitleElOrText })
      : subtitleElOrText;
    const folder = el("details", { className: "studio-folder" }, [
      el("summary", { className: "studio-folder-summary" }, [
        el("span", { className: "studio-folder-meta" }, [
          el("strong", { textContent: title }),
          subtitleNode,
        ]),
        el("span", { className: "studio-folder-chevron", "aria-hidden": "true", textContent: "▾" }),
      ]),
      el("div", { className: "studio-folder-body" }, [bodyEl]),
    ]);
    let rendered = false;
    folder.addEventListener("toggle", () => {
      if (folder.open && !rendered) {
        rendered = true;
        onFirstOpen();
      }
    });
    return { folder, isOpen: () => folder.open, markRendered: () => { rendered = true; } };
  };

  const activeTemplateLabel = el("small", {
    textContent: t("photoMode.editorFolders.templatesSubtitle", { name: activeTemplateName() }),
  });

  const templatesFolder = makeFolder(
    t("photoMode.editorFolders.templatesTitle"),
    activeTemplateLabel,
    galleryWrap,
    renderGallery,
  );
  const overlayFolder = makeFolder(
    t("photoMode.editorFolders.overlayTitle"),
    t("photoMode.editorFolders.overlaySubtitle"),
    overlayWrap,
    renderOverlayEditor,
  );
  const customFolder = makeFolder(
    t("photoMode.editorFolders.customTitle"),
    t("photoMode.editorFolders.customSubtitle"),
    customWrap,
    renderCustomCreator,
  );

  function renderAll() {
    activeTemplateLabel.textContent = t("photoMode.editorFolders.templatesSubtitle", { name: activeTemplateName() });
    if (templatesFolder.isOpen()) { templatesFolder.markRendered(); renderGallery(); }
    if (overlayFolder.isOpen()) { overlayFolder.markRendered(); renderOverlayEditor(); }
    if (customFolder.isOpen()) { customFolder.markRendered(); renderCustomCreator(); }
  }

  return el("div", { className: "pm-editor-shell" }, [
    el("h3", { textContent: t("photoMode.heading") }),
    el("p", { className: "field-hint", textContent: t("photoMode.subtitle") }),
    statusEl,
    templatesFolder.folder,
    overlayFolder.folder,
    customFolder.folder,
  ]);
}
