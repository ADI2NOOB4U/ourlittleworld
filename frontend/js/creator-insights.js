/**
 * Creator Insights Modal — Private per-website engagement & reply inbox.
 * Owner-only via authenticated /api/websites/:id/insights.
 */
import { getLanguage } from "./i18n.js";

const REACTION_META = [
  ["love", "❤️", "Love", "प्यार"],
  ["touched", "🥹", "Touched", "दिल को छू गया"],
  ["beautiful", "🌸", "Beautiful", "ख़ूबसूरत"],
  ["hugs", "🫶", "Hugs", "गले लगो"],
  ["magical", "✨", "Magical", "जादुई"],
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

export async function openCreatorInsightsDialog({ website, apiRequest }) {
  const isHi = getLanguage() === "hi";
  const dialog = el("dialog", { className: "website-delete-dialog olw-insights-dialog", id: "olw-insights-dialog" });
  const header = el("div", { className: "olw-insights-head" }, [
    el("h2", { textContent: isHi ? `इनसाइट्स: ${website.title || "वेबसाइट"}` : `Insights: ${website.title || "Website"}` }),
    el("button", {
      type: "button",
      className: "editor-reset",
      textContent: isHi ? "बंद करें" : "Close",
      onClick: () => dialog.close(),
    }),
  ]);
  const body = el("div", { className: "olw-insights-body" }, [
    el("p", { textContent: isHi ? "आँकड़े लोड हो रहे हैं…" : "Loading private insights…" }),
  ]);

  dialog.append(header, body);
  dialog.addEventListener("close", () => dialog.remove());
  document.body.append(dialog);
  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.setAttribute("open", "");

  try {
    const data = await apiRequest(`/api/websites/${encodeURIComponent(website.id)}/insights`);
    const info = data?.insights || {};

    const statsGrid = el("div", { className: "olw-insights-stats" }, [
      el("div", { className: "olw-stat-card" }, [el("strong", { textContent: String(info.visits || 0) }), el("small", { textContent: isHi ? "विज़िट" : "Opened" })]),
      el("div", { className: "olw-stat-card" }, [el("strong", { textContent: String(info.unlocks || 0) }), el("small", { textContent: isHi ? "अनलॉक" : "Unlocked" })]),
      el("div", { className: "olw-stat-card" }, [el("strong", { textContent: String(info.interactions || 0) }), el("small", { textContent: isHi ? "इंटरैक्शन" : "Interactions" })]),
      el("div", { className: "olw-stat-card" }, [el("strong", { textContent: String(info.audioStarted || 0) }), el("small", { textContent: isHi ? "ऑडियो शुरू" : "Audio started" })]),
      el("div", { className: "olw-stat-card" }, [el("strong", { textContent: String(info.totalReactions || 0) }), el("small", { textContent: isHi ? "प्रतिक्रियाएँ" : "Reactions" })]),
    ]);

    const reactionRow = el("div", { className: "olw-insights-reactions" },
      REACTION_META.map(([key, emoji, enLbl, hiLbl]) =>
        el("span", { className: "olw-reaction-chip", textContent: `${emoji} ${isHi ? hiLbl : enLbl}: ${info.reactions?.[key] || 0}` }),
      ),
    );

    const repliesWrap = el("div", { className: "olw-insights-replies" }, [
      el("h3", { textContent: isHi ? `निजी संदेश (${(info.replies || []).length})` : `Private replies (${(info.replies || []).length})` }),
    ]);

    const replies = Array.isArray(info.replies) ? info.replies : [];
    if (!replies.length) {
      repliesWrap.append(el("p", {
        className: "field-hint",
        textContent: isHi ? "अभी कोई निजी संदेश नहीं आया है।" : "No private replies yet.",
      }));
    } else {
      replies.forEach((rep) => {
        const card = el("article", { className: "olw-reply-card", "data-reply-id": rep.id });
        const delBtn = el("button", {
          type: "button",
          className: "mini-btn is-danger",
          textContent: isHi ? "मिटाएँ" : "Delete",
          onClick: async () => {
            delBtn.disabled = true;
            try {
              await apiRequest(`/api/websites/${encodeURIComponent(website.id)}/replies/${encodeURIComponent(rep.id)}`, { method: "DELETE" });
              card.remove();
            } catch {
              delBtn.disabled = false;
            }
          },
        });
        card.append(
          el("div", { className: "olw-reply-head" }, [
            el("strong", { textContent: rep.senderName || (isHi ? "अनाम" : "Anonymous") }),
            el("small", { textContent: rep.createdAt ? new Date(rep.createdAt).toLocaleString() : "" }),
            delBtn,
          ]),
          el("p", { textContent: rep.message }),
        );
        repliesWrap.append(card);
      });
    }

    body.replaceChildren(
      el("p", {
        className: "field-hint",
        textContent: isHi ? "हम कोई IP पता या ट्रैकिंग डेटा संग्रहीत नहीं करते।" : "Privacy-first: zero raw IP addresses, fingerprinting, or third-party trackers.",
      }),
      statsGrid,
      reactionRow,
      repliesWrap,
    );
  } catch (err) {
    const isPending = err?.code === "MIGRATION_PENDING" || err?.status === 503;
    body.replaceChildren(
      el("p", {
        className: "field-hint",
        textContent: isPending
          ? (isHi ? "इनसाइट्स डेटाबेस माइग्रेशन 018 अभी बाकी है।" : "Insights require database migration 018 to be applied first.")
          : (err?.message || (isHi ? "आँकड़े लोड नहीं हो सके।" : "Could not load insights right now.")),
      }),
    );
  }
}
