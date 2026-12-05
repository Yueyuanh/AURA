
"""Build the seated scene from the unmodified MS-Human-700 assets."""

from pathlib import Path
import json
import math
import os
import xml.etree.ElementTree as ET

HERE = Path(__file__).resolve().parent
SOURCE = HERE.parent / "MS-Human-700"
SCENE = HERE / "rbm_scene.xml"
DEVICE_SCALE = .75


def device_lengths(values):
    return [v * DEVICE_SCALE for v in values]
DEVICE_JOINTS = ("rbm_pitch", "rbm_yaw", "rbm_slide", "rbm_roll", "rbm_wrist_pitch", "rbm_wrist_yaw")


def element(parent, tag, **attrs):
    def format_value(value):
        if isinstance(value, (tuple, list)):
            return " ".join(format_value(item) for item in value)
        return f"{value:.8g}" if isinstance(value, float) else str(value)
    return ET.SubElement(parent, tag, {key:format_value(value) for key,value in attrs.items()})


def expand_includes(parent, directory):
    for child in list(parent):
        if child.tag == "include":
            path = directory / child.get("file")
            if not path.exists():
                path = SOURCE / child.get("file")
            included = ET.parse(path).getroot()
            expand_includes(included, path.parent)
            index = list(parent).index(child)
            parent.remove(child)
            for offset, item in enumerate(included):
                parent.insert(index+offset, item)
        else:
            expand_includes(child, directory)


