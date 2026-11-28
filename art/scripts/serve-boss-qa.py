"""Optional HMR-free QA page: start npm run dev, then this script (port 3011)."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)
    def translate_path(self, path):
        if path.startswith('/assets/'):
            path = '/public' + path
        return super().translate_path(path)

ThreadingHTTPServer(('127.0.0.1', 3011), Handler).serve_forever()
