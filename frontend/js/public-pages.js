import { SUPPORT_CONFIG } from "../data/support-config.js";

const PUBLIC_ROUTES = new Set(["feedback", "contact", "support"]);
const UPI_PLACEHOLDER = "ADD_YOUR_UPI_ID";
const copyFeedbackTimers = new WeakMap();
const copyResults = new WeakMap();

import { getApiBase } from "./api-base.js";
import { createTurnstileWidget } from "./turnstile.js";
import { formatLocaleNumber, onLanguageChange, t } from "./i18n.js";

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

  const originalKey = button.dataset.i18n;
  const originalText = button.textContent;
  const previousTimer = copyFeedbackTimers.get(button);
  if (previousTimer) window.clearTimeout(previousTimer);
  copyResults.set(button, copied);
  button.textContent = t(copied ? "publicPages.copy.copied" : "publicPages.copy.unavailable");
  button.classList.toggle("is-copied", copied);
  copyFeedbackTimers.set(button, window.setTimeout(() => {
    button.textContent = originalKey ? t(originalKey) : originalText;
    button.classList.remove("is-copied");
    copyFeedbackTimers.delete(button);
    copyResults.delete(button);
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
  onLanguageChange(() => {
    document.querySelectorAll("[data-copy-email], [data-copy-upi]").forEach((button) => {
      if (!button.dataset.i18n) return;
      const copied = copyResults.get(button);
      button.textContent = copied === undefined
        ? t(button.dataset.i18n)
        : t(copied ? "publicPages.copy.copied" : "publicPages.copy.unavailable");
    });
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
  let statusKey = "";
  let statusKind = "";
  let isSubmitting = false;

  const renderMessageCount = () => {
    count.textContent = `${formatLocaleNumber(message.value.length)} / ${formatLocaleNumber(3000)}`;
  };
  const renderFeedbackState = () => {
    status.className = `feedback-status${statusKind ? ` is-${statusKind}` : ""}`;
    status.textContent = statusKey ? t(statusKey) : "";
    submit.textContent = t(isSubmitting ? "publicPages.feedback.sending" : "publicPages.feedback.submit");
  };

  renderMessageCount();
  message.addEventListener("input", () => {
    renderMessageCount();
  });
  onLanguageChange(() => {
    renderMessageCount();
    renderFeedbackState();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    statusKey = "";
    statusKind = "";
    renderFeedbackState();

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
      statusKey = "publicPages.feedback.minChars";
      statusKind = "error";
      renderFeedbackState();
      message.focus();
      return;
    }

    isSubmitting = true;
    renderFeedbackState();
    submit.disabled = true;
    try {
      const response = await fetch(`${apiBase()}/api/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        statusKey = response.status === 429
          ? "publicPages.feedback.tooMany"
          : "publicPages.feedback.saveError";
        statusKind = "error";
        return;
      }
      form.reset();
      feedbackTurnstile.reset();
      renderMessageCount();
      statusKey = "publicPages.feedback.saved";
      statusKind = "success";
    } catch {
      feedbackTurnstile.reset();
      if (!statusKey) statusKey = "publicPages.feedback.saveError";
      statusKind = "error";
    } finally {
      isSubmitting = false;
      submit.disabled = false;
      renderFeedbackState();
    }
  });
}

export function initPublicPages() {
  initRouteSections();
  initCopyButtons();
  initSupport();
  initFeedback();
}
