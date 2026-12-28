import asyncio,json,secrets,sys,math
from pathlib import Path
import errno
from http.client import HTTPConnection, HTTPException
from aiohttp import web
import qrcode
import webbrowser
from serial_imu import Hub
root=Path(__file__).resolve().parent
BASE = 'http://127.0.0.1:8010'
PAGES = ('/', '/Simulator.html', '/assessment.html')


def requested_pages():
    if '--all' in sys.argv:
        return PAGES
    if '--assessment' in sys.argv:
        return (PAGES[2],)
    if '--simulator' in sys.argv:
        return (PAGES[1],)
    return (PAGES[0],)


def open_pages():
    for path in requested_pages():
        url = BASE + path
        print('Opening', url, flush=True)
        if webbrowser.open(url) is False:
            print('Open the link above in your browser.')


def probe(path):
    # Always use the local socket, even when a system proxy is enabled.
    connection = HTTPConnection('127.0.0.1', 8010, timeout=1)
    try:
        connection.request('GET' if path == '/aura-health' else 'HEAD', path)
        response = connection.getresponse()
        return response.status == 200 and (path != '/aura-health' or response.read(32) == b'AURA-IMU')
    finally:
        connection.close()


async def join_existing():
    # The winner may have bound TCP before its event loop serves requests.
    for attempt in range(20):
        try:
            if await asyncio.to_thread(probe, '/aura-health'):
                for path in requested_pages():
                    if not await asyncio.to_thread(probe, path):
                        sys.exit('Running AURA server lacks ' + path + '. Restart the old server once.')
                open_pages()
                return
        except (OSError, HTTPException):
            pass
        await asyncio.sleep(.15)
    sys.exit('Port 8010 is in use, but no compatible AURA server responded.')


clients=set()
def push(data):
    try:
        d=json.loads(data)
        msg=json.dumps({k:v for k,v in d.items() if k in ('roll','pitch','yaw') and type(v) in (float,int) and math.isfinite(v) and abs(v)<=3600})
        for c in clients: asyncio.create_task(c.send_str(msg))
    except (ValueError,AttributeError,OverflowError): pass
class IMU(asyncio.DatagramProtocol):
    def datagram_received(self,data,addr):push(data)
async def phone(r):
    w=web.WebSocketResponse(max_msg_size=512)
    if not w.can_prepare(r):return web.FileResponse(root/'phone.html')
    await w.prepare(r)
    async for msg in w:
        if msg.type==web.WSMsgType.TEXT:push(msg.data)
    return w
async def watch(r):
    if r.headers.get('Origin')!='http://127.0.0.1:8010':raise web.HTTPForbidden()
    w=web.WebSocketResponse()
    await w.prepare(r);clients.add(w)
    try:
        async for _ in w:pass
    finally:clients.discard(w)
    return w
async def page(r):
    # Avoid intermittent large-file corruption on Windows sendfile paths.
    path = root.parent / 'Simulator.html' if r.path == '/Simulator.html' else root / (r.path[1:] or 'index.html')
    return web.Response(body=path.read_bytes(), content_type=(
        'text/css' if path.suffix == '.css' else 'text/javascript' if path.suffix == '.js' else 'text/html'
    ), charset='utf-8', headers={'Cache-Control': 'no-store'})
async def run():
    hub = Hub()
    desktop = "--desktop" in sys.argv
    token='/'+secrets.token_urlsafe(18)
    for port in ([8010] if desktop else [8010,8011]):
        app=web.Application()
        if port==8010:
            for path in ['/','/assessment.html','/assessment.js','/assessment.css','/Simulator.html','/simulator-imu.js','/game.js','/imu.js','/report.js','/three.min.js']:app.router.add_get(path,page)
            app.router.add_get('/watch',watch)
            app.router.add_get('/imu',hub.watch)
            app.router.add_get('/aura-health',lambda r: web.Response(text='AURA-IMU'))
        else:app.router.add_get(token,phone)
        runner=web.AppRunner(app,access_log=None);await runner.setup()
        # Let the OS elect exactly one server, including simultaneous cold starts.
        try:
            await web.TCPSite(runner,'127.0.0.1',port,reuse_address=False).start()
        except OSError as exc:
            await runner.cleanup()
            if desktop and exc.errno in (errno.EADDRINUSE, 10048, 10013):
                await join_existing()
                return
            raise
    try:
        udp,_=await asyncio.get_running_loop().create_datagram_endpoint(IMU,local_addr=('127.0.0.1',8012))
    except OSError as exc:
        if not desktop or exc.errno not in (errno.EADDRINUSE, 10048, 10013):
            raise
        print('UDP 8012 unavailable. USB IMU and WebSocket remain active.')
    if desktop:
        print('AURA shared server - keep this window open. Ctrl+C to exit.', flush=True)
        open_pages()
        await hub.worker()
        return
    url=(sys.argv[1].rstrip('/') if len(sys.argv)>1 else 'http://127.0.0.1:8011')+token
    print('Game http://127.0.0.1:8010   Phone',url,flush=True)
    qr=qrcode.QRCode();qr.add_data(url);qr.print_ascii(invert=True)
    await hub.worker()
if __name__ == '__main__':
    try:
        if sys.platform == "win32" and sys.version_info >= (3, 11):
            with asyncio.Runner(loop_factory=asyncio.SelectorEventLoop) as loop:
                loop.run(run())
        else:
            asyncio.run(run())
    except KeyboardInterrupt:
        pass
