/**
 * Handwritten Love Letter — Keepsake multi-page letter upload, editing & reading experience.
 *
 * Uses existing website media upload/delete/authorization infrastructure with
 * mediaPurpose = "handwritten_letter" so pages are exempt from the 10-day
 * image retention policy until the creator deletes the letter or website.
 */

import { t } from "./i18n.js";

export const LETTER_DISPLAY_MODES = ["typed", "handwritten", "both"];

export const DEFAULT_HANDWRITTEN_CONFIG = {
  enabled: false,
  title: "",
  writtenDate: "",
  intro: "",
  signature: "",
  caption: "",
  pages: [],
};

export function normalizeLoveLetterMode(mode) {
  return LETTER_DISPLAY_MODES.includes(mode) ? mode : "typed";
}

function clampPct(value, fallback = 0) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(45, Math.round(num)));
}

export function normalizeHandwrittenPage(raw, index = 0) {
  if (!raw || typeof raw !== "object") return null;
  const mediaId = typeof raw.mediaId === "string" ? raw.mediaId.trim() : "";
  if (!mediaId) return null;
  const rotationRaw = Number(raw.rotation) || 0;
  const rotation = [0, 90, 180, 270].includes(rotationRaw) ? rotationRaw : 0;
  const crop = raw.crop && typeof raw.crop === "object"
    ? {
      top: clampPct(raw.crop.top, 0),
      right: clampPct(raw.crop.right, 0),
      bottom: clampPct(raw.crop.bottom, 0),
      left: clampPct(raw.crop.left, 0),
    }
    : { top: 0, right: 0, bottom: 0, left: 0 };
  return {
    id: typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : `hw-page-${index + 1}`,
    mediaId,
    mimeType: typeof raw.mimeType === "string" ? raw.mimeType : "image/jpeg",
    name: typeof raw.name === "string" ? raw.name.slice(0, 180) : `Page ${index + 1}`,
    caption: typeof raw.caption === "string" ? raw.caption.slice(0, 240) : "",
    rotation,
    crop,
  };
}

export function normalizeHandwrittenConfig(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const pages = Array.isArray(src.pages)
    ? src.pages.map((p, i) => normalizeHandwrittenPage(p, i)).filter(Boolean)
    : [];
  return {
    enabled: Boolean(src.enabled),
    title: typeof src.title === "string" ? src.title.slice(0, 120) : "",
    writtenDate: typeof src.writtenDate === "string" ? src.writtenDate.slice(0, 40) : "",
    intro: typeof src.intro === "string" ? src.intro.slice(0, 400) : "",
    signature: typeof src.signature === "string" ? src.signature.slice(0, 100) : "",
    caption: typeof src.caption === "string" ? src.caption.slice(0, 240) : "",
    pages,
  };
}

export function reorderLetterPages(pages, fromIndex, toIndex) {
  const list = Array.isArray(pages) ? [...pages] : [];
  if (fromIndex < 0 || fromIndex >= list.length || toIndex < 0 || toIndex >= list.length || fromIndex === toIndex) {
    return list;
  }
  const [moved] = list.splice(fromIndex, 1);
  list.splice(toIndex, 0, moved);
  return list;
}

