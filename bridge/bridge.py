"""
Park86 Studio — Zero-Dependency Two-Way Real-Time emu8086.io <-> WebSocket Bridge
Pure Python 3.12 standard-library RFC 6455 WebSocket server (NO pip / NO external packages).

Key capabilities:
1. Smart Cross-PC Auto-Discovery of emu8086.exe:
   - Inspects CLI/env overrides, Windows Registry (Uninstall, App Paths, HKCR), PATH,
     user folders (Desktop, Downloads, AppData), and ALL mounted Windows drives (C:, D:, E:, ...).
   - Reads EMUPORT=... dynamically from the discovered emu8086.ini.
2. Zero-Contention Win32 Shared File I/O (FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE):
   - Matches emu8086.exe's VB6 "Open For Random Shared" semantics with retry backoff.
   - Reads only the 256-byte I/O window at 50 Hz (<20 ms latency) with zero lock clashes.
3. 1-Click "launch_emu8086" command:
   - Saves current IDE code to asm/smart_parking.asm (CRLF), clears stale Port 83h pulses,
     and opens the file directly inside the auto-discovered emu8086.exe.
"""

import argparse
import asyncio
import base64
import ctypes
import hashlib
import json
import os
import re
import shutil
import struct
import subprocess
import tempfile
import time

try:
    import winreg
except ImportError:
    winreg = None  # Non-Windows fallback

ASM_FILE = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "asm", "smart_parking.asm"))
WATCHED_PORTS = [4, 7, 125, 127, 130, 131, 199, 200]
WS_MAGIC_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"


# ============================================================================
# 1. Smart Cross-PC emu8086 Auto-Discovery (Works on ANY Windows Machine)
# ============================================================================
def _extract_exe_from_cmd(raw: str) -> str | None:
    if not raw:
        return None
    cleaned = raw.strip()
    # Handle quoted path: "D:\Tools\emu8086\emu8086.exe" "%1"
    m = re.search(r'"([^"]*emu8086\.exe)"', cleaned, re.IGNORECASE)
    if m and os.path.isfile(m.group(1)):
        return os.path.abspath(m.group(1))
    # Handle unquoted path or comma icon index: C:\emu8086\emu8086.exe,0
    m2 = re.search(r'([A-Za-z]:\\[^",]*?emu8086\.exe)', cleaned, re.IGNORECASE)
    if m2 and os.path.isfile(m2.group(1)):
        return os.path.abspath(m2.group(1))
    return None


def _get_windows_drives() -> list[str]:
    drives: list[str] = []
    if os.name == "nt":
        try:
            bitmask = ctypes.windll.kernel32.GetLogicalDrives()
            for i in range(26):
                if bitmask & (1 << i):
                    letter = chr(ord("A") + i)
                    # Skip floppy drives A/B to avoid slow media checks
                    if letter in ("A", "B"):
                        continue
                    drives.append(f"{letter}:\\")
        except Exception:
            pass
    if not drives:
        drives = ["C:\\", "D:\\", "E:\\"]
    return drives


