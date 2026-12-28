![AURA · 桌面上肢康复设备](docs/media/banner.png)

# AURA

AURA 是一套桌面上肢康复设备原型。臂回转、肘俯仰、伸缩滑台和三轴腕部组成六轴运动链。这里可以对比六款腕部结构，观察坐姿握持，或用键盘、模拟数据和 IMU 手柄体验训练与评估流程。

**[在线查看机械原型](https://yueyuanh.github.io/aura-site/)** · [网页仓库](https://github.com/Yueyuanh/aura-site) · [机械模型与 URDF](Prototype/prototype_ai_inspire/wrist_description/README.md) · [体感游戏](Prototype/GameDemo/AURA_Motion_Islands/README.md) · [评估演示指南](Prototype/GameDemo/评估演示指南.md)

## 快速开始

在线版由单独的网页仓库发布。要体验本仓库中的全部模块，请下载并解压仓库，或执行以下命令。

```powershell
git clone https://github.com/Yueyuanh/AURA.git
cd AURA
```

下表中的链接用于在 GitHub 定位文件。下载后在本机打开对应文件，三维页面需要支持 WebGL 的浏览器。

| 想看什么 | 本地入口 | 第一次可以这样试 |
| --- | --- | --- |
| 整机与六款末端 | [机械原型 · index.html](Prototype/prototype_ai_inspire/index.html) | 切到「复合运动」，拖动关节滑块，再切换末端看握把姿态。 |
| 体感游戏 | [Motion Islands · index.html](Prototype/GameDemo/AURA_Motion_Islands/index.html) | 打开「控制器」，选「键盘 / 拖动」，按空格开始。 |
| 六轴仿真 | [Simulator.html](Prototype/GameDemo/Simulator.html) | 手动调节关节，对比前三轴和末端三轴的运动。 |
| 手柄评估 | [启动评估演示.bat](Prototype/GameDemo/启动评估演示.bat) | 无手柄时点「模拟 6 秒」，看曲线和模拟记录。 |
| 视频评估 | [AURA_FMA_UE_Demo.html](Prototype/GameDemo/视频评估/AURA_FMA_UE_Demo.html) | 打开独立离线页，选第 15 项，点「识别示例图」，无需开启摄像头。 |
| 坐姿握持与肌束拉力 | [启动浏览器.cmd](Prototype/可视化/RBM-MuJoCo/启动浏览器.cmd) | 安装 uv 后运行，到 [本机 8097](http://127.0.0.1:8097) 切换运动轨迹和握持特写。 |

## 训练与评估

| 云间飞行 | 海岛推杆 | 珊瑚渔场 |
| :---: | :---: | :---: |
| ![操纵飞机穿过金环](docs/media/flight.jpg) | ![利用斜板反弹过关](docs/media/golf.jpg) | ![控制鱼钩追踪目标鱼](docs/media/fishing.jpg) |

### Windows 联动演示

1. 准备 Python 3.11 或更高版本，或安装 uv。双击 [全部启动.bat](Prototype/GameDemo/全部启动.bat)。首次运行需联网，脚本会创建本地虚拟环境并安装依赖。
2. 保持标有 `AURA shared server` 的窗口打开。[游戏](http://127.0.0.1:8010/)、[仿真器](http://127.0.0.1:8010/Simulator.html)和[评估台](http://127.0.0.1:8010/assessment.html)共用同一个服务。单独启动其中一页也可以。评估台需要通过服务加载。
3. 接入 USB IMU 后，在游戏中按 `R` 设中立位，或在评估台点「共享归零」。三个页面共享校准结果。结束时在服务窗口按 `Ctrl+C` 释放串口。

游戏中按 `E` 提前结算，可导出运动曲线 CSV。评估台支持 FMA-UE 引导演示、改良 Tardieu 和改良 Ashworth 记录，可导出 JSON 或打印报告。**刷新或关闭页面前先导出需要保留的数据。**

视频评估独立运行。页面所用手册图片仅限免费、非营利的教育演示，详见页面中的「原始资料与使用条件」。使用摄像头前请取得参与者同意，录像需单独下载。手柄和视频给出的动作匹配结果仅供演示，量表评分由检查者确认。请勿将可识别个人的记录或影像提交到仓库。

## 机械设计与评审

![整机与人体握持对位](docs/media/overview.png)

展开「视图与控制」即可进入下表中的各个视图。在页面底部切换双侧 U 形、单侧 C 形、嵌套环、双同步带、曲柄连杆或斜轴腕。拖动背景旋转视角，滚轮缩放。

| 视图 | 操作 |
| --- | --- |
| 运动 | 切换肘部、平面或复合运动。勾选「运动时显示人体」观察握持，展开「当前姿态干涉检查」查看网格交叠。 |
| 人体对比 | 选择参考体型，点「按体型对位」或拖动滑台，查看人体和设备握点的前后与高度差。 |
| 关键尺寸 | 点选零件或从「装配结构」选择。放大三维尺寸、四视图或孔位图，点孔号查看定位尺寸。 |
| 爆炸图 | 选择「整机与末端」或「仅末端」，拖动分离程度滑块。点选零件后可跳转到尺寸页。 |

<details>
<summary>展开查看整机爆炸图</summary>

![整机与末端爆炸图](docs/media/exploded.png)

</details>

**IMU 姿态映射**　无需硬件即可点「模拟演示」，在末端手柄和底座电机之间切换。Windows 安装 Node.js 后，可双击 [打开设计评审.cmd](Prototype/prototype_ai_inspire/打开设计评审.cmd)，在[本机评审页](http://127.0.0.1:48631/)选择串口和波特率。切换到这个独立服务前，请先释放其他程序占用的串口。

**评审记录**　选择装配体或零件后填写「修改建议」。可在「建议与修改历史」中导入或导出 JSON。本机评审服务使用的 `design-review.local.json` 已从版本控制中排除。

## 工程资料

| 资料 | 内容 |
| --- | --- |
| [整机与末端 URDF](Prototype/prototype_ai_inspire/wrist_description/urdf/) | 六组配套模型。`aura_u_machine*.urdf` 描述底座到握把的六轴运动链，`aura_u_wrist*.urdf` 描述三轴腕部和工具坐标系 `grip_tcp`。 |
| [机械源文件](Prototype/prototype_ai_inspire/wrist_description/) | Forma 源文件、网格、构建与验证脚本。另见[机械原型](Prototype/机械原型/)、[执行器规格](Prototype/关节执行器/)和[人体尺寸与设计需求](Prototype/机械需求/)。 |
| [RBM-MuJoCo](Prototype/可视化/RBM-MuJoCo/README.md) | 基于 [MS-Human-700](Prototype/可视化/MS-Human-700/) 的坐姿握持场景。包含轨迹、助力和阻尼演示，以及[评估动画导出脚本](Prototype/可视化/RBM-MuJoCo/export_assessment.py)。 |

> **使用范围**　项目用于原型评审和教学演示，未经临床验证。MuJoCo 场景采用原型线性尺寸的 75%，肌束拉力为模型估算。网页干涉检查和 URDF 使用简化或名义几何，实体装配间隙与承载能力仍需台架验证。
