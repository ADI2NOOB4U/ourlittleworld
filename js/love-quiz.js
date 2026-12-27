import { playSoftChime } from "./sfx.js";

const states = new Map();

export function initLoveQuiz({ websiteKey, config, mount }) {
  if (!mount) return;
  const questions = (Array.isArray(config?.questions) ? config.questions : [])
    .filter((q) => q && q.prompt && Array.isArray(q.options) && q.options.filter(Boolean).length >= 2);

  const signature = JSON.stringify({ questions, successMessage: config?.successMessage });
  let state = states.get(websiteKey);
  if (!state || state.signature !== signature) {
    state = { index: 0, score: 0, answered: false, selected: -1, finished: false, signature };
    states.set(websiteKey, state);
  }

  function renderEmpty() {
    mount.replaceChildren();
    const box = document.createElement("div");
    box.className = "gallery-empty";
    box.innerHTML = "<p>No quiz questions added yet. Add your own questions in Creator Studio → Games.</p>";
    mount.append(box);
  }

  function renderFinal() {
    mount.replaceChildren();
    const box = document.createElement("div");
    box.className = "memory-reveal quiz-result";

    const eyebrow = document.createElement("p");
    eyebrow.className = "eyebrow";
    eyebrow.textContent = "Quiz complete";

    const scoreHeading = document.createElement("h2");
    scoreHeading.textContent = `${state.score} out of ${questions.length}`;

    const msg = document.createElement("p");
    msg.textContent = config?.successMessage || "You really do notice all the little things about us.";

    const replay = document.createElement("button");
    replay.type = "button";
    replay.className = "entry-button";
    replay.textContent = "Play again";
    replay.addEventListener("click", () => {
      state.index = 0;
      state.score = 0;
      state.answered = false;
      state.selected = -1;
      state.finished = false;
      render();
    });

    box.append(eyebrow, scoreHeading, msg, replay);
    mount.append(box);
  }

  function render() {
    if (!questions.length) {
      renderEmpty();
      return;
    }
    if (state.finished || state.index >= questions.length) {
      renderFinal();
      return;
    }

    mount.replaceChildren();
    const q = questions[state.index];

    const shell = document.createElement("div");
    shell.className = "quiz-shell";

    const bar = document.createElement("div");
    bar.className = "memory-status";
    const prog = document.createElement("span");
    prog.className = "memory-moves";
    prog.textContent = `Question ${state.index + 1} of ${questions.length}`;
    const scoreEl = document.createElement("span");
    scoreEl.textContent = `Score: ${state.score}`;
    bar.append(prog, scoreEl);

    const card = document.createElement("div");
    card.className = "quiz-card";

    const prompt = document.createElement("h2");
    prompt.className = "quiz-prompt";
    prompt.textContent = q.prompt;

    const opts = document.createElement("div");
    opts.className = "quiz-options";
    opts.setAttribute("role", "group");
    opts.setAttribute("aria-label", "Answer choices");

    const feedback = document.createElement("p");
    feedback.className = "quiz-feedback";
    feedback.setAttribute("aria-live", "polite");

    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.className = "entry-button quiz-next";
    nextBtn.textContent = state.index === questions.length - 1 ? "See result" : "Next question";
    nextBtn.hidden = !state.answered;

    q.options.forEach((optText, idx) => {
      if (!optText || !optText.trim()) return;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "quiz-option";
      btn.textContent = optText;

      if (state.answered) {
        btn.disabled = true;
        if (idx === Number(q.correctIndex)) btn.classList.add("is-correct");
        else if (idx === state.selected) btn.classList.add("is-wrong");
      }

      btn.addEventListener("click", () => {
        if (state.answered) return;
        state.answered = true;
        state.selected = idx;
        const isCorrect = idx === Number(q.correctIndex);
        if (isCorrect) {
          state.score += 1;
          playSoftChime();
          feedback.textContent = "Spot on.";
        } else {
          feedback.textContent = `Close—the answer was "${q.options[Number(q.correctIndex)] || ""}".`;
        }
        opts.querySelectorAll("button").forEach((b, bIdx) => {
          b.disabled = true;
          if (bIdx === Number(q.correctIndex)) b.classList.add("is-correct");
          else if (bIdx === idx) b.classList.add("is-wrong");
        });
        scoreEl.textContent = `Score: ${state.score}`;
        nextBtn.hidden = false;
        nextBtn.focus();
      });

      opts.append(btn);
    });

    nextBtn.addEventListener("click", () => {
      if (state.index >= questions.length - 1) {
        state.finished = true;
      } else {
        state.index += 1;
        state.answered = false;
        state.selected = -1;
      }
      render();
    });

    card.append(prompt, opts, feedback, nextBtn);
    shell.append(bar, card);
    mount.append(shell);
  }

  render();
}
