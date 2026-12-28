/**
 * Same-origin HTTPS development proxy for Our Little World.
 * - Serves static frontend files from the project root
 * - Proxies /api/* requests to http://127.0.0.1:3001 (preserving cookies, CSRF, Range streaming)
 * - Blocks sensitive paths (backend/, .env, .git, node_modules/) so secrets are never exposed
 * - Zero external dependencies; never touches MySQL (3306) or Redis (6379)
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const FRONTEND_DIR = path.join(ROOT_DIR, "frontend");
const HOST = process.env.DEV_PROXY_HOST || "127.0.0.1";
const PORT = Number(process.env.DEV_PROXY_PORT || 8765);
const BACKEND_HOST = process.env.DEV_BACKEND_HOST || "127.0.0.1";
const BACKEND_PORT = Number(process.env.DEV_BACKEND_PORT || 3001);

const BLOCKED_SEGMENTS = new Set([".env", ".git", "backend", "node_modules", "scripts"]);

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".wav": "audio/wav",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
};

function isBlockedPath(urlPath) {
  const normalized = urlPath.replace(/\\/g, "/");
  const segments = normalized.split("/").filter(Boolean);
  return segments.some((seg) => BLOCKED_SEGMENTS.has(seg.toLowerCase()) || seg.toLowerCase().startsWith(".env"));
}

function proxyApi(req, res) {
  const headers = { ...req.headers };
  headers["x-forwarded-host"] = req.headers.host || `${HOST}:${PORT}`;
  headers["x-forwarded-proto"] = req.headers["x-forwarded-proto"] || "http";
  headers.host = `${BACKEND_HOST}:${BACKEND_PORT}`;

  const upstream = http.request(
    {
      hostname: BACKEND_HOST,
      port: BACKEND_PORT,
      path: req.url,
      method: req.method,
      headers,
    },
    (upstreamRes) => {
      res.writeHead(upstreamRes.statusCode || 502, upstreamRes.headers);
      upstreamRes.pipe(res);
    },
  );

  upstream.on("error", () => {
    if (!res.headersSent) {
      res.writeHead(502, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: "BACKEND_UNAVAILABLE", message: "Backend server is not reachable." }));
    }
  });

  req.pipe(upstream);
}

function serveStatic(req, res, urlPath) {
  let cleanPath;
  try {
    cleanPath = decodeURIComponent(urlPath);
  } catch {
    res.writeHead(400);
    res.end("Bad Request");
    return;
  }

  if (isBlockedPath(cleanPath)) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }

  let filePath = path.join(FRONTEND_DIR, cleanPath === "/" ? "index.html" : cleanPath);
  if (!filePath.startsWith(FRONTEND_DIR)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, "index.html");
  }

  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
    return;
  }

  const stat = fs.statSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";

  res.writeHead(200, {
    "Content-Type": contentType,
    "Content-Length": stat.size,
    "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=300",
  });

  if (req.method === "HEAD") {
    res.end();
    return;
  }

  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || `${HOST}:${PORT}`}`);
  if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
    proxyApi(req, res);
    return;
  }
  serveStatic(req, res, url.pathname);
});

server.listen(PORT, HOST, () => {
  console.log(`Our Little World same-origin dev proxy listening on http://${HOST}:${PORT}`);
  console.log(`Proxying /api/* -> http://${BACKEND_HOST}:${BACKEND_PORT}`);
  console.log(`Sensitive paths blocked: ${[...BLOCKED_SEGMENTS].join(", ")}`);
});

function shutdown(signal) {
  console.log(`${signal} received; stopping dev proxy`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
