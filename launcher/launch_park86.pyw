"""
Park86 Studio — Ultra-Fast Standalone Desktop App Launcher (Zero Browser Chrome)
Serves the compiled production bundle (dist/) silently on localhost and opens
a dedicated frameless app window via Edge/Chrome --app mode with custom icon.
Always auto-starts the zero-dependency emu8086 WebSocket bridge in the background.
"""

import ctypes
import functools
import http.server
import os
import socket
import socketserver
import subprocess
import sys
import threading
import time

APP_PORT = 5186
ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DIST_DIR = os.path.join(ROOT_DIR, "dist")
BRIDGE_SCRIPT = os.path.join(ROOT_DIR, "bridge", "bridge.py")
PROFILE_DIR = os.path.join(
    os.environ.get("LOCALAPPDATA", os.path.expanduser("~")),
    "Park86Studio",
    "AppProfile",
)


def set_windows_app_id():
    try:
        ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID("Park86Studio.Desktop.1")
    except Exception:
        pass


def is_port_open(port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.25)
        return s.connect_ex(("127.0.0.1", port)) == 0


def find_app_runtime() -> str | None:
    candidates = [
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        os.path.join(os.environ.get("LOCALAPPDATA", ""), r"Google\Chrome\Application\chrome.exe"),
    ]
    for path in candidates:
        if path and os.path.exists(path):
            return path
    return None


class QuietSpaHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "application/javascript",
        ".mjs": "application/javascript",
        ".css": "text/css",
        ".svg": "image/svg+xml",
        ".png": "image/png",
        ".ico": "image/x-icon",
        ".woff": "font/woff",
        ".woff2": "font/woff2",
        ".ttf": "font/ttf",
        ".webmanifest": "application/manifest+json",
    }

    def log_message(self, format, *args):
        return  # Keep completely silent

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        super().end_headers()

    def send_error(self, code, message=None, explain=None):
        if code == 404:
            self.path = "/index.html"
            return http.server.SimpleHTTPRequestHandler.do_GET(self)
        return super().send_error(code, message, explain)


class ReusableTCPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    allow_reuse_address = True
    daemon_threads = True


def start_local_server(port: int):
    handler = functools.partial(QuietSpaHandler, directory=DIST_DIR)
    httpd = ReusableTCPServer(("127.0.0.1", port), handler)
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    return httpd


def maybe_start_bridge() -> subprocess.Popen | None:
    if not os.path.exists(BRIDGE_SCRIPT) or is_port_open(8086):
        return None
    try:
        creationflags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        return subprocess.Popen(
            [sys.executable, BRIDGE_SCRIPT],
            cwd=ROOT_DIR,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            creationflags=creationflags,
        )
    except Exception:
        return None


def main():
    set_windows_app_id()

    if not os.path.isdir(DIST_DIR):
        ctypes.windll.user32.MessageBoxW(
            0,
            "Production build (dist/) not found. Please run 'npm.cmd run build' first.",
            "Park86 Studio",
            0x10,
        )
        return

    httpd = None
    port = APP_PORT
    if not is_port_open(port):
        try:
            httpd = start_local_server(port)
        except OSError:
            # Find any free ephemeral port if 5186 is busy
            with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
                s.bind(("127.0.0.1", 0))
                port = s.getsockname()[1]
            httpd = start_local_server(port)

    bridge_proc = maybe_start_bridge()

    runtime = find_app_runtime()
    url = f"http://127.0.0.1:{port}/"
    os.makedirs(PROFILE_DIR, exist_ok=True)

    try:
        if runtime:
            cmd = [
                runtime,
                f"--app={url}",
                f"--user-data-dir={PROFILE_DIR}",
                "--window-size=1440,900",
                "--no-first-run",
                "--no-default-browser-check",
                "--disable-features=msEdgeSidebarV2",
                "--disable-infobars",
            ]
            proc = subprocess.Popen(cmd, cwd=ROOT_DIR)
            proc.wait()
        else:
            import webbrowser

            webbrowser.open(url)
            time.sleep(60)
    finally:
        if bridge_proc and bridge_proc.poll() is None:
            bridge_proc.terminate()
        if httpd:
            httpd.shutdown()
            httpd.server_close()


if __name__ == "__main__":
    main()

