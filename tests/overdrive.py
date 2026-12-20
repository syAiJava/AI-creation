"""Run with Python 3, Playwright and Chromium. The game itself has no dependencies."""
from pathlib import Path
import os
import shutil
import subprocess
import sys
import tempfile

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def bundle():
    with tempfile.TemporaryDirectory(dir=ROOT, prefix=".frostfire-tests-") as out:
        html = Path(out) / "game.html"
        subprocess.run([sys.executable, str(ROOT / "bundle.py"), str(html)], check=True)
        return html.read_text(encoding="utf-8")


def check(page):
    errors = []
    # The music worker loads from an in-memory blob, without a network connection.
    page.on("request", lambda req: None if req.url.startswith("blob:") else errors.append(req.url))
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.context.set_offline(True)
    page.set_content(bundle())
    assert page.locator("script[src], link[href]").count() == 0
    assert page.evaluate("inHorde && horde.cheat && !audioContext && mode==='ready'")

    # Exercise real controls before the deterministic simulation.
    page.keyboard.press("g")
    assert page.evaluate("!horde.cheat && !horde.charge")
    page.click("#cheat")
    page.click("#arsenal button:nth-child(2)")
    page.click("#launch")
    page.wait_for_function("horde.kills > 0 && playing && audioContext.state==='running'")
    page.keyboard.press("Escape")
    assert page.evaluate("mode==='pause' && !playing && horde.weapon===1")
    paused = page.evaluate("[horde.age, horde.kills]")
    page.click("#expeditionTab")
    for control in [".hordeOnly", "#arsenal", "#actions", "#cheat", "#battle"]:
        assert not page.locator(control).first.is_visible()
    assert page.locator("#skills").is_visible()
    page.keyboard.press("m")
    page.keyboard.press("7")
    assert page.evaluate("mapIndex===7 && level===1 && !get('atlas').hidden")
    page.click("#hordeTab")
    assert page.evaluate("mode==='pause' && get('atlas').hidden && !playing")
    assert page.evaluate("[horde.age, horde.kills]") == paused
    page.click("#resume")
    page.wait_for_function("!!playing && mode==='play'")
    page.click("#audio")
    assert page.evaluate("!playing && !sound")

    script = (ROOT / "tests" / "battle.js").read_text(encoding="utf-8")
    print(page.evaluate(script))
    print(page.evaluate((ROOT / "tests" / "loot.js").read_text(encoding="utf-8")))
    print(page.evaluate((ROOT / "tests" / "music.js").read_text(encoding="utf-8")))
    print(page.evaluate((ROOT / "tests" / "talents.js").read_text(encoding="utf-8")))
    assert not errors, errors


def check_tree(page):
    page.context.set_offline(True)
    page.set_content(bundle())
    page.keyboard.press("t")
    assert page.evaluate("mode==='pause' && get('talents').open && available(horde.tree)===2")
    page.click('[data-node="1"]')
    assert page.is_disabled("#learn")
    page.click('[data-node="0"]')
    page.click("#learn")
    assert page.evaluate("horde.stats.attack>160")
    page.click('[data-node="1"]')
    page.click("#learn")
    assert page.evaluate("record.doc.run.tree.slots[0]===1 && available(horde.tree)===0")
    page.click("#assign button:nth-child(2)")
    assert page.evaluate("horde.tree.slots.join() === '-1,1'")
    page.keyboard.press("Escape")
    page.keyboard.press("c")
    page.keyboard.press("t")
    assert page.evaluate("horde.tree.cd[0] > 0 && mode==='pause'")
    assert page.evaluate("horde.x===0 && horde.y===0 && !horde.hero.dash")
    page.click("#treeReset")
    page.click("#treeReset")
    assert page.evaluate("pointsUsed(horde.tree)===0 && horde.tree.cd[0]>0 && horde.stats.attack===160")
    page.set_viewport_size({"width": 390, "height": 844})
    page.click("#schoolTabs button:nth-child(2)")
    page.click("#learn")
    page.click('[data-node="6"]')
    page.click("#learn")
    assert page.evaluate("horde.tree.slots[0]===6 && get('talents').scrollWidth<=get('talents').clientWidth")
    page.click("#treeClose")
    page.click("#loadout button:first-child")
    assert page.evaluate("horde.tree.cd[2]>0 && mode==='play'")
    page.keyboard.press("Escape")
    page.click("#expeditionTab")
    page.keyboard.press("t")
    assert page.evaluate("available(journeyTree)===2")
    page.click("#learn")
    page.keyboard.press("t")
    page.click("#mapToggle")
    page.keyboard.press("7")
    page.click("#train")
    assert page.evaluate("practice && available(journeyTree)===14")
    page.keyboard.press("Escape")
    page.click("#restart")
    assert page.evaluate("!practice && journeyTree.ranks[0]===1 && available(journeyTree)===1")
    print("PASS learn/lock/reset, swaps and keyboard/touch casts, practice keeps expedition skills")
    # The narrow layout needs to support the whole expedition without a keyboard.
    field = page.locator("main > section > canvas").bounding_box()
    center = [field["x"] + field["width"] / 2, field["y"] + field["height"] / 2]
    initial_x = page.evaluate("hero.x")
    page.mouse.move(*center)
    page.mouse.down()
    page.mouse.move(center[0] + 40, center[1])
    page.wait_for_function("x => hero.x > x + 3", arg=initial_x)
    page.mouse.up()
    page.wait_for_function("!steerPointer")
    page.click("#attack")
    assert page.evaluate("hero.delay > 0 && !pointerSlash")
    page.click("#dash")
    assert page.evaluate("hero.cool > 0 && !keys.has('KeyJ')")
    print("PASS expedition pointer movement, attack, release and dash on a narrow screen")


def check_blade(page):
    page.context.set_offline(True)
    page.set_content(bundle())
    for tab in ("hordeTab", "expeditionTab"):
        page.click("#" + tab)
        page.keyboard.press("t")
        for node in (0, 1):
            page.click(f'[data-node="{node}"]')
            page.click("#learn")
        assert page.evaluate("currentTree().slots[0]===1")
        page.keyboard.press("Escape")
        at = "inHorde ? [horde.x,horde.y] : [hero.x,hero.y]"
        start = page.evaluate(at)
        page.keyboard.press("e")
        assert page.evaluate("currentTree().cd[0]>0 && mode==='play'")
        assert page.evaluate(at) == start
        page.wait_for_timeout(160)
        assert page.evaluate(at) == start
        page.keyboard.press("Space")
        page.wait_for_function("inHorde ? horde.cds.Space>0 : hero.cool>0")
        page.wait_for_function("s => (inHorde ? horde.x : hero.x) !== s[0]", arg=start)
        page.keyboard.press("Escape")
    print("PASS E cuts in place in both campaigns and Space still moves")


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.getenv("CHROMIUM", shutil.which("chromium")) or None
        )
        try:
            check(browser.new_page(viewport={"width": 1280, "height": 768}))
            check_tree(browser.new_page(viewport={"width": 1366, "height": 768}))
            check_blade(browser.new_page(viewport={"width": 1280, "height": 768}))
        finally:
            browser.close()
