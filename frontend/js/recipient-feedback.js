/**
 * Recipient Feedback — Lightweight Reactions & Short Private Reply
 * - Appears tastefully at the bottom of published websites (no account required).
 * - Never displays private replies publicly.
 * - Zero fingerprinting, zero raw IP collection, safe duplicate-submit protection.
 */
import { getApiBase } from "./api-base.js";
import { getLanguage } from "./i18n.js";

const REACTIONS = [
  { key: "love", emoji: "❤️", en: "Love", hi: "प्यार" },
  { key: "touched", emoji: "🥹", en: "Touched", hi: "दिल को छू गया" },
  { key: "beautiful", emoji: "🌸", en: "Beautiful", hi: "ख़ूबसूरत" },
  { key: "hugs", emoji: "🫶", en: "Hugs", hi: "गले लगो" },
  { key: "magical", emoji: "✨", en: "Magical", hi: "जादुई" },
];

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

let cachedPublicCsrf = "";

async function getPublicCsrfToken(apiBase, { forceRefresh = false } = {}) {
  if (cachedPublicCsrf && !forceRefresh) return cachedPublicCsrf;
  const res = await fetch(`${apiBase}/api/auth/csrf`, { credentials: "include" });
  if (!res.ok) return "";
  const data = await res.json().catch(() => null);
  cachedPublicCsrf = data?.csrfToken || "";
  return cachedPublicCsrf;
}

async function postPublicWithCsrf(apiBase, path, body) {
  let token = await getPublicCsrfToken(apiBase);
  const send = (csrfToken) => fetch(`${apiBase}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
    },
    credentials: "include",
    body: JSON.stringify(body),
  });
  let res = await send(token);
  if (res.status === 403) {
    token = await getPublicCsrfToken(apiBase, { forceRefresh: true });
    if (token) res = await send(token);
  }
  return res;
}

export async function recordPublicInsightEvent({ slug, eventType, pageId = null }) {
  if (!slug || !eventType) return;
  try {
    const apiBase = getApiBase();
    await postPublicWithCsrf(
      apiBase,
      `/api/public/websites/${encodeURIComponent(slug)}/events`,
      { eventType, pageId },
    );
  } catch {
    // Analytics must never interrupt the recipient experience.
  }
}

export function mountRecipientFeedback({ mount, slug, insightsConfig = {} }) {
  if (!mount || !slug) return;
  const reactionsEnabled = insightsConfig?.reactionsEnabled !== false;
  const repliesEnabled = insightsConfig?.repliesEnabled !== false;
  if (!reactionsEnabled && !repliesEnabled) {
    mount.hidden = true;
    mount.replaceChildren();
    return;
  }

  const isHi = getLanguage() === "hi";
  const apiBase = getApiBase();
  const section = el("section", {
    className: "olw-recipient-feedback",
    id: "recipient-feedback-section",
    "aria-label": isHi ? "प्रतिक्रिया और निजी संदेश" : "Reactions and private reply",
  });

  if (reactionsEnabled) {
    const statusEl = el("small", { className: "olw-rf-status", "aria-live": "polite" });
    const btnRow = el("div", { className: "olw-rf-reactions" });
    let pendingReaction = false;

    REACTIONS.forEach((item) => {
      const btn = el("button", {
        type: "button",
        className: "olw-rf-reaction-btn",
        "data-reaction": item.key,
        "aria-label": isHi ? item.hi : item.en,
        textContent: `${item.emoji} ${isHi ? item.hi : item.en}`,
      });
      btn.addEventListener("click", async () => {
        if (pendingReaction) return;
        pendingReaction = true;
        btn.disabled = true;
        statusEl.textContent = isHi ? "भेज रहे हैं…" : "Sending…";
        try {
          const res = await postPublicWithCsrf(
            apiBase,
            `/api/public/websites/${encodeURIComponent(slug)}/reactions`,
            { reaction: item.key },
          );
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          btn.classList.add("is-sent");
          statusEl.textContent = isHi ? "आपकी प्रतिक्रिया सहेज ली गई।" : "Your reaction was sent privately.";
        } catch {
          statusEl.textContent = isHi ? "अभी प्रतिक्रिया नहीं भेजी जा सकी।" : "Could not send reaction right now.";
          btn.disabled = false;
        } finally {
          pendingReaction = false;
        }
      });
      btnRow.append(btn);
    });

    section.append(
      el("h3", { className: "olw-rf-title", textContent: isHi ? "यह कैसा लगा?" : "Leave a little reaction" }),
      btnRow,
      statusEl,
    );
  }

  if (repliesEnabled) {
    const nameInput = el("input", {
      type: "text",
      id: "olw-rf-name",
      maxlength: "80",
      placeholder: isHi ? "आपका नाम (वैकल्पिक)" : "Your name (optional)",
      className: "olw-rf-input",
    });
    const msgInput = el("textarea", {
      id: "olw-rf-message",
      rows: "3",
      maxlength: "600",
      required: "required",
      placeholder: isHi ? "निर्माता के लिए एक छोटा निजी संदेश लिखें…" : "Write a short private note for the creator…",
      className: "olw-rf-textarea",
    });
    const replyStatus = el("small", { className: "olw-rf-status", id: "olw-rf-reply-status", "aria-live": "polite" });
    const submitBtn = el("button", {
      type: "submit",
      id: "olw-rf-submit",
      className: "entry-button olw-rf-submit",
      textContent: isHi ? "निजी संदेश भेजें" : "Send private reply",
    });

    const form = el("form", { className: "olw-rf-form" }, [
      el("p", {
        className: "olw-rf-privacy",
        textContent: isHi
          ? "यह संदेश केवल इस वेबसाइट के निर्माता को निजी रूप से दिखाई देगा।"
          : "Private note — only the creator of this website can read your reply.",
      }),
      nameInput,
      msgInput,
      el("div", { className: "olw-rf-actions" }, [submitBtn, replyStatus]),
    ]);

    let sending = false;
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      if (sending) return;
      const message = msgInput.value.trim();
      if (!message) {
        replyStatus.textContent = isHi ? "कृपया संदेश लिखें।" : "Please write a message first.";
        return;
      }
      sending = true;
      submitBtn.disabled = true;
      replyStatus.textContent = isHi ? "भेज रहे हैं…" : "Sending…";
      try {
        const res = await postPublicWithCsrf(
          apiBase,
          `/api/public/websites/${encodeURIComponent(slug)}/replies`,
          { senderName: nameInput.value.trim(), message },
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        msgInput.value = "";
        nameInput.value = "";
        replyStatus.textContent = isHi ? "संदेश निजी रूप से भेज दिया गया ❤️" : "Reply delivered privately ❤️";
      } catch {
        replyStatus.textContent = isHi ? "अभी संदेश नहीं भेजा जा सका। कृपया फिर प्रयास करें।" : "Could not send your reply right now. Please try again.";
      } finally {
        sending = false;
        submitBtn.disabled = false;
      }
    });

    section.append(form);
  }

  mount.hidden = false;
  mount.replaceChildren(section);
}
