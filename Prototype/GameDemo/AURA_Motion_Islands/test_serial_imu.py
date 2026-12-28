"""Integration test with real local WebSockets and simulated device removal."""
import asyncio
import binascii
import struct
import time
from types import SimpleNamespace
from unittest.mock import patch

from aiohttp import ClientSession
from aiohttp.test_utils import TestServer
from aiohttp import web
import serial_imu as imu


def packet(kind, size):
    body = bytearray(size)
    body[0] = kind
    if kind == 0x91:
        struct.pack_into('<fff', body, 48, 7.5, -1.25, 124)
    elif kind == 0x92:
        struct.pack_into('<iii', body, 28, 7500, -1250, 124000)
    else:
        struct.pack_into('<hhH', body, 42, 750, -125, 12400)
    if kind == 0x91:
        struct.pack_into('<fff', body, 24, 10, -20, 30)
    else:
        struct.pack_into('<hhh', body, 10 if kind == 0x92 else 12, 100, -200, 300)
    head = struct.pack('<HH', 0xa55a, size)
    return head + struct.pack('<H', binascii.crc_hqx(head + body, 0)) + body


frame = packet(0x91, 76)
bad = bytearray(frame)
bad[-1] ^= 1
buf = bytearray(b'junk') + bad + frame[:10]
assert not list(imu.parse(buf))
buf.extend(frame[10:] + packet(0x92, 48) + packet(0x81, 94))
rows = list(imu.parse(buf))
assert len(rows) == 3 and all(row[2:5] == [7.5, -1.25, 124] for row in rows)


assert rows[0][5:] == [10, -20, 30]
assert all(abs(row[6] + 11.45916) < .001 for row in rows[1:])


class Device:
    in_waiting = len(frame)
    port = 'COM17'
    busy = True

    def __init__(self, port, rate, timeout):
        if Device.busy:
            raise PermissionError('test busy')
        self.name = port
        self.rate = rate

    def read(self, n):
        time.sleep(.01)
        if self.name != Device.port:
            raise OSError('test unplugged')
        return frame if self.rate == 115200 else b''

    def __enter__(self):
        return self

    def __exit__(self, *args):
        pass


async def test():
    hub = imu.Hub()
    app = web.Application()
    app.router.add_get('/imu', hub.watch)
    worker = asyncio.create_task(hub.worker())
    async with TestServer(app) as server, ClientSession() as client:
        async with client.ws_connect(server.make_url('/imu'), origin='http://127.0.0.1:8010') as ws:
            async def until(predicate):
                async with asyncio.timeout(6):
                    while True:
                        msg = await ws.receive_json()
                        if predicate(msg):
                            return msg
            await until(lambda p: '不可用' in p.get('status',''))
            Device.busy = False
            msg = await until(lambda p: p.get('port') == 'COM17')
            assert msg['rows'][0][2:5] == [7.5, -1.25, 124]
            saved = {'roll': 3.25, 'pitch': -9, 'yaw': 175}
            await ws.send_json({'epoch': msg['epoch'], 'neutral': saved})
            await until(lambda p: p.get('neutral') == saved)
        await asyncio.sleep(.65)
        assert not hub.listeners and hub.neutral == saved
        async with client.ws_connect(server.make_url('/imu'), origin='http://127.0.0.1:8010') as ws:
            restored = await until(lambda p: 'rows' in p)
            assert restored['neutral'] == saved
            saved['yaw'] = 21
            await ws.send_json({'epoch': restored['epoch'], 'neutral': saved})
            await until(lambda p: p.get('neutral') == saved)
            Device.port = 'COM21'
            await until(lambda p: '断开' in p.get('status',''))
            fresh = await until(lambda p: p.get('port') == 'COM21')
            assert fresh['neutral'] is None and fresh['epoch'] != restored['epoch']
            await ws.send_json({'epoch': restored['epoch'], 'neutral': saved})
            await asyncio.sleep(.05)
            assert hub.neutral is None
    worker.cancel()
    await asyncio.gather(worker, return_exceptions=True)
    print('protocol, busy retry, WS and USB port change ok')


if __name__ == '__main__':
    with patch.object(imu.serial, 'Serial', Device), patch.object(
        imu.list_ports, 'comports', lambda: [SimpleNamespace(device=Device.port, vid=0x10c4)]
    ):
        asyncio.run(test())
