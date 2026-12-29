import { playCatchTick, playSoftChime } from "./sfx.js";
import { t } from "./i18n.js";
import { demoWebsite } from "../data/content.js";

const states = new Map();

export function cancelCatchHearts(websiteKey) {
  const state = states.get(websiteKey);
  if (!state) return;
  if (state.raf) cancelAnimationFrame(state.raf);
  state.raf = null;
  if (state.timer) clearInterval(state.timer);
  state.timer = null;
  if (state.cleanup) state.cleanup();
  state.cleanup = null;
}

export function initCatchHearts({ websiteKey, config, mount }) {
  if (!mount) return;
  cancelCatchHearts(websiteKey);

  const highKey = `our-little-world:catch-high:${websiteKey}`;
  let bestScore = 0;
  try {
    bestScore = Number(window.localStorage.getItem(highKey)) || 0;
  } catch {
    bestScore = 0;
  }

  const durationSec = Math.min(45, Math.max(25, Number(config?.durationSeconds) || 35));
  const diff = config?.difficulty || "classic";
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const speedMul = (diff === "gentle" ? 0.78 : diff === "lively" ? 1.28 : 1) * (reduced ? 0.65 : 1);

  const state = {
    running: false,
    paused: false,
    ended: false,
    score: 0,
    timeLeft: durationSec,
    basketX: 0.5, // normalized 0..1
    items: [],
    raf: null,
    timer: null,
    lastTs: 0,
    spawnAccum: 0,
    cleanup: null,
  };
  states.set(websiteKey, state);

  mount.replaceChildren();

  const bar = document.createElement("div");
  bar.className = "memory-status";
  const scoreEl = document.createElement("span");
  scoreEl.className = "memory-moves";
  const timeEl = document.createElement("span");
  const bestEl = document.createElement("span");
  bestEl.textContent = t("games.catchHearts.best", { score: bestScore });

  const btnGroup = document.createElement("div");
  btnGroup.className = "memory-actions";
  const pauseBtn = document.createElement("button");
  pauseBtn.type = "button";
  pauseBtn.className = "editor-reset";
  pauseBtn.textContent = t("games.catchHearts.pause");
  const restartBtn = document.createElement("button");
  restartBtn.type = "button";
  restartBtn.className = "editor-reset";
  restartBtn.textContent = t("games.catchHearts.restart");
  btnGroup.append(pauseBtn, restartBtn);

  bar.append(scoreEl, timeEl, bestEl, btnGroup);

  const arena = document.createElement("div");
  arena.className = "catch-arena";

  const canvas = document.createElement("canvas");
  canvas.className = "catch-canvas";
  canvas.setAttribute("aria-label", t("games.catchHearts.aria"));
  canvas.tabIndex = 0;

  const overlay = document.createElement("div");
  overlay.className = "catch-overlay";

  arena.append(canvas, overlay);
  mount.append(bar, arena);

  function updateHud() {
    scoreEl.textContent = t("games.catchHearts.score", { score: state.score });
    timeEl.textContent = `${state.timeLeft}s`;
    bestEl.textContent = t("games.catchHearts.best", { score: bestScore });
  }

  function showStartOverlay() {
    overlay.hidden = false;
    overlay.replaceChildren();
    const h = document.createElement("h2");
    h.textContent = t("games.catchHearts.title");
    const p = document.createElement("p");
    p.textContent = reduced
      ? t("games.catchHearts.instructionsReduced")
      : t("games.catchHearts.instructions");
    const start = document.createElement("button");
    start.type = "button";
    start.className = "entry-button";
    start.textContent = t("games.catchHearts.start");
    start.addEventListener("click", startGame);
    overlay.append(h, p, start);
  }

  function showEndOverlay() {
    overlay.hidden = false;
    overlay.replaceChildren();
    if (state.score > bestScore) {
      bestScore = state.score;
      try { localStorage.setItem(highKey, String(bestScore)); } catch {}
    }
    updateHud();
    playSoftChime();

    const h = document.createElement("h2");
    h.textContent = t("games.catchHearts.finalScore", { score: state.score });
    const p = document.createElement("p");
    p.textContent = config?.endMessage === demoWebsite.catchHearts.endMessage
      ? t("games.catchHearts.defaultEnd")
      : config?.endMessage || t("games.catchHearts.defaultEnd");
    const again = document.createElement("button");
    again.type = "button";
    again.className = "entry-button";
    again.textContent = t("games.catchHearts.playAgain");
    again.addEventListener("click", startGame);
    overlay.append(h, p, again);
  }

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(260, Math.round(rect.width));
    const h = Math.max(260, Math.round(rect.height));
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function drawScene(ctx, w, h) {
    ctx.clearRect(0, 0, w, h);

    // Draw falling items
    state.items.forEach((item) => {
      const x = item.x * w;
      const y = item.y * h;
      ctx.save();
      ctx.translate(x, y);
      if (item.kind === "distract") {
        ctx.fillStyle = "#82727a";
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#f5ebe6";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-4, -4);
        ctx.lineTo(4, 4);
        ctx.moveTo(4, -4);
        ctx.lineTo(-4, 4);
        ctx.stroke();
      } else {
        ctx.fillStyle = item.gold ? "#e8c4a2" : "#d64560";
        ctx.font = "22px serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("♥", 0, 0);
      }
      ctx.restore();
    });

    // Draw catcher basket
    const bx = state.basketX * w;
    const by = h - 28;
    const bw = Math.min(82, w * 0.22);
    ctx.save();
    ctx.fillStyle = "#e8c4a2";
    ctx.strokeStyle = "#d64560";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx - bw / 2, by - 10, bw, 20, 8);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function step(ts) {
    if (!state.running || state.paused || state.ended) return;
    if (!state.lastTs) state.lastTs = ts;
    const dt = Math.min(0.05, (ts - state.lastTs) / 1000);
    state.lastTs = ts;

    const { ctx, w, h } = resizeCanvas();
    const elapsedRatio = 1 - state.timeLeft / durationSec;
    const spawnInterval = Math.max(0.28, (0.68 - elapsedRatio * 0.28) / speedMul);
    state.spawnAccum += dt;
    if (state.spawnAccum >= spawnInterval) {
      state.spawnAccum = 0;
      const isDistract = Math.random() < 0.2;
      state.items.push({
        x: 0.08 + Math.random() * 0.84,
        y: -0.04,
        vy: (0.28 + Math.random() * 0.16 + elapsedRatio * 0.18) * speedMul,
        kind: isDistract ? "distract" : "heart",
        gold: !isDistract && Math.random() < 0.18,
      });
    }

    const bx = state.basketX;
    const catchHalfW = Math.min(82, w * 0.22) / w / 2 + 0.03;

    state.items = state.items.filter((item) => {
      item.y += item.vy * dt;
      if (item.y >= 0.86 && item.y <= 0.95 && Math.abs(item.x - bx) <= catchHalfW) {
        if (item.kind === "distract") {
          state.score = Math.max(0, state.score - 2);
        } else {
          state.score += item.gold ? 3 : 1;
          playCatchTick();
        }
        updateHud();
        return false;
      }
      return item.y < 1.06;
    });

    drawScene(ctx, w, h);
    state.raf = requestAnimationFrame(step);
  }

  function startGame() {
    cancelCatchHearts(websiteKey);
    states.set(websiteKey, state);
    state.running = true;
    state.paused = false;
    state.ended = false;
    state.score = 0;
    state.timeLeft = durationSec;
    state.items = [];
    state.lastTs = 0;
    state.spawnAccum = 0;
    overlay.hidden = true;
    pauseBtn.textContent = t("games.catchHearts.pause");
    updateHud();
    attachControls();

    state.timer = window.setInterval(() => {
      if (state.paused || !state.running) return;
      state.timeLeft -= 1;
      updateHud();
      if (state.timeLeft <= 0) {
        state.running = false;
        state.ended = true;
        clearInterval(state.timer);
        state.timer = null;
        if (state.raf) cancelAnimationFrame(state.raf);
        state.raf = null;
        showEndOverlay();
      }
    }, 1000);

    state.raf = requestAnimationFrame(step);
  }

  function setBasketFromClientX(clientX) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    state.basketX = Math.min(0.92, Math.max(0.08, (clientX - rect.left) / rect.width));
  }

  function attachControls() {
    const onPointerMove = (e) => {
      if (!state.running || state.paused) return;
      setBasketFromClientX(e.clientX);
    };
    const onPointerDown = (e) => {
      if (!state.running || state.paused) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width && rect.height) {
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        // Collect a directly tapped heart within generous 32px touch radius.
        const hitIdx = state.items.findIndex((item) => {
          const ix = item.x * rect.width;
          const iy = item.y * rect.height;
          return Math.hypot(ix - px, iy - py) <= 32;
        });
        if (hitIdx !== -1) {
          const [hit] = state.items.splice(hitIdx, 1);
          if (hit.kind === "distract") {
            state.score = Math.max(0, state.score - 2);
          } else {
            state.score += hit.gold ? 3 : 1;
            playCatchTick();
          }
          updateHud();
        }
      }
      setBasketFromClientX(e.clientX);
    };
    const onTouchMove = (e) => {
      if (!state.running || state.paused) return;
      const t = e.touches?.[0];
      if (!t) return;
      e.preventDefault();
      setBasketFromClientX(t.clientX);
    };
    const onKeyDown = (e) => {
      if (!state.running || state.paused) return;
      if (e.key === "ArrowLeft" || e.key === "a") {
        e.preventDefault();
        state.basketX = Math.max(0.08, state.basketX - 0.08);
      } else if (e.key === "ArrowRight" || e.key === "d") {
        e.preventDefault();
        state.basketX = Math.min(0.92, state.basketX + 0.08);
      }
    };

    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("keydown", onKeyDown);

    state.cleanup = () => {
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("keydown", onKeyDown);
    };
  }

  pauseBtn.addEventListener("click", () => {
    if (!state.running || state.ended) return;
    state.paused = !state.paused;
    pauseBtn.textContent = state.paused ? t("games.catchHearts.resume") : t("games.catchHearts.pause");
    if (!state.paused) {
      state.lastTs = 0;
      state.raf = requestAnimationFrame(step);
    }
  });

  restartBtn.addEventListener("click", startGame);

  updateHud();
  showStartOverlay();
}