function makeEl(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  Object.entries(attrs).forEach(([key, value]) => {
    if (key === "className") node.className = value;
    else if (key === "textContent") node.textContent = value;
    else if (key.startsWith("on") && typeof value === "function") {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (value !== undefined && value !== null && value !== false) {
      node.setAttribute(key, value === true ? "" : String(value));
    }
  });
  children.forEach((child) => {
    if (child == null) return;
    node.append(typeof child === "string" ? document.createTextNode(child) : child);
  });
  return node;
}

function pageCropClipPath(crop) {
  if (!crop) return "";
  const t = clampPct(crop.top, 0);
  const r = clampPct(crop.right, 0);
  const b = clampPct(crop.bottom, 0);
  const l = clampPct(crop.left, 0);
  if (t === 0 && r === 0 && b === 0 && l === 0) return "";
  return `inset(${t}% ${r}% ${b}% ${l}%)`;
}

/**
 * Renders the recipient keepsake envelope + full-screen reading modal for handwritten letters.
 */
export function renderHandwrittenLetterReader({
  mount,
  config = {},
  getMediaUrl,
} = {}) {
  if (!mount || typeof document === "undefined") return null;
  const hw = normalizeHandwrittenConfig(config);
  mount.replaceChildren();

  if (!hw.pages.length) {
    mount.hidden = true;
    return null;
  }
  mount.hidden = false;

  const reducedMotion = Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
  let activeIndex = 0;
  let zoom = 1;
  let overlay = null;

  const envelopeCard = makeEl("div", { className: "hw-envelope-card" }, [
    makeEl("div", { className: "hw-envelope-visual", "aria-hidden": "true" }, [
      makeEl("div", { className: "hw-env-flap" }),
      makeEl("div", { className: "hw-env-seal", textContent: "♥" }),
    ]),
    makeEl("div", { className: "hw-envelope-copy" }, [
      makeEl("p", { className: "hw-eyebrow", textContent: t("handwritten.eyebrow") }),
      makeEl("h2", { className: "hw-title", textContent: hw.title || t("handwritten.defaultTitle") }),
      hw.writtenDate ? makeEl("p", { className: "hw-date", textContent: hw.writtenDate }) : null,
      hw.intro ? makeEl("p", { className: "hw-intro", textContent: hw.intro }) : null,
      makeEl("p", {
        className: "hw-meta",
        textContent: t("handwritten.pageLabel", { count: hw.pages.length }),
      }),
      makeEl("button", {
        type: "button",
        className: "hw-open-btn",
        textContent: t("handwritten.openLetter"),
        onClick: () => openReader(0),
      }),
    ]),
  ]);

  mount.append(envelopeCard);

  function closeReader() {
    if (!overlay) return;
    document.removeEventListener("keydown", onKeyDown);
    overlay.remove();
    overlay = null;
    envelopeCard.querySelector(".hw-open-btn")?.focus();
  }

  function onKeyDown(ev) {
    if (!overlay) return;
    if (ev.key === "Escape") closeReader();
    else if (ev.key === "ArrowRight" && activeIndex < hw.pages.length - 1) {
      activeIndex += 1;
      zoom = 1;
      updateStage();
    } else if (ev.key === "ArrowLeft" && activeIndex > 0) {
      activeIndex -= 1;
      zoom = 1;
      updateStage();
    }
  }

  let stageEl = null;
  let counterEl = null;
  let captionEl = null;
  let zoomLabelEl = null;
  let prevBtn = null;
  let nextBtn = null;

  function applyZoomTransform(mediaEl, rotation, crop) {
    if (!mediaEl) return;
    const clip = pageCropClipPath(crop);
    mediaEl.style.clipPath = clip || "";
    mediaEl.style.transform = `scale(${zoom}) rotate(${rotation}deg)`;
    if (zoomLabelEl) zoomLabelEl.textContent = `${Math.round(zoom * 100)}%`;
  }

  async function updateStage() {
    if (!stageEl) return;
    const page = hw.pages[activeIndex];
    stageEl.replaceChildren();
    if (!reducedMotion) {
      stageEl.classList.remove("is-turning");
      void stageEl.offsetWidth;
      stageEl.classList.add("is-turning");
    }

    const loading = makeEl("p", { className: "hw-loading", textContent: t("handwritten.loadingPage") });
    stageEl.append(loading);

    counterEl.textContent = t("handwritten.pageCounter", {
      count: hw.pages.length,
      current: activeIndex + 1,
      total: hw.pages.length,
    });
    prevBtn.disabled = activeIndex <= 0;
    nextBtn.disabled = activeIndex >= hw.pages.length - 1;
    captionEl.textContent = page.caption || (activeIndex === hw.pages.length - 1 ? hw.caption : "");
    captionEl.hidden = !captionEl.textContent;

    const url = getMediaUrl ? await getMediaUrl(page.mediaId).catch(() => null) : null;
    if (!overlay || hw.pages[activeIndex]?.id !== page.id) return;

    stageEl.replaceChildren();
    if (!url) {
      stageEl.append(makeEl("p", {
        className: "hw-loading",
        textContent: t("handwritten.loadError"),
      }));
      return;
    }

    const isPdf = String(page.mimeType || "").toLowerCase() === "application/pdf";
    if (isPdf) {
      const frame = makeEl("iframe", {
        className: "hw-pdf-frame",
        src: url,
        title: page.name || t("handwritten.pageCounter", { count: hw.pages.length, current: activeIndex + 1, total: hw.pages.length }),
        loading: "lazy",
      });
      const fallback = makeEl("a", {
        className: "hw-ctrl-btn",
        href: url,
        target: "_blank",
        rel: "noopener noreferrer",
        textContent: t("handwritten.openPdfNewTab"),
      });
      stageEl.append(frame, fallback);
      return;
    }

    const img = makeEl("img", {
      className: "hw-page-img",
      src: url,
      alt: page.caption || `${hw.title || "Handwritten letter"} — page ${activeIndex + 1}`,
      draggable: "false",
    });
    applyZoomTransform(img, page.rotation || 0, page.crop);
    stageEl.append(img);
  }

  function openReader(startIndex = 0) {
    activeIndex = Math.max(0, Math.min(hw.pages.length - 1, startIndex));
    zoom = 1;

    prevBtn = makeEl("button", {
      type: "button",
      className: "hw-ctrl-btn",
      textContent: `← ${t("handwritten.prevPage")}`,
      onClick: () => {
        if (activeIndex > 0) { activeIndex -= 1; zoom = 1; void updateStage(); }
      },
    });
    nextBtn = makeEl("button", {
      type: "button",
      className: "hw-ctrl-btn",
      textContent: `${t("handwritten.nextPage")} →`,
      onClick: () => {
        if (activeIndex < hw.pages.length - 1) { activeIndex += 1; zoom = 1; void updateStage(); }
      },
    });
    counterEl = makeEl("span", { className: "hw-counter", textContent: "" });
    zoomLabelEl = makeEl("span", { className: "hw-zoom-label", textContent: "100%" });
    captionEl = makeEl("p", { className: "hw-page-caption", hidden: true });
    stageEl = makeEl("div", { className: "hw-page-stage" });

    const adjustZoom = (delta) => {
      zoom = Math.max(0.75, Math.min(2.5, Math.round((zoom + delta) * 100) / 100));
      const img = stageEl?.querySelector(".hw-page-img");
      const page = hw.pages[activeIndex];
      if (img && page) applyZoomTransform(img, page.rotation || 0, page.crop);
    };

    const toolbar = makeEl("div", { className: "hw-reader-toolbar" }, [
      makeEl("div", { className: "hw-reader-title-wrap" }, [
        makeEl("strong", { textContent: hw.title || t("handwritten.readerTitle") }),
        counterEl,
      ]),
      makeEl("div", { className: "hw-zoom-controls" }, [
        makeEl("button", { type: "button", className: "hw-ctrl-btn", "aria-label": t("handwritten.zoomOutAria"), textContent: "−", onClick: () => adjustZoom(-0.25) }),
        zoomLabelEl,
        makeEl("button", { type: "button", className: "hw-ctrl-btn", "aria-label": t("handwritten.zoomInAria"), textContent: "+", onClick: () => adjustZoom(0.25) }),
        makeEl("button", { type: "button", className: "hw-ctrl-btn", textContent: t("handwritten.close"), onClick: closeReader }),
      ]),
    ]);

    const footer = makeEl("div", { className: "hw-reader-footer" }, [
      prevBtn,
      hw.signature ? makeEl("span", { className: "hw-sig", textContent: hw.signature }) : makeEl("span"),
      nextBtn,
    ]);

    overlay = makeEl("div", {
      className: `hw-reader-overlay${reducedMotion ? " is-reduced" : ""}`,
      role: "dialog",
      "aria-modal": "true",
      "aria-label": hw.title || t("handwritten.readerAria"),
    }, [
      makeEl("div", { className: "hw-reader-paper" }, [
        toolbar,
        stageEl,
        captionEl,
        footer,
      ]),
    ]);

    document.body.append(overlay);
    document.addEventListener("keydown", onKeyDown);
    void updateStage();
  }

  return { openReader, closeReader };
}

/**
 * Builds the editor section for uploading, ordering, rotating, cropping,
 * and previewing handwritten love letter pages.
 */
export function createHandwrittenLetterEditorSection({
  loveLetter,
  websiteId,
  onChange,
  uploadLetterMedia,
  deleteMedia,
  getMediaUrl,
}) {
  if (!loveLetter.handwritten) {
    loveLetter.handwritten = normalizeHandwrittenConfig({});
  }
  const hw = loveLetter.handwritten;

  const statusEl = makeEl("small", { className: "field-hint", role: "status", "aria-live": "polite" });
  const pagesList = makeEl("div", { className: "hw-editor-pages" });

  const fileInput = makeEl("input", {
    type: "file",
    accept: ".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf",
    multiple: true,
    hidden: true,
  });

  async function handleFiles(files) {
    const selected = [...(files || [])];
    if (!selected.length) return;
    if (!websiteId) {
      statusEl.textContent = t("handwritten.saveSiteFirst");
      return;
    }
    statusEl.textContent = t("handwritten.uploadingPage");
    let added = 0;
    for (const file of selected) {
      try {
        const uploaded = await uploadLetterMedia(websiteId, file);
        hw.pages.push({
          id: `hw-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          mediaId: uploaded.id,
          mimeType: uploaded.mimeType,
          name: uploaded.name || file.name,
          caption: "",
          rotation: 0,
          crop: { top: 0, right: 0, bottom: 0, left: 0 },
        });
        added += 1;
      } catch (err) {
        statusEl.textContent = err?.message || t("handwritten.uploadPageFailed");
      }
    }
    if (added > 0) {
      hw.enabled = true;
      if (loveLetter.displayMode === "typed" || !loveLetter.displayMode) {
        loveLetter.displayMode = "both";
      }
      statusEl.textContent = t("handwritten.uploadedPages", { count: added });
      onChange?.();
      renderPages();
    }
    fileInput.value = "";
  }

  fileInput.addEventListener("change", () => { void handleFiles(fileInput.files); });

  const uploadBtn = makeEl("button", {
    type: "button",
    className: "entry-button hw-upload-btn",
    textContent: t("handwritten.uploadBtn"),
    onClick: () => fileInput.click(),
  });

  function renderPages() {
    pagesList.replaceChildren();
    if (!hw.pages.length) {
      pagesList.append(makeEl("p", {
        className: "field-hint",
        textContent: t("handwritten.emptyPages"),
      }));
      return;
    }

    hw.pages.forEach((page, index) => {
      const thumbWrap = makeEl("div", { className: "hw-editor-thumb" });
      const isPdf = String(page.mimeType || "").toLowerCase() === "application/pdf";
      if (isPdf) {
        thumbWrap.append(makeEl("span", { className: "hw-pdf-badge", textContent: "PDF" }));
      } else {
        const img = makeEl("img", { alt: page.name || `Page ${index + 1}` });
        img.style.transform = `rotate(${page.rotation || 0}deg)`;
        const clip = pageCropClipPath(page.crop);
        if (clip) img.style.clipPath = clip;
        thumbWrap.append(img);
        getMediaUrl?.(page.mediaId).then((url) => { if (url) img.src = url; }).catch(() => {});
      }

      const cropControls = makeEl("div", { className: "hw-crop-grid", hidden: true });
      ["top", "right", "bottom", "left"].forEach((side) => {
        const slider = makeEl("input", { type: "range", min: "0", max: "40", step: "1" });
        slider.value = String(page.crop?.[side] || 0);
        const val = makeEl("span", { textContent: `${slider.value}%` });
        slider.addEventListener("input", () => {
          page.crop = page.crop || { top: 0, right: 0, bottom: 0, left: 0 };
          page.crop[side] = Number(slider.value);
          val.textContent = `${slider.value}%`;
          const previewImg = thumbWrap.querySelector("img");
          if (previewImg) previewImg.style.clipPath = pageCropClipPath(page.crop);
          onChange?.();
        });
        cropControls.append(makeEl("label", { className: "hw-crop-label" }, [
          makeEl("span", { textContent: t("handwritten.cropSide", { side }) }),
          val,
          slider,
        ]));
      });

      const captionInput = makeEl("input", {
        type: "text",
        placeholder: t("handwritten.pageCaptionPlaceholder"),
      });
      captionInput.value = page.caption || "";
      captionInput.addEventListener("input", () => {
        page.caption = captionInput.value;
        onChange?.();
      });

      const actions = makeEl("div", { className: "hw-editor-actions" }, [
        makeEl("button", {
          type: "button",
          className: "btn-ghost",
          textContent: "↑",
          disabled: index === 0,
          "aria-label": t("handwritten.moveUpAria"),
          onClick: () => {
            hw.pages = reorderLetterPages(hw.pages, index, index - 1);
            onChange?.();
            renderPages();
          },
        }),
        makeEl("button", {
          type: "button",
          className: "btn-ghost",
          textContent: "↓",
          disabled: index === hw.pages.length - 1,
          "aria-label": t("handwritten.moveDownAria"),
          onClick: () => {
            hw.pages = reorderLetterPages(hw.pages, index, index + 1);
            onChange?.();
            renderPages();
          },
        }),
        !isPdf ? makeEl("button", {
          type: "button",
          className: "btn-ghost",
          textContent: t("handwritten.rotateBtn"),
          onClick: () => {
            page.rotation = ((page.rotation || 0) + 90) % 360;
            onChange?.();
            renderPages();
          },
        }) : null,
        !isPdf ? makeEl("button", {
          type: "button",
          className: "btn-ghost",
          textContent: t("handwritten.cropBtn"),
          onClick: () => { cropControls.hidden = !cropControls.hidden; },
        }) : null,
        makeEl("button", {
          type: "button",
          className: "btn-ghost",
          textContent: t("handwritten.previewBtn"),
          onClick: () => {
            const tempMount = makeEl("div");
            document.body.append(tempMount);
            const reader = renderHandwrittenLetterReader({
              mount: tempMount,
              config: { ...hw, pages: [page] },
              getMediaUrl,
            });
            reader?.openReader(0);
            window.setTimeout(() => tempMount.remove(), 0);
          },
        }),
        makeEl("button", {
          type: "button",
          className: "btn-ghost",
          textContent: t("handwritten.deleteBtn"),
          onClick: async () => {
            if (!window.confirm(t("handwritten.confirmDeletePage", { num: index + 1 }))) return;
            const removed = hw.pages.splice(index, 1)[0];
            onChange?.();
            renderPages();
            if (removed?.mediaId && deleteMedia) {
              await deleteMedia(removed.mediaId).catch(() => {});
            }
          },
        }),
      ]);

      const card = makeEl("div", { className: "hw-editor-card" }, [
        thumbWrap,
        makeEl("div", { className: "hw-editor-meta" }, [
          makeEl("strong", { textContent: t("handwritten.pageTitle", { num: index + 1, name: page.name }) }),
          captionInput,
          actions,
          cropControls,
        ]),
      ]);
      pagesList.append(card);
    });
  }

  function makeSimpleInput(labelText, value, placeholder, onInput, type = "text") {
    const input = makeEl("input", { type, placeholder });
    input.value = value || "";
    input.addEventListener("input", () => { onInput(input.value); onChange?.(); });
    return makeEl("div", { className: "form-field" }, [
      makeEl("label", { textContent: labelText }),
      input,
    ]);
  }

  renderPages();

  return makeEl("div", { className: "hw-editor-box" }, [
    makeEl("h3", { textContent: t("handwritten.heading") }),
    makeEl("p", {
      className: "field-hint",
      textContent: t("handwritten.subtitle"),
    }),
    makeEl("div", { className: "hw-upload-row" }, [
      uploadBtn,
      fileInput,
      hw.pages.length ? makeEl("button", {
        type: "button",
        className: "btn-ghost",
        textContent: t("handwritten.addPage"),
        onClick: () => fileInput.click(),
      }) : null,
    ]),
    makeEl("small", {
      className: "field-hint",
      textContent: t("handwritten.policyNote"),
    }),
    statusEl,
    pagesList,
    makeSimpleInput(t("handwritten.fieldTitle"), hw.title, t("handwritten.fieldTitlePlaceholder"), (v) => { hw.title = v; }),
    makeSimpleInput(t("handwritten.fieldDate"), hw.writtenDate, "", (v) => { hw.writtenDate = v; }, "date"),
    makeSimpleInput(t("handwritten.fieldIntro"), hw.intro, t("handwritten.fieldIntroPlaceholder"), (v) => { hw.intro = v; }),
    makeSimpleInput(t("handwritten.fieldSignature"), hw.signature, t("handwritten.fieldSignaturePlaceholder"), (v) => { hw.signature = v; }),
    makeSimpleInput(t("handwritten.fieldCaption"), hw.caption, t("handwritten.fieldCaptionPlaceholder"), (v) => { hw.caption = v; }),
  ]);
}
