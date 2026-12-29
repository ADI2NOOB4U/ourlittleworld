/**
 * Long-Distance Bonus Corner — "Still Together, Miles Apart"
 * Curated games, reading & couple prompts, movie night planner, and activity generator.
 *
 * All user-supplied text is rendered with textContent only (never innerHTML).
 * All external links strictly require https:// and use target="_blank" rel="noopener noreferrer nofollow".
 */

import {
  GAME_CATEGORIES,
  ONLINE_GAMES,
  READ_CATEGORIES,
  RELATIONSHIP_QUIZZES,
  MOVIE_CATEGORIES,
  MOVIES,
  ACTIVITY_MOODS,
  COUPLE_ACTIVITIES,
  ONLINE_GAMES_SUMMARY_HI,
  COUPLE_ACTIVITIES_HI,
  READ_CATEGORY_ITEMS_HI,
  RELATIONSHIP_QUIZZES_HI,
  getLocalizedBonusLabel,
} from "../data/bonus-corner-data.js";

import { t, getLanguage, onLanguageChange } from "./i18n.js";

export const DEFAULT_BONUS_CORNER_CONFIG = {
  enabled: false,
  title: "Still Together, Miles Apart",
  subtitle: "Little activities, shared adventures and movie nights for two.",
};

export function normalizeBonusCornerConfig(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  return {
    enabled: Boolean(src.enabled),
    title: typeof src.title === "string" && src.title.trim()
      ? src.title.trim().slice(0, 100)
      : DEFAULT_BONUS_CORNER_CONFIG.title,
    subtitle: typeof src.subtitle === "string" && src.subtitle.trim()
      ? src.subtitle.trim().slice(0, 200)
      : DEFAULT_BONUS_CORNER_CONFIG.subtitle,
  };
}

export function sanitizeExternalHttpsUrl(raw) {
  if (!raw || typeof raw !== "string") return "";
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === "https:" ? parsed.href : "";
  } catch {
    return "";
  }
}

export function filterMoviesByCategory(movies, category) {
  const list = Array.isArray(movies) ? movies : [];
  if (!category || category === "All") return list;
  return list.filter((m) => m.category === category);
}

export function pickRandomItem(items, excludeId = null, rng = Math.random) {
  const list = Array.isArray(items) ? items : [];
  if (!list.length) return null;
  if (list.length === 1) return list[0];
  const candidates = excludeId ? list.filter((x) => x?.id !== excludeId) : list;
  const pool = candidates.length ? candidates : list;
  const idx = Math.floor(rng() * pool.length) % pool.length;
  return pool[Math.max(0, idx)];
}

function loadState(storageKey) {
  try {
    const raw = window.localStorage.getItem(storageKey);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      completedPrompts: Array.isArray(parsed.completedPrompts) ? parsed.completedPrompts : [],
      favoritePrompts: Array.isArray(parsed.favoritePrompts) ? parsed.favoritePrompts : [],
      favoriteActivities: Array.isArray(parsed.favoriteActivities) ? parsed.favoriteActivities : [],
      wantToWatch: Array.isArray(parsed.wantToWatch) ? parsed.wantToWatch : [],
      watched: Array.isArray(parsed.watched) ? parsed.watched : [],
      movieNotes: parsed.movieNotes && typeof parsed.movieNotes === "object" ? parsed.movieNotes : {},
      moviePlan: parsed.moviePlan && typeof parsed.moviePlan === "object" ? parsed.moviePlan : { date: "", snack: "" },
    };
  } catch {
    return {
      completedPrompts: [],
      favoritePrompts: [],
      favoriteActivities: [],
      wantToWatch: [],
      watched: [],
      movieNotes: {},
      moviePlan: { date: "", snack: "" },
    };
  }
}

function saveState(storageKey, state) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    // Ignore storage quota/private-mode errors gracefully
  }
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

function toggleInList(list, value) {
  const set = new Set(list);
  if (set.has(value)) set.delete(value);
  else set.add(value);
  return [...set];
}

