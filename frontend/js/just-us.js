import { t } from "./i18n.js";

/**
 * Just Us — Optional tasteful romantic couples experience.
 *
 * Content boundary: Romantic, flirty, and tasteful non-explicit intimacy only.
 * Level 3 uses self-declared 18+ confirmation (explicitly NOT verified age)
 * plus a separate recipient opt-in gate with Skip and Revoke consent controls.
 */

export const JUST_US_LEVELS = [
  {
    id: "sweet",
    label: "Sweet",
    badge: "Level 1 · Sweet",
    description: "Affectionate, warm, everyday romantic messages.",
  },
  {
    id: "flirty",
    label: "Flirty",
    badge: "Level 2 · Flirty",
    description: "Playful teasing, charming compliments, and lighthearted sparks.",
  },
  {
    id: "spicy",
    label: "Spicy (Tasteful)",
    badge: "Level 3 · 18+ Tasteful",
    description: "Non-graphic romantic suggestions with self-declared 18+ confirmation and recipient opt-in.",
  },
];

export const DEFAULT_TRUTH_OR_DARE = {
  sweet: {
    truths: [
      "What tiny habit of mine makes you smile without even trying?",
      "Which memory of us would you replay on a rainy Sunday?",
      "When did you first realize you felt truly safe with me?",
      "What song instantly reminds you of us?",
    ],
    dares: [
      "Share three things you adore about our life together right now.",
      "Give me a slow ten-second hug with zero phones nearby.",
      "Leave a sweet voice note for me to listen to tomorrow morning.",
      "Pick our next cozy movie night snack and write a mini invite.",
    ],
  },
  flirty: {
    truths: [
      "Which outfit of mine always catches your attention first?",
      "What was the most charming thing I did on our first dates?",
      "If we stole away for a spontaneous weekend, where would we wake up?",
      "What compliment do you secretly love hearing from me?",
    ],
    dares: [
      "Whisper your favorite teasing nickname for me.",
      "Hold eye contact for fifteen seconds without breaking into a laugh.",
      "Plan a surprise dress-up dinner for two this week.",
      "Send me a playfully mysterious hint about tonight's plans.",
    ],
  },
  spicy: {
    truths: [
      "What kind of candlelight atmosphere makes you feel most swept away?",
      "What romantic gesture builds the best anticipation for you?",
      "Which slow song sets the mood for an unforgettable evening in?",
      "What thoughtful surprise would make our next date night linger longer?",
    ],
    dares: [
      "Queue a slow song and lead a quiet dance in the living room.",
      "Write a short handwritten anticipation note for our next date night.",
      "Turn off the bright lights, light a candle, and trade favorite memories.",
      "Plan a screen-free evening focused completely on being close and unhurried.",
    ],
  },
};

