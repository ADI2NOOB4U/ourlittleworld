import { SUPPORT_CONFIG } from "../data/support-config.js";

const PUBLIC_ROUTES = new Set(["feedback", "contact", "support"]);
const UPI_PLACEHOLDER = "ADD_YOUR_UPI_ID";
const copyFeedbackTimers = new WeakMap();

import { getApiBase } from "./api-base.js";
import { createTurnstileWidget } from "./turnstile.js";

function apiBase() {
  return getApiBase();
}

async function copyText(text, button) {
  let copied = false;
  try {
    await navigator.clipboard.writeText(text);
    copied = true;
  } catch {
    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.append(textarea);
      try {
        textarea.select();
        copied = document.execCommand("copy");
      } finally {
        textarea.remove();
      }
    } catch {
      copied = false;
    }
  }
  if (!button) return copied;

  if (!button.dataset.copyOriginalText) button.dataset.copyOriginalText = button.textContent;
  const original = button.dataset.copyOriginalText;
  const previousTimer = copyFeedbackTimers.get(button);
  if (previousTimer) window.clearTimeout(previousTimer);
  button.textContent = copied ? "Copied" : "Copy unavailable";
  button.classList.toggle("is-copied", copied);
  copyFeedbackTimers.set(button, window.setTimeout(() => {
    button.textContent = original;
    button.classList.remove("is-copied");
    copyFeedbackTimers.delete(button);
  }, 1800));
  return copied;
}

function initRouteSections() {
  const showRoute = () => {
    const route = window.location.hash.slice(1);
    document.querySelectorAll("[data-public-page]").forEach((page) => {
      page.hidden = page.id !== `public-${route}`;
    });
    if (PUBLIC_ROUTES.has(route)) {
      window.setTimeout(() => document.querySelector(`#public-${route}`)?.scrollIntoView({ block: "start" }), 0);
    }
  };
  showRoute();
  window.addEventListener("hashchange", showRoute);
  document.querySelectorAll("[data-public-link]").forEach((link) => {
    link.addEventListener("click", () => {
      document.querySelector("#landing-mobile-menu")?.setAttribute("hidden", "");
    });
  });
}

function initCopyButtons() {
  document.querySelectorAll("[data-copy-email]").forEach((button) => {
    button.addEventListener("click", () => copyText("adityasam2007@gmail.com", button));
  });
  document.querySelectorAll("[data-copy-upi]").forEach((button) => {
    button.addEventListener("click", () => copyText(SUPPORT_CONFIG.UPI_ID, button));
  });
}

function initSupport() {
  const placeholder = !SUPPORT_CONFIG.UPI_ID
    || SUPPORT_CONFIG.UPI_ID === UPI_PLACEHOLDER
    || !/^.+@.+$/.test(SUPPORT_CONFIG.UPI_ID);
  const comingSoon = document.querySelector("#support-coming-soon");
  const configured = document.querySelector("#support-configured");
  const qr = document.querySelector("#support-qr");
  const qrPlaceholder = document.querySelector("#support-qr-placeholder");
  const upiText = document.querySelector("#support-upi-id");
  const upiLink = document.querySelector("#support-upi-link");
  const copyButton = document.querySelector("[data-copy-upi]");

  comingSoon.hidden = !placeholder;
  configured.hidden = placeholder;
  if (copyButton) {
    copyButton.disabled = placeholder;
    copyButton.hidden = placeholder;
  }
  if (upiLink) upiLink.hidden = placeholder;
  if (qr && placeholder) {
    qr.removeAttribute("src");
    qr.hidden = true;
  }
  qrPlaceholder.hidden = !placeholder;

  if (placeholder) return;
  upiText.textContent = SUPPORT_CONFIG.UPI_ID;
  const qrPath = SUPPORT_CONFIG.UPI_QR_IMAGE?.trim();
  if (qr && qrPath) {
    qr.src = qrPath;
    qr.hidden = false;
  } else if (qr) {
    qr.hidden = true;
  }
  const intent = `upi://pay?pa=${encodeURIComponent(SUPPORT_CONFIG.UPI_ID)}&pn=${encodeURIComponent("Our Little World")}&cu=INR`;
  upiLink.href = intent;
  upiLink.removeAttribute("aria-disabled");
}

function initFeedback() {
  const form = document.querySelector("#feedback-form");
  if (!form) return;
  const feedbackTurnstile = createTurnstileWidget(document.querySelector("#feedback-turnstile"));
  const mountFeedbackCaptcha = () => feedbackTurnstile.mount();
  form.addEventListener("focusin", mountFeedbackCaptcha, { once: true });
  const feedbackSection = document.querySelector("#public-feedback");
  if (feedbackSection && !feedbackSection.hidden) mountFeedbackCaptcha();
  window.addEventListener("hashchange", () => {
    if (window.location.hash === "#feedback") mountFeedbackCaptcha();
  });
  const message = form.querySelector("#feedback-message");
  const count = form.querySelector("#feedback-message-count");
  const status = form.querySelector("#feedback-status");
  const submit = form.querySelector('button[type="submit"]');

  message.addEventListener("input", () => {
    count.textContent = `${message.value.length} / 3000`;
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    status.className = "feedback-status";
    status.textContent = "";

    const payload = {
      name: form.elements.name.value.trim(),
      email: form.elements.email.value.trim(),
      category: form.elements.category.value,
      message: message.value.trim(),
      contactPermission: form.elements.contactPermission.checked,
      website: form.elements.website.value,
      turnstileToken: feedbackTurnstile.getToken(),
    };

    if (payload.message.length < 10) {
      status.className = "feedback-status is-error";
      status.textContent = "Please share at least 10 characters of feedback.";
      message.focus();
      return;
    }

    submit.disabled = true;
    submit.textContent = "Sending...";
    try {
      const response = await fetch(`${apiBase()}/api/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (response.status === 429) throw new Error("Too many submissions. Please try again later.");
        throw new Error(data.message || "We couldn't save your feedback. Please try again.");
      }
      form.reset();
      feedbackTurnstile.reset();
      count.textContent = "0 / 3000";
      status.className = "feedback-status is-success";
      status.textContent = "Thank you. Your feedback has been saved.";
    } catch (error) {
      feedbackTurnstile.reset();
      status.className = "feedback-status is-error";
      status.textContent = error.message || "We couldn't save your feedback. Please try again.";
    } finally {
      submit.disabled = false;
      submit.textContent = "Send feedback";
    }
  });
}

export function initPublicPages() {
  initRouteSections();
  initCopyButtons();
  initSupport();
  initFeedback();
}
