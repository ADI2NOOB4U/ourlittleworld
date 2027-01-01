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
  assert.match(layoutCss, /\.certificate-sign-canvas/);
});

test("proposal certificate exposes fingerprint toggle and interactive recipient signature pad", () => {
  const proposalJs = fs.readFileSync(path.join(repoRoot, "frontend", "js", "proposal.js"), "utf8");
  const editorJs = fs.readFileSync(path.join(repoRoot, "frontend", "js", "editor.js"), "utf8");

  const defaults = normalizeWebsiteConfig({});
  assert.equal(defaults.proposal.thumbprintEnabled, true);
  assert.equal(defaults.proposal.recipientSignEnabled, true);

  const disabled = normalizeWebsiteConfig({
    proposal: { thumbprintEnabled: false, recipientSignEnabled: false },
  });
  assert.equal(disabled.proposal.thumbprintEnabled, false);
  assert.equal(disabled.proposal.recipientSignEnabled, false);

  assert.ok(en.editor.surprisesUi.thumbprintEnabled && hi.editor.surprisesUi.thumbprintEnabled);
  assert.ok(en.editor.surprisesUi.recipientSignEnabled && hi.editor.surprisesUi.recipientSignEnabled);
  assert.ok(en.games.proposal.signPrompt && hi.games.proposal.signPrompt);
  assert.ok(en.games.proposal.signClear && hi.games.proposal.signClear);
  assert.ok(en.games.proposal.signSaved && hi.games.proposal.signSaved);

  assert.match(editorJs, /thumbprintEnabled/);
  assert.match(editorJs, /recipientSignEnabled/);
  assert.match(proposalJs, /certificate-sign-canvas/);
  assert.match(proposalJs, /config\.thumbprintEnabled !== false/);
});

test("starlit sapphire theme, string-lights memories, and starlit story cards are wired as edit options", () => {
  const editorJs = fs.readFileSync(path.join(repoRoot, "frontend", "js", "editor.js"), "utf8");
  const appJs = fs.readFileSync(path.join(repoRoot, "frontend", "js", "app.js"), "utf8");
  const baseCss = fs.readFileSync(path.join(repoRoot, "frontend", "css", "base.css"), "utf8");
  const layoutCss = fs.readFileSync(path.join(repoRoot, "frontend", "css", "layout.css"), "utf8");

  const starlit = normalizeWebsiteConfig({
    appearance: { preset: "starlit-sapphire" },
    theme: { preset: "starlit-sapphire" },
    story: { layout: "starlit-cards" },
    memories: { layout: "string-lights" },
  });
  assert.equal(starlit.appearance.preset, "starlit-sapphire");
  assert.equal(starlit.story.layout, "starlit-cards");
  assert.equal(starlit.memories.layout, "string-lights");

  assert.ok(en.editor.form.starlitSapphire && hi.editor.form.starlitSapphire);
  assert.ok(en.editor.form.stringLightsStyle && hi.editor.form.stringLightsStyle);
  assert.ok(en.editor.form.storyStarlitCards && hi.editor.form.storyStarlitCards);
  assert.ok(en.recipient.stringPrefix && hi.recipient.stringPrefix);

  assert.match(editorJs, /value:\s*"string-lights"/);
  assert.match(editorJs, /value:\s*"starlit-cards"/);
  assert.match(appJs, /storyLayout === "starlit-cards"/);
  assert.match(appJs, /string-lights-eyebrow/);
  assert.match(baseCss, /\[data-theme="starlit-sapphire"\]/);
  assert.match(layoutCss, /\.story-starlit-cards/);
  assert.match(layoutCss, /\.memory-gallery-grid\[data-layout="string-lights"\]/);
});

