/**
 * Explicit 11-State Wax-Sealed Love Letter Experience (Phase 2).
 *
 * State machine:
 * closed -> waxPouring -> stamping -> sealed -> pulling -> cracked
 *        -> opening -> withdrawing -> unfolding -> reading -> resealing
 *
 * - Jagged two-piece wax crack leaves halves on flap & envelope body.
 * - Opaque cardstock hides paper completely until flap rotates behind paper.
 * - Supports pointer drag, tap, keyboard (Enter/Space), Skip, Replay, Reseal,
 *   sound toggle, screen-reader announcements, and reduced-motion bypass.
 */
import {
  playWaxDrop,
  playStampThud,
  playWaxCrack,
  playPaperRustle,
  playSoftChime,
  setSfxMuted,
  isSfxMuted,
} from "./sfx.js";
import { t } from "./i18n.js";
import { hapticWaxCrack } from "./haptics.js";

let newYearModulePromise = null;
function loadNewYearModule() {
  if (!newYearModulePromise) {
    newYearModulePromise = import("./new-year-3d.js?v=4").catch((err) => {
      newYearModulePromise = null;
      throw err;
    });
  }
  return newYearModulePromise;
}

const VALID_STATES = [
  "closed",
  "waxPouring",
  "stamping",
  "sealed",
  "pulling",
  "cracked",
  "opening",
  "withdrawing",
  "unfolding",
  "reading",
  "resealing",
];

