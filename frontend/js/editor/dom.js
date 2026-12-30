/**
 * Shared Creator Studio DOM builders and navigation constants.
 * Extracted from editor.js as the first step of incremental modularization.
 */

export const clone = (value) => JSON.parse(JSON.stringify(value));

export const makeId = (prefix) => (
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? `${prefix}-${crypto.randomUUID().slice(0, 8)}`
    : `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
);

export const EDITOR_GROUPS = [
  {
    label: "General",
    items: [
      { id: "identity", label: "Identity" },
      { id: "home", label: "Home" },
      { id: "story", label: "Our Story" },
      { id: "memories", label: "Memories" },
      { id: "music", label: "Music" },
      { id: "voice-notes", label: "Voice Notes" },
      { id: "letter", label: "Love Letter" },
    ],
  },
  {
    label: "Personalization",
    items: [
      { id: "dates", label: "Special Dates" },
      { id: "appearance", label: "Appearance" },
      { id: "animations", label: "Animation Studio" },
    ],
  },
  {
    label: "Interactive",
    items: [
      { id: "games", label: "Games" },
      { id: "surprises", label: "Surprises" },
      { id: "just-us", label: "Just Us" },
      { id: "bonus-corner", label: "Bonus Corner" },
    ],
  },
  {
    label: "Settings",
    items: [
      { id: "privacy", label: "Privacy" },
      { id: "settings", label: "Website" },
    ],
  },
];

export const EDITOR_GROUP_KEYS = {
  General: "general",
  Personalization: "personalization",
  Interactive: "interactive",
  Settings: "settings",
};

export const EDITOR_TAB_KEYS = {
  identity: "identity",
  home: "home",
  story: "story",
  memories: "memories",
  music: "music",
  "voice-notes": "voiceNotes",
  letter: "letter",
  dates: "dates",
  appearance: "appearance",
  animations: "animations",
  games: "games",
  surprises: "surprises",
  "just-us": "justUs",
  "bonus-corner": "bonusCorner",
  privacy: "privacy",
  settings: "settings",
};

export function el(tag, attrs = {}, children = []) {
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

export function makeField(labelText, inputEl, hint = "") {
  const wrap = el("div", { className: "form-field" });
  const label = el("label", { textContent: labelText });
  if (inputEl.id) label.setAttribute("for", inputEl.id);
  wrap.append(label, inputEl);
  if (hint) wrap.append(el("small", { className: "field-hint", textContent: hint }));
  return wrap;
}

export function makeTextInput(id, value, placeholder = "", onInput = null) {
  const input = el("input", { id, type: "text", placeholder });
  input.value = value ?? "";
  if (onInput) input.addEventListener("input", () => onInput(input.value));
  return input;
}

export function makeDateInput(id, value, onChange = null) {
  const input = el("input", { id, type: "date" });
  input.value = value ?? "";
  if (onChange) input.addEventListener("change", () => onChange(input.value));
  return input;
}

export function makeTextarea(id, value, rows = 3, placeholder = "", onInput = null) {
  const ta = el("textarea", { id, rows, placeholder });
  ta.value = value ?? "";
  if (onInput) ta.addEventListener("input", () => onInput(ta.value));
  return ta;
}

export function makeCheckbox(labelText, checked, onChange) {
  const input = el("input", { type: "checkbox" });
  input.checked = Boolean(checked);
  input.addEventListener("change", () => onChange(input.checked));
  return el("label", { className: "editor-check" }, [input, document.createTextNode(` ${labelText}`)]);
}

export function makeEditorFolder(title, subtitle, children, { open = false } = {}) {
  const attrs = { className: "studio-folder" };
  if (open) attrs.open = "open";
  const bodyChildren = (Array.isArray(children) ? children : [children]).filter(Boolean);
  return el("details", attrs, [
    el("summary", { className: "studio-folder-summary" }, [
      el("span", { className: "studio-folder-meta" }, [
        el("strong", { textContent: title }),
        subtitle ? el("small", { textContent: subtitle }) : null,
      ]),
      el("span", { className: "studio-folder-chevron", "aria-hidden": "true", textContent: "▾" }),
    ]),
    el("div", { className: "studio-folder-body" }, bodyChildren),
  ]);
}

export function moveItem(arr, index, delta) {
  const target = index + delta;
  if (target < 0 || target >= arr.length) return false;
  const [item] = arr.splice(index, 1);
  arr.splice(target, 0, item);
  return true;
}
