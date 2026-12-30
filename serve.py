"""ローカル確認用サーバー。  python serve.py  /  python serve.py --lan (同じWi-Fiのスマホから確認)"""
import argparse, functools, http.server, os, pathlib, socket

class Handler(http.server.SimpleHTTPRequestHandler):
    # Windows ではレジストリ次第で .js の MIME が壊れるため明示する
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      ".js": "text/javascript", ".css": "text/css", ".html": "text/html; charset=utf-8", ".webp": "image/webp"}
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

p = argparse.ArgumentParser()
p.add_argument("--port", type=int, default=int(os.environ.get("PORT", 5173)))
p.add_argument("--lan", action="store_true")
a = p.parse_args()
root = str(pathlib.Path(__file__).resolve().parent)
class Server(http.server.ThreadingHTTPServer):
    allow_reuse_address = os.name != "nt"   # Windows では同じポートの二重起動を防ぐ

srv = Server(("0.0.0.0" if a.lan else "127.0.0.1", a.port), functools.partial(Handler, directory=root))
print(f"http://localhost:{a.port}/", flush=True)
if a.lan:
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("192.0.2.1", 9)); print(f"スマホ: http://{s.getsockname()[0]}:{a.port}/", flush=True)
    except OSError: pass
    finally: s.close()
try: srv.serve_forever()
except KeyboardInterrupt: pass