export function initBonusCorner({ mount, config = {}, websiteKey = "default" } = {}) {
  if (!mount || typeof document === "undefined") return null;
  const cfg = normalizeBonusCornerConfig(config);
  mount.replaceChildren();
  if (!cfg.enabled) {
    mount.hidden = true;
    return null;
  }
  mount.hidden = false;

  const storageKey = `olw-bonus-corner:${websiteKey || "default"}`;
  const state = loadState(storageKey);

  let activeTab = "play";
  let gameFilter = "All";
  let readCatId = READ_CATEGORIES[0].id;
  let movieFilter = "All";
  let activeMood = ACTIVITY_MOODS[0].id;
  let currentActivity = pickRandomItem(COUPLE_ACTIVITIES.filter((a) => a.mood === activeMood));
  let randomPromptText = "";
  let randomMovieId = null;

  const persist = () => saveState(storageKey, state);

  const root = el("div", { className: "bc-shell" });
  const header = el("header", { className: "bc-header" }, [
    el("p", { className: "bc-script-kicker", textContent: t("bonusCorner.kicker") }),
    el("h1", { className: "bc-title", textContent: cfg.title }),
    el("p", { className: "bc-subtitle", textContent: cfg.subtitle }),
  ]);

  const tabDefs = [
    { id: "play", label: t("bonusCorner.tabs.play") },
    { id: "read", label: t("bonusCorner.tabs.read") },
    { id: "movies", label: t("bonusCorner.tabs.movies") },
    { id: "challenges", label: t("bonusCorner.tabs.challenges") },
  ];

  const nav = el("div", { className: "bc-tabs", role: "tablist", "aria-label": t("bonusCorner.tabsAria") });
  const body = el("div", { className: "bc-body", role: "tabpanel" });

  function renderTabs() {
    nav.replaceChildren();
    tabDefs.forEach((t) => {
      const btn = el("button", {
        type: "button",
        role: "tab",
        className: `bc-tab${activeTab === t.id ? " is-active" : ""}`,
        "aria-selected": activeTab === t.id ? "true" : "false",
        textContent: t.label,
        onClick: () => {
          activeTab = t.id;
          renderTabs();
          renderBody();
        },
      });
      nav.append(btn);
    });
  }

  function renderPlay() {
    const chips = el("div", { className: "bc-chips" });
    GAME_CATEGORIES.forEach((cat) => {
      chips.append(el("button", {
        type: "button",
        className: `bc-chip${gameFilter === cat ? " is-active" : ""}`,
        textContent: getLocalizedBonusLabel(cat, getLanguage()),
        onClick: () => { gameFilter = cat; renderBody(); },
      }));
    });

    const filtered = gameFilter === "All"
      ? ONLINE_GAMES
      : ONLINE_GAMES.filter((g) => g.categories.includes(gameFilter));

    const grid = el("div", { className: "bc-grid" });
    const lang = getLanguage();
    filtered.forEach((game) => {
      const safeUrl = sanitizeExternalHttpsUrl(game.url);
      const summaryText = lang === "hi" && ONLINE_GAMES_SUMMARY_HI[game.id]
        ? ONLINE_GAMES_SUMMARY_HI[game.id]
        : game.summary;
      grid.append(el("article", { className: "bc-card" }, [
        el("div", { className: "bc-card-tags" }, game.categories.map((c) => el("span", { className: "bc-tag", textContent: getLocalizedBonusLabel(c, lang) }))),
        el("h3", { textContent: game.name }),
        el("p", { textContent: summaryText }),
        el("p", { className: "bc-meta", textContent: `${game.players} · ${game.duration}` }),
        safeUrl ? el("a", {
          className: "bc-btn-primary",
          href: safeUrl,
          target: "_blank",
          rel: "noopener noreferrer nofollow",
          textContent: t("bonusCorner.playLink"),
        }) : null,
      ]));
    });

    return el("div", { className: "bc-section" }, [chips, grid]);
  }

  function renderRead() {
    const lang = getLanguage();
    const chips = el("div", { className: "bc-chips" });
    READ_CATEGORIES.forEach((cat) => {
      chips.append(el("button", {
        type: "button",
        className: `bc-chip${readCatId === cat.id ? " is-active" : ""}`,
        textContent: getLocalizedBonusLabel(cat.id, lang),
        onClick: () => { readCatId = cat.id; randomPromptText = ""; renderBody(); },
      }));
    });

    const activeCat = READ_CATEGORIES.find((c) => c.id === readCatId) || READ_CATEGORIES[0];
    const activeItems = lang === "hi" && Array.isArray(READ_CATEGORY_ITEMS_HI[activeCat.id])
      ? READ_CATEGORY_ITEMS_HI[activeCat.id]
      : activeCat.items;
    const activeCatLabel = getLocalizedBonusLabel(activeCat.id, lang);
    const randomBox = el("div", { className: "bc-highlight-box" }, [
      el("div", { className: "bc-highlight-row" }, [
        el("button", {
          type: "button",
          className: "bc-btn-primary",
          textContent: t("bonusCorner.pickRandomPrompt"),
          onClick: () => {
            const pick = pickRandomItem(activeItems.map((x, i) => ({ id: i, text: x })));
            randomPromptText = pick?.text || "";
            renderBody();
          },
        }),
        el("span", { className: "bc-meta", textContent: t("bonusCorner.promptsCount", { count: activeItems.length, category: activeCatLabel }) }),
      ]),
      randomPromptText ? el("p", { className: "bc-featured-prompt", textContent: randomPromptText }) : null,
    ]);

    const list = el("div", { className: "bc-prompt-list" });
    activeItems.forEach((text, i) => {
      const key = `${activeCat.id}:${i}`;
      const done = state.completedPrompts.includes(key);
      const fav = state.favoritePrompts.includes(key);
      list.append(el("div", { className: `bc-prompt-card${done ? " is-done" : ""}` }, [
        el("p", { className: "bc-prompt-text", textContent: text }),
        el("div", { className: "bc-prompt-actions" }, [
          el("button", {
            type: "button",
            className: `bc-mini-btn${done ? " is-active" : ""}`,
            textContent: done ? t("bonusCorner.completed") : t("bonusCorner.markDone"),
            onClick: () => {
              state.completedPrompts = toggleInList(state.completedPrompts, key);
              persist();
              renderBody();
            },
          }),
          el("button", {
            type: "button",
            className: `bc-mini-btn${fav ? " is-active" : ""}`,
            textContent: fav ? t("bonusCorner.saved") : t("bonusCorner.save"),
            onClick: () => {
              state.favoritePrompts = toggleInList(state.favoritePrompts, key);
              persist();
              renderBody();
            },
          }),
        ]),
      ]));
    });

    const quizItems = lang === "hi" ? RELATIONSHIP_QUIZZES_HI : RELATIONSHIP_QUIZZES;
    const quizBox = el("div", { className: "bc-card bc-quiz-box" }, [
      el("h3", { textContent: t("bonusCorner.quizHeading") }),
      ...quizItems.map((item) => el("div", { className: "bc-quiz-row" }, [
        el("strong", { textContent: item.q }),
        el("span", { className: "bc-meta", textContent: `${item.a}  ·  ${t("bonusCorner.orWord")}  ·  ${item.b}` }),
      ])),
    ]);

    return el("div", { className: "bc-section" }, [chips, randomBox, list, quizBox]);
  }

  function renderMovies() {
    const chips = el("div", { className: "bc-chips" });
    MOVIE_CATEGORIES.forEach((cat) => {
      chips.append(el("button", {
        type: "button",
        className: `bc-chip${movieFilter === cat ? " is-active" : ""}`,
        textContent: getLocalizedBonusLabel(cat, getLanguage()),
        onClick: () => { movieFilter = cat; renderBody(); },
      }));
    });

    const filtered = filterMoviesByCategory(MOVIES, movieFilter);
    const pickedMovie = randomMovieId ? MOVIES.find((m) => m.id === randomMovieId) : null;

    const plannerDate = el("input", { type: "date", value: state.moviePlan?.date || "" });
    const plannerSnack = el("input", { type: "text", placeholder: t("bonusCorner.snackPlaceholder") });
    plannerSnack.value = state.moviePlan?.snack || "";
    plannerDate.addEventListener("change", () => { state.moviePlan.date = plannerDate.value; persist(); });
    plannerSnack.addEventListener("input", () => { state.moviePlan.snack = plannerSnack.value; persist(); });

    const topTools = el("div", { className: "bc-highlight-box" }, [
      el("div", { className: "bc-highlight-row" }, [
        el("button", {
          type: "button",
          className: "bc-btn-primary",
          textContent: t("bonusCorner.randomMovie"),
          onClick: () => {
            const pick = pickRandomItem(filtered, randomMovieId);
            randomMovieId = pick?.id || null;
            renderBody();
          },
        }),
        el("span", {
          className: "bc-meta",
          textContent: t("bonusCorner.movieCounts", { want: state.wantToWatch.length, watched: state.watched.length }),
        }),
      ]),
      pickedMovie ? el("p", {
        className: "bc-featured-prompt",
        textContent: t("bonusCorner.tonightPick", { title: pickedMovie.title, year: pickedMovie.year, genre: pickedMovie.genre }),
      }) : null,
      el("div", { className: "bc-planner-row" }, [
        el("label", {}, [t("bonusCorner.movieDateLabel"), plannerDate]),
        el("label", {}, [t("bonusCorner.movieSnackLabel"), plannerSnack]),
      ]),
    ]);

    const grid = el("div", { className: "bc-grid" });
    filtered.forEach((movie) => {
      const want = state.wantToWatch.includes(movie.id);
      const watched = state.watched.includes(movie.id);
      const safeSearch = sanitizeExternalHttpsUrl(movie.searchUrl);

      const noteInput = el("input", { type: "text", placeholder: t("bonusCorner.movieNotePlaceholder") });
      noteInput.value = state.movieNotes[movie.id] || "";
      noteInput.addEventListener("input", () => {
        state.movieNotes[movie.id] = noteInput.value;
        persist();
      });

      grid.append(el("article", { className: "bc-card" }, [
        el("div", { className: "bc-card-tags" }, [
          el("span", { className: "bc-tag", textContent: movie.category }),
          el("span", { className: "bc-tag", textContent: `${movie.year}` }),
          el("span", { className: "bc-tag", textContent: movie.language }),
        ]),
        el("h3", { textContent: movie.title }),
        el("p", { className: "bc-meta", textContent: movie.genre }),
        el("p", { textContent: movie.synopsis }),
        el("div", { className: "bc-prompt-actions" }, [
          el("button", {
            type: "button",
            className: `bc-mini-btn${want ? " is-active" : ""}`,
            textContent: want ? `★ ${t("bonusCorner.wantToWatch")}` : t("bonusCorner.wantToWatch"),
            onClick: () => {
              state.wantToWatch = toggleInList(state.wantToWatch, movie.id);
              persist();
              renderBody();
            },
          }),
          el("button", {
            type: "button",
            className: `bc-mini-btn${watched ? " is-active" : ""}`,
            textContent: watched ? `✓ ${t("bonusCorner.watched")}` : t("bonusCorner.markWatched"),
            onClick: () => {
              state.watched = toggleInList(state.watched, movie.id);
              persist();
              renderBody();
            },
          }),
          safeSearch ? el("a", {
            className: "bc-mini-btn",
            href: safeSearch,
            target: "_blank",
            rel: "noopener noreferrer nofollow",
            textContent: t("bonusCorner.whereToWatch"),
          }) : null,
        ]),
        noteInput,
      ]));
    });

    const noteDisclaimer = el("p", {
      className: "bc-meta",
      textContent: t("bonusCorner.streamingDisclaimer"),
    });

    return el("div", { className: "bc-section" }, [chips, topTools, grid, noteDisclaimer]);
  }

  function renderChallenges() {
    const chips = el("div", { className: "bc-chips" });
    ACTIVITY_MOODS.forEach((m) => {
      chips.append(el("button", {
        type: "button",
        className: `bc-chip${activeMood === m.id ? " is-active" : ""}`,
        textContent: getLocalizedBonusLabel(m.id, getLanguage()),
        onClick: () => {
          activeMood = m.id;
          currentActivity = pickRandomItem(COUPLE_ACTIVITIES.filter((a) => a.mood === activeMood));
          renderBody();
        },
      }));
    });

    const isFav = currentActivity && state.favoriteActivities.includes(currentActivity.id);
    const activeLang = getLanguage();
    const localizedAct = activeLang === "hi" && currentActivity && COUPLE_ACTIVITIES_HI[currentActivity.id]
      ? COUPLE_ACTIVITIES_HI[currentActivity.id]
      : null;
    const card = currentActivity ? el("article", { className: "bc-card bc-generator-card" }, [
      el("p", { className: "bc-script-kicker", textContent: t("bonusCorner.generatorTitle") }),
      el("h2", { className: "bc-title", textContent: localizedAct?.title || currentActivity.title }),
      el("p", { textContent: localizedAct?.instructions || currentActivity.instructions }),
      el("p", {
        className: "bc-meta",
        textContent: t("bonusCorner.estimatedDuration", {
          duration: currentActivity.duration,
          mode: currentActivity.videoCall ? t("bonusCorner.modeVideoCall") : t("bonusCorner.modeTextVoice"),
        }),
      }),
      el("div", { className: "bc-prompt-actions" }, [
        el("button", {
          type: "button",
          className: "bc-btn-primary",
          textContent: t("bonusCorner.tryAnother"),
          onClick: () => {
            const pool = COUPLE_ACTIVITIES.filter((a) => a.mood === activeMood);
            currentActivity = pickRandomItem(pool, currentActivity.id);
            renderBody();
          },
        }),
        el("button", {
          type: "button",
          className: `bc-mini-btn${isFav ? " is-active" : ""}`,
          textContent: isFav ? `♥ ${t("bonusCorner.savedFavourite")}` : t("bonusCorner.saveFavourite"),
          onClick: () => {
            state.favoriteActivities = toggleInList(state.favoriteActivities, currentActivity.id);
            persist();
            renderBody();
          },
        }),
      ]),
    ]) : null;

    const favSection = state.favoriteActivities.length
      ? el("div", { className: "bc-card" }, [
        el("h3", { textContent: t("bonusCorner.savedActivitiesHeading") }),
        ...state.favoriteActivities
          .map((id) => COUPLE_ACTIVITIES.find((a) => a.id === id))
          .filter(Boolean)
          .map((a) => el("p", { className: "bc-meta", textContent: `♥ ${a.title} (${a.duration})` })),
      ])
      : null;

    return el("div", { className: "bc-section" }, [chips, card, favSection]);
  }

  function renderBody() {
    body.replaceChildren();
    if (activeTab === "play") body.append(renderPlay());
    else if (activeTab === "read") body.append(renderRead());
    else if (activeTab === "movies") body.append(renderMovies());
    else body.append(renderChallenges());
  }

  renderTabs();
  renderBody();
  onLanguageChange(() => {
    randomPromptText = "";
    tabDefs[0].label = t("bonusCorner.tabs.play");
    tabDefs[1].label = t("bonusCorner.tabs.read");
    tabDefs[2].label = t("bonusCorner.tabs.movies");
    tabDefs[3].label = t("bonusCorner.tabs.challenges");
    renderTabs();
    renderBody();
  });
  root.append(header, nav, body);
  mount.append(root);
  return { root };
}
