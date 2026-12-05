"""Bench envelope and forward-kinematics check. Requires numpy and mujoco."""
from itertools import product
from pathlib import Path
from xml.etree import ElementTree as ET

import mujoco as mj
import numpy as np

urdf = Path(__file__).parent / "urdf/aura_u_wrist.urdf"
robot = ET.parse(urdf).getroot()
model = mj.MjModel.from_xml_path(str(urdf.resolve()))
model.opt.disableflags |= mj.mjtDisableBit.mjDSBL_FILTERPARENT
data = mj.MjData(model)
movable = robot.findall("./joint[@type='revolute']")
assert [j.get("name") for j in movable] == [model.joint(i).name for i in range(3)]
tcp = np.fromstring(robot.find("./joint[@name='tool_center']/origin").get("xyz"), sep=" ")
body = model.body("yaw").id
angles = [np.linspace(*model.jnt_range[i], 9) for i in range(3)]
max_torque = np.zeros(3)
minimum = np.inf
count = 0
for q in product(*angles):
    data.qpos[:] = q
    mj.mj_forward(model, data)
    for contact in data.contact:
        minimum = min(minimum, contact.dist)
        if contact.dist < -1e-5:
            raise ValueError((np.rad2deg(q), model.geom(contact.geom1).name,
                              model.geom(contact.geom2).name, contact.dist))
    point = data.xpos[body] + data.xmat[body].reshape(3, 3) @ tcp
    jac = np.zeros((3, 3))
    mj.mj_jac(model, data, jac, None, point, body)
    max_torque = np.maximum(max_torque, np.abs(data.qfrc_bias) + 10*np.linalg.norm(jac, axis=0))
    count += 1
data.qpos[:] = 0
mj.mj_forward(model, data)
neutral = data.xpos[body] + data.xmat[body].reshape(3, 3) @ tcp
np.testing.assert_allclose(neutral, [-.045, 0, .1366], atol=1e-7)
print(f"{count} poses, no exterior penetration over 0.01 mm; neutral TCP m: {neutral}")
print("10 N at TCP in worst direction per axis + gravity, N m:", max_torque.round(3))


machine_path = urdf.with_name("aura_u_machine.urdf")
machine = mj.MjModel.from_xml_path(str(machine_path.resolve()))
assert [machine.joint(i).name for i in range(machine.njnt)] == [
    "arm_yaw", "elbow_pitch", "arm_linear", "wrist_roll", "wrist_pitch", "wrist_yaw"
]
machine_data = mj.MjData(machine)
machine_data.qpos[2] = 0.18
mj.mj_forward(machine, machine_data)
wrist_body = machine.body("yaw").id
tool = machine_data.xpos[wrist_body] + machine_data.xmat[wrist_body].reshape(3, 3) @ tcp
np.testing.assert_allclose(tool, [.434, 0, .2996], atol=1e-7)
print("Six-axis horizontal reach, elbow gravity torque (N m):", round(machine_data.qfrc_bias[1], 3))
