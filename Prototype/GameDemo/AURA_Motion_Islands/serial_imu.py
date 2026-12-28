"""Read-only HiPNUC streaming. Only scan USB serial devices, never Bluetooth."""
import asyncio
import binascii
import math
import json
import struct
import threading
import time

import serial
from serial.tools import list_ports
from aiohttp import web

RATES = (115200, 230400, 460800, 921600, 57600, 9600)


def decode(body):
    kind = body[0]
    if kind == 0x91 and len(body) >= 76:
        ms, = struct.unpack_from('<I', body, 8)
        angles = struct.unpack_from('<fff', body, 48)
        gyro = struct.unpack_from('<fff', body, 24)
    elif kind == 0x92 and len(body) >= 48:
        ms = None
        gyro = [x * .18 / math.pi for x in struct.unpack_from('<hhh', body, 10)]
        angles = [x / 1000 for x in struct.unpack_from('<iii', body, 28)]
    elif kind == 0x81 and len(body) >= 94:
        ms, = struct.unpack_from('<I', body, 90)
        gyro = [x * .18 / math.pi for x in struct.unpack_from('<hhh', body, 12)]
        angles = [x / 100 for x in struct.unpack_from('<hhH', body, 42)]
    else:
        return
    if all(math.isfinite(x) and abs(x) <= 360 for x in angles):
        return [f'HI{kind:02X}', ms, *angles, *(gyro if all(map(math.isfinite, gyro)) else [None]*3)]


def parse(buf):
    while len(buf) >= 6:
        offset = buf.find(b'\x5a\xa5')
        if offset < 0:
            del buf[:-1]
            break
        del buf[:offset]
        if len(buf) < 6:
            break
        size, crc = struct.unpack_from('<HH', buf, 2)
        if not 0 < size <= 4096:
            del buf[0]
            continue
        end = 6 + size
        if len(buf) < end:
            break
        body = buf[6:end]
        if binascii.crc_hqx(buf[:4] + body, 0) != crc:
            del buf[0]
            continue
        del buf[:end]
        row = decode(body)
        if row:
            yield row


def scan(stop, publish):
    preferred = None
    while not stop.is_set():
        try:
            ports = [p for p in list_ports.comports() if p.vid is not None]
        except OSError:
            stop.wait(1)
            continue
        if preferred and not any(p.device == preferred[0] for p in ports):
            publish({'status': 'IMU 已拔出', 'removed': True})
            preferred = None
        ports.sort(key=lambda p: p.vid != 0x10c4)
        pairs = [(p.device, rate) for rate in RATES for p in ports]
        if preferred in pairs:
            pairs.remove(preferred)
            pairs.insert(0, preferred)
        busy = set()
        publish({'status': '正在识别 USB IMU…' if ports else '等待插入 USB IMU…'})
        for port, rate in pairs:
            if stop.is_set():
                return
            if port in busy:
                continue
            connected = False
            removed = False
            try:
                with serial.Serial(port, rate, timeout=0.05) as device:
                    buf = bytearray()
                    deadline = time.monotonic() + 0.55
                    while not stop.is_set() and time.monotonic() < deadline:
                        buf.extend(device.read(min(4096, device.in_waiting or 1)))
                        rows = list(parse(buf))
                        if rows:
                            if not connected:
                                preferred = (port, rate)
                                connected = True
                                print('IMU', port, rate, rows[0][0], flush=True)
                            deadline = time.monotonic() + 0.7
                            publish({'port': port, 'baud': rate, 'rows': rows})
            except (OSError, ValueError) as exc:
                removed = connected
                busy.add(port)
                print(port, exc, flush=True)
            if connected:
                publish({'status': 'IMU 已断开，正在重新识别…', 'removed': removed})
                break
        else:
            if busy:
                publish({'status': '串口不可用，请关闭占用串口的程序。正在重试…'})
            elif ports:
                publish({'status': '未识别到 HiPNUC 数据，正在重试…'})
        stop.wait(1)


class Hub:
    def __init__(self):
        self.listeners = set()
        self.running = asyncio.Event()
        self.neutral = None
        self.port = None
        self.epoch = 0
        self.revision = 0
        self.last = 0

    def clear_device(self):
        self.neutral = self.port = None
        self.epoch += 1
        self.revision += 1
        self.last = 0

    def calibrate(self, data):
        if (not isinstance(data, dict) or data.get('epoch') != self.epoch
                or self.port is None or time.monotonic() - self.last >= .7):
            return
        angles = data.get('neutral')
        if not isinstance(angles, dict):
            return
        values = {k: angles.get(k) for k in ('roll', 'pitch', 'yaw')}
        if all(type(v) in (int, float) and -360 <= v <= 360 for v in values.values()):
            self.neutral = values
            self.revision += 1

    def publish(self, packet):
        if packet.get('removed') or ('port' in packet and self.port not in (None, packet['port'])):
            self.clear_device()
        if 'rows' in packet:
            self.last = time.monotonic()
            self.port = packet['port']
            packet.update(epoch=self.epoch, revision=self.revision, neutral=self.neutral)
        else:
            self.last = 0
        for queue in self.listeners:
            if queue.full():
                queue.get_nowait()
            queue.put_nowait(packet)

    async def worker(self):
        loop = asyncio.get_running_loop()
        while True:
            await self.running.wait()
            stop = threading.Event()
            def forward(packet):
                loop.call_soon_threadsafe(self.publish, packet)
            task = asyncio.create_task(asyncio.to_thread(scan, stop, forward))
            try:
                while (self.listeners or self.neutral is not None) and not task.done():
                    await asyncio.sleep(0.25)
            finally:
                stop.set()
                await task

    async def watch(self, request):
        if request.headers.get('Origin') != 'http://127.0.0.1:8010':
            raise web.HTTPForbidden()
        ws = web.WebSocketResponse(heartbeat=5, max_msg_size=512)
        await ws.prepare(request)
        queue = asyncio.Queue(maxsize=8)
        self.listeners.add(queue)
        self.running.set()
        async def send():
            while True:
                await ws.send_json(await queue.get())
        sender = asyncio.create_task(send())
        try:
            async for msg in ws:
                if msg.type == web.WSMsgType.TEXT:
                    try:
                        self.calibrate(json.loads(msg.data))
                    except ValueError:
                        continue
        finally:
            self.listeners.remove(queue)
            if not self.listeners:
                self.running.clear()
            sender.cancel()
            await asyncio.gather(sender, return_exceptions=True)
        return ws
