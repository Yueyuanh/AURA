"""Quasi-static muscle recruitment in the independent human joint coordinates."""
import mujoco as mj
import numpy as np
from scipy.optimize import lsq_linear


GROUPS = {
    "LD":"背阔肌","DELT":"三角肌","SUPSP":"冈上肌","INFSP":"冈下肌","SUBSC":"肩胛下肌",
    "TMIN":"小圆肌","TMAJ":"大圆肌","PECM":"胸大肌","CORB":"喙肱肌","TRI":"肱三头肌",
    "ANC":"肘肌","SUP":"旋后肌","BIC":"肱二头肌","BRA":"肱肌","BRD":"肱桡肌",
    "PT":"旋前圆肌","PQ":"旋前方肌","ECR":"桡侧腕伸肌","ECU":"尺侧腕伸肌","FCR":"桡侧腕屈肌",
    "FCU":"尺侧腕屈肌","PL":"掌长肌","FDS":"指浅屈肌","FDP":"指深屈肌","EDC":"指伸肌",
    "EDM":"小指伸肌","EIP":"示指伸肌","EPL":"拇长伸肌","EPB":"拇短伸肌","FPL":"拇长屈肌",
    "APL":"拇长展肌","APB":"拇短展肌","FPB":"拇短屈肌","OPP":"拇对掌肌","ADP":"拇收肌",
    "ADM":"小指展肌","FDM":"小指短屈肌","ODM":"小指对掌肌","LUM":"蚓状肌",
}


def muscle_label(name):
    group = next((value for prefix,value in GROUPS.items() if name.startswith(prefix)),"骨间肌")
    return f"{group}（{name}）"


class MuscleForces:
    def __init__(self,model,exercise):
        self.m = model
        self.tendons = model.actuator_trnid[:,0].copy()
        self.names = [model.actuator(i).name for i in range(model.nu)]
        dependent = {a for a,_,_ in exercise.dependencies}
        device_dofs = set(exercise.device)
        self.free = np.array([i for i in range(model.nv) if i not in dependent and i not in device_dofs])
        self.links = exercise.dependencies
        self.original = model.tendon_rgba.copy()
        self.colors = np.array([[.15,.46,.80],[.15,.80,.79],[.97,.80,.25],[.98,.40,.10],[.91,.17,.12],[.52,.015,.15]])

    def estimate(self,d,load,drag=None,assistance=0.0):
        m = self.m
        # All joints in this fixed-pelvis manipulation scene are scalar.
        transform = np.eye(m.nv)[:,self.free]
        for dep,driver,coef in self.links:
            x = d.qpos[driver]-m.qpos0[driver]
            transform[dep] = np.polynomial.polynomial.polyval(x,np.arange(1,5)*coef[1:])*transform[driver]
        moment = np.zeros((m.nu,m.nv))
        for i,(start,count) in enumerate(zip(d.moment_rowadr,d.moment_rownnz)):
            sl = slice(start,start+count)
            moment[i,d.moment_colind[sl]] = d.actuator_moment[sl]
        moment = moment @ transform
        capacity = np.array([-mj.mju_muscleGain(d.actuator_length[i],0,m.actuator_lengthrange[i],
                            m.actuator_acc0[i],m.actuator_gainprm[i,:9]) for i in range(m.nu)])
        passive = np.array([-mj.mju_muscleBias(d.actuator_length[i],m.actuator_lengthrange[i],
                            m.actuator_acc0[i],m.actuator_biasprm[i,:9]) for i in range(m.nu)])
        jac = np.zeros((3,m.nv))
        mj.mj_jacSite(m,d,jac,None,m.site("patient_grasp").id)
        # drag is the force exerted by the device on the patient in world coordinates.
        demand = d.qfrc_bias-d.qfrc_passive+load*jac[2]
        if drag is not None:
            demand = demand-jac.T@drag
        torque = (1-assistance)*(demand @ transform + passive @ moment)
        A = -moment.T*capacity
        solution = lsq_linear(np.vstack([A,.14*np.eye(m.nu)]),np.r_[torque,np.zeros(m.nu)],
                              bounds=(0,1),method="bvls")
        residual = np.linalg.norm(A@solution.x-torque)
        return passive+capacity*solution.x, residual

    def paint(self,force):
        self.m.tendon_rgba[:] = [.52,.54,.56,.18]
        for axis in range(3):
            self.m.tendon_rgba[self.tendons,axis] = np.interp(force,[0,5,20,60,120,400],self.colors[:,axis])
        self.m.tendon_rgba[self.tendons,3] = 1

