import { getMediaUrl } from "./storage.js";
import { t } from "./i18n.js";
import { demoWebsite } from "../data/content.js";

const states = new Map();

const builtInArtwork = [
  { id: "sun", label: "Sun" },
  { id: "moon", label: "Moon" },
  { id: "heart", label: "Heart" },
  { id: "rose", label: "Rose" },
  { id: "star", label: "Star" },
  { id: "key", label: "Key" },
];

function shuffle(items) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[randomIndex]] = [copy[randomIndex], copy[index]];
  }
  return copy;
}

function getArtworkLabel(item) {
  const defaultArtwork = builtInArtwork.find((artwork) => artwork.id === item.id);
  return defaultArtwork && item.label === defaultArtwork.label
    ? t(`games.memoryMatch.${item.id}`)
    : item.label;
}

function createDeck(gameConfig) {
  let artwork = builtInArtwork;

  if (gameConfig.artworkMode === "photos") {
    const sources = [];
    const mediaIds = (gameConfig.photoMediaIds || []).filter(Boolean);
    const urls = (gameConfig.photoUrls || []).filter(Boolean);
    for (let i = 0; i < 6; i += 1) {
      if (mediaIds[i]) sources.push({ mediaId: mediaIds[i], url: "", fallbackArt: builtInArtwork[i].id });
      else if (urls[i]) sources.push({ mediaId: "", url: urls[i], fallbackArt: builtInArtwork[i].id });
    }
    if (sources.length === 6) {
      artwork = sources.map((src, index) => ({
        id: `photo-${index}`,
        label: `Photo ${index + 1}`,
        url: src.url,
        mediaId: src.mediaId,
        fallbackArt: src.fallbackArt,
      }));
    }
  }

  return shuffle(artwork.flatMap((item) => [
    { ...item, cardId: `${item.id}-a` },
    { ...item, cardId: `${item.id}-b` },
  ]));
}

function createArtwork(item) {
  if (item.url || item.mediaId) {
    const wrap = document.createElement("span");
    wrap.className = "memory-photo-wrap";
    const fallback = document.createElement("span");
    fallback.className = "memory-artwork";
    fallback.dataset.art = item.fallbackArt || "heart";
    fallback.setAttribute("aria-hidden", "true");

    const image = document.createElement("img");
    image.className = "memory-photo";
    image.alt = "";
    image.loading = "lazy";
    image.decoding = "async";
    image.hidden = true;
    image.addEventListener("load", () => {
      image.hidden = false;
      fallback.hidden = true;
    });
    image.addEventListener("error", () => {
      image.hidden = true;
      fallback.hidden = false;
    });

    if (item.url) {
      image.src = item.url;
    } else if (item.mediaId) {
      getMediaUrl(item.mediaId).then((url) => {
        if (url) image.src = url;
      });
    }

    wrap.append(fallback, image);
    return wrap;
  }

  const artwork = document.createElement("span");
  artwork.className = "memory-artwork";
  artwork.dataset.art = item.id;
  artwork.setAttribute("aria-hidden", "true");
  return artwork;
}

