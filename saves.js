// One atomic local record holds the last acknowledged server revision and
// any unsent progress. The bearer code never enters the game data or exports.
const storageKey = "frostfire.progress.v1";
const codePattern = /^FF(-[A-HJ-NP-Z2-9]{6}){5}$/;
const httpGame = /^https?:$/.test(location.protocol);
function randomText(count, alphabet) {
  return Array.from(
    crypto.getRandomValues(new Uint8Array(count)),
    (v) => alphabet[v % alphabet.length],
  ).join("");
}
function newCode() {
  return (
    "FF-" +
    randomText(30, "ABCDEFGHJKLMNPQRSTUVWXYZ23456789").match(/.{6}/g).join("-")
  );
}
function serverOrigin(text) {
  const url = new URL(text.trim());
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.hash ||
    url.search ||
    url.origin === "null"
  )
    throw Error("address");
  if (httpGame && url.origin !== location.origin) throw Error("address");
  return url.origin;
}
const emptyDoc = () => ({ version: 1, run: null, backup: null, journey: null });
function newRecord(url = "", code = "") {
  return { url, code, doc: emptyDoc(), rev: 0, at: 0, dirty: "", sent: "" };
}
let record = newRecord(),
  storageOK = true,
  damaged = false,
  loading = true,
  applying = false;
let partySession = null;
let syncing = false,
  offline = false,
  saveLimitHit = false,
  pendingChoice = null,
  retryTimer,
  needsRead = false,
  lastStats,
  nextLocal = 0;
