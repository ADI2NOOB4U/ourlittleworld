/**
 * Repeatable frontend-only static build for Cloudflare Pages / static hosting.
 * Copies strictly allowlisted public frontend files into dist/ while excluding
 * backend/, scripts/, docs/, .env*, Docker, Render, and local config files.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const SRC_DIR = path.join(ROOT_DIR, "frontend");
const DIST_DIR = path.join(ROOT_DIR, "dist");

const ALLOWED_DIRS = ["css", "js", "data", "assets"];
const ALLOWED_ROOT_FILES = new Set(["robots.txt", "sitemap.xml", "_headers"]);
const SKIP_BASENAMES = new Set([".gitkeep", ".DS_Store", "Thumbs.db"]);
const SKIP_RELATIVE_DIRS = new Set(["assets/screenshots"]);
const SKIP_RAW_SCROLL_FILM_JPG = /^assets\/images\/scroll-film\/[^/]+\.jpg$/i;

function shouldSkipFile(name, relPath = "") {
  const lower = name.toLowerCase();
  if (relPath && SKIP_RAW_SCROLL_FILM_JPG.test(relPath)) return true;
  return SKIP_BASENAMES.has(name) || lower.startsWith(".env") || lower.endsWith(".log");
}

function copyDirRecursive(srcDir, destDir) {
  let count = 0;
  let bytes = 0;
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    const rel = path.relative(SRC_DIR, srcPath).replace(/\\/g, "/");
    if (shouldSkipFile(entry.name, rel)) continue;
    if (entry.isDirectory()) {
      if (SKIP_RELATIVE_DIRS.has(rel)) continue;
      const sub = copyDirRecursive(srcPath, destPath);
      count += sub.count;
      bytes += sub.bytes;
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
      count += 1;
      bytes += fs.statSync(destPath).size;
    }
  }
  return { count, bytes };
}

function main() {
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });

  let totalFiles = 0;
  let totalBytes = 0;

  // 1. Copy root *.html + robots.txt + sitemap.xml + _headers from frontend/
  for (const entry of fs.readdirSync(SRC_DIR, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const isPublicHtml = entry.name.toLowerCase().endsWith(".html");
    if (!isPublicHtml && !ALLOWED_ROOT_FILES.has(entry.name)) continue;
    if (shouldSkipFile(entry.name)) continue;
    const src = path.join(SRC_DIR, entry.name);
    const dest = path.join(DIST_DIR, entry.name);
    fs.copyFileSync(src, dest);
    totalFiles += 1;
    totalBytes += fs.statSync(dest).size;
  }

  // 2. Copy strictly allowlisted frontend directories from frontend/
  for (const dir of ALLOWED_DIRS) {
    const srcDir = path.join(SRC_DIR, dir);
    if (!fs.existsSync(srcDir)) continue;
    const res = copyDirRecursive(srcDir, path.join(DIST_DIR, dir));
    totalFiles += res.count;
    totalBytes += res.bytes;
  }

  console.log(`Built dist/ successfully: ${totalFiles} files (${(totalBytes / (1024 * 1024)).toFixed(2)} MB)`);
}

main();
