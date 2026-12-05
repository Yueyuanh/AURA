
"""Seated right-hand grasp playback using MuJoCo forward kinematics."""

from argparse import ArgumentParser
from dataclasses import dataclass
import time

import mujoco as mj
import numpy as np
from scipy.optimize import least_squares

from build_scene import DEVICE_JOINTS, DEVICE_SCALE, HERE, SCENE, build

RING_X = -.015 * DEVICE_SCALE
RING_RADIUS = .069 * DEVICE_SCALE

HUMAN_ARM = (
    "elv_angle_r", "shoulder_elv_r", "shoulder_rot_r", "elbow_flexion_r",
    "pro_sup_r", "deviation_r", "flexion_r",
)
MODES = ("elbow", "planar", "compound")
MODE_NAMES = {"elbow": "Elbow flexion", "planar": "Planar reach", "compound": "Compound motion"}
PERIOD = 5.0


def elbow_on_cushion(model, data):
    elbow = data.site("patient_elbow").xpos
    origin = data.site("rbm_elbow_support").xpos
    axis = data.body("rbm_yaw_frame").xmat.reshape(3,3)[:,0]
    ray_start = elbow + [0,0,.10]
    hit = mj.mj_rayMesh(model,data,model.geom("part_9").id,ray_start,np.array([0.,0.,-1.]))
    return (elbow-origin) @ axis, hit-.10 if hit>=0 else np.inf


@dataclass
class Clip:
    qpos: np.ndarray
    grip_errors: np.ndarray


def device_pose(mode, phase):
    """Small reaching exercises fitted to this particular seated model."""
    wave = np.sin(phase)
    if mode == "elbow":
        return [np.deg2rad(13+9*wave),0,.049,0,np.deg2rad(6+4*wave),0]
    if mode == "planar":
        reach = (1-np.cos(phase))/2
        return [0,np.deg2rad(8*wave+22*reach),.100*reach,0,0,np.deg2rad(-8*wave)]
    return [np.deg2rad(12+8*wave),np.deg2rad(12*np.cos(phase)),.065+.040*wave,
            np.deg2rad(8*np.cos(phase)),np.deg2rad(8+7*wave),np.deg2rad(6*np.sin(phase))]


class ForearmClearance:
    """Check bone surfaces against the roll ring, rails, and wrist brackets."""

    def __init__(self, model):
        self.model = model
        self.sections = []
        self.bones = [model.geom(n).id for n in ("radius","ulna","humerus")]
        for bone in self.bones[:2]:
            mesh = model.geom_dataid[bone]
            first = model.mesh_vertadr[mesh]
            vertices = model.mesh_vert[first:first+model.mesh_vertnum[mesh]]
            start = model.mesh_faceadr[mesh]
            faces = model.mesh_face[start:start+model.mesh_facenum[mesh]]
            pairs = faces[:,[0,1,1,2,2,0]].reshape(-1,2)
            edges = np.unique(np.sort(pairs,axis=1),axis=0)
            self.sections.append((bone,vertices,edges))
        parts = [*range(10,22),*range(23,30),33,34,39,40]
        self.hardware = [model.geom(f"part_{i}").id for i in parts]
        self.hardware.append(model.geom("pad_mount").id)

    def minimum(self, data):
        ring = data.body("rbm_roll_frame")
        basis = ring.xmat.reshape(3,3)
        clearance = min(mj.mj_geomDistance(self.model,data,g,h,.10,None)
                        for g in self.bones for h in self.hardware)
        # Section the actual bone mesh. A convex collision hull would fill the ring hole.
        for bone,vertices,edges in self.sections:
            world = vertices @ data.geom_xmat[bone].reshape(3,3).T + data.geom_xpos[bone]
            local = (world-ring.xpos) @ basis
            for plane in (RING_X-.005,RING_X,RING_X+.005):
                x = local[:,0]-plane
                a,b = edges[x[edges[:,0]]*x[edges[:,1]]<0].T
                if a.size:
                    weight = (x[a]/(x[a]-x[b]))[:,None]
                    section = local[a,1:]+weight*(local[b,1:]-local[a,1:])
                    clearance = min(clearance,RING_RADIUS-np.linalg.norm(section,axis=1).max())
        return clearance


