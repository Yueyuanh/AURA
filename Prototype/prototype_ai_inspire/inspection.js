"use strict";
window.WristInspection = (() => {
  const names={
    adapter:"滑台转接板",roll_pedestal:"滚转轴承座",roll_riser:"滚转座垫块",saddle_riser:"托垫垫块",
    saddle_post:"前臂托柱",saddle_shell:"弧形托壳",saddle_liner:"可换软垫",outer_bridge:"外框横梁",
    outer_cheek:"外框耳板",inner_cheek:"开口夹紧耳板",pitch_crossbar:"内框横梁",palm_plate:"掌托底板",
    grip_core:"握把芯轴",grip_sleeve:"握把胶套",roll_spindle:"滚转阶梯轴",yaw_spindle:"偏航阶梯轴",
    pitch_pin:"驱动侧短轴",pitch_pin_reverse:"支承侧短轴"
  };
  const axes={x:"滚转",y:"屈伸",z:"偏航"};
  function name(key){
    if(AuraUWrist.specNames[key])return AuraUWrist.specNames[key];
    if(names[key])return names[key];
    const axis=key.at(-1);
    if(key.startsWith("bearing_"))return axes[axis]+"轴承";
    if(key.startsWith("motor_mount"))return axes[axis]+"电机安装板";
    if(key.startsWith("output_hub"))return axes[axis]+"输出转接盘";
    if(key.startsWith("motor_envelope"))return axes[axis]+"电机 · 3507";
    return key;
  }
  // Separation is specified in link-local millimetres and never enters the joint model.
  function offset(part,index){
    const {name:n,xyz}=part,side=Math.sign(xyz[1])||1;
    if(AuraUWrist.specNames[n]){
      const dir=n.includes("ring")||n==="roll_belt"||n==="roll_driver"?[-1,0,0]:
        n.startsWith("nest")?[0,0,1]:[0,side,.18];
      return dir.map(k=>k*(48+index*3));
    }
    if(n==="adapter")return [0,0,-85];
    if(n.startsWith("saddle_"))return [-65,0,{saddle_riser:-48,saddle_post:-8,saddle_shell:40,saddle_liner:78}[n]];
    if(n==="roll_riser")return [60,0,-40];
    if(n==="roll_pedestal")return [70,0,12];
    if(n==="outer_bridge")return [26,0,30];
    if(n==="outer_cheek")return [0,side*64,22];
    if(n==="inner_cheek")return [0,side*29,6];
    if(n==="roll_spindle")return [42,0,28];
    if(n.startsWith("pitch_pin"))return [0,side*115,22];
    if(n==="pitch_crossbar")return [0,0,-22];
    if(n==="palm_plate")return [-22,0,34];
    if(n==="grip_core")return [-35,0,74];
    if(n==="grip_sleeve")return [-35,0,175];
    if(n==="yaw_spindle")return [0,0,14];
    const dist=n.startsWith("motor_envelope")?175:n.startsWith("motor_mount")?135:n.startsWith("output_hub")?100:68;
    if(n.endsWith("_x"))return [dist+(n==="bearing_x" && xyz[0]>65?22:0),0,28];
    if(n.endsWith("_y"))return [0,side*dist,22];
    return [0,0,-dist-(n==="bearing_z" && xyz[2]<-60?20:0)];
  }
    const notes={
      elbow_drive_upright:"板厚 12 mm，轴承名义座孔 Ø42.08，电机安装环为 6 × M4、分布圆 Ø90 mm。底面 2 × M5，孔距 29 mm。座孔需按实购轴承精镗并验配。",
      elbow_upright:"板厚 12 mm，轴承名义座孔 Ø42.08。支承侧端盖为 4 × M4、分布圆 Ø70 mm。底面 2 × M5，孔距 29 mm。",
      elbow_base_bridge:"横桥厚 14 mm。底面 Ø40.16 × 3.2 mm 偏置定位沉孔与法兰上台阶配合，左右立柱孔列间距 214 mm，每列两孔间距 29 mm。",
      elbow_rotary_flange:"法兰外径 Ø132，周边车削倒角。上方定位台阶 Ø40、伸出 3 mm，中心距回转轴向后 28 mm。法兰与横桥用 4 × M5 连接。",
      elbow_drop_arm:"9 mm 板，轮毂侧 4 × Ø4.4，分布圆 Ø42；导轨侧 2 × Ø5.5 通孔，孔距 24 mm。",
      rail_beam:"U 形梁外宽 157 mm，内腔宽 137 mm，底壁厚 6 mm。后部 Ø61 电机开口。两侧各有两个连接臂安装孔，孔距 24 mm。",
      linear_cover:"2 mm 可拆盖板。偏置长槽 360 × 18 mm，供同步带夹随滑台通过。",
      linear_motor_4310:"DM-J4310-2EC V1.2，名义 Ø57 × 46 mm。壳体 6 × M3，分布圆 Ø50。输出 6 × M3，分布圆 Ø27。背面安装孔分布圆 Ø38。",
      linear_motor_mount:"Ø36.2 转动件让位孔。Ø50 分布圆的 6 × Ø3.4 通孔接电机壳体。两只垫块抬高安装面。",
      linear_drive_pulley:"24 齿、5 mm 齿距的名义包络，节圆约 Ø38.20。6 个 Ø3.4 通孔接 4310 输出面。",
      linear_idler_pulley:"与主动带轮同节圆。轴孔名义 Ø12.1，带轮轴和轴承规格待按采购件复核。",
      linear_tensioner:"两条长槽 10.5 × 4.5 mm，沿导轨调节名义 ±3 mm，张紧后锁紧两颗 M4。",
      linear_belt:"横置，名义带轮中心距 380 mm，参考节线长 880 mm。牙形、带宽和实际预紧量按采购件定版。",
      slide_belt_clamp:"带夹上端固定于滑块下方，随滑台穿过盖板长槽。夹口避开回程带。",
      adapter:"滑台侧 4 × Ø5.5 通孔，孔距 72 × 104 mm。",
      roll_pedestal:"滚转轴承从两端装入。轴承座名义 Ø28，双座中心距 22 mm。",
      grip_core:"名义 Ø14 芯轴，底面预留 M6 底孔。",
      grip_sleeve:"内孔 Ø14，最大外径 Ø32。套合及防转方式须用实物试配。",
      inner_cheek:"Ø12 轴孔，顶部开缝 1 mm，横向 M4 夹紧。",
      saddle_shell:"内弧半径 46 mm，底部 2 × Ø5.5 安装孔。"
    };
  function note(key){return notes[key]||(key.startsWith("nest_bearing_")?"6001 名义内径 12、外径 28、宽 8 mm。模型内圈含多边形让位，孔位表显示模型尺寸。":key.startsWith("bearing_")?"6001 外形基准，内径 12、外径 28、宽 8 mm。":key.startsWith("motor_envelope")?"DM-J3507-2EC，外径 46 mm、总长 37.9 mm、约 150 g。":key.startsWith("output_hub")?"输出侧 6 × Ø3.4，分布圆 Ø24 mm；配合 Ø12 支承轴。":key.startsWith("motor_mount")?"壳体侧 4 × Ø3.4，分布圆 Ø41 mm；中央让位孔 Ø33 mm。":"外形尺寸取自当前模型。");}
  return {name,offset,note};
})();
