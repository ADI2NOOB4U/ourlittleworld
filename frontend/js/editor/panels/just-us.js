import { normalizeJustUsConfig } from "../../just-us.js";
import { t } from "../../i18n.js";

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
      t("editor.justUs.enable"),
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
      textContent: t("editor.justUs.intro"),
    });

    if (!config.features?.justUs || !ju.enabled) {
      return el("div", { className: "studio-panel-stack" }, [
        intro,
        el("div", { className: "studio-card" }, [enableCheck]),
      ]);
    }

    const levelSection = el("div", { className: "studio-card" }, [
      el("h3", { textContent: t("editor.justUs.levels") }),
      makeCheckbox(t("editor.justUs.sweet"), ju.levels.sweet, (checked) => {
        ju.levels.sweet = checked;
        scheduleUpdate({ immediateSave: false });
      }),
      makeCheckbox(t("editor.justUs.flirty"), ju.levels.flirty, (checked) => {
        ju.levels.flirty = checked;
        scheduleUpdate({ immediateSave: false });
      }),
      makeCheckbox(
        t("editor.justUs.ageConfirmation"),
        ju.creatorAgeConfirmed,
        (checked) => {
          ju.creatorAgeConfirmed = checked;
          if (!checked) ju.levels.spicy = false;
          scheduleUpdate({ immediateSave: false });
          renderStudio();
        },
      ),
      makeCheckbox(
        t("editor.justUs.spicy"),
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
      el("h3", { textContent: t("editor.justUs.heading") }),
      makeField(t("editor.justUs.title"), makeTextInput("st-ju-title", ju.title, t("editor.form.justUsTitlePlaceholder"), (v) => {
        ju.title = v;
        scheduleUpdate({ immediateSave: false });
      })),
      makeField(t("editor.justUs.subtitle"), makeTextarea("st-ju-sub", ju.subtitle, 2, t("editor.form.justUsSubtitlePlaceholder"), (v) => {
        ju.subtitle = v;
        scheduleUpdate({ immediateSave: false });
      })),
    ]);

    const openWhenList = el("div", { className: "studio-list" }, ju.openWhenNotes.map((note, idx) => (
      el("div", { className: "studio-card" }, [
        makeField(t("editor.justUs.title"), makeTextInput(`st-ju-ow-t-${idx}`, note.title, t("editor.form.openWhenPlaceholder"), (v) => {
          note.title = v;
          scheduleUpdate({ immediateSave: false });
        })),
        makeField(t("editor.justUs.message"), makeTextarea(`st-ju-ow-m-${idx}`, note.message, 2, t("editor.form.romanticNotePlaceholder"), (v) => {
          note.message = v;
          scheduleUpdate({ immediateSave: false });
        })),
        makeCheckbox(t("editor.justUs.keepPrivate"), note.isPrivate, (checked) => {
          note.isPrivate = checked;
          scheduleUpdate({ immediateSave: false });
        }),
        el("button", {
          type: "button",
          className: "entry-button studio-danger-btn",
          textContent: t("editor.justUs.removeNote"),
          onClick: () => {
            ju.openWhenNotes.splice(idx, 1);
            scheduleUpdate({ immediateSave: false });
            renderStudio();
          },
        }),
      ])
    )));

    const openWhenCard = el("div", { className: "studio-card" }, [
      el("h3", { textContent: t("editor.justUs.openWhenTitle") }),
      openWhenList,
      el("button", {
        type: "button",
        className: "entry-button",
        textContent: t("editor.justUs.addNote"),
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
      el("h3", { textContent: t("editor.justUs.messagesDates") }),
      makeField(
        t("editor.justUs.customMessages"),
        makeTextarea("st-ju-msgs", ju.customMessages.join("\n"), 3, t("editor.form.messageLinesPlaceholder"), (v) => {
          ju.customMessages = v.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
          scheduleUpdate({ immediateSave: false });
        }),
      ),
      makeField(
        t("editor.justUs.dateIdeas"),
        makeTextarea("st-ju-dates", ju.dateNightIdeas.join("\n"), 4, t("editor.form.dateIdeaLinesPlaceholder"), (v) => {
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
