import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeWebsiteConfig } from "../data/content.js";
import { en } from "../data/i18n/en.js";
import { hi } from "../data/i18n/hi.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..", "..");

test("normalizeWebsiteConfig preserves scrapbook memories, diwali lights, signatures, storybook, and love letter", () => {
  const defaults = normalizeWebsiteConfig({});
  assert.equal(defaults.story.layout, "timeline");
  assert.equal(defaults.memories.layout, "grid");
  assert.equal(defaults.memories.diwaliLights, true);
  assert.equal(defaults.memories.signature, "");
  assert.equal(defaults.loveLetter.signatureImage, "");
  assert.equal(defaults.features.loveLetter, true);

  const customized = normalizeWebsiteConfig({
    story: { layout: "storybook", entries: [{ id: "s1", title: "Chapter 1", place: "Cafe" }] },
    memories: { layout: "scrapbook", diwaliLights: false, signature: "— Adi", items: [] },
    loveLetter: { signature: "Aditya", signatureImage: "data:image/png;base64,AAAA" },
  });
  assert.equal(customized.story.layout, "storybook");
  assert.equal(customized.memories.layout, "scrapbook");
  assert.equal(customized.memories.diwaliLights, false);
  assert.equal(customized.memories.signature, "— Adi");
  assert.equal(customized.loveLetter.signatureImage, "data:image/png;base64,AAAA");
});

test("en and hi dictionaries include matching scrapbook, signature, storybook, and love-letter keys", () => {
  const keys = [
    ["editor", "form", "storyLayout"],
    ["editor", "form", "storyTimeline"],
    ["editor", "form", "storyStorybook"],
    ["editor", "form", "chapterPlace"],
    ["editor", "form", "scrapbookLights"],
    ["editor", "form", "diwaliLightsToggle"],
    ["editor", "form", "memoriesSignature"],
    ["editor", "letterUi", "drawSignature"],
    ["editor", "letterUi", "clearSignature"],
    ["editor", "letterUi", "previewLetter"],
    ["recipient", "chapterPrefix"],
  ];

  for (const [a, b, c] of keys) {
    assert.ok(en[a]?.[b]?.[c] || en[a]?.[b], `Missing en key ${a}.${b}.${c || ""}`);
    assert.ok(hi[a]?.[b]?.[c] || hi[a]?.[b], `Missing hi key ${a}.${b}.${c || ""}`);
  }
  assert.equal(typeof en.recipient.chapterPrefix, "string");
  assert.equal(typeof hi.recipient.chapterPrefix, "string");
});

test("editor, renderer, HTML, and CSS wire scrapbook Diwali lights, clips, signature pad, and storybook chapters cleanly", () => {
  const editorJs = fs.readFileSync(path.join(repoRoot, "frontend", "js", "editor.js"), "utf8");
  const appJs = fs.readFileSync(path.join(repoRoot, "frontend", "js", "app.js"), "utf8");
  const indexHtml = fs.readFileSync(path.join(repoRoot, "frontend", "index.html"), "utf8");
  const layoutCss = fs.readFileSync(path.join(repoRoot, "frontend", "css", "layout.css"), "utf8");

  assert.match(editorJs, /value:\s*"scrapbook"/);
  assert.match(editorJs, /"st-mem-sig"/);
  assert.match(editorJs, /id:\s*"st-story-layout"/);
  assert.match(editorJs, /id:\s*"st-letter-sig-canvas"/);
  assert.match(editorJs, /id:\s*"studio-letter-preview-btn"/);

  assert.match(appJs, /storyLayout === "storybook"/);
  assert.match(appJs, /scrapbook-clip/);
  assert.match(appJs, /scrapbook-bulb/);
  assert.match(appJs, /#memories-signature/);
  assert.match(appJs, /letter-signature-img/);

  assert.match(indexHtml, /id="memories-signature"/);
  assert.doesNotMatch(indexHtml, /<img[^>]*\ssrc=""/i);

  assert.match(layoutCss, /\.memory-gallery-grid\[data-layout="scrapbook"\]/);
  assert.match(layoutCss, /@keyframes olw-diwali-twinkle/);
  assert.match(layoutCss, /\.story-storybook/);
  assert.match(layoutCss, /\.signature-pad-canvas/);
});
