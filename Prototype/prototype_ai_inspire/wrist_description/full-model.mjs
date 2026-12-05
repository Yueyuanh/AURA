// Compose the detailed wrist with the three upstream kinematic joints.
export function fullModel(wrist,slideMount,elbowLayout,linearDrive) {
  const inertia=(mass,size,xyz)=>{const [a,b,c]=size;
    return '<inertial><origin xyz="'+xyz+'"/><mass value="'+mass+'"/><inertia ixx="'+mass*(b*b+c*c)/12+'" ixy="0" ixz="0" iyy="'+mass*(a*a+c*c)/12+'" iyz="0" izz="'+mass*(a*a+b*b)/12+'"/></inertial>';
  };
  const item=(shape,xyz,rpy,material)=>['visual','collision'].map(tag=>
    '<'+tag+'><origin xyz="'+xyz+'" rpy="'+rpy+'"/><geometry>'+shape+'</geometry>'+(tag==='visual'?'<material name="'+material+'"/>':'')+'</'+tag+'>').join('');
  const cyl='<cylinder radius="0.049" length="0.0617"/>';
  function elbowVisuals(link){
    return elbowLayout.filter(p=>p.link===link).map(p=>item('<mesh filename="../meshes/'+p.mesh+'.obj" scale="0.001 0.001 0.001"/>',p.xyz.map(v=>v/1000).join(' '),p.flip?'0 0 3.14159265':'0 0 0',p.material==="amber"?"shaft":p.material)).join('\n');
  }
  function railPart(part,drop){
    const xyz=[part.xyz[0],part.xyz[1],part.xyz[2]-drop].map(n=>n/1000).join(' ');
    return '<visual name="'+part.mesh+'"><origin xyz="'+xyz+'"/><geometry><mesh filename="../meshes/'+part.mesh+'.obj" scale="0.001 0.001 0.001"/></geometry><material name="'+part.material+'"/></visual>';
  }
  const railMass=1,motorMass=.306,railX=.272,railZ=-.180;
  const motorX=linearDrive.fixed.find(p=>p.mesh==="linear_motor_4310").xyz[0]/1000,motorZ=-.204;
  const mass=railMass+motorMass,railCenter=(railMass*railX+motorMass*motorX)/mass;
  const centerZ=(railMass*railZ+motorMass*motorZ)/mass;
  const shift=railMass*motorMass/mass,dx=motorX-railX,dz=motorZ-railZ;
  const radius=.0285,height=.045,L=.534,W=.157,H=.033;
  const ixx=railMass*(W*W+H*H)/12+motorMass*(3*radius*radius+height*height)/12+shift*dz*dz;
  const iyy=railMass*(L*L+H*H)/12+motorMass*(3*radius*radius+height*height)/12+shift*(dx*dx+dz*dz);
  const izz=railMass*(L*L+W*W)/12+motorMass*radius*radius/2+shift*dx*dx;
  const ixz=-shift*dx*dz;
  const upstream=`
  <!-- Proximal inertias are placeholders for kinematic integration. -->
  <link name="base_link">
    ${elbowVisuals("base")}
    ${item('<box size="0.75 0.31 0.032"/>','0.275 0 0.018','0 0 0','dark')}
    ${item(cyl,'0 0 0.03585','0 0 0','motor')}
  </link>
  <link name="arm_yaw_link">
    ${inertia(.95,[.098,.0617,.098],'0 -0.15115 0')}
    ${elbowVisuals("yaw")}
    ${item(cyl,'0 -0.15115 0','1.57079633 0 0','motor')}
  </link>
  <joint name="arm_yaw" type="revolute">
    <parent link="base_link"/><child link="arm_yaw_link"/><origin xyz="0 0 0.282"/>
    <axis xyz="0 0 1"/><limit lower="-1.134464" upper="1.134464" effort="20" velocity="0.35"/>
  </joint>
  <link name="arm_rail_link">
    <inertial><origin xyz="${railCenter} 0 ${centerZ}"/><mass value="${mass}"/><inertia ixx="${ixx}" ixy="0" ixz="${ixz}" iyy="${iyy}" iyz="0" izz="${izz}"/></inertial>
    ${elbowVisuals("pitch")}
    ${linearDrive.fixed.map(part=>railPart(part,194)).join('\n    ')}
    <!-- Keep the beam cavity open in the collision model. Mount interfaces are checked with the CAD meshes. -->
    ${[-.0735,.0735].map(y=>'<collision><origin xyz="0.272 '+y+' -0.180"/><geometry><box size="0.534 0.010 0.033"/></geometry></collision>').join('')}
    <collision><origin xyz="${(motorX-.0255)/2} 0 -0.1935"/><geometry><box size="${motorX-.0355} 0.137 0.006"/></geometry></collision>
    <collision><origin xyz="${(.5695+motorX)/2} 0 -0.1935"/><geometry><box size="${.5085-motorX} 0.137 0.006"/></geometry></collision>
    <collision><origin xyz="${motorX} 0 -0.204"/><geometry><cylinder radius="0.0285" length="0.045"/></geometry></collision>
  </link>
  <joint name="elbow_pitch" type="revolute">
    <parent link="arm_yaw_link"/><child link="arm_rail_link"/>
    <axis xyz="0 -1 0"/><limit lower="0" upper="1.134464" effort="20" velocity="0.35"/>
  </joint>
  <!-- Belt thrust and speed require a confirmed motor, pulley and transmission efficiency. -->
  <joint name="arm_linear" type="prismatic">
    <parent link="arm_rail_link"/><child link="mount"/><origin xyz="${[slideMount[0],0,(Math.round(slideMount[2]*1000)-194)/1000].join(' ')}"/>
    <axis xyz="1 0 0"/><limit lower="0" upper="0.18" effort="0" velocity="0.03"/>
  </joint>
`;
  return wrist.replace('name="aura_u_wrist"','name="aura_u_machine"')
    .replace('  <link name="mount">',upstream+'  <link name="mount">\n    '+
      [linearDrive.slide,linearDrive.clamp].map(part=>railPart(part,slideMount[2]*1000)).join('\n    '));
}
