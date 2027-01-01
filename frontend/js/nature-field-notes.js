/**
 * Nature Theme — Field Notes (NO envelope, NO wax seal, NO "I love you"!)
 * Animated multi-stage transition:
 *   Tree branch sways -> Leaf detaches -> Falls in sinusoidal arc -> Lands on mossy ground -> Unfolds Nature's note to humans!
 * Includes 5 distinct leaf notes, Wind Gust, tap-to-release ambient leaves, Sky cycle (Dawn / Golden / Starlit with fireflies),
 * Web Audio chime/mute toggle, Copy note, and Leaf Journal progress strip.
 */
import { getLanguage } from "./i18n.js";
import { playSoftChime, isSfxMuted, setSfxMuted } from "./sfx.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const noteStates = new Map();
const READ_KEY = "olw:nature-leaf-notes-read";

function svgEl(tag, attrs = {}, children = []) {
  const node = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([k, v]) => {
    if (v !== undefined && v !== null) node.setAttribute(k, String(v));
  });
  children.forEach((c) => node.append(c));
  return node;
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => {
    if (k === "className") node.className = v;
    else if (k === "textContent") node.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v !== undefined && v !== null) node.setAttribute(k, String(v));
  });
  children.forEach((c) => {
    if (c == null) return;
    node.append(typeof c === "string" ? document.createTextNode(c) : c);
  });
  return node;
}

function readProgress() {
  try {
    const raw = JSON.parse(localStorage.getItem(READ_KEY) || "[]");
    return new Set(Array.isArray(raw) ? raw : []);
  } catch {
    return new Set();
  }
}

function saveProgress(set) {
  try {
    localStorage.setItem(READ_KEY, JSON.stringify([...set]));
  } catch {
    // Ignore storage issues
  }
}

