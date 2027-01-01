#!/usr/bin/env python3
"""Local Windows thermal-printer bridge for Taste of Madurai POS.

Listens only on 127.0.0.1. Requires Windows + pywin32. Printer queue names must
already be installed in Windows. Receives plain-text ESC/POS jobs from the POS.
"""
from __future__ import annotations
import json
import secrets
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

BASE = Path(__file__).resolve().parent
CONFIG_PATH = BASE / "printer-agent-config.json"
HOST = "127.0.0.1"
PORT = 9876

try:
    import win32print  # type: ignore
except ImportError:
    print("pywin32 is not installed. Run: py -m pip install -r requirements.txt", file=sys.stderr)
    raise


def read_config():
    if CONFIG_PATH.exists():
        try:
            config = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
        except Exception as exc:
            raise RuntimeError(f"Cannot read {CONFIG_PATH.name}: {exc}") from exc
        if not config.get("api_key"):
            config["api_key"] = secrets.token_urlsafe(32)
            CONFIG_PATH.write_text(json.dumps(config, indent=2), encoding="utf-8")
        return config
    config = {"api_key": secrets.token_urlsafe(32), "port": PORT, "encoding": "cp437"}
    CONFIG_PATH.write_text(json.dumps(config, indent=2), encoding="utf-8")
    return config

CONFIG = read_config()
PORT = int(CONFIG.get("port", PORT))
API_KEY = str(CONFIG.get("api_key", ""))
ENCODING = str(CONFIG.get("encoding", "cp437"))


def installed_printers():
    flags = win32print.PRINTER_ENUM_LOCAL | win32print.PRINTER_ENUM_CONNECTIONS
    entries = win32print.EnumPrinters(flags, None, 2)
    return sorted({str(p.get("pPrinterName", "")).strip() for p in entries if p.get("pPrinterName")})


def raw_print(printer: str, content: str, kind: str):
    allowed = installed_printers()
    if printer not in allowed:
        raise ValueError("That exact Windows printer name is not installed. Detected: " + ", ".join(allowed))
    # Standard ESC/POS initialize + text + feed + cut. Use a printer code page
    # configured for the specific printer if it differs from CP437.
    encoded = content.replace("\r\n", "\n").replace("\r", "\n").encode(ENCODING, errors="replace")
    payload = b"\x1b@" + encoded + b"\n\n\n" + b"\x1dV\x00"
    handle = win32print.OpenPrinter(printer)
    document_started = False
    page_started = False
    try:
        win32print.StartDocPrinter(handle, 1, (f"Taste of Madurai {kind}", None, "RAW"))
        document_started = True
        win32print.StartPagePrinter(handle)
        page_started = True
        win32print.WritePrinter(handle, payload)
        win32print.EndPagePrinter(handle)
        page_started = False
        win32print.EndDocPrinter(handle)
        document_started = False
    finally:
        if page_started:
            try: win32print.EndPagePrinter(handle)
            except Exception: pass
        if document_started:
            try: win32print.EndDocPrinter(handle)
            except Exception: pass
        win32print.ClosePrinter(handle)


class Handler(BaseHTTPRequestHandler):
    server_version = "TOM-Print-Agent/1.0"

    def _cors(self):
        origin = self.headers.get("Origin", "")
        # The agent binds only to loopback and requires the shared API key for
        # printer enumeration and print jobs. Include Origin "null" for POS
        # opened directly from a local file:// folder, as in the Windows setup.
        allowed_origin = (
            origin == "null"
            or origin.startswith("https://")
            or origin.startswith("http://localhost")
            or origin.startswith("http://127.0.0.1")
        )
        if origin and allowed_origin:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, X-TOM-Print-Key")
        # Current Chromium builds can preflight local-network access from an
        # HTTPS app. Grant it only on this loopback-only agent endpoint.
        if self.headers.get("Access-Control-Request-Private-Network", "").lower() == "true":
            self.send_header("Access-Control-Allow-Private-Network", "true")
        self.send_header("Access-Control-Max-Age", "600")

    def _send(self, code, payload):
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self._cors()
        self.end_headers()
        self.wfile.write(raw)

    def _auth(self):
        return secrets.compare_digest(self.headers.get("X-TOM-Print-Key", ""), API_KEY)

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_GET(self):
        if self.path.rstrip("/") == "/health":
            return self._send(200, {"ok": True, "service": "TOM Print Agent"})
        if self.path.rstrip("/") == "/printers":
            if not self._auth():
                return self._send(401, {"ok": False, "error": "Invalid Print Agent Key"})
            try:
                return self._send(200, {"ok": True, "printers": installed_printers()})
            except Exception as exc:
                return self._send(500, {"ok": False, "error": str(exc)})
        return self._send(404, {"ok": False, "error": "Not found"})

    def do_POST(self):
        if self.path.rstrip("/") != "/print":
            return self._send(404, {"ok": False, "error": "Not found"})
        if not self._auth():
            return self._send(401, {"ok": False, "error": "Invalid Print Agent Key"})
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length < 2 or length > 250_000:
                return self._send(413, {"ok": False, "error": "Invalid print job size"})
            body = json.loads(self.rfile.read(length).decode("utf-8"))
            kind = str(body.get("kind", "")).upper()
            printer = str(body.get("printer", "")).strip()
            content = str(body.get("text", ""))
            if kind not in {"BILL", "KOT", "BOT"}:
                return self._send(400, {"ok": False, "error": "Print kind must be BILL, KOT or BOT"})
            if not printer or not content.strip():
                return self._send(400, {"ok": False, "error": "Printer name and print content are required"})
            raw_print(printer, content, kind)
            return self._send(200, {"ok": True, "kind": kind, "printer": printer})
        except ValueError as exc:
            return self._send(400, {"ok": False, "error": str(exc)})
        except Exception as exc:
            return self._send(500, {"ok": False, "error": str(exc)})

    def log_message(self, fmt, *args):
        print("[TOM Print Agent] " + fmt % args)


if __name__ == "__main__":
    print("Taste of Madurai POS — Windows Print Agent")
    print(f"Listening on http://{HOST}:{PORT}")
    print(f"Config: {CONFIG_PATH}")
    print(f"LOCAL PRINT AGENT KEY (paste into POS Settings): {API_KEY}")
    print("Detected Windows printers:")
    try:
        for printer in installed_printers(): print("  - " + printer)
    except Exception as exc:
        print("  (Could not enumerate printers: " + str(exc) + ")")
    print("Copy the LOCAL PRINT AGENT KEY above into POS Settings > Receipt & Kitchen.")
    print("Then click Check Print Agent, Detect Windows Printers, select all 3 queues, Save Printer Routing, and test each printer.")
    print("Leave this window open while the POS needs automatic printing. Press Ctrl+C to stop.\n")
    ThreadingHTTPServer((HOST, PORT), Handler).serve_forever()
