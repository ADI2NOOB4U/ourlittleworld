import { createServer } from "node:http";
import { createReadStream, existsSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { demoWebsite } from "../frontend/data/content.js";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const DIST = resolve(ROOT, "dist");
const require = createRequire(resolve(ROOT, "backend", "package.json"));
const { chromium } = require("playwright");
const OUTPUT = process.argv.includes("--output")
  ? resolve(process.argv[process.argv.indexOf("--output") + 1])
  : null;
const MIME = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

const allowedWords = new Set([
  "EN", "HI", "IP", "AMIGO", "Google", "YouTube", "Spotify", "Cloudflare", "Turnstile",
  "TiDB", "Redis", "Render", "Backblaze", "MySQL", "OAuth", "Workers", "Fonts",
  "Sign-In", "localStorage", "JPG", "JPEG", "PNG", "WEBP",
]);
const allowlistedPhrases = ["Our Little World", "English", "Do Not Track", "Global Privacy Control"];
const englishWord = /\b[A-Za-z][A-Za-z'-]{1,}\b/g;
const devanagari = /[\u0900-\u097f]/;
const website = JSON.parse(JSON.stringify(demoWebsite));
website.id = "hindi-check-website";
website.title = "Our Little World";
website.password.enabled = true;
website.password.placeholder = "ourlittleworld";
website.defaultLanguage = "hi";
website.features.voiceNotes = true;
website.features.bonusCorner = true;
website.features.justUs = true;
website.voiceNotes.enabled = true;
website.bonusCorner.enabled = true;
website.justUs.enabled = true;
website.publishing.status = "published";

function serveDist(req, res) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url || "/", "http://localhost").pathname);
  } catch {
    res.writeHead(400).end("Bad request");
    return;
  }
  const file = resolve(DIST, `.${pathname}`);
  if (file !== DIST && !file.startsWith(`${DIST}${sep}`)) {
    res.writeHead(403).end("Forbidden");
    return;
  }
  const target = existsSync(file) && statSync(file).isDirectory()
    ? resolve(file, "index.html")
    : file;
  if (!existsSync(target) || !statSync(target).isFile()) {
    res.writeHead(404).end("Not found");
    return;
  }
  res.writeHead(200, {
    "Content-Type": MIME[extname(target).toLowerCase()] || "application/octet-stream",
    "Cache-Control": "no-store",
  });
  if (req.method === "HEAD") res.end();
  else createReadStream(target).pipe(res);
}

function apiResponse(request, { signedIn, state }) {
  const url = new URL(request.url());
  const path = url.pathname;
  if (path === "/api/consent/cookies" && request.method() === "GET") {
    return { status: 200, body: { policyVersion: "2026-12-28", consented: state.consentRecorded, acceptedAt: null } };
  }
  if (path === "/api/consent/cookies" && request.method() === "POST") {
    state.consentRecorded = true;
    return { status: 201, body: { policyVersion: "2026-12-28", consented: true, acceptedAt: new Date().toISOString() } };
  }
  if (path === "/api/auth/me") {
    return signedIn
      ? { status: 200, body: { user: { id: "hindi-check-user", username: "Hindi Tester", email: "tester@example.com" } } }
      : { status: 401, body: { error: "UNAUTHORIZED" } };
  }
  if (path === "/api/auth/csrf") return { status: 200, body: { csrfToken: "hindi-check-csrf" } };
  if (path === "/api/auth/google/config") return { status: 200, body: { clientId: "" } };
  if (path === "/api/auth/turnstile/config") {
    return { status: 200, body: { enabled: false, siteKey: "" } };
  }
  if (path === "/api/auth/login" && request.method() === "POST") {
    return { status: 401, body: { error: "INVALID_CREDENTIALS" } };
  }
  if (path === "/api/public/websites/hindi-check-world/unlock" && request.method() === "POST") {
    const body = request.postDataJSON();
    return body?.password === website.password.placeholder
      ? { status: 200, body: { config: website } }
      : { status: 400, body: { error: "PASSWORD_INVALID" } };
  }
  if (path === "/api/websites" && request.method() === "GET") {
    return {
      status: 200,
      body: {
        websites: [{
          id: website.id,
          slug: "hindi-check-world",
          title: website.title,
          status: "published",
          draft_config: website,
          updated_at: "2026-12-29T00:00:00.000Z",
          earliest_image_expiry: "2027-01-08T00:00:00.000Z",
        }],
      },
    };
  }
  if (path === `/api/websites/${website.id}`) {
    return {
      status: 200,
      body: {
        website: {
          id: website.id,
          slug: "hindi-check-world",
          config: website,
          draft_config: website,
          updated_at: "2026-12-29T00:00:00.000Z",
          earliest_image_expiry: "2027-01-08T00:00:00.000Z",
        },
      },
    };
  }
  if (path === "/api/public/websites/hindi-check-world") {
    return {
      status: 200,
      body: { website: { slug: "hindi-check-world", config: website, passwordRequired: true, captchaRequired: false } },
    };
  }
  if (path.includes("/publish")) {
    return { status: 200, body: { website: { id: website.id, slug: "hindi-check-world" } } };
  }
  return { status: 200, body: {} };
}

