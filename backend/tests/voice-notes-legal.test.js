import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {
  ALLOWED_AUDIO_TYPES,
  validateMediaFile,
  MAX_MEDIA_BYTES,
} from '../src/services/mediaStorageService.js';
import { isRetentionExempt } from '../src/services/mediaRetentionService.js';
import {
  MAX_VOICE_NOTE_DURATION_SEC,
  VOICE_NOTE_CONSENT_TEXT,
  pickSupportedAudioMimeType,
  formatDuration,
  stopMediaStreamTracks,
  normalizeVoiceNotesConfig,
  reorderVoiceNotes,
} from '../../frontend/js/voice-notes.js';

test('audio/webm voice-note validation accepts real EBML header and rejects spoofed or oversized files', () => {
  assert.equal(ALLOWED_AUDIO_TYPES.has('audio/webm'), true);
  const validWebm = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01]);
  assert.equal(
    validateMediaFile({ mimeType: 'audio/webm', extension: '.webm', size: validWebm.length, bytes: validWebm }),
    null,
  );

  const spoofed = Buffer.from('not-an-audio-file-at-all');
  assert.equal(
    validateMediaFile({ mimeType: 'audio/webm', extension: '.webm', size: spoofed.length, bytes: spoofed }),
    'INVALID_CONTENT',
  );

  assert.equal(
    validateMediaFile({ mimeType: 'audio/webm', extension: '.webm', size: MAX_MEDIA_BYTES + 1, bytes: validWebm }),
    'INVALID_SIZE',
  );
});

test('voice notes are exempt from 10-day image retention cleanup', () => {
  assert.equal(isRetentionExempt({ category: 'voice-notes', media_purpose: 'voice_note' }), true);
  assert.equal(isRetentionExempt({ category: 'voice-notes', media_purpose: 'general' }), true);
  assert.equal(isRetentionExempt({ category: 'music', media_purpose: 'voice_note' }), true);
  assert.equal(isRetentionExempt({ category: 'images', media_purpose: 'general' }), true);
  assert.equal(isRetentionExempt({ category: 'images', media_purpose: 'temporary', retention_expires_at: '2026-12-10 00:00:00.000', retention_policy: 'expiring_10d' }), false);
});

test('MediaRecorder MIME detection falls back safely and tracks stop cleanly', () => {
  const mockRecorder = {
    isTypeSupported: (mime) => mime === 'audio/mp4',
  };
  assert.equal(pickSupportedAudioMimeType(mockRecorder), 'audio/mp4');
  assert.equal(pickSupportedAudioMimeType({ isTypeSupported: () => false }), '');
  assert.equal(formatDuration(125), '02:05');
  assert.equal(MAX_VOICE_NOTE_DURATION_SEC, 180);

  let stopped = 0;
  const count = stopMediaStreamTracks({
    getTracks: () => [{ stop: () => { stopped += 1; } }, { stop: () => { stopped += 1; } }],
  });
  assert.equal(count, 2);
  assert.equal(stopped, 2);
});

test('voice notes config normalizes metadata, filters invalid items, and reorders safely', () => {
  const cfg = normalizeVoiceNotesConfig({
    enabled: true,
    maxDurationSec: 9999,
    items: [
      { id: 'v1', mediaId: 'm1', title: 'Morning Note', durationSec: 42 },
      { id: 'v2', mediaId: 'm2', title: 'Goodnight', durationSec: 88 },
      { id: 'bad', mediaId: '' },
    ],
  });
  assert.equal(cfg.maxDurationSec, 600);
  assert.equal(cfg.items.length, 2);
  const reordered = reorderVoiceNotes(cfg.items, 0, 1);
  assert.deepEqual(reordered.map((i) => i.id), ['v2', 'v1']);
});

