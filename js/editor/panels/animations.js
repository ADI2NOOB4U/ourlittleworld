import {
  EFFECT_CATEGORIES,
  EFFECT_CATALOG,
  CINEMATIC_PAGES,
  PERFORMANCE_PROFILES,
  normalizeCinematicConfig,
  getPageEffect,
  setPageEffect,
} from "../../cinematic-effects.js";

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
      textContent: prof.label,
      title: prof.description,
      onClick: () => {
        config.cinematic = { ...fxConfig, profile: prof.id };
        scheduleUpdate({ immediateSave: false });
        renderStudio();
      },
    })));

    const pagePills = el("div", { className: "studio-fx-page-pills" }, CINEMATIC_PAGES.map((page) => el("button", {
      type: "button",
      className: `studio-fx-page-pill${activeAnimationPage === page.id ? " is-active" : ""}`,
      textContent: page.label,
      onClick: () => {
        activeAnimationPage = page.id;
        renderStudio();
      },
    })));

    const catPills = el("div", { className: "studio-fx-cat-pills" }, [
      { id: "ALL", label: `All (${EFFECT_CATALOG.length})` },
      ...EFFECT_CATEGORIES.map((c) => ({ id: c, label: c })),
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
      placeholder: "Search all 40 effects (e.g. sunset, ink, flip, magnetic)...",
      value: animationSearchQuery,
      "aria-label": "Search cinematic effects",
      onInput: (ev) => {
        animationSearchQuery = ev.target.value || "";
        renderStudio();
      },
    });

    const activeProfObj = PERFORMANCE_PROFILES.find((p) => p.id === fxConfig.profile) || PERFORMANCE_PROFILES[1];
    const modeRow = el("div", { className: "studio-fx-profile-row" }, [
      { id: "2d", label: "2D Flat" },
      { id: "3d", label: "3D Depth" },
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
      "aria-label": "3D depth intensity",
      onInput: (ev) => {
        config.cinematic = { ...fxConfig, depthIntensity: Number(ev.target.value) };
        scheduleUpdate({ immediateSave: false });
      },
    });
    const perspectiveInput = el("input", {
      type: "range", min: "600", max: "1600", step: "50",
      value: String(fxConfig.perspectiveStrength ?? 1000),
      "aria-label": "3D perspective strength",
      onInput: (ev) => {
        config.cinematic = { ...fxConfig, perspectiveStrength: Number(ev.target.value) };
        scheduleUpdate({ immediateSave: false });
      },
    });

    const blocks = [
      el("fieldset", {}, [
        el("legend", { textContent: "Performance Profile" }),
        profileRow,
        el("p", { className: "studio-fx-desc", textContent: activeProfObj.description }),
      ]),
      el("fieldset", {}, [
        el("legend", { textContent: "2D / 3D Depth Mode" }),
        modeRow,
        fxConfig.dimensionMode !== "2d"
          ? el("div", { className: "studio-fx-controls" }, [
            makeField(`Depth (${fxConfig.depthIntensity ?? 0.65})`, depthInput),
            makeField(`Perspective (${fxConfig.perspectiveStrength ?? 1000}px)`, perspectiveInput),
          ])
          : null,
        el("p", { className: "studio-fx-desc", textContent: "Low performance profile and reduced-motion automatically stay in smooth 2D mode." }),
      ]),
      el("fieldset", {}, [
        el("legend", { textContent: "Select Page or Section" }),
        pagePills,
        el("p", { className: "studio-fx-desc", textContent: "Configure distinct cinematic effects for each page. Changes save automatically to your website." }),
      ]),
      el("fieldset", {}, [
        el("legend", { textContent: "Browse 40 Effects by Category" }),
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
        && (!q || item.name.toLowerCase().includes(q) || item.description.toLowerCase().includes(q)));
      if (!items.length) continue;
      blocks.push(el("div", { className: "studio-fx-category", textContent: category }));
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
          "aria-label": `Enable ${item.name}`,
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
          textContent: "Preview",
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
          "aria-label": `${item.name} intensity`,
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
          "aria-label": `${item.name} speed`,
          onInput: (ev) => {
            config.cinematic = setPageEffect(config.cinematic, activeAnimationPage, item.id, { speed: Number(ev.target.value) });
            scheduleUpdate({ immediateSave: false });
          },
        });

        const triggerSelect = el("select", {
          "aria-label": `${item.name} trigger`,
          onChange: (ev) => {
            config.cinematic = setPageEffect(config.cinematic, activeAnimationPage, item.id, { trigger: ev.target.value });
            scheduleUpdate({ immediateSave: false });
          },
        }, item.allowedTriggers.map((tr) => {
          const opt = el("option", { value: tr, textContent: tr });
          if (current.trigger === tr) opt.selected = true;
          return opt;
        }));

        blocks.push(el("div", { className: `studio-fx-card${current.enabled ? " is-enabled" : ""}` }, [
          el("div", { className: "studio-fx-card-head" }, [
            el("div", { className: "studio-fx-card-title" }, [
              el("span", { className: "studio-fx-preview-dot", "data-fx-id": item.id, "aria-hidden": "true" }),
              el("span", { textContent: item.name }),
            ]),
            el("div", { style: "display:flex;align-items:center;gap:8px" }, [previewBtn, toggleBtn]),
          ]),
          el("p", { className: "studio-fx-desc", textContent: item.description }),
          current.enabled
            ? el("div", { className: "studio-fx-controls" }, [
              makeField(`Intensity (${current.intensity})`, intensityInput),
              makeField(`Speed (${current.speed}x)`, speedInput),
              item.allowedTriggers.length > 1 ? makeField("Trigger", triggerSelect) : null,
            ])
            : null,
        ]));
      }
    }

    return el("div", { className: "studio-section studio-animations" }, blocks);
  };
}
