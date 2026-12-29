/**
 * Voice Notes — Privacy-by-design microphone recording, upload, editing & playback.
 *
 * Strictly scoped to recording, storage, playback, and creator captions.
 * No voice cloning, AI voice generation, voiceprints, speaker identification,
 * or external transcription.
 *
 * All microphone tracks are stopped immediately on stop, discard, completion,
 * unmount, or page hide. Audio never autoplays.
 */

import { t } from "./i18n.js";

export const MAX_VOICE_NOTE_DURATION_SEC = 180; // 3 minutes default
export const MAX_VOICE_NOTE_BYTES = 25 * 1024 * 1024; // Matches server MAX_MEDIA_BYTES

export const VOICE_NOTE_CONSENT_TEXT =
  "I confirm that this is my own voice or that I have obtained appropriate permission from every identifiable person whose voice is included. I have the necessary rights to record, upload, store and share this audio with the recipients I select.";

export const VOICE_NOTE_TITLE_SUGGESTIONS = {
  romantic: "A little message for you",
  friendship: "A message from your bestie",
  parents: "Things I wanted you to hear",
  family: "A memory in my voice",
  custom: "For the person who means so much to me",
};

export const PREFERRED_AUDIO_MIME_TYPES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/mp4",
  "audio/ogg;codecs=opus",
  "audio/ogg",
  "audio/wav",
];

export const DEFAULT_VOICE_NOTES_CONFIG = {
  enabled: false,
  title: "Voice Notes",
  subtitle: "Some memories deserve to be heard, not just remembered.",
  maxDurationSec: MAX_VOICE_NOTE_DURATION_SEC,
  items: [],
};

export function pickSupportedAudioMimeType(mediaRecorderCtor = null) {
  const ctor = mediaRecorderCtor
    || (typeof MediaRecorder !== "undefined" ? MediaRecorder : null);
  if (!ctor || typeof ctor.isTypeSupported !== "function") return "";
  for (const mime of PREFERRED_AUDIO_MIME_TYPES) {
    try {
      if (ctor.isTypeSupported(mime)) return mime;
    } catch {
      // Ignore individual MIME probe failures
    }
  }
  return "";
}

export function formatDuration(seconds) {
  const s = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

export function stopMediaStreamTracks(stream) {
  if (!stream || typeof stream.getTracks !== "function") return 0;
  let stopped = 0;
  for (const track of stream.getTracks()) {
    try {
      track.stop();
      stopped += 1;
    } catch {
      // Ignore already-stopped track errors
    }
  }
  return stopped;
}

export function normalizeVoiceNoteItem(raw, index = 0) {
  if (!raw || typeof raw !== "object") return null;
  const mediaId = typeof raw.mediaId === "string" ? raw.mediaId.trim() : "";
  if (!mediaId) return null;
  return {
    id: typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : `vn-${index + 1}`,
    mediaId,
    mimeType: typeof raw.mimeType === "string" ? raw.mimeType.split(";", 1)[0].trim() : "audio/webm",
    title: typeof raw.title === "string" && raw.title.trim() ? raw.title.trim().slice(0, 120) : `Voice Note ${index + 1}`,
    caption: typeof raw.caption === "string" ? raw.caption.slice(0, 260) : "",
    recordedDate: typeof raw.recordedDate === "string" ? raw.recordedDate.slice(0, 40) : "",
    label: typeof raw.label === "string" ? raw.label.slice(0, 60) : "",
    durationSec: Math.max(0, Math.min(3600, Math.round(Number(raw.durationSec) || 0))),
  };
}

export function normalizeVoiceNotesConfig(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const maxDurationSec = Math.max(15, Math.min(600, Math.round(Number(src.maxDurationSec) || MAX_VOICE_NOTE_DURATION_SEC)));
  const items = Array.isArray(src.items)
    ? src.items.map((item, i) => normalizeVoiceNoteItem(item, i)).filter(Boolean)
    : [];
  return {
    enabled: Boolean(src.enabled),
    title: typeof src.title === "string" && src.title.trim() ? src.title.trim().slice(0, 100) : DEFAULT_VOICE_NOTES_CONFIG.title,
    subtitle: typeof src.subtitle === "string" && src.subtitle.trim() ? src.subtitle.trim().slice(0, 200) : DEFAULT_VOICE_NOTES_CONFIG.subtitle,
    maxDurationSec,
    items,
  };
}

export function reorderVoiceNotes(items, fromIndex, toIndex) {
  const list = Array.isArray(items) ? [...items] : [];
  if (fromIndex < 0 || fromIndex >= list.length || toIndex < 0 || toIndex >= list.length || fromIndex === toIndex) {
    return list;
  }
  const [moved] = list.splice(fromIndex, 1);
  list.splice(toIndex, 0, moved);
  return list;
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => {
    if (k === "className") node.className = v;
    else if (k === "textContent") node.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (v !== undefined && v !== null && v !== false) {
      node.setAttribute(k, v === true ? "" : String(v));
    }
  });
  children.forEach((child) => {
    if (child == null) return;
    node.append(typeof child === "string" ? document.createTextNode(child) : child);
  });
  return node;
}

