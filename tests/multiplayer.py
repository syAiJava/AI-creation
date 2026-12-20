"""Run the packaged room service and play a match with two isolated browsers."""
from pathlib import Path
import subprocess
import tempfile

from playwright.sync_api import sync_playwright
from saves import CHROMIUM, ROOT, build, open_game, service, wait


def check_rooms(browser, url, errors):
    host = open_game(browser.new_page(viewport={"width": 1366, "height": 768}), url, errors)
    # Check only the continuously connected host. Dropping the guest's stream
    # during the reconnect test and closing either page are intentional.
    completed, cancelled = [], []

    def is_input(req):
        return (req.method == "POST" and req.url == url + "/api/arena"
                and req.post_data_json.get("op") == "input")

    host.on("requestfinished", lambda req: completed.append(True) if is_input(req) else None)
    host.on("requestfailed", lambda req: cancelled.append(req.failure) if is_input(req) else None)
    host.click("#launch")
    wait(host, "horde.age>0.2")
    host.click("#arenaTab")
    assert host.evaluate("mode==='pause' && horde.cheat")
    age = host.evaluate("horde.age")
    host.fill("#playerName", "铁卫")
    host.click("#schools button:nth-child(3)")
    host.click("#hostRoom")
    host.wait_for_selector("#inviteCode:visible")
    code = host.inner_text("#inviteCode")
    assert len(code) == 6 and host.is_disabled("#roomAction")
    assert host.inner_text("#copyInvite") == "复制房间码"
    guest = open_game(browser.new_page(viewport={"width": 390, "height": 844},
                                       has_touch=True), url + "/#room=" + code, errors)
    guest.wait_for_selector("#roomCode:visible")
    assert guest.input_value("#roomCode") == code
    guest.fill("#playerName", "铁卫")
    guest.click("#joinRoom")
    guest.wait_for_selector("#arenaError:not(:empty)")
    assert "名字" in guest.inner_text("#arenaError")
    guest.fill("#playerName", "霜卫")
    guest.click("#joinRoom")
    guest.click("#roomAction")
    wait(host, "!get('roomAction').disabled")
    # Drop the guest's live HTTP stream in Chromium. The original seat and
    # readiness must return without a refresh or a second join request.
    guest.context.set_offline(True)
    wait(guest, "get('netState').textContent.includes('重连')")
    wait(host, "get('roomAction').disabled && get('roster').innerText.includes('重连中')")
    guest.context.set_offline(False)
    wait(host, "!get('roomAction').disabled")
    wait(guest, "get('roomAction').textContent==='取消准备' && !get('netState').textContent.includes('中断')")
    assert guest.inner_text("#inviteCode") == code
    print("PASS temporary network loss and restoration of the same ready seat")
    guest.click("#schools button:nth-child(2)")
    wait(host, "get('roomAction').disabled && get('roster').innerText.includes('凛霜')")
    wait(guest, "get('roomAction').textContent==='准备'")
    guest.click("#roomAction")
    host.click("#roomAction")
    for page in (host, guest):
        page.wait_for_selector("#pvpCanvas:visible")
        wait(page, "!get('combatToast').hidden")
        assert page.evaluate("get('colosseum').scrollWidth<=get('colosseum').clientWidth+1")
    for page in (host, guest):
        wait(page, "get('combatToast').hidden")
    assert "魂链" in host.inner_text("#pvpActions")
    assert "冰矛齐射" in guest.inner_text("#pvpActions")
    # Fire a real touch ability on the second device, then hold J to win.
    guest.tap("#pvpActions button:nth-child(2)")
    wait(guest, "get('pvpActions').children[1].classList.contains('onCooldown')")
    host.keyboard.down("j")
    for page in (host, guest):
        wait(page, "parseFloat(get('scoreboard').children[1].lastChild.style.width)<100")
    wait(guest, "get('scoreboard').children[0].querySelector('b').textContent==='1 / 3'")
    print("PASS hosted invitation, duplicate name, class switching, touch skill and synchronized damage")
    host.wait_for_selector("#result:visible", timeout=40000)
    guest.wait_for_selector("#result:visible")
    host.keyboard.up("j")
    assert host.inner_text("#outcome") == "胜利" and guest.inner_text("#outcome") == "战败"
    assert host.inner_text("#ranking").replace(" · 你", "") == guest.inner_text("#ranking").replace(" · 你", "")
    assert len(completed) > 10 and not cancelled, (len(completed), cancelled[:3])
    print(f"PASS {len(completed)} completed input requests without cancellation")
    assert guest.is_disabled("#again")
    host.click("#again")
    guest.click("#roomAction")
    host.click("#roomAction")
    guest.wait_for_selector("#pvpCanvas:visible")
    guest.keyboard.press("Escape")
    assert guest.is_visible("#exitConfirm")
    guest.click("#stayBattle")
    guest.click("#pvpClose")
    guest.click("#quitBattle")
    host.wait_for_selector("#result:visible")
    assert host.inner_text("#outcome") == "胜利"
    assert host.evaluate("horde.age") == age
    host.click("#pvpClose")
    wait(host, "mode==='play' && horde.age>" + str(age))
    assert guest.evaluate("mode==='ready' && !get('colosseum').open")
    guest.close()
    host.close()
    print("PASS 3 kills, respawn, matching scores, rematch, forfeit, solo progress resumes")


def check_practice(browser, html, errors):
    page = browser.new_page(viewport={"width": 844, "height": 390}, has_touch=True)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda r: None if r.url.startswith(("data:", "blob:")) else errors.append(r.url))
    page.context.set_offline(True)
    page.set_content(html.decode())
    page.click("#coverPvP")
    page.click("#fightBot")
    wait(page, "get('timeLeft').textContent==='1:30' && !get('combatToast').hidden")
    assert page.evaluate("get('colosseum').scrollHeight <= get('colosseum').clientHeight+1")
    page.click("#pvpSound")
    assert page.evaluate("!sound && !playing")
    page.click("#pvpSound")
    wait(page, "!!playing && duelCue==='rush'")
    wait(page, "get('combatToast').hidden")
    page.keyboard.press("k")
    wait(page, "get('pvpActions').children[1].classList.contains('onCooldown')")
    page.keyboard.press("Escape")
    page.click("#quitBattle")
    assert page.evaluate("!duelCue && !get('colosseum').open && mode==='ready'")
    page.close()
    print("PASS offline AI practice, landscape layout, keyboard attack and audio toggle")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory(dir=ROOT, prefix=".frostfire-tests-") as tmp:
        root = Path(tmp)
        html = build(root)
        subprocess.run(["node", ROOT / "tests/arena.mjs", root], cwd=ROOT, check=True, timeout=90)
        failures = []
        with service(root) as url, sync_playwright() as driver:
            engine = driver.chromium.launch(executable_path=CHROMIUM)
            try:
                check_rooms(engine, url, failures)
                check_practice(engine, html, failures)
            finally:
                engine.close()
        assert not failures, failures
