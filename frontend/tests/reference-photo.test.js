import test from "node:test";
import assert from "node:assert/strict";
import { loadReferencePhoto, normalizeReferencePhotoUrl } from "../js/reference-photo.js";
import { demoWebsite, normalizeWebsiteConfig } from "../data/content.js";

test("reference photo URLs accept HTTP and HTTPS and reject malformed or unsupported protocols", () => {
  assert.equal(normalizeReferencePhotoUrl("https://images.example/pose.png"), "https://images.example/pose.png");
  assert.equal(normalizeReferencePhotoUrl("http://images.example/pose.jpg"), "http://images.example/pose.jpg");
  assert.throws(() => normalizeReferencePhotoUrl("not a URL"), /valid HTTP or HTTPS/);
  assert.throws(() => normalizeReferencePhotoUrl("javascript:alert(1)"), /Only HTTP and HTTPS/);
  assert.throws(() => normalizeReferencePhotoUrl("https://user:pass@images.example/a.png"), /login details/);
});

test("reference photo setting survives website config reloads without crossing website boundaries", () => {
  const first = normalizeWebsiteConfig({ ...demoWebsite, poseCamera: { referencePhotoUrl: "https://one.example/pose.png" } });
  const second = normalizeWebsiteConfig({ ...demoWebsite, poseCamera: { referencePhotoUrl: "https://two.example/pose.png" } });
  const reloadedFirst = normalizeWebsiteConfig(JSON.parse(JSON.stringify(first)));
  assert.equal(reloadedFirst.poseCamera.referencePhotoUrl, "https://one.example/pose.png");
  assert.equal(second.poseCamera.referencePhotoUrl, "https://two.example/pose.png");
  delete reloadedFirst.poseCamera.referencePhotoUrl;
  assert.equal(reloadedFirst.poseCamera.referencePhotoUrl, undefined);
  assert.equal(second.poseCamera.referencePhotoUrl, "https://two.example/pose.png");
});

test("reference image loading checks response type, CORS, size, and decode", async (t) => {
  const originalCreateImageBitmap = globalThis.createImageBitmap;
  t.after(() => { globalThis.createImageBitmap = originalCreateImageBitmap; });
  globalThis.createImageBitmap = async () => ({ width: 640, height: 480, close() {} });
  const response = (type = "image/png", body = new Blob(["pixels"], { type })) => ({
    ok: true,
    status: 200,
    headers: { get: (name) => name === "content-type" ? type : null },
    blob: async () => body,
  });
  const valid = await loadReferencePhoto("https://images.example/pose", { fetchImpl: async () => response() });
  assert.equal(valid.url, "https://images.example/pose");
  assert.equal(valid.blob.type, "image/png");

  await assert.rejects(loadReferencePhoto("https://images.example/pose", { fetchImpl: async () => response("text/html") }), /JPEG, PNG, or WebP/);
  await assert.rejects(loadReferencePhoto("https://images.example/pose", { fetchImpl: async () => ({ ...response(), ok: false, status: 404 }) }), /HTTP 404/);
  await assert.rejects(loadReferencePhoto("https://images.example/pose", { fetchImpl: async () => { throw new TypeError("CORS"); } }), /blocks cross-origin loading/);
  await assert.rejects(loadReferencePhoto("https://images.example/pose", { fetchImpl: async () => ({ ...response(), headers: { get: (name) => name === "content-length" ? String(11 * 1024 * 1024) : "image/png" } }) }), /10 MB/);
  globalThis.createImageBitmap = async () => { throw new Error("decode failed"); };
  await assert.rejects(loadReferencePhoto("https://images.example/pose", { fetchImpl: async () => response() }), /decode failed/);
});
