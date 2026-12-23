"""Launch the offline planner at one stable PC origin, using only Python's standard library."""
import sys
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "todo-calendar"
HOST, PORT = "127.0.0.1", 8765
URL = f"http://{HOST}:{PORT}/"


class PlannerHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def send_head(self):
        if self.headers.get("Host") != f"{HOST}:{PORT}":
            return self.send_error(403)
        return super().send_head()


if __name__ == "__main__":
    handler = partial(PlannerHandler, directory=str(ROOT))
    try:
        server = ThreadingHTTPServer((HOST, PORT), handler)
    except OSError as error:
        print(f"Cannot open {URL} ({error}). Close any previous planner window and retry.")
        sys.exit(1)
    with server:
        print(f"Ballecer Planner on this PC   {URL}", flush=True)
        print("Keep this window open while using the planner. Press Ctrl+C to stop.", flush=True)
        if "--no-browser" not in sys.argv:
            webbrowser.open(URL)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