export function initLetterExperience({ skipStage = false } = {}) {
  const stage = document.querySelector("#letter-envelope-stage");
  const sealHandle = document.querySelector("#letter-wax-seal");
  const statusEl = document.querySelector("#letter-stage-instruction");
  const skipBtn = document.querySelector("#letter-skip-btn");
  const sheet = document.querySelector("#letter-sheet");
  const replayBtn = document.querySelector("#letter-replay-btn");
  const newYearBtn = document.querySelector("#letter-new-year-btn");
  const soundBtn = document.querySelector("#letter-sound-btn");
  const sealMonogram = document.querySelector("#letter-seal-monogram");

  if (!stage || !sheet) return null;

  let currentState = "closed";
  let timers = [];
  let dragStart = null;
  let dragOffset = { x: 0, y: 0 };
  let newYearShownOnce = false;
  let activeNewYearCtrl = null;

  function setState(nextState, statusText = "") {
    if (!VALID_STATES.includes(nextState)) return;
    currentState = nextState;
    stage.dataset.letterState = nextState;
    stage.closest(".panel-letter")?.setAttribute("data-letter-state", nextState);

    stage.classList.toggle("is-sealing", nextState === "waxPouring" || nextState === "stamping");
    stage.classList.toggle("is-stamping", nextState === "stamping");
    stage.classList.toggle("is-sealed", nextState === "sealed" || nextState === "pulling");
    stage.classList.toggle("is-pulling", nextState === "pulling");
    stage.classList.toggle("is-breaking", nextState === "cracked" || nextState === "opening" || nextState === "withdrawing");
    stage.classList.toggle("has-residue", nextState === "cracked" || nextState === "opening" || nextState === "withdrawing");
    stage.classList.toggle("is-opening", nextState === "opening" || nextState === "withdrawing" || nextState === "unfolding");
    stage.classList.toggle("is-withdrawing", nextState === "withdrawing" || nextState === "unfolding");
    stage.classList.toggle("is-fading", nextState === "unfolding" || nextState === "reading");
    stage.classList.toggle("is-resealing", nextState === "resealing");

    if (sealHandle) {
      const interactive = nextState === "sealed" || nextState === "pulling";
      sealHandle.setAttribute("aria-disabled", String(!interactive));
    }
    if (statusText && statusEl) {
      statusEl.textContent = statusText;
    }
  }

  function clearTimers() {
    timers.forEach((id) => clearTimeout(id));
    timers = [];
  }

  function schedule(fn, ms) {
    const id = window.setTimeout(fn, ms);
    timers.push(id);
    return id;
  }

  function syncSoundButton() {
    if (!soundBtn) return;
    const muted = isSfxMuted();
    soundBtn.textContent = t(muted ? "recipient.soundOff" : "recipient.soundOn");
    soundBtn.setAttribute("aria-pressed", String(!muted));
  }

  function showReadableLetter({ animateUnfold = true } = {}) {
    clearTimers();
    stage.hidden = true;
    setState("reading", "Letter opened.");
    sheet.hidden = false;
    sheet.classList.remove("is-unfolding");
    if (animateUnfold && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      void sheet.offsetWidth;
      sheet.classList.add("is-unfolding");
    }
  }

  function runOpenSequence({ peelX = 18, peelY = -28 } = {}) {
    if (["cracked", "opening", "withdrawing", "unfolding", "reading"].includes(currentState)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      showReadableLetter({ animateUnfold: false });
      return;
    }

    clearTimers();
    if (sealHandle) {
      sealHandle.style.setProperty("--wax-peel-x", `${Math.round(peelX)}px`);
      sealHandle.style.setProperty("--wax-peel-y", `${Math.round(peelY)}px`);
      sealHandle.style.transform = "";
    }

    // cracked -> opening -> withdrawing -> unfolding -> reading
    setState("cracked", "Breaking the wax seal…");
    playWaxCrack();
    hapticWaxCrack();

    schedule(() => {
      setState("opening", "Opening the envelope…");
      playPaperRustle();
    }, 360);

    schedule(() => {
      setState("withdrawing", "Drawing the letter out…");
    }, 980);

    schedule(() => {
      setState("unfolding", "Unfolding your letter…");
    }, 1520);

    schedule(() => {
      playSoftChime();
      showReadableLetter({ animateUnfold: true });
    }, 1960);
  }

  function runSealingIntro() {
    clearTimers();
    dragStart = null;
    stage.hidden = false;
    sheet.hidden = true;
    sheet.classList.remove("is-unfolding");

    if (sealHandle) {
      sealHandle.style.transform = "";
      sealHandle.style.opacity = "";
    }

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setState("sealed", "Press Enter, Space, or tap the wax seal to read.");
      return;
    }

    // closed -> waxPouring -> stamping -> sealed
    setState("closed", "Preparing your letter…");

    schedule(() => {
      setState("waxPouring", "Pouring warm wax…");
      playWaxDrop();
    }, 240);

    schedule(() => {
      setState("stamping", "Pressing the seal…");
      playStampThud();
    }, 840);

    schedule(() => {
      setState("sealed", "Some letters deserve to be opened slowly. Drag or tap the seal.");
    }, 1560);
  }

  function resealAndReplay() {
    clearTimers();
    dragStart = null;
    setState("resealing", "Folding and resealing…");
    sheet.hidden = true;
    sheet.classList.remove("is-unfolding");
    stage.hidden = false;
    schedule(() => {
      runSealingIntro();
      sealHandle?.focus();
    }, 180);
  }

  if (sealHandle) {
    sealHandle.addEventListener("pointerdown", (e) => {
      if (currentState !== "sealed") return;
      e.preventDefault();
      sealHandle.setPointerCapture?.(e.pointerId);
      dragStart = { x: e.clientX, y: e.clientY, time: performance.now() };
      dragOffset = { x: 0, y: 0 };
      sealHandle.classList.add("is-dragging");
      setState("pulling", "Keep pulling to break the seal…");
    });

    sealHandle.addEventListener("pointermove", (e) => {
      if (!dragStart || currentState !== "pulling") return;
      e.preventDefault();
      dragOffset = { x: e.clientX - dragStart.x, y: e.clientY - dragStart.y };
      const dist = Math.hypot(dragOffset.x, dragOffset.y);
      const scaleY = 1 + Math.min(0.22, dist / 240);
      const rot = Math.max(-16, Math.min(16, dragOffset.x * 0.18));
      sealHandle.style.transform = `translate(calc(-50% + ${dragOffset.x}px), calc(-50% + ${dragOffset.y}px)) scale(1, ${scaleY}) rotate(${rot}deg)`;

      if (dist >= 52) {
        dragStart = null;
        sealHandle.classList.remove("is-dragging");
        try { sealHandle.releasePointerCapture?.(e.pointerId); } catch {}
        runOpenSequence({
          peelX: dragOffset.x * 1.25,
          peelY: dragOffset.y * 1.25 - 16,
        });
      }
    });

    const endDrag = (e) => {
      if (!dragStart) return;
      const elapsed = performance.now() - dragStart.time;
      const dist = Math.hypot(dragOffset.x, dragOffset.y);
      dragStart = null;
      sealHandle.classList.remove("is-dragging");
      try { sealHandle.releasePointerCapture?.(e.pointerId); } catch {}

      if (dist < 12 && elapsed < 400 && currentState === "pulling") {
        runOpenSequence();
      } else if (currentState === "pulling") {
        sealHandle.style.transform = "";
        setState("sealed", "Some letters deserve to be opened slowly. Drag or tap the seal.");
      }
    };

    sealHandle.addEventListener("pointerup", endDrag);
    sealHandle.addEventListener("pointercancel", endDrag);

    sealHandle.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && (currentState === "sealed" || currentState === "pulling")) {
        e.preventDefault();
        runOpenSequence();
      }
    });
  }

  function openNewYearCelebration({ force = false } = {}) {
    if (!force && (newYearShownOnce || skipStage)) return;
    newYearShownOnce = true;
    activeNewYearCtrl?.close?.();
    const requestToken = {};
    activeNewYearCtrl = { token: requestToken, cancelled: false, close() { this.cancelled = true; } };
    void loadNewYearModule()
      .then(({ launchNewYear3DSurprise }) => {
        if (activeNewYearCtrl?.token !== requestToken || activeNewYearCtrl.cancelled) return;
        activeNewYearCtrl = launchNewYear3DSurprise({
          onOpenLetter: () => {
            if (!stage.hidden && currentState !== "reading" && !skipStage) {
              runOpenSequence();
            }
          },
          onClose: () => {
            activeNewYearCtrl = null;
          },
        });
      })
      .catch(() => {
        if (activeNewYearCtrl?.token === requestToken) activeNewYearCtrl = null;
      });
  }

  skipBtn?.addEventListener("click", () => showReadableLetter({ animateUnfold: false }));
  replayBtn?.addEventListener("click", resealAndReplay);
  newYearBtn?.addEventListener("click", () => openNewYearCelebration({ force: true }));
  soundBtn?.addEventListener("click", () => {
    setSfxMuted(!isSfxMuted());
    syncSoundButton();
  });

  syncSoundButton();

  if (skipStage) {
    showReadableLetter({ animateUnfold: false });
  } else {
    setState("closed", "Preparing your letter…");
  }

  return {
    getState: () => currentState,
    onEnter: () => {
      if (currentState !== "reading" && !skipStage) runSealingIntro();
      if (!newYearShownOnce && !skipStage) {
        openNewYearCelebration();
      }
    },
    onLeave: () => {
      clearTimers();
      dragStart = null;
      activeNewYearCtrl?.close?.();
    },
    openNewYear: () => openNewYearCelebration({ force: true }),
    setMonogram: (text) => {
      if (sealMonogram) sealMonogram.textContent = text || "♥";
    },
    revealImmediately: () => showReadableLetter({ animateUnfold: false }),
    replay: resealAndReplay,
  };
}
