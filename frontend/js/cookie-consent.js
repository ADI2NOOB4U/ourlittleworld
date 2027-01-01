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
    else if (typeof v === "boolean") {
      if (v) node.setAttribute(k, "");
      else node.removeAttribute(k);
    } else if (v !== undefined && v !== null) node.setAttribute(k, String(v));
  });
  children.forEach((c) => {
    if (c == null) return;
    node.append(typeof c === "string" ? document.createTextNode(c) : c);
  });
  return node;
}

async function fetchConsentStatus(timeoutMs = 8000) {
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetch(`${API_BASE}/api/consent/cookies`, {
      credentials: "include",
      signal: controller?.signal,
    });
    if (!res.ok) return { ok: false, status: res.status, unavailable: res.status >= 500 };
    const data = await res.json().catch(() => null);
    if (!data) return { ok: false, status: res.status, unavailable: true };
    return { ok: true, data };
  } catch (err) {
    return { ok: false, unavailable: true, timedOut: err?.name === "AbortError" };
  } finally {
    if (timer) window.clearTimeout(timer);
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

  const statusResult = await fetchConsentStatus();
  const status = statusResult?.ok ? statusResult.data : null;
  let activeVersion = status?.policyVersion || CONSENT_POLICY_VERSION;
  const serverConsented = status?.consented === true;
  let initialUnavailable = Boolean(statusResult && !statusResult.ok && statusResult.unavailable);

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
      hidden: !initialUnavailable,
      textContent: initialUnavailable ? t("errors.serviceUnavailable") : "",
    });
    if (initialUnavailable) statusEl.classList.add("is-error");

    const setStatusState = (kind, message) => {
      statusEl.className = `cc-status${kind ? ` is-${kind}` : ""}`;
      statusEl.textContent = message || "";
      statusEl.hidden = !message;
    };

    const continueLaterBtn = createEl("button", {
      type: "button",
      className: "cc-btn cc-btn-ghost",
      textContent: t("cookie.continueWithoutSaving"),
      hidden: !initialUnavailable,
      onClick: () => {
        // Temporary dismiss only: NEVER marks cookies accepted or writes consent mirror.
        removePopup();
      },
    });

    const allowBtn = createEl("button", {
      type: "button",
      className: "cc-btn cc-btn-primary",
      textContent: t("cookie.allow"),
      onClick: async () => {
        allowBtn.disabled = true;
        allowBtn.setAttribute("aria-busy", "true");
        setStatusState("loading", t("cookie.saving"));
        const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
        const slowTimer = window.setTimeout(() => {
          setStatusState("loading", t("auth.connectingServer"));
        }, 2200);
        const abortTimer = controller ? window.setTimeout(() => controller.abort(), 12000) : null;
        try {
          const res = await fetch(`${API_BASE}/api/consent/cookies`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ policyVersion: activeVersion }),
            signal: controller?.signal,
          });
          if (!res.ok) {
            const errBody = await res.json().catch(() => ({}));
            if (errBody?.policyVersion) activeVersion = errBody.policyVersion;
            const err = new Error(errBody?.message || "Consent request failed");
            err.code = errBody?.error || "";
            err.status = res.status;
            throw err;
          }
          initialUnavailable = false;
          try { window.localStorage.setItem(LOCAL_MIRROR_KEY, activeVersion); } catch {}
          setStatusState("saved", t("cookie.saved"));
          window.setTimeout(() => removePopup(), 260);
        } catch (err) {
          const isTimeout = err?.name === "AbortError";
          const isUnavailable = isTimeout || !Number.isInteger(err?.status) || err.status >= 500;
          const errorKey = err?.code === "POLICY_VERSION_MISMATCH"
            ? "cookie.policyUpdated"
            : Number.isInteger(err?.status)
              ? (err.status >= 500 ? "errors.serviceUnavailable" : "cookie.saveError")
              : (isTimeout ? "errors.serviceUnavailable" : "errors.network");
          initialUnavailable = isUnavailable;
          statusEl.className = "cc-status is-error";
          statusEl.textContent = t(errorKey);
          statusEl.hidden = false;
          allowBtn.disabled = false;
          allowBtn.removeAttribute("aria-busy");
          allowBtn.textContent = t("cookie.retrySave");
          continueLaterBtn.hidden = !isUnavailable;
        } finally {
          window.clearTimeout(slowTimer);
          if (abortTimer) window.clearTimeout(abortTimer);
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
      createEl("div", { className: "cc-actions" }, [allowBtn, cancelBtn, continueLaterBtn]),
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
