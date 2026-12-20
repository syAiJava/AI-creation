"""Exercise the packaged Node server with the same fd contract as systemd."""
from contextlib import contextmanager
from http.client import HTTPConnection
import json
import os
from pathlib import Path
import secrets
import socket
import subprocess
import sys
import tempfile

# The listener may have any number in the test runner. Reassign it in the
# child only, then exec so the simulated systemd LISTEN_PID remains correct.
EXEC = """
import os, sys
os.dup2(int(sys.argv[1]), 3)
os.set_inheritable(3, True)
os.environ.update(LISTEN_PID=str(os.getpid()), LISTEN_FDS='1')
os.execlp('node', 'node', 'server/main.mjs')
"""


@contextmanager
def activated(root, listener):
    fd = listener.fileno()
    env = dict(os.environ, FROSTFIRE_PROXY="nginx-unix", FROSTFIRE_DATA=str(root / "socket-data"))
    proc = subprocess.Popen([sys.executable, "-c", EXEC, str(fd)], pass_fds=(fd,),
                            env=env, cwd=root, stdout=subprocess.PIPE, text=True)
    try:
        assert "systemd Unix socket" in proc.stdout.readline()
        yield
    finally:
        proc.terminate()
        proc.wait(timeout=10)


def check_activation(root, html):
    if os.name != "posix":
        return
    env = dict(os.environ, FROSTFIRE_PROXY="nginx-unix", FROSTFIRE_DATA=str(root / "unused"))
    env.pop("LISTEN_PID", None)
    attempt = subprocess.run(["node", "server/main.mjs"], cwd=root, env=env, timeout=8,
                             capture_output=True, text=True)
    assert attempt.returncode and "requires one socket" in attempt.stderr
    assert not (root / "unused").exists()
    with tempfile.TemporaryDirectory(prefix="ff-") as temp, socket.socket(socket.AF_UNIX) as listener:
        path = str(Path(temp) / "game.sock")
        listener.bind(path)
        listener.listen()
        code = "FF" + "-AAAAAA" * 5

        def request(resource, body=None, source="192.0.2.1"):
            conn = HTTPConnection("game.localhost", timeout=4)
            with socket.socket(socket.AF_UNIX) as client:
                client.settimeout(4)
                client.connect(path)
                conn.sock = client
                headers = {"Authorization": "Bearer " + code, "Content-Type": "application/json",
                           "X-Real-IP": source, "Connection": "close"}
                data = json.dumps(body) if body is not None else None
                conn.request("POST" if data else "GET", resource, body=data, headers=headers)
                response = conn.getresponse()
                raw = response.read()
                return response.status, raw if resource in ("/", "/dungeon/", "/3d/") else json.loads(raw)

        with activated(root, listener):
            assert request("/") == (200, (root / "Frostfire-Lobby.html").read_bytes())
            assert request("/dungeon/") == (200, html)
            assert request("/3d/") == (200, (root / "Frostfire-3D.html").read_bytes())
            assert request("/health") == (200, {"ok": True})
            assert request("/api/save", source="invalid")[0] == 400
            doc = dict(version=1, run=None, backup=None, journey=None)
            saved = request("/api/save", dict(base=0, id=secrets.token_hex(16), doc=doc))
            assert saved[0] == 200 and saved[1]["rev"] == 1
            # Clients of one reverse proxy must not share an anonymous room quota.
            for _ in range(90):
                assert request("/api/arena", {"op": "invite"})[0] == 404
            assert request("/api/arena", {"op": "invite"})[0] == 429
            assert request("/api/arena", {"op": "invite"}, "2001:db8::1")[0] == 404
        with activated(root, listener):
            assert request("/api/save") == (200, dict(saved[1], doc=doc))
    print("PASS private Unix socket, missing descriptor fails closed, proxy isolation and restart")
