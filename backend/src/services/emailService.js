import { env } from '../config/env.js';

export async function sendEmail({ to, subject, html }) {
  if (env.emailDevMode) {
    console.log(`Development email prepared for ${to}: ${subject}`);
    return { delivered: false, development: true };
  }

  if (!env.email.resendApiKey || !env.email.senderAddress) {
    throw new Error('Transactional email is not configured');
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.email.resendApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: env.email.senderAddress,
      to: [to],
      subject,
      html,
    }),
  });
  if (!response.ok) {
    throw new Error('Email delivery failed');
  }
  return { delivered: true, development: false };
}

export function verificationEmail({ name, code }) {
  const safeName = escapeHtml(name || 'there');
  return {
    subject: 'Verify your Our Little World account',
    html: `<div style="font-family:Georgia,serif;max-width:520px;margin:auto;padding:32px;background:#160e14;color:#f5ebe6;border-radius:16px"><p style="color:#e8c4a2;text-transform:uppercase;letter-spacing:.12em">Our Little World</p><h1 style="font-weight:500">Verify your email</h1><p>Hi ${safeName}, use this 6-digit code:</p><div style="font-family:Arial,sans-serif;font-size:32px;letter-spacing:.35em;text-align:center;padding:20px;background:#241824;border-radius:12px">${escapeHtml(code)}</div><p>This code expires in 10 minutes.</p></div>`,
  };
}

export function passwordResetEmail({ name, token }) {
  const safeName = escapeHtml(name || 'there');
  const url = new URL('/reset-password', env.frontendUrl);
  url.searchParams.set('token', token);
  return {
    subject: 'Reset your Our Little World password',
    html: `<div style="font-family:Georgia,serif;max-width:520px;margin:auto;padding:32px;background:#160e14;color:#f5ebe6;border-radius:16px"><p style="color:#e8c4a2;text-transform:uppercase;letter-spacing:.12em">Our Little World</p><h1 style="font-weight:500">Reset your password</h1><p>Hi ${safeName}, use the button below. The link expires in 30 minutes.</p><p><a href="${escapeHtml(url.toString())}" style="display:inline-block;padding:14px 18px;background:#d64560;color:white;border-radius:8px;text-decoration:none">Reset password</a></p></div>`,
  };
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function recipientInvitationEmail({ websiteTitle, message, url, passcode }) {
  const safeTitle = escapeHtml(websiteTitle || 'Our Little World');
  const safeMsg = escapeHtml(message || 'I made something special for you. Open it whenever you have a quiet moment.').replace(/\r?\n/g, '<br>');
  const safeUrl = escapeHtml(url);
  const passcodeBlock = passcode
    ? `<div style="margin:20px 0;padding:16px;background:#241824;border:1px solid rgba(232,196,162,0.35);border-radius:12px;text-align:center"><p style="margin:0 0 6px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#e8c4a2">Our secret word</p><p style="margin:0;font-family:monospace;font-size:20px;letter-spacing:.08em;color:#ffffff">${escapeHtml(passcode)}</p></div>`
    : `<p style="margin:18px 0;font-size:13px;color:#d8c6ca">If a secret word is required, ask the sender directly — for privacy, it is not included in the link.</p>`;
  return {
    subject: `${safeTitle} — A little world made for you`,
    html: `<div style="font-family:Georgia,serif;max-width:540px;margin:auto;padding:36px 32px;background:#160e14;color:#f5ebe6;border-radius:18px;border:1px solid rgba(232,196,162,0.28)"><p style="margin:0 0 12px;color:#e8c4a2;font-family:Arial,sans-serif;font-size:11px;text-transform:uppercase;letter-spacing:.18em">Our Little World</p><h1 style="margin:0 0 14px;font-weight:500;font-size:28px;color:#ffffff">${safeTitle}</h1><p style="margin:0 0 20px;font-size:15px;line-height:1.65;color:#f3e6e9">${safeMsg}</p>${passcodeBlock}<p style="margin:26px 0 18px;text-align:center"><a href="${safeUrl}" style="display:inline-block;padding:14px 26px;background:#b8324c;color:#ffffff;font-family:Arial,sans-serif;font-size:14px;font-weight:600;border-radius:999px;text-decoration:none">Open Your Little World</a></p><p style="margin:18px 0 0;font-family:Arial,sans-serif;font-size:11px;color:#bba6ad;text-align:center">No account or login required. Only open this link if you recognize who sent it.</p></div>`,
  };
}
