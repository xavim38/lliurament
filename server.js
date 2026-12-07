// Lliuraments server: static files from webs/ + a read-only JSON API under /api.
// Node built-ins only. The data file is read fresh on every API request.

import { createServer as createHttpServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

function sendJson(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

// Resolve a URL pathname to a file inside websDir, or null when it escapes it.
function resolveStaticPath(websDir, pathname) {
  const decoded = decodeURIComponent(pathname);
  const relative = decoded === "/" ? "index.html" : decoded.replace(/^\/+/, "");
  const filePath = resolve(join(websDir, sep, relative));
  const root = resolve(websDir) + sep;
  if (filePath !== resolve(websDir) && !filePath.startsWith(root)) {
    return null;
  }
  return filePath;
}

async function handleRequest(req, res, dataFile, websDir) {
  const { pathname } = new URL(req.url, "http://localhost");

  if (pathname === "/api/data") {
    if (req.method !== "GET") {
      sendJson(res, 405, { error: "Mètode no permès." });
      return;
    }
    let content;
    try {
      content = await readFile(dataFile, "utf8");
    } catch {
      sendJson(res, 500, { error: "No s'han pogut llegir les dades." });
      return;
    }
    let data;
    try {
      data = JSON.parse(content);
    } catch {
      sendJson(res, 500, { error: "Les dades no són vàlides." });
      return;
    }
    sendJson(res, 200, data);
    return;
  }

  if (pathname.startsWith("/api/")) {
    sendJson(res, 404, { error: "Ruta desconeguda." });
    return;
  }

  const filePath = resolveStaticPath(websDir, pathname);
  if (!filePath) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }

  const type = MIME_TYPES[extname(filePath).toLowerCase()];
  if (!type) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }

  let content;
  try {
    content = await readFile(filePath);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }
  res.writeHead(200, { "Content-Type": type });
  res.end(content);
}

// Build the HTTP server without listening; the caller decides host and port.
export function createServer(dataFile) {
  const websDir = join(dirname(fileURLToPath(import.meta.url)), "webs");
  return createHttpServer((req, res) => {
    handleRequest(req, res, dataFile, websDir).catch(() => {
      if (!res.headersSent) {
        sendJson(res, 500, { error: "Error intern del servidor." });
      } else {
        res.end();
      }
    });
  });
}

// Only listen when server.js runs directly (not when imported by the tests).
const entry = process.argv[1] ? resolve(process.argv[1]) : null;
if (entry === fileURLToPath(import.meta.url)) {
  const rootDir = dirname(fileURLToPath(import.meta.url));
  const port = Number(process.env.PORT) || 3000;
  createServer(join(rootDir, "data", "lliuraments.json")).listen(port, () => {
    console.log(`Lliuraments server at http://localhost:${port}`);
  });
}
