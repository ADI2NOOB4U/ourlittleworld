import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DIST_DIR = path.join(REPO_ROOT, 'dist');

test('all landing-page images declare dimensions to reserve layout space', () => {
  const indexHtml = fs.readFileSync(path.join(REPO_ROOT, 'frontend', 'index.html'), 'utf8');
  const imageTags = [...indexHtml.matchAll(/<img\b[^>]*>/gi)].map(([tag]) => tag);

  assert.equal(imageTags.length, 4);
  for (const tag of imageTags) {
    assert.match(tag, /\bwidth="\d+"/);
    assert.match(tag, /\bheight="\d+"/);
  }
});

test('static assets receive bounded cache headers while HTML is revalidated', () => {
  const headers = fs.readFileSync(path.join(REPO_ROOT, 'frontend', '_headers'), 'utf8').replace(/\r\n/g, '\n');

  assert.match(headers, /\/\*\.html\s+Cache-Control:\s*public, max-age=0, must-revalidate/);
  for (const assetPath of ['/assets/*', '/css/*', '/js/*', '/data/*']) {
    assert.ok(headers.includes(`${assetPath}\n  Cache-Control: public, max-age=3600`), `${assetPath} must have bounded caching`);
  }
});

test('landing music preview keeps the vinyl and its copy in a horizontal row', () => {
  const platformCss = fs.readFileSync(path.join(REPO_ROOT, 'frontend', 'css', 'platform.css'), 'utf8');

  assert.match(platformCss, /\.desk-music\s*\{[^}]*flex-direction:\s*row\s*;/s);
});

function listHtmlFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) return listHtmlFiles(fullPath);
    return entry.isFile() && entry.name.toLowerCase().endsWith('.html') ? [fullPath] : [];
  });
}

test('built HTML local src and href targets exist in dist', () => {
  execFileSync(process.execPath, [path.join(REPO_ROOT, 'scripts', 'build-dist.mjs')], {
    cwd: REPO_ROOT,
    stdio: 'pipe',
  });

  const missing = [];
  for (const htmlFile of listHtmlFiles(DIST_DIR)) {
    const html = fs.readFileSync(htmlFile, 'utf8');
    const relativeHtml = path.relative(DIST_DIR, htmlFile).replace(/\\/g, '/');
    const attributes = html.matchAll(/\b(?:src|href)\s*=\s*(["'])(.*?)\1/gi);

    for (const [, , value] of attributes) {
      if (!value || value.startsWith('#')) continue;
      const target = new URL(value, `https://dist.invalid/${relativeHtml}`);
      if (target.origin !== 'https://dist.invalid') continue;
      const targetPath = decodeURIComponent(target.pathname);
      const relativeTarget = targetPath.replace(/^\/+/, '');
      const resolved = path.resolve(DIST_DIR, relativeTarget);
      if (!resolved.startsWith(`${DIST_DIR}${path.sep}`) && resolved !== DIST_DIR) continue;
      if (!fs.existsSync(resolved)) {
        missing.push(`${relativeHtml} -> ${value}`);
      }
    }
  }

  assert.deepEqual(missing, [], `Missing local build targets:\n${missing.join('\n')}`);
});
