# 动作、素材和焦点指令

## 为什么单独传焦点

调研的格式中，动作播放、桌宠通信和系统焦点各自有成熟做法。没有找到一个同时覆盖它们、又被浏览器、Electron 与 Codex 共同实现的协议。

| 参考 | 适合做什么 | 本库的选择 |
| --- | --- | --- |
| [Live2D Cubism Motion](https://docs.live2d.com/en/cubism-sdk-manual/motion/) | 用曲线改变模型参数 | 借鉴参数化动作，提供 Canvas 自绘角色。未包含 Cubism SDK、模型或文件导入器 |
| [Rive State Machines](https://rive.app/docs/runtimes/state-machines)、[dotLottie v2](https://dotlottie.io/spec/) | 封装动画、状态和事件 | 宿主可把自己的状态映射到 play。库本身不解析 .riv 或 .lottie |
| [伺か SSTP](https://ssp.shillest.net/ukadoc/manual/spec_sstp.html)、[surfaces.txt](https://ssp.shillest.net/ukadoc/manual/descript_shell_surfaces.html) | 在支持的桌宠宿主中传递事件、切换立绘帧 | 可以写事件适配器。本库不开放监听端口，也不执行外部脚本 |
| [Codex pet contract](https://github.com/openai/skills/blob/main/skills/.curated/hatch-pet/references/codex-pet-contract.md) 与 [动画行](https://github.com/openai/skills/blob/main/skills/.curated/hatch-pet/references/animation-rows.md) | 固定行列和帧时序的宠物包 | 单独导出 8×9 透明图集。由客户端选动作，宠物包本身没有飞向任意坐标的接口 |
| [CSSOM View](https://www.w3.org/TR/cssom-view-1/)、[Electron screen](https://www.electronjs.org/docs/latest/api/screen) | 给出控件与显示器几何信息 | 在宿主边界转换单位。只把矩形交给动画层 |

## Navi 指令 v1

这是一组库内约定，适合本地调用或受信 IPC。以 TypeScript 的 `Command` 和运行时 `accepts` 为准。每次发送一个对象。传输、鉴权、重试和业务状态由宿主负责。库不注册全局消息监听。

| 示例 | 含义 |
| --- | --- |
| `{"v":1,"type":"play","action":"working"}` | 设置持续动作 |
| `{"v":1,"type":"play","action":"typing","once":true}` | 输入时播放一轮三点提示。连续输入会延长播放时间 |
| `{"v":1,"type":"play","action":"recording"}` | 记录笔记，循环写出短光，直到宿主切换动作。动画不会录音或保存内容 |
| `{"v":1,"type":"play","action":"review"}` | 检查时，短光在两个端点间移动 |
| `{"v":1,"type":"play","action":"success","once":true}` | 短暂覆盖持续动作一个周期。在减弱动态时跳过一次性动作 |
| `{"v":1,"type":"fly","point":{"x":320,"y":190},"scale":0.7}` | 飞到指定中心，缩放范围 0.15 至 2，默认 1 |
| `{"v":1,"type":"focus","rect":{"x":48,"y":80,"width":120,"height":32}}` | 在目标旁以 42% 大小停住，优先右、左、上、下。四侧空间都不足时尽量减少遮挡 |
| `{"v":1,"type":"patrol"}` | 在舞台左右两侧来回飞，每端停留 700 ms |
| `{"v":1,"type":"home"}` | 停止跟随或巡航，回到默认位置并恢复大小 |

`send` 对无效命令返回 false。参数必须是有限数，绝对值上限 10⁷，尺寸不可为负。用可信来源构造只含上述字段的纯 JSON。跨边界时先校验发送窗口、来源、消息大小与字段，拒绝任意频道转发。迅速改道时从已飞到的位置接续。旅行中的方向动作优先，其次为尚未过期的一次性动作和持续动作。空闲时贴近目标会切换为专注。方向动作只改变姿势，位移由 fly、focus、patrol、home 控制。头像的 activity 优先级为等待、工作、倾听、待机。

`effects: false` 默认关闭光晕、提示光与尾迹。可用 `signals` 单独控制三道提示光，设为 true 时即使关闭光晕也能看到提示。动作图和轨道沿用旧行号，`recording` 追加在第 21 行，周期 2100 ms。图鉴按用途分组，程序请以 motions.json 为准。

## 实时飞行与预渲染素材

`mount` 使用路径切线和速度控制倾角、翼展和拍频，连续改道时沿用正在进行的翼拍。到达前先张翼减速，停在目标旁时继续小幅振翅。转圈在空间足够时放大轨道，贴近控件时收在原有方格内。减弱动态会关闭这些位移与尾迹。

`setPlaybackRate` 接受大于 0 且不超过 4 的有限数，同时调节位移、振翅和动作持续时间。默认值为 1，0.33 左右适合观察拍翼。只改变渲染时钟，不改变宿主事件的到达时间。

使用 `poseAt`、轨道 JSON 或逐帧图时，左右飞是固定速度的示范动作。Codex 客户端按自己的时序播放左右飞行帧。需要动态改道时，请使用运行时。

### 尾迹如何表达速度

默认使用微尘，光点沿路程分布，轻微向两侧飘散，提速时有少量颗粒沿切线拉长。流光从球心沿原路渐细，静止在某一帧也能看到来向。彗尾在微尘上叠加淡光带，每层不透明度随速度在独立流光对应层的 10% 到 22% 之间变化。

- 位置来自舞台里的真实球心。每 10 ms 插值采样，保留最近 300 ms。先平滑水平、竖直速度，再计算大小，急掉头时前后速度抵消，亮度自然下降。
- 按走过的弧长限制长度，取局部切线的法线控制宽度。急折返时在弯顶收尖，避免把旧轨迹折回球心。缩小到焦点时同步缩短尾迹。停稳后剩余微光在原地淡出。
- `mount` 的 `trails` 省略或设为 `true` 时使用 `'dust'`，还可选 `'comet'`、`'ribbon'` 或 `false`。切换样式会保留正在飞行的路径，关闭效果、进入减弱动态或舞台尺寸改变时清空。只绘制姿势的 `paint`、透明帧和 Codex 图集不包含依赖路径的尾迹。

设计参考了 [Unity Trail Renderer 的寿命和宽度曲线](https://docs.unity3d.com/6000.0/Documentation/Manual/class-TrailRenderer.html) 与 [Godot 的分段光带](https://docs.godotengine.org/en/stable/tutorials/3d/particles/trails.html)。绘制只使用 Canvas 2D，沿用角色的小画布。

## 坐标与权限

- Web 的原点在舞台内边缘左上，单位为 CSS 像素，向右下为正。建议使用铺满视口、无变换、无滚动且 overflow 为 hidden 的专用层。传入 DOM 元素时在同一文档中跟随，元素消失或离开舞台时回家。减弱动态时只在事件、滚动或尺寸更新时重绘，纯位置变化可再次调用 focus。
- Electron 的 `focusScreen` 接收**全局 DIP**。渲染进程从 getBoundingClientRect 得到 CSS 像素，主进程乘网页缩放系数并加内容区原点。物理像素应先在宿主中按所在显示器转换，避免重复乘 devicePixelRatio。支持负屏幕原点。浮层一次覆盖一个工作区，跨屏时迁移窗口，切换显示器的瞬间可能跳变。Wayland 对定位和置顶有限制。
- [Electron 窗口示例](https://www.electronjs.org/docs/latest/tutorial/custom-window-interactions)使用不可聚焦、鼠标穿透的本地透明窗口。仅主进程调用 [BrowserWindow](https://www.electronjs.org/docs/latest/api/browser-window)。示例通过隔离的 preload 传递矩形与动作。宿主退出时销毁窗口，避免悬挂。打包应用需保留相对目录和静态 HTML，避免把主进程示例打进网页。
- 跨应用焦点需要本机接口。macOS 可选助手使用 [AXUIElement](https://developer.apple.com/documentation/applicationservices/axuielement)，每 200 ms 读取当前控件位置和尺寸，仅在变化时输出。它不会请求权限或读取控件值。授权缺失时继续使用应用内焦点。定制控件可能只提供容器边界，精确光标位置需由编辑器传入。发布时应随应用签名并管理助手生命周期。
- Windows 可接 [UI Automation](https://learn.microsoft.com/en-us/windows/win32/winauto/uiauto-obtainingelements)，Linux 可接 [AT-SPI](https://gnome.pages.gitlab.gnome.org/at-spi2-core/libatspi/)。本库提供统一矩形入口，这两个系统的原生采集器未包含。

## 自己换素材

`src/motion.ts` 负责姿势，`src/paint.ts` 负责绘制。修改动作时同步 durations 和演示页标签。每个动作按相位 0 到 1 循环，30 ms 采样，在帧间线性插值。中断时从上一帧平滑混合 220 ms。独立 `ClipPlayer` 也可装入别的等宽数值轨道，混合时长由数据决定。返回值是复用的缓冲区，需持久保存时先复制，同一时间重复采样返回 undefined。

桌面轨道 `assets/tracks.json` v2 使用 512×512 设计格，每帧包含 111 个数值。

| 下标（从零开始） | 含义 |
| --- | --- |
| 0–3 | 球心 x、y，球半径、光晕半径 |
| 4–18 | 三道提示光，每道包含中心 x/y、半向量 x/y、圆头半径。半向量为零时画圆点，半径为零时跳过 |
| 19–110 | 右上、右下、左下、左上四翼。每翼起点占 2 项，随后每段三次贝塞尔曲线占 6 项，段数依次为 4、3、3、4 |

`src/wing.ts` 给出上翼与下翼的轮廓和振翅投影。用 `paint` 绘制时先把坐标原点移到目标区域中心。只支持精灵图的宿主可按 `motions.json` 播放 `motions.png`。逐帧图和 Codex 包对振翅节奏做了低帧率适配，避免采样落在同一拍。Codex 采用无光晕的透明造型，等待与检查保留提示光。
