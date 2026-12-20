"""Run the 3D game as an offline file and over the packaged Node server."""
from pathlib import Path
import json
import subprocess
import tempfile
from urllib.request import Request, urlopen

from playwright.sync_api import sync_playwright
from saves import ROOT, CHROMIUM, build, service, api, wait


def state(page):
    return json.loads(page.evaluate("window.render_game_to_text()"))


def step(page, milliseconds):
    page.evaluate("ms => window.advanceTime(ms)", milliseconds)
    return state(page)


def browser_round(browser, url, touch):
    ctx = browser.new_context(
        viewport={"width": 736, "height": 414}, is_mobile=touch, has_touch=touch,
        offline=url.startswith("file:"), device_scale_factor=1,
    )
    errors = []
    ctx.on("request", lambda r: errors.append(r.url)
           if r.url.startswith("http") and r.url != url else None)
    page = ctx.new_page()
    page.set_default_timeout(25000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text[:180]) if m.type == "error" else None)
    page.goto(url)
    wait(page, "window.render_game_to_text && !document.querySelector('#start').disabled")
    assert state(page)["mode"] == "title", errors
    page.evaluate("window.advanceTime(0)")
    click = page.tap if touch else page.click
    click("#settings")
    page.select_option("#quality", "low")
    click("#close")
    click("#armory")
    click("#loadouts button:first-child")
    click("#start")
    s = step(page, 450)
    assert s["mode"] == "play" and len(s["enemies"]) >= 9
    pixels = page.evaluate("""() => {
        renderFrame();
        const gl=scene.r.gl, w=gl.drawingBufferWidth, h=gl.drawingBufferHeight;
        const rgb=new Uint8Array(w*h*4);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgb);
        const reds=new Set();
        for(let i=0;i<rgb.length;i+=16) reds.add(rgb[i]);
        return [gl.getError(), reds.size, scene.r.draws];
    }""")
    assert pixels[0] == 0 and pixels[1] > 50 and pixels[2] > 0, (pixels, errors)
    if touch:
        click("#fire")
    else:
        page.mouse.down()
    fired = step(page, 30)
    if not touch:
        page.mouse.up()
    assert fired["player"]["ammo"][0] == 35 and fired["player"]["hits"] == 1
    assert fired["effects"]["particles"] and fired["player"]["kick"] > 0
    if touch:
        click("#pulse")
        click("#aim")
    else:
        page.keyboard.press("e")
        page.mouse.down(button="right")
    pulse = step(page, 207)
    assert pulse["player"]["aim"] > .85 and pulse["player"]["pulse"] > 9
    assert pulse["player"]["x"] == 0 and pulse["player"]["z"] == -12
    if touch:
        click("#aim")
        click("#dodge")
    else:
        page.mouse.up(button="right")
        page.keyboard.press("Space")
    assert step(page, 250)["player"]["z"] > -9
    if touch:
        click("#ammoView")
    else:
        page.keyboard.press("2")
    assert step(page, 320)["player"]["gun"] == "HS-08"
    if touch:
        click("#pause")
    else:
        page.keyboard.press("p")
    paused = state(page)
    assert paused["mode"] == "paused"
    assert step(page, 1300)["time"] == paused["time"]
    click("#resume")
    assert step(page, 100)["mode"] == "play"
    if touch:
        page.set_viewport_size({"width": 390, "height": 844})
        step(page, 240)
        for selector in ("#stick", "#fire", "#pause", "#pulse", "#life", "#ammoView"):
            box = page.locator(selector).bounding_box()
            assert box and box["x"] >= 0 and box["y"] >= 0
            assert box["x"] + box["width"] <= 390 and box["y"] + box["height"] <= 844
    assert page.evaluate("!localStorage.getItem('frostfire.progress.v1')")
    assert page.evaluate("scene.r.gl.getError()") == 0 and not errors, errors
    ctx.close()
    print("PASS", "touch / HTTP" if touch else "desktop / file", "WebGL draw, hit, ADS, pulse, dash, pause")


def lobby_round(browser, url, local):
    page = browser.new_page(viewport={"width": 390, "height": 844},
                            has_touch=True, offline=local)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda r: errors.append(r.url) if "/api/" in r.url else None)
    page.goto(url)
    assert page.title() == "霜火 · 游戏大厅"
    assert page.evaluate("document.images.length===2 && [...document.images].every(i=>i.naturalWidth>0)")
    for width, height in ((320, 568), (390, 844), (844, 390), (1366, 768)):
        page.set_viewport_size({"width": width, "height": height})
        assert page.evaluate("""() => document.body.scrollWidth<=innerWidth &&
           [...document.querySelectorAll('main a')].every(el=>{
              const rect=el.getBoundingClientRect()
              return rect.bottom<=innerHeight+1 && rect.left>=0 && rect.right<=innerWidth+1 &&
                     el.contains(document.elementFromPoint(rect.left+20,rect.top+45))
            })"""), (width, height)
    assert not errors, errors
    page.tap("#siege")
    page.wait_for_url("**/Frostfire-3D.html" if local else "**/3d/", timeout=12000)
    page.go_back()
    page.keyboard.press("1")
    page.wait_for_url("**/Frostfire-Save.html" if local else "**/dungeon/", timeout=12000)
    assert "霜火地牢" in page.title()
    page.context.close()
    print("PASS lobby, both games, keyboard and mobile", "file" if local else "HTTP")


def main():
    subprocess.run(["node", ROOT / "tests/siege.cjs"], check=True, timeout=90)
    with tempfile.TemporaryDirectory(prefix=".frostfire-tests-", dir=ROOT) as tmp:
        root = Path(tmp)
        classic = build(root)
        siege = root / "Frostfire-3D.html"
        game = siege.read_bytes()
        assert b'<script src=' not in game and game.count(b'data:image/webp;base64,') == 3
        with sync_playwright() as pw, service(root) as url:
            assert urlopen(url, timeout=10).read() == (root / "Frostfire-Lobby.html").read_bytes()
            for route in ("/dungeon/", "/dungeon", "/dungeon/index.html", "/Frostfire-Save.html"):
                assert urlopen(url + route, timeout=10).read() == classic
            for route in ("/3d", "/3d/", "/3d/index.html", "/Frostfire-3D.html"):
                assert urlopen(url + route, timeout=10).read() == game
            head = urlopen(Request(url + "/3d/", method="HEAD"), timeout=10)
            assert not head.read() and int(head.headers["Content-Length"]) == len(game)
            assert api(url, "", path="/3d/combat.js")[0] == 404
            print("PASS independent routes, original page and packaged offline 3D game")
            browser = pw.chromium.launch(executable_path=CHROMIUM,
                                         args=["--enable-unsafe-swiftshader", "--no-proxy-server"])
            try:
                lobby_round(browser, (root / "Frostfire-Lobby.html").as_uri(), True)
                lobby_round(browser, url, False)
                browser_round(browser, siege.as_uri(), False)
                browser_round(browser, url + "/3d/", True)
            finally:
                browser.close()


if __name__ == "__main__":
    main()