class Exercise:
    def __init__(self, model):
        self.model = model
        self.data = mj.MjData(model)
        mj.mj_forward(model,self.data)
        center = self.data.site("rbm_elbow_support").xpos
        hit = mj.mj_rayMesh(model,self.data,model.geom("part_9").id,
                            center+[0,0,.10],np.array([0.,0.,-1.]))
        if hit<0:
            raise ValueError("Elbow support reference lies outside the cushion mesh.")
        self.cushion_height = .10-hit
        self.device = np.array([model.joint(name).qposadr.item() for name in DEVICE_JOINTS])
        self.arm = np.array([model.joint(name).qposadr.item() for name in HUMAN_ARM])
        self.lower,self.upper = np.array([model.joint(name).range for name in HUMAN_ARM]).T
        self.dependencies = []
        for index in range(model.neq):
            if model.eq_type[index]==mj.mjtEq.mjEQ_JOINT:
                primary, driver = model.eq_obj1id[index],model.eq_obj2id[index]
                self.dependencies.append((model.jnt_qposadr[primary],model.jnt_qposadr[driver],
                                          model.eq_data[index,:5].copy()))
        self.rest = model.qpos0.copy()
        self.rest[self.arm] = [.15,.37,.28,1.5,.55,0,-.08]
        for name,angle in {
            "cmc_flexion":-.15,"cmc_abduction":.22,"mp_flexion":.30,"ip_flexion":.55,
            "2mcp_flexion":.69,"3mcp_flexion":.78,"4mcp_flexion":.83,"5mcp_flexion":.85,
            "2pm_flexion":.84,"3pm_flexion":.91,"4pm_flexion":.95,"5pm_flexion":.91,
            "2md_flexion":.26,"3md_flexion":.30,"4md_flexion":.32,"5md_flexion":.33,
        }.items():
            self.rest[model.joint(name).qposadr.item()] = angle



    def fit_fingers(self, grip):
        data = self.data
        for digit,segment,axes in [
            *((str(i),str(i)+"distph",[str(i)+j for j in ("mcp_flexion","pm_flexion","md_flexion")]) for i in range(2,6)),
            ("thumb","distal_thumb",["cmc_flexion","cmc_abduction","mp_flexion","ip_flexion"]),
        ]:
            indices = [self.model.joint(n).qposadr.item() for n in axes]
            lower,upper = np.array([self.model.joint(n).range for n in axes]).T
            start = data.qpos[indices].copy()
            fingertip = data.geom(segment+"_skin_r")
            frame = grip.xmat.reshape(3,3).copy()
            origin = grip.xpos.copy()
            def contact(angles):
                data.qpos[indices] = angles
                mj.mj_kinematics(self.model,data)
                x,y,z = (fingertip.xpos-origin) @ frame
                radius = np.hypot(x,y)
                # Distal finger pads wrap around the sleeve; the thumb opposes them.
                reach = max(0,abs(z)-.036*DEVICE_SCALE)
                side = max(0,-x) if digit!="thumb" else max(0,x-.006)
                return np.r_[radius-(.016*DEVICE_SCALE+.006),reach,.3*side,.002*(angles-self.rest[indices])]
            result = least_squares(contact,start,bounds=(lower,upper),max_nfev=12)
            data.qpos[indices] = result.x
        mj.mj_kinematics(self.model,data)

    def apply_arm(self, arm_pose):
        q = self.data.qpos
        q[self.arm] = arm_pose
        for dependent,driver,terms in self.dependencies:
            q[dependent] = (self.model.qpos0[dependent] +
                    np.polynomial.polynomial.polyval(q[driver]-self.model.qpos0[driver],terms))
        mj.mj_kinematics(self.model,self.data)

    def solve(self, device, prior, mode):
        data = self.data
        data.qpos[self.device] = device
        hand = data.site("patient_grasp")
        wrist = data.site("patient_wrist")
        elbow = data.site("patient_elbow")
        grip = data.site("rbm_grip")
        roll = data.body("rbm_roll_frame")
        self.apply_arm(prior)
        target = grip.xpos.copy()
        directions = grip.xmat.reshape(3,3).copy()
        from_wrist = .077*directions[:,0]
        side = -.030*directions[:,1]
        wrist_target = target-from_wrist-side
        ring_entry = roll.xpos + roll.xmat.reshape(3,3) @ [RING_X,0,-.008*DEVICE_SCALE]
        ring_basis = roll.xmat.reshape(3,3).copy()
        elbow_target = data.site("rbm_elbow_support").xpos.copy() + [0,0,.017+self.cushion_height]
        guide = data.body("rbm_yaw_frame").xmat.reshape(3,3)[:,0].copy()

        def pad_travel():
            # The elbow can travel along the trough, with room at both rounded ends.
            return np.clip((elbow.xpos-elbow_target) @ guide,-.045,.050)

        def residual(arm_pose):
            self.apply_arm(arm_pose)
            basis = hand.xmat.reshape(3,3)
            forearm = (wrist.xpos-elbow.xpos) @ ring_basis
            proximal = (elbow.xpos-ring_entry) @ ring_basis
            crossing = proximal[1:] - proximal[0]*forearm[1:]/max(.03,forearm[0])
            wrist_pitch = []
            track_pitch = mode in ("elbow","compound")
            if track_pitch:
                palm = (hand.xpos-wrist.xpos) @ ring_basis
                angle = np.arctan2(palm[2],palm[0])-np.arctan2(forearm[2],forearm[0])
                wrist_pitch = [1.3*(angle-device[4])]
            return np.concatenate((
                wrist_pitch,
                (hand.xpos-target)*(15 if track_pitch else 8),
                (wrist.xpos-wrist_target)*.80,
                (elbow.xpos-elbow_target-pad_travel()*guide)*(9 if track_pitch else 6),
                [12*min(0.,elbow.xpos[2]-elbow_target[2]+.003)],
                crossing*(6 if track_pitch else 4),
                (basis[:,2]-directions[:,1])*.029,
                (basis @ np.array([.91,-.41,0])-directions[:,2])*.095,
                (arm_pose-prior)*.015,
            ))

        fit = least_squares(residual,np.clip(prior,self.lower,self.upper),
                            bounds=(self.lower,self.upper), max_nfev=27, ftol=1e-6,
                            xtol=1e-6, gtol=1e-6)
        prior = fit.x
        self.apply_arm(prior)
        self.fit_fingers(grip)
        return data.qpos.copy(),np.linalg.norm(hand.xpos-target)

    def clip(self, mode, frames=120):
        self.data.qpos[:] = self.rest
        prior = self.rest[self.arm].copy()
        if mode in ("elbow","compound"):
            prior[HUMAN_ARM.index("pro_sup_r")] = -1.
        poses,errors = [],[]
        for index in range(frames+1):
            pose,error = self.solve(device_pose(mode,index/frames*2*np.pi),prior,mode)
            prior = pose[self.arm]
            poses.append(pose)
            errors.append(error)
        return Clip(np.array(poses),np.array(errors))


