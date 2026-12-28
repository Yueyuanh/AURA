import socket,json,time,math
s=socket.socket(socket.AF_INET,socket.SOCK_DGRAM)
while True:
    a=12*math.sin(time.monotonic())
    s.sendto(json.dumps(dict(roll=a,pitch=10*math.cos(time.monotonic()*0.73),yaw=a)).encode(),('127.0.0.1',8012))
    time.sleep(.04)
