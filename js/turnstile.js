import { getApiBase } from "./api-base.js";
const API_BASE = getApiBase();
const LOCAL_MOCK_TOKEN = "OLW-LOCAL-TURNSTILE-MOCK-ONLY";
let configPromise = null;

export async function getTurnstileConfig() {
  if (!configPromise) {
    configPromise = fetch(`${API_BASE}/api/auth/turnstile/config`, { credentials: "omit" })
      .then((res) => (res.ok ? res.json() : { enabled: false, siteKey: "" }))
      .catch(() => ({ enabled: false, siteKey: "" }));
  }
  return configPromise;
}

function waitForTurnstileGlobal(timeoutMs = 5000) {
  if (typeof window !== "undefined" && window.turnstile) return Promise.resolve(window.turnstile);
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

  async function mount() {
    if (!container) return false;
    if (mountPromise) return mountPromise;
    mountPromise = (async () => {
      const cfg = await getTurnstileConfig();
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
      const api = await waitForTurnstileGlobal();
      if (!api) {
        container.innerHTML = '<small class="field-hint">Security check could not load. Please check your connection and reload.</small>';
        return false;
      }
      if (widgetId !== null) {
        return true;
      }
      container.innerHTML = "";
      const themeAttr = document.documentElement.getAttribute("data-theme") === "warm-cream" ? "light" : "dark";
      widgetId = api.render(container, {
        sitekey: cfg.siteKey,
        theme: themeAttr,
        size: "flexible",
        callback(value) {
          token = value || "";
        },
        "expired-callback"() {
          token = "";
        },
        "error-callback"() {
          token = "";
        },
      });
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
    if (widgetId !== null && window.turnstile) {
      try { window.turnstile.reset(widgetId); } catch {}
    }
  }

  function getToken() {
    if (widgetId !== null && window.turnstile) {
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