test("nature demo sample site loads all 19 curated local images without romantic wording", async () => {
  const { buildNatureDemoWebsite, NATURE_DEMO_PHOTOS } = await import("../data/nature-demo.js");
  const { applyStarterDefaults } = await import("../js/creator-template.js");
  const { demoWebsite } = await import("../data/content.js");

  assert.equal(NATURE_DEMO_PHOTOS.length, 19);
  for (const photo of NATURE_DEMO_PHOTOS) {
    const absPath = path.join(repoRoot, "frontend", photo.url);
    assert.ok(fs.existsSync(absPath), `Missing image asset ${photo.url}`);
  }

  for (const lang of ["en", "hi"]) {
    const raw = buildNatureDemoWebsite(lang);
    const normalized = normalizeWebsiteConfig(raw);
    assert.equal(normalized.memories.items.length, 19);
    assert.equal(normalized.relationship.group, "nature");
    assert.equal(normalized.home.showCounter, false);
    assert.equal(normalized.features.proposal, false);
    assert.equal(normalized.flowerGarden.showLanguages, false);
    assert.equal(normalized.memories.layout, "scrapbook");
    assert.equal(normalized.story.layout, "starlit-cards");

    const allCopy = JSON.stringify({
      title: normalized.title,
      identity: normalized.identity,
      home: normalized.home,
      tabs: normalized.tabs,
      story: normalized.story,
      memories: normalized.memories,
      loveLetter: normalized.loveLetter,
      flowerGarden: normalized.flowerGarden,
    });
    assert.doesNotMatch(allCopy, /boyfriend|girlfriend|be my|love letter|romantic|I love you/i);
  }

  const starterDraft = applyStarterDefaults(
    normalizeWebsiteConfig(demoWebsite),
    "nature-journal",
    { applyOverrides: true },
  );
  assert.equal(starterDraft.relationship.group, "nature");
  assert.equal(starterDraft.theme.preset, "starlit-sapphire");
  assert.equal(starterDraft.home.showCounter, false);
  assert.equal(starterDraft.story.layout, "starlit-cards");
  assert.equal(starterDraft.memories.layout, "scrapbook");
  assert.equal(starterDraft.features.proposal, false);

  const indexHtml = fs.readFileSync(path.join(repoRoot, "frontend", "index.html"), "utf8");
  const appJs = fs.readFileSync(path.join(repoRoot, "frontend", "js", "app.js"), "utf8");
  const editorJs = fs.readFileSync(path.join(repoRoot, "frontend", "js", "editor.js"), "utf8");

  assert.match(indexHtml, /id="sample-variant-bar"/);
  assert.match(indexHtml, /data-sample-variant="blank"/);
  assert.match(indexHtml, /data-sample-variant="nature"/);
  assert.match(indexHtml, /id="lp-template-nature-card"/);
  assert.match(appJs, /applySampleVariant/);
  assert.match(appJs, /syncSampleVariantBar/);
  assert.match(editorJs, /id:\s*"st-load-nature-demo"/);
  assert.match(editorJs, /"st-story-heading"/);

  assert.ok(en.sampleMode?.blank && hi.sampleMode?.blank);
  assert.ok(en.sampleMode?.nature && hi.sampleMode?.nature);
  assert.ok(en.relationships?.nature && hi.relationships?.nature);
  assert.ok(en.editor?.form?.loadNaturePhotos && hi.editor?.form?.loadNaturePhotos);
});