def build():
    root = ET.parse(SOURCE / "MS-Human-700-Manipulation.xml").getroot()
    expand_includes(root, SOURCE)
    root.set("model", "RBM_seated_rehabilitation")
    # The source keyframe includes the water bottle, which is replaced by the device.
    root.remove(root.find("keyframe"))
    for asset in root.findall("asset"):
        for node in list(asset):
            file = node.get("file")
            if file:
                node.set("file", Path(os.path.relpath(SOURCE / file, HERE)).as_posix())
    world = root.find("worldbody")
    for old in list(world):
        if old.get("name") not in {"pelvis", "floor"}:
            world.remove(old)
    person = world.find("body[@name='pelvis']")
    person.set("pos", "0 0 0.58")
    for side in ("r", "l"):
        person.find(f"body[@name='femur_{side}']").set("quat", "0.707107 0 0 0.707107")
        person.find(f".//body[@name='tibia_{side}']").set("quat", "0.707107 0 0 -0.707107")
    for light in person.findall("light"):
        person.remove(light)
    element(person.find(".//body[@name='capitate']"), "site", name="patient_grasp",
            pos=(0,-0.079,-0.030), size=0.007, rgba="1 .6 .1 1", group=4)
    element(person.find(".//body[@name='proximal_row']"), "site", name="patient_wrist",
            pos=(0,0,0), size=0.004, group=4)
    element(person.find(".//body[@name='ulna_r']"), "site", name="patient_elbow",
            pos=(0,0,0), size=0.004, group=4)
    for geom in person.iter("geom"):
        if geom.get("class") == "skin":
            geom.set("contype","0")
            geom.set("conaffinity","0")
    floor = world.find("geom")
    floor.set("size","3 3 .1")
    for material in root.findall("asset/material[@name='grid_vis']"):
        material.set("reflectance","0")
    visual = root.find("visual")
    visual.find("global").attrib.update(offwidth="1440", offheight="1000", azimuth="140", elevation="-17")
    visual.find("quality").attrib.update(shadowsize="2048", offsamples="4")
    element(world,"light",pos=(0.1,-0.4,2.4),dir=(0,0,-1),diffuse=(0.8,0.85,0.9))
    element(world,"light",pos=(1.2,0.6,1.8),dir=(-0.5,-0.3,-0.5),
            diffuse=(0.35,0.42,0.50),castshadow="false")

    def box(parent,name,pos,size,color):
        return element(parent,"geom",name=name,type="box",pos=pos,size=size,
                       rgba=color,contype=0,conaffinity=0,group=0)

    def cylinder(parent,name,pos,size,color,quat="1 0 0 0"):
        return element(parent,"geom",name=name,type="cylinder",pos=pos,size=size,
                       rgba=color,quat=quat,contype=0,conaffinity=0,group=0)

    def capsule(parent,name,fromto,radius,color):
        return element(parent,"geom",name=name,type="capsule",fromto=fromto,size=radius,
                       rgba=color,contype=0,conaffinity=0,group=0)

    def hinge(parent,name,axis,low,high,kind="hinge"):
        return element(parent,"joint",name=name,type=kind,axis=axis,range=(low,high),
                       damping=1.0,armature=0.03)

    wood = ".43 .32 .22 1"
    steel = ".38 .46 .51 1"
    dark = ".08 .14 .19 1"
    teal = ".08 .57 .54 1"
    pad = ".12 .22 .24 1"
    brass = ".94 .65 .23 1"
    chair = element(world,"body",name="patient_chair",pos=(0,0,.04))
    box(chair,"chair_seat",(-.105,0,.41),(.226,.205,.027),pad)
    box(chair,"chair_back",(-.321,0,.67),(.029,.206,.188),pad)
    for i,x in enumerate((-.294,.075)):
        for j,y in enumerate((-.168,.168)):
            box(chair,f"chair_leg_{i}_{j}",(x,y,.195),(.017,.017,.195),dark)
    box(world,"footrest",(.35,0,.020),(.19,.20,.020),pad)
    # Keep the cushion at seated elbow height after resizing the assembly.
    tabletop = .59 + (1-DEVICE_SCALE)*(.148+.176)
    table = element(world,"body",name="rehab_table",pos=(.22,-.09,0))
    box(table,"table_top",(.47,-.38,tabletop-.017),(.69,.30,.017),wood)
    for i,x in enumerate((-.158,1.10)):
        for j,y in enumerate((-.63,-.13)):
            half_height = (tabletop-.034)/2
            box(table,f"table_leg_{i}_{j}",(x,y,half_height),(.021,.021,half_height),dark)
    device = element(world,"body",name="rbm_device",pos=(.130,-.357,tabletop))
    assembly = json.loads((HERE/"prototype_meshes/assembly.json").read_text(encoding="utf-8"))
    assets = element(root,"asset")
    element(assets,"texture",name="patient_ui",type="2d",file="prototype_meshes/display.png")
    element(assets,"material",name="patient_ui",texture="patient_ui",rgba="1 1 1 1")
    bodies = {"base": device}
    settings = {
        "rbm_pitch":((0,-1,0),0,65), "rbm_yaw":((0,0,1),-65,65),
        "rbm_roll":((1,0,0),-80,80), "rbm_wrist_pitch":((0,-1,0),-45,45),
        "rbm_wrist_yaw":((0,0,1),-35,35),
    }
    for name,frame in assembly["bodies"].items():
        # Bring the neutral carriage inward along its existing linear guide.
        if name=="rbm_slide":
            # Preserve the model's fitted elbow-to-grip reach in metres.
            frame["pos"][0] = (.126+.171)/DEVICE_SCALE-.171
        body = element(bodies[frame["parent"]],"body",name=name+"_frame",pos=device_lengths(frame["pos"]))
        bodies[name] = body
        if name=="rbm_slide":
            hinge(body,name,(1,0,0),0,.18*DEVICE_SCALE,kind="slide")
        else:
            axis,low,high = settings[name]
            hinge(body,name,axis,math.radians(low),math.radians(high))
    # Offset the three-piece grip together on the existing palm plate.
    grip_offset = .030
    pad_offset = [.13*DEVICE_SCALE-.012,.018*DEVICE_SCALE+.011,.080*DEVICE_SCALE+.005]
    # Extend only the cushion along the forearm, anchored at the fixed post.
    pad_stretch = 1.4
    for part in assembly["items"]:
        name = part["name"]
        scale = [DEVICE_SCALE]*3
        if name=="part_9":
            scale[0] *= pad_stretch
        element(assets,"mesh",name=name,file=f"prototype_meshes/{name}.obj",scale=scale)
        geom = element(bodies[part["parent"]],"geom",name=name,type="mesh",mesh=name,
                       rgba=[*part["color"],1],contype=0,conaffinity=0)
        if name in {"part_8","part_9"}:
            offset = pad_offset.copy()
            if name=="part_9":
                offset[0] += .154*DEVICE_SCALE*(pad_stretch-1)
            geom.set("pos"," ".join(map(str,offset)))
        if name in {"part_35","part_36","part_37"}:
            geom.set("pos",f"0 {grip_offset} 0")
        if part["screen"]:
            geom.set("material","patient_ui")
    post_base = device_lengths((.092,.018,-.043))
    post_top = [.092*DEVICE_SCALE-.012,pad_offset[1],.02*DEVICE_SCALE+.005]
    capsule(bodies["rbm_yaw"],"pad_mount",post_base+post_top,.012*DEVICE_SCALE,dark)
    for name,site in assembly["sites"].items():
        position = device_lengths(site["pos"])
        if name=="rbm_elbow_support":
            position = [value+offset for value,offset in zip(position,pad_offset)]
        if name=="rbm_grip":
            position[1] += grip_offset
        element(bodies[site["parent"]],"site",name=name,pos=position,size=.004,group=4)

    element(world,"camera",name="whole_scene",pos=(-.48,-2.55,1.50),
            xyaxes=(.936,-.352,0,.102,.27,.957),fovy=35)
    element(world,"camera",name="hand_and_device",pos=(.90,-1.33,1.32),
            xyaxes=(.944,.330,0,-.107,.306,.946),fovy=38)

    ET.indent(root, space="  ")
    ET.ElementTree(root).write(SCENE,encoding="utf-8",xml_declaration=True)
    return SCENE


if __name__ == "__main__":
    print(build())

