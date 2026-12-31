/**
 * Public Brand Landing Page Interactions for Our Little World.
 * Completely self-contained: never modifies creator drafts or user accounts.
 */

import { t, onLanguageChange } from "./i18n.js";

export function initLanding({ onExploreSample, onCreateWorld, onOpenAccount } = {}) {
  const platformView = document.querySelector("#platform-view");
  if (!platformView) return;

  // 1. Hero 7-second choreographed preview cycle
  const deskPieces = [...platformView.querySelectorAll(".desk-piece[data-step]")];
  const stepDots = [...platformView.querySelectorAll(".hero-step-dot[data-step]")];
  const pauseBtn = platformView.querySelector("#hero-demo-toggle");
  const heroStage = platformView.querySelector(".hero-stage");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let currentStep = 0;
  let heroPaused = reducedMotion;
  let heroInteracting = false;
  let heroInView = true;
  let heroTimer = null;

  function setHeroStep(step) {
    currentStep = step;
    deskPieces.forEach((piece) => {
      const s = Number(piece.dataset.step);
      piece.classList.toggle("is-active", s === step);
    });
    stepDots.forEach((dot) => {
      dot.classList.toggle("is-active", Number(dot.dataset.step) === step);
    });
  }

  function isOverlayOpen() {
    const authEl = document.getElementById("auth-view");
    const editorEl = document.getElementById("editor-panel");
    return Boolean((authEl && !authEl.hidden) || (editorEl && !editorEl.hidden));
  }

  function advanceHero() {
    if (heroPaused || heroInteracting || !heroInView || platformView.hidden || isOverlayOpen()) return;
    setHeroStep((currentStep + 1) % deskPieces.length);
  }

  function startHeroCycle() {
    if (heroTimer) clearInterval(heroTimer);
    setHeroStep(0);
    if (reducedMotion || deskPieces.length < 2) {
      if (pauseBtn) pauseBtn.hidden = true;
      return;
    }
    heroTimer = window.setInterval(advanceHero, 3200);
  }

  if (heroStage && typeof IntersectionObserver !== "undefined") {
    const io = new IntersectionObserver((entries) => {
      heroInView = entries.some((entry) => entry.isIntersecting);
    }, { threshold: 0.15 });
    io.observe(heroStage);
  }

  heroStage?.addEventListener("pointerenter", () => { heroInteracting = true; });
  heroStage?.addEventListener("pointerleave", () => { heroInteracting = false; });
  heroStage?.addEventListener("focusin", () => { heroInteracting = true; });
  heroStage?.addEventListener("focusout", () => { heroInteracting = false; });

  stepDots.forEach((dot) => {
    dot.addEventListener("click", () => {
      setHeroStep(Number(dot.dataset.step));
      if (!heroPaused && heroTimer) {
        clearInterval(heroTimer);
        heroTimer = window.setInterval(advanceHero, 3200);
      }
    });
  });

  pauseBtn?.addEventListener("click", () => {
    heroPaused = !heroPaused;
    pauseBtn.textContent = heroPaused ? t("hero.playPreview") : t("hero.pause");
    pauseBtn.setAttribute("aria-pressed", String(heroPaused));
  });

  startHeroCycle();

  // 2. Self-contained Interactive Sandbox Demo
  const demoViewport = platformView.querySelector("#demo-stage-viewport");
  const demoTabs = [...platformView.querySelectorAll(".demo-tab-btn")];
  const demoPanels = [...platformView.querySelectorAll(".demo-panel")];
  const themePills = [...platformView.querySelectorAll(".demo-theme-pill")];

  demoTabs.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.demoTab;
      demoTabs.forEach((b) => {
        const active = b.dataset.demoTab === target;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", String(active));
      });
      demoPanels.forEach((p) => {
        p.hidden = p.dataset.demoPanel !== target;
      });
    });
  });

  themePills.forEach((pill) => {
    pill.addEventListener("click", () => {
      const theme = pill.dataset.demoTheme;
      themePills.forEach((p) => {
        const active = p.dataset.demoTheme === theme;
        p.classList.toggle("is-active", active);
        p.setAttribute("aria-pressed", String(active));
      });
      if (demoViewport) demoViewport.dataset.previewTheme = theme;
    });
  });

  // Sample sandbox heart tap teaser
  const demoHeartBtn = platformView.querySelector("#demo-heart-tap");
  const demoHeartOut = platformView.querySelector("#demo-heart-output");
  let demoTaps = 0;
  if (demoHeartBtn && demoHeartOut) {
    demoHeartBtn.addEventListener("click", () => {
      demoTaps += 1;
      demoHeartOut.textContent = demoTaps % 2 === 1
        ? t("hero.demoTapOdd")
        : t("hero.demoTapEven");
    });
  }

  // 3. Accessible FAQ Accordion
  const faqTriggers = [...platformView.querySelectorAll(".faq-trigger")];
  faqTriggers.forEach((btn) => {
    btn.addEventListener("click", () => {
      const expanded = btn.getAttribute("aria-expanded") === "true";
      const panelId = btn.getAttribute("aria-controls");
      const panel = panelId ? document.getElementById(panelId) : null;
      btn.setAttribute("aria-expanded", String(!expanded));
      if (panel) panel.hidden = expanded;
    });
  });

  const templateFolder = platformView.querySelector("#photo-mode-studio-folder");
  const templateFolderToggle = templateFolder?.querySelector(".template-folder-toggle");
  const templateFolderSummary = templateFolder?.querySelector(".template-folder-summary");
  const syncTemplateFolderState = () => {
    if (!templateFolder || !templateFolderToggle) return;
    templateFolderToggle.textContent = t(
      templateFolder.open ? "photoMode.folderCloseAction" : "photoMode.folderAction",
    );
    templateFolderSummary?.setAttribute("aria-expanded", String(templateFolder.open));
  };
  templateFolder?.addEventListener("toggle", syncTemplateFolderState);
  syncTemplateFolderState();

  // 4. Scroll-triggered reveals
  const revealEls = [...platformView.querySelectorAll(".reveal-on-scroll")];
  if (!reducedMotion && "IntersectionObserver" in window && revealEls.length) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    revealEls.forEach((el) => observer.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("is-visible"));
  }

  // 5. Primary CTAs & Explore actions
  platformView.querySelectorAll("[data-action='explore-sample']").forEach((btn) => {
    btn.addEventListener("click", () => {
      onExploreSample?.({
        themePreset: btn.dataset.themePreset || null,
        sampleVariant: btn.dataset.sampleVariant || "blank",
        sampleParentRole: btn.dataset.sampleParentRole || null,
      });
    });
  });

  platformView.querySelectorAll("[data-action='create-world']").forEach((btn) => {
    btn.addEventListener("click", () => {
      onCreateWorld?.(btn.dataset.template || "our-little-world", btn.dataset.themePreset || null);
    });
  });

  platformView.querySelector("#landing-account-btn")?.addEventListener("click", () => {
    onOpenAccount?.();
  });

  // 6. Accessible Mobile Navigation Drawer
  const menuToggle = platformView.querySelector("#landing-menu-toggle");
  const mobileMenu = platformView.querySelector("#landing-mobile-menu");
  const closeMobileMenu = ({ restoreFocus = false } = {}) => {
    if (!mobileMenu || mobileMenu.hidden) return;
    mobileMenu.hidden = true;
    menuToggle?.setAttribute("aria-expanded", "false");
    menuToggle?.setAttribute("aria-label", t("hero.openMenu"));
    document.body.style.overflow = "";
    if (restoreFocus) menuToggle?.focus();
  };

  menuToggle?.addEventListener("click", () => {
    if (!mobileMenu) return;
    const willOpen = mobileMenu.hidden;
    mobileMenu.hidden = !willOpen;
    menuToggle.setAttribute("aria-expanded", String(willOpen));
    menuToggle.setAttribute("aria-label", willOpen ? t("hero.closeMenu") : t("hero.openMenu"));
    document.body.style.overflow = willOpen ? "hidden" : "";
    if (willOpen) mobileMenu.querySelector("a, button")?.focus();
  });

  onLanguageChange(() => {
    syncTemplateFolderState();
    if (pauseBtn) {
      pauseBtn.textContent = heroPaused ? t("hero.playPreview") : t("hero.pause");
    }
    if (menuToggle) {
      menuToggle.setAttribute("aria-label", mobileMenu && !mobileMenu.hidden ? t("hero.closeMenu") : t("hero.openMenu"));
    }
    if (demoHeartOut && demoTaps > 0) {
      demoHeartOut.textContent = demoTaps % 2 === 1
        ? t("hero.demoTapOdd")
        : t("hero.demoTapEven");
    }
  });

  mobileMenu?.querySelectorAll("a, button").forEach((el) => {
    el.addEventListener("click", () => closeMobileMenu());
  });

  platformView.querySelector("#landing-mobile-account-btn")?.addEventListener("click", () => {
    closeMobileMenu();
    onOpenAccount?.();
  });

  document.addEventListener("keydown", (e) => {
    if (!mobileMenu || mobileMenu.hidden) return;

    if (e.key === "Escape") {
      e.preventDefault();
      closeMobileMenu({ restoreFocus: true });
      return;
    }

    if (e.key === "Tab") {
      const focusable = [...mobileMenu.querySelectorAll(
        "a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex='-1'])",
      )].filter((el) => !el.hidden && el.getClientRects().length);
      if (!focusable.length) {
        e.preventDefault();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const focusOutsideMenu = !mobileMenu.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === first || focusOutsideMenu)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || focusOutsideMenu)) {
        e.preventDefault();
        first.focus();
      }
    }
  });
}
