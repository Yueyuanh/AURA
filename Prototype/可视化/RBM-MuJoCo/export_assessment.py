"""Bake the existing RBM seated MS-Human-700 geometry and joint poses for the assessment viewer.
Run in RBM-MuJoCo using the same uv environment as demo.py. No dynamics or clinical inference.
"""
from pathlib import Path
import gzip, json, struct, base64, html
import numpy as np
import mujoco as mj
from demo import HUMAN_ARM, SCENE

dest = Path(__file__).resolve().parents[2] / "GameDemo/AURA_Motion_Islands"
m = mj.MjModel.from_xml_path(str(SCENE))
d = mj.MjData(m)
arm = [m.joint(k).qposadr.item() for k in HUMAN_ARM]
deps = [(m.jnt_qposadr[m.eq_obj1id[j]],m.jnt_qposadr[m.eq_obj2id[j]],m.eq_data[j,:5])
        for j in range(m.neq) if m.eq_type[j] == mj.mjtEq.mjEQ_JOINT]
# Elevation plane, elevation, humeral rotation, elbow, forearm, wrist deviation and flexion in radians.
# Finger-to-landmark endpoints were fitted to the model's own knee, ear, lumbar and nose positions.
knee=np.array([2.027,.634,1.096,.103,1.253,.112,.016])
ear=np.array([.107,1.559,-.785,2.2,-1.251,.007,.503])
back=np.array([-.744,1.243,1.367,1.666,1.091,-.16,-.453])
nose=np.array([1.204,.976,.4321,2.2,.00312,-.13668,.04473])
lap=np.array([1.479,.086,.212,.663,.964,-.087,-.305])
def blend(a,b,w):
    return a+(b-a)*w

def motion(i,t):
    a=np.array([.15,.12,.02,1.55,0.,0.,0.])
    tau=2*np.pi
    w=(1-np.cos(tau*t))/2
    close=(1-np.cos(np.pi*min(1,t*1.35)))/2
    if i in (0,1,17):
        a[4]=-.95 if i!=1 else .45
        if i==1: a[:4]=[.32,.46,.24,1.28]
    elif i<=10:
        # Smooth transition through an anterior waypoint, away from the chest.
        f=close if i<=7 else 1-close
        mid=np.array([1.12,1.03,.1,1.06,-.05,0.,0.])
        a=blend(blend(knee,mid,f),blend(mid,ear,f),f)
    elif i==11:
        mid=np.array([-.25,.58,.84,.38,.72,0.,0.])
        a=blend(blend(lap,mid,close),blend(mid,back,close),close)
    elif i in (12,14,15):
        a[:5]=[.05 if i==14 else 1.53,1.52+1.43*close if i==15 else .14+1.36*close,.04,.04,1.2 if i==14 else 0]
    elif i in (13,16):
        if i==16:a[:4]=[1.45,.46,.08,.04]
        a[4]=1.12*np.sin(tau*t)
    elif i<=22:
        if i in (20,21):a[:4]=[1.24,.47,.08,.05]
        a[4]=1.32
        if i in (18,20):a[6]=-.262*min(1,w*2)
        elif i in (19,21):a[6]=-.47*np.sin(2*tau*t)
        else:
            angle=tau*np.clip((t-.12)/.76,0,1)
            r=min(1,t/.12,(1-t)/.12)
            a[5]=r*(.115+.28*np.cos(angle))
            a[6]=r*.43*np.sin(angle)
    elif i>=30:
        a=blend(lap,nose,w)
    d.qpos[:]=m.qpos0
    d.qpos[arm]=a
    def joint(k,v):
        j=m.joint(k)
        d.qpos[j.qposadr]=np.clip(v,*j.range)
    for n in range(2,6):
        angles=np.array([.08,.11,.05])
        if 23<=i<=29:
            targets={23:[1.38,1.55,1.05],24:[1.38,1.55,1.05],25:[0,1.48,1.22],
                     26:[.22,.28,.14],27:[.484,1.321,0] if n==2 else [.19,.28,.16],
                     28:[.84,1.01,.48],29:[.72,.77,.44]}
            f=1-close if i==24 else close
            angles=np.array(targets[i])*f
            if i==29:joint(str(n)+'mcp_abduction',(3.5-n)*.105*f)
        elif i>=30 and n>2:angles=[.91,1.23,.66]
        for name,v in zip(('mcp_flexion','pm_flexion','md_flexion'),angles):
            joint(str(n)+name,v)
    if 23<=i<=29:
        f=1-close if i==24 else close
        thumb={25:[0,0,.12,.16],26:[.2,-.28,.57,.22],27:[.25,-.175,.366,.048],
               28:[.065,-.02,.52,.82],29:[-.14,.13,.51,.68]}.get(i,[-.08,.16,.57,.61])
        for name,v in zip(('cmc_flexion','cmc_abduction','mp_flexion','ip_flexion'),thumb):joint(name,v*f)
    for dep,driver,terms in deps:
        d.qpos[dep]=m.qpos0[dep]+np.polynomial.polynomial.polyval(d.qpos[driver]-m.qpos0[driver],terms)
    mj.mj_kinematics(m,d)