/**
 * Recipient-facing accessible Voice Notes player. Never autoplays.
 */
export function renderVoiceNotesPlayer({ mount, config = {}, getMediaUrl } = {}) {
  if (!mount || typeof document === "undefined") return null;
  const cfg = normalizeVoiceNotesConfig(config);
  mount.replaceChildren();

  if (!cfg.enabled || !cfg.items.length) {
    mount.hidden = true;
    return null;
  }
  mount.hidden = false;

  const header = el("header", { className: "vn-header" }, [
    el("p", { className: "vn-eyebrow", textContent: "Voice keepsakes" }),
    el("h1", { textContent: cfg.title }),
    el("p", { className: "vn-subtitle", textContent: cfg.subtitle }),
  ]);

  const list = el("div", { className: "vn-list" });
  let activeAudio = null;
  let activeBtn = null;

  cfg.items.forEach((note) => {
    const audio = el("audio", { preload: "metadata" });
    audio.autoplay = false;
    let loadedUrl = false;

    const playBtn = el("button", {
      type: "button",
      className: "vn-play-btn",
      "aria-label": `${t("voiceNotes.play")} ${note.title}`,
      textContent: `▶ ${t("voiceNotes.play")}`,
    });

    const progress = el("input", {
      type: "range",
      className: "vn-progress",
      min: "0",
      max: String(note.durationSec || 100),
      step: "0.1",
      "aria-label": `Seek ${note.title}`,
    });
    progress.value = "0";

    const timeLabel = el("span", {
      className: "vn-time",
      textContent: `00:00 / ${formatDuration(note.durationSec)}`,
    });

    audio.addEventListener("loadedmetadata", () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        progress.max = String(audio.duration);
        timeLabel.textContent = `${formatDuration(audio.currentTime)} / ${formatDuration(audio.duration)}`;
      }
    });
    audio.addEventListener("timeupdate", () => {
      progress.value = String(audio.currentTime || 0);
      const total = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : note.durationSec;
      timeLabel.textContent = `${formatDuration(audio.currentTime)} / ${formatDuration(total)}`;
    });
    audio.addEventListener("ended", () => {
      playBtn.textContent = "▶ Play";
      playBtn.setAttribute("aria-label", `Play ${note.title}`);
    });
    progress.addEventListener("input", () => {
      if (Number.isFinite(audio.duration)) audio.currentTime = Number(progress.value);
    });

    playBtn.addEventListener("click", async () => {
      if (!audio.paused) {
        audio.pause();
        playBtn.textContent = "▶ Play";
        playBtn.setAttribute("aria-label", `Play ${note.title}`);
        return;
      }
      if (activeAudio && activeAudio !== audio) {
        activeAudio.pause();
        if (activeBtn) activeBtn.textContent = "▶ Play";
      }
      if (!loadedUrl && getMediaUrl) {
        playBtn.disabled = true;
        const url = await getMediaUrl(note.mediaId).catch(() => null);
        playBtn.disabled = false;
        if (!url) {
          timeLabel.textContent = "Audio unavailable";
          return;
        }
        audio.src = url;
        loadedUrl = true;
      }
      try {
        await audio.play();
        activeAudio = audio;
        activeBtn = playBtn;
        playBtn.textContent = "⏸ Pause";
        playBtn.setAttribute("aria-label", `Pause ${note.title}`);
      } catch {
        timeLabel.textContent = "Playback failed";
      }
    });

    const wave = el("div", { className: "vn-wave", "aria-hidden": "true" }, [
      el("span"), el("span"), el("span"), el("span"), el("span"),
      el("span"), el("span"), el("span"), el("span"), el("span"),
    ]);

    list.append(el("article", { className: "vn-card" }, [
      el("div", { className: "vn-card-head" }, [
        note.label ? el("span", { className: "vn-tag", textContent: note.label }) : null,
        note.recordedDate ? el("small", { className: "vn-date", textContent: note.recordedDate }) : null,
      ]),
      el("h3", { textContent: note.title }),
      note.caption ? el("p", { className: "vn-caption", textContent: note.caption }) : null,
      wave,
      el("div", { className: "vn-controls" }, [playBtn, progress, timeLabel]),
      audio,
    ]));
  });

  const reportLink = el("p", { className: "vn-report-note" }, [
    "Hearing a voice shared without permission? ",
    el("a", { href: "/content-rules.html#report-audio", textContent: "Report this recording" }),
    ".",
  ]);

  mount.append(header, list, reportLink);
  return { count: cfg.items.length };
}

