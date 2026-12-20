"""Play a raid with two independent saves on the actual downloadable server."""
from pathlib import Path
import json
import secrets
import subprocess
import tempfile

from playwright.sync_api import sync_playwright
from saves import CHROMIUM, ROOT, api, build, open_game, service, synced, wait

# Two characters with different weapons and skills. Each has a previous run,
# a separate expedition, an upgraded locked weapon, and an active solo potion.
PREPARE = """i => {
  let seed = 3590 + i;
  const original = Math.random;
  Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const r = makeBattle(!i, i);
  for (let n = 1; n < (i ? 8 : 17); n++) awardExperience(r, r.need);
  for (let s = 0; s < 4; s++) equipDrop(r, rollGear(r, true));
  r.gear[0].worn.rank = i + 1;
  r.gear[0].auto = false;
  r.tree.ranks.splice(0, 7, 2, 1, 1, 1, 1, 1, 1);
  r.tree.slots = [6, 2];
  r.tree.cd[2] = 2.15;
  r.buffs.rage = 3.5;
  r.age = 9 + i;
  r.shards = 3 + i;
  refreshStats(r);
  const tree = copyTree();
  tree.ranks.splice(10, 3, 1, 1, 1);
  tree.slots = [11, 12];
  const journey = {tree, level:2, stage:'ready', at:Date.now(), ranks:[1,0,0], hp:9, gold:11+i, potions:1};
  const doc = {...emptyDoc(), run:packRun(r), backup:packRun(makeBattle(false)), journey};
  Math.random = original;
  if (!saveFormat.valid(doc)) throw Error("bad test save");
  restoreDocument(doc);
  changed(true);
}"""


def enter(page, name):
    page.fill("#playerName", name)
    assert page.locator("#partyGear .vacant").count() == 0
    assert page.evaluate("""() => {
      const stats = deriveStats({...horde, cheat:false, buffs:{}, tree:partyTree()});
      return get('partyStats').textContent.includes('攻击 '+stats.attack)
         && stats.attack<horde.stats.attack;
    }""")


def check_locks(url, before, code, invite):
    request = dict(op="host", source="run", rev=before["rev"], name="旅人")
    assert api(url, "", request, "/api/save/raid")[0] == 401
    assert api(url, code, request, "/api/save/raid")[1]["error"] == "busy"
    assert api(url, "", dict(op="join", code=invite, name="旅人", style=0),
               "/api/arena")[1]["error"] == "coopOnly"
    upload = dict(base=before["rev"], id=secrets.token_hex(16), doc=before["doc"])
    assert api(url, code, upload)[0] == 423
    assert api(url, code)[1] == before
    print("PASS separate PvP/party rooms, one seat per save, conflicting writes locked")


def check_result(p, url, code, prior):
    p.keyboard.up("j")
    assert p.inner_text("#outcome") == "圣堂已肃清"
    assert p.locator("#raidRewards > div").count() == 3
    assert "服务器和本机" in p.inner_text("#raidRewards")
    # Verify the real link between account, private receipt and persistent save.
    new = api(url, code)[1]
    assert new["rev"] == prior["rev"] + 3
    assert new["doc"] == p.evaluate("record.doc") == p.evaluate("readLocal().doc")
    for k in ["backup", "journey"]:
        assert new["doc"][k] == prior["doc"][k]
    run, original = new["doc"]["run"], prior["doc"]["run"]
    assert run["level"] == original["level"] + 2
    assert run["gearCount"] == original["gearCount"] + 3
    assert run["shards"] == original["shards"] + 8
    assert run["gear"][0]["worn"] == original["gear"][0]["worn"]
    assert sum(len(slot["spares"]) for slot in run["gear"]) == 3
    assert p.evaluate("packRun(horde).gear") == run["gear"]
    for k in ["tree", "age", "weapon", "mobs", "cheat", "buffs", "wave", "kills", "cds"]:
        assert run[k] == original[k], k
    assert p.evaluate("horde.level") == run["level"]
    assert api(url, code, dict(base=prior["rev"], id=secrets.token_hex(16),
                               doc=prior["doc"]))[0] == 409
    return new


def check_result_layout(p):
    # The skill bar must not cover the rewards or exit buttons, even in landscape.
    for w, h in [(390, 844), (844, 390), (568, 320), (360, 720)]:
        p.set_viewport_size({"width": w, "height": h})
        p.locator("#leaveMatch").scroll_into_view_if_needed()
        assert p.evaluate("""() => {
          const result = get('result');
          const clickable = id => {
            const e = get(id), r = e.getBoundingClientRect();
            return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
          };
          return clickable('leaveMatch') && clickable('again') &&
           result.scrollWidth <= result.clientWidth + 1;
        }"""), (w, h)


