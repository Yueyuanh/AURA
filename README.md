![AURA · 桌面上肢康复设备](docs/media/banner.png)

# AURA

AURA 是一套桌面上肢康复设备原型。设备由臂回转、肘俯仰、伸缩滑台和三轴腕部组成。仓库包含交互原型、六款末端的机械模型、整机与末端 URDF，以及执行器和人体尺寸参考资料。

[打开在线原型](https://yueyuanh.github.io/aura-site/) · [网页仓库](https://github.com/Yueyuanh/aura-site) · [机械模型与 URDF 说明](Prototype/prototype_ai_inspire/wrist_description/README.md)

## 操作方式

打开在线原型，或克隆本仓库后用支持 WebGL 的浏览器打开 [index.html](Prototype/prototype_ai_inspire/index.html)。在页面底部切换双侧 U 形、单侧 C 形、嵌套环、双同步带、曲柄连杆或斜轴腕。拖动场景旋转视角，滚轮缩放。

| 操作 | 在「视图与控制」中选择 |
| --- | --- |
| 调整关节 | 在「运动」选择肘部、平面或复合运动，拖动可用的关节滑块。勾选「运动时显示人体」观察握持，展开「当前姿态干涉检查」查看这一姿态下的网格交叠。 |
| 核对比例 | 在「人体对比」选择参考体型，再点「按体型对位」或拖动滑台，查看人体和设备握点的前后与高度差。 |
| 查看尺寸和孔位 | 在「关键尺寸」点选模型上的零件，或通过「装配结构」选择。可按电机、轴承等类别高亮。三维尺寸、四视图和孔位图支持放大。点孔号显示该孔的定位尺寸，再点一次恢复全部孔号。 |
| 检查装配 | 在「爆炸图」选择「整机与末端」或「仅末端」，拖动分离程度滑块。点选零件后可直接跳到它的尺寸。 |
| 记录修改 | 选择对应的装配体或零件，填写「修改建议」并保存。可在「建议与修改历史」导出或导入 JSON，记录保存在当前浏览器。 |

![AURA 网页整机与人体参考](docs/media/overview.png)

![AURA 网页整机爆炸图](docs/media/exploded.png)

## 工程资料

| 资料 | 位置 |
| --- | --- |
| 整机 URDF | [urdf 目录](Prototype/prototype_ai_inspire/wrist_description/urdf/)中的 `aura_u_machine*.urdf`，包含底座到握把的六轴运动链。 |
| 末端 URDF | 同目录的 `aura_u_wrist*.urdf`，包含腕部三轴和握把工具坐标系 `grip_tcp`，可用于独立台架测试。 |
| 网格与复现 | [wrist_description](Prototype/prototype_ai_inspire/wrist_description/) 包含 Forma 源文件、网格、构建与验证脚本。 |
| 规格和参考模型 | [关节执行器](Prototype/关节执行器/) · [可视化资料](Prototype/可视化/) |

网页中的尺寸、人体姿态与干涉结果基于原型名义几何。近端 URDF 采用简化几何和估计惯量，实体装配间隙与承载能力需通过台架验证。
