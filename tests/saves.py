"""Server, persistence and offline tests. All files live in a throwaway directory."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from pathlib import Path
import json
import os
import secrets
import shutil
import subprocess
import sys
import tempfile
import time
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from urllib.parse import urlsplit
from zipfile import ZipFile

from playwright.sync_api import sync_playwright
from activation import check_activation

ROOT = Path(__file__).resolve().parents[1]
CHROMIUM = os.getenv("CHROMIUM", shutil.which("chromium")) or None
EMPTY = {"version": 1, "run": None, "backup": None, "journey": None}


def build(root):
    html = root / "Frostfire-Save.html"
    package = root / "Frostfire-Server.zip"
    subprocess.run([sys.executable, ROOT / "bundle.py", html, "--server-zip", package], check=True)
    content = html.read_bytes()
    html.unlink()
    siege = root / "Frostfire-3D.html"
    three_d = siege.read_bytes()
    siege.unlink()
    lobby = root / "Frostfire-Lobby.html"
    entry = lobby.read_bytes()
    lobby.unlink()
    # Run the actual distributable. A missing server file must fail before release.
    with ZipFile(package) as archive:
        assert sorted(archive.namelist()) == [
            ".dockerignore", siege.name, lobby.name, html.name, "arena-core.js", "compose.https.yaml", "compose.yaml",
            "loot.js", "raid-rules.js", "save-format.js", "server/Dockerfile",
            "server/README.md", "server/arena.mjs", "server/frostfire.nginx.conf.example",
            "server/frostfire.service", "server/frostfire.socket", "server/main.mjs",
            "server/raid-saves.mjs", "server/raid.mjs", "server/schema.sql",
            "server/zone-game.mjs", "server/zone-rules.mjs", "server/zone.mjs",
            "siege/art/team.webp"
        ]
        archive.extractall(root)
    assert html.read_bytes() == content
    assert siege.read_bytes() == three_d
    assert lobby.read_bytes() == entry and b"data:image/webp" in entry
    print("PASS exact ZIP contents and identical standalone HTML")
    return content


@contextmanager
def service(root, port=0, max_saves=0):
    env = dict(os.environ, HOST="127.0.0.1", PORT=str(port),
               FROSTFIRE_MAX_SAVES=str(max_saves),
               FROSTFIRE_DATA=str(root / "data"))
    proc = subprocess.Popen(["node", "server/main.mjs"], cwd=root, env=env,
                            text=True, stdout=subprocess.PIPE)
    try:
        actual = int(proc.stdout.readline().strip().split()[-1])
        yield "http://127.0.0.1:" + str(actual)
    finally:
        proc.terminate()
        proc.wait(timeout=10)


def api(url, code, body=None, path="/api/save"):
    headers = {"Authorization": "Bearer " + code, "Content-Type": "application/json"}
    data = json.dumps(body).encode() if body is not None else None
    try:
        with urlopen(Request(url + path, data, headers), timeout=5) as response:
            return response.status, json.load(response)
    except HTTPError as exc:
        return exc.code, json.load(exc)


def check_api(url, html):
    assert urlopen(url + "/dungeon/").read() == html
    assert api(url, "", path="/health") == (200, {"ok": True})
    assert api(url, "", path="/saves.sqlite")[0] == 404
    assert api(url, "invalid")[0] == 401
    code = "FF-" + "-".join(secrets.choice("ABCDEFGH") * 6 for _ in range(5))
    assert api(url, code)[1]["rev"] == 0
    create = dict(base=0, id=secrets.token_hex(16), doc=EMPTY)
    assert api(url, code, create) == api(url, code, create)  # retry
    assert api(url, code, dict(create, doc={"version": 3}))[0] == 400
    assert api(url, code, dict(create, large="x" * 300000))[0] == 413

    def writer(_):
        return api(url, code, dict(create, base=1, id=secrets.token_hex(16)))[0]

    with ThreadPoolExecutor(max_workers=4) as pool:
        assert sorted(pool.map(writer, range(4))) == [200, 409, 409, 409]
    assert api(url, code)[1]["rev"] == 2
    print("PASS server health, isolated code, idempotence, validation, concurrent writes")


def wait(page, expr):
    # Avoid eval-based polling on the server's CSP-protected page.
    end = time.monotonic() + 12
    while time.monotonic() < end:
        if page.evaluate(expr):
            return
        page.wait_for_timeout(40)
    raise AssertionError(expr)


def open_game(page, url, errors):
    page.set_default_timeout(10000)
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    # Connect bare test origins to the game. Preserve fragments on real invite
    # URLs so those still exercise the lobby and the game's invitation flow.
    page.goto(url + "/dungeon/" if not urlsplit(url).path else url)
    wait(page, "typeof loading !== 'undefined' && !loading")
    assert page.evaluate("!audioContext && mode!=='play'")
    return page


def synced(page):
    wait(page, "record.rev>0 && !syncing && !offline && !pendingChoice && !record.dirty")


def summary(page):
    return page.evaluate("""() => {
      const r=horde;
      return {level:r.level, stats:r.stats, gear:r.gear, tree:r.tree, xp:r.xp, need:r.need,
        shards:r.shards, hp:r.hero.hp, kills:r.kills, wave:r.wave, age:r.age,
        weapon:r.weapon, boss:r.boss?.hp, mobs:r.mobs.length, cds:r.cds,
        drake:r.drake?.kind, chest:r.nextChest===Infinity, buffs:r.buffs};
    }""")


def battle(page):
    page.click("#audio")
    page.evaluate((ROOT / "tests" / "roundtrip.js").read_text(encoding="utf-8"))
    assert page.locator("#stat-attack").is_visible()
    assert page.evaluate("mode==='pause' && horde.boss && horde.shards>=2")
    page.click("#quickSlots button:first-child")
    assert page.locator("#inventory").is_visible()
    page.click("#autoGear")
    page.click("#enhanceItem")
    assert page.evaluate("horde.gear[0].worn.rank===1 && !horde.gear[0].auto")
    page.keyboard.press("Escape")
    assert page.evaluate("mode==='pause'")
    return summary(page)


def verify_resume(page, expected):
    assert page.evaluate("mode==='ready' && restoredRun && keys.size===0")
    assert page.locator("#launch").inner_text().startswith("继续游戏")
    assert page.locator("#newRun").is_visible()
    assert summary(page) == expected
    assert page.evaluate("""horde.boss && horde.mobs.includes(horde.boss) &&
        horde.loot.every(o=>o.gear||boosters.includes(o.boost)) &&
        get("liveHealth").textContent.includes(horde.stats.health) &&
        get("stat-attack").textContent===String(horde.stats.attack)""")


def check_devices(pw, root, html, errors):
    # Kill both the browser and the database process, then reopen them.
    profile = root / "profile"
    with service(root) as url:
        check_api(url, html)
        first = pw.chromium.launch_persistent_context(profile, executable_path=CHROMIUM)
        with first.pages[0].expect_event("worker", timeout=10000) as worker:
            a = open_game(first.pages[0], url, errors)
        assert worker.value.url.startswith("blob:")  # The server CSP allows local synthesis.
        expected = battle(a)
        synced(a)
        code = a.evaluate("record.code")
        assert api(url, code)[1]["doc"]["run"]["level"] == expected["level"]
        first.close()
    assert all(code.encode() not in f.read_bytes() for f in (root / "data").iterdir())
    with service(root, url.rsplit(":", 1)[1]) as same_url:
        first = pw.chromium.launch_persistent_context(profile, executable_path=CHROMIUM)
        a = open_game(first.pages[0], same_url, errors)
        verify_resume(a, expected)
        print("PASS real browser and SQLite restart, boss and enhanced equipment restored")
        other = pw.chromium.launch(executable_path=CHROMIUM)
        b = open_game(other.new_page(), same_url, errors)
        assert b.evaluate("record.rev===0 && horde.level===1 && !restoredRun")
        b.click("#saveToggle")
        b.click("#onlineSettings summary")
        b.fill("#joinCode", code)
        b.click("#joinCloud")
        b.click("#useIncoming")
        verify_resume(b, expected)
        # A browser that is offline must not advance the remote revision.
        before = api(url, code)[1]["rev"]
        b.context.set_offline(True)
        b.click("#launch")
        b.keyboard.press("3")
        b.keyboard.press("Escape")
        wait(b, "offline && record.dirty")
        b.keyboard.press("b")
        b.keyboard.press("2")
        b.click("#enhanceItem")
        b.keyboard.press("Escape")
        assert api(url, code)[1]["rev"] == before
        changed = summary(b)
        assert changed["gear"][1]["worn"]["rank"] == 1
        b.context.set_offline(False)
        b.evaluate("window.dispatchEvent(new Event('online'))")
        synced(b)
        remote = api(url, code)[1]
        assert remote["doc"]["run"]["gear"][1]["worn"]["rank"] == 1
        print("PASS new device, offline enhancement, reconnect and upload")
        a.click("#launch")
        a.keyboard.press("2")
        a.keyboard.press("Escape")
        wait(a, "pendingChoice?.kind==='conflict' && !syncing")
        assert api(url, code)[1] == remote
        a.click("#useIncoming")
        verify_resume(a, changed)
        a.click("#newRun")
        a.click("#useIncoming")
        synced(a)
        assert a.evaluate("horde.level===1 && !horde.kills && !restoredRun && record.doc.backup.level>1")
        a.reload()
        wait(a, "!loading")
        a.click("#saveToggle")
        a.click("#backupRun")
        a.click("#useIncoming")
        synced(a)
        verify_resume(a, changed)
        print("PASS conflict resolution, new run and return to prior run")
        other.close()
        first.close()


def check_offline(browser, root, html, errors):
    # An ordinary static origin has storage but no save endpoint. Fulfill the
    # document in memory with the browser offline, including reloads.
    page = browser.new_page()
    page.context.set_offline(True)
    url = "http://127.0.0.1:31491/"
    def serve(route):
        if route.request.url == url:
            route.fulfill(body=html, content_type="text/html; charset=utf-8")
        else:
            assert route.request.url == url + "api/save"
            route.fulfill(status=404)

    page.route("**/*", serve)
    open_game(page, url, errors)
    assert page.evaluate("storageOK && !record.url")
    expected = battle(page)
    page.reload()
    wait(page, "!loading")
    verify_resume(page, expected)
    page.click("#saveToggle")
    with page.expect_download() as download:
        page.click("#exportSave")
    output = root / "export.json"
    download.value.save_as(output)
    saved = json.loads(output.read_bytes())
    assert "code" not in saved and "url" not in saved
    page.click("#resetRun")
    page.click("#useIncoming")
    page.click("#saveToggle")
    bad = json.loads(output.read_bytes())
    bad["run"]["gear"][0]["worn"]["variant"] = 99
    page.set_input_files("#importFile", {"name": "bad.json", "mimeType": "application/json",
                                         "buffer": json.dumps(bad).encode()})
    wait(page, "get('saveMessage').textContent.includes('无效')")
    assert page.evaluate("horde.level===1 && !record.doc.run")
    page.set_input_files("#importFile", output)
    page.click("#useIncoming")
    verify_resume(page, expected)
    print("PASS offline reload, JSON export, invalid import rejected, restored backup")
    page.click("#expeditionTab")
    page.keyboard.press("t")
    page.click('[data-node="5"]')
    page.click('#learn')
    page.click('[data-node="7"]')
    page.click('#learn')
    page.keyboard.press("Escape")
    assert page.evaluate("journeyTree.slots[0]===7 && available(journeyTree)===0")
    page.evaluate("""() => {
      for(const f of foes)hitFoe(f,100,'#ffffff');
      finishHits();
    }""")
    assert page.evaluate("mode==='clear'")
    page.reload()
    wait(page, "!loading")
    page.click("#expeditionTab")
    assert page.evaluate("mode==='clear' && level===1")
    page.keyboard.press("3")
    assert page.evaluate("level===2 && ranks[2]===1")
    page.reload()
    wait(page, "!loading")
    page.click("#expeditionTab")
    assert page.evaluate("level===2 && ranks[2]===1 && mode==='ready' && hero.gold===40")
    assert page.evaluate("journeyTree.slots[0]===7 && available(journeyTree)===2")
    page.click("#hordeTab")
    verify_resume(page, expected)
    print("PASS independent expedition entry and pending skill reward")
    page.close()

    # Even with storage and web workers disabled, the offline game and score run.
    temp = browser.new_page()
    temp.on("pageerror", lambda exc: errors.append(str(exc)))
    temp.on("request", lambda req: errors.append(req.url))
    temp.context.set_offline(True)
    temp.evaluate("() => { window.Worker = undefined; }")
    temp.set_content(html.decode())
    assert temp.evaluate("!storageOK && !record.url && !loading")
    temp.click("#saveToggle")
    temp.set_input_files("#importFile", output)
    temp.click("#useIncoming")
    verify_resume(temp, expected)
    temp.click("#launch")
    wait(temp, "horde.age > " + str(expected["age"] + 0.1))
    wait(temp, "playing && playing.layers.length === 3 && audioContext.state === 'running'")
    temp.close()
    print("PASS music without workers, storage-disabled mode and zero network requests")


def check_file_url(browser, root, errors):
    # Use a new tab on the same browser profile to simulate closing the download
    # and reopening it later. No route interception or web server is involved.
    url = (root / "Frostfire-Save.html").as_uri()
    context = browser.new_context(offline=True)
    context.on("request", lambda req: errors.append("Unexpected network request from offline file")
               if req.url.startswith(("http:", "https:")) else None)
    try:
        page = open_game(context.new_page(), url, errors)
        assert page.evaluate("!httpGame && storageOK && !record.url")
        expected = battle(page)
        page.close()
        reopened = open_game(context.new_page(), url, errors)
        verify_resume(reopened, expected)
        reopened.click("#launch")
        wait(reopened, "horde.age > " + str(expected["age"] + 0.1))
        wait(reopened, "!!playing && audioContext.state==='running'")
        print("PASS standalone file opens offline, retains gear and skills across tabs and resumes music")
    finally:
        context.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--file-url", action="store_true",
                        help="Also reopen the downloaded HTML in browsers that allow file:// navigation")
    options = parser.parse_args()
    with tempfile.TemporaryDirectory(dir=ROOT,prefix=".frostfire-tests-") as tmp, sync_playwright() as driver:
        directory = Path(tmp)
        content = build(directory)
        failures = []
        check_activation(directory, content)
        check_devices(driver, directory, content, failures)
        engine = driver.chromium.launch(executable_path=CHROMIUM)
        try:
            check_offline(engine, directory, content, failures)
            if options.file_url:
                check_file_url(engine, directory, failures)
        finally:
            engine.close()
        assert not failures, failures
