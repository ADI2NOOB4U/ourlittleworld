/**
 * Modular Creator Studio editor for Nature Mode (Flora Bloom species,
 * Hold-to-Water reward tiers, and Falling-Leaf Field Notes).
 */
import { normalizeNatureConfig } from "./nature-config.js";
import { WATERING_TIERS } from "./nature-flora.js";

function moveArr(arr, idx, dir) {
  const next = idx + dir;
  if (next < 0 || next >= arr.length) return false;
  const [item] = arr.splice(idx, 1);
  arr.splice(next, 0, item);
  return true;
}

export function createNatureEditorSection({
  config,
  scheduleUpdate,
  renderStudio,
  el,
  makeField,
  makeTextInput,
  makeTextarea,
  makeId,
}) {
  config.nature = normalizeNatureConfig(config.nature);
  const nature = config.nature;

  const speciesList = el("div", { className: "studio-item-list" });
  nature.species.forEach((sp, idx) => {
    speciesList.append(el("div", { className: "studio-item-card" }, [
      el("div", { className: "studio-item-head" }, [
        el("strong", { textContent: `${sp.icon || "🌿"} ${sp.name || `Plant ${idx + 1}`}` }),
        el("div", { className: "studio-item-actions" }, [
          el("button", { type: "button", className: "mini-btn", textContent: "↑", disabled: idx === 0 ? "disabled" : undefined, onClick: () => { if (moveArr(nature.species, idx, -1)) { scheduleUpdate({ immediateSave: true }); renderStudio(); } } }),
          el("button", { type: "button", className: "mini-btn", textContent: "↓", disabled: idx === nature.species.length - 1 ? "disabled" : undefined, onClick: () => { if (moveArr(nature.species, idx, 1)) { scheduleUpdate({ immediateSave: true }); renderStudio(); } } }),
          el("button", { type: "button", className: "mini-btn is-danger", textContent: "Delete", onClick: () => { nature.species.splice(idx, 1); scheduleUpdate({ immediateSave: true }); renderStudio(); } }),
        ]),
      ]),
      el("div", { className: "editor-grid" }, [
        makeField("Plant Name", makeTextInput(`nat-sp-name-${sp.id}`, sp.name, "e.g. Alpine Poppy", (v) => { sp.name = v; scheduleUpdate(); })),
        makeField("Icon", makeTextInput(`nat-sp-icon-${sp.id}`, sp.icon, "🌿", (v) => { sp.icon = v.slice(0, 8); scheduleUpdate(); })),
      ]),
      el("div", { className: "editor-grid" }, [
        makeField("Scientific Name", makeTextInput(`nat-sp-sci-${sp.id}`, sp.scientific, "Papaver alpinum", (v) => { sp.scientific = v; scheduleUpdate(); })),
        makeField("Habitat", makeTextInput(`nat-sp-hab-${sp.id}`, sp.habitat, "High alpine slopes", (v) => { sp.habitat = v; scheduleUpdate(); })),
      ]),
      makeField("Plant Fact", makeTextarea(`nat-sp-fact-${sp.id}`, sp.fact, 2, "Share an interesting botanical fact…", (v) => { sp.fact = v; scheduleUpdate(); })),
    ]));
  });

  const leafList = el("div", { className: "studio-item-list" });
  nature.leafNotes.forEach((leaf, idx) => {
    leafList.append(el("div", { className: "studio-item-card" }, [
      el("div", { className: "studio-item-head" }, [
        el("strong", { textContent: `${leaf.icon || "🍃"} ${leaf.leafName || `Leaf ${idx + 1}`}` }),
        el("div", { className: "studio-item-actions" }, [
          el("button", { type: "button", className: "mini-btn", textContent: "↑", disabled: idx === 0 ? "disabled" : undefined, onClick: () => { if (moveArr(nature.leafNotes, idx, -1)) { scheduleUpdate({ immediateSave: true }); renderStudio(); } } }),
          el("button", { type: "button", className: "mini-btn", textContent: "↓", disabled: idx === nature.leafNotes.length - 1 ? "disabled" : undefined, onClick: () => { if (moveArr(nature.leafNotes, idx, 1)) { scheduleUpdate({ immediateSave: true }); renderStudio(); } } }),
          el("button", { type: "button", className: "mini-btn is-danger", textContent: "Delete", onClick: () => { nature.leafNotes.splice(idx, 1); scheduleUpdate({ immediateSave: true }); renderStudio(); } }),
        ]),
      ]),
      el("div", { className: "editor-grid" }, [
        makeField("Leaf Label", makeTextInput(`nat-lf-name-${leaf.id}`, leaf.leafName, "e.g. Oak Leaf", (v) => { leaf.leafName = v; scheduleUpdate(); })),
        makeField("Icon", makeTextInput(`nat-lf-icon-${leaf.id}`, leaf.icon, "🍃", (v) => { leaf.icon = v.slice(0, 8); scheduleUpdate(); })),
      ]),
      makeField("Message Title", makeTextInput(`nat-lf-title-${leaf.id}`, leaf.title, "A message from nature…", (v) => { leaf.title = v; scheduleUpdate(); })),
      makeField("Leaf Message", makeTextarea(`nat-lf-msg-${leaf.id}`, leaf.message, 3, "Write nature's message to humans…", (v) => { leaf.message = v; scheduleUpdate(); })),
      makeField("Sign-off", makeTextInput(`nat-lf-sign-${leaf.id}`, leaf.signoff, "— Whispered by the Oak", (v) => { leaf.signoff = v; scheduleUpdate(); })),
    ]));
  });

  const tierGrid = el("div", { className: "studio-item-list" });
  WATERING_TIERS.forEach((defTier, idx) => {
    const existing = nature.wateringTiers[idx] || { id: defTier.id, icon: defTier.icon, name: "", badge: "", fact: "" };
    const ensure = () => {
      if (!nature.wateringTiers[idx]) nature.wateringTiers[idx] = { ...existing };
      return nature.wateringTiers[idx];
    };
    tierGrid.append(el("div", { className: "studio-item-card" }, [
      el("strong", { textContent: `${defTier.icon} ${defTier.en.range} — Default: ${defTier.en.name}` }),
      el("div", { className: "editor-grid" }, [
        makeField("Custom Name", makeTextInput(`nat-wt-name-${defTier.id}`, existing.name, defTier.en.name, (v) => { ensure().name = v; scheduleUpdate(); })),
        makeField("Badge", makeTextInput(`nat-wt-badge-${defTier.id}`, existing.badge, defTier.en.badge, (v) => { ensure().badge = v; scheduleUpdate(); })),
      ]),
      makeField("Custom Fact / Reward Note", makeTextarea(`nat-wt-fact-${defTier.id}`, existing.fact, 2, defTier.en.fact, (v) => { ensure().fact = v; scheduleUpdate(); })),
    ]));
  });

  return el("details", { className: "studio-folder", id: "studio-nature-folder" }, [
    el("summary", { className: "studio-folder-summary" }, [
      el("span", { className: "studio-folder-meta" }, [
        el("strong", { textContent: "🌿 Nature Mode Studio" }),
        el("small", { textContent: "Customize plant species, leaf notes, and watering-game rewards" }),
      ]),
      el("span", { className: "studio-folder-chevron", "aria-hidden": "true", textContent: "▾" }),
    ]),
    el("div", { className: "studio-folder-body" }, [
      el("p", { className: "field-hint", textContent: "Leave custom lists empty to use the curated defaults (6 plants, 5 leaves, 5 watering rewards)." }),
      el("strong", { textContent: "Custom Plant Species" }),
      speciesList,
      el("button", {
        type: "button",
        id: "nat-add-species-btn",
        className: "editor-reset full-width-btn",
        textContent: "+ Add custom plant",
        onClick: () => {
          nature.species.push({ id: makeId("plant"), icon: "🌿", name: "New Plant", scientific: "", habitat: "", season: "", pollinator: "", family: "", fact: "" });
          scheduleUpdate({ immediateSave: true });
          renderStudio();
        },
      }),
      el("strong", { textContent: "Custom Falling-Leaf Notes" }),
      leafList,
      el("button", {
        type: "button",
        id: "nat-add-leaf-btn",
        className: "editor-reset full-width-btn",
        textContent: "+ Add custom leaf note",
        onClick: () => {
          nature.leafNotes.push({ id: makeId("leaf"), icon: "🍃", color: "#69b078", leafName: "Custom Leaf", title: "", message: "", signoff: "" });
          scheduleUpdate({ immediateSave: true });
          renderStudio();
        },
      }),
      el("strong", { textContent: "Watering Game Tier Overrides" }),
      tierGrid,
      el("button", {
        type: "button",
        id: "nat-reset-defaults-btn",
        className: "mini-btn is-danger",
        textContent: "Reset Nature customizations to defaults",
        onClick: () => {
          config.nature = { species: [], leafNotes: [], wateringTiers: [] };
          scheduleUpdate({ immediateSave: true });
          renderStudio();
        },
      }),
    ]),
  ]);
}
