import { playSoftChime } from "./sfx.js";
import { t } from "./i18n.js";
import { demoWebsite } from "../data/content.js";

const states = new Map();

export function initLoveQuiz({ websiteKey, config, mount }) {
  if (!mount) return;
  const sourceQuestions = (Array.isArray(config?.questions) ? config.questions : [])
    .filter((q) => q && q.prompt && Array.isArray(q.options) && q.options.filter(Boolean).length >= 2);
  const questions = sourceQuestions.map((question) => {
    const defaultQuestion = demoWebsite.loveQuiz.questions.find((item) => item.id === question.id);
    if (!defaultQuestion) return question;
    const index = demoWebsite.loveQuiz.questions.indexOf(defaultQuestion) + 1;
    const prompt = question.prompt === defaultQuestion.prompt
      ? t(`games.loveQuiz.q${index}Prompt`)
      : question.prompt;
    const options = question.options.map((option, optionIndex) => (
      option === defaultQuestion.options[optionIndex]
        ? t(`games.loveQuiz.q${index}Option${optionIndex + 1}`)
        : option
    ));
    return { ...question, prompt, options };
  });

  const signature = JSON.stringify({ questions: sourceQuestions, successMessage: config?.successMessage });
  let state = states.get(websiteKey);
  if (!state || state.signature !== signature) {
    state = { index: 0, score: 0, answered: false, selected: -1, finished: false, signature };
    states.set(websiteKey, state);
  }

  function renderEmpty() {
    mount.replaceChildren();
    const box = document.createElement("div");
    box.className = "gallery-empty";
    const p = document.createElement("p");
    p.textContent = t("games.loveQuiz.empty");
    box.append(p);
    mount.append(box);
  }

  function renderFinal() {
    mount.replaceChildren();
    const box = document.createElement("div");
    box.className = "memory-reveal quiz-result";

    const eyebrow = document.createElement("p");
    eyebrow.className = "eyebrow";
    eyebrow.textContent = t("games.loveQuiz.complete");

    const scoreHeading = document.createElement("h2");
    scoreHeading.textContent = t("games.loveQuiz.outOf", { score: state.score, total: questions.length });

    const msg = document.createElement("p");
    msg.textContent = config?.successMessage === demoWebsite.loveQuiz.successMessage
      ? t("games.loveQuiz.defaultSuccess")
      : config?.successMessage || t("games.loveQuiz.defaultSuccess");

    const replay = document.createElement("button");
    replay.type = "button";
    replay.className = "entry-button";
    replay.textContent = t("games.loveQuiz.playAgain");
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
    prog.textContent = t("games.loveQuiz.questionOf", { current: state.index + 1, total: questions.length });
    const scoreEl = document.createElement("span");
    scoreEl.textContent = t("games.loveQuiz.score", { score: state.score });
    bar.append(prog, scoreEl);

    const card = document.createElement("div");
    card.className = "quiz-card";

    const prompt = document.createElement("h2");
    prompt.className = "quiz-prompt";
    prompt.textContent = q.prompt;

    const opts = document.createElement("div");
    opts.className = "quiz-options";
    opts.setAttribute("role", "group");
    opts.setAttribute("aria-label", t("games.loveQuiz.optionsAria"));

    const feedback = document.createElement("p");
    feedback.className = "quiz-feedback";
    feedback.setAttribute("aria-live", "polite");

    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.className = "entry-button quiz-next";
    nextBtn.textContent = state.index === questions.length - 1 ? t("games.loveQuiz.seeResult") : t("games.loveQuiz.nextQuestion");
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
          feedback.textContent = t("games.loveQuiz.correct");
        } else {
          feedback.textContent = t("games.loveQuiz.wrong", { answer: q.options[Number(q.correctIndex)] || "" });
        }
        opts.querySelectorAll("button").forEach((b, bIdx) => {
          b.disabled = true;
          if (bIdx === Number(q.correctIndex)) b.classList.add("is-correct");
          else if (bIdx === idx) b.classList.add("is-wrong");
        });
        scoreEl.textContent = t("games.loveQuiz.score", { score: state.score });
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