export function initMemoryGame({ websiteKey, config, mount }) {
  if (!mount) return;

  const configSignature = JSON.stringify({
    artworkMode: config.artworkMode,
    photoUrls: config.photoUrls,
    photoMediaIds: config.photoMediaIds,
    revealMessage: config.revealMessage,
  });

  let state = states.get(websiteKey);
  if (!state) {
    state = {
      moves: 0,
      flipped: [],
      matched: new Set(),
      locked: false,
      completed: false,
      skipped: false,
      deck: createDeck(config),
    };
    state.configSignature = configSignature;
    states.set(websiteKey, state);
  } else if (state.configSignature !== configSignature) {
    state.moves = 0;
    state.flipped = [];
    state.matched = new Set();
    state.locked = false;
    state.completed = false;
    state.skipped = false;
    state.deck = createDeck(config);
    state.configSignature = configSignature;
  }

  function renderReveal() {
    mount.replaceChildren();

    const reveal = document.createElement("div");
    reveal.className = "memory-reveal";

    const heading = document.createElement("h2");
    heading.textContent = state.skipped ? t("games.memoryMatch.shortcut") : t("games.memoryMatch.allFound");

    const message = document.createElement("p");
    message.textContent = config.revealMessage === demoWebsite.memoryGame.revealMessage
      ? t("games.memoryMatch.defaultReveal")
      : config.revealMessage;

    const restart = document.createElement("button");
    restart.className = "entry-button";
    restart.type = "button";
    restart.textContent = t("games.memoryMatch.restart");

    restart.addEventListener("click", () => restartGame());
    reveal.append(heading, message, restart);
    mount.append(reveal);
  }

  function renderBoard() {
    if (state.completed || state.skipped) {
      renderReveal();
      return;
    }

    mount.replaceChildren();

    const status = document.createElement("div");
    status.className = "memory-status";

    const moves = document.createElement("span");
    moves.className = "memory-moves";
    moves.textContent = t("games.memoryMatch.moves", { count: state.moves });

    const actions = document.createElement("div");
    actions.className = "memory-actions";

    const restart = document.createElement("button");
    restart.className = "editor-reset";
    restart.type = "button";
    restart.textContent = t("games.memoryMatch.restart");

    const skip = document.createElement("button");
    skip.className = "editor-reset";
    skip.type = "button";
    skip.textContent = t("games.memoryMatch.skip");

    actions.append(restart, skip);
    status.append(moves, actions);

    const board = document.createElement("div");
    board.className = "memory-board";
    board.setAttribute("aria-label", t("games.memoryMatch.gridAria"));

    state.deck.forEach((item, index) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "memory-card";
      card.style.setProperty("--card-index", index);
      card.dataset.cardId = item.cardId;
      card.dataset.artId = item.id;
      card.setAttribute("aria-label", t("games.memoryMatch.hiddenCard"));

      const inner = document.createElement("span");
      inner.className = "memory-card-inner";

      const back = document.createElement("span");
      back.className = "memory-card-face memory-card-back";
      back.setAttribute("aria-hidden", "true");

      const front = document.createElement("span");
      front.className = "memory-card-face memory-card-front";
      front.append(createArtwork(item));

      inner.append(back, front);
      card.append(inner);

      if (state.matched.has(item.id)) {
        card.className += " is-matched";
        card.disabled = true;
        card.setAttribute("aria-label", t("games.memoryMatch.matched", { label: getArtworkLabel(item) }));
      } else if (state.flipped.includes(item.cardId)) {
        card.className += " is-flipped";
        card.setAttribute("aria-label", getArtworkLabel(item));
      }

      card.addEventListener("click", () => flipCard(card, item));
      board.append(card);
    });

    mount.append(status, board);

    restart.addEventListener("click", () => restartGame());
    skip.addEventListener("click", () => {
      state.skipped = true;
      state.flipped = [];
      state.locked = false;
      renderReveal();
    });
  }

  function flipCard(card, item) {
    if (state.locked || state.completed || state.skipped) return;
    if (state.matched.has(item.id) || state.flipped.includes(item.cardId)) return;

    state.flipped.push(item.cardId);
    card.classList.add("is-flipped");
    card.setAttribute("aria-label", getArtworkLabel(item));

    if (state.flipped.length !== 2) return;

    state.moves += 1;
    state.locked = true;

    const firstCardId = state.flipped[0];
    const firstItem = state.deck.find((entry) => entry.cardId === firstCardId);

    if (firstItem?.id === item.id) {
      state.matched.add(item.id);
      state.flipped = [];

      mount.querySelectorAll(`.memory-card[data-art-id="${item.id}"]`).forEach((matchedCard) => {
        matchedCard.classList.add("is-matched");
        matchedCard.disabled = true;
        matchedCard.setAttribute("aria-label", t("games.memoryMatch.matched", { label: getArtworkLabel(item) }));
      });

      state.locked = false;

      if (state.matched.size === 6) {
        state.completed = true;
        window.setTimeout(renderReveal, 420);
      } else {
        window.setTimeout(() => renderBoard(), 420);
      }
    } else {
      window.setTimeout(() => {
        state.flipped = [];
        state.locked = false;
        renderBoard();
      }, 650);
    }

    renderStatusOnly();
  }

  function renderStatusOnly() {
    const moves = mount.querySelector(".memory-moves");
    if (moves) moves.textContent = t("games.memoryMatch.moves", { count: state.moves });
  }

  function restartGame() {
    state.moves = 0;
    state.flipped = [];
    state.matched = new Set();
    state.locked = false;
    state.completed = false;
    state.skipped = false;
    state.deck = createDeck(config);
    renderBoard();
  }

  renderBoard();

  return {
    restart: restartGame,
    skip: () => {
      state.skipped = true;
      renderReveal();
    },
  };
}
