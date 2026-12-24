import http.server
import socketserver
from pathlib import Path

PORT = 8000
MARKETING_DIR = Path(__file__).resolve().parent.parent / "marketing"


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(MARKETING_DIR), **kwargs)


class ReusableServer(socketserver.TCPServer):
    allow_reuse_address = True


if not (MARKETING_DIR / "index.html").is_file():
    raise SystemExit(f"Marketing site not found: {MARKETING_DIR}")

with ReusableServer(("0.0.0.0", PORT), Handler) as httpd:
    print(f"Serving marketing site on http://localhost:{PORT}")
    httpd.serve_forever()
