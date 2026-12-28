// HiPNUC binary layout from pikachu_v01/imu/parsers/hipnuc_serial_parser.py
function crc16(bytes) {
  let crc = 0
  for (let i=0; i<bytes.length; i++) {
    if (i===4 || i===5) continue
    crc ^= bytes[i]<<8
    for (let k=0;k<8;k++) crc = ((crc<<1) ^ (crc&32768 ? 0x1021 : 0)) & 65535
  }
  return crc
}

function decode(v) {
  const id=v.getUint8(0)
  const triple=(at,get,scale=1)=>[0,1,2].map(i=>v[get](at+i*(get==='getInt16'?2:4),true)*scale)
  const f=at=>triple(at,'getFloat32')
  const s=(at,k)=>triple(at,'getInt16',k)
  const ms=at=>v.getUint32(at,true)
  let data
  if (id===0x91 && v.byteLength>=76)
    data=[ms(8),...f(48),...f(24),...f(12)]
  if (id===0x92 && v.byteLength>=48)
    data=[null,...triple(28,'getInt32',.001),...s(10,.18/Math.PI),...s(16,.0048828/9.80665)]
  if (id===0x81 && v.byteLength>=94)
    data=[ms(90),v.getInt16(42,true)/100,v.getInt16(44,true)/100,v.getUint16(46,true)/100,
      ...s(12,.18/Math.PI),...s(18,.0048828/9.80665)]
  if(data && data.slice(1).every(Number.isFinite)) return ['HI'+id.toString(16),...data]
}

class Parser {
  buffer=new Uint8Array()
  errors=0
  push(chunk,emit) {
    const b=new Uint8Array(this.buffer.length+chunk.length)
    b.set(this.buffer)
    b.set(chunk,this.buffer.length)
    let i=0
    while(i+6<=b.length) {
      if(b[i]!==90 || b[i+1]!==165) { i++; continue }
      const n=b[i+2]+256*b[i+3]
      if(!n || n>4096) { this.errors++; i++; continue }
      const end=i+6+n
      if(end>b.length) break
      if(crc16(b.subarray(i,end))!==b[i+4]+256*b[i+5]) { this.errors++; i++; continue }
      const row=decode(new DataView(b.buffer,i+6,n))
      if(row) emit(row)
      else this.errors++
      i=end
    }
    this.buffer=b.slice(i)
  }
}
if(typeof module!=='undefined') module.exports={Parser,crc16}
