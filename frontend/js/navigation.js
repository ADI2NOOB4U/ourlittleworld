let validTabs = [
  "home",
  "our-story",
  "game-zone",
  "surprises",
  "love-letter",
];

const publicRoutes = ["feedback", "contact", "support"];

const activityRoutes = [
  "memories",
  "music",
  "memory-match",
  "love-quiz",
  "catch-hearts",
  "unscramble-love",
  "flower-garden",
  "heart-rose",
  "pose-camera",
  "roblox-surprise",
  "optional-surprises",
  "surprise",
];

const routeParents = {
  memories: "our-story",
  music: "our-story",
  "memory-match": "game-zone",
  "love-quiz": "game-zone",
  "catch-hearts": "game-zone",
  "unscramble-love": "game-zone",
  "flower-garden": "surprises",
  "heart-rose": "surprises",
  "pose-camera": "surprises",
  "roblox-surprise": "surprises",
  "optional-surprises": "surprises",
  surprise: "surprises",
};

function getTabFromLocation() {
  const requestedRoute = window.location.hash.slice(1);
  return [...validTabs, ...activityRoutes, ...publicRoutes].includes(requestedRoute) ? requestedRoute : "home";
}

let navigationPermission = () => true;
let activityPermission = () => true;

export function showTab(tabId, { updateHistory = false, replaceHistory = false } = {}) {
  let requestedRoute = [...validTabs, ...activityRoutes, ...publicRoutes].includes(tabId) ? tabId : "home";
  let redirected = false;

  if (activityRoutes.includes(requestedRoute) && !activityPermission(requestedRoute)) {
    const parent = routeParents[requestedRoute];
    requestedRoute = validTabs.includes(parent) ? parent : "home";
    redirected = true;
  }

  const isActivity = activityRoutes.includes(requestedRoute);
  const activeTab = isActivity ? routeParents[requestedRoute] : requestedRoute;
  const applyTab = () => {
    const prevPanelId = document.querySelector(".tab-panel:not([hidden])")?.id || "";
    const targetPanelId = isActivity ? requestedRoute : activeTab;

    document.querySelectorAll(".tab-panel").forEach((panel) => {
      panel.hidden = panel.id !== targetPanelId;
      panel.style.viewTransitionName = panel.hidden ? "none" : "app-panel";
    });

    if (prevPanelId && prevPanelId !== targetPanelId && typeof window.scrollTo === "function") {
      try {
        window.scrollTo({ top: 0, behavior: "instant" });
      } catch {
        window.scrollTo(0, 0);
      }
    }

    document.querySelectorAll(".tab-link").forEach((link) => {
      if (link.dataset.tab === activeTab) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });

    if (redirected || replaceHistory) {
      if (window.location.hash !== `#${requestedRoute}`) {
        window.history.replaceState({ tab: requestedRoute }, "", `#${requestedRoute}`);
      }
    } else if (updateHistory && window.location.hash !== `#${requestedRoute}`) {
      window.history.pushState({ tab: requestedRoute }, "", `#${requestedRoute}`);
    }

    window.dispatchEvent(new CustomEvent("our-world:tabchange", {
      detail: { tab: activeTab, route: requestedRoute, isActivity },
    }));
  };

  if (document.startViewTransition && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const transition = document.startViewTransition(applyTab);
    transition.updateCallbackDone?.catch(() => {});
    transition.ready?.catch(() => {});
    transition.finished?.catch(() => {});
  } else {
    applyTab();
  }
}

export function refreshNavigationTabs(tabs, canNavigate = navigationPermission, canAccessActivity = activityPermission) {
  validTabs = tabs;
  navigationPermission = canNavigate;
  activityPermission = canAccessActivity;

  document.querySelectorAll(".tab-link").forEach((link) => {
    link.onclick = (event) => {
      event.preventDefault();
      if (!navigationPermission()) {
        window.history.replaceState({ tab: "home" }, "", "#home");
        return;
      }
      showTab(link.dataset.tab, { updateHistory: true });
    };
  });
}

export function initNavigation({
  canNavigate = () => true,
  canAccessActivity = () => true,
  tabs = validTabs,
} = {}) {
  validTabs = tabs;
  navigationPermission = canNavigate;
  activityPermission = canAccessActivity;
  const publicRoute = publicRoutes.includes(window.location.hash.slice(1));
  if (!canNavigate() && !publicRoute) {
    window.history.replaceState({ tab: "home" }, "", "#home");
  }

  const initialTab = getTabFromLocation();
  showTab(initialTab);

  if (!window.location.hash) {
    window.history.replaceState({ tab: "home" }, "", "#home");
  }

  refreshNavigationTabs(tabs, canNavigate, canAccessActivity);

  document.querySelectorAll(".activity-card[data-activity], .back-to-zone, [data-tab-jump]").forEach((link) => {
    link.addEventListener("click", (event) => {
      const href = link.getAttribute("href") || "";
      if (link.getAttribute("target") === "_blank" || /^https?:|^\//.test(href)) {
        return;
      }
      event.preventDefault();
      if (!navigationPermission()) return;
      showTab(link.dataset.activity || link.dataset.zone || link.dataset.tabJump, { updateHistory: true });
    });
  });

  window.addEventListener("popstate", () => {
    if (!canNavigate() && !publicRoutes.includes(window.location.hash.slice(1))) {
      window.history.replaceState({ tab: "home" }, "", "#home");
      return;
    }
    showTab(getTabFromLocation());
  });

  window.addEventListener("hashchange", () => {
    if (!canNavigate() && !publicRoutes.includes(window.location.hash.slice(1))) {
      window.history.replaceState({ tab: "home" }, "", "#home");
      return;
    }
    showTab(getTabFromLocation());
  });
}