test("parents tribute editions (father-to-mother and mother-to-father) support Dad/Mom sample switching, Hindi, and Studio presets", async () => {
  const { buildParentsDemoWebsite } = await import("../data/parents-demo.js");
  const { applyStarterDefaults } = await import("../js/creator-template.js");
  const { demoWebsite } = await import("../data/content.js");

  for (const role of ["father-to-mother", "mother-to-father"]) {
    for (const lang of ["en", "hi"]) {
      const raw = buildParentsDemoWebsite(role, lang);
      const normalized = normalizeWebsiteConfig(raw);
      assert.equal(normalized.relationship.type, role);
      assert.equal(normalized.relationship.group, role);
      assert.equal(normalized.story.layout, "storybook");
      assert.equal(normalized.memories.layout, "scrapbook");
      assert.equal(normalized.home.showCounter, true);
      assert.equal(normalized.features.robloxSurprise, false);
      assert.equal(normalized.proposal.enabled, true);
      assert.ok(normalized.story.entries.length >= 4);
      assert.ok(normalized.memories.items.length >= 4);
      for (const item of normalized.memories.items) {
        assert.ok(fs.existsSync(path.join(repoRoot, "frontend", item.url)), `Missing asset ${item.url}`);
      }
      const copyBlob = JSON.stringify({
        title: normalized.title,
        home: normalized.home,
        loveLetter: normalized.loveLetter,
        proposal: normalized.proposal,
      });
      assert.doesNotMatch(copyBlob, /girlfriend|boyfriend/i);
    }

    const starterDraft = applyStarterDefaults(normalizeWebsiteConfig(demoWebsite), role, { applyOverrides: true });
    assert.equal(starterDraft.relationship.type, role);
    assert.equal(starterDraft.story.layout, "storybook");
    assert.equal(starterDraft.memories.layout, "scrapbook");
    assert.equal(starterDraft.features.robloxSurprise, false);
  }

  const indexHtml = fs.readFileSync(path.join(repoRoot, "frontend", "index.html"), "utf8");
  const appJs = fs.readFileSync(path.join(repoRoot, "frontend", "js", "app.js"), "utf8");
  const editorJs = fs.readFileSync(path.join(repoRoot, "frontend", "js", "editor.js"), "utf8");

  assert.match(indexHtml, /data-sample-variant="parents"/);
  assert.match(indexHtml, /id="sample-parent-role-pills"/);
  assert.match(indexHtml, /data-parent-role="father-to-mother"/);
  assert.match(indexHtml, /data-parent-role="mother-to-father"/);
  assert.match(indexHtml, /id="lp-template-dad-mom-card"/);
  assert.match(indexHtml, /id="lp-template-mom-dad-card"/);
  assert.match(appJs, /buildParentsDemoWebsite/);
  assert.match(editorJs, /id:\s*"st-load-parent-chapters"/);
  assert.match(editorJs, /fatherNameLabel/);
  assert.ok(en.sampleMode?.parents && hi.sampleMode?.parents);
  assert.ok(en.sampleMode?.dadToMom && hi.sampleMode?.dadToMom);
  assert.ok(en.sampleMode?.momToDad && hi.sampleMode?.momToDad);
  assert.ok(en.relationships?.fatherToMother && hi.relationships?.fatherToMother);
  assert.ok(en.relationships?.motherToFather && hi.relationships?.motherToFather);
});

