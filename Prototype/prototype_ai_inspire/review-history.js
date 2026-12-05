// Append a review after implementing suggestions. Link each decision to the original note IDs.
// {id, type:"review", date, scope, label, text, noteIds:[...]}
window.AuraDesignReviews = [{
  id:"review-2026-12-06-inspection", type:"review", date:"2026-12-06T00:00:00+08:00",
  scope:"project", label:"整机 · 装配检查与设计评审",
  text:"六种末端接入实例级装配结构。点选部件后，侧栏显示可旋转的三维尺寸、第一角投影三视图和等轴测图。爆炸视图按整机或末端包围范围取景。已核对六款握把的 32 × 32 × 92 mm 外形与 8009P 的 Ø98 × 61.7 mm 外形，并检查了桌面拾取和窄屏布局。",
  noteIds:[]
},{
  id:"review-2026-12-06-proximal-assembly", type:"review", date:"2026-12-06T02:30:00+08:00",
  scope:"common/pedestal", label:"臂回转与肘关节 · 回转支架",
  text:"驱动侧与支承侧立柱按各自安装孔系重建，去掉原减重长槽，保留鼓形轮毂、8009P 电机和分侧端盖。横桥与回转法兰采用 Ø40 偏置止口和四颗 M5 螺钉，横桥中部退让导轨。两侧导轨连接臂与梁补齐孔距 24 mm 的安装孔，轮廓使用连续曲线，接合面保留加工边界。已在网页复测六款中立姿态和双侧 U 形五个肘俯仰角。嵌套环和斜轴腕仍有远端干涉及后续配合待定。",
  noteIds:[]
},{
  id:"review-2026-12-06-slide-adapter", type:"review", date:"2026-12-06T02:29:00+08:00",
  scope:"common/slide/2", label:"双同步带 · 滑台上板与转接板",
  text:"滑台上板改为 8 mm，双同步带转接板改为 6 mm。整机肘轴与导轨相对高度重新布置，滑台按 284–374 mm 的人体功能握距调节。复测中立姿态时双同步带未检出超过 0.5 mm³ 的零件重叠。薄板刚度、患者个体的握点高度与连续扫掠仍待验证。",
  noteIds:["b546fa0f-2bd7-4a30-8cef-fb4b06d2c357"]
},{
  id:"review-2026-12-06-linear-4310", type:"review", date:"2026-12-06T03:18:00+08:00",
  scope:"common/rail", label:"导轨与直线传动 · 4310",
  text:"按 4310 图纸重建电机与两组安装孔。电机后置并从梁底嵌入，水平同步带藏于 U 形空腔。增加可拆盖板、滑块下方带夹和可调从动轮座。七个滑块位置未检出直线传动零件重叠，肘俯仰 0–65° 采样中电机外壳距底座面板至少 15 mm。双同步带腕部收回端仍有末端环套与肘轮毂重叠。带齿、轴承、线束与带载推力待实物复核。",
  noteIds:[]
},{
  id:"review-2026-12-06-bearing-half-rings", type:"review", date:"2026-12-05T19:35:25Z",
  scope:"wrist/C", label:"嵌套环 · 承载半环",
  text:"取消原 U 形内耳板和横梁。外环两端直接安装屈伸轴承，内半环两端接屈伸短轴，底部承托偏航轴承和电机。护罩为可拆半圆弧，窄掌托给偏航让位。独立腕部 75 个姿态未检出超过 0.5 mm³ 的零件重叠。",
  noteIds:["24e28100-b4bd-427b-b9b5-05ded8c0d04d","e6d0eb8d-d3e6-41bb-9389-ccfb1913e897"]
},{
  id:"review-2026-12-06-rear-screen-control", type:"review", date:"2026-12-05T19:35:25Z",
  scope:"common/display", label:"患者屏幕 · 后置立柱与居中固定",
  text:"四孔法兰移至底座几何中心，低位伸缩底梁沿中心线连接屏幕后置立柱与后支脚，后臂接 VESA 100 背板。默认立柱比屏幕中心后移约 155 mm。复测默认和八组滑块组合，支架未穿过屏幕壳体。三视图改为深色零件，点击孔位显示双向标尺，默认人体为男性 P95。三种运动模式已逐一实拖腕轴，近端到限位时腕轴仍可调。",
  noteIds:[]
},{
  id:"review-2026-12-06-fixed-screen-forward-centerline", type:"review", date:"2026-12-05T19:41:54Z",
  scope:"common/display", label:"患者屏幕 · 前部中线固定",
  text:"四孔法兰移到底座前部横向中线，改用单立柱和直贴的 VESA 100 背板。屏幕比前一固定位置向后移 20 mm。拆除绕行臂、伸缩底梁和位置调节控件，显示开关及训练计时固定在侧栏底部。",
  noteIds:[]
},{
  id:"review-2026-12-06-fixed-l-screen-sketch", type:"review", date:"2026-12-05T19:44:37Z",
  scope:"common/display", label:"患者屏幕 · 按侧视草图固定支架",
  text:"按红线草图改为固定 L 形布局。法兰固定在底座前部横向中线，直底臂越过前缘，再由单根立柱和短接头托住后倾 14° 的屏幕。已验证侧视轮廓、背板接合、四孔尺寸及侧栏底部的显示和计时控件。",
  noteIds:[]
}];
