import test from 'node:test';
import assert from 'node:assert/strict';
import {
  IMAGE_RETENTION_DAYS,
  computeImageExpiry,
  cleanupExpiredImages,
} from '../src/services/mediaRetentionService.js';
import {
  getMediaEmbedErrorKey,
  isDirectAudioUrl,
  parseMediaEmbed,
  renderMediaEmbed,
  syncEmbedPlayback,
} from '../../frontend/js/embeds.js';
import { en } from '../../frontend/data/i18n/en.js';
import { hi } from '../../frontend/data/i18n/hi.js';

test('10-day image retention computes exact deadline and retries safely on storage failure', async () => {
  assert.equal(IMAGE_RETENTION_DAYS, 10);
  const created = '2026-12-01T00:00:00.000Z';
  assert.equal(computeImageExpiry(created), '2026-12-11T00:00:00.000Z');

  const rows = [
    { id: 'img-ok', website_id: 'w1', owner_id: 'u1', storage_key: 'k-ok', original_name: 'ok.jpg', created_at: created, retention_expires_at: '2026-12-11 00:00:00.000', retention_policy: 'expiring_10d' },
    { id: 'img-retry', website_id: 'w1', owner_id: 'u1', storage_key: 'k-fail', original_name: 'fail.jpg', created_at: created, retention_expires_at: '2026-12-11 00:00:00.000', retention_policy: 'expiring_10d' },
    { id: 'img-404', website_id: 'w1', owner_id: 'u1', storage_key: 'k-404', original_name: 'gone.jpg', created_at: created, retention_expires_at: '2026-12-11 00:00:00.000', retention_policy: 'expiring_10d' },
  ];
  const deletedDbIds = [];
  const removedKeys = [];

  const mockDb = {
    async execute(sql, params) {
      if (sql.includes('SELECT id, website_id')) return [rows];
      if (sql.includes('DELETE FROM website_media')) {
        deletedDbIds.push(params[0]);
        return [{ affectedRows: 1 }];
      }
      return [[]];
    },
  };
  const mockStorage = {
    async remove(key) {
      if (key === 'k-fail') throw new Error('temporary network failure');
      if (key === 'k-404') {
        const err = new Error('not found');
        err.name = 'NoSuchKey';
        throw err;
      }
      removedKeys.push(key);
    },
  };

  const result = await cleanupExpiredImages({
    db: mockDb,
    storage: mockStorage,
    now: new Date('2026-12-28T00:00:00.000Z'),
  });

  assert.equal(result.scanned, 3);
  assert.equal(result.deleted, 2);
  assert.equal(result.failed, 1);
  assert.deepEqual(removedKeys, ['k-ok']);
  assert.deepEqual(deletedDbIds, ['img-ok', 'img-404']);
});