test("music turntable style, 10-song library cap, and tab routing are wired across schema, Studio, and UI", async () => {
  const { MAX_TRACKS_PER_WEBSITE, MAX_TRACKS_PER_PAGE } = await import("../js/music.js");
  assert.equal(MAX_TRACKS_PER_WEBSITE, 10);
  assert.equal(MAX_TRACKS_PER_PAGE, 10);

  const defaults = normalizeWebsiteConfig({});
  assert.equal(defaults.playlist.playerStyle, "turntable");
  assert.equal(defaults.playlist.vinylTopText, "our little recap");
  assert.equal(defaults.playlist.vinylBottomText, "these memories make me smile");

  const routed = normalizeWebsiteConfig({
    playlist: {
      playerStyle: "classic",
      vinylTopText: "our 2026 recap",
      vinylCenterText: "Arjun & Sana",
      vinylBottomText: "these memories make me smile",
      tracks: Array.from({ length: 10 }, (_, idx) => ({
        id: `tr-${idx + 1}`,
        title: `Song ${idx + 1}`,
        src: `https://example.com/song-${idx + 1}.mp3`,
        sectionAssignments: idx % 3 === 0 ? ["home"] : idx % 3 === 1 ? ["surprise"] : ["love-letter"],
      })),
    },
  });
  assert.equal(routed.playlist.playerStyle, "classic");
  assert.equal(routed.playlist.vinylCenterText, "Arjun & Sana");
  assert.equal(routed.playlist.tracks.length, 10);
  assert.deepEqual(routed.playlist.tracks[0].sectionAssignments, ["home"]);
  assert.deepEqual(routed.playlist.tracks[1].sectionAssignments, ["surprise"]);
  assert.deepEqual(routed.playlist.tracks[2].sectionAssignments, ["love-letter"]);

  const indexHtml = fs.readFileSync(path.join(repoRoot, "frontend", "index.html"), "utf8");
  const appJs = fs.readFileSync(path.join(repoRoot, "frontend", "js", "app.js"), "utf8");
  const editorJs = fs.readFileSync(path.join(repoRoot, "frontend", "js", "editor.js"), "utf8");
  const layoutCss = fs.readFileSync(path.join(repoRoot, "frontend", "css", "layout.css"), "utf8");

  assert.match(indexHtml, /id="vinyl-turntable-stage"/);
  assert.match(indexHtml, /id="vinyl-top-text"/);
  assert.match(indexHtml, /id="vinyl-center-text"/);
  assert.match(indexHtml, /id="vinyl-bottom-text"/);
  assert.match(indexHtml, /id="vinyl-play-btn"/);
  assert.match(indexHtml, /id="vinyl-mute-btn"/);
  assert.doesNotMatch(indexHtml, /<img[^>]*\ssrc=""/i);

  assert.match(appJs, /vinylTopEl/);
  assert.match(appJs, /vinylCenterEl/);
  assert.match(appJs, /vinylBottomEl/);
  assert.match(appJs, /#vinyl-play-btn/);
  assert.match(appJs, /#vinyl-mute-btn/);

  assert.match(editorJs, /const MAX_SONGS_PER_SITE = 10/);
  assert.match(editorJs, /id:\s*"st-music-add-song"/);
  assert.match(editorJs, /id:\s*"st-music-player-style"/);
  assert.match(editorJs, /"st-vinyl-top"/);
  assert.match(editorJs, /"st-vinyl-center"/);
  assert.match(editorJs, /"st-vinyl-bottom"/);
  assert.match(editorJs, /music-route-chips/);

  assert.match(layoutCss, /\.vinyl-turntable-stage/);
  assert.match(layoutCss, /\.vinyl-tonearm/);
  assert.match(layoutCss, /@keyframes olw-vinyl-spin/);

  assert.ok(en.editor.musicUi.siteSongsTitle && hi.editor.musicUi.siteSongsTitle);
  assert.ok(en.editor.musicUi.playerSettingsTitle && hi.editor.musicUi.playerSettingsTitle);
  assert.ok(en.editor.musicUi.quickRouteTabs && hi.editor.musicUi.quickRouteTabs);
});

test("all-tabs live duration timer calculates h/m/s, normalizes schema, and wires EN/HI + Studio controls", async () => {
  const { calculateRelationshipDuration } = await import("../js/dates.js");
  const dur = calculateRelationshipDuration("2026-07-08", new Date(2027, 0, 1, 14, 7, 55));
  assert.ok(dur);
  assert.equal(dur.isFuture, false);
  assert.equal(dur.totalDays, 177);
  assert.equal(dur.hours, 14);
  assert.equal(dur.minutes, 7);
  assert.equal(dur.seconds, 55);

  const futureDur = calculateRelationshipDuration("2028-01-01", new Date(2027, 11, 31, 22, 59, 45));
  assert.ok(futureDur);
  assert.equal(futureDur.isFuture, true);
  assert.equal(futureDur.totalDays, 0);
  assert.equal(futureDur.hours, 1);
  assert.equal(futureDur.minutes, 0);
  assert.equal(futureDur.seconds, 15);

  const defaults = normalizeWebsiteConfig({});
  assert.equal(defaults.home.showCounter, true);
  assert.equal(defaults.home.showTimerAllTabs, true);
  assert.equal(defaults.home.timerEyebrow, "Our Little Forever");
  assert.equal(defaults.home.timerPrefix, "Together for");
  assert.equal(defaults.home.counterUnits.hours, true);
  assert.equal(defaults.home.counterUnits.minutes, true);
  assert.equal(defaults.home.counterUnits.seconds, true);

  const customized = normalizeWebsiteConfig({
    home: {
      showTimerAllTabs: false,
      timerEyebrow: "Family Forever",
      timerPrefix: "Walking side by side",
      counterUnits: { hours: false, minutes: true, seconds: false },
    },
  });
  assert.equal(customized.home.showTimerAllTabs, false);
  assert.equal(customized.home.timerEyebrow, "Family Forever");
  assert.equal(customized.home.timerPrefix, "Walking side by side");
  assert.equal(customized.home.counterUnits.hours, false);
  assert.equal(customized.home.counterUnits.minutes, true);
  assert.equal(customized.home.counterUnits.seconds, false);

  const indexHtml = fs.readFileSync(path.join(repoRoot, "frontend", "index.html"), "utf8");
  const appJs = fs.readFileSync(path.join(repoRoot, "frontend", "js", "app.js"), "utf8");
  const editorJs = fs.readFileSync(path.join(repoRoot, "frontend", "js", "editor.js"), "utf8");
  const layoutCss = fs.readFileSync(path.join(repoRoot, "frontend", "css", "layout.css"), "utf8");

  assert.match(indexHtml, /id="world-live-timer"/);
  assert.match(indexHtml, /id="world-timer-readout"/);
  assert.doesNotMatch(indexHtml, /<img[^>]*\ssrc=""/i);

  assert.match(appJs, /#world-live-timer/);
  assert.match(appJs, /timerUnitLabel/);
  assert.match(appJs, /showTimerAllTabs/);
  assert.match(editorJs, /"st-home-timer-eye"/);
  assert.match(editorJs, /"st-home-timer-prefix"/);
  assert.match(layoutCss, /\.world-live-timer/);
  assert.match(layoutCss, /\.counter-live-clock-row/);

  assert.ok(en.recipient.timerEyebrowDefault && hi.recipient.timerEyebrowDefault);
  assert.ok(en.recipient.timerPrefixDefault && hi.recipient.timerPrefixDefault);
  assert.ok(en.recipient.timerUnits?.seconds && hi.recipient.timerUnits?.seconds);
  assert.ok(en.editor.form.showTimerAllTabs && hi.editor.form.showTimerAllTabs);
});

test("story/memories photo reveal and direct/embed music playback controls work cleanly", async () => {
  const musicMod = await import("../js/music.js");
  assert.equal(typeof musicMod.togglePlayPause, "function");

  const appJs = fs.readFileSync(path.join(repoRoot, "frontend", "js", "app.js"), "utf8");
  const fxJs = fs.readFileSync(path.join(repoRoot, "frontend", "js", "cinematic-effects.js"), "utf8");

  assert.match(appJs, /togglePlayPause\(\{\s*allowDefaultFallback:\s*isSampleDemo\s*\}\)/);
  assert.match(appJs, /if\s*\(embedInfo\)\s*\{/);
  assert.match(appJs, /window\.addEventListener\("our-world:tabchange"/);
  assert.match(fxJs, /getBoundingClientRect/);
});

test("nature mode replaces Flora Bloom with plant facts + Hold-to-Water game and Field Notes with falling-leaf note (no envelope, no I love you)", async () => {
  const floraMod = await import("../js/nature-flora.js");
  const notesMod = await import("../js/nature-field-notes.js");

  assert.equal(typeof floraMod.initNatureFlora, "function");
  assert.equal(typeof floraMod.cancelNatureFlora, "function");
  assert.equal(floraMod.BOTANICAL_SPECIES.length, 6);
  assert.equal(floraMod.WATERING_TIERS.length, 5);
  assert.ok(floraMod.WATERING_TIERS.some((tier) => tier.kind === "fruit"), "Watering game must include a fruit tier");

  // Ensure zero romantic "I love you" phrasing in Flora Bloom data
  const floraText = JSON.stringify(floraMod.BOTANICAL_SPECIES) + JSON.stringify(floraMod.WATERING_TIERS);
  assert.doesNotMatch(floraText, /i love you/i);

  assert.equal(typeof notesMod.initNatureFieldNotes, "function");
  assert.equal(typeof notesMod.cancelNatureFieldNotes, "function");
  assert.equal(notesMod.NATURE_LEAF_NOTES.length, 5);
  for (const leaf of notesMod.NATURE_LEAF_NOTES) {
    assert.ok(leaf.en?.title && leaf.en?.message && leaf.hi?.title && leaf.hi?.message, `Leaf ${leaf.id} needs EN & HI`);
  }
  const notesText = JSON.stringify(notesMod.NATURE_LEAF_NOTES);
  assert.doesNotMatch(notesText, /i love you|wax seal|envelope/i);

  const indexHtml = fs.readFileSync(path.join(repoRoot, "frontend", "index.html"), "utf8");
  const appJs = fs.readFileSync(path.join(repoRoot, "frontend", "js", "app.js"), "utf8");
  const natureCss = fs.readFileSync(path.join(repoRoot, "frontend", "css", "nature-modes.css"), "utf8");

  assert.match(indexHtml, /id="nature-field-notes-mount"/);
  assert.match(indexHtml, /css\/nature-modes\.css/);
  assert.doesNotMatch(indexHtml, /<img[^>]*\ssrc=""/i);
  assert.match(appJs, /initNatureFlora/);
  assert.match(appJs, /initNatureFieldNotes/);
  assert.match(natureCss, /@keyframes nn-leaf-fall/);
  assert.match(natureCss, /@keyframes nf-drop-fall/);
});
