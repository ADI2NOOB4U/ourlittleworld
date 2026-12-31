/**
 * First-visit Cookie Consent Popup (essential cookies only).
 * - Server-verified via /api/consent/cookies (HttpOnly olw_consent cookie + DB record).
 * - Zero optional analytics cookies claimed or loaded.
 * - Zero age verification or DOB prompts.
 * - Fully localized in English and Hindi via i18n.js.
 */
import { getApiBase } from "./api-base.js";
import { t, onLanguageChange } from "./i18n.js";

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

export function isSharedRecipientView(search = typeof window !== "undefined" ? window.location.search : "") {
  if (!search) return false;
  const params = new URLSearchParams(search);
  if (params.get("mode") === "editor") return false;
  return Boolean(params.get("public") || params.get("w") || params.get("published") === "1");
}

export async function initCookieConsent() {
  if (typeof document === "undefined") return;
  if (isSharedRecipientView()) return;

  const status = await fetchConsentStatus();
  let activeVersion = status?.policyVersion || CONSENT_POLICY_VERSION;
  const serverConsented = status?.consented === true;

  let backdrop = null;
  let showingExit = false;

  function removePopup() {
    if (backdrop) {
      backdrop.remove();
      backdrop = null;
      showingExit = false;
    }
  }

  function renderExitScreen() {
    if (!backdrop) return;
    showingExit = true;
    const dialog = backdrop.querySelector(".cc-dialog");
    if (!dialog) return;
    dialog.replaceChildren(
      createEl("h2", { id: "cc-heading", textContent: t("cookie.exitHeading") }),
      createEl("p", { textContent: t("cookie.exitBody1") }),
      createEl("p", { textContent: t("cookie.exitBody2") }),
      createEl("p", {}, [
        createEl("a", { className: "cc-link", href: "/cookies.html", textContent: t("cookie.readPolicy") }),
      ]),
      createEl("div", { className: "cc-actions" }, [
        createEl("button", {
          type: "button",
          className: "cc-btn cc-btn-primary",
          textContent: t("cookie.reviewChoices"),
          onClick: () => openPopup({ force: true }),
        }),
      ]),
    );
  }

  function openPopup({ force = false } = {}) {
    if (backdrop && !force) return;
    removePopup();

    const heading = createEl("h2", { id: "cc-heading", textContent: t("cookie.heading") });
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
      textContent: t("cookie.allow"),
      onClick: async () => {
        allowBtn.disabled = true;
        allowBtn.setAttribute("aria-busy", "true");
        statusEl.hidden = true;
        statusEl.textContent = "";
        const slowTimer = window.setTimeout(() => {
          statusEl.textContent = t("auth.connectingServer");
          statusEl.hidden = false;
        }, 2200);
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
            err.status = res.status;
            throw err;
          }
          try { window.localStorage.setItem(LOCAL_MIRROR_KEY, activeVersion); } catch {}
          removePopup();
        } catch (err) {
          const errorKey = err?.code === "POLICY_VERSION_MISMATCH"
            ? "cookie.policyUpdated"
            : Number.isInteger(err?.status)
              ? (err.status >= 500 ? "errors.serviceUnavailable" : "cookie.saveError")
              : "errors.network";
          statusEl.textContent = t(errorKey);
          statusEl.hidden = false;
          allowBtn.disabled = false;
          allowBtn.removeAttribute("aria-busy");
        } finally {
          window.clearTimeout(slowTimer);
        }
      },
    });

    const cancelBtn = createEl("button", {
      type: "button",
      className: "cc-btn",
      textContent: t("cookie.cancel"),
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
      createEl("p", { textContent: t("cookie.intro") }),
      createEl("ul", { className: "cc-list" }, [
        createEl("li", { textContent: t("cookie.sessionDesc") }),
        createEl("li", { textContent: t("cookie.csrfDesc") }),
        createEl("li", { textContent: t("cookie.unlockDesc") }),
        createEl("li", { textContent: t("cookie.consentDesc") }),
      ]),
      createEl("p", {}, [
        t("cookie.learnMorePrefix"),
        createEl("a", { className: "cc-link", href: "/cookies.html", textContent: t("cookie.policyLink") }),
        ".",
      ]),
      statusEl,
      createEl("div", { className: "cc-actions" }, [allowBtn, cancelBtn]),
    ]);

    backdrop = createEl("div", { className: "cc-backdrop", id: "cookie-consent-backdrop" }, [dialog]);
    document.body.append(backdrop);
    allowBtn.focus();
  }

  onLanguageChange(() => {
    if (!backdrop) return;
    if (showingExit) renderExitScreen();
    else openPopup({ force: true });
  });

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
