const MAX_REFERENCE_BYTES = 10 * 1024 * 1024;
const SUPPORTED_REFERENCE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function normalizeReferencePhotoUrl(value) {
  const raw = String(value || "").trim();
  if (!raw) throw new Error("Enter an image URL first.");
  let url;
  try { url = new URL(raw); } catch { throw new Error("Enter a valid HTTP or HTTPS image URL."); }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Only HTTP and HTTPS image URLs are supported.");
  }
  if (url.username || url.password) throw new Error("Image URLs cannot contain login details.");
  return url.href;
}

export async function loadReferencePhoto(value, { fetchImpl = fetch, timeoutMs = 12000 } = {}) {
  const url = normalizeReferencePhotoUrl(value);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, {
      mode: "cors",
      credentials: "omit",
      redirect: "follow",
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`The image could not be loaded (HTTP ${response.status}).`);
    const type = String(response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    if (!SUPPORTED_REFERENCE_TYPES.has(type)) throw new Error("Use a JPEG, PNG, or WebP image.");
    const declaredSize = Number(response.headers.get("content-length") || 0);
    if (declaredSize > MAX_REFERENCE_BYTES) throw new Error("The image must be 10 MB or smaller.");
    const blob = await response.blob();
    if (!blob.size || blob.size > MAX_REFERENCE_BYTES) throw new Error("The image must be between 1 byte and 10 MB.");
    const image = await createImageBitmap(blob);
    try {
      if (!image.width || !image.height || image.width > 12000 || image.height > 12000) {
        throw new Error("This image has unsupported dimensions.");
      }
    } finally {
      image.close?.();
    }
    return { url, blob };
  } catch (error) {
    if (error?.name === "AbortError") throw new Error("The image took too long to load. Check the link and try again.");
    if (error instanceof TypeError) throw new Error("The image link is unavailable or blocks cross-origin loading (CORS). Use a public image URL that allows CORS.");
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export function createReferencePhotoEditor({ value = "", onApply, onClear, labels }) {
  const wrap = document.createElement("div");
  wrap.className = "reference-photo-editor";
  const row = document.createElement("div");
  row.className = "reference-photo-controls";
  const input = document.createElement("input");
  input.type = "url";
  input.inputMode = "url";
  input.autocomplete = "url";
  input.placeholder = labels.placeholder;
  input.setAttribute("aria-label", labels.title);
  input.value = value;
  const apply = document.createElement("button");
  apply.type = "button";
  apply.className = "editor-reset";
  apply.textContent = labels.apply;
  const clear = document.createElement("button");
  clear.type = "button";
  clear.className = "editor-reset";
  clear.textContent = labels.clear;
  clear.hidden = !value;
  const status = document.createElement("p");
  status.className = "reference-photo-status";
  status.setAttribute("role", "status");
  const preview = document.createElement("img");
  preview.className = "reference-photo-preview";
  preview.alt = labels.previewAlt;
  preview.hidden = true;
  row.append(input, apply, clear);
  wrap.append(row, status, preview);
  let previewUrl = "";
  let requestId = 0;

  const setPreview = (blob) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(blob);
    preview.src = previewUrl;
    preview.hidden = false;
  };
  const applyValue = async () => {
    const id = ++requestId;
    apply.disabled = true;
    status.textContent = labels.loading;
    try {
      const result = await loadReferencePhoto(input.value);
      if (id !== requestId) return;
      await onApply(result.url);
      setPreview(result.blob);
      input.value = result.url;
      clear.hidden = false;
      status.textContent = labels.loaded;
    } catch (error) {
      if (id === requestId) status.textContent = error.message || labels.failed;
    } finally {
      if (id === requestId) apply.disabled = false;
    }
  };
  apply.addEventListener("click", applyValue);
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") { event.preventDefault(); applyValue(); }
  });
  clear.addEventListener("click", async () => {
    requestId += 1;
    await onClear();
    input.value = "";
    preview.removeAttribute("src");
    preview.hidden = true;
    clear.hidden = true;
    status.textContent = labels.cleared;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = "";
  });
  if (value) applyValue();
  return wrap;
}