export const DEFAULT_JUST_US_CONFIG = {
  enabled: false,
  title: "Just Us",
  subtitle: "A quiet little corner of notes, coupons, and date-night sparks made for the two of us.",
  levels: {
    sweet: true,
    flirty: false,
    spicy: false,
  },
  creatorAgeConfirmed: false,
  openWhenNotes: [
    {
      id: "ow-miss-me",
      title: "Open when you miss me",
      message: "Close your eyes, take a slow breath, and remember I'm always cheering for you.",
      level: "sweet",
      isPrivate: false,
    },
    {
      id: "ow-rough-day",
      title: "Open when today felt heavy",
      message: "You don't have to carry everything alone. Let's make tea, put on something comforting, and unwind together.",
      level: "sweet",
      isPrivate: false,
    },
    {
      id: "ow-date-night",
      title: "Open before our next date night",
      message: "Dress up in whatever makes you feel magnetic—tonight is all about slow smiles and unhurried time.",
      level: "flirty",
      isPrivate: false,
    },
  ],
  loveNotes: [
    {
      id: "ln-1",
      title: "My favorite calm",
      body: "Even on the busiest days, hearing your voice resets my whole evening.",
      level: "sweet",
    },
    {
      id: "ln-2",
      title: "Still crushing on you",
      body: "Somehow you still make my heart skip the exact way you did at the start.",
      level: "flirty",
    },
    {
      id: "ln-3",
      title: "After dark invitation",
      body: "Candlelight, slow music, and zero distractions—save your evening for me soon.",
      level: "spicy",
    },
  ],
  coupons: [
    { id: "cp-1", title: "Home-Cooked Dinner", detail: "Your favorite meal, plated by me, plus cleanup handled.", level: "sweet" },
    { id: "cp-2", title: "Movie Night Veto", detail: "Full control of the movie and snacks with zero complaints.", level: "sweet" },
    { id: "cp-3", title: "Dressed-Up Surprise Date", detail: "Put on your favorite outfit and leave the itinerary to me.", level: "flirty" },
    { id: "cp-4", title: "Candlelit Evening In", detail: "Phone-free night with soft music, a slow dance, and all my attention.", level: "spicy" },
  ],
  thisOrThat: [
    { id: "tt-1", a: "Cozy night in", b: "Dressed-up night out" },
    { id: "tt-2", a: "Sunrise coffee walk", b: "Late-night stargazing" },
    { id: "tt-3", a: "Handwritten note", b: "Surprise voice memo" },
    { id: "tt-4", a: "Slow dance in the kitchen", b: "Road trip sing-along" },
  ],
  dateNightIdeas: [
    "Rooftop sunset picnic with our favorite playlist",
    "Homemade pasta night by candlelight",
    "Bookstore browse followed by cozy dessert",
    "Living room blanket fort & classic film marathon",
    "Late-night drive for ice cream and quiet talks",
    "Golden-hour photo walk through somewhere new",
  ],
  customMessages: [
    "You are my favorite part of every single day.",
    "Thank you for making ordinary moments feel unforgettable.",
  ],
};

function cleanStr(value, maxLen = 500) {
  return typeof value === "string" ? value.trim().slice(0, maxLen) : "";
}

function makeFallbackId(prefix, idx) {
  return `${prefix}-${idx + 1}`;
}

export function normalizeJustUsConfig(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const enabled = src.enabled === true;
  const rawLevels = src.levels && typeof src.levels === "object" ? src.levels : {};
  const creatorAgeConfirmed = src.creatorAgeConfirmed === true;
  const levels = {
    sweet: rawLevels.sweet !== false,
    flirty: enabled && rawLevels.flirty === true,
    spicy: enabled && rawLevels.spicy === true && creatorAgeConfirmed,
  };

  const openWhenNotes = Array.isArray(src.openWhenNotes)
    ? src.openWhenNotes
      .filter((n) => n && typeof n === "object")
      .slice(0, 30)
      .map((n, i) => ({
        id: cleanStr(n.id, 60) || makeFallbackId("ow", i),
        title: cleanStr(n.title, 120) || "Open when...",
        message: cleanStr(n.message, 800),
        level: ["sweet", "flirty", "spicy"].includes(n.level) ? n.level : "sweet",
        isPrivate: n.isPrivate === true,
      }))
    : structuredClone(DEFAULT_JUST_US_CONFIG.openWhenNotes);

  const loveNotes = Array.isArray(src.loveNotes)
    ? src.loveNotes
      .filter((n) => n && typeof n === "object")
      .slice(0, 30)
      .map((n, i) => ({
        id: cleanStr(n.id, 60) || makeFallbackId("ln", i),
        title: cleanStr(n.title, 120) || "A little note",
        body: cleanStr(n.body, 800),
        level: ["sweet", "flirty", "spicy"].includes(n.level) ? n.level : "sweet",
      }))
    : structuredClone(DEFAULT_JUST_US_CONFIG.loveNotes);

  const coupons = Array.isArray(src.coupons)
    ? src.coupons
      .filter((c) => c && typeof c === "object")
      .slice(0, 24)
      .map((c, i) => ({
        id: cleanStr(c.id, 60) || makeFallbackId("cp", i),
        title: cleanStr(c.title, 100) || "Love coupon",
        detail: cleanStr(c.detail, 300),
        level: ["sweet", "flirty", "spicy"].includes(c.level) ? c.level : "sweet",
      }))
    : structuredClone(DEFAULT_JUST_US_CONFIG.coupons);

  const thisOrThat = Array.isArray(src.thisOrThat)
    ? src.thisOrThat
      .filter((t) => t && typeof t === "object")
      .slice(0, 20)
      .map((t, i) => ({
        id: cleanStr(t.id, 60) || makeFallbackId("tt", i),
        a: cleanStr(t.a, 80) || "Option A",
        b: cleanStr(t.b, 80) || "Option B",
      }))
    : structuredClone(DEFAULT_JUST_US_CONFIG.thisOrThat);

  const dateNightIdeas = Array.isArray(src.dateNightIdeas)
    ? src.dateNightIdeas.map((item) => cleanStr(item, 140)).filter(Boolean).slice(0, 24)
    : [...DEFAULT_JUST_US_CONFIG.dateNightIdeas];

  const customMessages = Array.isArray(src.customMessages)
    ? src.customMessages.map((item) => cleanStr(item, 400)).filter(Boolean).slice(0, 20)
    : [...DEFAULT_JUST_US_CONFIG.customMessages];

  return {
    enabled,
    title: cleanStr(src.title, 80) || DEFAULT_JUST_US_CONFIG.title,
    subtitle: cleanStr(src.subtitle, 240) || DEFAULT_JUST_US_CONFIG.subtitle,
    levels,
    creatorAgeConfirmed,
    openWhenNotes,
    loveNotes,
    coupons,
    thisOrThat,
    dateNightIdeas,
    customMessages,
  };
}

