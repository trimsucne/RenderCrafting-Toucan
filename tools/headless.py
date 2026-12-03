"""Prueba el juego en un Firefox sin ventana (headless), sin librerías.

Usa WebDriver BiDi (viene con Firefox) para abrir el juego, ejecutar
JavaScript, simular teclas y toques y tomar capturas.

Uso, con el juego servido en http://localhost:8037 (ver tropel/README.md):
    LEVEL=4 python3 tools/headless.py tools/bot_scenario.py
    W=844 H=390 python3 tools/headless.py mi_escenario.py   # tamaño celular

Un escenario es un archivo .py con una función run(b). Las capturas se
guardan en A37_OUT (por defecto ~/snap/firefox/common/a37, porque el
Firefox instalado como snap solo puede escribir ahí).
"""
import base64, json, os, socket, struct, subprocess, sys, time

OUT = os.environ.get("A37_OUT", os.path.expanduser("~/snap/firefox/common/a37"))
PORT = __import__("random").randint(9400, 9900)   # Uno nuevo por corrida.


class WS:
    def __init__(self, host, port, path):
        self.s = socket.create_connection((host, port))
        key = base64.b64encode(os.urandom(16)).decode()
        req = (f"GET {path} HTTP/1.1\r\nHost: {host}:{port}\r\nUpgrade: websocket\r\n"
               f"Connection: Upgrade\r\nSec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n")
        self.s.sendall(req.encode())
        buf = b""
        while b"\r\n\r\n" not in buf:
            buf += self.s.recv(4096)
        head, self.rest = buf.split(b"\r\n\r\n", 1)
        if b" 101 " not in head.split(b"\r\n")[0]:
            raise RuntimeError(head.decode(errors="replace"))

    def _read(self, n):
        while len(self.rest) < n:
            chunk = self.s.recv(1 << 20)
            if not chunk:
                raise EOFError
            self.rest += chunk
        out, self.rest = self.rest[:n], self.rest[n:]
        return out

    def send(self, text):
        data = text.encode()
        hdr = bytearray([0x81])
        n = len(data)
        if n < 126:
            hdr.append(0x80 | n)
        elif n < 65536:
            hdr.append(0x80 | 126); hdr += struct.pack(">H", n)
        else:
            hdr.append(0x80 | 127); hdr += struct.pack(">Q", n)
        mask = os.urandom(4)
        hdr += mask
        self.s.sendall(bytes(hdr) + bytes(b ^ mask[i % 4] for i, b in enumerate(data)))

    def recv(self):
        msg = b""
        while True:
            b1, b2 = self._read(2)
            n = b2 & 0x7F
            if n == 126:
                n = struct.unpack(">H", self._read(2))[0]
            elif n == 127:
                n = struct.unpack(">Q", self._read(8))[0]
            payload = self._read(n)
            op = b1 & 0x0F
            if op == 8:
                raise EOFError
            if op in (9, 10):
                continue
            msg += payload
            if b1 & 0x80:
                return msg.decode()


class Bidi:
    def __init__(self, width=int(os.environ.get("W", 1280)), height=int(os.environ.get("H", 720))):
        prof = os.path.join(OUT, f"prof-{PORT}")
        import shutil
        shutil.rmtree(prof, ignore_errors=True)   # Sin caché vieja.
        os.makedirs(prof, exist_ok=True)
        self.proc = subprocess.Popen(
            ["firefox", "--headless", "--no-remote", "--profile", prof,
             f"--remote-debugging-port={PORT}", f"--window-size={width},{height}"],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            env={**os.environ, "MOZ_REMOTE_ALLOW_SYSTEM_ACCESS": "1"})
        for _ in range(60):
            try:
                self.ws = WS("127.0.0.1", PORT, "/session")
                break
            except Exception:
                time.sleep(0.5)
        self.id = 0
        self.logs = []
        self.cmd("session.new", {"capabilities": {}})
        self.cmd("session.subscribe", {"events": ["log.entryAdded"]})
        # Una pestaña nueva (la inicial no deja cambiar el tamaño).
        self.ctx = self.cmd("browsingContext.create", {"type": "tab"})["context"]
        self.cmd("browsingContext.setViewport",
                 {"context": self.ctx, "viewport": {"width": width, "height": height}})

    def cmd(self, method, params):
        self.id += 1
        my = self.id
        self.ws.send(json.dumps({"id": my, "method": method, "params": params}))
        while True:
            m = json.loads(self.ws.recv())
            if m.get("type") == "event":
                if m["method"] == "log.entryAdded":
                    p = m["params"]
                    self.logs.append(f"[{p.get('level')}] {p.get('text')}")
                continue
            if m.get("id") == my:
                if m.get("type") == "error":
                    raise RuntimeError(f"{method}: {m.get('error')} {m.get('message')}")
                return m["result"]

    def go(self, url):
        self.cmd("browsingContext.navigate", {"context": self.ctx, "url": url, "wait": "complete"})

    def js(self, expr):
        r = self.cmd("script.evaluate", {"expression": expr, "target": {"context": self.ctx},
                                         "awaitPromise": True, "resultOwnership": "none"})
        if r.get("type") == "exception":
            return "EXC: " + json.dumps(r["exceptionDetails"].get("text"))
        return _val(r["result"])

    def shot(self, name):
        r = self.cmd("browsingContext.captureScreenshot", {"context": self.ctx})
        path = os.path.join(OUT, name + ".png")
        with open(path, "wb") as f:
            f.write(base64.b64decode(r["data"]))
        print("shot", path)

    def keys(self, actions):
        self.cmd("input.performActions", {"context": self.ctx, "actions": [
            {"type": "key", "id": "kb", "actions": actions}]})

    def hold(self, key, ms):
        self.keys([{"type": "keyDown", "value": key}, {"type": "pause", "duration": ms},
                   {"type": "keyUp", "value": key}])

    def tap(self, key):
        self.keys([{"type": "keyDown", "value": key}, {"type": "keyUp", "value": key}])

    def touch(self, actions):
        self.cmd("input.performActions", {"context": self.ctx, "actions": [
            {"type": "pointer", "id": "finger", "parameters": {"pointerType": "touch"},
             "actions": actions}]})

    def wait(self, s):
        time.sleep(s)

    def close(self):
        try:
            self.cmd("browser.close", {})
        except Exception:
            pass
        try:
            self.proc.wait(5)
        except Exception:
            pass


def _val(v):
    t = v.get("type")
    if t in ("string", "number", "boolean"):
        return v.get("value")
    if t in ("undefined", "null"):
        return None
    if t == "array":
        return [_val(x) for x in v.get("value", [])]
    if t == "object":
        return {k: _val(x) for k, x in v.get("value", [])}
    return t


KEYS = {"enter": "", "up": "", "down": "", "left": "",
        "right": "", "shift": "", "esc": "", "space": " "}

if __name__ == "__main__":
    ns = {}
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    exec(open(sys.argv[1]).read(), ns)
    b = Bidi()
    try:
        ns["run"](b)
    finally:
        print("\n".join(b.logs[-40:]))
        b.close()
