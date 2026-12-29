import { LEGAL_CONTACT_CONFIG } from "../data/support-config.js";

for (const element of document.querySelectorAll("[data-legal-contact]")) {
  const field = element.dataset.legalContact;
  const value = LEGAL_CONTACT_CONFIG[field];

  if (field === "grievanceOfficer") {
    const identity = [
      LEGAL_CONTACT_CONFIG.grievanceOfficerName,
      LEGAL_CONTACT_CONFIG.grievanceOfficerRole,
    ].filter(Boolean).join(" — ");
    if (identity) element.textContent = identity;
    continue;
  }

  if (typeof value !== "string" || !value.trim()) {
    element.textContent = "Contact details pending owner input.";
    element.removeAttribute("href");
    continue;
  }

  element.textContent = value;
  if (element instanceof HTMLAnchorElement) element.href = `mailto:${value}`;
}
