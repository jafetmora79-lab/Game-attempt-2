"""Tiny local helper: POST /save?name=file.png with a PNG data URL body writes docs/drain_screens/<name>. Dev only, localhost only."""
import base64, http.server, os, urllib.parse
OUT = os.path.join(os.path.dirname(__file__), '..', 'docs', 'drain_screens')
class H(http.server.BaseHTTPRequestHandler):
    def _cors(self):
        self.send_header('Access-Control-Allow-Origin', '*'); self.send_header('Access-Control-Allow-Headers', '*')
    def do_OPTIONS(self): self.send_response(204); self._cors(); self.end_headers()
    def do_POST(self):
        q = urllib.parse.urlparse(self.path); name = os.path.basename(urllib.parse.parse_qs(q.query).get('name', ['x.png'])[0])
        body = self.rfile.read(int(self.headers['Content-Length'])).decode()
        os.makedirs(OUT, exist_ok=True); open(os.path.join(OUT, name), 'wb').write(base64.b64decode(body.split(',', 1)[1]))
        self.send_response(200); self._cors(); self.end_headers(); self.wfile.write(b'ok')
    def log_message(self, *a): pass
http.server.HTTPServer(('127.0.0.1', 8124), H).serve_forever()
