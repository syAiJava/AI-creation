"""Smoke-test an isolated Compose project from the exact public release ZIP."""
import json
import os
from http.client import HTTPConnection
from pathlib import Path
import secrets
import socket
import ssl
import subprocess
import sys
import tempfile
import time
from urllib.request import urlopen
from zipfile import ZipFile

from saves import EMPTY, ROOT, api


def check_gateway(compose, files, code, expected):
    def gateway(*args):
        return compose(*files, *args)

    def port(number):
        addr = gateway("port", "gateway", str(number))
        assert addr.startswith("127.0.0.1:")
        return int(addr.split(":")[-1])

    gateway("up", "-d", "--no-build", "--wait", "--wait-timeout", "120")
    domain = "game.localhost"
    http, https = port(80), port(443)
    # The disposable .localhost domain uses only Caddy's local CA. Trust the
    # public test certificate in this process, never in the machine's store.
    ca_path = "/data/caddy/pki/authorities/local/root.crt"
    deadline = time.monotonic() + 30
    while True:
        try:
            pem = gateway("exec", "-T", "gateway", "cat", ca_path)
            context = ssl.create_default_context(cadata=pem)
            with socket.create_connection(("127.0.0.1", https), timeout=5) as sock:
                with context.wrap_socket(sock, server_hostname=domain):
                    break
        except (subprocess.CalledProcessError, OSError):
            if time.monotonic() >= deadline:
                raise
            time.sleep(0.4)
    client = HTTPConnection("127.0.0.1", http, timeout=6)
    client.request("GET", "/health", headers={"Host": domain})
    response = client.getresponse()
    assert response.status == 308 and response.getheader("Location") == "https://" + domain + "/health"
    client.close()
    client = HTTPConnection(domain, timeout=6)
    sock = socket.create_connection(("127.0.0.1", https), timeout=6)
    client.sock = context.wrap_socket(sock, server_hostname=domain)
    client.request("GET", "/api/save", headers={"Authorization": "Bearer " + code})
    response = client.getresponse()
    assert response.status == 200 and json.load(response) == expected
    client.close()
    print("PASS HTTP redirect, verified TLS and persisted save through the private gateway")


def check(root):
    project = "frostfire-test-" + secrets.token_hex(8)
    env = dict(os.environ, FROSTFIRE_BIND="127.0.0.1:0", FROSTFIRE_MAX_SAVES="1",
               FROSTFIRE_DOMAIN="game.localhost")

    def compose(*args):
        return subprocess.check_output(
            ["docker", "compose", "-p", project, "-f", "compose.yaml", *args],
            cwd=root, env=env, text=True).strip()

    def start(*args):
        compose("up", "-d", "--wait", "--wait-timeout", "120", *args)
        addr = compose("port", "game", "3000")
        assert addr.startswith("127.0.0.1:")
        url = "http://" + addr
        assert api(url, "", path="/health") == (200, {"ok": True})
        assert urlopen(url, timeout=8).read() == (root / "Frostfire-Lobby.html").read_bytes()
        assert urlopen(url + "/dungeon/", timeout=8).read() == (root / "Frostfire-Save.html").read_bytes()
        assert urlopen(url + "/3d/", timeout=8).read() == (root / "Frostfire-3D.html").read_bytes()
        assert api(url, "", path="/server/main.mjs")[0] == 404
        assert api(url, "", path="/saves.sqlite")[0] == 404
        assert compose("exec", "-T", "game", "id", "-u") != "0"
        return url

    secure = json.loads(compose("-f", "compose.https.yaml", "config", "--format", "json"))
    assert not secure["services"]["game"].get("ports")
    assert {int(p["published"]) for p in secure["services"]["gateway"]["ports"]} == {80, 443}
    # Never bind public ports on a developer's machine or touch their project.
    (root / "test.yaml").write_text("""services:
  gateway:
    ports: !override ["127.0.0.1:0:80", "127.0.0.1:0:443"]
""")
    files = ["-f", "compose.https.yaml", "-f", "test.yaml"]
    try:
        url = start("--build")
        print("PASS non-root Docker game, health, HTML, private paths and HTTPS port mapping")
        code = "FF" + "-AAAAAA" * 5
        other = "FF" + "-BBBBBB" * 5
        save = dict(base=0, id=secrets.token_hex(16), doc=EMPTY)
        first = api(url, code, save)
        assert first[0] == 200 and api(url, code, save) == first
        assert api(url, other, save)[0] == 507 and api(url, other)[1]["rev"] == 0
        assert api(url, code, dict(save, base=1, id=secrets.token_hex(16)))[0] == 200
        expected = api(url, code)[1]
        assert expected["rev"] == 2
        url = start("--force-recreate", "--no-build")
        assert api(url, code)[1] == expected
        print("PASS new-save cap, updates at capacity and SQLite persistence after container replacement")
        check_gateway(compose, files, code, expected)
    except Exception:
        print(compose("logs", "--tail", "25", "game"))
        raise
    finally:
        # Only this randomly named disposable test project owns these volumes.
        compose(*files, "down", "--volumes", "--rmi", "local")


if __name__ == "__main__":
    archive = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "Frostfire-Server.zip"
    with tempfile.TemporaryDirectory(dir=ROOT, prefix=".frostfire-tests-") as tmp:
        with ZipFile(archive) as package:
            package.extractall(tmp)
        check(Path(tmp))
