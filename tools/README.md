# 封锁区 07 的怪物骨架与动画

浏览器和 Node 直接读取仓库里的导出结果。玩家不需要安装建模工具。以下操作用于修改模型或动作，命令在仓库根目录执行。

## 生成可编辑工程

使用 Python 3.11、Blender 的 Python 模块和 Node.js 22 或 24。把工程和虚拟环境放在仓库外，避免把大型工作文件带进游戏包。

```sh
python3.11 -m venv ../zone-art
../zone-art/bin/python -m pip install bpy==4.5.4
../zone-art/bin/python tools/bestiary.py --blend ../Infected.blend
../zone-art/bin/python tools/check_bestiary.py ../Infected.blend
python3.11 bundle.py --server-zip Frostfire-Server.zip
node tests/siege.cjs
```

在 Blender 4.5 中打开 `Infected.blend`。按空格播放 30 帧每秒的演示。材质预览可以看到内嵌的游戏图集，打开叠加层可以检查骨骼。时间线的第 1、65、112、128、161 帧分别开始奔跑、转身、受击、挥击、倒地。选择某个 `rig`，在动画摄影表的动作编辑器中选择同名角色的单项动作。两套额外的感染者服装默认隐藏，和 Carrier 共享骨架与动作。

| 动作 | 用途 |
| --- | --- |
| Run、Pursue | 原地跑步循环、带一个步幅的前进循环 |
| Turn.L、Turn.R | 头部先转，躯干跟随，支撑脚换边 |
| Impact.head、body、arm、leg | 四种着弹部位，分别检查头颈、躯干、手臂、下肢 |
| Attack | 蓄力、接触和收招 |
| Fall.Front、Fall.Back | 前后方向的来弹示例，重装角色有跪地变体 |
| Reel | 六种怪物的连续动作演示 |

Blender 使用工作室灯光。游戏中的张嘴、呼吸、翼片摆动、尘土、打击和落地音效由实时状态驱动。

## 修改与导出

- `motion.py` 在 Blender 的控制骨上建立可编辑的贝塞尔曲线，按通道名取样并生成 `siege/motion-data.js`。单独调节曲线时可以只运行这个脚本。
- `skin.py` 定义连续的四肢曲面、肌肉、异变骨刺、腰带与装具，并绘制各处的骨骼权重。`rig-source.cjs` 从游戏提取原有的 UV 图集面片和护具。两部分在 `bestiary.py` 里组装成带骨架修改器、顶点组和材质的网格。
- 运行 `python tools/bestiary.py` 会重新生成两份运行时数据。加上 `--blend` 会额外导出 Blender 工程，把浏览器同一套落脚、关节约束和姿态混合烘焙为逐骨骼局部四元数。重新生成前另存手工改动。脚本以源码为输入，不会自动读回在 Blender 界面中做的修改。
- `siege/rig-data.js` 保存新增几何及每个顶点最多两根骨骼的权重。旧衣物和护具的顶点由 `siege/bind.js` 组装，沿用原 UV 和可拆面甲。若更改面片数或顶点顺序，需要重新导出权重。
- 游戏以米为单位，面向局部 −Z，Y 轴向上。在 Blender 中对应 (x, −z, y)。WebGL 2 每名可见敌人占用一行 48 个 RGBA 浮点纹素，依次存放 16 根骨骼的仿射变换。阴影和颜色共用这次上传。多人只发送原有战斗状态和少量转身参数，客户端在快照间补足动作。

## 验收

`check_bestiary.py` 用 Blender 重新打开刚生成的工程，检查四张内嵌图集、顶点权重和八套造型的动作槽。它依次切换每个动作，把每一帧的 16 个关节变换与游戏样本进行比较。检验只在内存中显示备用服装，不会保存工程。手工修改过关键帧的工程与自动生成的样本可能不同。

`node tests/siege.cjs` 检查蒙皮索引、远近景、脚底、转身、连射衔接、关节长度和不同方向的倒地。`python tests/siege.py` 还会在浏览器中检查 108 名敌人的独立骨骼行、颜色与深度绘制、瞄准优先级、离线与联机流程。浏览器测试环境沿用项目根目录说明。