/**
 * Public-safe projection of Just Us config:
 * - Strips all private Open When notes and any privateNotes field.
 * - Enforces enabled & self-declared 18+ creator confirmation gates.
 */
export function sanitizeJustUsForPublic(raw) {
  const normalized = normalizeJustUsConfig(raw);
  const allowedLevels = new Set(["sweet"]);
  if (normalized.levels.flirty) allowedLevels.add("flirty");
  if (normalized.levels.spicy && normalized.creatorAgeConfirmed) allowedLevels.add("spicy");

  return {
    enabled: normalized.enabled,
    title: normalized.title,
    subtitle: normalized.subtitle,
    levels: {
      sweet: normalized.levels.sweet,
      flirty: normalized.levels.flirty,
      spicy: Boolean(normalized.levels.spicy && normalized.creatorAgeConfirmed),
    },
    creatorAgeConfirmed: Boolean(normalized.levels.spicy && normalized.creatorAgeConfirmed),
    openWhenNotes: normalized.openWhenNotes
      .filter((n) => !n.isPrivate && allowedLevels.has(n.level))
      .map((n) => ({ id: n.id, title: n.title, message: n.message, level: n.level })),
    loveNotes: normalized.loveNotes
      .filter((n) => allowedLevels.has(n.level))
      .map((n) => ({ id: n.id, title: n.title, body: n.body, level: n.level })),
    coupons: normalized.coupons
      .filter((c) => allowedLevels.has(c.level))
      .map((c) => ({ id: c.id, title: c.title, detail: c.detail, level: c.level })),
    thisOrThat: normalized.thisOrThat,
    dateNightIdeas: normalized.dateNightIdeas,
    customMessages: normalized.customMessages,
  };
}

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

function readLocalJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocalJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function initJustUs({ mount, config, websiteKey = "default", onSkip = null }) {
  if (!mount || typeof document === "undefined") return;
  const safe = sanitizeJustUsForPublic(config);
  if (!safe.enabled) {
    mount.replaceChildren();
    return;
  }

  const stateKey = `olw:just-us:${websiteKey}`;
  const state = {
    entered: false,
    skipped: false,
    spicyConsent: false,
    activeLevel: safe.levels.sweet ? "sweet" : (safe.levels.flirty ? "flirty" : "sweet"),
    redeemed: new Set(Array.isArray(readLocalJson(`${stateKey}:coupons`, [])) ? readLocalJson(`${stateKey}:coupons`, []) : []),
    picks: readLocalJson(`${stateKey}:picks`, {}),
    todResult: "",
    spinnerAngle: 0,
    spinnerResult: "",
  };

  function getUnlockedLevels() {
    const levels = [];
    if (safe.levels.sweet) levels.push("sweet");
    if (safe.levels.flirty) levels.push("flirty");
    if (safe.levels.spicy && safe.creatorAgeConfirmed && state.spicyConsent) levels.push("spicy");
    return levels;
  }

  function render() {
    mount.replaceChildren();
    const wrap = el("div", { className: "ju-shell" });

    if (state.skipped) {
      wrap.append(el("div", { className: "ju-card ju-enter-card" }, [
        el("p", { className: "ju-eyebrow", textContent: "Skipped for now" }),
        el("h2", { className: "ju-title", textContent: "No rush at all" }),
        el("p", { className: "ju-subtitle", textContent: "You can always come back to this little corner whenever you feel like it." }),
        el("div", { className: "ju-actions" }, [
          el("button", {
            type: "button",
            className: "ju-btn ju-btn-primary",
            textContent: "Open Just Us",
            onClick: () => { state.skipped = false; state.entered = true; render(); },
          }),
          onSkip ? el("button", {
            type: "button",
            className: "ju-btn ju-btn-ghost",
            textContent: t("recipient.backToSurprises"),
            onClick: () => onSkip(),
          }) : null,
        ]),
      ]));
      mount.append(wrap);
      return;
    }

    if (!state.entered) {
      const enabledBadges = [];
      if (safe.levels.sweet) enabledBadges.push(el("span", { className: "ju-pill ju-pill-sweet", textContent: "Sweet" }));
      if (safe.levels.flirty) enabledBadges.push(el("span", { className: "ju-pill ju-pill-flirty", textContent: "Flirty" }));
      if (safe.levels.spicy) enabledBadges.push(el("span", { className: "ju-pill ju-pill-spicy", textContent: "Spicy · Optional 18+" }));

      wrap.append(el("div", { className: "ju-card ju-enter-card" }, [
        el("p", { className: "ju-eyebrow", textContent: "Optional experience" }),
        el("h2", { className: "ju-title", textContent: safe.title }),
        el("p", { className: "ju-subtitle", textContent: safe.subtitle }),
        el("div", { className: "ju-badge-row" }, enabledBadges),
        el("p", {
          className: "ju-boundary-note",
          textContent: "Tasteful, non-explicit romantic notes and activities. You can skip anytime or revoke optional 18+ consent immediately.",
        }),
        el("div", { className: "ju-actions" }, [
          el("button", {
            type: "button",
            className: "ju-btn ju-btn-primary",
            textContent: "Step inside",
            onClick: () => { state.entered = true; render(); },
          }),
          el("button", {
            type: "button",
            className: "ju-btn ju-btn-ghost",
            textContent: "Skip for now",
            onClick: () => {
              state.skipped = true;
              state.spicyConsent = false;
              render();
              if (onSkip) onSkip();
            },
          }),
        ]),
      ]));
      mount.append(wrap);
      return;
    }

    const unlocked = getUnlockedLevels();
    if (!unlocked.includes(state.activeLevel) && unlocked.length) {
      state.activeLevel = unlocked[0];
    }

    // Header + Level selector + Skip/Revoke controls
    const levelBar = el("div", { className: "ju-level-bar", role: "group", "aria-label": "Content level" });
    unlocked.forEach((lvl) => {
      const meta = JUST_US_LEVELS.find((l) => l.id === lvl);
      levelBar.append(el("button", {
        type: "button",
        className: `ju-level-btn${state.activeLevel === lvl ? " is-active" : ""}`,
        "aria-pressed": state.activeLevel === lvl ? "true" : "false",
        textContent: meta ? meta.label : lvl,
        onClick: () => { state.activeLevel = lvl; render(); },
      }));
    });

    wrap.append(el("div", { className: "ju-toolbar" }, [
      levelBar,
      el("div", { className: "ju-toolbar-actions" }, [
        state.spicyConsent ? el("button", {
          type: "button",
          className: "ju-btn ju-btn-ghost ju-btn-sm",
          textContent: "Revoke 18+ consent",
          onClick: () => {
            state.spicyConsent = false;
            if (state.activeLevel === "spicy") state.activeLevel = unlocked.find((l) => l !== "spicy") || "sweet";
            render();
          },
        }) : null,
        el("button", {
          type: "button",
          className: "ju-btn ju-btn-ghost ju-btn-sm",
          textContent: "Skip",
          onClick: () => {
            state.skipped = true;
            state.spicyConsent = false;
            render();
            if (onSkip) onSkip();
          },
        }),
      ]),
    ]));

    // Separate recipient opt-in gate for Level 3
    if (safe.levels.spicy && safe.creatorAgeConfirmed && !state.spicyConsent) {
      wrap.append(el("div", { className: "ju-card ju-consent-gate", role: "region", "aria-label": "Optional 18+ tasteful prompts consent" }, [
        el("strong", { textContent: "Optional Level 3: Spicy (Tasteful & non-graphic)" }),
        el("p", {
          textContent: "Includes tasteful romantic evening prompts. Self-declared 18+ confirmation is required and is not verified age. You can skip or revoke consent anytime.",
        }),
        el("div", { className: "ju-actions" }, [
          el("button", {
            type: "button",
            className: "ju-btn ju-btn-primary ju-btn-sm",
            textContent: "I am 18+ — Unlock tasteful prompts",
            onClick: () => {
              state.spicyConsent = true;
              state.activeLevel = "spicy";
              render();
            },
          }),
          el("button", {
            type: "button",
            className: "ju-btn ju-btn-ghost ju-btn-sm",
            textContent: "Keep it Sweet & Flirty",
            onClick: () => { state.spicyConsent = false; render(); },
          }),
        ]),
      ]));
    }

    const visibleRank = (lvl) => {
      if (lvl === "spicy") return safe.levels.spicy && state.spicyConsent;
      if (lvl === "flirty") return safe.levels.flirty;
      return safe.levels.sweet;
    };

    // Custom couple messages banner
    if (safe.customMessages.length) {
      wrap.append(el("div", { className: "ju-card ju-messages-card" }, [
        el("h3", { textContent: "Little Messages" }),
        el("div", { className: "ju-message-list" }, safe.customMessages.map((msg) => (
          el("p", { className: "ju-quote", textContent: `“${msg}”` })
        ))),
      ]));
    }

    // Open When notes
    const visibleOpenWhen = safe.openWhenNotes.filter((n) => visibleRank(n.level));
    if (visibleOpenWhen.length) {
      const grid = el("div", { className: "ju-grid" });
      visibleOpenWhen.forEach((note) => {
        const body = el("p", { className: "ju-envelope-body", textContent: note.message, hidden: "hidden" });
        const btn = el("button", {
          type: "button",
          className: "ju-envelope",
          "aria-expanded": "false",
          onClick: () => {
            const open = body.hasAttribute("hidden");
            if (open) body.removeAttribute("hidden");
            else body.setAttribute("hidden", "hidden");
            btn.setAttribute("aria-expanded", open ? "true" : "false");
            btn.classList.toggle("is-open", open);
          },
        }, [
          el("span", { className: `ju-pill ju-pill-${note.level}`, textContent: note.level }),
          el("strong", { textContent: note.title }),
          el("small", { className: "ju-envelope-hint", textContent: "Tap to open" }),
          body,
        ]);
        grid.append(btn);
      });
      wrap.append(el("section", { className: "ju-section" }, [el("h3", { textContent: "Open When…" }), grid]));
    }

    // Love Notes
    const visibleNotes = safe.loveNotes.filter((n) => visibleRank(n.level));
    if (visibleNotes.length) {
      wrap.append(el("section", { className: "ju-section" }, [
        el("h3", { textContent: "Love Notes" }),
        el("div", { className: "ju-grid" }, visibleNotes.map((n) => (
          el("article", { className: "ju-card ju-note-card" }, [
            el("span", { className: `ju-pill ju-pill-${n.level}`, textContent: n.level }),
            el("strong", { textContent: n.title }),
            el("p", { textContent: n.body }),
          ])
        ))),
      ]));
    }

    // Redeemable Love Coupons
    const visibleCoupons = safe.coupons.filter((c) => visibleRank(c.level));
    if (visibleCoupons.length) {
      wrap.append(el("section", { className: "ju-section" }, [
        el("h3", { textContent: "Redeemable Love Coupons" }),
        el("div", { className: "ju-grid" }, visibleCoupons.map((coupon) => {
          const isRedeemed = state.redeemed.has(coupon.id);
          return el("div", { className: `ju-card ju-coupon${isRedeemed ? " is-redeemed" : ""}` }, [
            el("span", { className: `ju-pill ju-pill-${coupon.level}`, textContent: coupon.level }),
            el("strong", { textContent: coupon.title }),
            el("p", { textContent: coupon.detail }),
            el("button", {
              type: "button",
              className: `ju-btn ${isRedeemed ? "ju-btn-ghost" : "ju-btn-primary"} ju-btn-sm`,
              "aria-pressed": isRedeemed ? "true" : "false",
              textContent: isRedeemed ? "Redeemed ✓" : "Redeem coupon",
              onClick: () => {
                if (state.redeemed.has(coupon.id)) state.redeemed.delete(coupon.id);
                else state.redeemed.add(coupon.id);
                writeLocalJson(`${stateKey}:coupons`, Array.from(state.redeemed));
                render();
              },
            }),
          ]);
        })),
      ]));
    }

    // Romantic Truth or Dare
    const todPool = DEFAULT_TRUTH_OR_DARE[state.activeLevel] || DEFAULT_TRUTH_OR_DARE.sweet;
    const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)] || "";
    wrap.append(el("section", { className: "ju-section" }, [
      el("h3", { textContent: `Romantic Truth or Dare (${state.activeLevel})` }),
      el("div", { className: "ju-card ju-tod-card" }, [
        el("div", { className: "ju-actions" }, [
          el("button", {
            type: "button",
            className: "ju-btn ju-btn-primary ju-btn-sm",
            textContent: "Draw a Truth",
            onClick: () => { state.todResult = `Truth: ${pickRandom(todPool.truths)}`; render(); },
          }),
          el("button", {
            type: "button",
            className: "ju-btn ju-btn-ghost ju-btn-sm",
            textContent: "Draw a Dare",
            onClick: () => { state.todResult = `Dare: ${pickRandom(todPool.dares)}`; render(); },
          }),
        ]),
        el("p", {
          className: "ju-result",
          role: "status",
          textContent: state.todResult || "Tap Truth or Dare to draw a prompt for this level.",
        }),
      ]),
    ]));

    // This or That
    if (safe.thisOrThat.length) {
      wrap.append(el("section", { className: "ju-section" }, [
        el("h3", { textContent: "This or That" }),
        el("div", { className: "ju-grid" }, safe.thisOrThat.map((item) => {
          const picked = state.picks[item.id];
          return el("div", { className: "ju-card ju-tot-card" }, [
            el("button", {
              type: "button",
              className: `ju-choice-btn${picked === "a" ? " is-picked" : ""}`,
              "aria-pressed": picked === "a" ? "true" : "false",
              textContent: item.a,
              onClick: () => {
                state.picks[item.id] = "a";
                writeLocalJson(`${stateKey}:picks`, state.picks);
                render();
              },
            }),
            el("span", { className: "ju-or", textContent: "or" }),
            el("button", {
              type: "button",
              className: `ju-choice-btn${picked === "b" ? " is-picked" : ""}`,
              "aria-pressed": picked === "b" ? "true" : "false",
              textContent: item.b,
              onClick: () => {
                state.picks[item.id] = "b";
                writeLocalJson(`${stateKey}:picks`, state.picks);
                render();
              },
            }),
          ]);
        })),
      ]));
    }

    // Date Night Spinner
    if (safe.dateNightIdeas.length) {
      const wheel = el("div", {
        className: "ju-spinner-wheel",
        style: `transform: rotate(${state.spinnerAngle}deg)`,
        "aria-hidden": "true",
      }, [el("span", { className: "ju-spinner-core", textContent: "♥" })]);

      wrap.append(el("section", { className: "ju-section" }, [
        el("h3", { textContent: "Date Night Spinner" }),
        el("div", { className: "ju-card ju-spinner-card" }, [
          wheel,
          el("div", { className: "ju-spinner-info" }, [
            el("p", {
              className: "ju-result",
              role: "status",
              textContent: state.spinnerResult || "Give it a spin to pick your next date night.",
            }),
            el("button", {
              type: "button",
              className: "ju-btn ju-btn-primary ju-btn-sm",
              textContent: "Spin for a date idea",
              onClick: () => {
                const idx = Math.floor(Math.random() * safe.dateNightIdeas.length);
                state.spinnerAngle += 720 + Math.floor(Math.random() * 360);
                state.spinnerResult = safe.dateNightIdeas[idx];
                render();
              },
            }),
          ]),
        ]),
      ]));
    }

    mount.append(wrap);
  }

  render();
}
