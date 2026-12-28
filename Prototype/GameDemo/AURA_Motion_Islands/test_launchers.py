"""Windows smoke test: launch the real batch entry points on isolated TCP/UDP ports."""
import socket
import subprocess
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def port(kind):
    with socket.socket(socket.AF_INET, kind) as sock:
        sock.bind(('127.0.0.1', 0))
        return str(sock.getsockname()[1])


def check():
    tcp, udp = port(socket.SOCK_STREAM), port(socket.SOCK_DGRAM)
    with tempfile.TemporaryDirectory(prefix='AURA launcher ') as folder:
        base = Path(folder)
        game = base / ROOT.name
        game.mkdir()
        for src in (ROOT / '一键启动.bat', ROOT.parent / '启动评估演示.bat',
                    ROOT.parent / '启动仿真器.bat', ROOT.parent / '全部启动.bat',
                    ROOT / 'index.html', ROOT.parent / 'Simulator.html',
                    ROOT / 'assessment.html', ROOT / 'serial_imu.py'):
            (base / src.relative_to(ROOT.parent)).write_bytes(src.read_bytes())
        # Reference the installed runtime, keeping the temporary directory disposable.
        cmd = (ROOT / 'start-aura.cmd').read_bytes().replace(b'=.venv', b'=%AURA_TEST_ENV%')
        (game / 'start-aura.cmd').write_bytes(cmd)
        code = (ROOT / 'bridge.py').read_text('utf8').replace('8010', tcp).replace('8012', udp)
        code = code.replace("if __name__ == '__main__':", """
import os
def record(url):
    with open(str(os.getpid())+'.urls','a') as file:
        print(url,file=file)
    return True
webbrowser.open = record
async def stub(self):
    Path(str(os.getpid())+'.server').touch()
    for _ in range(400):
        if Path('stop').exists():return
        await asyncio.sleep(.05)
Hub.worker = stub
if __name__ == '__main__':""")
        (game / 'bridge.py').write_text(code, 'utf8')
        import os
        def launch(name):
            return subprocess.Popen(['cmd.exe','/d','/c',name],cwd=base,
                env=dict(os.environ, AURA_TEST_ENV=str(ROOT/'.venv')),
                stdout=subprocess.PIPE, stderr=subprocess.STDOUT,stdin=subprocess.DEVNULL)
        def urls():
            return sorted(url for file in game.glob('*.urls') for url in file.read_text().splitlines())
        paths=sorted('http://127.0.0.1:'+tcp+path for path in ('/','/Simulator.html','/assessment.html'))
        jobs=[launch(name) for name in (ROOT.name+'\\一键启动.bat','启动仿真器.bat','启动评估演示.bat')]
        try:
            for _ in range(160):
                if len(urls())>=3 or all(p.poll()!=None for p in jobs):break
                time.sleep(.05)
            assert urls()==paths, urls()
            jobs.append(launch('全部启动.bat'))
            assert jobs[-1].wait(timeout=10)==0
            assert urls()==sorted(paths*2),urls()
            assert len(list(game.glob('*.server')))==1
        finally:
            (game/'stop').touch()
            for job in jobs:
                print(job.communicate(timeout=8)[0].decode('utf8','replace'))
        assert all(p.returncode==0 for p in jobs)
        print('Simultaneous launch, reuse, all pages and single backend OK')


if __name__ == '__main__':
    check()
