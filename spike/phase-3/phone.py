"""THROWAWAY. Shares only the step-by-step test page on this Wi-Fi, read-only, for 3 hours.
Usage: python phone.py <this computer's Wi-Fi address>"""
import http.server, pathlib, sys, threading, time
HERE = pathlib.Path(__file__).parent
FILES = {'/': 'path.html', '/path.html': 'path.html', '/steps.js': 'steps.js', '/path.js': 'path.js', '/pool.json': 'pool.json', '/pool-extra.json': 'pool-extra.json'}
KIND = {'.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json'}
class H(http.server.BaseHTTPRequestHandler):
    def do_GET(s):
        f = FILES.get(s.path.split('?')[0])
        if not f: return s.send_error(404)
        b = (HERE / f).read_bytes()
        s.send_response(200); s.send_header('Content-Type', KIND[pathlib.Path(f).suffix] + '; charset=utf-8'); s.send_header('Content-Length', str(len(b))); s.send_header('Cache-Control', 'no-store'); s.end_headers(); s.wfile.write(b)
        if f == 'path.html': print(time.strftime('%H:%M:%S'), 'opened by', s.client_address[0], '| Android' if 'Android' in s.headers.get('User-Agent', '') else '| other device', flush=True)
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer((sys.argv[1], 5192), H)
threading.Timer(3 * 3600, srv.shutdown).start(); print('ready', flush=True); srv.serve_forever(); print('stopped after 3 hours', flush=True)
