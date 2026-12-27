/**
 * Pose Recreation — On-Device Camera Experience.
 * Uses MediaDevices API + Canvas composition. Zero server uploads.
 * Never requests camera access until the user explicitly taps "Open camera".
 * Stops all camera tracks cleanly when leaving the section or stopping.
 */

let activeStream = null;

export function stopPoseCamera() {
  if (activeStream) {
    activeStream.getTracks().forEach((track) => track.stop());
    activeStream = null;
  }
}

export function initPoseCamera({ mount, config }) {
  if (!mount) return;
  stopPoseCamera();
  mount.replaceChildren();

  const refUrl = (config?.referencePhotoUrl || "").trim();
  const root = document.createElement("div");
  root.className = "pose-camera-shell";

  const status = document.createElement("p");
  status.className = "pose-status";
  status.textContent = refUrl
    ? "Match the pose in the reference photo using your front camera. Everything stays on your device."
    : "Add a reference photo URL in the Creator Studio (Surprises tab) to enable pose matching. You can still test the front camera below.";

  const stage = document.createElement("div");
  stage.className = "pose-stage";

  const video = document.createElement("video");
  video.className = "pose-video";
  video.autoplay = true;
  video.playsInline = true;
  video.muted = true;
  video.hidden = true;

  const overlay = document.createElement("img");
  overlay.className = "pose-overlay";
  overlay.alt = "Reference pose overlay";
  overlay.crossOrigin = "anonymous";
  overlay.hidden = !refUrl;
  if (refUrl) overlay.src = refUrl;

  const placeholder = document.createElement("div");
  placeholder.className = "pose-placeholder";
  placeholder.textContent = refUrl ? "Camera preview will appear here" : "Camera preview (no reference photo set)";

  stage.append(placeholder, video, overlay);

  // Opacity slider for overlay
  const opacityRow = document.createElement("div");
  opacityRow.className = "pose-opacity-row";
  opacityRow.hidden = !refUrl;
  const opacityId = "pose-opacity-range";
  const opacityLabel = document.createElement("label");
  opacityLabel.textContent = "Overlay opacity";
  opacityLabel.setAttribute("for", opacityId);
  const opacityInput = document.createElement("input");
  opacityInput.type = "range";
  opacityInput.id = opacityId;
  opacityInput.min = "0";
  opacityInput.max = "0.9";
  opacityInput.step = "0.05";
  opacityInput.value = "0.4";
  opacityInput.setAttribute("aria-valuetext", "40%");
  const opacityValue = document.createElement("output");
  opacityValue.className = "pose-opacity-val";
  opacityValue.setAttribute("for", opacityId);
  opacityValue.textContent = "40%";
  overlay.style.opacity = opacityInput.value;
  opacityInput.addEventListener("input", () => {
    overlay.style.opacity = opacityInput.value;
    const pct = `${Math.round(Number(opacityInput.value) * 100)}%`;
    opacityValue.textContent = pct;
    opacityInput.setAttribute("aria-valuetext", pct);
  });
  opacityRow.append(opacityLabel, opacityInput, opacityValue);

  // Controls
  const controls = document.createElement("div");
  controls.className = "pose-controls";

  const openBtn = document.createElement("button");
  openBtn.type = "button";
  openBtn.className = "entry-button";
  openBtn.textContent = "Open camera";

  const switchBtn = document.createElement("button");
  switchBtn.type = "button";
  switchBtn.className = "editor-reset";
  switchBtn.textContent = "Switch camera";
  switchBtn.hidden = true;

  const captureBtn = document.createElement("button");
  captureBtn.type = "button";
  captureBtn.className = "entry-button";
  captureBtn.textContent = "Capture";
  captureBtn.hidden = true;

  const retakeBtn = document.createElement("button");
  retakeBtn.type = "button";
  retakeBtn.className = "editor-reset";
  retakeBtn.textContent = "Retake";
  retakeBtn.hidden = true;

  const downloadBtn = document.createElement("button");
  downloadBtn.type = "button";
  downloadBtn.className = "editor-reset";
  downloadBtn.textContent = "Download composition";
  downloadBtn.hidden = true;

  controls.append(openBtn, switchBtn, captureBtn, retakeBtn, downloadBtn);

  // Result composition & before/after slider
  const resultWrap = document.createElement("div");
  resultWrap.className = "pose-result";
  resultWrap.hidden = true;

  const compCanvas = document.createElement("canvas");
  compCanvas.className = "pose-canvas";

  const captionInput = document.createElement("input");
  captionInput.type = "text";
  captionInput.className = "pose-caption-input";
  captionInput.placeholder = "Add an optional caption…";
  captionInput.setAttribute("aria-label", "Add an optional caption for your pose composition");

  resultWrap.append(compCanvas, captionInput);

  let lastCapturedCanvas = null;

  function renderComposition() {
    if (!lastCapturedCanvas) return;
    const w = lastCapturedCanvas.width;
    const h = lastCapturedCanvas.height;
    const hasRef = Boolean(refUrl && overlay.complete && overlay.naturalWidth);
    const pad = 24;
    const captionH = 68;
    compCanvas.width = hasRef ? w * 2 + pad * 3 : w + pad * 2;
    compCanvas.height = h + pad * 2 + captionH;

    const ctx = compCanvas.getContext("2d");
    ctx.fillStyle = "#0e080c";
    ctx.fillRect(0, 0, compCanvas.width, compCanvas.height);

    if (hasRef) {
      ctx.drawImage(overlay, pad, pad, w, h);
      ctx.drawImage(lastCapturedCanvas, pad * 2 + w, pad, w, h);
    } else {
      ctx.drawImage(lastCapturedCanvas, pad, pad, w, h);
    }

    ctx.fillStyle = "#e8c4a2";
    ctx.font = '600 22px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = "center";
    const text = captionInput.value.trim() || "Our Little World";
    ctx.fillText(text, compCanvas.width / 2, h + pad + 34);
    ctx.fillStyle = "#b9a8ae";
    ctx.font = '400 13px "DM Sans", sans-serif';
    ctx.fillText(new Date().toLocaleDateString(), compCanvas.width / 2, h + pad + 56);
  }

  captionInput.addEventListener("input", renderComposition);

  let currentFacing = "user";

  async function startCameraStream(facing = "user") {
    if (!navigator.mediaDevices?.getUserMedia) {
      status.textContent = window.isSecureContext
        ? "Camera access is not supported in this browser."
        : "Camera access requires HTTPS or localhost. Open this site over HTTPS to use the camera on your phone.";
      return;
    }
    try {
      stopPoseCamera();
      stage.classList.add("is-loading");
      status.textContent = `Requesting ${facing === "user" ? "front" : "rear"} camera permission…`;
      activeStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facing } },
        audio: false,
      });
      currentFacing = facing;
      stage.classList.remove("is-loading");
      video.srcObject = activeStream;
      video.style.transform = facing === "user" ? "scaleX(-1)" : "none";
      video.hidden = false;
      placeholder.hidden = true;
      openBtn.hidden = true;
      switchBtn.hidden = false;
      captureBtn.hidden = false;
      status.textContent = "Align your pose and tap Capture.";
      captureBtn.focus();
    } catch (err) {
      stage.classList.remove("is-loading");
      if (err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError") {
        status.textContent = "Camera permission denied. Allow camera access in your browser settings to try again.";
      } else if (err?.name === "NotFoundError" || err?.name === "DevicesNotFoundError") {
        status.textContent = "No camera was found on this device.";
      } else {
        status.textContent = "Could not start the camera on this device.";
      }
    }
  }

  openBtn.addEventListener("click", () => startCameraStream(currentFacing));
  switchBtn.addEventListener("click", () => {
    startCameraStream(currentFacing === "user" ? "environment" : "user");
  });

  captureBtn.addEventListener("click", () => {
    if (!video.videoWidth) return;
    const cap = document.createElement("canvas");
    cap.width = 480;
    cap.height = Math.round((video.videoHeight / video.videoWidth) * 480);
    const ctx = cap.getContext("2d");
    // Mirror front camera only for natural selfie feel
    if (currentFacing === "user") {
      ctx.translate(cap.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, cap.width, cap.height);
    lastCapturedCanvas = cap;

    stopPoseCamera();
    video.hidden = true;
    switchBtn.hidden = true;
    captureBtn.hidden = true;
    retakeBtn.hidden = false;
    downloadBtn.hidden = false;
    resultWrap.hidden = false;
    renderComposition();
    status.textContent = "Captured locally! Add a caption or download your composition.";
    downloadBtn.focus();
  });

  retakeBtn.addEventListener("click", () => {
    resultWrap.hidden = true;
    retakeBtn.hidden = true;
    downloadBtn.hidden = true;
    openBtn.hidden = false;
    placeholder.hidden = false;
    status.textContent = "Tap Open camera to try again.";
    openBtn.focus();
  });

  downloadBtn.addEventListener("click", () => {
    if (!lastCapturedCanvas) return;
    const a = document.createElement("a");
    a.href = compCanvas.toDataURL("image/png");
    a.download = `pose-recreation-${Date.now()}.png`;
    a.click();
  });

  root.append(status, stage, opacityRow, controls, resultWrap);
  mount.append(root);
}