def load_clips(model,modes):
    exercise = Exercise(model)
    clips = {mode:exercise.clip(mode) for mode in modes}
    for mode,clip in clips.items():
        print(f"{mode}: grasp RMS={np.sqrt(np.mean(clip.grip_errors**2))*1000:.1f} mm, "
              f"peak={np.max(clip.grip_errors)*1000:.1f} mm", flush=True)
    return clips


def set_pose(model,data,clip,phase):
    phase = (phase % 1)*(len(clip.qpos)-1)
    index = int(phase)
    weight = phase-index
    data.qpos[:] = (1-weight)*clip.qpos[index]+weight*clip.qpos[index+1]
    data.qvel[:] = 0
    mj.mj_forward(model,data)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--mode",choices=MODES,default="compound")
    parser.add_argument("--view",choices=("check","native","web","preview"),default="web")
    parser.add_argument("--port",type=int,default=8097)
    args = parser.parse_args()
    if not SCENE.exists():
        build()
    model = mj.MjModel.from_xml_path(str(SCENE))
    print(f"MuJoCo {mj.__version__} | {model.nbody} bodies | {model.njnt} joints | "
          f"{model.nu} muscle actuators | {model.ntendon} tendons",flush=True)
    clips = load_clips(model,MODES if args.view in ("check","web") else (args.mode,))
    if args.view=="check":
        data = mj.MjData(model)
        clearance = ForearmClearance(model)
        for mode,clip in clips.items():
            if not np.isfinite(clip.qpos).all() or clip.grip_errors.max()>.012:
                raise SystemExit("Grasp tracking outside the 12 mm demonstration tolerance.")
            ring_offsets = []
            elbow_distances = []
            wrist_angles = []
            gaps = []
            for phase in np.linspace(0,1,120,endpoint=False):
                set_pose(model,data,clip,phase)
                gaps.append(clearance.minimum(data))
                ring = data.body("rbm_roll_frame")
                basis = ring.xmat.reshape(3,3)
                near = (data.site("patient_elbow").xpos-ring.xpos) @ basis
                far = (data.site("patient_wrist").xpos-ring.xpos) @ basis
                if mode in ("elbow","compound"):
                    forearm = far-near
                    palm = (data.site("patient_grasp").xpos-data.site("patient_wrist").xpos) @ basis
                    wrist_angles.append(np.rad2deg(np.arctan2(palm[2],palm[0])
                                                   -np.arctan2(forearm[2],forearm[0])))
                fraction = (RING_X-near[0])/(far[0]-near[0])
                if not 0 < fraction < 1:
                    raise SystemExit("Forearm does not cross the roll ring plane.")
                point = near+fraction*(far-near)
                ring_offsets.append(np.linalg.norm(point[1:]))
                _,height = elbow_on_cushion(model,data)
                elbow_distances.append(height)
                if not 0<height<.035:
                    raise SystemExit("Elbow landmark outside the supported cushion surface.")
            print(f"Ring centerline offset max {max(ring_offsets)*1000:.1f} mm; "
                  f"elbow landmark to support {min(elbow_distances)*1000:.0f}–{max(elbow_distances)*1000:.0f} mm")
            if max(ring_offsets)>RING_RADIUS:
                raise SystemExit("Forearm centerline outside ring.")
            print(f"Minimum sampled arm bone clearance to ring and brackets: {min(gaps)*1000:.1f} mm")
            if min(gaps)<=0:
                raise SystemExit("Arm intersects checked device geometry.")
            if wrist_angles:
                print(f"{mode}: hand pitch relative to forearm {min(wrist_angles):.1f} to {max(wrist_angles):.1f} degrees")
                if min(wrist_angles)<=0:
                    raise SystemExit("Palm pitches downward during the exercise.")
    elif args.view=="native":
        native(model,clips[args.mode])
    elif args.view=="preview":
        preview(model,clips[args.mode])
    else:
        web(model,clips,args.mode,args.port)