def export():
    motion(0,0)
    body_ids=set()

    parts=[]
    blob=bytearray()
    # Preserve the mesh-local correction applied by the MJCF compiler.
    for g in range(m.ngeom):
        b=int(m.geom_bodyid[g])
        if not 0<b<m.body('patient_chair').id or m.geom_type[g]!=mj.mjtGeom.mjGEOM_MESH or m.geom_group[g]!=0:continue
        k=m.geom_dataid[g]
        v,n=m.mesh_vertadr[k],m.mesh_vertnum[k]
        f,h=m.mesh_faceadr[k],m.mesh_facenum[k]
        mat=np.empty(9)
        mj.mju_quat2Mat(mat,m.geom_quat[g])
        vertices=m.mesh_vert[v:v+n]@mat.reshape(3,3).T+m.geom_pos[g]
        assert n<65536
        parts.append([b,int(n),int(h)])
        body_ids.add(b)
        blob.extend(vertices.astype('<f4').tobytes())
        blob.extend(m.mesh_face[f:f+h].astype('<u2').tobytes())
        blob.extend(bytes(-len(blob)%4))
    ids=sorted(body_ids)
    moving=[b for b in ids if 34<=b<=67]
    def transforms(bs):
        return np.c_[d.xpos[bs],d.xquat[bs][:,[1,2,3,0]]].astype('<f4').tobytes()
    blob.extend(transforms(ids))
    clips={}
    frames=49
    for i in range(33):
        key=2 if 2<=i<=7 else 8 if 8<=i<=10 else 30 if i>=30 else 0 if i==17 else i
        if key not in clips:
            clips[key]=len(blob)
            for t in np.linspace(0,1,frames):
                motion(key,t)
                blob.extend(transforms(moving))
        clips[i]=clips[key]
    info=json.dumps(dict(parts=parts,ids=ids,moving=moving,clips=clips,frames=frames),separators=(',',':')).encode()
    info+=b' '*(-len(info)%4)
    packed=gzip.compress(struct.pack('<I',len(info))+info+blob,compresslevel=6,mtime=0)
    # Existing AURA services already serve assessment.html. Keep its assets portable.
    template=(dest/'assessment.template.html').read_text('utf8')
    license_text=(Path(__file__).resolve().parent.parent/'MS-Human-700/LICENSE').read_text('utf8')
    template=template.replace('{{HUMAN_LICENSE}}',html.escape(license_text))
    template=template.replace('{{HUMAN_VIEWER}}',(dest/'human.js').read_text('utf8'))
    template=template.replace('{{HUMAN_GZIP}}',base64.b64encode(packed).decode('ascii'))
    (dest/'assessment.html').write_bytes(template.encode('utf8'))
    print(len(parts),len(ids),len(packed),dest)

if __name__=='__main__':
    export()
