import { normalizeJustUsConfig } from "../../just-us.js";

export function createJustUsPanel({
  config,
  el,
  makeField,
  makeTextInput,
  makeTextarea,
  makeCheckbox,
  scheduleUpdate,
  renderStudio,
}) {
  return function renderJustUs() {
    config.justUs = normalizeJustUsConfig({
      ...(config.justUs || {}),
      enabled: Boolean(config.features?.justUs && config.justUs?.enabled),
    });
    const ju = config.justUs;

    const enableCheck = makeCheckbox(
      "Enable Just Us optional section (off by default)",
      Boolean(config.features?.justUs && ju.enabled),
      (checked) => {
        config.features = config.features || {};
        config.features.justUs = checked;
        ju.enabled = checked;
        if (!checked) {
          ju.levels.flirty = false;
          ju.levels.spicy = false;
        }
        scheduleUpdate({ immediateSave: false });
        renderStudio();
      },
    );

    const intro = el("p", {
      className: "editor-section-note",
      textContent: "Tasteful, non-explicit couples corner. Private Open When notes are stripped from public website payloads. No intimate photo uploads are supported.",
    });

    if (!config.features?.justUs || !ju.enabled) {
      return el("div", { className: "studio-panel-stack" }, [
        intro,
        el("div", { className: "studio-card" }, [enableCheck]),
      ]);
    }

    const levelSection = el("div", { className: "studio-card" }, [
      el("h3", { textContent: "Content Levels" }),
      makeCheckbox("Level 1: Sweet (affectionate romantic messages)", ju.levels.sweet, (checked) => {
        ju.levels.sweet = checked;
        scheduleUpdate({ immediateSave: false });
      }),
      makeCheckbox("Level 2: Flirty (playful teasing & flirtation)", ju.levels.flirty, (checked) => {
        ju.levels.flirty = checked;
        scheduleUpdate({ immediateSave: false });
      }),
      makeCheckbox(
        "Self-declared 18+ confirmation (required for Level 3 — NOT verified age)",
        ju.creatorAgeConfirmed,
        (checked) => {
          ju.creatorAgeConfirmed = checked;
          if (!checked) ju.levels.spicy = false;
          scheduleUpdate({ immediateSave: false });
          renderStudio();
        },
      ),
      makeCheckbox(
        "Level 3: Spicy but tasteful (non-graphic; recipient must separately opt in)",
        ju.levels.spicy && ju.creatorAgeConfirmed,
        (checked) => {
          if (checked && !ju.creatorAgeConfirmed) {
            renderStudio();
            return;
          }
          ju.levels.spicy = checked;
          scheduleUpdate({ immediateSave: false });
          renderStudio();
        },
      ),
    ]);

    const identityCard = el("div", { className: "studio-card" }, [
      el("h3", { textContent: "Section Heading" }),
      makeField("Title", makeTextInput("st-ju-title", ju.title, "Just Us", (v) => {
        ju.title = v;
        scheduleUpdate({ immediateSave: false });
      })),
      makeField("Subtitle", makeTextarea("st-ju-sub", ju.subtitle, 2, "A quiet corner for the two of us.", (v) => {
        ju.subtitle = v;
        scheduleUpdate({ immediateSave: false });
      })),
    ]);

    const openWhenList = el("div", { className: "studio-list" }, ju.openWhenNotes.map((note, idx) => (
      el("div", { className: "studio-card" }, [
        makeField("Title", makeTextInput(`st-ju-ow-t-${idx}`, note.title, "Open when...", (v) => {
          note.title = v;
          scheduleUpdate({ immediateSave: false });
        })),
        makeField("Message", makeTextarea(`st-ju-ow-m-${idx}`, note.message, 2, "Write a romantic note...", (v) => {
          note.message = v;
          scheduleUpdate({ immediateSave: false });
        })),
        makeCheckbox("Keep private (never expose on public site)", note.isPrivate, (checked) => {
          note.isPrivate = checked;
          scheduleUpdate({ immediateSave: false });
        }),
        el("button", {
          type: "button",
          className: "entry-button studio-danger-btn",
          textContent: "Remove note",
          onClick: () => {
            ju.openWhenNotes.splice(idx, 1);
            scheduleUpdate({ immediateSave: false });
            renderStudio();
          },
        }),
      ])
    )));

    const openWhenCard = el("div", { className: "studio-card" }, [
      el("h3", { textContent: "Open When Notes" }),
      openWhenList,
      el("button", {
        type: "button",
        className: "entry-button",
        textContent: "+ Add Open When Note",
        onClick: () => {
          ju.openWhenNotes.push({
            id: `ow-${Date.now().toString(36)}`,
            title: "Open when you want to smile",
            message: "",
            level: "sweet",
            isPrivate: false,
          });
          scheduleUpdate({ immediateSave: false });
          renderStudio();
        },
      }),
    ]);

    const listsCard = el("div", { className: "studio-card" }, [
      el("h3", { textContent: "Messages & Date Night Ideas" }),
      makeField(
        "Custom couple messages (one per line)",
        makeTextarea("st-ju-msgs", ju.customMessages.join("\n"), 3, "Write one message per line...", (v) => {
          ju.customMessages = v.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
          scheduleUpdate({ immediateSave: false });
        }),
      ),
      makeField(
        "Date Night Spinner ideas (one per line)",
        makeTextarea("st-ju-dates", ju.dateNightIdeas.join("\n"), 4, "Write one date idea per line...", (v) => {
          ju.dateNightIdeas = v.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
          scheduleUpdate({ immediateSave: false });
        }),
      ),
    ]);

    return el("div", { className: "studio-panel-stack" }, [
      intro,
      el("div", { className: "studio-card" }, [enableCheck]),
      levelSection,
      identityCard,
      openWhenCard,
      listsCard,
    ]);
  };
}