const canSave = () => !loading && !applying;
function writeLocal() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(record));
    storageOK = true;
  } catch {
    storageOK = false;
  }
}
function readLocal() {
  let raw;
  try {
    raw = localStorage.getItem(storageKey);
    if (!raw) {
      localStorage.setItem(storageKey + ".test", "1");
      localStorage.removeItem(storageKey + ".test");
      return null;
    }
  } catch {
    storageOK = false;
    return null;
  }
  try {
    const data = JSON.parse(raw);
    if (
      !saveFormat.valid(data.doc) ||
      !Number.isSafeInteger(data.rev) ||
      data.rev < 0 ||
      typeof data.url !== "string" ||
      (data.url &&
        (!codePattern.test(data.code) ||
          serverOrigin(data.url) !== data.url)) ||
      typeof data.dirty !== "string" ||
      typeof data.sent !== "string"
    )
      throw Error("invalid record");
    return data;
  } catch {
    damaged = true;
    try {
      localStorage.setItem(storageKey + ".damaged", raw);
    } catch {}
    return null;
  }
}
function scheduleSync(delay) {
  if (!record.url || pendingChoice || syncing) return;
  clearTimeout(retryTimer);
  retryTimer = setTimeout(() => syncProgress(), delay);
}
function changed(immediate = false) {
  record.dirty = randomText(32, "0123456789abcdef");
  writeLocal();
  updateSaveUI();
  if (!record.url) return;
  if (immediate) syncProgress();
  else if (!retryTimer) scheduleSync(1500);
}
function saveArena(immediate = false) {
  if (
    !canSave() ||
    !inHorde ||
    !horde ||
    (!horde.age &&
      !horde.kills &&
      !horde.gearCount &&
      !horde.tree.ranks.some(Boolean) &&
      !record.doc.run)
  )
    return;
  record.doc.run = packRun(horde);
  lastStats = horde.stats;
  nextLocal = horde.age + 3;
  changed(immediate);
}
function autosaveArena() {
  if (horde.stats !== lastStats || horde.age >= nextLocal) saveArena();
}
function saveJourney(phase) {
  if (!canSave() || inHorde || practice) return;
  record.doc.journey = packJourney(phase);
  changed(true);
}
function newArena() {
  if (record.doc.run) record.doc.backup = record.doc.run;
  record.doc.run = null;
  freshHorde();
  changed(true);
}
function restoreDocument(doc) {
  applying = true;
  try {
    record.doc = doc;
    loadProgress(doc);
    nextLocal = horde.age + 3;
    lastStats = horde.stats;
  } finally {
    applying = false;
  }
  updateSaveUI();
}
async function requestSave(target, upload = null) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), upload ? 9000 : 4500);
  const headers = { Authorization: "Bearer " + target.code };
  const body = upload ? JSON.stringify(upload) : undefined;
  if (upload) headers["Content-Type"] = "application/json";
  try {
    const response = await fetch(target.url + "/api/save", {
      method: upload ? "POST" : "GET",
      headers,
      body,
      signal: controller.signal,
      keepalive: !!body && body.length < 61000,
      credentials: "omit",
      redirect: "error",
      cache: "no-store",
      referrerPolicy: "no-referrer",
    });
    if (
      response.status === 404 ||
      (response.ok &&
        !response.headers.get("Content-Type")?.includes("application/json"))
    )
      throw Error("static");
    if (response.status === 507) throw Error("saveLimit");
    if (!response.ok && response.status !== 409) throw Error("unavailable");
    const result = await response.json();
    if (
      !Number.isSafeInteger(result.rev) ||
      result.rev < 0 ||
      ((!upload || response.status === 409) &&
        (result.rev === 0
          ? result.doc !== null
          : !saveFormat.valid(result.doc))) ||
      (upload &&
        response.ok &&
        (result.id !== upload.id || result.rev !== upload.base + 1))
    )
      throw Error("invalid reply");
    return result;
  } finally {
    clearTimeout(timeout);
  }
}
function acceptRemote(result) {
  record.rev = result.rev;
  record.at = result.at;
  record.dirty = "";
  record.sent = "";
  restoreDocument(result.doc || emptyDoc());
  writeLocal();
}
function compareRemote(remote) {
  if (remote.rev === record.rev) return;
  // A previous upload may have reached the server just before the tab closed.
  if (
    record.sent &&
    remote.id === record.sent &&
    remote.rev === record.rev + 1
  ) {
    record.rev = remote.rev;
    record.at = remote.at;
    if (record.dirty === record.sent) record.dirty = "";
    record.sent = "";
    writeLocal();
    return;
  }
  if (
    !record.dirty &&
    remote.rev > record.rev &&
    (loading || (!record.doc.run && !record.doc.journey))
  ) {
    acceptRemote(remote);
  } else {
    pendingChoice = { kind: "conflict", remote };
    if (!loading) showConflict();
  }
}
async function syncProgress(readFirst = false) {
  if (!record.url || pendingChoice || partySession) return;
  if (readFirst) needsRead = true;
  if (syncing) return;
  clearTimeout(retryTimer);
  retryTimer = null;
  syncing = true;
  updateSaveUI();
  const target = record;
  try {
    if (needsRead || offline) {
      needsRead = false;
      const remote = await requestSave(target);
      if (record !== target) return;
      offline = false;
      compareRemote(remote);
    }
    if (!pendingChoice && target.dirty) {
      target.sent = target.dirty;
      writeLocal();
      const result = await requestSave(target, {
        base: target.rev,
        id: target.sent,
        doc: target.doc,
      });
      if (record !== target) return;
      if (result.doc !== undefined) compareRemote(result);
      else {
        target.at = result.at;
        target.rev = result.rev;
        if (target.dirty === target.sent) target.dirty = "";
        target.sent = "";
        writeLocal();
      }
    }
  } catch (error) {
    if (record !== target) return;
    if (error.message === "static" && !target.rev && httpGame) {
      // A standalone copy may also be served by an ordinary static file server.
      target.url = target.code = "";
      writeLocal();
    } else {
      saveLimitHit = error.message === "saveLimit";
      offline = true;
    }
  } finally {
    syncing = false;
    updateSaveUI();
    if (offline || record.dirty || needsRead)
      scheduleSync(offline ? (saveLimitHit ? 60000 : 12000) : 750);
  }
}
async function initProgress() {
  setupArchives();
  const cached = readLocal();
  record =
    cached || (httpGame ? newRecord(location.origin, newCode()) : newRecord());
  if (httpGame && !record.url) {
    record.url = location.origin;
    record.code = newCode();
  }
  if (record.doc.run || record.doc.journey) restoreDocument(record.doc);
  if (record.url) {
    if (!cached) writeLocal();
    get("readingSave").hidden = false;
    document.querySelector("main").inert = true;
    await syncProgress(true);
    get("readingSave").hidden = true;
    document.querySelector("main").inert = false;
  }
  loading = false;
  updateSaveUI();
  if (pendingChoice) showConflict();
  window.addEventListener("online", () => syncProgress(true));
  window.addEventListener("pagehide", () => {
    if (inHorde && mode === "play") saveArena(true);
    else if (record.dirty) syncProgress();
  });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) syncProgress(true);
  });
  window.addEventListener("focus", () => {
    if (record.url && !syncing) syncProgress(true);
  });
}