test('voice notes UI enforces unchecked consent, no autoplay, no innerHTML, and legal policy alignment', async () => {
  const [vnSrc, privacyHtml, termsHtml, guidelinesHtml, rulesHtml, auditMd, indexHtml, editorSrc, appSrc, contactConfig, contactScript] = await Promise.all([
    fs.readFile(new URL('../../frontend/js/voice-notes.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/privacy.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/terms.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/community-guidelines.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/content-rules.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../LEGAL_READINESS_AUDIT.md', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/index.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/editor.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/app.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/data/support-config.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/legal-contacts.js', import.meta.url), 'utf8'),
  ]);

  assert.doesNotMatch(vnSrc, /\.innerHTML\s*=/);
  assert.match(vnSrc, /consentCheck\.checked = false;/);
  assert.match(vnSrc, /audio\.autoplay = false;/);
  assert.match(vnSrc, /VOICE_NOTE_CONSENT_TEXT/);
  assert.ok(VOICE_NOTE_CONSENT_TEXT.includes('appropriate permission'));
  assert.match(vnSrc, /stopMediaStreamTracks/);
  assert.match(vnSrc, /pagehide/);
  assert.match(indexHtml, /id="voice-notes-mount"/);
  const editorDomSrc = await fs.readFile(new URL('../../frontend/js/editor/dom.js', import.meta.url), 'utf8');
  assert.match(`${editorSrc}\n${editorDomSrc}`, /id: "voice-notes"/);
  assert.match(appSrc, /renderVoiceNotesPlayer/);

  assert.match(privacyHtml, /Voice Notes/);
  assert.match(privacyHtml, /not<\/strong> end-to-end encrypted/);
  assert.match(privacyHtml, /May 13, 2027/);
  assert.match(termsHtml, /No unauthorized recording or voice manipulation/);
  assert.match(guidelinesHtml, /Voice impersonation/);
  assert.match(rulesHtml, /id="report-audio"/);
  assert.match(rulesHtml, /2 hours/);
  assert.match(rulesHtml, /3 hours/);
  assert.match(contactConfig, /privacyEmail: "adityasam2007@gmail\.com"/);
  assert.match(contactConfig, /supportEmail: "adityasam2007@gmail\.com"/);
  assert.match(contactConfig, /grievanceOfficerName: ""/);
  assert.match(contactConfig, /grievanceOfficerRole: ""/);
  assert.match(contactConfig, /takedownEmail: "adityasam2007@gmail\.com"/);
  assert.match(contactScript, /data-legal-contact/);
  for (const legalPage of [privacyHtml, termsHtml, rulesHtml]) {
    assert.match(legalPage, /data-legal-contact=/);
  }
  assert.match(auditMd, /CERT-In/);
  assert.match(auditMd, /DPDP/);
  assert.match(auditMd, /not<\/strong>|is \*\*not\*\*/);
  assert.match(auditMd, /36[\s-]hours?/);
  assert.match(auditMd, /7[\s-]days?/);
  assert.match(auditMd, /Rule 8/);
  assert.match(auditMd, /180-day/);
  assert.match(auditMd, /SGI Assessment/);
});

test('audio/mp4 (.mp4 and .m4a), audio/ogg, and audio/wav validate real signatures and reset replacingIndex on error', async () => {
  // MP4 / M4A container with mp42 brand
  const ftypMp4 = Buffer.from([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32, 0, 0, 0, 0]);
  assert.equal(
    validateMediaFile({ mimeType: 'audio/mp4', extension: '.mp4', size: ftypMp4.length, bytes: ftypMp4 }),
    null,
  );
  assert.equal(
    validateMediaFile({ mimeType: 'audio/mp4', extension: '.m4a', size: ftypMp4.length, bytes: ftypMp4 }),
    null,
  );

  // OGG (OggS)
  const validOgg = Buffer.from('OggS\x00\x02\x00\x00\x00\x00\x00\x00');
  assert.equal(
    validateMediaFile({ mimeType: 'audio/ogg', extension: '.ogg', size: validOgg.length, bytes: validOgg }),
    null,
  );

  // WAV (RIFF....WAVE)
  const validWav = Buffer.from('RIFF\x24\x00\x00\x00WAVEfmt ');
  assert.equal(
    validateMediaFile({ mimeType: 'audio/wav', extension: '.wav', size: validWav.length, bytes: validWav }),
    null,
  );

  // Verify replacingIndex is reset on permission denial and cleanup
  const vnSrc = await fs.readFile(new URL('../../frontend/js/voice-notes.js', import.meta.url), 'utf8');
  const resetMatches = vnSrc.match(/replacingIndex = -1;/g) || [];
  assert.ok(resetMatches.length >= 5, `Expected at least 5 replacingIndex resets, found ${resetMatches.length}`);
});