test('parseMediaEmbed allows valid YouTube & Spotify HTTPS embeds and rejects unsafe URLs', () => {
  const yt = parseMediaEmbed('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.equal(yt.provider, 'youtube');
  assert.equal(yt.kind, 'video');
  assert.equal(yt.embedUrl, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');

  const ytShort = parseMediaEmbed('https://youtu.be/dQw4w9WgXcQ');
  assert.equal(ytShort.embedUrl, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');

  const ytList = parseMediaEmbed('https://www.youtube.com/playlist?list=PL1234567890abcdef');
  assert.equal(ytList.kind, 'playlist');
  assert.match(ytList.embedUrl, /videoseries\?list=PL1234567890abcdef/);

  const ytMusic = parseMediaEmbed('https://music.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.equal(ytMusic.provider, 'youtube');
  assert.equal(ytMusic.embedUrl, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');

  const ytMusicList = parseMediaEmbed('https://music.youtube.com/playlist?list=PL1234567890abcdef');
  assert.equal(ytMusicList.kind, 'playlist');
  assert.match(ytMusicList.embedUrl, /videoseries\?list=PL1234567890abcdef/);

  const spTrack = parseMediaEmbed('https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC');
  assert.equal(spTrack.provider, 'spotify');
  assert.equal(spTrack.kind, 'track');
  assert.equal(spTrack.embedUrl, 'https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC');

  const spAlbum = parseMediaEmbed('https://open.spotify.com/album/1ATL5GLyefJaxhQzSPVrLX');
  assert.equal(spAlbum.kind, 'album');

  const spList = parseMediaEmbed('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M');
  assert.equal(spList.kind, 'playlist');

  const spLocalized = parseMediaEmbed('https://open.spotify.com/intl-de/track/4uLU6hMCjMI75M1A2tKUQC?si=abc');
  assert.equal(spLocalized.kind, 'track');
  assert.equal(spLocalized.embedUrl, 'https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC');

  const spLocalizedList = parseMediaEmbed('https://open.spotify.com/intl-fr/playlist/37i9dQZF1DXcBWIGoYBM5M');
  assert.equal(spLocalizedList.kind, 'playlist');
  assert.equal(spLocalizedList.embedUrl, 'https://open.spotify.com/embed/playlist/37i9dQZF1DXcBWIGoYBM5M');

  assert.equal(parseMediaEmbed('https://spotify.link/AbCd1234'), null);
  assert.equal(getMediaEmbedErrorKey('https://spotify.link/AbCd1234'), 'embedShortSpotifyLink');
  assert.equal(getMediaEmbedErrorKey('https://vimeo.com/123456789'), 'embedUnsupported');
  assert.equal(isDirectAudioUrl('https://cdn.example.test/song.mp3?token=abc'), true);
  assert.equal(getMediaEmbedErrorKey('https://cdn.example.test/song.mp3?token=abc'), 'embedDirectAudio');
  assert.equal(isDirectAudioUrl('https://vimeo.com/123456789'), false);

  assert.equal(parseMediaEmbed('http://www.youtube.com/watch?v=dQw4w9WgXcQ'), null);
  assert.equal(parseMediaEmbed('javascript:alert(1)'), null);
  assert.equal(parseMediaEmbed('https://evil.example.com/embed/dQw4w9WgXcQ'), null);
  assert.equal(parseMediaEmbed('https://music.youtube.com.evil.example/watch?v=dQw4w9WgXcQ'), null);
  assert.equal(parseMediaEmbed('https://www.youtube.com/watch?v=dQw4w9WgXc!'), null);
  assert.equal(parseMediaEmbed('https://open.spotify.com/user/test'), null);
  assert.equal(parseMediaEmbed('https://open.spotify.com.evil.example/intl-de/track/4uLU6hMCjMI75M1A2tKUQC'), null);
  assert.equal(parseMediaEmbed('https://open.spotify.com/intl-de/track/4uLU6hMCjMI75M1A2tKUQ!'), null);
});

function fakeElement(tagName) {
  return {
    tagName,
    children: [],
    dataset: {},
    style: {},
    listeners: {},
    attributes: {},
    addEventListener(type, callback) { this.listeners[type] = callback; },
    append(...children) { this.children.push(...children); },
    replaceChildren(...children) { this.children = [...children]; },
    setAttribute(name, value) { this.attributes[name] = value; },
    getAttribute(name) { return this.attributes[name] ?? null; },
  };
}

test('embed renderer localizes errors, pauses site audio on interaction, and unloads hidden players', () => {
  const originalDocument = globalThis.document;
  const originalWindow = globalThis.window;
  const body = {};
  const created = [];
  globalThis.document = {
    body,
    createElement(tagName) {
      const element = fakeElement(tagName);
      created.push(element);
      return element;
    },
    createTextNode(textContent) { return { textContent }; },
    querySelectorAll() { return [hiddenIframe]; },
  };

  try {
    const unsupportedContainer = fakeElement('div');
    assert.equal(renderMediaEmbed(unsupportedContainer, 'https://vimeo.com/123456789'), false);
    assert.equal(unsupportedContainer.children[0].textContent, en.recipient.embedUnsupported);
    assert.equal(unsupportedContainer.children[0].attributes.role, 'alert');

    const shortLinkContainer = fakeElement('div');
    assert.equal(renderMediaEmbed(shortLinkContainer, 'https://spotify.link/AbCd1234'), false);
    assert.equal(shortLinkContainer.children[0].textContent, en.recipient.embedShortSpotifyLink);
    assert.notEqual(hi.recipient.embedShortSpotifyLink, en.recipient.embedShortSpotifyLink);

    const directAudioContainer = fakeElement('div');
    assert.equal(renderMediaEmbed(directAudioContainer, 'https://cdn.example.test/song.mp3'), false);
    assert.equal(directAudioContainer.children[0].textContent, en.recipient.embedDirectAudio);
    assert.equal(directAudioContainer.children[0].attributes.role, 'status');

    let pauseCalls = 0;
    const playerContainer = fakeElement('div');
    assert.equal(renderMediaEmbed(playerContainer, 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC', {
      onInteract: () => { pauseCalls += 1; },
    }), true);
    const wrap = playerContainer.children[0];
    const renderedIframe = wrap.children[0];
    assert.equal(renderedIframe.title, en.recipient.embedTitle);
    assert.doesNotMatch(renderedIframe.src, /autoplay/i);
    wrap.listeners.pointerdown();
    assert.equal(pauseCalls, 1);

    const hiddenPanel = { hidden: true, parentElement: body };
    const hiddenIframe = {
      src: 'https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC',
      dataset: {},
      parentElement: hiddenPanel,
    };
    globalThis.document.querySelectorAll = () => [hiddenIframe];
    globalThis.window = {
      getComputedStyle(element) {
        return { display: element.hidden ? 'none' : 'block', visibility: 'visible' };
      },
    };
    syncEmbedPlayback();
    assert.equal(hiddenIframe.src, 'about:blank');
    hiddenPanel.hidden = false;
    syncEmbedPlayback();
    assert.equal(hiddenIframe.src, 'https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC');
    assert.equal('pausedSrc' in hiddenIframe.dataset, false);
  } finally {
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  }
});
