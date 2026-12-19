// Node 22.13+ or 24 LTS. The only served file is the built game. Never expose
// the project directory, the database, or the HTTP authorization header.
import { createServer } from "node:http";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import saveFormat from "../save-format.js";

process.umask(0o077);
const data =
  process.env.FROSTFIRE_DATA || join(homedir(), ".local", "share", "frostfire");
const game = readFileSync(new URL("../Frostfire-Save.html", import.meta.url));
mkdirSync(data, { recursive: true, mode: 0o700 });
const db = new DatabaseSync(join(data, "saves.sqlite"));
db.exec("PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000;");
db.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));

const read = db.prepare(
  "SELECT revision, write_id, updated_at, payload FROM saves WHERE owner=?",
);
const initial = db.prepare(
  "INSERT INTO saves VALUES (?,1,?,?,?) ON CONFLICT(owner) DO NOTHING",
);
const replace = db.prepare(
  "UPDATE saves SET revision=revision+1, write_id=?, updated_at=?, payload=? WHERE owner=? AND revision=?",
);
const probe = db.prepare("SELECT 1 FROM saves LIMIT 1");
function json(res, code, data) {
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}
function current(owner) {
  const row = read.get(owner);
  return row
    ? {
        rev: row.revision,
        id: row.write_id,
        at: row.updated_at,
        doc: JSON.parse(row.payload),
      }
    : { rev: 0, id: null, at: 0, doc: null };
}

const counts = new Map();
setInterval(() => counts.clear(), 60000).unref();
function limited(ip, creation = false) {
  const key = (creation ? "new:" : "api:") + ip;
  const n = (counts.get(key) || 0) + 1;
  counts.set(key, n);
  return n > (creation ? 15 : 240);
}
async function handle(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'none'; script-src 'unsafe-inline'; worker-src blob:; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  );
  const path = req.url.split("?")[0];
  if (
    ["/", "/index.html", "/Frostfire-Save.html"].includes(path) &&
    ["GET", "HEAD"].includes(req.method)
  ) {
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Length": game.length,
    });
    return res.end(req.method === "HEAD" ? undefined : game);
  }
  if (path === "/health" && req.method === "GET") {
    probe.get();
    return json(res, 200, { ok: true });
  }
  if (path === "/favicon.ico") {
    res.writeHead(204);
    return res.end();
  }
  if (path !== "/api/save") return json(res, 404, { error: "not found" });
  // file:// documents can opt into this service. No cookies are used.
  if (req.headers.origin === "null") {
    res.setHeader("Access-Control-Allow-Origin", "null");
    res.setHeader("Vary", "Origin");
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Authorization, Content-Type",
    );
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  }
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }
  const ip = req.socket.remoteAddress;
  if (limited(ip)) return json(res, 429, { error: "slow down" });
  const auth = req.headers.authorization ?? "";
  if (!/^Bearer FF(-[A-HJ-NP-Z2-9]{6}){5}$/.test(auth))
    return json(res, 401, { error: "missing or invalid save code" });
  const owner = createHash("sha256").update(auth.slice(7)).digest("hex");
  if (req.method === "GET") return json(res, 200, current(owner));
  if (req.method !== "POST") return json(res, 405, { error: "method" });
  if (req.headers["content-type"]?.split(";")[0] !== "application/json")
    return json(res, 415, { error: "JSON required" });
  const max = saveFormat.limit + 1024;
  if (Number(req.headers["content-length"]) > max)
    return json(res, 413, { error: "too large" });
  const chunks = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    if (size > max) return json(res, 413, { error: "too large" });
    chunks.push(part);
  }
  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return json(res, 400, { error: "bad JSON" });
  }
  const { base, id, doc } = body ?? {};
  if (
    !Number.isSafeInteger(base) ||
    base < 0 ||
    typeof id !== "string" ||
    !/^[a-f0-9]{32}$/.test(id) ||
    !saveFormat.valid(doc)
  )
    return json(res, 400, { error: "invalid save" });
  const payload = JSON.stringify(doc);
  if (Buffer.byteLength(payload) > saveFormat.limit)
    return json(res, 413, { error: "too large" });
  if (!base && limited(ip, true))
    return json(res, 429, { error: "too many new saves" });
  // The version comparison and write are one SQL statement, including the
  // first upload. Retrying a successful write after a lost response is safe.
  const at = Date.now();
  const result =
    base === 0
      ? initial.run(owner, id, at, payload)
      : replace.run(id, at, payload, owner, base);
  if (result.changes) return json(res, 200, { rev: base + 1, id, at });
  const latest = current(owner);
  if (
    latest.id === id &&
    latest.rev === base + 1 &&
    JSON.stringify(latest.doc) === payload
  )
    return json(res, 200, { rev: latest.rev, id, at: latest.at });
  return json(res, 409, latest);
}
const server = createServer(
  { requestTimeout: 15000, headersTimeout: 10000 },
  (req, res) => {
    handle(req, res).catch(() => {
      if (!res.headersSent) json(res, 500, { error: "save unavailable" });
      else res.end();
    });
  },
);
server.listen(
  Number(process.env.PORT ?? 3000),
  process.env.HOST || "127.0.0.1",
  () => {
    console.log("Frostfire listening on port " + server.address().port);
  },
);
for (const signal of ["SIGTERM", "SIGINT"])
  process.once(signal, () => {
    server.close(() => db.close());
  });
