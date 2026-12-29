import { initI18n, mountLanguageSelector } from "./i18n.js";

const pageLanguage = document.documentElement.dataset.pageLanguage || document.documentElement.lang;
const alternates = Object.fromEntries(
  [...document.querySelectorAll('link[rel="alternate"][hreflang]')]
    .map((link) => [link.hreflang, link.href]),
);
const localPathFor = (language) => {
  const alternate = alternates[language];
  if (!alternate) return "";
  const url = new URL(alternate, window.location.href);
  return `${url.pathname}${url.search}${url.hash}`;
};

try {
  const preferredLanguage = localStorage.getItem("olw_lang");
  if (preferredLanguage && preferredLanguage !== pageLanguage && alternates[preferredLanguage]) {
    window.location.replace(localPathFor(preferredLanguage));
  }
} catch {
  // The page remains available when local storage is unavailable.
}

initI18n({ scope: "global", defaultLanguage: pageLanguage });
const switcher = mountLanguageSelector(document.querySelector("#guide-lang-switcher"), { scope: "global" });
switcher?.querySelectorAll("[data-lang]").forEach((button) => {
  button.addEventListener("click", () => {
    const target = localPathFor(button.dataset.lang);
    if (button.dataset.lang !== pageLanguage && target) window.location.assign(target);
  });
});
