import {
  EFFECT_CATEGORIES,
  EFFECT_CATALOG,
  CINEMATIC_PAGES,
  PERFORMANCE_PROFILES,
  normalizeCinematicConfig,
  getPageEffect,
  setPageEffect,
} from "../../cinematic-effects.js";
import { t } from "../../i18n.js";

const CATEGORY_KEYS = {
  "Signature Romantic & Atmospheric": "signature",
  "Spatial, Gallery & Memory Experiences": "spatial",
  "Scroll, Typography & Editorial Storytelling": "editorial",
  "Tactile Micro-Interactions & Controls": "tactile",
};

const PAGE_KEYS = {
  home: "home",
  "our-story": "ourStory",
  memories: "memories",
  "love-letter": "loveLetter",
  music: "music",
  surprises: "surprises",
  proposal: "proposal",
};

function translatedEffect(item, field) {
  return t(`editor.animations.effects.${item.id}.${field}`);
}

export function createAnimationsPanel({
  config,
  el,
  makeField,
  scheduleUpdate,
  renderStudio,
  onPreviewEffect,
}) {
  let activeAnimationPage = "home";
  let activeAnimationCategory = "ALL";
  let animationSearchQuery = "";

  return function renderAnimations() {
    config.cinematic = normalizeCinematicConfig(config.cinematic);
    const fxConfig = config.cinematic;

    const profileRow = el("div", { className: "studio-fx-profile-row" }, PERFORMANCE_PROFILES.map((prof) => el("button", {
      type: "button",
      className: `studio-fx-profile-btn${fxConfig.profile === prof.id ? " is-active" : ""}`,
      textContent: t(`editor.animations.profile${prof.id[0].toUpperCase()}${prof.id.slice(1)}`),
      title: t(`editor.animations.profile${prof.id[0].toUpperCase()}${prof.id.slice(1)}Description`),
      onClick: () => {
        config.cinematic = { ...fxConfig, profile: prof.id };
        scheduleUpdate({ immediateSave: false });
        renderStudio();
      },
    })));

    const pagePills = el("div", { className: "studio-fx-page-pills" }, CINEMATIC_PAGES.map((page) => el("button", {
      type: "button",
      className: `studio-fx-page-pill${activeAnimationPage === page.id ? " is-active" : ""}`,
      textContent: t(`editor.animations.pages.${PAGE_KEYS[page.id]}`),
      onClick: () => {
        activeAnimationPage = page.id;
        renderStudio();
      },
    })));

    const catPills = el("div", { className: "studio-fx-cat-pills" }, [
      { id: "ALL", label: t("editor.animations.allEffects", { count: EFFECT_CATALOG.length }) },
      ...EFFECT_CATEGORIES.map((c) => ({ id: c, label: t(`editor.animations.categories.${CATEGORY_KEYS[c]}`) })),
    ].map((cat) => el("button", {
      type: "button",
      className: `studio-fx-cat-pill${activeAnimationCategory === cat.id ? " is-active" : ""}`,
      textContent: cat.label,
      onClick: () => {
        activeAnimationCategory = cat.id;
        renderStudio();
      },
    })));

    const searchInput = el("input", {
      type: "search",
      className: "studio-fx-search-input",
      placeholder: t("editor.animations.searchPlaceholder"),
      value: animationSearchQuery,
      "aria-label": t("editor.animations.searchAria"),
      onInput: (ev) => {
        animationSearchQuery = ev.target.value || "";
        renderStudio();
      },
    });

    const modeRow = el("div", { className: "studio-fx-profile-row" }, [
      { id: "2d", label: t("editor.animations.mode2d") },
      { id: "3d", label: t("editor.animations.mode3d") },
    ].map((m) => el("button", {
      type: "button",
      className: `studio-fx-profile-btn${(fxConfig.dimensionMode || "3d") === m.id ? " is-active" : ""}`,
      textContent: m.label,
      onClick: () => {
        config.cinematic = { ...fxConfig, dimensionMode: m.id };
        scheduleUpdate({ immediateSave: false });
        renderStudio();
      },
    })));
    const depthInput = el("input", {
      type: "range", min: "0", max: "1", step: "0.05",
      value: String(fxConfig.depthIntensity ?? 0.65),
      "aria-label": t("editor.animations.depthAria"),
      onInput: (ev) => {
        config.cinematic = { ...fxConfig, depthIntensity: Number(ev.target.value) };
        scheduleUpdate({ immediateSave: false });
      },
    });
    const perspectiveInput = el("input", {
      type: "range", min: "600", max: "1600", step: "50",
      value: String(fxConfig.perspectiveStrength ?? 1000),
      "aria-label": t("editor.animations.perspectiveAria"),
      onInput: (ev) => {
        config.cinematic = { ...fxConfig, perspectiveStrength: Number(ev.target.value) };
        scheduleUpdate({ immediateSave: false });
      },
    });

    const blocks = [
      el("fieldset", {}, [
        el("legend", { textContent: t("editor.animations.performanceLegend") }),
        profileRow,
        el("p", { className: "studio-fx-desc", textContent: t(`editor.animations.profile${fxConfig.profile[0].toUpperCase()}${fxConfig.profile.slice(1)}Description`) }),
      ]),
      el("fieldset", {}, [
        el("legend", { textContent: t("editor.animations.depthLegend") }),
        modeRow,
        fxConfig.dimensionMode !== "2d"
          ? el("div", { className: "studio-fx-controls" }, [
            makeField(t("editor.animations.depthLabel", { value: fxConfig.depthIntensity ?? 0.65 }), depthInput),
            makeField(t("editor.animations.perspectiveLabel", { value: fxConfig.perspectiveStrength ?? 1000 }), perspectiveInput),
          ])
          : null,
        el("p", { className: "studio-fx-desc", textContent: t("editor.animations.reducedMotionNote") }),
      ]),
      el("fieldset", {}, [
        el("legend", { textContent: t("editor.animations.pageLegend") }),
        pagePills,
        el("p", { className: "studio-fx-desc", textContent: t("editor.animations.pageNote") }),
      ]),
      el("fieldset", {}, [
        el("legend", { textContent: t("editor.animations.effectsLegend") }),
        catPills,
        searchInput,
      ]),
    ];

    const q = animationSearchQuery.trim().toLowerCase();
    const visibleCategories = activeAnimationCategory === "ALL"
      ? EFFECT_CATEGORIES
      : EFFECT_CATEGORIES.filter((c) => c === activeAnimationCategory);

    for (const category of visibleCategories) {
      const items = EFFECT_CATALOG.filter((item) => item.category === category
        && (!q || item.name.toLowerCase().includes(q) || item.description.toLowerCase().includes(q)
          || translatedEffect(item, "name").toLowerCase().includes(q)
          || translatedEffect(item, "description").toLowerCase().includes(q)));
      if (!items.length) continue;
      blocks.push(el("div", { className: "studio-fx-category", textContent: t(`editor.animations.categories.${CATEGORY_KEYS[category]}`) }));
      for (const item of items) {
        const current = getPageEffect(fxConfig, activeAnimationPage, item.id) || {
          type: item.id,
          enabled: false,
          intensity: 0.65,
          speed: 1,
          trigger: item.defaultTrigger,
        };

        const toggleBtn = el("input", {
          type: "checkbox",
          "aria-label": t("editor.animations.enableEffect", { name: translatedEffect(item, "name") }),
          onChange: (ev) => {
            config.cinematic = setPageEffect(config.cinematic, activeAnimationPage, item.id, { enabled: ev.target.checked });
            scheduleUpdate({ immediateSave: false });
            renderStudio();
          },
        });
        toggleBtn.checked = Boolean(current.enabled);

        const previewBtn = el("button", {
          type: "button",
          className: "editor-secondary",
          textContent: t("editor.preview"),
          onClick: () => {
            if (typeof onPreviewEffect === "function") {
              onPreviewEffect(item.id, { intensity: current.intensity, speed: current.speed, pageId: activeAnimationPage });
            }
          },
        });

        const intensityInput = el("input", {
          type: "range",
          min: "0.1",
          max: "1",
          step: "0.05",
          value: String(current.intensity),
          "aria-label": t("editor.animations.intensityAria", { name: translatedEffect(item, "name") }),
          onInput: (ev) => {
            config.cinematic = setPageEffect(config.cinematic, activeAnimationPage, item.id, { intensity: Number(ev.target.value) });
            scheduleUpdate({ immediateSave: false });
          },
        });

        const speedInput = el("input", {
          type: "range",
          min: "0.4",
          max: "2",
          step: "0.1",
          value: String(current.speed),
          "aria-label": t("editor.animations.speedAria", { name: translatedEffect(item, "name") }),
          onInput: (ev) => {
            config.cinematic = setPageEffect(config.cinematic, activeAnimationPage, item.id, { speed: Number(ev.target.value) });
            scheduleUpdate({ immediateSave: false });
          },
        });

        const triggerSelect = el("select", {
          "aria-label": t("editor.animations.triggerAria", { name: translatedEffect(item, "name") }),
          onChange: (ev) => {
            config.cinematic = setPageEffect(config.cinematic, activeAnimationPage, item.id, { trigger: ev.target.value });
            scheduleUpdate({ immediateSave: false });
          },
        }, item.allowedTriggers.map((tr) => {
          const opt = el("option", { value: tr, textContent: t(`editor.animations.triggers.${tr}`) });
          if (current.trigger === tr) opt.selected = true;
          return opt;
        }));

        blocks.push(el("div", { className: `studio-fx-card${current.enabled ? " is-enabled" : ""}` }, [
          el("div", { className: "studio-fx-card-head" }, [
            el("div", { className: "studio-fx-card-title" }, [
              el("span", { className: "studio-fx-preview-dot", "data-fx-id": item.id, "aria-hidden": "true" }),
              el("span", { textContent: translatedEffect(item, "name") }),
            ]),
            el("div", { style: "display:flex;align-items:center;gap:8px" }, [previewBtn, toggleBtn]),
          ]),
          el("p", { className: "studio-fx-desc", textContent: translatedEffect(item, "description") }),
          current.enabled
            ? el("div", { className: "studio-fx-controls" }, [
              makeField(t("editor.animations.intensityLabel", { value: current.intensity }), intensityInput),
              makeField(t("editor.animations.speedLabel", { value: current.speed }), speedInput),
              item.allowedTriggers.length > 1 ? makeField(t("editor.animations.trigger"), triggerSelect) : null,
            ])
            : null,
        ]));
      }
    }

    return el("div", { className: "studio-section studio-animations" }, blocks);
  };
}
