/**
 * Intelligent Loading & Offline Experience for Our Little World.
 * - Never flashes a full-screen loader on fast connections (< 550ms).
 * - Shows a calm branded loader after 550ms if initialization is still running.
 * - Shows a helpful slow-connection note + retry option after 3,000ms.
 * - Tracks navigator.onLine / online / offline events without false sync claims.
 */

export function initAppLoader({ slowAfterMs = 550, verySlowAfterMs = 3000 } = {}) {
  const loaderEl = document.querySelector("#app-loader");
  const msgEl = document.querySelector("#app-loader-message");
  const subEl = document.querySelector("#app-loader-sub");
  const retryBtn = document.querySelector("#app-loader-retry");

  let finished = false;
  let slowTimer = null;
  let verySlowTimer = null;

  if (loaderEl) {
    slowTimer = window.setTimeout(() => {
      if (finished) return;
      loaderEl.hidden = false;
      loaderEl.classList.add("is-visible");
    }, slowAfterMs);

    verySlowTimer = window.setTimeout(() => {
      if (finished) return;
      if (subEl) {
        subEl.textContent = "Your connection seems a little slow. Still gathering the details…";
        subEl.hidden = false;
      }
      if (retryBtn) retryBtn.hidden = false;
    }, verySlowAfterMs);

    retryBtn?.addEventListener("click", () => {
      window.location.reload();
    });
  }

  function clearTimers() {
    if (slowTimer) clearTimeout(slowTimer);
    if (verySlowTimer) clearTimeout(verySlowTimer);
    slowTimer = null;
    verySlowTimer = null;
  }

  function complete() {
    if (finished) return;
    finished = true;
    clearTimers();
    if (!loaderEl || loaderEl.hidden) return;
    loaderEl.classList.remove("is-visible");
    loaderEl.classList.add("is-leaving");
    window.setTimeout(() => {
      loaderEl.hidden = true;
      loaderEl.classList.remove("is-leaving");
    }, 280);
  }

  function fail(errorMessage = "Something took too long to load.") {
    finished = true;
    clearTimers();
    if (!loaderEl) return;
    loaderEl.hidden = false;
    loaderEl.classList.add("is-visible", "is-error");
    if (msgEl) msgEl.textContent = "Could not finish loading";
    if (subEl) {
      subEl.textContent = errorMessage;
      subEl.hidden = false;
    }
    if (retryBtn) retryBtn.hidden = false;
  }

  return { complete, fail };
}

export function initNetworkStatus() {
  const banner = document.querySelector("#network-banner");
  const textEl = document.querySelector("#network-banner-text");
  const retryBtn = document.querySelector("#network-banner-retry");
  const dismissBtn = document.querySelector("#network-banner-dismiss");
  if (!banner) return () => {};

  let hideToastTimer = null;

  function renderOnlineState(isOnline, { announceRestored = false } = {}) {
    if (hideToastTimer) {
      clearTimeout(hideToastTimer);
      hideToastTimer = null;
    }
    if (!isOnline) {
      banner.hidden = false;
      banner.dataset.state = "offline";
      if (textEl) {
        textEl.textContent = "You are offline. Locally saved drafts remain available on this device, while external audio or video links may not load.";
      }
      if (retryBtn) retryBtn.hidden = false;
    } else if (announceRestored) {
      banner.hidden = false;
      banner.dataset.state = "online";
      if (textEl) textEl.textContent = "Connection restored.";
      if (retryBtn) retryBtn.hidden = true;
      hideToastTimer = window.setTimeout(() => {
        banner.hidden = true;
      }, 2400);
    } else {
      banner.hidden = true;
    }
  }

  const onOffline = () => renderOnlineState(false);
  const onOnline = () => renderOnlineState(true, { announceRestored: true });

  window.addEventListener("offline", onOffline);
  window.addEventListener("online", onOnline);
  retryBtn?.addEventListener("click", () => {
    renderOnlineState(navigator.onLine, { announceRestored: navigator.onLine });
  });
  dismissBtn?.addEventListener("click", () => {
    banner.hidden = true;
  });

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    renderOnlineState(false);
  }

  return () => {
    window.removeEventListener("offline", onOffline);
    window.removeEventListener("online", onOnline);
    if (hideToastTimer) clearTimeout(hideToastTimer);
  };
}