def _search_registry_for_emu8086() -> str | None:
    if winreg is None:
        return None

    # A) Direct App Paths & HKCR command keys
    direct_keys = [
        (winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\emu8086.exe"),
        (winreg.HKEY_CURRENT_USER, r"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\emu8086.exe"),
        (winreg.HKEY_CLASSES_ROOT, r"Applications\emu8086.exe\shell\open\command"),
        (winreg.HKEY_CLASSES_ROOT, r"emu8086\shell\open\command"),
    ]
    for root, subkey in direct_keys:
        try:
            with winreg.OpenKey(root, subkey) as k:
                val, _ = winreg.QueryValueEx(k, "")
                found = _extract_exe_from_cmd(str(val))
                if found:
                    return found
        except OSError:
            continue

    # B) Uninstall registry entries (both 64-bit and 32-bit WOW6432Node)
    uninstall_roots = [
        (winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall"),
        (winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall"),
        (winreg.HKEY_CURRENT_USER, r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall"),
    ]
    for root, subkey in uninstall_roots:
        try:
            with winreg.OpenKey(root, subkey) as key:
                count = winreg.QueryInfoKey(key)[0]
                for i in range(count):
                    try:
                        name = winreg.EnumKey(key, i)
                        with winreg.OpenKey(key, name) as entry:
                            display = ""
                            try:
                                display = str(winreg.QueryValueEx(entry, "DisplayName")[0])
                            except OSError:
                                pass
                            if "emu8086" not in name.lower() and "emu8086" not in display.lower():
                                continue
                            for field in ("InstallLocation", "DisplayIcon", "UninstallString"):
                                try:
                                    v = str(winreg.QueryValueEx(entry, field)[0])
                                except OSError:
                                    continue
                                exe = _extract_exe_from_cmd(v)
                                if exe:
                                    return exe
                                cand = os.path.join(v.strip().strip('"'), "emu8086.exe")
                                if os.path.isfile(cand):
                                    return os.path.abspath(cand)
                    except OSError:
                        continue
        except OSError:
            continue

    return None


def find_emu8086(explicit_exe: str | None = None) -> str | None:
    # 1. Explicit CLI flag or Environment Variable
    for env_candidate in (
        explicit_exe,
        os.environ.get("EMU8086_EXE"),
        os.environ.get("EMU8086_PATH"),
    ):
        if not env_candidate:
            continue
        p = env_candidate.strip().strip('"')
        if os.path.isfile(p):
            return os.path.abspath(p)
        if os.path.isdir(p) and os.path.isfile(os.path.join(p, "emu8086.exe")):
            return os.path.abspath(os.path.join(p, "emu8086.exe"))

    # 2. Windows Registry discovery
    reg_found = _search_registry_for_emu8086()
    if reg_found:
        return reg_found

    # 3. System PATH
    which_found = shutil.which("emu8086.exe") or shutil.which("emu8086")
    if which_found and os.path.isfile(which_found):
        return os.path.abspath(which_found)

    # 4. Smart multi-drive scan (all fixed/mounted drives + common user directories)
    drives = _get_windows_drives()
    direct_candidates: list[str] = []
    for drv in drives:
        direct_candidates.extend(
            [
                os.path.join(drv, "emu8086", "emu8086.exe"),
                os.path.join(drv, "Program Files", "emu8086", "emu8086.exe"),
                os.path.join(drv, "Program Files (x86)", "emu8086", "emu8086.exe"),
                os.path.join(drv, "Tools", "emu8086", "emu8086.exe"),
                os.path.join(drv, "Apps", "emu8086", "emu8086.exe"),
            ]
        )

    user_home = os.path.expanduser("~")
    for base in (
        os.environ.get("LOCALAPPDATA", ""),
        os.environ.get("APPDATA", ""),
        os.path.join(user_home, "Desktop"),
        os.path.join(user_home, "Downloads"),
        os.path.join(user_home, "Documents"),
    ):
        if base and os.path.isdir(base):
            direct_candidates.append(os.path.join(base, "emu8086", "emu8086.exe"))

    for cand in direct_candidates:
        if os.path.isfile(cand):
            return os.path.abspath(cand)

    # 5. Fast shallow scan (depth <= 2) on each drive root & Program Files folders
    scan_roots: list[str] = []
    for drv in drives:
        scan_roots.append(drv)
        for pf in ("Program Files", "Program Files (x86)"):
            p = os.path.join(drv, pf)
            if os.path.isdir(p):
                scan_roots.append(p)

    for root in scan_roots:
        try:
            with os.scandir(root) as it:
                for entry in it:
                    if not entry.is_dir(follow_symlinks=False):
                        continue
                    # Quick direct check inside top-level directory
                    cand = os.path.join(entry.path, "emu8086.exe")
                    if os.path.isfile(cand):
                        return os.path.abspath(cand)
                    # Check 1 more level if folder name hints at emu/8086/micro/tools
                    lname = entry.name.lower()
                    if any(k in lname for k in ("emu", "8086", "asm", "micro", "tool", "prog", "uni")):
                        try:
                            with os.scandir(entry.path) as sub_it:
                                for sub in sub_it:
                                    if sub.is_dir(follow_symlinks=False):
                                        cand2 = os.path.join(sub.path, "emu8086.exe")
                                        if os.path.isfile(cand2):
                                            return os.path.abspath(cand2)
                        except OSError:
                            pass
        except OSError:
            continue

    return None


EMU8086_EXE: str | None = find_emu8086()
EMU8086_DIR: str | None = os.path.dirname(EMU8086_EXE) if EMU8086_EXE else None


def detect_io_file(explicit_path: str | None = None, emu_dir: str | None = None) -> str:
    if explicit_path:
        return explicit_path

    # 1. Inspect discovered <EMU8086_DIR>\emu8086.ini for EMUPORT=...
    configured_path = None
    ini_candidates = []
    if emu_dir:
        ini_candidates.append(os.path.join(emu_dir, "emu8086.ini"))
    ini_candidates.append(r"C:\emu8086\emu8086.ini")

    for ini_path in ini_candidates:
        if os.path.exists(ini_path):
            try:
                with open(ini_path, "r", encoding="utf-8", errors="ignore") as f:
                    for line in f:
                        stripped = line.strip()
                        if stripped.upper().startswith("EMUPORT="):
                            configured_path = stripped.split("=", 1)[1].strip()
                            break
                if configured_path:
                    break
            except OSError:
                pass

    candidates = []
    if configured_path:
        candidates.append(configured_path)
    candidates.append(r"C:\emu8086.io")
    if emu_dir:
        candidates.append(os.path.join(emu_dir, "emu8086.io"))
    candidates.append(os.path.join(tempfile.gettempdir(), "emu8086.io"))

    for path in candidates:
        try:
            if os.path.exists(path):
                with open(path, "r+b"):
                    return path
            else:
                with open(path, "wb") as f:
                    f.write(bytes(65536))
                return path
        except OSError:
            continue

    return os.path.join(tempfile.gettempdir(), "emu8086.io")


IO_FILE = detect_io_file(emu_dir=EMU8086_DIR)


# ============================================================================
# 2. Zero-Contention Win32 Shared File I/O (Matches VB6 Open For Random Shared)
# ============================================================================
_IS_WIN = os.name == "nt"
if _IS_WIN:
    _kernel32 = ctypes.windll.kernel32
    _GENERIC_READ = 0x80000000
    _GENERIC_WRITE = 0x40000000
    _FILE_SHARE_ALL = 0x00000001 | 0x00000002 | 0x00000004  # READ | WRITE | DELETE
    _OPEN_EXISTING = 3
    _FILE_ATTRIBUTE_NORMAL = 0x80
    _INVALID_HANDLE = ctypes.c_void_p(-1).value
    _FILE_BEGIN = 0

    _kernel32.CreateFileW.restype = ctypes.c_void_p
    _kernel32.CreateFileW.argtypes = [
        ctypes.c_wchar_p,
        ctypes.c_uint32,
        ctypes.c_uint32,
        ctypes.c_void_p,
        ctypes.c_uint32,
        ctypes.c_uint32,
        ctypes.c_void_p,
    ]
    _kernel32.ReadFile.argtypes = [
        ctypes.c_void_p,
        ctypes.c_void_p,
        ctypes.c_uint32,
        ctypes.POINTER(ctypes.c_uint32),
        ctypes.c_void_p,
    ]
    _kernel32.WriteFile.argtypes = [
        ctypes.c_void_p,
        ctypes.c_void_p,
        ctypes.c_uint32,
        ctypes.POINTER(ctypes.c_uint32),
        ctypes.c_void_p,
    ]
    _kernel32.SetFilePointer.argtypes = [
        ctypes.c_void_p,
        ctypes.c_long,
        ctypes.c_void_p,
        ctypes.c_uint32,
    ]
    _kernel32.CloseHandle.argtypes = [ctypes.c_void_p]


def ensure_io_file():
    if not os.path.exists(IO_FILE):
        with open(IO_FILE, "wb") as f:
            f.write(bytes(65536))


def read_ports() -> dict[str, int]:
    ensure_io_file()
    buf = b""

    if _IS_WIN:
        for _ in range(12):
            handle = _kernel32.CreateFileW(
                IO_FILE,
                _GENERIC_READ,
                _FILE_SHARE_ALL,
                None,
                _OPEN_EXISTING,
                _FILE_ATTRIBUTE_NORMAL,
                None,
            )
            if handle and handle != _INVALID_HANDLE:
                try:
                    raw = ctypes.create_string_buffer(256)
                    read_count = ctypes.c_uint32(0)
                    ok = _kernel32.ReadFile(handle, raw, 256, ctypes.byref(read_count), None)
                    if ok and read_count.value > 0:
                        buf = raw.raw[: read_count.value]
                        break
                finally:
                    _kernel32.CloseHandle(handle)
            time.sleep(0.003)
    else:
        with open(IO_FILE, "rb") as f:
            buf = f.read(256)

    data: dict[str, int] = {}
    for p in WATCHED_PORTS:
        data[str(p)] = buf[p] if p < len(buf) else 0
    return data


def write_port(port: int, value: int) -> bool:
    ensure_io_file()
    offset = port & 0xFFFF
    byte_val = bytes([value & 0xFF])

    if _IS_WIN:
        for _ in range(20):
            handle = _kernel32.CreateFileW(
                IO_FILE,
                _GENERIC_WRITE,
                _FILE_SHARE_ALL,
                None,
                _OPEN_EXISTING,
                _FILE_ATTRIBUTE_NORMAL,
                None,
            )
            if handle and handle != _INVALID_HANDLE:
                try:
                    _kernel32.SetFilePointer(handle, offset, None, _FILE_BEGIN)
                    written = ctypes.c_uint32(0)
                    ok = _kernel32.WriteFile(handle, byte_val, 1, ctypes.byref(written), None)
                    if ok and written.value == 1:
                        return True
                finally:
                    _kernel32.CloseHandle(handle)
            time.sleep(0.004)
        return False

    for _ in range(10):
        try:
            with open(IO_FILE, "r+b") as f:
                f.seek(offset)
                f.write(byte_val)
            return True
        except OSError:
            time.sleep(0.004)
    return False


def save_asm_code(code: str) -> str:
    os.makedirs(os.path.dirname(ASM_FILE), exist_ok=True)
    # Normalize to Windows CRLF for classic emu8086 editor compatibility
    normalized = code.replace("\r\n", "\n").replace("\n", "\r\n")
    with open(ASM_FILE, "w", encoding="utf-8", newline="") as f:
        f.write(normalized)
    return ASM_FILE


# ============================================================================
# 3. Minimal, Spec-Compliant RFC 6455 WebSocket Connection (Pure Stdlib)
# ============================================================================
class WSClient:
    def __init__(self, reader: asyncio.StreamReader, writer: asyncio.StreamWriter):
        self.reader = reader
        self.writer = writer
        self._write_lock = asyncio.Lock()
        self.closed = False

    async def send_frame(self, opcode: int, payload: bytes):
        if self.closed:
            return
        header = bytearray()
        header.append(0x80 | (opcode & 0x0F))
        length = len(payload)
        if length < 126:
            header.append(length)
        elif length <= 0xFFFF:
            header.append(126)
            header.extend(struct.pack("!H", length))
        else:
            header.append(127)
            header.extend(struct.pack("!Q", length))

        async with self._write_lock:
            if self.closed:
                return
            try:
                self.writer.write(bytes(header) + payload)
                await self.writer.drain()
            except OSError:
                self.closed = True

    async def send_text(self, text: str):
        await self.send_frame(0x01, text.encode("utf-8"))

    async def send_json(self, obj: dict):
        await self.send_text(json.dumps(obj))

    async def close(self):
        if not self.closed:
            try:
                await self.send_frame(0x08, b"")
            except Exception:
                pass
            self.closed = True
            try:
                self.writer.close()
                await self.writer.wait_closed()
            except Exception:
                pass

    async def recv_message(self) -> str | None:
        fragments: list[bytes] = []
        while True:
            try:
                hdr = await self.reader.readexactly(2)
            except (asyncio.IncompleteReadError, OSError):
                return None

            b1, b2 = hdr[0], hdr[1]
            fin = (b1 & 0x80) != 0
            opcode = b1 & 0x0F
            masked = (b2 & 0x80) != 0
            length = b2 & 0x7F

            try:
                if length == 126:
                    length = struct.unpack("!H", await self.reader.readexactly(2))[0]
                elif length == 127:
                    length = struct.unpack("!Q", await self.reader.readexactly(8))[0]

                mask_key = await self.reader.readexactly(4) if masked else b""
                payload = await self.reader.readexactly(length) if length > 0 else b""
            except (asyncio.IncompleteReadError, OSError):
                return None

            if masked and payload:
                unmasked = bytearray(payload)
                for i in range(len(unmasked)):
                    unmasked[i] ^= mask_key[i & 3]
                payload = bytes(unmasked)

            if opcode == 0x08:  # Close
                await self.close()
                return None
            if opcode == 0x09:  # Ping -> Pong
                await self.send_frame(0x0A, payload)
                continue
            if opcode == 0x0A:  # Pong
                continue

            fragments.append(payload)
            if fin:
                return b"".join(fragments).decode("utf-8", errors="replace")


CLIENTS: set[WSClient] = set()


def _ports_payload(state: dict[str, int]) -> dict:
    return {
        "type": "ports",
        "ports": state,
        "io_file": IO_FILE,
        "emu_exe_found": bool(EMU8086_EXE and os.path.isfile(EMU8086_EXE)),
        "emu_exe_path": EMU8086_EXE or "",
    }


async def perform_handshake(reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> bool:
    try:
        raw_headers = await asyncio.wait_for(reader.readuntil(b"\r\n\r\n"), timeout=5.0)
    except Exception:
        return False

    lines = raw_headers.decode("latin-1", errors="ignore").split("\r\n")
    headers: dict[str, str] = {}
    for line in lines[1:]:
        if ":" in line:
            k, v = line.split(":", 1)
            headers[k.strip().lower()] = v.strip()

    ws_key = headers.get("sec-websocket-key")
    if not ws_key:
        body = json.dumps(
            {
                "service": "Park86 Studio emu8086 Bridge",
                "io_file": IO_FILE,
                "emu8086_found": bool(EMU8086_EXE and os.path.isfile(EMU8086_EXE)),
                "emu8086_path": EMU8086_EXE,
                "clients": len(CLIENTS),
            }
        ).encode("utf-8")
        resp = (
            b"HTTP/1.1 200 OK\r\n"
            b"Content-Type: application/json\r\n"
            b"Access-Control-Allow-Origin: *\r\n"
            + f"Content-Length: {len(body)}\r\nConnection: close\r\n\r\n".encode("ascii")
            + body
        )
        writer.write(resp)
        await writer.drain()
        return False

    accept = base64.b64encode(
        hashlib.sha1((ws_key + WS_MAGIC_GUID).encode("ascii")).digest()
    ).decode("ascii")

    response = (
        "HTTP/1.1 101 Switching Protocols\r\n"
        "Upgrade: websocket\r\n"
        "Connection: Upgrade\r\n"
        f"Sec-WebSocket-Accept: {accept}\r\n"
        "\r\n"
    )
    writer.write(response.encode("ascii"))
    await writer.drain()
    return True


async def handle_client(reader: asyncio.StreamReader, writer: asyncio.StreamWriter):
    global EMU8086_EXE, EMU8086_DIR, IO_FILE

    if not await perform_handshake(reader, writer):
        try:
            writer.close()
            await writer.wait_closed()
        except Exception:
            pass
        return

    client = WSClient(reader, writer)
    CLIENTS.add(client)

    try:
        await client.send_json(_ports_payload(read_ports()))

        while True:
            raw = await client.recv_message()
            if raw is None:
                break
            try:
                req = json.loads(raw)
            except json.JSONDecodeError:
                continue

            msg_type = req.get("type")
            if msg_type == "write_port":
                try:
                    port_num = int(req["port"])
                    val = int(req["value"]) & 0xFF
                    ok = write_port(port_num, val)
                    await client.send_json(
                        {"type": "write_ack", "port": port_num, "value": val, "ok": ok}
                    )
                except Exception as exc:
                    await client.send_json({"type": "write_ack", "ok": False, "error": str(exc)})

            elif msg_type == "sync_asm" and "code" in req:
                try:
                    saved = save_asm_code(str(req["code"]))
                    await client.send_json({"type": "sync_ok", "path": saved})
                except OSError as exc:
                    await client.send_json({"type": "launch_error", "message": str(exc)})

            elif msg_type == "rescan_emu8086":
                EMU8086_EXE = find_emu8086()
                EMU8086_DIR = os.path.dirname(EMU8086_EXE) if EMU8086_EXE else None
                IO_FILE = detect_io_file(emu_dir=EMU8086_DIR)
                await client.send_json(_ports_payload(read_ports()))

            elif msg_type == "launch_emu8086":
                # Dynamically re-discover if not yet found or moved
                if not EMU8086_EXE or not os.path.isfile(EMU8086_EXE):
                    EMU8086_EXE = find_emu8086()
                    EMU8086_DIR = os.path.dirname(EMU8086_EXE) if EMU8086_EXE else None
                    IO_FILE = detect_io_file(emu_dir=EMU8086_DIR)

                if "code" in req and req["code"]:
                    save_asm_code(str(req["code"]))
                ensure_io_file()
                # Clear any stale input pulse on Port 83h before launching
                write_port(131, 0)

                if EMU8086_EXE and os.path.isfile(EMU8086_EXE):
                    try:
                        subprocess.Popen([EMU8086_EXE, ASM_FILE], cwd=EMU8086_DIR)
                        await client.send_json(
                            {
                                "type": "launch_ok",
                                "path": ASM_FILE,
                                "exe": EMU8086_EXE,
                                "io_file": IO_FILE,
                            }
                        )
                    except OSError as exc:
                        await client.send_json(
                            {
                                "type": "launch_error",
                                "message": f"Failed to launch {EMU8086_EXE}: {exc}",
                            }
                        )
                else:
                    await client.send_json(
                        {
                            "type": "launch_error",
                            "message": "emu8086.exe was not found on any drive. Install emu8086 or set EMU8086_PATH.",
                        }
                    )
    finally:
        CLIENTS.discard(client)
        await client.close()


async def poll_loop():
    last_state: dict[str, int] | None = None
    while True:
        try:
            state = read_ports()
            if state != last_state and CLIENTS:
                last_state = state
                payload = json.dumps(_ports_payload(state))
                await asyncio.gather(
                    *(c.send_text(payload) for c in list(CLIENTS)),
                    return_exceptions=True,
                )
        except OSError:
            pass
        await asyncio.sleep(0.02)  # 50 Hz ultra-responsive real-time sync (<20 ms)


async def main():
    global IO_FILE, EMU8086_EXE, EMU8086_DIR
    parser = argparse.ArgumentParser(description="Park86 Studio emu8086 WebSocket Bridge (Zero-Dep)")
    parser.add_argument("--io-file", default=None, help="Explicit path to emu8086.io")
    parser.add_argument("--emu-exe", default=None, help="Explicit path to emu8086.exe")
    parser.add_argument("--port", type=int, default=8086, help="WebSocket port (default: 8086)")
    args = parser.parse_args()

    if args.emu_exe:
        EMU8086_EXE = find_emu8086(args.emu_exe)
        EMU8086_DIR = os.path.dirname(EMU8086_EXE) if EMU8086_EXE else None

    if args.io_file:
        IO_FILE = detect_io_file(args.io_file, emu_dir=EMU8086_DIR)
    elif args.emu_exe:
        IO_FILE = detect_io_file(emu_dir=EMU8086_DIR)

    ensure_io_file()
    server = await asyncio.start_server(handle_client, host="localhost", port=args.port)
    print(f"[Park86 Bridge] Zero-Dep WebSocket listening on ws://localhost:{args.port}")
    print(f"[Park86 Bridge] Auto-detected emu8086.exe: {EMU8086_EXE or 'NOT FOUND'}")
    print(f"[Park86 Bridge] Watching I/O bus (50Hz shared): {IO_FILE}")
    print(f"[Park86 Bridge] Sync target: {ASM_FILE}")

    async with server:
        await poll_loop()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
