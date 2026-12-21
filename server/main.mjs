// Node 22.13+ or 24 LTS. Only serve the bundled games and lobby. Never expose
// the project directory, the database, or the HTTP authorization header.
import { createServer } from "node:http";
import { isIP } from "node:net";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { homedir, networkInterfaces } from "node:os";
import saveFormat from "../save-format.js";
import { createZone } from "./zone.mjs";
import { createArena } from "./arena.mjs";
import { createRaidSaves } from "./raid-saves.mjs";

process.umask(0o077);
// This deployment has no TCP fallback. Only the local web server can open
// the systemd-owned Unix socket and it replaces X-Real-IP on every request.
const nginxSocket = process.env.FROSTFIRE_PROXY === "nginx-unix";
if (
  nginxSocket &&
  (process.env.LISTEN_PID !== String(process.pid) || process.env.LISTEN_FDS !== "1")
)
  throw Error("nginx-unix requires one socket from systemd");
const data =
  process.env.FROSTFIRE_DATA || join(homedir(), ".local", "share", "frostfire");
const lobby = readFileSync(new URL("../Frostfire-Lobby.html", import.meta.url));
const game = readFileSync(new URL("../Frostfire-Save.html", import.meta.url));
const siege = readFileSync(new URL("../Frostfire-3D.html", import.meta.url));
const teamArt = readFileSync(new URL("../siege/art/team.webp", import.meta.url));
const maxSaves = Number(process.env.FROSTFIRE_MAX_SAVES ?? 0);
if (!Number.isSafeInteger(maxSaves) || maxSaves < 0)
  throw Error("FROSTFIRE_MAX_SAVES must be a non-negative integer");
mkdirSync(data, { recursive: true, mode: 0o700 });
const db = new DatabaseSync(join(data, "saves.sqlite"));
db.exec("PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000;");
db.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));

const read = db.prepare(
  "SELECT revision, write_id, updated_at, payload FROM saves WHERE owner=?",
);
const initial = db.prepare(
  `INSERT INTO saves SELECT ?,1,?,?,?
   WHERE ?=0 OR (SELECT count(*) FROM saves)<?
   ON CONFLICT(owner) DO NOTHING`,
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
const raidSaves = createRaidSaves(db, current, replace);
const zone = createZone(json);
const arena = createArena(json, raidSaves);
async function handle(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'none'; script-src 'unsafe-inline'; worker-src blob:; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  );
  const path = req.url.split("?")[0];
  const page = ["/", "/index.html", "/Frostfire-Lobby.html"].includes(path)
    ? lobby
    : ["/dungeon", "/dungeon/", "/dungeon/index.html", "/Frostfire-Save.html"].includes(path)
      ? game
      : ["/3d", "/3d/", "/3d/index.html", "/Frostfire-3D.html"].includes(path)
        ? siege
        : null;
  if (page && ["GET", "HEAD"].includes(req.method)) {
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Length": page.length,
    });
    return res.end(req.method === "HEAD" ? undefined : page);
  }
  if (path === "/3d/team.webp" && ["GET", "HEAD"].includes(req.method)) {
    res.writeHead(200, {
      "Content-Type": "image/webp",
      "Content-Length": teamArt.length,
      "Cache-Control": "public, max-age=86400",
    });
    return res.end(req.method === "HEAD" ? undefined : teamArt);
  }
  if (path === "/health" && req.method === "GET") {
    probe.get();
    return json(res, 200, { ok: true });
  }
  if (path === "/favicon.ico") {
    res.writeHead(204);
    return res.end();
  }
  if (!["/api/save", "/api/save/raid", "/api/arena", "/api/siege"].includes(path))
    return json(res, 404, { error: "not found" });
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
  // Neither the direct TCP server nor a misconfigured TCP listener should
  // accept a client-supplied address as a rate-limit key.
  let ip = req.socket.remoteAddress;
  if (nginxSocket) {
    const source = req.headers["x-real-ip"];
    if (ip || !isIP(source)) return json(res, 400, { error: "proxy" });
    ip = source;
  } else if (process.env.FROSTFIRE_PROXY === "caddy") {
    const forwarded = req.headers["x-forwarded-for"];
    if (isIP(forwarded)) ip = forwarded;
  }
  if (path === "/api/siege") return zone.handle(req, res, ip);
  if (path === "/api/arena") return arena.handle(req, res, ip);
  if (limited(ip)) return json(res, 429, { error: "slow down" });
  const auth = req.headers.authorization ?? "";
  if (!/^Bearer FF(-[A-HJ-NP-Z2-9]{6}){5}$/.test(auth))
    return json(res, 401, { error: "missing or invalid save code" });
  const owner = createHash("sha256").update(auth.slice(7)).digest("hex");
  if (path === "/api/save/raid") return arena.handle(req, res, ip, owner);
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
  // A co-op character has a single writer until it leaves its room.
  // Delayed uploads from another tab must never replace the party rewards.
  if (raidSaves.locked(owner)) {
    const latest = current(owner);
    if (latest.rev !== base) return json(res, 409, latest);
    return json(res, 423, { error: "in party" });
  }
  const result =
    base === 0
      ? initial.run(owner, id, at, payload, maxSaves, maxSaves)
      : replace.run(id, at, payload, owner, base);
  if (result.changes) return json(res, 200, { rev: base + 1, id, at });
  const latest = current(owner);
  if (base === 0 && latest.rev === 0)
    return json(res, 507, { error: "save capacity" });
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
// Keep local-only access by default. --lan is an explicit opt-in to sharing.
const host =
  process.env.HOST ||
  (process.argv.includes("--lan") ? "0.0.0.0" : "127.0.0.1");
function listening() {
  if (nginxSocket) {
    console.log("Frostfire listening on the systemd Unix socket");
    return;
  }
  const port = server.address().port;
  console.log("Frostfire listening on port " + port);
  if (host === "0.0.0.0" && process.argv.includes("--lan")) {
    console.log(
      "同一局域网的玩家请在浏览器打开同一个地址，选择封锁区 07「组队大厅」、组队地牢或联机对战。",
    );
    for (const nic of Object.values(networkInterfaces()).flat()) {
      if (nic?.family === "IPv4" && !nic.internal)
        console.log("  http://" + nic.address + ":" + port + "/");
    }
  } else if (host === "0.0.0.0") {
    console.log("请从对外发布的游戏地址进入，再从房间复制邀请链接。");
  } else if (host === "127.0.0.1" || host === "localhost") {
    console.log("本机游戏  http://" + host + ":" + port + "/");
    console.log(
      "和朋友组队或对战，请在可信局域网用 node server/main.mjs --lan 启动。",
    );
  }
}
if (nginxSocket) server.listen({ fd: 3 }, listening);
else server.listen(Number(process.env.PORT ?? 3000), host, listening);
for (const signal of ["SIGTERM", "SIGINT"])
  process.once(signal, () => {
    zone.close();
    arena.close();
    server.close(() => db.close());
  });
