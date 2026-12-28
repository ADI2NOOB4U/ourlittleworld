/**
 * First-visit Cookie Consent Popup (essential cookies only).
 * - Server-verified via /api/consent/cookies (HttpOnly olw_consent cookie + DB record).
 * - Zero optional analytics cookies claimed or loaded.
 * - Zero age verification or DOB prompts.
 */
import { getApiBase } from "./api-base.js";

export const CONSENT_POLICY_VERSION = "2026-12-28";
const LOCAL_MIRROR_KEY = "olw:cookie-consent-version";
const API_BASE = getApiBase();

function createEl(tag, attrs = {}, children = []) {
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

async function fetchConsentStatus() {
  try {
    const res = await fetch(`${API_BASE}/api/consent/cookies`, { credentials: "include" });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function initCookieConsent() {
  if (typeof document === "undefined") return;

  const status = await fetchConsentStatus();
  let activeVersion = status?.policyVersion || CONSENT_POLICY_VERSION;
  const serverConsented = status?.consented === true;

  let backdrop = null;

  function removePopup() {
    if (backdrop) {
      backdrop.remove();
      backdrop = null;
    }
  }

  function renderExitScreen() {
    if (!backdrop) return;
    const dialog = backdrop.querySelector(".cc-dialog");
    if (!dialog) return;
    dialog.replaceChildren(
      createEl("h2", { id: "cc-heading", textContent: "You’re always welcome back" }),
      createEl("p", {
        textContent: "Essential cookies were not accepted, so entry to Our Little World is paused. No consent was recorded.",
      }),
      createEl("p", {
        textContent: "You can close this tab or review the policy below if you change your mind.",
      }),
      createEl("p", {}, [
        createEl("a", { className: "cc-link", href: "/cookies.html", textContent: "Read Cookie Policy" }),
      ]),
      createEl("div", { className: "cc-actions" }, [
        createEl("button", {
          type: "button",
          className: "cc-btn cc-btn-primary",
          textContent: "Review choices",
          onClick: () => openPopup({ force: true }),
        }),
      ]),
    );
  }

  function openPopup({ force = false } = {}) {
    if (backdrop && !force) return;
    removePopup();

    const heading = createEl("h2", { id: "cc-heading", textContent: "Welcome to Our Little World ❤️" });
    const statusEl = createEl("p", {
      id: "cc-status",
      className: "cc-status",
      role: "status",
      "aria-live": "polite",
      hidden: true,
    });
    const allowBtn = createEl("button", {
      type: "button",
      className: "cc-btn cc-btn-primary",
      textContent: "Allow and Continue",
      onClick: async () => {
        allowBtn.disabled = true;
        statusEl.hidden = true;
        statusEl.textContent = "";
        try {
          const res = await fetch(`${API_BASE}/api/consent/cookies`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ policyVersion: activeVersion }),
          });
          if (!res.ok) {
            const errBody = await res.json().catch(() => ({}));
            if (errBody?.policyVersion) activeVersion = errBody.policyVersion;
            const err = new Error(errBody?.message || "Consent request failed");
            err.code = errBody?.error || "";
            throw err;
          }
          try { window.localStorage.setItem(LOCAL_MIRROR_KEY, activeVersion); } catch {}
          removePopup();
        } catch (err) {
          statusEl.textContent = err?.code === "POLICY_VERSION_MISMATCH"
            ? "Our cookie policy was just updated. Please review and click Allow and Continue again."
            : (err?.message || "Could not save your choice. Please try again.");
          statusEl.hidden = false;
          allowBtn.disabled = false;
        }
      },
    });

    const cancelBtn = createEl("button", {
      type: "button",
      className: "cc-btn",
      textContent: "Cancel and Exit",
      onClick: () => {
        try { window.localStorage.removeItem(LOCAL_MIRROR_KEY); } catch {}
        renderExitScreen();
      },
    });

    const dialog = createEl("div", {
      className: "cc-dialog",
      role: "dialog",
      "aria-modal": "true",
      "aria-labelledby": "cc-heading",
    }, [
      heading,
      createEl("p", {
        textContent: "We use strictly essential first-party cookies required for login sessions, CSRF protection, and locked-media security. We do not use optional advertising or tracking cookies.",
      }),
      createEl("ul", { className: "cc-list" }, [
        createEl("li", { textContent: "olw_session — keeps you signed in (opaque Redis ID, 14 days)." }),
        createEl("li", { textContent: "olw_csrf — protects forms against CSRF attacks (2 hours)." }),
        createEl("li", { textContent: "olw_wu_<id> — authorizes locked website media after unlock (6 hours)." }),
        createEl("li", { textContent: "olw_consent — records this consent version and timestamp (1 year)." }),
      ]),
      createEl("p", {}, [
        "Learn more in our ",
        createEl("a", { className: "cc-link", href: "/cookies.html", textContent: "Cookie Policy" }),
        ".",
      ]),
      statusEl,
      createEl("div", { className: "cc-actions" }, [allowBtn, cancelBtn]),
    ]);

    backdrop = createEl("div", { className: "cc-backdrop", id: "cookie-consent-backdrop" }, [dialog]);
    document.body.append(backdrop);
    allowBtn.focus();
  }

  // Footer Cookie Preferences button hook
  document.addEventListener("click", (ev) => {
    const trigger = ev.target?.closest?.("[data-open-cookie-prefs]");
    if (!trigger) return;
    ev.preventDefault();
    openPopup({ force: true });
  });

  if (!serverConsented) {
    openPopup();
  }
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => { void initCookieConsent(); });
  } else {
    void initCookieConsent();
  }
}