function stripAllowlist(value) {
  let clean = String(value || "");
  for (const phrase of allowlistedPhrases) clean = clean.replaceAll(phrase, " ");
  clean = clean
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, " ")
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, " ")
    .replace(/\bolw_(?:session|csrf|consent|wu_?<[^>]+>)\b/gi, " ");
  return clean;
}

let checkedScreens = 0;
async function scanScreen(page, screen, findings, rootSelector = "body") {
  checkedScreens += 1;
  const values = await page.evaluate((rootSelector) => {
    const root = document.querySelector(rootSelector) || document.body;
    const records = [];
    const visible = (element) => {
      if (element.closest("[hidden], [aria-hidden='true']")) return false;
      if (!element.getClientRects().length) return false;
      const style = getComputedStyle(element);
      return style.display !== "none" && style.visibility !== "hidden" && style.opacity !== "0";
    };
    const userContent = (element) => element.closest(
      "[data-user-content], [data-user-authored], .user-content, .site-user-content, .track-title, .track-artist, .playlist-row-title, .playlist-row-artist, #creator-account, #landing-account-btn, .dashboard-welcome[data-dashboard-welcome-name]",
    );
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const text = node.nodeValue.trim();
      const parent = node.parentElement;
      if (!text || !parent || parent.closest("script, style, noscript, template, code, pre") || !visible(parent) || userContent(parent)) continue;
      records.push({ kind: "text", selector: parent.id ? `#${parent.id}` : parent.tagName.toLowerCase(), value: text });
    }
    for (const element of root.querySelectorAll("*")) {
      if (!visible(element) || userContent(element) || element.closest("code, pre")) continue;
      if (element.getAttribute("data-hindi-exempt") === "multilingual") continue;
      for (const attribute of ["placeholder", "aria-label", "alt", "title"]) {
        const value = element.getAttribute(attribute)?.trim();
        if (value) records.push({ kind: attribute, selector: element.id ? `#${element.id}` : element.tagName.toLowerCase(), value });
      }
    }
    if (document.title) records.push({ kind: "title", selector: "document.title", value: document.title });
    for (const value of window.__hindiDialogs || []) records.push({ kind: "dialog", selector: "window.confirm/prompt", value });
    if (window.__hindiDialogs) window.__hindiDialogs.length = 0;
    return records;
  }, rootSelector);

  for (const record of values) {
    if (!englishWord.test(record.value)) {
      englishWord.lastIndex = 0;
      continue;
    }
    englishWord.lastIndex = 0;
    if (devanagari.test(record.value)) continue;
    const words = [...stripAllowlist(record.value).matchAll(englishWord)]
      .map(([word]) => word)
      .filter((word) => !allowedWords.has(word));
    if (words.length) findings.push({ screen, ...record, english: [...new Set(words)] });
  }
}

async function dismissIntro(page) {
  const intro = page.locator("#glass-break-intro");
  if (await intro.isVisible()) {
    await intro.locator(".gbi-btn").last().click({ force: true });
    await intro.waitFor({ state: "hidden" });
  }
}