def play(browser, url, errors):
    host = open_game(browser.new_page(viewport={"width": 1366, "height": 768}), url, errors)
    guest = open_game(browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True),
                      url, errors)
    pages = [host, guest]
    codes, initial = [], []
    for i, p in enumerate(pages):
        p.click("#audio")
        p.evaluate(PREPARE, i)
        synced(p)
        codes.append(p.evaluate("record.code"))
        initial.append(api(url, codes[i])[1])
    assert codes[0] != codes[1]
    host.click("#coopTab")
    enter(host, "铁卫")
    host.click("#partyTier button:last-child")
    assert "深渊" in host.inner_text("#raidTier")
    host.click("#partyTier button:first-child")
    host.click("#hostRoom")
    host.wait_for_selector("#inviteCode:visible")
    invite = host.inner_text("#inviteCode")
    check_locks(url, initial[0], codes[0], invite)
    guest.evaluate("invite => location.hash = 'coop='+invite", invite)
    guest.wait_for_selector("#roomCode:visible")
    guest.tap("#manageRaid")
    guest.click("#closeArchives")
    guest.wait_for_selector("#roomCode:visible")
    assert guest.is_visible("#raidTier")
    assert guest.input_value("#roomCode") == invite
    enter(guest, "霜影")
    guest.tap("#partySource [data-source=journey]")
    assert "雷牢" in guest.inner_text("#partySkills")
    guest.tap("#joinRoom")
    guest.tap("#roomAction")
    wait(host, "!get('roomAction').disabled")
    assert "Lv.8" in host.inner_text("#roster") and "Lv.17" in guest.inner_text("#roster")
    host.click("#roomAction")
    for p in pages:
        p.wait_for_selector("#pvpCanvas:visible")
        wait(p, "get('combatToast').hidden")
    assert "冰矛齐射" in host.inner_text("#pvpActions") and "陨火" in host.inner_text("#pvpActions")
    assert "魂链" in guest.inner_text("#pvpActions") and "雷牢" in guest.inner_text("#pvpActions")
    assert "雷链" in guest.inner_text("#pvpActions")
    guest.tap("#pvpActions button:nth-child(7)")
    wait(guest, "get('pvpActions').children[6].classList.contains('onCooldown')")
    host.keyboard.press("e")
    wait(host, "get('pvpActions').children[5].classList.contains('onCooldown')")
    for p in pages:
        p.keyboard.down("j")
    # Miss the first receipt on purpose. Reopening the same stream must
    # recover exactly one award without re-rolling the item or changing seat.
    guest.context.set_offline(True)
    wait(guest, "get('netState').textContent.includes('重连')")
    host.wait_for_selector("#pvpField[data-stage='1']", timeout=24000)
    guest.context.set_offline(False)
    wait(guest, "record.rev===" + str(initial[1]["rev"] + 1))
    assert guest.evaluate("record.doc") == api(url, codes[1])[1]["doc"]
    assert guest.evaluate("partySession.drops.length===1")
    guest.keyboard.up("j")
    guest.keyboard.down("j")
    print("PASS saved equipment, distinct active skills and weapons, touch and keyboard, missed award recovery")
    host.wait_for_selector("#pvpField[data-stage='2']", timeout=28000)
    wait(host, "get('combatToast').hidden")
    for p in pages:
        for key in ("r", "l", "c", "e"):
            p.keyboard.press(key)
    for p in pages:
        p.wait_for_selector("#result:visible", timeout=45000)
    after = [check_result(p, url, codes[i], initial[i]) for i, p in enumerate(pages)]
    assert host.inner_text("#ranking").replace(" · 你", "") == guest.inner_text("#ranking").replace(" · 你", "")
    check_result_layout(guest)
    print("PASS three gates, boss victory, separate rewards, protected gear and solo progress, mobile results")
    host.click("#again")
    # Each client receives the return-to-lobby snapshot independently.
    # Until its own lobby is visible, the hidden preview is from the last run.
    for p, saved in zip(pages, after):
        p.wait_for_selector("#seats:visible")
        label = p.inner_text("#partyLevel")
        level = saved["doc"]["run"]["level"]
        assert label.endswith(f"Lv.{level}"), (label, level)
        assert f"Lv.{level} ·" in p.inner_text("#roster")
    guest.tap("#roomAction")
    host.click("#roomAction")
    guest.wait_for_selector("#pvpCanvas:visible")
    guest.click("#pvpClose")
    guest.click("#quitBattle")
    wait(host, "get('scoreboard').children.length===1")
    assert not host.is_visible("#result")
    host.click("#pvpClose")
    host.click("#quitBattle")
    for i, p in enumerate(pages):
        assert p.evaluate("!partySession && !get('colosseum').open && mode==='ready'")
        assert api(url, codes[i])[1] == after[i]
        p.close()
    print("PASS rematch, departure without false victory or additional rewards")
    return codes, after


def restart(browser, url, errors, codes, saved):
    for code, expected in zip(codes, saved):
        assert api(url, code)[1] == expected
        # Empty browser, only the personal code is known. Restore from SQLite.
        p = open_game(browser.new_page(), url, errors)
        p.evaluate("code=>localStorage.setItem(storageKey,JSON.stringify(newRecord(location.origin,code)))", code)
        p.reload()
        wait(p, "!loading && record.rev>0")
        assert p.evaluate("record.doc") == expected["doc"]
        assert p.evaluate("packRun(horde).gear") == expected["doc"]["run"]["gear"]
        assert p.evaluate("horde.level") == expected["doc"]["run"]["level"]
        assert p.evaluate("horde.tree") == expected["doc"]["run"]["tree"]
        p.close()
    print("PASS restart and restore on fresh devices from each server save")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory(dir=ROOT, prefix=".frostfire-tests-") as tmp:
        root = Path(tmp)
        build(root)
        with sync_playwright() as driver:
            engine = driver.chromium.launch(executable_path=CHROMIUM)
            errors = []
            try:
                with service(root) as url:
                    codes, results = play(engine, url, errors)
                with service(root, int(url.rsplit(":", 1)[1])) as url:
                    restart(engine, url, errors, codes, results)
                assert not errors, errors
            finally:
                engine.close()
        subprocess.run(["node", ROOT / "tests/raid.mjs", root], check=True, timeout=90,
                       input=json.dumps(results[0]["doc"]), text=True)
