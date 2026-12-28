"""Find the active Wi-Fi interface and reuse or launch the local demo server."""
import subprocess
import sys
import time
import webbrowser
from http.client import HTTPConnection, HTTPException
from ipaddress import ip_interface
from pathlib import Path

base = Path(__file__).resolve().parent
query = """
$wifi = Get-NetAdapter -Physical | Where-Object { $_.Status -eq 'Up' -and $_.MediaType -match '802[.]11' }
foreach ($card in $wifi) {
    Get-NetIPAddress -InterfaceIndex $card.ifIndex -AddressFamily IPv4 -AddressState Preferred |
        Where-Object { $_.IPAddress -notlike '169.254.*' -and !$_.SkipAsSource } |
        ForEach-Object { Write-Output ($_.IPAddress + '/' + $_.PrefixLength) }
}
"""
def ready(ip):
    conn = HTTPConnection(ip, 8088, timeout=1)
    try:
        conn.request('HEAD', '/download')
        res = conn.getresponse()
        return res.status == 200 and 'AURA_FMA_UE_Demo.html' in res.getheader('Content-Disposition', '')
    except (OSError, HTTPException):
        return False
    finally:
        conn.close()

def launch():
    print('正在检查 Wi-Fi 连接…')
    result = subprocess.check_output(['powershell.exe','-NoProfile','-Command',query],text=True)
    options = [ip_interface(v.strip()) for v in result.splitlines() if v.strip()]
    if not options:
        sys.exit('未检测到可用的 Wi-Fi 地址，请先连接 Wi-Fi。')
    addr = options[0]
    ip = str(addr.ip)
    if not ready(ip):
        child = subprocess.Popen([sys.executable,'-X','utf8','share_demo.py',str(addr)],
            cwd=base, creationflags=subprocess.CREATE_NO_WINDOW,
            stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(50):
            time.sleep(.2)
            if ready(ip):
                break
            if child.poll() is not None:
                sys.exit('分享服务启动失败，请检查网页文件和 8088 端口。')
        else:
            sys.exit('服务尚未就绪，请稍后重新双击启动。')
    url = f'http://{ip}:8088/'
    print('分享已开启，请发给同一 Wi-Fi 子网内的同学。')
    print('访问链接  '+url)
    print('连通测试  '+url+'check')
    print('下载链接  '+url+'download')
    print('关闭本窗口不会停止分享。结束时请双击「停止局域网分享.bat」。')
    webbrowser.open(url)
    if sys.stdin.isatty():
        try:
            input('按回车关闭本窗口。')
        except EOFError:
            pass

if __name__ == '__main__':
    launch()