export const NATURE_LEAF_NOTES = [
  {
    id: "banyan",
    icon: "🍃",
    color: "#69b078",
    pos: { x: 405, y: 120 },
    en: {
      leafName: "Banyan Leaf",
      title: "Grow Deep Before Reaching High",
      message: "Dear Human,\n\nI do not hurry to touch the sky. For decades I send quiet roots downward into cool earth, learning how to steady myself before any storm arrives. When the wind rises, depth keeps me calm.\n\nSlow down today. Drink water, rest beneath some shade, and remember that quiet growth still counts.",
      signoff: "— Whispered by the Banyan Tree",
    },
    hi: {
      leafName: "बरगद की पत्ती",
      title: "ऊँचाई से पहले अपनी जड़ें गहरी करो",
      message: "प्रिय इंसान,\n\nमैं आसमान छूने की जल्दबाज़ी नहीं करता। दशकों तक मैं चुपचाप अपनी जड़ें ठंडी मिट्टी में उतारता हूँ, ताकि हर आँधी आने से पहले स्थिर रह सकूँ।\n\nआज थोड़ा ठहर जाओ। गहरी साँस लो, छाँव में बैठो, और याद रखो कि शांत और धीमी बढ़त भी उतनी ही अनमोल होती है।",
      signoff: "— बरगद के वृक्ष का संदेश",
    },
  },
  {
    id: "maple",
    icon: "🍁",
    color: "#e07e4a",
    pos: { x: 472, y: 98 },
    en: {
      leafName: "Autumn Maple Leaf",
      title: "Letting Go Feeds Tomorrow",
      message: "Dear Human,\n\nEvery season asks me to release the very leaves I spent all summer growing. I fall lightly to the forest floor—not as an ending, but so my colors return warmth and nourishment to the roots beneath.\n\nRelease what weighs heavy on your shoulders. Even falling can prepare new springs.",
      signoff: "— Carried down by the Autumn Maple",
    },
    hi: {
      leafName: "पतझड़ की मेपल पत्ती",
      title: "छोड़ देना नए कल को पोषण देता है",
      message: "प्रिय इंसान,\n\nहर मौसम मुझे उन पत्तों को छोड़ने को कहता है जिन्हें मैंने पूरी गर्मी सँवारा। मैं मिट्टी पर इसलिए नहीं गिरती कि सब समाप्त हो गया—बल्कि इसलिए कि मेरी नमी और रंग अगली वसंत की जड़ों को जीवन दे सकें।\n\nजो बोझ भारी लगे उसे धीरे से जाने दो। कभी-कभी गिरना भी नई शुरुआत का रास्ता होता है।",
      signoff: "— मेपल के पेड़ का संदेश",
    },
  },
  {
    id: "fern",
    icon: "🌿",
    color: "#52a384",
    pos: { x: 525, y: 128 },
    en: {
      leafName: "Forest Fern Frond",
      title: "Quiet Corners Grow Strongest",
      message: "Dear Human,\n\nI do not need spotlights or loud open fields. In mossy shade beside dripping stones, I uncurl one spiral at a time—patient, resilient, and grateful for every single drop of mist.\n\nProtect the quiet forests and clean streams around you; they keep the whole planet breathing gently.",
      signoff: "— Uncurled by the Woodland Fern",
    },
    hi: {
      leafName: "जंगली फ़र्न की पत्ती",
      title: "शांत कोनों में भी जीवन मज़बूत होता है",
      message: "प्रिय इंसान,\n\nमुझे शोर या तेज़ रोशनी की ज़रूरत नहीं होती। भीगे पत्थरों की छाँव में मैं हर सुबह एक नया पत्ता धीरे-धीरे खोलती हूँ—धैर्य और कोमलता के साथ।\n\nअपने आसपास के शांत जंगलों और साफ़ नदियों की रक्षा करो; वही इस पूरी धरती की साँस हैं।",
      signoff: "— जंगल की फ़र्न का संदेश",
    },
  },
  {
    id: "peepal",
    icon: "💛",
    color: "#e6c465",
    pos: { x: 356, y: 146 },
    en: {
      leafName: "Golden Peepal Leaf",
      title: "Every Breath Is a Shared Promise",
      message: "Dear Human,\n\nLong before cities rose around us, my heart-shaped leaves traded crisp oxygen for the wind you exhale. Whenever you step outside and hear my rustling canopy, know that you belong here—not above nature, but inside it.\n\nPlant a sapling, spare a river, and listen closely to the morning birds.",
      signoff: "— Rustled by the Sacred Peepal",
    },
    hi: {
      leafName: "पीपल की सुनहरी पत्ती",
      title: "हर साँस एक साझा वादा है",
      message: "प्रिय इंसान,\n\nशहरों के बसने से बहुत पहले से मेरी पत्तियाँ तुम्हारी छोड़ी हुई हवा को ताज़ी ऑक्सीजन में बदलती रही हैं। जब भी मेरी डालियों की सरसराहट सुनो, याद रखना कि तुम प्रकृति से ऊपर नहीं—उसी का एक हिस्सा हो।\n\nएक पौधा लगाओ, नदियों को बचाओ, और सुबह के पक्षियों की आवाज़ को मन से सुनो।",
      signoff: "— पीपल के वृक्ष का संदेश",
    },
  },
  {
    id: "cedar",
    icon: "🌲",
    color: "#4d918b",
    pos: { x: 568, y: 152 },
    en: {
      name: "Cedar Needle",
      leafName: "Mountain Cedar",
      title: "Stand Steady Through Cold Winds",
      message: "Dear Human,\n\nHigh on snowy ridges, winter tests every branch I hold. I bend just enough to let heavy frost slide free, keeping my green needles ready for the first warm ray of spring.\n\nHard seasons pass. Keep your spirit rooted, protect wild peaks, and stay gentle with every creature sharing this sky.",
      signoff: "— Sent on the wind by the Cedar",
    },
    hi: {
      leafName: "देवदार की टहनी",
      title: "ठंडी हवाओं में भी अडिग रहो",
      message: "प्रिय इंसान,\n\nऊँची बर्फ़ीली चोटियों पर सर्दी मेरी हर डाल की परीक्षा लेती है। मैं उतना ही झुकता हूँ कि बर्फ़ फिसल जाए, और अपनी हरी सुइयाँ वसंत की पहली किरण के लिए संभालकर रखता हूँ।\n\nकठिन मौसम गुज़र जाते हैं। अपना हौसला मज़बूत रखो और इस नीले आसमान के नीचे हर जीव के प्रति दयालु रहो।",
      signoff: "— पहाड़ी देवदार का संदेश",
    },
  },
];

