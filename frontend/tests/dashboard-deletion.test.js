import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const authSource = await fs.readFile(path.join(frontendDir, "js/auth.js"), "utf8");
const htmlSource = await fs.readFile(path.join(frontendDir, "index.html"), "utf8");
const cssSource = await fs.readFile(path.join(frontendDir, "css/dashboard.css"), "utf8");

test("active draft and published dashboard cards render their own visible delete action", () => {
  assert.match(authSource, /if \(website\.deletion_state === "pending"\) actions\.append\(remove\);\s*else actions\.append\(edit, copy, remove, moreWrap\);/);
  assert.match(authSource, /if \(!website\.localDraftKey\) \{\s*openBackendEditor\(website\)/);
  assert.match(authSource, /url\.searchParams\.set\("websiteId", website\.id\)/);
  assert.match(authSource, /apiRequest\(`\/api\/websites\/\$\{website\.id\}\/publish`/);
  assert.match(authSource, /await apiRequest\(`\/api\/websites\/\$\{website\.id\}`,[\s\S]*method: "DELETE"/);
});

test("dashboard waits for session restoration and never turns a malformed list response into an empty account", () => {
  assert.match(authSource, /if \(sessionRestorePromise\) await sessionRestorePromise/);
  assert.match(authSource, /apiRequest\("\/api\/websites", \{ cache: "no-store" \}\)/);
  assert.match(authSource, /!Array\.isArray\(response\.websites\)/);
  assert.match(authSource, /error\.code = "INVALID_WEBSITE_LIST"/);
  assert.match(authSource, /count\.textContent = "—"/);
  assert.match(authSource, /failed\.append\(heading, message, retry\)/);
});

test("dashboard restores pre-server saved custom websites for the matching account only", () => {
  assert.match(authSource, /new Set\(\[session\.id, session\.email \? createCreatorId\(session\.email\) : null\]/);
  assert.match(authSource, /prefixes\.some\(\(prefix\) => key\.startsWith\(prefix\)\)/);
  assert.match(authSource, /if \(seenIds\.has\(websiteId\)\) continue/);
  assert.match(authSource, /localDraftKey: key/);
});

test("website deletion keeps two confirmation stages and preserves the card on request failure", () => {
  assert.match(authSource, /dashboard\.deleteStageTitle/);
  assert.match(authSource, /dashboard\.deleteStagePrompt/);
  assert.match(authSource, /remove\.disabled = titleInput\.value\.trim\(\) !== title/);
  assert.match(authSource, /catch \(error\) \{\s*setDashboardMessage\("dashboard\.deleteError", "error", error\);/);
  assert.match(authSource, /const del = document\.createElement\("button"\);[\s\S]{0,500}await confirmWebsiteDeletion\(config\)/);
});

test("dashboard deletion control is visible and touch-sized on desktop and mobile", () => {
  assert.match(htmlSource, /css\/dashboard\.css\?v=\d+/);
  assert.match(cssSource, /\.dashboard-item-actions \.editor-reset \{[\s\S]*min-height: 40px/);
  assert.match(cssSource, /@media \(max-width: 480px\)[\s\S]*\.dashboard-item-actions \.editor-reset \{\s*min-height: 44px/);
});
