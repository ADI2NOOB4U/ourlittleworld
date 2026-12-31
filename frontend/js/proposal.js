import { playPaperRustle, playStampThud, playPrinterFeed, playSoftChime, playPunchImpact as playPunchSfx } from "./sfx.js";
import { t } from "./i18n.js";
import { demoWebsite } from "../data/content.js";

const states = new Map();

export function cancelProposal(websiteKey) {
  const state = states.get(websiteKey);
  if (!state) return;
  if (state.transitionFrame) clearTimeout(state.transitionFrame);
  state.transitionFrame = null;
  if (state.runawayCleanup) state.runawayCleanup();
  state.runawayCleanup = null;
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function createButton(label, className, type = "button") {
  const button = document.createElement("button");
  button.type = type;
  button.className = className;
  button.textContent = label;
  return button;
}

function localizedDefault(value, defaultValue, key) {
  return value === defaultValue ? t(key) : value;
}

function createCertificate(config, names, dateValue, websiteKey = "") {
  const certificate = document.createElement("article");
  certificate.className = "proposal-certificate";

  const crest = document.createElement("p");
  crest.className = "certificate-eyebrow";
  crest.textContent = t("games.proposal.crest");

  const divider = document.createElement("div");
  divider.className = "certificate-ornament";
  divider.setAttribute("aria-hidden", "true");
  divider.innerHTML = '<span></span><svg viewBox="0 0 40 40" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21.5c-8 0-13-3.7-13-8.7C7 8.9 10 6 13.2 6c2.8 0 5 1.8 6.8 4.2C21.8 7.8 24 6 26.8 6 30 6 33 8.9 33 12.8c0 5-5 8.7-13 8.7Z"/><path d="M20 18c-4 0-7-2.4-7-5.1 0-2 1.5-3.7 3.5-3.7 1.5 0 2.6 1 3.5 2.2.9-1.2 2-2.2 3.5-2.2 2 0 3.5 1.7 3.5 3.7 0 2.7-3 5.1-7 5.1Zm0 3.5c-.4 4.5-.5 8.5 0 13.5m-.3-7c-4.2-3.2-8-3-10.6-.2 4 3 7.6 2.4 10.6.2Zm.3 3c4-3.8 8.6-4 11.2-1.2-4.2 3.2-7.5 3.3-11.2 1.2Z"/></svg><span></span>';

  const title = document.createElement("h2");
  title.textContent = localizedDefault(config.certificateTitle, demoWebsite.proposal.certificateTitle, "games.proposal.defaultCertificateTitle")
    || t("games.proposal.defaultCertTitle");

  const special = document.createElement("p");
  special.className = "certificate-special";
  special.textContent = localizedDefault(config.certificateSpecialMessage, demoWebsite.proposal.certificateSpecialMessage, "games.proposal.defaultSpecial")
    || t("games.proposal.defaultSpecial");

  const namesLine = document.createElement("p");
  namesLine.className = "certificate-names";
  namesLine.textContent = [names.first, names.second].filter(Boolean).join(" & ") || t("games.proposal.defaultNames");
  namesLine.dir = "auto";

  const dateLine = document.createElement("p");
  dateLine.className = "certificate-date";
  const dateLabel = localizedDefault(config.certificateDateLabel, demoWebsite.proposal.certificateDateLabel, "games.proposal.defaultCertificateDateLabel")
    || t("games.proposal.defaultDateLabel");
  dateLine.textContent = `${dateLabel}: ${dateValue}`;
  dateLine.dir = "auto";

  const acceptance = document.createElement("p");
  acceptance.className = "certificate-message";
  acceptance.textContent = localizedDefault(config.acceptanceMessage, demoWebsite.proposal.acceptanceMessage, "games.proposal.defaultAcceptance");

  // Simulated Press-and-Hold Thumbprint Verification
  const verifyWrap = document.createElement("div");
  verifyWrap.className = "thumbprint-verify-wrap";

  const thumbprint = document.createElement("button");
  thumbprint.type = "button";
  thumbprint.className = "simulated-thumbprint";
  const thumbprintLabelText = localizedDefault(config.thumbprintLabel, demoWebsite.proposal.thumbprintLabel, "games.proposal.thumbprintAria")
    || t("games.proposal.thumbprintAria");
  thumbprint.setAttribute("aria-label", thumbprintLabelText);

  const thumbprintLabel = document.createElement("span");
  thumbprintLabel.className = "thumbprint-label";
  thumbprintLabel.textContent = config.thumbprintLabel
    ? localizedDefault(config.thumbprintLabel, demoWebsite.proposal.thumbprintLabel, "games.proposal.thumbprintHold")
    : t("games.proposal.thumbprintHold");

  const stampSeal = document.createElement("div");
  stampSeal.className = "verified-love-seal";
  stampSeal.hidden = true;
  const sealStrong = document.createElement("strong");
  sealStrong.textContent = t("games.proposal.verifiedByLove");
  const sealSpan = document.createElement("span");
  sealSpan.textContent = localizedDefault(config.thumbprintFunnyMessage, demoWebsite.proposal.thumbprintFunnyMessage, "games.proposal.defaultFunnyThumbprint")
    || t("games.proposal.defaultFunnyThumbprint");
  stampSeal.append(sealStrong, sealSpan);

  let holdTimer = null;
  const startHold = () => {
    if (thumbprint.classList.contains("is-pressed")) return;
    thumbprint.classList.add("is-scanning");
    thumbprintLabel.textContent = t("games.proposal.scanning");
    holdTimer = window.setTimeout(() => {
      thumbprint.classList.remove("is-scanning");
      thumbprint.classList.add("is-pressed");
      thumbprint.setAttribute("aria-pressed", "true");
      thumbprintLabel.textContent = t("games.proposal.stamped");
      stampSeal.hidden = false;
      playStampThud();
    }, 750);
  };
  const cancelHold = () => {
    clearTimeout(holdTimer);
    if (!thumbprint.classList.contains("is-pressed")) {
      thumbprint.classList.remove("is-scanning");
      thumbprintLabel.textContent = config.thumbprintLabel
        ? localizedDefault(config.thumbprintLabel, demoWebsite.proposal.thumbprintLabel, "games.proposal.thumbprintHold")
        : t("games.proposal.thumbprintHold");
    }
  };

  thumbprint.addEventListener("pointerdown", startHold);
  thumbprint.addEventListener("pointerup", cancelHold);
  thumbprint.addEventListener("pointerleave", cancelHold);
  thumbprint.addEventListener("pointercancel", cancelHold);
  thumbprint.addEventListener("click", (e) => {
    // Allow instant keyboard activation (Enter/Space) for accessibility
    if (e.detail === 0 && !thumbprint.classList.contains("is-pressed")) {
      startHold();
    }
  });

  verifyWrap.append(thumbprint, thumbprintLabel, stampSeal);

  const finalMsg = document.createElement("p");
  finalMsg.className = "certificate-final-message";
  finalMsg.textContent = localizedDefault(config.certificateFinalMessage, demoWebsite.proposal.certificateFinalMessage, "games.proposal.defaultCertificateFinal")
    || t("games.proposal.defaultCertificateFinal");

  const disclaimer = document.createElement("p");
  disclaimer.className = "certificate-disclaimer";
  disclaimer.textContent = localizedDefault(config.certificateDisclaimer, demoWebsite.proposal.certificateDisclaimer, "games.proposal.defaultDisclaimer")
    || t("games.proposal.defaultDisclaimer");

  const signatures = document.createElement("div");
  signatures.className = "certificate-signatures";
  signatures.setAttribute("aria-label", t("games.proposal.signaturesAria"));
  const canRecipientSign = config.recipientSignEnabled !== false;
  const signStorageKey = `our-little-world:proposal-sign:${websiteKey || "default"}`;
  [
    names.first || t("games.proposal.defaultSignatureOne"),
    names.second || t("games.proposal.defaultSignatureTwo"),
  ].forEach((name, sigIndex) => {
    const signature = document.createElement("div");
    signature.className = "certificate-signature";
    if (canRecipientSign && sigIndex === 1) {
      const signBox = document.createElement("div");
      signBox.className = "certificate-sign-box";

      const canvas = document.createElement("canvas");
      canvas.className = "certificate-sign-canvas";
      canvas.width = 240;
      canvas.height = 72;
      canvas.setAttribute("aria-label", t("games.proposal.signPrompt"));

      const controls = document.createElement("div");
      controls.className = "certificate-sign-controls";
      const statusHint = document.createElement("span");
      statusHint.className = "certificate-sign-status";
      statusHint.textContent = t("games.proposal.signPrompt");
      const clearBtn = createButton(t("games.proposal.signClear"), "certificate-sign-clear");

      const ctx = canvas.getContext?.("2d");
      if (ctx) {
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.lineWidth = 2.1;
        ctx.strokeStyle = "#5c2030";
        try {
          const savedData = window.localStorage?.getItem(signStorageKey);
          if (savedData && savedData.startsWith("data:image/png")) {
            const img = new Image();
            img.onload = () => ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            img.src = savedData;
            statusHint.textContent = t("games.proposal.signSaved");
            signBox.classList.add("is-signed");
          }
        } catch {}

        let drawing = false;
        const getPos = (ev) => {
          const rect = canvas.getBoundingClientRect();
          const sx = canvas.width / Math.max(1, rect.width);
          const sy = canvas.height / Math.max(1, rect.height);
          return { x: (ev.clientX - rect.left) * sx, y: (ev.clientY - rect.top) * sy };
        };
        canvas.addEventListener("pointerdown", (ev) => {
          drawing = true;
          canvas.setPointerCapture?.(ev.pointerId);
          const p = getPos(ev);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
        });
        canvas.addEventListener("pointermove", (ev) => {
          if (!drawing) return;
          const p = getPos(ev);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        });
        const finishSign = () => {
          if (!drawing) return;
          drawing = false;
          signBox.classList.add("is-signed");
          statusHint.textContent = t("games.proposal.signSaved");
          try {
            window.localStorage?.setItem(signStorageKey, canvas.toDataURL("image/png"));
          } catch {}
        };
        canvas.addEventListener("pointerup", finishSign);
        canvas.addEventListener("pointercancel", finishSign);
      }

      clearBtn.addEventListener("click", () => {
        ctx?.clearRect(0, 0, canvas.width, canvas.height);
        signBox.classList.remove("is-signed");
        statusHint.textContent = t("games.proposal.signPrompt");
        try { window.localStorage?.removeItem(signStorageKey); } catch {}
      });

      controls.append(statusHint, clearBtn);
      signBox.append(canvas, controls);
      signature.append(signBox);
    }
    const line = document.createElement("span");
    line.setAttribute("aria-hidden", "true");
    const label = document.createElement("small");
    label.textContent = name;
    label.dir = "auto";
    signature.append(line, label);
    signatures.append(signature);
  });

  const actions = document.createElement("div");
  actions.className = "certificate-actions-bar";

  const replay = createButton(config.replayLabel || t("games.proposal.replay"), "editor-reset proposal-replay");
  const print = createButton(config.printLabel || t("games.proposal.print"), "entry-button proposal-print");

  let printTimeout = null;
  print.addEventListener("click", () => {
    if (printTimeout) window.clearTimeout(printTimeout);
    playPrinterFeed();
    certificate.classList.remove("is-printing");
    void certificate.offsetWidth;
    certificate.classList.add("is-printing");
    printTimeout = window.setTimeout(() => {
      printTimeout = null;
      if (!certificate.isConnected) return;
      certificate.classList.remove("is-printing");
      window.print();
    }, 620);
  });

  actions.append(replay, print);
  const children = [crest, divider, title, special, namesLine, dateLine, acceptance];
  if (config.thumbprintEnabled !== false) children.push(verifyWrap);
  children.push(finalMsg, signatures, disclaimer, actions);
  certificate.append(...children);

  return certificate;
}

export function initProposal({ websiteKey, config, names, mount }) {
  if (!mount) return;

  let state = states.get(websiteKey);
  if (!state) {
    state = { stage: "question", noClicks: 0 };
    states.set(websiteKey, state);
  }

  function renderQuestion() {
    if (state.runawayCleanup) state.runawayCleanup();
    state.runawayCleanup = null;
    mount.replaceChildren();
    state.noClicks = 0;

    const scene = document.createElement("div");
    scene.className = "proposal-scene";

    const rose = document.createElement("div");
    rose.className = "proposal-rose";
    rose.setAttribute("aria-hidden", "true");

    const question = document.createElement("h2");
    question.className = "proposal-question";
    question.textContent = localizedDefault(config.title, demoWebsite.proposal.title, "games.proposal.defaultQuestion");

    const copy = document.createElement("p");
    copy.className = "proposal-copy";
    copy.textContent = localizedDefault(config.copy, demoWebsite.proposal.copy, "games.proposal.defaultQuestionCopy");

    const actions = document.createElement("div");
    actions.className = "proposal-actions";

    const yes = createButton(localizedDefault(config.yesLabel, demoWebsite.proposal.yesLabel, "games.proposal.defaultYes"), "entry-button proposal-yes");
    const no = createButton(localizedDefault(config.noLabel, demoWebsite.proposal.noLabel, "games.proposal.defaultNo"), "editor-reset proposal-no");

    yes.addEventListener("click", renderAcceptance);

    actions.append(yes, no);
    scene.append(rose, question, copy, actions);
    mount.append(scene);
    setupRunawayNo({ actions, yes, no });

    if (!prefersReducedMotion()) {
      scene.animate(
        [
          { opacity: 0, transform: "translateY(12px)" },
          { opacity: 1, transform: "translateY(0)" },
        ],
        { duration: 520, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "both" },
      );
      rose.animate(
        [
          { opacity: 0, transform: "scale(0.82) rotate(-8deg)" },
          { opacity: 1, transform: "scale(1) rotate(0deg)" },
        ],
        { duration: 620, delay: 180, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "both" },
      );
    }

    state.stage = "question";
  }

  function setupRunawayNo({ actions, yes, no }) {
    const runawayEnabled = config.runawayEnabled !== false;
    const defaultDodgeMessages = new Map([
      [demoWebsite.proposal.dodgeMessages[0], "games.proposal.defaultDodgeOops"],
      [demoWebsite.proposal.dodgeMessages[1], "games.proposal.defaultDodgeMissed"],
      [demoWebsite.proposal.dodgeMessages[2], "games.proposal.defaultDodgeSure"],
    ]);
    const messages = (Array.isArray(config.dodgeMessages) && config.dodgeMessages.length
      ? config.dodgeMessages
      : ["Oops!", "Missed me!", "Are you sure? 🥺"])
      .map((message) => {
        const clean = String(message).trim();
        return defaultDodgeMessages.has(clean) ? t(defaultDodgeMessages.get(clean)) : clean;
      })
      .filter(Boolean);

    if (!runawayEnabled) {
      actions.classList.add("is-static");
      no.addEventListener("click", renderNoResponse);
      return;
    }

    actions.classList.add("is-runaway-active");

    let attempts = 0;
    let suppressPointerClick = false;
    let activePointerId = null;
    let rafFrame = null;
    let punchActive = false;
    let resizeTimer = null;
    let lastDodgeAt = 0;
    const timers = new Set();
    const PAD = 10;

    const schedule = (callback, delay) => {
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        callback();
      }, delay);
      timers.add(timer);
      return timer;
    };

    const getBounds = () => {
      const arenaW = actions.clientWidth;
      const arenaH = actions.clientHeight;
      const btnW = Math.min(no.offsetWidth || 120, Math.max(40, arenaW - PAD * 2));
      const btnH = no.offsetHeight || 48;
      return {
        minX: PAD,
        minY: PAD,
        maxX: Math.max(PAD, arenaW - btnW - PAD),
        maxY: Math.max(PAD, arenaH - btnH - PAD),
        btnW,
        btnH,
        arenaW,
        arenaH,
      };
    };

    const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

    const localRect = (element) => {
      const arenaRect = actions.getBoundingClientRect();
      const elRect = element.getBoundingClientRect();
      return {
        left: elRect.left - arenaRect.left,
        top: elRect.top - arenaRect.top,
        right: elRect.right - arenaRect.left,
        bottom: elRect.bottom - arenaRect.top,
      };
    };

    const forbiddenRects = () => [yes]
      .filter(Boolean)
      .map(localRect)
      .filter((r) => r.right > r.left && r.bottom > r.top);

    const overlaps = (rect, other, margin = 12) => (
      rect.left < other.right + margin
      && rect.right > other.left - margin
      && rect.top < other.bottom + margin
      && rect.bottom > other.top - margin
    );

    const setPosition = (x, y) => {
      const bounds = getBounds();
      currentX = clamp(x, bounds.minX, bounds.maxX);
      currentY = clamp(y, bounds.minY, bounds.maxY);
      no.style.left = `${currentX}px`;
      no.style.top = `${currentY}px`;
    };

    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let velocityX = 0;
    let velocityY = 0;

    // Place the No button cleanly opposite the stationary Yes button inside the arena.
    const placeInitial = () => {
      const bounds = getBounds();
      const yesRect = localRect(yes);
      const initialX = clamp(bounds.maxX - 4, bounds.minX, bounds.maxX);
      const initialY = clamp(yesRect.top >= bounds.minY ? yesRect.top : bounds.minY, bounds.minY, bounds.maxY);
      targetX = initialX;
      targetY = initialY;
      setPosition(initialX, initialY);
    };

    // Wait a frame so layout metrics are settled before placing.
    no.style.position = "absolute";
    placeInitial();
    const initRaf = requestAnimationFrame(() => {
      if (!punchActive) placeInitial();
    });

    const randomBurstThreshold = () => {
      const min = Math.max(1, Number(config.burstFrequencyMin) || 3);
      const max = Math.max(min, Number(config.burstFrequencyMax) || 4);
      return Math.floor(Math.random() * (max - min + 1)) + min;
    };

    let burstThreshold = randomBurstThreshold();

    const chooseCandidate = (localPointerX, localPointerY) => {
      const bounds = getBounds();
      const blockedList = forbiddenRects();
      const minMove = Math.min(54, Math.hypot(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY) * 0.35);

      let best = null;
      let bestScore = -Infinity;

      for (let index = 0; index < 48; index += 1) {
        const x = bounds.minX + Math.random() * (bounds.maxX - bounds.minX);
        const y = bounds.minY + Math.random() * (bounds.maxY - bounds.minY);
        const rect = { left: x, top: y, right: x + bounds.btnW, bottom: y + bounds.btnH };

        if (blockedList.some((other) => overlaps(rect, other, 12))) continue;
        const moveDist = Math.hypot(x - currentX, y - currentY);
        if (moveDist < minMove && index < 36) continue;

        const cx = x + bounds.btnW / 2;
        const cy = y + bounds.btnH / 2;
        const pointerDist = localPointerX == null ? 0 : Math.hypot(cx - localPointerX, cy - localPointerY);
        const score = pointerDist * 1.1 + moveDist * 0.35 + Math.random() * 90;
        if (score > bestScore) {
          bestScore = score;
          best = { x, y };
        }
      }

      if (best) return best;

      // Guaranteed safe fallback within container bounds avoiding Yes/decline.
      for (let index = 0; index < 40; index += 1) {
        const x = bounds.minX + Math.random() * (bounds.maxX - bounds.minX);
        const y = bounds.minY + Math.random() * (bounds.maxY - bounds.minY);
        const rect = { left: x, top: y, right: x + bounds.btnW, bottom: y + bounds.btnH };
        if (!blockedList.some((other) => overlaps(rect, other, 6))) {
          return { x, y };
        }
      }

      return { x: bounds.maxX, y: bounds.minY };
    };

    const springTo = (candidate) => {
      const bounds = getBounds();
      targetX = clamp(candidate.x, bounds.minX, bounds.maxX);
      targetY = clamp(candidate.y, bounds.minY, bounds.maxY);

      if (prefersReducedMotion()) {
        velocityX = 0;
        velocityY = 0;
        setPosition(targetX, targetY);
        return;
      }

      if (rafFrame) cancelAnimationFrame(rafFrame);
      const tick = () => {
        const liveBounds = getBounds();
        const ax = (targetX - currentX) * 0.2;
        const ay = (targetY - currentY) * 0.2;
        velocityX = (velocityX + ax) * 0.68;
        velocityY = (velocityY + ay) * 0.68;
        currentX = clamp(currentX + velocityX, liveBounds.minX, liveBounds.maxX);
        currentY = clamp(currentY + velocityY, liveBounds.minY, liveBounds.maxY);
        no.style.left = `${currentX}px`;
        no.style.top = `${currentY}px`;

        if (Math.abs(targetX - currentX) > 0.5 || Math.abs(targetY - currentY) > 0.5
          || Math.abs(velocityX) > 0.5 || Math.abs(velocityY) > 0.5) {
          rafFrame = requestAnimationFrame(tick);
        } else {
          velocityX = 0;
          velocityY = 0;
          setPosition(targetX, targetY);
          rafFrame = null;
        }
      };
      rafFrame = requestAnimationFrame(tick);
    };

    const createBurst = (centerX, centerY) => {
      const burst = document.createElement("div");
      burst.className = "proposal-burst";
      burst.style.left = `${centerX}px`;
      burst.style.top = `${centerY}px`;
      const colors = (Array.isArray(config.burstColors) && config.burstColors.length)
        ? config.burstColors
        : ["#d64560", "#e8c4a2", "#d99aa8", "#f5ebe6"];

      for (let index = 0; index < 16; index += 1) {
        const angle = (Math.PI * 2 * index) / 16 + (Math.random() - 0.5) * 0.25;
        const distance = 36 + Math.random() * 68;
        const piece = document.createElement("span");
        const kind = index % 5 === 0 ? "heart" : index % 3 === 0 ? "sparkle" : "confetti";
        piece.className = "proposal-burst-piece";
        piece.dataset.kind = kind;
        piece.style.setProperty("--piece-color", colors[index % colors.length]);
        piece.style.setProperty("--piece-size", `${4 + Math.random() * 6}px`);
        piece.style.setProperty("--burst-x", `${Math.cos(angle) * distance}px`);
        piece.style.setProperty("--burst-y", `${Math.sin(angle) * distance}px`);
        piece.style.setProperty("--burst-r", `${160 + Math.random() * 380}deg`);

        if (kind === "heart") {
          piece.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 18.2 3.1 11.4C-1.7 6.6 4.1 1.2 8 5.1L10 7l2-1.9c3.9-3.9 9.7 1.5 4.9 6.3Z" fill="currentColor"/></svg>';
          piece.style.color = colors[index % colors.length];
        }
        burst.append(piece);
      }

      actions.append(burst);
      schedule(() => burst.remove(), 780);
    };

    const playPunchImpact = () => {
      const bounds = getBounds();
      const btnCenterX = currentX + bounds.btnW / 2;
      const btnCenterY = currentY + bounds.btnH / 2;
      const fromRight = btnCenterX < bounds.arenaW * 0.55;

      const stage = document.createElement("div");
      stage.className = `proposal-punch-stage ${fromRight ? "is-from-right" : "is-from-left"}`;
      stage.style.left = `${btnCenterX}px`;
      stage.style.top = `${btnCenterY}px`;
      stage.setAttribute("aria-hidden", "true");

      stage.innerHTML = `
        <span class="proposal-impact-flash"></span>
        <span class="proposal-shockwave"></span>
        <svg class="proposal-fist-svg" viewBox="0 0 120 76" aria-hidden="true">
          <defs>
            <linearGradient id="gloveGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#e05670"/>
              <stop offset="55%" stop-color="#b8324c"/>
              <stop offset="100%" stop-color="#7c1e32"/>
            </linearGradient>
            <linearGradient id="cuffGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#f2d5b8"/>
              <stop offset="100%" stop-color="#c69c72"/>
            </linearGradient>
          </defs>
          <!-- Satin cuff / wrist -->
          <rect x="82" y="20" width="32" height="34" rx="8" fill="url(#cuffGrad)" stroke="#4a1622" stroke-width="2"/>
          <line x1="94" y1="22" x2="94" y2="52" stroke="#7c1e32" stroke-width="1.5" opacity="0.45"/>
          <!-- Boxing glove body -->
          <path d="M84 22 C74 10, 44 8, 26 16 C12 22, 8 34, 10 46 C12 58, 26 66, 48 64 C64 62, 76 56, 84 52 Z" fill="url(#gloveGrad)" stroke="#4a1622" stroke-width="2.2" stroke-linejoin="round"/>
          <!-- Knuckle crease -->
          <path d="M24 28 C34 22, 52 22, 62 28" fill="none" stroke="#f5ebe6" stroke-width="2" stroke-linecap="round" opacity="0.38"/>
          <!-- Thumb tuck -->
          <path d="M52 56 C38 58, 28 52, 28 43 C28 36, 36 33, 46 36 C56 39, 60 46, 56 54" fill="#c73954" stroke="#4a1622" stroke-width="2" stroke-linecap="round"/>
          <!-- Subtle champagne highlight -->
          <path d="M30 22 C40 16, 56 16, 66 22" fill="none" stroke="#e8c4a2" stroke-width="1.6" stroke-linecap="round" opacity="0.65"/>
        </svg>
      `;

      actions.append(stage);

      // Sync recoil + particle burst + SFX precisely with fist contact frame (~180ms).
      schedule(() => {
        playPunchSfx();
        if (config.burstEnabled !== false) {
          createBurst(btnCenterX, btnCenterY);
        }
        no.classList.remove("is-punched");
        void no.offsetWidth;
        no.classList.add("is-punched");
      }, 175);

      // Smoothly dodge to a new safe spot right after the punch recoil.
      schedule(() => {
        no.classList.remove("is-punched");
        const nextSpot = chooseCandidate(btnCenterX, btnCenterY);
        springTo(nextSpot);
      }, 420);

      schedule(() => {
        stage.remove();
        punchActive = false;
      }, 780);
    };

    const dodge = (clientX, clientY) => {
      if (punchActive) return false;

      const arenaRect = actions.getBoundingClientRect();
      const localX = clientX == null ? null : clientX - arenaRect.left;
      const localY = clientY == null ? null : clientY - arenaRect.top;

      attempts += 1;
      state.noClicks = attempts;
      no.textContent = messages[(attempts - 1) % messages.length];
      no.setAttribute("aria-live", "polite");

      if (attempts >= burstThreshold && config.characterEnabled !== false && !prefersReducedMotion()) {
        attempts = 0;
        burstThreshold = randomBurstThreshold();
        punchActive = true;
        playPunchImpact();
        return true;
      }

      const candidate = chooseCandidate(localX, localY);
      springTo(candidate);

      no.classList.remove("is-playful");
      void no.offsetWidth;
      no.classList.add("is-playful");

      return true;
    };

    no.addEventListener("pointerdown", (event) => {
      if (punchActive) return;
      if (activePointerId === event.pointerId) {
        event.preventDefault();
        return;
      }
      activePointerId = event.pointerId;
      event.preventDefault();
      suppressPointerClick = true;
      dodge(event.clientX, event.clientY);
    });

    no.addEventListener("pointerup", (event) => {
      if (activePointerId === event.pointerId) {
        activePointerId = null;
        suppressPointerClick = false;
      }
    });

    no.addEventListener("pointercancel", (event) => {
      if (activePointerId === event.pointerId) activePointerId = null;
    });

    no.addEventListener("click", (event) => {
      if (event.detail === 0) {
        renderNoResponse();
        return;
      }
      if (suppressPointerClick) {
        suppressPointerClick = false;
        return;
      }
      dodge(event.clientX, event.clientY);
    });

    const onPointerMove = (event) => {
      if (event.pointerType === "touch" || punchActive) return;
      const now = performance.now();
      if (now - lastDodgeAt < 260) return;

      const noRect = no.getBoundingClientRect();
      const distance = Math.hypot(
        event.clientX - Math.max(noRect.left, Math.min(event.clientX, noRect.right)),
        event.clientY - Math.max(noRect.top, Math.min(event.clientY, noRect.bottom)),
      );

      if (distance < 52) {
        lastDodgeAt = now;
        dodge(event.clientX, event.clientY);
      }
    };

    const onResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        if (!punchActive) {
          const bounds = getBounds();
          const currentRect = { left: currentX, top: currentY, right: currentX + bounds.btnW, bottom: currentY + bounds.btnH };
          const needsMove = currentX < bounds.minX || currentX > bounds.maxX
            || currentY < bounds.minY || currentY > bounds.maxY
            || forbiddenRects().some((other) => overlaps(currentRect, other, 8));
          if (needsMove) {
            springTo(chooseCandidate(null, null));
          } else {
            setPosition(currentX, currentY);
          }
        }
      }, 100);
      timers.add(resizeTimer);
    };

    actions.addEventListener("pointermove", onPointerMove);
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);

    state.runawayCleanup = () => {
      actions.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
      cancelAnimationFrame(initRaf);
      if (rafFrame) cancelAnimationFrame(rafFrame);
      if (resizeTimer) clearTimeout(resizeTimer);
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
      actions.querySelectorAll(".proposal-burst, .proposal-punch-stage").forEach((overlay) => overlay.remove());
    };
  }

  function renderNoResponse() {
    state.noClicks += 1;

    const response = document.createElement("p");
    response.className = "proposal-no-response";
    response.setAttribute("role", "status");
    response.textContent = localizedDefault(config.noMessage, demoWebsite.proposal.noMessage, "games.proposal.defaultNoMessage");

    mount.querySelector(".proposal-no-response")?.remove();
    mount.querySelector(".proposal-scene")?.append(response);

    const noButton = mount.querySelector(".proposal-no");
    if (noButton) {
      noButton.classList.remove("is-playful");
      void noButton.offsetWidth;
      noButton.classList.add("is-playful");
      noButton.textContent = localizedDefault(config.noLabel, demoWebsite.proposal.noLabel, "games.proposal.defaultNo");
    }
  }

  function renderAcceptance() {
    if (state.runawayCleanup) state.runawayCleanup();
    state.runawayCleanup = null;
    state.stage = "accepted";
    playSoftChime();
    playPaperRustle();
    mount.replaceChildren();

    const wrap = document.createElement("div");
    wrap.className = "proposal-envelope-wrap";

    const glow = document.createElement("div");
    glow.className = "proposal-envelope-glow";
    glow.setAttribute("aria-hidden", "true");

    const envelope = document.createElement("div");
    envelope.className = "proposal-envelope";

    const flap = document.createElement("div");
    flap.className = "proposal-envelope-flap";

    const seal = document.createElement("div");
    seal.className = "proposal-envelope-seal";
    seal.setAttribute("aria-hidden", "true");

    envelope.append(flap, seal);
    wrap.append(glow, envelope);
    mount.append(wrap);

    if (!prefersReducedMotion()) {
      envelope.animate(
        [
          { opacity: 0, transform: "translateY(22px) scale(0.93)" },
          { opacity: 1, transform: "translateY(0) scale(1)" },
        ],
        { duration: 560, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "both" },
      );
      seal.animate(
        [
          { transform: "translate(-50%, -50%) scale(1)", opacity: 1 },
          { transform: "translate(-50%, -50%) scale(1.22)", opacity: 0 },
        ],
        { duration: 300, delay: 300, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" },
      );
      flap.animate(
        [
          { transform: "perspective(800px) rotateX(0deg)" },
          { transform: "perspective(800px) rotateX(168deg)" },
        ],
        { duration: 760, delay: 360, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" },
      );
    } else {
      flap.classList.add("is-open");
      seal.style.opacity = "0";
    }

    state.transitionFrame = window.setTimeout(() => {
      const dateValue = new Date().toLocaleDateString(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
      });

      const certificate = createCertificate(config, names, dateValue, websiteKey);
      certificate.addEventListener("click", (event) => {
        if (event.target.classList.contains("proposal-replay")) renderQuestion();
      });
      mount.replaceChildren(certificate);
      state.transitionFrame = null;
    }, prefersReducedMotion() ? 0 : 1280);
  }

  if (state.stage === "accepted") {
    renderAcceptance();
  } else {
    renderQuestion();
  }

  return {
    replay: renderQuestion,
  };
}