function createLeafGraphic(color) {
  return svgEl("svg", { viewBox: "0 0 60 60", width: 52, height: 52, "aria-hidden": "true" }, [
    svgEl("path", {
      d: "M 30 6 C 48 16, 52 38, 30 54 C 8 38, 12 16, 30 6 Z",
      fill: color,
      stroke: "rgba(255,244,210,0.65)",
      "stroke-width": 1.6,
    }),
    svgEl("path", { d: "M 30 12 L 30 52", stroke: "rgba(20,40,26,0.42)", "stroke-width": 1.6 }),
    svgEl("path", { d: "M 30 24 L 40 19 M 30 33 L 43 29 M 30 24 L 20 19 M 30 33 L 17 29", stroke: "rgba(20,40,26,0.3)", "stroke-width": 1.2 }),
  ]);
}

function buildForestSceneSvg(activeLeafId, onPickLeaf) {
  const svg = svgEl("svg", { class: "nn-forest-svg", viewBox: "0 0 760 400", preserveAspectRatio: "xMidYMid slice", "aria-hidden": "true" });

  // Distant misty hills
  svg.append(
    svgEl("path", { d: "M 0 300 Q 190 215 410 278 T 760 265 L 760 400 L 0 400 Z", fill: "rgba(18, 42, 46, 0.55)" }),
    svgEl("path", { d: "M 0 330 Q 240 272 480 322 T 760 310 L 760 400 L 0 400 Z", fill: "rgba(14, 34, 28, 0.85)" }),
    // Ancient tree trunk on left
    svgEl("path", {
      d: "M 74 400 C 86 300, 92 180, 128 0 L 210 0 C 174 165, 166 285, 198 400 Z",
      fill: "#261c17",
    }),
    // Mossy forest floor
    svgEl("path", { d: "M 0 342 Q 210 326 420 344 T 760 336 L 760 400 L 0 400 Z", fill: "#1f3a26" }),
    svgEl("ellipse", { cx: 365, cy: 356, rx: 140, ry: 12, fill: "rgba(9, 20, 14, 0.45)" }),
  );

  // Swaying spreading branch & clickable hanging leaves
  const branchGroup = svgEl("g", { class: "nn-branch-group" }, [
    svgEl("path", {
      d: "M 142 150 Q 290 78 465 92 Q 555 98 635 138",
      stroke: "#2d211b",
      "stroke-width": 18,
      "stroke-linecap": "round",
      fill: "none",
    }),
    svgEl("path", {
      d: "M 272 102 Q 360 132 430 144",
      stroke: "#342720",
      "stroke-width": 8,
      "stroke-linecap": "round",
      fill: "none",
    }),
    svgEl("path", {
      d: "M 412 92 Q 495 48 585 68",
      stroke: "#342720",
      "stroke-width": 7,
      "stroke-linecap": "round",
      fill: "none",
    }),
    // Soft canopy silhouette puffs
    svgEl("ellipse", { cx: 340, cy: 62, rx: 130, ry: 48, fill: "rgba(38, 86, 56, 0.5)" }),
    svgEl("ellipse", { cx: 495, cy: 58, rx: 145, ry: 52, fill: "rgba(44, 96, 62, 0.45)" }),
    svgEl("ellipse", { cx: 615, cy: 96, rx: 105, ry: 44, fill: "rgba(32, 74, 50, 0.48)" }),
  ]);

  NATURE_LEAF_NOTES.forEach((leaf) => {
    const g = svgEl("g", {
      class: `nn-tree-leaf${activeLeafId === leaf.id ? " is-active-source" : ""}`,
      transform: `translate(${leaf.pos.x}, ${leaf.pos.y})`,
      tabindex: "0",
      role: "button",
      "aria-label": leaf.en.leafName,
    }, [
      svgEl("line", { x1: 0, y1: -18, x2: 0, y2: 2, stroke: "#3c2f24", "stroke-width": 2 }),
      svgEl("path", {
        d: "M 0 0 C 16 10, 18 28, 0 42 C -18 28, -16 10, 0 0 Z",
        fill: leaf.color,
        stroke: "rgba(255, 244, 210, 0.72)",
        "stroke-width": 1.4,
      }),
      svgEl("line", { x1: 0, y1: 6, x2: 0, y2: 38, stroke: "rgba(20,38,24,0.38)", "stroke-width": 1.1 }),
    ]);
    g.addEventListener("click", (ev) => {
      ev.stopPropagation();
      onPickLeaf(leaf.id);
    });
    g.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        ev.stopPropagation();
        onPickLeaf(leaf.id);
      }
    });
    branchGroup.append(g);
  });

  svg.append(branchGroup);
  return svg;
}