/**
 * Builds the standalone Voice Notes tab inside the website editor.
 * Returns a DOM element with a `.cleanup()` method to guarantee mic tracks stop on unmount.
 */
export function createVoiceNotesEditorSection({
  voiceNotes,
  relationshipGroup = "custom",
  websiteId,
  onChange,
  uploadVoiceNote,
  deleteMedia,
  getMediaUrl,
}) {
  const cfg = normalizeVoiceNotesConfig(voiceNotes);
  Object.assign(voiceNotes, cfg);

  const suggestedTitle = VOICE_NOTE_TITLE_SUGGESTIONS[relationshipGroup] || VOICE_NOTE_TITLE_SUGGESTIONS.custom;
  let recorder = null;
  let stream = null;
  let chunks = [];
  let pendingBlob = null;
  let pendingMime = "";
  let pendingUrl = "";
  let elapsedSec = 0;
  let timerId = null;
  let replacingIndex = -1;

  const statusEl = el("p", { className: "vn-status", role: "status", "aria-live": "polite" });
  const recBadge = el("span", { className: "vn-rec-indicator", hidden: true, textContent: "● Recording" });
  const timerEl = el("span", { className: "vn-timer", textContent: `00:00 / ${formatDuration(voiceNotes.maxDurationSec)}` });
  const previewWrap = el("div", { className: "vn-preview-wrap", hidden: true });
  const previewAudio = el("audio", { controls: true, preload: "metadata" });
  previewAudio.autoplay = false;
  previewWrap.append(previewAudio);

  const consentCheck = el("input", { type: "checkbox", id: "vn-consent-check" });
  consentCheck.checked = false; // Unchecked by default

  const titleInput = el("input", { type: "text", placeholder: suggestedTitle });
  titleInput.value = suggestedTitle;
  const captionInput = el("input", { type: "text", placeholder: "Short caption or context (optional)…" });
  const dateInput = el("input", { type: "date" });
  dateInput.value = new Date().toISOString().slice(0, 10);

  const startBtn = el("button", { type: "button", className: "entry-button", textContent: t("voiceNotes.startRecording") });
  const pauseBtn = el("button", { type: "button", className: "btn-ghost", textContent: t("voiceNotes.pause"), hidden: true });
  const resumeBtn = el("button", { type: "button", className: "btn-ghost", textContent: t("voiceNotes.resume"), hidden: true });
  const stopBtn = el("button", { type: "button", className: "btn-ghost", textContent: t("voiceNotes.stop"), hidden: true });
  const retakeBtn = el("button", { type: "button", className: "btn-ghost", textContent: t("voiceNotes.retake"), hidden: true });
  const discardBtn = el("button", { type: "button", className: "btn-ghost", textContent: t("voiceNotes.discard"), hidden: true });
  const saveBtn = el("button", { type: "button", className: "entry-button", textContent: t("voiceNotes.save"), hidden: true });

  const listWrap = el("div", { className: "vn-editor-list" });

  function clearTimer() {
    if (timerId) {
      window.clearInterval(timerId);
      timerId = null;
    }
  }

  function releasePendingPreview() {
    if (pendingUrl) {
      try { URL.revokeObjectURL(pendingUrl); } catch {}
      pendingUrl = "";
    }
    pendingBlob = null;
    pendingMime = "";
    previewAudio.removeAttribute("src");
    previewWrap.hidden = true;
  }

  function stopHardware() {
    clearTimer();
    stopMediaStreamTracks(stream);
    stream = null;
    recorder = null;
    recBadge.hidden = true;
  }

  function resetControls() {
    startBtn.hidden = false;
    pauseBtn.hidden = true;
    resumeBtn.hidden = true;
    stopBtn.hidden = true;
    retakeBtn.hidden = !pendingBlob;
    discardBtn.hidden = !pendingBlob;
    saveBtn.hidden = !pendingBlob;
  }

  async function startRecording() {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      replacingIndex = -1;
      statusEl.textContent = "Voice recording is not supported in this browser. Try the latest Chrome, Edge, Firefox, or Safari.";
      return;
    }
    releasePendingPreview();
    chunks = [];
    elapsedSec = 0;
    timerEl.textContent = `00:00 / ${formatDuration(voiceNotes.maxDurationSec)}`;
    statusEl.textContent = "Requesting microphone permission…";

    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      replacingIndex = -1;
      statusEl.textContent = err?.name === "NotAllowedError"
        ? t("voiceNotes.micDenied")
        : "Could not access a microphone on this device.";
      return;
    }

    const mime = pickSupportedAudioMimeType();
    try {
      recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
    } catch {
      recorder = new MediaRecorder(stream);
    }
    pendingMime = (recorder.mimeType || mime || "audio/webm").split(";", 1)[0].trim();

    recorder.addEventListener("dataavailable", (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    });
    recorder.addEventListener("stop", () => {
      const recordedMime = pendingMime || "audio/webm";
      pendingBlob = new Blob(chunks, { type: recordedMime });
      stopHardware();
      if (pendingBlob.size > 0) {
        pendingUrl = URL.createObjectURL(pendingBlob);
        previewAudio.src = pendingUrl;
        previewWrap.hidden = false;
        statusEl.textContent = "Recording ready. Listen to your preview, then confirm permission and click Save.";
      } else {
        statusEl.textContent = "Recording was empty. Please try again.";
      }
      resetControls();
    });

    recorder.start(250);
    recBadge.hidden = false;
    startBtn.hidden = true;
    pauseBtn.hidden = false;
    resumeBtn.hidden = true;
    stopBtn.hidden = false;
    retakeBtn.hidden = true;
    discardBtn.hidden = true;
    saveBtn.hidden = true;
    statusEl.textContent = "Recording in progress…";

    timerId = window.setInterval(() => {
      if (recorder?.state !== "recording") return;
      elapsedSec += 1;
      timerEl.textContent = `${formatDuration(elapsedSec)} / ${formatDuration(voiceNotes.maxDurationSec)}`;
      if (elapsedSec >= voiceNotes.maxDurationSec) {
        statusEl.textContent = "Maximum recording duration reached.";
        recorder.stop();
      }
    }, 1000);
  }

  startBtn.addEventListener("click", () => { void startRecording(); });
  pauseBtn.addEventListener("click", () => {
    if (recorder?.state === "recording") {
      recorder.pause();
      recBadge.hidden = true;
      pauseBtn.hidden = true;
      resumeBtn.hidden = false;
      statusEl.textContent = "Recording paused.";
    }
  });
  resumeBtn.addEventListener("click", () => {
    if (recorder?.state === "paused") {
      recorder.resume();
      recBadge.hidden = false;
      pauseBtn.hidden = false;
      resumeBtn.hidden = true;
      statusEl.textContent = "Recording resumed…";
    }
  });
  stopBtn.addEventListener("click", () => {
    if (recorder && recorder.state !== "inactive") recorder.stop();
  });
  retakeBtn.addEventListener("click", () => {
    releasePendingPreview();
    consentCheck.checked = false;
    void startRecording();
  });
  discardBtn.addEventListener("click", () => {
    stopHardware();
    releasePendingPreview();
    replacingIndex = -1;
    consentCheck.checked = false;
    timerEl.textContent = `00:00 / ${formatDuration(voiceNotes.maxDurationSec)}`;
    statusEl.textContent = "Recording discarded. Microphone released.";
    resetControls();
  });

  saveBtn.addEventListener("click", async () => {
    if (!pendingBlob) return;
    if (!websiteId) {
      statusEl.textContent = "Please save this website before uploading a voice note.";
      return;
    }
    if (!consentCheck.checked) {
      statusEl.textContent = "Please check the permission confirmation box before saving.";
      consentCheck.focus();
      return;
    }
    if (pendingBlob.size > MAX_VOICE_NOTE_BYTES) {
      statusEl.textContent = "Recording exceeds the 25 MB upload limit.";
      return;
    }
    saveBtn.disabled = true;
    statusEl.textContent = "Uploading voice note securely…";
    try {
      const saved = await uploadVoiceNote(websiteId, pendingBlob);
      const entry = {
        id: replacingIndex >= 0 ? voiceNotes.items[replacingIndex].id : `vn-${Date.now().toString(36)}`,
        mediaId: saved.id,
        mimeType: saved.mimeType,
        title: titleInput.value.trim() || suggestedTitle,
        caption: captionInput.value.trim(),
        recordedDate: dateInput.value || new Date().toISOString().slice(0, 10),
        label: "",
        durationSec: elapsedSec,
      };
      if (replacingIndex >= 0) {
        const old = voiceNotes.items[replacingIndex];
        voiceNotes.items[replacingIndex] = entry;
        replacingIndex = -1;
        if (old?.mediaId && deleteMedia) await deleteMedia(old.mediaId).catch(() => {});
      } else {
        voiceNotes.items.push(entry);
      }
      voiceNotes.enabled = true;
      releasePendingPreview();
      consentCheck.checked = false;
      captionInput.value = "";
      statusEl.textContent = "Voice note saved privately to this website.";
      resetControls();
      onChange?.();
      renderList();
    } catch (err) {
      statusEl.textContent = err?.message || "Upload failed. No duplicate record was saved.";
    } finally {
      saveBtn.disabled = false;
    }
  });

  function renderList() {
    listWrap.replaceChildren();
    if (!voiceNotes.items.length) {
      listWrap.append(el("p", { className: "field-hint", textContent: "No voice notes recorded yet." }));
      return;
    }
    voiceNotes.items.forEach((note, index) => {
      const miniAudio = el("audio", { controls: true, preload: "metadata" });
      miniAudio.autoplay = false;
      getMediaUrl?.(note.mediaId).then((u) => { if (u) miniAudio.src = u; }).catch(() => {});

      const editTitle = el("input", { type: "text" });
      editTitle.value = note.title || "";
      editTitle.addEventListener("input", () => { note.title = editTitle.value; onChange?.(); });

      listWrap.append(el("div", { className: "vn-editor-item" }, [
        editTitle,
        el("small", { className: "field-hint", textContent: `${note.recordedDate || "Undated"} · ${formatDuration(note.durationSec)}` }),
        miniAudio,
        el("div", { className: "vn-editor-actions" }, [
          el("button", {
            type: "button",
            className: "btn-ghost",
            textContent: "↑",
            disabled: index === 0,
            "aria-label": "Move voice note up",
            onClick: () => {
              voiceNotes.items = reorderVoiceNotes(voiceNotes.items, index, index - 1);
              onChange?.();
              renderList();
            },
          }),
          el("button", {
            type: "button",
            className: "btn-ghost",
            textContent: "↓",
            disabled: index === voiceNotes.items.length - 1,
            "aria-label": "Move voice note down",
            onClick: () => {
              voiceNotes.items = reorderVoiceNotes(voiceNotes.items, index, index + 1);
              onChange?.();
              renderList();
            },
          }),
          el("button", {
            type: "button",
            className: "btn-ghost",
            textContent: "Replace",
            onClick: () => {
              replacingIndex = index;
              titleInput.value = note.title || suggestedTitle;
              captionInput.value = note.caption || "";
              void startRecording();
            },
          }),
          el("button", {
            type: "button",
            className: "btn-ghost",
            textContent: "Delete",
            onClick: async () => {
              if (!window.confirm(`Delete voice note "${note.title}"?`)) return;
              const removed = voiceNotes.items.splice(index, 1)[0];
              onChange?.();
              renderList();
              if (removed?.mediaId && deleteMedia) await deleteMedia(removed.mediaId).catch(() => {});
            },
          }),
        ]),
      ]));
    });
  }

  const cleanup = () => {
    stopHardware();
    releasePendingPreview();
    replacingIndex = -1;
  };
  if (typeof window !== "undefined") {
    window.addEventListener("pagehide", cleanup, { once: true });
    window.addEventListener("beforeunload", cleanup, { once: true });
  }

  renderList();

  const root = el("div", { className: "vn-editor-shell" }, [
    el("h3", { textContent: "Voice Notes" }),
    el("p", { className: "field-hint", textContent: "Some memories deserve to be heard, not just remembered. Microphone access is only requested when you click Start Recording." }),
    el("div", { className: "vn-privacy-notice" }, [
      el("p", { textContent: "Audio stays locally in your browser until you click Save. Saved recordings are stored privately for this website (not subject to the 10-day image expiry) and kept until you delete the note, website, or account." }),
      el("p", { textContent: "No voice cloning, AI generation, speaker identification, or automatic transcription is performed." }),
    ]),
    el("div", { className: "vn-recorder-bar" }, [recBadge, timerEl]),
    el("div", { className: "vn-btn-row" }, [startBtn, pauseBtn, resumeBtn, stopBtn, retakeBtn, discardBtn, saveBtn]),
    previewWrap,
    el("div", { className: "form-field" }, [el("label", { textContent: "Voice note title" }), titleInput]),
    el("div", { className: "form-field" }, [el("label", { textContent: "Caption (optional)" }), captionInput]),
    el("div", { className: "form-field" }, [el("label", { textContent: "Recording date" }), dateInput]),
    el("label", { className: "vn-consent-label" }, [
      consentCheck,
      el("span", { textContent: VOICE_NOTE_CONSENT_TEXT }),
    ]),
    el("small", { className: "field-hint" }, [
      "Separate from cookie consent. ",
      el("a", { href: "/content-rules.html#report-audio", target: "_blank", rel: "noopener noreferrer", textContent: "Report unauthorized audio" }),
    ]),
    statusEl,
    listWrap,
  ]);
  root.cleanup = cleanup;
  return root;
}
