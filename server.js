// Lliuraments server: static files from webs/ + a JSON API under /api.
// Node built-ins only. The data file is read fresh on every API request;
// writes are serialised through one queue and persisted atomically
// (write to a .tmp file, then rename over the original).

import { createServer as createHttpServer } from "node:http";
import { readFileSync, writeFileSync, renameSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import {
  addDelivery,
  addPractice,
  addStudent,
  deletePractice,
  deleteStudent,
  removeDelivery,
  updatePractice,
  updateStudent,
  validateDelivery,
  validatePractice,
  validateStudent,
} from "./webs/lliuraments.js";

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

function readBody(req, limit = 64 * 1024) {
  return new Promise((resolvePromise, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error("body too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolvePromise(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

// One in-memory queue per server: read-modify-write of the whole data file,
// so concurrent requests can never interleave and tear the file.
function createWriteQueue() {
  let last = Promise.resolve();
  return {
    run(task) {
      const next = last.then(task, task);
      last = next.then(
        () => undefined,
        () => undefined
      );
      return next;
    },
  };
}

// Read the data file as a snapshot, or throw a 500 error when it cannot be
// read or parsed.
function readData(dataFile) {
  try {
    return JSON.parse(readFileSync(dataFile, "utf8"));
  } catch {
    throw { status: 500, message: "No s'han pogut llegir les dades." };
  }
}

// Persist a snapshot atomically: write a .tmp file, then rename it over the
// original.
function writeData(dataFile, data) {
  writeFileSync(`${dataFile}.tmp`, JSON.stringify(data, null, 2));
  renameSync(`${dataFile}.tmp`, dataFile);
}

// Collection routes, shared by students (/api/students, /api/students/{id})
// and practices (/api/practices, /api/practices/{id}): POST creates, PATCH
// and DELETE act on one id. Each accepted method maps to one pure transform
// from webs/lliuraments.js; the whole read-modify-write runs inside the
// write queue, one request at a time, and persists through a .tmp file
// renamed over the original.
function handleCollection({ req, res, pathname, dataFile, queue, resource, transforms, notFound }) {
  const match = new RegExp(`^/api/${resource}(?:/(\\d+))?$`).exec(pathname);
  if (!match) return false;
  const id = match[1] === undefined ? null : Number(match[1]);

  let mutate = null;
  let status = 200;
  if (req.method === "POST" && id === null && transforms.create) {
    status = 201;
    mutate = (data, payload) => transforms.create(data, payload);
  } else if (req.method === "PATCH" && id !== null && transforms.update) {
    mutate = (data, payload) => transforms.update(data, id, payload);
  } else if (req.method === "DELETE" && id !== null && transforms.remove) {
    mutate = (data) => transforms.remove(data, id);
  }
  if (mutate === null) {
    sendJson(res, 405, { error: "Mètode no permès." });
    return true;
  }

  queue
    .run(async () => {
      let payload = {};
      if (req.method !== "DELETE") {
        const body = await readBody(req);
        let parsed;
        try {
          parsed = JSON.parse(body);
        } catch {
          throw { status: 400, message: "Cos de sol·licitud no vàlid." };
        }
        if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
          throw { status: 400, message: "Cos de sol·licitud no vàlid." };
        }
        const problem = transforms.validate(parsed);
        if (problem) throw { status: 400, message: problem };
        payload = parsed;
      }

      const data = readData(dataFile);

      const next = mutate(data, payload);
      if (next === null) throw { status: 404, message: notFound };

      writeData(dataFile, next);
      sendJson(res, status, next);
    })
    .catch((error) => {
      if (!res.headersSent) {
        if (error?.status) sendJson(res, error.status, { error: error.message });
        else sendJson(res, 500, { error: "Error intern del servidor." });
      } else {
        res.end();
      }
    });
  return true;
}

// Shared error tail for the write routes: answer with the error's status and
// message, or a generic 500, unless the response was already started.
function failRequest(res, error) {
  if (!res.headersSent) {
    if (error?.status) sendJson(res, error.status, { error: error.message });
    else sendJson(res, 500, { error: "Error intern del servidor." });
  } else {
    res.end();
  }
}

// Delivery route, served through the same write queue and atomic persistence
// as the collection routes:
// - POST /api/deliveries marks one { studentId, practiceId, date } row.
//   Unknown ids and malformed dates are validation errors (400); a pair that
//   already has a delivery is a conflict (409): a marked cell is locked and
//   can only be changed through the undo (DELETE).
// - DELETE /api/deliveries/{studentId}/{practiceId} undoes the delivery of
//   that pair (deletes the row) and answers 200 with the full snapshot; a
//   pair without a delivery answers 404. Undoing unlocks the pair, so a
//   later POST for the same pair answers 201 again.
function handleDeliveries({ req, res, pathname, dataFile, queue }) {
  const deleteMatch = /^\/api\/deliveries\/(\d+)\/(\d+)$/.exec(pathname);

  if (pathname === "/api/deliveries") {
    if (req.method !== "POST") {
      sendJson(res, 405, { error: "Mètode no permès." });
      return true;
    }

    queue
      .run(async () => {
        const body = await readBody(req);
        let payload;
        try {
          payload = JSON.parse(body);
        } catch {
          throw { status: 400, message: "Cos de sol·licitud no vàlid." };
        }
        if (payload === null || typeof payload !== "object" || Array.isArray(payload)) {
          throw { status: 400, message: "Cos de sol·licitud no vàlid." };
        }

        const data = readData(dataFile);

        const problem = validateDelivery(data, payload);
        if (problem) throw { status: 400, message: problem };

        // A delivery for this pair already exists: the cell is locked.
        const next = addDelivery(data, payload);
        if (next === null) throw { status: 409, message: "Aquest lliurament ja està marcat." };

        writeData(dataFile, next);
        sendJson(res, 201, next);
      })
      .catch((error) => failRequest(res, error));
    return true;
  }

  if (deleteMatch && req.method === "DELETE") {
    const studentId = Number(deleteMatch[1]);
    const practiceId = Number(deleteMatch[2]);

    queue
      .run(async () => {
        const data = readData(dataFile);

        // Undoing deletes the row; a pair without a delivery is "not found".
        const next = removeDelivery(data, studentId, practiceId);
        if (next === null) throw { status: 404, message: "Aquest lliurament no existeix." };

        writeData(dataFile, next);
        sendJson(res, 200, next);
      })
      .catch((error) => failRequest(res, error));
    return true;
  }

  return false;
}

const STUDENT_ROUTES = {
  validate: validateStudent,
  create: addStudent,
  update: updateStudent,
  remove: deleteStudent,
};

const PRACTICE_ROUTES = {
  validate: validatePractice,
  create: addPractice,
  update: updatePractice,
  remove: deletePractice,
};

async function handleRequest(req, res, context) {
  const { pathname } = new URL(req.url, "http://localhost");

  if (pathname === "/api/data") {
    if (req.method !== "GET") {
      sendJson(res, 405, { error: "Mètode no permès." });
      return;
    }
    let content;
    try {
      content = await readFile(context.dataFile, "utf8");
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

  if (pathname.startsWith("/api/students")) {
    const handled = handleCollection({
      req,
      res,
      pathname,
      ...context,
      resource: "students",
      transforms: STUDENT_ROUTES,
      notFound: "Alumne desconegut.",
    });
    if (handled) return;
    sendJson(res, 404, { error: "Ruta desconeguda." });
    return;
  }

  if (pathname.startsWith("/api/practices")) {
    const handled = handleCollection({
      req,
      res,
      pathname,
      ...context,
      resource: "practices",
      transforms: PRACTICE_ROUTES,
      notFound: "Pràctica desconeguda.",
    });
    if (handled) return;
    sendJson(res, 404, { error: "Ruta desconeguda." });
    return;
  }

  if (pathname === "/api/deliveries" || pathname.startsWith("/api/deliveries/")) {
    const handled = handleDeliveries({ req, res, pathname, ...context });
    if (handled) return;
    sendJson(res, 404, { error: "Ruta desconeguda." });
    return;
  }

  if (pathname.startsWith("/api/")) {
    sendJson(res, 404, { error: "Ruta desconeguda." });
    return;
  }

  const filePath = resolveStaticPath(context.websDir, pathname);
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
  const context = { dataFile, websDir, queue: createWriteQueue() };
  return createHttpServer((req, res) => {
    handleRequest(req, res, context).catch(() => {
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
