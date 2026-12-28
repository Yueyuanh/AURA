"""Share only the standalone teaching demo on one WLAN subnet."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from ipaddress import ip_interface, ip_address
import sys
import gzip
import json
from threading import Lock

BASE = Path(__file__).resolve().parent
PAGE = BASE / 'AURA_FMA_UE_Demo.html'
STOP = BASE / '.stop-aura-lan'
addr = ip_interface(sys.argv[1])
data = PAGE.read_bytes()
compressed = gzip.compress(data, compresslevel=1)

counts = dict(check=0, page=0, outside=0)
guard = Lock()

class Demo(BaseHTTPRequestHandler):
    def status(self, code, text):
        body = text.encode('utf8')
        self.send_response(code)
        self.send_header('Content-Type','text/plain; charset=utf-8')
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Length',str(len(body)))
        self.end_headers()
        if self.command=='GET':
            self.wfile.write(body)

    def do_HEAD(self):
        remote = self.client_address[0] != str(addr.ip)
        if ip_address(self.client_address[0]) not in addr.network:
            with guard:
                counts['outside'] += 1
            return self.status(403, '设备不在本机 Wi-Fi 子网，未开放网页访问。')
        if self.path == '/local-status' and not remote:
            with guard:
                return self.status(200, json.dumps(counts))
        if self.path == '/check':
            if remote:
                with guard:
                    counts['check'] += 1
            return self.status(200, 'AURA 连接成功。请打开 http://' + str(addr.ip) + ':8088/ 访问评估网页。')
        if self.path not in ('/', '/AURA_FMA_UE_Demo.html', '/download'):
            self.send_error(404)
            return
        if remote:
            with guard:
                counts['page'] += 1
        self.send_response(200)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        if self.path == '/download':
            self.send_header('Content-Disposition','attachment; filename="AURA_FMA_UE_Demo.html"')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Cache-Control','no-cache')
        self.send_header('Vary','Accept-Encoding')
        payload = data
        if 'gzip' in self.headers.get('Accept-Encoding',''):
            payload = compressed
            self.send_header('Content-Encoding','gzip')
        self.send_header('Content-Length',str(len(payload)))
        self.end_headers()
        if self.command == 'GET':
            self.wfile.write(payload)
    do_GET = do_HEAD
    def log_message(self,*args):
        pass

class LAN(ThreadingHTTPServer):
    def verify_request(self,sock,client_address):
        sock.settimeout(45)
        return True

with LAN((str(addr.ip),8088),Demo) as server:
    STOP.unlink(missing_ok=True)
    server.timeout=.5
    while not STOP.exists():
        server.handle_request()
