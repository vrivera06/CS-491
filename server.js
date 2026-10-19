"use strict";

/*
 * Zero-dependency static server + API proxy for the Activity Suggester.
 *
 * Why a proxy? The Bored API (https://bored-api.appbrewery.com) sends no
 * Access-Control-Allow-Origin header, so a browser fetch from another origin
 * is CORS-blocked. This server serves the static files AND forwards
 * /api/random and /api/filter to the Bored API, so the browser only ever
 * talks to its own origin (no CORS involved).
 *
 * Built-ins only: http, fs, path, url, and Node 18+ global fetch.
 */

const http = require("http");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");

const PORT = process.env.PORT || 8000;
const ROOT = __dirname;
const UPSTREAM = "https://bored-api.appbrewery.com";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".ico": "image/x-icon",
  ".svg": "image/svg+xml",
};

// Only these upstream paths may be proxied (prevents open-proxy abuse).
const ALLOWED_API = new Set(["/api/random", "/api/filter"]);

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

async function handleApi(req, res, url) {
  if (!ALLOWED_API.has(url.pathname)) {
    sendJson(res, 404, { error: "Unknown API route." });
    return;
  }

  // Map /api/random -> /random, /api/filter -> /filter, forwarding the query.
  const upstreamPath = url.pathname.replace(/^\/api/, "");
  const upstreamUrl = `${UPSTREAM}${upstreamPath}${url.search || ""}`;

  try {
    const upstreamRes = await fetch(upstreamUrl, {
      headers: { Accept: "application/json" },
    });
    const text = await upstreamRes.text();
    res.writeHead(upstreamRes.status, {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Length": Buffer.byteLength(text),
    });
    res.end(text);
  } catch (err) {
    // Network/upstream failure -> JSON error with a 5xx so the client's
    // error path triggers.
    sendJson(res, 502, { error: "Failed to reach the activity service." });
  }
}

function serveStatic(req, res, url) {
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === "/") pathname = "/index.html";

  // Resolve safely within ROOT to prevent path traversal.
  const filePath = path.normalize(path.join(ROOT, pathname));
  if (!filePath.startsWith(ROOT)) {
    sendJson(res, 403, { error: "Forbidden." });
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);

  if (req.method !== "GET") {
    res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Method not allowed");
    return;
  }

  if (url.pathname.startsWith("/api/")) {
    handleApi(req, res, url);
  } else {
    serveStatic(req, res, url);
  }
});

server.listen(PORT, () => {
  console.log(`Activity Suggester running at http://localhost:${PORT}`);
});
