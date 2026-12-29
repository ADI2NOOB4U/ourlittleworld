import { playSoftChime } from "./sfx.js";
import { t } from "./i18n.js";
import { demoWebsite } from "../data/content.js";

const states = new Map();

const graphemeSegmenter = (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function")
  ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
  : null;

export function segmentWordGraphemes(word) {
  const normalized = String(word || "").normalize("NFC").trim().toLocaleUpperCase();
  const rawClusters = graphemeSegmenter
    ? Array.from(graphemeSegmenter.segment(normalized), (seg) => seg.segment)
    : Array.from(normalized);
  return rawClusters.filter((cluster) => /[\p{L}\p{N}]/u.test(cluster));
}

export function scrambleWord(word) {
  const letters = Array.isArray(word) ? [...word] : segmentWordGraphemes(word);
  if (letters.length <= 1) return letters;
  const copy = [...letters];
  for (let attempt = 0; attempt < 6; attempt += 1) {
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    if (copy.join("") !== letters.join("")) break;
  }
  return copy;
}

export function initUnscrambleGame({ websiteKey, config, mount }) {
  if (!mount) return;
  const words = (Array.isArray(config?.words) ? config.words : [])
    .map((entry) => {
      const letters = segmentWordGraphemes(entry?.word || "");
      return {
        letters,
        word: letters.join(""),
        hint: String(entry?.hint || "").trim(),
      };
    })
    .filter((entry) => entry.letters.length >= 2);

  const signature = JSON.stringify({ words, finalMessage: config?.finalMessage });
  let state = states.get(websiteKey);
  if (!state || state.signature !== signature) {
    state = {
      round: 0,
      score: 0,
      hintsLeft: 3,
      hintRevealed: false,
      solved: false,
      finished: false,
      pool: [],
      answer: [],
      signature,
    };
    if (words.length) setupRound(state, words[0]);
    states.set(websiteKey, state);
  }

  function setupRound(st, entry) {
    const letters = scrambleWord(entry.letters || entry.word);
    st.pool = letters.map((ch, idx) => ({ id: `${idx}-${ch}`, ch, used: false }));
    st.answer = [];
    st.hintRevealed = false;
    st.solved = false;
  }

  function renderEmpty() {
    mount.replaceChildren();
    const box = document.createElement("div");
    box.className = "gallery-empty";
    const p = document.createElement("p");
    p.textContent = t("games.unscramble.empty");
    box.append(p);
    mount.append(box);
  }

  function renderFinal() {
    mount.replaceChildren();
    const box = document.createElement("div");
    box.className = "memory-reveal";

    const ey = document.createElement("p");
    ey.className = "eyebrow";
    ey.textContent = t("games.unscramble.complete");

    const h = document.createElement("h2");
    h.textContent = t("games.unscramble.scorePts", { score: state.score });

    const msg = document.createElement("p");
    msg.textContent = config?.finalMessage === demoWebsite.unscrambleGame.finalMessage
      ? t("games.unscramble.defaultFinal")
      : config?.finalMessage || t("games.unscramble.defaultFinal");

    const replay = document.createElement("button");
    replay.type = "button";
    replay.className = "entry-button";
    replay.textContent = t("games.unscramble.playAgain");
    replay.addEventListener("click", () => {
      state.round = 0;
      state.score = 0;
      state.hintsLeft = 3;
      state.finished = false;
      setupRound(state, words[0]);
      render();
    });

    box.append(ey, h, msg, replay);
    mount.append(box);
  }

  function render() {
    if (!words.length) {
      renderEmpty();
      return;
    }
    if (state.finished || state.round >= words.length) {
      renderFinal();
      return;
    }

    const current = words[state.round];
    mount.replaceChildren();

    const shell = document.createElement("div");
    shell.className = "unscramble-shell";
    shell.tabIndex = 0;
    shell.setAttribute("aria-label", t("games.unscramble.aria"));

    const bar = document.createElement("div");
    bar.className = "memory-status";
    const roundEl = document.createElement("span");
    roundEl.className = "memory-moves";
    roundEl.textContent = t("games.unscramble.wordOf", { current: state.round + 1, total: words.length });
    const scoreEl = document.createElement("span");
    scoreEl.textContent = t("games.unscramble.scoreHints", { score: state.score, hints: state.hintsLeft });
    bar.append(roundEl, scoreEl);

    const card = document.createElement("div");
    card.className = "unscramble-card";

    // Answer slots (tap or drop to remove/reorder)
    const answerRow = document.createElement("div");
    answerRow.className = "unscramble-slots";
    answerRow.setAttribute("aria-label", t("games.unscramble.slotsAria"));

    for (let i = 0; i < current.letters.length; i += 1) {
      const placed = state.answer[i];
      const slot = document.createElement("button");
      slot.type = "button";
      slot.className = `letter-tile is-slot${placed ? " is-filled" : ""}${state.solved ? " is-solved" : ""}`;
      slot.textContent = placed ? placed.ch : "";
      slot.disabled = !placed || state.solved;
      slot.setAttribute("aria-label", placed ? t("games.unscramble.removeLetter", { letter: placed.ch }) : t("games.unscramble.emptySlot", { num: i + 1 }));

      if (placed && !state.solved) {
        slot.draggable = true;
        slot.addEventListener("dragstart", (e) => e.dataTransfer?.setData("text/plain", String(i)));
        slot.addEventListener("dragover", (e) => e.preventDefault());
        slot.addEventListener("drop", (e) => {
          e.preventDefault();
          const fromIdx = Number(e.dataTransfer?.getData("text/plain"));
          if (!Number.isInteger(fromIdx) || fromIdx === i || !state.answer[fromIdx]) return;
          [state.answer[fromIdx], state.answer[i]] = [state.answer[i], state.answer[fromIdx]];
          checkWin();
          render();
        });
        slot.addEventListener("click", () => {
          placed.used = false;
          state.answer.splice(i, 1);
          render();
        });
      }
      answerRow.append(slot);
    }

    // Scrambled pool (tap or keyboard Enter/Space to place)
    const poolRow = document.createElement("div");
    poolRow.className = "unscramble-pool";
    poolRow.setAttribute("aria-label", t("games.unscramble.poolAria"));

    state.pool.forEach((tile) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "letter-tile";
      btn.textContent = tile.ch;
      btn.disabled = tile.used || state.solved;
      btn.setAttribute("aria-label", t("games.unscramble.placeLetter", { letter: tile.ch }));
      btn.addEventListener("click", () => {
        if (tile.used || state.solved) return;
        tile.used = true;
        state.answer.push(tile);
        checkWin();
        render();
      });
      poolRow.append(btn);
    });

    const hintText = document.createElement("p");
    hintText.className = "unscramble-hint";
    hintText.textContent = state.hintRevealed
      ? (current.hint || t("games.unscramble.hintFallback", { letter: current.letters[0], count: current.letters.length }))
      : t("games.unscramble.lettersCount", { count: current.letters.length });

    const feedback = document.createElement("p");
    feedback.className = "quiz-feedback";
    feedback.setAttribute("aria-live", "polite");
    if (state.solved) feedback.textContent = t("games.unscramble.unlocked");
    else if (state.answer.length === current.letters.length) {
      feedback.textContent = t("games.unscramble.notQuite");
    }

    const actions = document.createElement("div");
    actions.className = "unscramble-actions";

    const hintBtn = document.createElement("button");
    hintBtn.type = "button";
    hintBtn.className = "editor-reset";
    hintBtn.textContent = t("games.unscramble.hint");
    hintBtn.disabled = state.hintRevealed || state.hintsLeft <= 0 || state.solved;
    hintBtn.addEventListener("click", () => {
      if (state.hintRevealed || state.hintsLeft <= 0) return;
      state.hintsLeft -= 1;
      state.hintRevealed = true;
      render();
    });

    const clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "editor-reset";
    clearBtn.textContent = t("games.unscramble.clear");
    clearBtn.disabled = !state.answer.length || state.solved;
    clearBtn.addEventListener("click", () => {
      state.pool.forEach((p) => { p.used = false; });
      state.answer = [];
      render();
    });

    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.className = "entry-button";
    nextBtn.hidden = !state.solved;
    nextBtn.textContent = state.round === words.length - 1 ? t("games.unscramble.finish") : t("games.unscramble.nextWord");
    nextBtn.addEventListener("click", () => {
      if (state.round >= words.length - 1) {
        state.finished = true;
      } else {
        state.round += 1;
        setupRound(state, words[state.round]);
      }
      render();
    });

    actions.append(hintBtn, clearBtn, nextBtn);
    card.append(answerRow, poolRow, hintText, feedback, actions);
    shell.append(bar, card);
    mount.append(shell);

    shell.addEventListener("keydown", (e) => {
      if (e.target.tagName === "BUTTON") return;
      if (e.key === "Backspace" && !state.solved && state.answer.length) {
        e.preventDefault();
        const removed = state.answer.pop();
        if (removed) removed.used = false;
        render();
        return;
      }
      if (e.key === "Enter" && state.solved) {
        e.preventDefault();
        nextBtn.click();
        return;
      }
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && !state.solved) {
        const typed = e.key.normalize("NFC").toLocaleUpperCase();
        const match = state.pool.find((tile) => !tile.used && tile.ch.toLocaleUpperCase() === typed);
        if (match) {
          e.preventDefault();
          match.used = true;
          state.answer.push(match);
          checkWin();
          render();
        }
      }
    });
  }

  function checkWin() {
    const current = words[state.round];
    const built = state.answer.map((t) => t.ch).join("");
    if (built.localeCompare(current.word, undefined, { sensitivity: "accent" }) === 0 || built === current.word) {
      state.solved = true;
      state.score += state.hintRevealed ? 10 : 15;
      playSoftChime();
    }
  }

  render();
}