async function main() {
  if (!existsSync(DIST)) throw new Error("dist/ is missing. Run node scripts/build-dist.mjs first.");
  const server = createServer(serveDist);
  await new Promise((resolveListen) => server.listen(0, "127.0.0.1", resolveListen));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const findings = [];
  const browserPath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
    || [
      "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
      "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
      "/usr/bin/chromium",
      "/usr/bin/google-chrome",
    ].find((candidate) => existsSync(candidate));
  const browser = await chromium.launch({ headless: true, ...(browserPath ? { executablePath: browserPath } : {}) });

  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "hi-IN" });
    await context.addInitScript(() => {
      localStorage.setItem("olw_lang", "hi");
      window.__hindiDialogs = [];
      window.confirm = (message) => { window.__hindiDialogs.push(String(message)); return true; };
      window.prompt = (message, value = "") => { window.__hindiDialogs.push(String(message)); return value; };
    });
    const state = { consentRecorded: false };
    const createPage = async (signedIn = false) => {
      const page = await context.newPage();
      if (signedIn) {
        await page.addInitScript(() => {
          sessionStorage.setItem("our-little-world:creator-session", JSON.stringify({ id: "hindi-check-user", name: "Hindi Tester" }));
        });
      }
      await page.route("**/api/**", async (route) => {
        const result = apiResponse(route.request(), { signedIn, state });
        await route.fulfill({ status: result.status, contentType: "application/json", body: JSON.stringify(result.body) });
      });
      return page;
    };

    const landingPage = await createPage();
    await landingPage.goto(baseUrl, { waitUntil: "domcontentloaded" });
    await landingPage.locator("#cookie-consent-backdrop").waitFor({ state: "visible" });
    await landingPage.locator('#landing-lang-switcher .olw-lang-btn[data-lang="hi"][aria-pressed="true"]').waitFor({ state: "visible" });
    await scanScreen(landingPage, "cookie-dialog", findings, "#cookie-consent-backdrop");
    await landingPage.locator("#cookie-consent-backdrop button").first().click();
    await landingPage.locator("#cookie-consent-backdrop").waitFor({ state: "hidden" });
    await scanScreen(landingPage, "landing", findings);

    for (const width of [360, 768, 1280, 1440]) {
      await landingPage.setViewportSize({ width, height: 900 });
      for (const language of ["en", "hi"]) {
        await landingPage.locator(`#landing-lang-switcher .olw-lang-btn[data-lang="${language}"]`).click();
        const layout = await landingPage.evaluate(() => {
          const nav = document.querySelector(".landing-nav-inner");
          const selector = document.querySelector("#landing-lang-switcher");
          const cta = document.querySelector(".landing-cta-desktop");
          const navBounds = nav.getBoundingClientRect();
          const selectorBounds = selector.getBoundingClientRect();
          const ctaBounds = cta.getBoundingClientRect();
          const ctaVisible = getComputedStyle(cta).display !== "none" && cta.getClientRects().length > 0;
          const intersects = ctaVisible
            && selectorBounds.left < ctaBounds.right
            && selectorBounds.right > ctaBounds.left
            && selectorBounds.top < ctaBounds.bottom
            && selectorBounds.bottom > ctaBounds.top;
          const ctaHit = ctaVisible
            ? document.elementFromPoint(ctaBounds.left + ctaBounds.width / 2, ctaBounds.top + ctaBounds.height / 2)
            : null;
          return {
            language: document.documentElement.lang,
            navRight: navBounds.right,
            selectorRight: selectorBounds.right,
            ctaVisible,
            intersects,
            ctaCovered: ctaHit && !cta.contains(ctaHit),
          };
        });
        if (layout.language !== language || layout.intersects || layout.ctaCovered) {
          throw new Error(`Landing header layout failed at ${width}px (${language}): ${JSON.stringify(layout)}`);
        }
      }
    }
    await landingPage.setViewportSize({ width: 1280, height: 900 });
    await landingPage.locator('#landing-lang-switcher .olw-lang-btn[data-lang="hi"]').click();
    await landingPage.waitForTimeout(500);
    await landingPage.locator("#landing-account-btn").click({ force: true });
    await landingPage.locator("#auth-view").waitFor({ state: "visible" });
    if (!(await landingPage.locator("#auth-signup-form").isVisible())) {
      await landingPage.locator("#auth-signup-tab").click();
    }
    await landingPage.locator("#auth-signup-form").waitFor({ state: "visible" });
    await scanScreen(landingPage, "signup", findings, "#auth-view");
    await landingPage.locator("#auth-signup-password").fill("abc");
    await scanScreen(landingPage, "signup-password-rules-unmet", findings, "#auth-view");
    await landingPage.locator("#auth-signup-password").fill("HindiCheck1!");
    await landingPage.locator("#auth-signup-confirm-password").fill("HindiCheck1!");
    await scanScreen(landingPage, "signup-password-rules-met", findings, "#auth-view");
    await landingPage.locator("#auth-login-tab").click();
    await scanScreen(landingPage, "login", findings, "#auth-view");
    await landingPage.locator("#auth-login-email").fill("tester@example.com");
    await landingPage.locator("#auth-login-password").fill("WrongPassword1!");
    await landingPage.locator("#auth-login-form button[type=submit]").click();
    await landingPage.locator("#auth-status").waitFor({ state: "visible" });
    await scanScreen(landingPage, "login-validation-error", findings, "#auth-view");
    await landingPage.locator("#auth-forgot-password").click();
    await scanScreen(landingPage, "password-recovery", findings, "#auth-view");
    await landingPage.keyboard.press("Escape");

    await landingPage.goto(`${baseUrl}/?token=hindi-check-reset`, { waitUntil: "domcontentloaded" });
    await landingPage.locator("#auth-reset-form").waitFor({ state: "visible" });
    await scanScreen(landingPage, "password-reset", findings, "#auth-view");

    const guideContext = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "hi-IN" });
    const guideSwitchPage = await guideContext.newPage();
    await guideSwitchPage.addInitScript(() => {
      if (!localStorage.getItem("olw_lang")) localStorage.setItem("olw_lang", "en");
    });
    await guideSwitchPage.goto(`${baseUrl}/website-for-girlfriend.html`, { waitUntil: "domcontentloaded" });
    await guideSwitchPage.locator("#guide-lang-switcher .olw-lang-btn[data-lang='hi']").click();
    await guideSwitchPage.waitForURL(/website-for-girlfriend-hi\.html$/);
    const guideMetadata = await guideSwitchPage.evaluate(() => ({
      language: document.documentElement.lang,
      canonical: document.querySelector("link[rel=canonical]")?.href,
      englishAlternate: document.querySelector('link[rel="alternate"][hreflang="en"]')?.href,
      hindiAlternate: document.querySelector('link[rel="alternate"][hreflang="hi"]')?.href,
      description: document.querySelector('meta[name="description"]')?.content,
      title: document.title,
    }));
    if (guideMetadata.language !== "hi"
      || !guideMetadata.canonical.endsWith("website-for-girlfriend-hi.html")
      || !guideMetadata.englishAlternate.endsWith("website-for-girlfriend.html")
      || !guideMetadata.hindiAlternate.endsWith("website-for-girlfriend-hi.html")
      || !guideMetadata.description
      || !guideMetadata.title.includes("प्रेमिका")) {
      throw new Error(`Hindi guide metadata is incomplete: ${JSON.stringify(guideMetadata)}`);
    }
    await scanScreen(guideSwitchPage, "website-for-girlfriend-hi.html", findings);
    await guideSwitchPage.locator("#guide-lang-switcher .olw-lang-btn[data-lang='en']").click();
    await guideSwitchPage.waitForURL(/website-for-girlfriend\.html$/);
    await guideContext.close();

    const staticScreens = [
      "privacy.html", "terms.html", "cookies.html", "community-guidelines.html", "content-rules.html",
      "website-for-girlfriend.html", "website-for-boyfriend.html", "romantic-website-builder.html",
      "long-distance-relationship-website.html", "digital-love-letters.html", "anniversary-website-ideas.html",
      "romantic-website-templates.html", "couple-website-inspiration.html",
      "website-for-girlfriend-hi.html", "website-for-boyfriend-hi.html", "romantic-website-builder-hi.html",
      "long-distance-relationship-website-hi.html", "digital-love-letters-hi.html", "anniversary-website-ideas-hi.html",
      "romantic-website-templates-hi.html", "couple-website-inspiration-hi.html", "404.html", "admin.html",
    ];
    for (const file of staticScreens) {
      const page = file === "admin.html" ? await createPage(true) : landingPage;
      await page.goto(`${baseUrl}/${file}`, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(250);
      await scanScreen(page, file, findings);
    }

    const dashboardPage = await createPage(true);
    await dashboardPage.goto(baseUrl, { waitUntil: "domcontentloaded" });
    await dashboardPage.locator("#landing-account-btn").click();
    await dashboardPage.locator("#dashboard-view").waitFor({ state: "visible" });
    await dashboardPage.locator(".dashboard-item").waitFor({ state: "visible" });
    await scanScreen(dashboardPage, "dashboard", findings, "#dashboard-view");
    await dashboardPage.locator(".dashboard-item-actions button").nth(1).click();
    await scanScreen(dashboardPage, "share-dialog", findings);

    const editorPage = await createPage(true);
    await editorPage.goto(`${baseUrl}/?mode=editor&websiteId=${website.id}&editorSection=identity`, { waitUntil: "domcontentloaded" });
    await editorPage.waitForTimeout(500);
    if (!(await editorPage.locator("#editor-panel").isVisible())) {
      const state = await editorPage.evaluate(() => ({
        url: location.href,
        session: sessionStorage.getItem("our-little-world:creator-session"),
        authHidden: document.querySelector("#auth-view")?.hidden,
        dashboardHidden: document.querySelector("#dashboard-view")?.hidden,
        editorHidden: document.querySelector("#editor-panel")?.hidden,
      }));
      throw new Error(`Mock editor did not open: ${JSON.stringify(state)}`);
    }
    const editorSections = await editorPage.locator(".studio-nav-btn").allTextContents();
    for (let index = 0; index < editorSections.length; index += 1) {
      const button = editorPage.locator(".studio-nav-btn").nth(index);
      const section = (await button.innerText()).trim();
      await button.click();
      await editorPage.waitForTimeout(30);
      await scanScreen(editorPage, `editor-${section || index}`, findings, "#editor-panel");
    }
    await editorPage.locator("#studio-publish-btn").click();
    await editorPage.waitForTimeout(100);
    await scanScreen(editorPage, "editor-share-confirmation", findings);

    const recipientPage = await createPage();
    await recipientPage.goto(`${baseUrl}/?public=hindi-check-world`, { waitUntil: "domcontentloaded" });
    await recipientPage.locator("#glass-break-intro").waitFor({ state: "visible" });
    await scanScreen(recipientPage, "recipient-intro", findings, "#glass-break-intro");
    await recipientPage.locator(".gbi-btn").last().click();
    await recipientPage.locator("#entry-flow:not([hidden])").waitFor({ state: "visible" });
    await scanScreen(recipientPage, "recipient-entry-welcome", findings, "#entry-flow");
    await recipientPage.locator("#entry-begin").click();
    await scanScreen(recipientPage, "recipient-entry-password", findings, "#entry-flow");
    await recipientPage.locator("#entry-answer").fill("wrong");
    await recipientPage.locator("#entry-password button[type=submit]").click();
    await recipientPage.locator("#entry-error:not(:empty)").waitFor({ state: "visible" });
    await scanScreen(recipientPage, "recipient-entry-error", findings, "#entry-flow");
    await recipientPage.locator("#entry-answer").fill(website.password.placeholder);
    await recipientPage.locator("#entry-password button[type=submit]").click();
    await recipientPage.locator("#entry-flow").waitFor({ state: "hidden" });
    await dismissIntro(recipientPage);

    const recipientRoutes = [
      "home", "our-story", "memories", "music", "voice-notes", "game-zone", "memory-match", "love-quiz",
      "catch-hearts", "unscramble-love", "surprises", "heart-rose", "flower-garden", "pose-camera",
      "roblox-surprise", "optional-surprises", "just-us", "bonus-corner", "surprise", "love-letter",
    ];
    for (const route of recipientRoutes) {
      await recipientPage.evaluate((hash) => { window.location.hash = hash; }, `#${route}`);
      await recipientPage.waitForTimeout(80);
      await scanScreen(recipientPage, `recipient-${route}`, findings);
    }

    await recipientPage.evaluate(() => { window.location.hash = "#memory-match"; });
    const cards = await recipientPage.locator("#memory-game .memory-card").evaluateAll((els) => {
      const groups = new Map();
      for (const el of els) groups.set(el.dataset.artId, [...(groups.get(el.dataset.artId) || []), el.dataset.cardId]);
      return [...groups.values()];
    });
    if (cards.length) {
      await recipientPage.locator("#memory-game .memory-card").first().click();
      await scanScreen(recipientPage, "game-memory-match-playing", findings);
      for (const pair of cards) {
        for (const cardId of pair) {
          await recipientPage.locator(`#memory-game .memory-card[data-card-id="${cardId}"]`).click();
        }
        await recipientPage.waitForTimeout(450);
      }
      await recipientPage.locator("#memory-game .memory-reveal").waitFor({ state: "visible" });
      await scanScreen(recipientPage, "game-memory-match-win", findings);
    }

    await recipientPage.evaluate(() => { window.location.hash = "#love-quiz"; });
    await recipientPage.locator("#love-quiz-mount .quiz-option").first().waitFor({ state: "visible" });
    await scanScreen(recipientPage, "game-love-quiz-start", findings);
    for (const question of website.loveQuiz.questions) {
      await recipientPage.locator("#love-quiz-mount .quiz-option").nth(question.correctIndex).click();
      await scanScreen(recipientPage, "game-love-quiz-playing", findings);
      await recipientPage.locator("#love-quiz-mount .quiz-next").click();
    }
    await recipientPage.locator("#love-quiz-mount .quiz-result").waitFor({ state: "visible" });
    await scanScreen(recipientPage, "game-love-quiz-win", findings);

    await recipientPage.clock.install({ time: new Date("2026-12-29T00:00:00.000Z") });
    await recipientPage.evaluate(() => { window.location.hash = "#catch-hearts"; });
    await recipientPage.locator("#catch-hearts-mount .catch-overlay button").waitFor({ state: "visible" });
    await scanScreen(recipientPage, "game-catch-hearts-start", findings);
    await recipientPage.locator("#catch-hearts-mount .catch-overlay button").click();
    await scanScreen(recipientPage, "game-catch-hearts-playing", findings);
    await recipientPage.clock.runFor((website.catchHearts.durationSeconds + 2) * 1000);
    await recipientPage.locator("#catch-hearts-mount .catch-overlay:not([hidden])").waitFor({ state: "visible" });
    await scanScreen(recipientPage, "game-catch-hearts-win", findings);
    await recipientPage.clock.install({ time: new Date("2026-12-29T00:00:00.000Z") });
    await recipientPage.evaluate(() => { window.location.hash = "#unscramble-love"; });
    await recipientPage.locator("#unscramble-mount .unscramble-pool button").first().waitFor({ state: "visible" });
    await scanScreen(recipientPage, "game-unscramble-start", findings);
    for (const round of website.unscrambleGame.words) {
      for (const letter of round.word.toUpperCase()) {
        const index = await recipientPage.locator("#unscramble-mount .unscramble-pool button").evaluateAll(
          (buttons, char) => buttons.findIndex((button) => !button.disabled && button.textContent === char),
          letter,
        );
        if (index < 0) break;
        await recipientPage.locator("#unscramble-mount .unscramble-pool button").nth(index).click();
        if (round === website.unscrambleGame.words[0] && letter === round.word[0]) {
          await scanScreen(recipientPage, "game-unscramble-playing", findings);
        }
      }
      await recipientPage.locator("#unscramble-mount .unscramble-actions button.entry-button").click();
    }
    await scanScreen(recipientPage, "game-unscramble-win", findings);

    const output = JSON.stringify({ checkedScreens, findingCount: findings.length, findings }, null, 2);
    await context.close();
    console.log(output);
    if (OUTPUT) {
      const { mkdirSync, writeFileSync } = await import("node:fs");
      const { dirname } = await import("node:path");
      mkdirSync(dirname(OUTPUT), { recursive: true });
      writeFileSync(OUTPUT, `${output}\n`);
    }
    if (findings.length) process.exitCode = 1;
  } finally {
    await browser.close();
    await new Promise((resolveClose, rejectClose) => server.close((error) => error ? rejectClose(error) : resolveClose()));
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
