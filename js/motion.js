const activeAnimations = new Map();

let cinematicEnabled = false;

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function cancelElement(element) {
  if (!element) return;
  const animations = activeAnimations.get(element);
  if (animations) {
    animations.forEach((animation) => animation.cancel());
    activeAnimations.delete(element);
  }
  element.getAnimations?.().forEach((animation) => animation.cancel());
}

function remember(element, animations) {
  activeAnimations.set(element, animations);
  window.setTimeout(() => {
    if (activeAnimations.get(element) === animations) activeAnimations.delete(element);
  }, 800);
}

function animateElement(element, keyframes, options) {
  if (!element) return null;
  cancelElement(element);
  if (prefersReducedMotion()) {
    element.style.opacity = "1";
    element.style.transform = "none";
    return element.animate(
      [{ opacity: 0.72 }, { opacity: 1 }],
      { duration: 100, easing: "ease-out" },
    );
  }

  const animation = element.animate(keyframes, options);
  remember(element, [animation]);
  return animation;
}

function revealChildren(container, selector, stagger = 55) {
  if (!cinematicEnabled || prefersReducedMotion() || !container) return;

  const children = [...container.querySelectorAll(selector)].filter((element) => !element.hidden);
  children.forEach((element, index) => {
    element.animate(
      [
        { opacity: 0, transform: "translateY(8px) scale(0.985)" },
        { opacity: 1, transform: "translateY(0) scale(1)" },
      ],
      {
        duration: 320,
        delay: index * stagger,
        easing: "cubic-bezier(0.16, 1, 0.3, 1)",
        fill: "both",
      },
    );
  });
}

export function initMotion({ cinematic = false } = {}) {
  cinematicEnabled = cinematic;

  document.querySelector("#entry-flow")?.classList.toggle("is-cinematic", cinematicEnabled);

  window.addEventListener("our-world:tabchange", (event) => {
    revealRomanticTab(event.detail?.route || event.detail?.tab || "home");
  });
}

export function prepareEntryPassword(button) {
  if (!cinematicEnabled) return;

  animateElement(button, [
    { transform: "scale(1)" },
    { transform: "scale(0.96, 1.03)" },
    { transform: "scale(1.02, 0.98)" },
    { transform: "scale(1)" },
  ], {
    duration: prefersReducedMotion() ? 100 : 280,
    easing: "cubic-bezier(0.22, 1, 0.36, 1)",
  });

  const password = document.querySelector("#entry-password");
  password?.classList.add("is-envelope-open");
  window.setTimeout(() => password?.classList.remove("is-envelope-open"), 700);
}

export function finishHeartUnlock() {
  if (!cinematicEnabled) return;

  const card = document.querySelector(".entry-card");
  const heart = document.querySelector(".heart-mark");
  card?.classList.add("is-heartbeat");

  animateElement(heart, prefersReducedMotion() ? [
    { opacity: 0.72 },
    { opacity: 1 },
  ] : [
    { transform: "rotate(-45deg) scale(1)" },
    { transform: "rotate(-45deg) scale(1.18)" },
    { transform: "rotate(-45deg) scale(0.96)" },
    { transform: "rotate(-45deg) scale(1)" },
  ], {
    duration: prefersReducedMotion() ? 100 : 620,
    easing: "cubic-bezier(0.22, 1, 0.36, 1)",
  });

  window.setTimeout(() => card?.classList.remove("is-heartbeat"), 700);
}

export function revealRomanticTab(tabId) {
  const panel = document.querySelector(`#${tabId}`);
  if (!panel || !cinematicEnabled) return;

  cancelElement(panel);
  panel.classList.remove("romantic-panel");
  panel.removeAttribute("data-romantic");

  if (tabId === "memory-match") {
    panel.classList.add("romantic-panel");
    panel.setAttribute("data-romantic", "memory-match");
    revealChildren(panel, ".eyebrow, h1, .memory-status, .memory-board", 60);
  } else if (tabId === "memories") {
    panel.classList.add("romantic-panel");
    panel.setAttribute("data-romantic", "memories");
    revealChildren(panel, ".eyebrow, h1, .placeholder-copy", 70);
  } else if (tabId === "love-letter") {
    panel.classList.add("romantic-panel");
    panel.setAttribute("data-romantic", "love-letter");
    const stage = panel.querySelector("#letter-envelope-stage");
    if (stage && !stage.hidden) {
      revealChildren(stage, ".letter-stage-eyebrow, #letter-stage-instruction, .physical-envelope, .letter-stage-controls", 85);
    } else {
      revealChildren(panel, ".letter-mark, .eyebrow, h1, .placeholder-copy", 90);
    }
  } else if (tabId === "surprise") {
    const rose = panel.querySelector(".rose-mark");
    if (rose && panel.querySelector("h1")?.textContent.trim()) {
      rose.hidden = false;
      revealChildren(panel, ".rose-mark, .eyebrow, h1, .placeholder-copy", 85);
    }
  } else {
    revealChildren(panel, ".eyebrow, h1, .placeholder-copy", 45);
  }
}
