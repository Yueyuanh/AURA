"""Cross-check the offline viewer and the twelve URDFs at deterministic poses."""
from itertools import product
from pathlib import Path
import subprocess
import json
import numpy as np
import mujoco as mj

root = Path(__file__).resolve().parent
script = """
global.window=global;
require('./wrist_description/wrist-data.js');require('./handhold/assembly.js');
let result={};
for(const [k,m] of Object.entries(AuraUWrist.models)){
 const qs=[[0,0,0],[11,-7,13],[-17,9,-15]];
 result[k]={tcp:m.tcp,joints:m.joints,points:qs.map(q=>{
   const a=WristAssembly.buildAssembly(k,q,{instanced:true}).anchors.grip;
   return [q,a.map((x,i)=>(x-(i===2?50:0))/1000)];
 })};
}
console.log(JSON.stringify(result));
"""
models = json.loads(subprocess.check_output(["node","-e",script],cwd=root.parent))
for kind, spec in models.items():
    suffix = "" if kind == "A" else "_" + kind.lower()
    for machine in [False,True]:
        filename = "aura_u_" + ("machine" if machine else "wrist") + suffix + ".urdf"
        model = mj.MjModel.from_xml_path(str(root/"urdf"/filename))
        data = mj.MjData(model)
        for q, expected in spec["points"]:
            for i,j in enumerate(spec["joints"]):
                angle = q[1]*j["factor"] if "mimic" in j else q[i]
                data.joint(j["name"]).qpos[:] = np.deg2rad(angle)
            mj.mj_forward(model,data)
            body = model.body("yaw").id
            tcp = data.xpos[body] + data.xmat[body].reshape(3,3) @ (np.array(spec["tcp"])/1000)
            offset=np.array([{"A":.299,"B":.299,"C":.299,"R":.167,"L":.167,"N":.178}[kind],0,.161 if kind=="R" else .163]) if machine else 0
            np.testing.assert_allclose(tcp,np.array(expected)+offset,atol=1e-7)
        print(filename, "FK OK")