def native(model,clip):
    import mujoco.viewer
    data = mj.MjData(model)
    set_pose(model,data,clip,0)
    with mujoco.viewer.launch_passive(model,data) as viewer:
        viewer.cam.type = mj.mjtCamera.mjCAMERA_FIXED
        viewer.cam.fixedcamid = model.camera("whole_scene").id
        began = time.monotonic()
        while viewer.is_running():
            start = time.monotonic()
            with viewer.lock():
                set_pose(model,data,clip,(start-began)/PERIOD)
            viewer.sync()
            time.sleep(max(0,1/45-(time.monotonic()-start)))


def preview(model,clip):
    from PIL import Image
    data = mj.MjData(model)
    set_pose(model,data,clip,.07)
    with mj.Renderer(model,height=900,width=1440) as renderer:
        renderer.update_scene(data,camera="whole_scene")
        Image.fromarray(renderer.render()).save(HERE / "preview.png")



def web(model,clips,default_mode,port):
    import viser
    from mjviser import ViserMujocoScene

    data = mj.MjData(model)
    set_pose(model,data,clips[default_mode],0)
    server = viser.ViserServer(host="127.0.0.1",port=port,label="RBM · MS-Human-700")
    class MuscleScene(ViserMujocoScene):
        def _update_decor_from_mjvscene(self, mj_data, scene_offset):
            # Tendon paths have a persistent line buffer, independent of the
            # changing number of cylinders MuJoCo emits at wrapping surfaces.
            visible = self.show_tendons
            self.show_tendons = False
            try:
                super()._update_decor_from_mjvscene(mj_data, scene_offset)
            finally:
                self.show_tendons = visible

    scene = MuscleScene(server,model,num_envs=1)
    scene.geom_groups_visible[1] = False
    assessment,rehab,resistance = "评估 · 患者主动","康复 · 设备带动","阻抗恢复 · 患者抗阻"
    with server.gui.add_folder("康复设备运动演示"):
        process = server.gui.add_dropdown("训练过程",(assessment,rehab,resistance),initial_value=rehab)
        mode = server.gui.add_dropdown("运动模式",("肘部屈伸","平面伸够","复合运动"),
                                      initial_value=("肘部屈伸","平面伸够","复合运动")[MODES.index(default_mode)])
        running = server.gui.add_checkbox("播放",True)
        speed = server.gui.add_slider("播放速度",min=.25,max=1.5,step=.25,initial_value=1)
        scrub = server.gui.add_slider("相位（暂停后拖动）",min=0,max=1,step=.01,initial_value=0)
        view = server.gui.add_dropdown("观察视角",("全景","手部特写"),initial_value="全景")
        drive = server.gui.add_slider("模拟患者沿轨迹推力 N",min=-15,max=15,step=.5,initial_value=0)
        damping = server.gui.add_slider("设备黏性阻尼 N·s/m",min=5,max=100,step=1,initial_value=35)
        assist = server.gui.add_slider("设备助力分担 %",min=0,max=100,step=5,initial_value=80)
        feedback = server.gui.add_markdown("")
    from muscle_forces import MuscleForces, muscle_label
    exercise = Exercise(model)
    force_model = MuscleForces(model,exercise)
    clearance_check = ForearmClearance(model)
    scene._mjv_scene = mj.MjvScene(model,maxgeom=12000)
    manual = server.gui.add_checkbox("滑块控制设备",False)
    labels = ("肘部俯仰 °","臂部回转 °","滑台伸出 mm","前臂滚转 °","腕部俯仰 °（正值上偏）","腕部偏航 °")
    scales = np.array([180/np.pi,180/np.pi,1000,180/np.pi,180/np.pi,180/np.pi])
    ranges = [(0,40),(-25,25),(0,135),(-30,30),(-30,30),(-25,25)]
    with server.gui.add_folder("设备关节"):
        sliders = [server.gui.add_slider(name,min=lo,max=hi,step=1,initial_value=0,disabled=True)
                   for name,(lo,hi) in zip(labels,ranges)]
        fit_status = server.gui.add_markdown("")
    with server.gui.add_folder("右上肢肌肉"):
        coloring = server.gui.add_checkbox("按估算拉力着色",True)
        load = server.gui.add_slider("握点向下外载 N",min=0,max=15,step=1,initial_value=0)
        server.gui.add_markdown("🔵 0 N · 青 5 N · 🟡 20 N · 🟠 60 N · 🔴 120 N · 深红 ≥400 N。灰色为未估算路径。")
        server.gui.add_markdown("肌力按重力、外载、握点阻力与助力分担准静态估算。肘托反力设为零，长度变化相对本模式起点。")
        panel = server.gui.add_markdown("")
    baselines = {}
    arc_lengths = {}
    for key,clip in clips.items():
        set_pose(model,data,clip,0)
        baselines[key] = data.actuator_length.copy()
        points = []
        for pose in clip.qpos:
            data.qpos[:] = pose
            mj.mj_kinematics(model,data)
            points.append(data.site("rbm_grip").xpos.copy())
        arc_lengths[key] = np.r_[0,np.cumsum(np.linalg.norm(np.diff(points,axis=0),axis=1))]
    set_pose(model,data,clips[default_mode],0)
    scene.create_visualization_gui()
    # Each tendon owns fixed segment slots. Unused slots collapse onto their
    # first endpoint as wrapping changes, keeping point and color indices stable.
    counts = np.maximum(0,2*model.tendon_num-1)
    owners = np.repeat(np.arange(model.ntendon),counts)
    slots = np.arange(len(owners))-np.repeat(np.cumsum(counts)-counts,counts)
    lines = None

    def update_paths():
        nonlocal lines
        if not scene.show_tendons:
            if lines is not None:
                lines.visible = False
            return
        xyz = data.wrap_xpos.reshape(-1,3)
        count = data.ten_wrapnum[owners]
        start = data.ten_wrapadr[owners]+np.minimum(slots,np.maximum(0,count-1))
        valid = (slots+1<count) & (scene._mjv_option.tendongroup[model.tendon_group[owners]]!=0)
        end = start + valid
        wrap = data.wrap_obj.reshape(-1)
        end = np.where((wrap[start]==-2)|(wrap[end]==-2),start,end)
        points = xyz[np.stack((start,end),axis=1)].astype(np.float32)
        colors = (model.tendon_rgba[owners,:3]*255).astype(np.uint8)
        colors = np.repeat(colors[:,None,:],2,axis=1)
        if lines is None:
            lines = server.scene.add_line_segments("/muscle_paths",points,colors,thickness=.003)
        else:
            lines.points = points
            if not np.array_equal(lines.colors,colors):
                lines.colors = colors
            lines.visible = True

    def place_camera(client):
        if view.value=="手部特写":
            client.camera.position = (.90,-1.33,1.32)
            client.camera.look_at = (.46,-.22,.93)
        else:
            client.camera.position = (-.48,-2.55,1.50)
            client.camera.look_at = (.48,-.14,.76)
        client.camera.up_direction = (0,0,1)
        client.camera.fov = np.deg2rad(50)

    @server.on_client_connect
    def configure(client):
        place_camera(client)

    @view.on_update
    def change_view(_event):
        for client in server.get_clients().values():
            place_camera(client)

    keys = dict(zip(mode.options,MODES))
    active = mode.value
    phase = 0.0
    prior = time.monotonic()
    last_input = None
    last_control = None
    last_color = None
    last_estimate = -1.0
    path_speed = 0.
    grip_velocity = np.zeros(3)
    previous_grip = None
    last_motion = None
    active_axes = {"elbow":{0,3,4,5},"planar":{1,2,5},"compound":set(range(6))}
    print(f"Browser preview: http://127.0.0.1:{port}",flush=True)
    try:
        while True:
            now = time.monotonic()
            if mode.value!=active:
                active = mode.value
                phase = 0
                scrub.value = 0
            key = keys[active]
            stage = process.value
            driven = stage==rehab
            control = (key,manual.value,stage)
            reset_motion = control!=last_control or last_motion!=running.value
            dt = min(max(now-prior,.0001),.15)
            last_motion = running.value
            if reset_motion:
                path_speed = 0.
                previous_grip = None
                grip_velocity[:] = 0
            if control!=last_control:
                if last_control is not None and last_control[2]!=stage:
                    drive.value = 0
                drive.disabled = driven or manual.value
                damping.disabled = stage!=resistance
                assist.disabled = not driven
                if manual.value:
                    set_pose(model,data,clips[key],phase)
                    exercise.data.qpos[:] = data.qpos
                for j,slider in enumerate(sliders):
                    slider.disabled = not manual.value or j not in active_axes[key]
                    slider.value = int(round(data.qpos[exercise.device[j]]*scales[j]))
                last_input = None
                last_control = control
                running.disabled = scrub.disabled = manual.value
                speed.disabled = manual.value or not driven
                fit_status.content = ""
            if manual.value:
                requested = tuple(slider.value for slider in sliders)
                if requested!=last_input:
                    exercise.data.qpos[:] = data.qpos
                    pose,error = exercise.solve(np.array(requested)/scales,data.qpos[exercise.arm].copy(),key)
                    offset,height = elbow_on_cushion(model,exercise.data)
                    ring = exercise.data.body("rbm_roll_frame")
                    basis = ring.xmat.reshape(3,3)
                    near = (exercise.data.site("patient_elbow").xpos-ring.xpos)@basis
                    far = (exercise.data.site("patient_wrist").xpos-ring.xpos)@basis
                    fraction = (RING_X-near[0])/max(.001,far[0]-near[0])
                    clearance = np.linalg.norm((near+fraction*(far-near))[1:])
                    if (error<.012 and -.045<=offset<=.050 and 0<height<.035 and 0<fraction<1
                            and clearance<RING_RADIUS and clearance_check.minimum(exercise.data)>.001):
                        data.qpos[:] = pose
                        data.qvel[:] = 0
                        mj.mj_forward(model,data)
                        fit_status.content = f"手握点误差 {error*1000:.1f} mm"
                    else:
                        for j,slider in enumerate(sliders):
                            slider.value = int(round(data.qpos[exercise.device[j]]*scales[j]))
                        fit_status.content = "目标超出握持范围或前臂过于靠近设备，已保留上一个姿势。"
                    last_input = tuple(slider.value for slider in sliders)
            elif running.value:
                if driven:
                    phase = (phase+dt*speed.value/PERIOD)%1
                else:
                    # One-dimensional admittance along the grip path; equivalent mass 3 kg.
                    # Integrate m dv/dt = F - b v exactly over the display interval.
                    b = damping.value if stage==resistance else 3.
                    # A simulated patient tapers the applied force with speed.
                    # Free movement approaches 0.25 m/s even at low resistance.
                    effective_b = b + abs(drive.value)/.25
                    terminal = drive.value/effective_b
                    decay = np.exp(-effective_b*dt/3.)
                    distance = terminal*dt+(path_speed-terminal)*(1-decay)*3./effective_b
                    path_speed = terminal+(path_speed-terminal)*decay
                    arc = arc_lengths[key]
                    grid = np.linspace(0,1,len(arc))
                    phase = np.interp((np.interp(phase,grid,arc)+distance)%arc[-1],arc,grid)
                if abs(scrub.value-phase)>.02:
                    scrub.value = round(phase,2)
            else:
                phase = scrub.value
            prior = now
            if not manual.value:
                set_pose(model,data,clips[key],phase)
            grip = data.site("rbm_grip").xpos.copy()
            if previous_grip is not None and (running.value or manual.value):
                alpha = -np.expm1(-dt/.09)
                grip_velocity += alpha*((grip-previous_grip)/dt-grip_velocity)
            else:
                grip_velocity[:] = 0.
            previous_grip = grip
            coefficient = damping.value if stage==resistance else (0. if driven else 3.)
            drag = -coefficient*grip_velocity
            # Along-path playback has a known scalar speed, including at tight turns.
            if not manual.value and not driven and running.value:
                arc = arc_lengths[key]
                segment = min(int(phase*(len(arc)-1)),len(arc)-2)
                dq = clips[key].qpos[segment+1]-clips[key].qpos[segment]
                jac = np.zeros((3,model.nv))
                mj.mj_jacSite(model,data,jac,None,model.site("rbm_grip").id)
                direction = jac@dq
                drag = -coefficient*path_speed*direction/max(np.linalg.norm(direction),1e-9)
            color_state = (coloring.value,load.value,key,stage,assist.value,damping.value,manual.value,running.value)
            if now-last_estimate>.15 or color_state!=last_color:
                fraction = assist.value/100 if driven else 0.
                force,residual = force_model.estimate(data,load.value,drag,fraction)
                if coloring.value:
                    force_model.paint(force)
                else:
                    model.tendon_rgba[:] = force_model.original
                if driven:
                    instruction = f"设备引导，假设设备分担 {assist.value}% 关节力矩需求。"
                elif manual.value:
                    instruction = "拖动关节滑块指定姿势；阻力由握点速度计算。"
                else:
                    instruction = "用正、负推力沿轨迹前进、后退；松到零后按阻尼减速。"
                feedback.content = (f"{instruction}\n\n握点阻力 **{np.linalg.norm(drag):.2f} N** · 阻尼 {coefficient:g} N·s/m"
                                    f"\n\n滑台伸出 {data.qpos[exercise.device[2]]*1000:.0f} mm · 肘部沿垫面位移 {elbow_on_cushion(model,data)[0]*1000:+.0f} mm")
                delta = (data.actuator_length-baselines[key])*1000
                top = np.argsort(force)[-6:][::-1]
                rows = [f"| {muscle_label(force_model.names[j])} | {force[j]:.1f} | {delta[j]:+.1f} |" for j in top]
                ranking = "| 拉力最高的肌束 | N | Δ长度 mm |\n|---|---:|---:|\n"+"\n".join(rows)+f"\n\n力矩拟合残差 {residual:.2f} N·m"
                movers = np.argsort(np.abs(delta))[-3:][::-1]
                panel.content = ranking + "\n\n长度变化最大：" + "、".join(f"{muscle_label(force_model.names[j])} {delta[j]:+.1f} mm" for j in movers)
                last_estimate,last_color = now,color_state
            with server.atomic():
                update_paths()
                scene.update_from_mjdata(data)
            time.sleep(max(0,1/35-(time.monotonic()-now)))
    except KeyboardInterrupt:
        server.stop()


if __name__=="__main__":
    main()

