import { getApiBase } from "./api-base.js";
const API_BASE = getApiBase();
const LOCAL_MOCK_TOKEN = "OLW-LOCAL-TURNSTILE-MOCK-ONLY";
const TURNSTILE_SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let configPromise = null;

export async function getTurnstileConfig() {
  if (!configPromise) {
    configPromise = fetch(`${API_BASE}/api/auth/turnstile/config`, { credentials: "omit" })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (!data || typeof data !== "object") throw new Error("Invalid Turnstile config");
        if (data.localMock !== true && data.enabled === true && !data.siteKey) {
          throw new Error("Missing Turnstile site key");
        }
        return data;
      })
      .catch(() => {
        // Never permanently cache transient failures so reopening/switching tabs retries cleanly.
        configPromise = null;
        return null;
      });
  }
  return configPromise;
}

function ensureTurnstileScript() {
  if (typeof document === "undefined" || typeof document.querySelector !== "function") return;
  if (document.querySelector('script[src*="challenges.cloudflare.com/turnstile/v0/api.js"]')) return;
  if (typeof document.createElement !== "function" || !document.head) return;
  const script = document.createElement("script");
  script.src = TURNSTILE_SCRIPT_SRC;
  script.async = true;
  script.defer = true;
  document.head.appendChild(script);
}

function waitForTurnstileGlobal(timeoutMs = 12_000) {
  if (typeof window !== "undefined" && window.turnstile) return Promise.resolve(window.turnstile);
  ensureTurnstileScript();
  return new Promise((resolve) => {
    const started = Date.now();
    const timer = window.setInterval(() => {
      if (window.turnstile) {
        window.clearInterval(timer);
        resolve(window.turnstile);
      } else if (Date.now() - started >= timeoutMs) {
        window.clearInterval(timer);
        resolve(null);
      }
    }, 120);
  });
}

export function createTurnstileWidget(container) {
  let widgetId = null;
  let token = "";
  let enabled = false;
  let localMock = false;
  let mountPromise = null;

  function escapeHtml(raw) {
    return String(raw || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function renderFallback(message) {
    if (!container) return;
    container.hidden = false;
    const safeText = String(message || "");
    if (typeof document !== "undefined" && typeof document.createElement === "function") {
      const small = document.createElement("small");
      small.className = "field-hint";
      small.append(document.createTextNode(`${safeText} `));
      const retryBtn = document.createElement("button");
      retryBtn.type = "button";
      retryBtn.className = "text-button";
      retryBtn.setAttribute("data-turnstile-retry", "true");
      retryBtn.textContent = "Retry security check";
      retryBtn.addEventListener("click", () => {
        widgetId = null;
        token = "";
        configPromise = null;
        mount();
      }, { once: true });
      small.append(retryBtn);
      if (typeof container.replaceChildren === "function") {
        container.replaceChildren(small);
      } else {
        container.innerHTML = "";
        container.append?.(small);
      }
      return;
    }
    container.innerHTML = `<small class="field-hint">${escapeHtml(safeText)} <button type="button" class="text-button" data-turnstile-retry="true">Retry security check</button></small>`;
    if (typeof container.querySelector === "function") {
      const retryBtn = container.querySelector('[data-turnstile-retry="true"]');
      if (retryBtn) {
        retryBtn.addEventListener("click", () => {
          widgetId = null;
          token = "";
          configPromise = null;
          mount();
        }, { once: true });
      }
    }
  }

  async function mount() {
    if (!container) return false;
    if (mountPromise) return mountPromise;
    mountPromise = (async () => {
      const cfg = await getTurnstileConfig();
      if (!cfg) {
        enabled = false;
        localMock = false;
        renderFallback("Security check configuration could not be loaded.");
        return false;
      }
      localMock = cfg?.localMock === true;
      enabled = localMock || Boolean(cfg?.enabled && cfg?.siteKey);
      if (!enabled) {
        container.hidden = true;
        return false;
      }
      container.hidden = false;
      if (localMock) {
        token = LOCAL_MOCK_TOKEN;
        container.innerHTML = '<small class="field-hint">Local Turnstile mock active (rehearsal only).</small>';
        return true;
      }
      const api = await waitForTurnstileGlobal(12_000);
      if (!api) {
        renderFallback("Security check could not load. Please check your connection.");
        return false;
      }
      if (widgetId !== null) {
        return true;
      }
      container.innerHTML = "";
      const themeAttr = document.documentElement.getAttribute("data-theme") === "warm-cream" ? "light" : "dark";
      try {
        widgetId = api.render(container, {
          sitekey: cfg.siteKey,
          theme: themeAttr,
          size: "flexible",
          callback(value) {
            token = value || "";
          },
          "expired-callback"() {
            token = "";
            widgetId = null;
            renderFallback("Security check expired.");
          },
          "error-callback"() {
            token = "";
            renderFallback("Security check could not verify this page.");
          },
        });
      } catch {
        widgetId = null;
        token = "";
        renderFallback("Security check failed to initialize on this page.");
        return false;
      }
      return true;
    })().finally(() => {
      mountPromise = null;
    });
    return mountPromise;
  }

  function reset() {
    if (localMock) {
      token = LOCAL_MOCK_TOKEN;
      return;
    }
    token = "";
    if (widgetId !== null && typeof window !== "undefined" && window.turnstile) {
      try { window.turnstile.reset(widgetId); } catch {}
    }
  }

  function getToken() {
    if (widgetId !== null && typeof window !== "undefined" && window.turnstile) {
      try {
        const live = window.turnstile.getResponse(widgetId);
        if (live) token = live;
      } catch {}
    }
    return token;
  }

  return {
    mount,
    reset,
    getToken,
    isEnabled: () => enabled,
  };
}
