import { initI18n, mountLanguageSelector, setSeoMeta } from "./i18n.js";

initI18n({ scope: "global" });
const titleKey = new URL(import.meta.url).searchParams.get("title");
if (titleKey) setSeoMeta({ titleKey });
mountLanguageSelector(document.querySelector("#legal-lang-switcher"), { scope: "global" });