export function cancelNatureFieldNotes(websiteKey) {
  const st = noteStates.get(websiteKey);
  if (!st) return;
  st.timers.forEach((id) => clearTimeout(id));
  st.timers = [];
}

export function initNatureFieldNotes({ websiteKey = "nature", mount, natureConfig = null }) {
  if (!mount) return;
  cancelNatureFieldNotes(websiteKey);

  const customLeaves = Array.isArray(natureConfig?.leafNotes) && natureConfig.leafNotes.length
    ? natureConfig.leafNotes.map((l, idx) => ({
        id: l.id || `custom-leaf-${idx + 1}`,
        icon: l.icon || "🍃",
        color: l.color || "#69b078",
        pos: NATURE_LEAF_NOTES[idx % NATURE_LEAF_NOTES.length].pos,
        en: {
          leafName: l.leafName || `Custom Leaf ${idx + 1}`,
          title: l.title || "Note from Nature",
          message: l.message || "",
          signoff: l.signoff || "— From the Woods",
        },
        hi: {
          leafName: l.leafName || `विशेष पत्ती ${idx + 1}`,
          title: l.title || "प्रकृति का संदेश",
          message: l.message || "",
          signoff: l.signoff || "— प्रकृति की ओर से",
        },
      }))
    : [];
  const activeLeafList = customLeaves.length ? customLeaves : NATURE_LEAF_NOTES;

  let state = noteStates.get(websiteKey);
  if (!state) {
    state = {
      sky: "golden", // dawn | golden | night
      phase: "idle", // idle | detaching | falling | landed | reading
      activeLeafId: activeLeafList[0].id,
      readSet: readProgress(),
      copied: false,
      timers: [],
    };
    noteStates.set(websiteKey, state);
  }

  function clearTimers() {
    state.timers.forEach((id) => clearTimeout(id));
    state.timers = [];
  }

  function triggerLeafFall(leafId = null) {
    clearTimers();
    const targetId = leafId || state.activeLeafId;
    state.activeLeafId = targetId;
    state.copied = false;

    const prefersReduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      state.phase = "reading";
      state.readSet.add(targetId);
      saveProgress(state.readSet);
      render();
      return;
    }

    state.phase = "detaching";
    playSoftChime();
    render();

    state.timers.push(setTimeout(() => {
      state.phase = "falling";
      render();
    }, 620));

    state.timers.push(setTimeout(() => {
      state.phase = "landed";
      playSoftChime();
      render();
    }, 2800));

    state.timers.push(setTimeout(() => {
      state.phase = "reading";
      state.readSet.add(targetId);
      saveProgress(state.readSet);
      render();
    }, 3550));
  }

  function spawnAmbientLeaf(stage, xPct = null) {
    const palette = ["#69b078", "#e07e4a", "#e6c465", "#52a384"];
    const color = palette[Math.floor(Math.random() * palette.length)];
    const leaf = el("span", {
      className: "nn-ambient-leaf",
      style: `left:${xPct ?? (18 + Math.random() * 68)}%; top:${8 + Math.random() * 24}%; --dx:${Math.round((Math.random() - 0.5) * 160)}px;`,
    }, [createLeafGraphic(color)]);
    stage.append(leaf);
    setTimeout(() => leaf.remove(), 4900);
  }

  function render() {
    const isHi = getLanguage() === "hi";
    const loc = isHi ? "hi" : "en";
    const leaf = activeLeafList.find((l) => l.id === state.activeLeafId) || activeLeafList[0];
    const copy = leaf[loc];
    const muted = isSfxMuted();

    const shell = el("div", { className: "nature-notes-shell" });

    // Toolbar: Sky + Wind Gust + Sound
    const stageRef = { el: null };
    const toolbar = el("div", { className: "nature-toolbar" }, [
      el("div", { className: "nature-pill-group", role: "group", "aria-label": isHi ? "आकाश की रोशनी" : "Sky mode" }, [
        ...[["dawn", isHi ? "भोर" : "Dawn"], ["golden", isHi ? "सुनहरी शाम" : "Golden Hour"], ["night", isHi ? "तारों भरी रात" : "Starlit"]].map(([id, label]) =>
          el("button", {
            type: "button",
            className: `nature-pill-btn${state.sky === id ? " is-active" : ""}`,
            textContent: label,
            onClick: () => { state.sky = id; render(); },
          }),
        ),
      ]),
      el("div", { className: "nature-pill-group" }, [
        el("button", {
          type: "button",
          className: "nature-pill-btn",
          id: "nn-gust-btn",
          textContent: isHi ? "🍃 हवा का झोंका" : "🍃 Wind Gust",
          onClick: () => {
            if (!stageRef.el) return;
            stageRef.el.classList.remove("is-gusting");
            void stageRef.el.offsetWidth;
            stageRef.el.classList.add("is-gusting");
            for (let i = 0; i < 6; i += 1) {
              setTimeout(() => spawnAmbientLeaf(stageRef.el), i * 140);
            }
          },
        }),
        el("button", {
          type: "button",
          className: "nature-pill-btn",
          textContent: muted ? (isHi ? "आवाज़: बंद" : "Sound: Off") : (isHi ? "आवाज़: चालू" : "Sound: On"),
          onClick: () => { setSfxMuted(!isSfxMuted()); render(); },
        }),
      ]),
    ]);

    const statusText = {
      idle: isHi ? "पेड़ पर किसी भी पत्ती को चुनें या नीचे 'पत्ती गिराएँ' दबाएँ" : "Tap any glowing leaf on the tree or press 'Let a leaf fall'",
      detaching: isHi ? "हवा के हल्के झोंके से पत्ती डाल से अलग हो रही है…" : "A gentle breeze loosens the leaf from its branch…",
      falling: isHi ? "पत्ती धीरे-धीरे लहराते हुए धरती की ओर उतर रही है…" : "The leaf drifts softly down toward the mossy ground…",
      landed: isHi ? "पत्ती ज़मीन पर ठहर गई — प्रकृति का संदेश खुल रहा है…" : "Landed on the mossy floor — unveiling nature's note…",
      reading: isHi ? `पढ़ा जा रहा है: ${copy.leafName} (${state.readSet.size}/${activeLeafList.length})` : `Reading: ${copy.leafName} (${state.readSet.size}/${activeLeafList.length})`,
    }[state.phase];

    const stage = el("div", {
      className: "nn-stage",
      id: "nn-forest-stage",
      "data-sky": state.sky,
      "data-phase": state.phase,
    });
    stageRef.el = stage;

    // Click sky anywhere to release a drifting ambient leaf
    stage.addEventListener("click", (ev) => {
      if (ev.target.closest("button")) return;
      const rect = stage.getBoundingClientRect();
      const xPct = Math.max(8, Math.min(92, ((ev.clientX - rect.left) / rect.width) * 100));
      spawnAmbientLeaf(stage, xPct);
    });

    // Fireflies for starlit mode
    for (let i = 0; i < 10; i += 1) {
      stage.append(el("span", {
        className: "nn-firefly",
        style: `left:${12 + i * 8}%; top:${18 + (i % 4) * 18}%; --dur:${3.2 + (i % 3) * 0.9}s; --delay:-${i * 0.6}s;`,
      }));
    }

    const actor = el("div", { className: "nn-falling-leaf-actor", "aria-hidden": "true" }, [
      createLeafGraphic(leaf.color),
    ]);
    const ripple = el("div", { className: "nn-ground-ripple", "aria-hidden": "true" });

    const hud = el("div", { className: "nn-stage-hud" }, [
      el("p", { className: "nn-phase-status", id: "nn-phase-status", "aria-live": "polite", textContent: statusText }),
      el("div", { className: "nature-pill-group" }, [
        el("button", {
          type: "button",
          id: "nn-drop-leaf-btn",
          className: "nature-pill-btn is-active",
          textContent: state.phase === "reading"
            ? (isHi ? "दूसरी पत्ती गिराएँ" : "Let another leaf fall")
            : (isHi ? "पत्ती गिराएँ" : "Let a leaf fall"),
          onClick: () => {
            if (state.phase === "reading") {
              const idx = activeLeafList.findIndex((l) => l.id === state.activeLeafId);
              const nextLeaf = activeLeafList[(idx + 1) % activeLeafList.length];
              triggerLeafFall(nextLeaf.id);
            } else {
              triggerLeafFall(state.activeLeafId);
            }
          },
        }),
      ]),
    ]);

    stage.append(
      buildForestSceneSvg(state.phase === "idle" ? "" : state.activeLeafId, (pickedId) => triggerLeafFall(pickedId)),
      ripple,
      actor,
      hud,
    );

    // Leaf Journal Selector Shelf
    const shelf = el("div", { className: "nn-leaf-shelf" },
      activeLeafList.map((item) =>
        el("button", {
          type: "button",
          className: `nn-leaf-chip${item.id === state.activeLeafId ? " is-active" : ""}${state.readSet.has(item.id) ? " is-read" : ""}`,
          onClick: () => triggerLeafFall(item.id),
        }, [
          el("span", { textContent: item.icon }),
          el("span", { textContent: item[loc].leafName }),
        ]),
      ),
    );

    shell.append(toolbar, stage);

    // Unfolded Leaf Note Card (appears once leaf lands on the ground!)
    if (state.phase === "reading") {
      const noteCard = el("article", { className: "nn-leaf-note-card", id: "nn-leaf-note-card" }, [
        el("div", { className: "nn-leaf-note-head" }, [
          el("span", { className: "nn-leaf-note-badge", textContent: `${leaf.icon} ${copy.leafName}` }),
          el("span", { className: "nn-leaf-note-badge", textContent: isHi ? "प्रकृति की ओर से संदेश" : "From Nature to Humans" }),
        ]),
        el("h2", { className: "nn-leaf-note-title", textContent: copy.title }),
        el("p", { className: "nn-leaf-note-body", textContent: copy.message }),
        el("p", { className: "nn-leaf-note-signoff", textContent: copy.signoff }),
        el("div", { className: "nn-leaf-note-actions" }, [
          el("button", {
            type: "button",
            className: "nature-pill-btn is-active",
            textContent: isHi ? "फ़िर से पत्ती गिरते देखें" : "Replay fall animation",
            onClick: () => triggerLeafFall(leaf.id),
          }),
          el("button", {
            type: "button",
            className: "nature-pill-btn",
            textContent: state.copied ? (isHi ? "कॉपी हो गया!" : "Copied!") : (isHi ? "संदेश कॉपी करें" : "Copy note"),
            onClick: async () => {
              const text = `${copy.title}\n\n${copy.message}\n\n${copy.signoff}`;
              try {
                await navigator.clipboard?.writeText(text);
                state.copied = true;
                render();
                setTimeout(() => { state.copied = false; render(); }, 1800);
              } catch {
                // Ignore clipboard denial
              }
            },
          }),
        ]),
      ]);
      shell.append(noteCard);
    }

    shell.append(shelf);
    mount.replaceChildren(shell);
  }

  render();
}
