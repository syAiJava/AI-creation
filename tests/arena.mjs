// Pure combat rules plus real, independently authenticated HTTP room sessions.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import core from "../arena-core.js";

const roster = [
  { id: 1, name: "甲", style: 0 },
  { id: 2, name: "乙", style: 1 },
];
const controls = (n, extra = {}) => ({
  n,
  x: 0,
  y: 0,
  a: null,
  fire: false,
  taps: [0, 0, 0, 0, 0],
  ...extra,
});
const steps = (m, count) => {
  for (let i = 0; i < count; i++) core.advance(m);
};
for (let style = 0; style < 3; style++) {
  for (const slot of [1, 2]) {
    const m = core.make([{ ...roster[0], style }, roster[1]]);
    steps(m, 180);
    const [a, b] = m.players;
    a.x = 350;
    b.x = 465;
    const v = controls(2);
    v.taps[slot] = 1;
    assert(core.command(m, a, v));
    assert(core.command(m, a, controls(1, { x: 1 })));
    assert.equal(a.input.x, 0);
    steps(m, 90);
    assert(b.hp < core.maxHP && a.cd[slot] > 0, style + " / " + slot);
    assert.equal(a.damage, core.maxHP - b.hp);
  }
}
{
  const m = core.make(roster);
  const [a, b] = m.players;
  assert(!core.command(m, a, controls(1, { x: 503 })));
  assert(!core.command(m, a, controls(1, { taps: [1, 1, 1, 1] })));
  core.command(m, a, controls(2, { x: 1, y: 1 }));
  steps(m, 179);
  assert.equal(a.x, 160);
  core.command(m, a, controls(3, { x: 1, y: 1 }));
  steps(m, 60);
  assert(Math.abs(Math.hypot(a.x - 160, a.y - 270) - 132) < 4);
  assert.equal(b.hp, core.maxHP);
  steps(m, 5600);
  assert.equal(m.phase, "ended");
  assert.equal(m.winner, null);
}
console.log(
  "PASS six class attacks, fixed-step movement, stale input rejection and time limit",
);

{
  const m = core.make([...roster, { id: 3, name: "丙", style: 2 }]);
  steps(m, 180);
  const [a, far, near] = m.players;
  core.command(m, a, controls(1, { fire: true }));
  steps(m, 44);
  assert(
    near.hp < core.maxHP && far.hp === core.maxHP,
    "Auto-aim must pick the nearest rival",
  );
}
const root = resolve(process.argv[2] || ".");
const data = mkdtempSync(resolve(".frostfire-tests-arena-"));
const proc = spawn(process.execPath, ["server/main.mjs"], {
  cwd: root,
  env: { ...process.env, HOST: "127.0.0.1", PORT: "0", FROSTFIRE_DATA: data },
  stdio: ["ignore", "pipe", "inherit"],
});
const sockets = [];
try {
  const output = createInterface({ input: proc.stdout });
  const [line] = await once(output, "line");
  const [, port] = /^Frostfire listening on port (\d+)$/.exec(line);
  const url = "http://127.0.0.1:" + port + "/api/arena";
  const send = (op, s, extra = {}) =>
    fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(s ? { Authorization: "Bearer " + s.token } : {}),
      },
      body: JSON.stringify({ op, ...extra }),
      signal: op === "stream" ? undefined : AbortSignal.timeout(5000),
    });
  async function call(op, s, extra, expected = 200) {
    const res = await send(op, s, extra);
    const body = res.status === 204 ? null : await res.json();
    assert.equal(res.status, expected, op + " " + (body?.error || ""));
    return body;
  }
  async function connect(s) {
    const res = await send("stream", s);
    assert.equal(res.status, 200);
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    sockets.push(reader);
    let buffer = "";
    async function read(ok) {
      for (;;) {
        const e = buffer.indexOf("\n");
        if (e >= 0) {
          const raw = buffer.slice(0, e);
          buffer = buffer.slice(e + 1);
          assert(!raw.includes("token") && !raw.includes(s.token));
          const msg = JSON.parse(raw);
          if (ok(msg)) return msg;
        } else {
          const block = await reader.read();
          assert(!block.done, "premature close");
          buffer += block.value;
        }
      }
    }
    return {
      reader,
      until: async (ok) => {
        let timer;
        try {
          return await Promise.race([
            read(ok),
            new Promise((_, reject) => {
              timer = setTimeout(
                () => reject(Error("stream timeout: " + ok)),
                7000,
              );
            }),
          ]);
        } finally {
          clearTimeout(timer);
        }
      },
    };
  }
  const host = await call("host", null, { name: "灰狼", style: 0 });
  const guest = (name, style = 1) => ({ code: host.code, name, style });
  await call("join", null, guest("<tag>"), 400);
  await call("join", null, guest("灰狼"), 409);
  await call("start", { token: "invalid" }, null, 401);
  const second = await call("join", null, guest("冰川"));
  const third = await call("join", null, guest("星火", 2));
  const fourth = await call("join", null, guest("幽冥", 0));
  await call("join", null, guest("第五人"), 409);
  const [a, b, c, d] = await Promise.all(
    [host, second, third, fourth].map(connect),
  );
  await a.until(
    (x) => x.roster.length === 4 && x.roster.every((p) => p.online),
  );
  await call("start", second, null, 409);
  await call("start", host, null, 409);
  await call("style", second, { style: 30 }, 409);
  await call("style", second, { style: 2 });
  for (const seat of [second, third, fourth])
    await call("ready", seat, { ready: true });
  await call("start", host);
  await call("join", null, guest("迟到者"), 409);
  await call("input", second, { round: 1, x: 700, damage: 500, hp: 500 }, 400);
  await c.until((x) => x.game?.phase === "countdown");
  await b.reader.cancel();
  await a.until((x) => x.roster.some((p) => !p.online));
  const b2 = await connect(second);
  await b2.until((x) => x.game?.phase === "play");
  for (let n = 1; n <= 15; n++) {
    await call(
      "input",
      second,
      {
        round: 1,
        ...controls(n, { x: -1, a: Math.PI, fire: true }),
        hp: 900,
        damage: 900,
      },
      204,
    );
    await wait(90);
  }
  const result = await a.until((x) => x.game?.players[0].hp < 120);
  assert(result.game.players[1].x < 800 && result.game.players[1].hp === 120);
  const match = await d.until((x) => x.game?.players[0].hp < 120);
  assert.equal(match.game.players[0].hp, result.game.players[0].hp);
  await call("leave", host);
  await b2.until((x) => x.owner === second.id && x.game.players.length === 3);
  await call("leave", third);
  await call("leave", fourth);
  await b2.until(
    (x) => x.game.phase === "ended" && x.game.winner === second.id,
  );
  await call("again", second);
  await b2.until((x) => x.game === null && x.roster.length === 1);
  await call("leave", second);
  await call("join", null, guest("已关闭"), 404);
  console.log(
    "PASS 4-player room, capacity, permissions, reconnect, shared hits, host migration, rematch, cleanup",
  );
} finally {
  for (const reader of sockets) reader.cancel().catch(() => {});
  proc.kill("SIGTERM");
  await once(proc, "exit");
  rmSync(data, { recursive: true, force: true });
}
