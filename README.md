# Navi · 纳薇

**[▶ 在线试飞 · Live demo](https://nilo-agent-hub.github.io/navi-sprite/)**　·　[完整动图](docs/flight.gif)　·　[离线版 HTML](https://nilo-agent-hub.github.io/navi-sprite/#offline)

纳薇是用 TypeScript 和 Canvas 2D 绘制的桌面精灵。她会跟着焦点飞到按钮或输入框旁，缩小后悬停，焦点移开时再飞回来。

[![纳薇振翅巡航，依次飞到树梢、月亮和湖边，再返回中央。点击进入在线试飞。](docs/preview.gif)](https://nilo-agent-hub.github.io/navi-sprite/)

点上图就能试飞，无需安装。点林间空处让纳薇自由飞行，点月亮看她缩小跟随焦点。选「来回飞」可以比较微尘、彗尾和流光，打开「慢放」可以看清转弯时的翼尖。

| 输入中 · `typing` | 记录中 · `recording` | 检查中 · `review` |
| :---: | :---: | :---: |
| ![三颗光点依次轻跳](docs/typing.gif) | ![三行短光逐行写出](docs/recording.gif) | ![光束在两点之间扫过](docs/review.gif) |

[试试全部 21 个动作](https://nilo-agent-hub.github.io/navi-sprite/) · [Web 接入](#web) · [Electron 接入](#electron-主进程) · [动作素材与 Codex 宠物包](#动作和素材)

## 在本地运行

要离线试飞，在[试飞页底部](https://nilo-agent-hub.github.io/navi-sprite/#offline)点「保存离线版 HTML」，双击下载的文件就能打开。

要从源码构建或体验桌面浮层，在仓库目录用 Node.js 24 和 npm 运行以下命令。

```sh
npm ci
npm run build   # 用浏览器打开 dist/navi.html
npm run dev     # 启动 Electron 控制窗和透明桌面浮层
```

在控制窗的输入框里打字，或点击检查、记录，纳薇会飞到控件旁演示对应动作。示例仅传递位置和动作，不发送或保存输入内容。关闭控制窗即退出。

## 在自己的项目里用

纳薇支持 Web 和 Electron，提供透明背景和减弱动态选项。浏览器运行时零依赖。

在本仓运行 `npm pack`，然后在应用目录用 `npm install /path/to/nilo-agent-hub-navi-sprite-0.3.3.tgz` 安装本地包。也可以直接使用编译后的 `dist/index.js` 和同目录模块。

### Web

```ts
import { mount } from '@nilo-agent-hub/navi-sprite'

const layer = document.createElement('div')
layer.style.cssText = 'position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:1000'
document.body.append(layer)
const navi = mount(layer, { size: 136, palette: 'grove' })
navi.patrol()
const onFocus = (event: FocusEvent) => {
  if (event.target instanceof Element) navi.focus(event.target)
}
document.addEventListener('focusin', onFocus)

// 在宿主相应的事件处理器中调用
function onStart() { navi.play('working') }
function onDone() {
  navi.play('idle')
  navi.home()
  navi.play('success', true)
}
function dispose() {
  document.removeEventListener('focusin', onFocus)
  navi.destroy()
  layer.remove()
}
```

小头像可传入独立的相对定位方形容器，设置 `overflow:hidden`，使用 `mount(tile, { size: tile.clientWidth, style: 'light', home: a => ({x:a.width/2, y:a.height/2}) })`。要复用已有角色的数值轨道，可直接导入 `@nilo-agent-hub/navi-sprite/player`，把采样结果交给自己的绘制函数。

### 试飞尾迹

点「来回飞」，再从「微尘」菜单切换样式。点场景两端可以观察提速，飞到一半点反方向可以观察急转。尾迹只跟随实际位移和绕圈，悬停振翅时不会持续发光。

| `trails` | 效果 |
| --- | --- |
| `'dust'` 或 `true` | 默认微尘，沿飞行路径散开的小光点 |
| `'comet'` | 彗尾，在微尘后加一条淡光带，提速时稍微变亮 |
| `'ribbon'` | 流光，突出转弯的弧度 |
| `false` | 关闭尾迹，保留光晕和提示光 |

可在 `mount` 时指定，也可在飞行中调用 `navi.configure({ trails: 'ribbon' })`。减弱动态时自动关闭尾迹。桌面浮层和 Web 共享同一套实现。

### Electron 主进程

```js
const { app } = require('electron')
const { createOverlay } = require('@nilo-agent-hub/navi-sprite/electron')
app.whenReady().then(async () => {
  const navi = createOverlay()
  await navi.loaded
  navi.send({ v: 1, type: 'patrol' })
  // 聚焦时用实际全局 DIP 矩形替换这里的示例值
  function onFocus(rect) { navi.focusScreen(rect) }
  function onBlur() { navi.send({ v: 1, type: 'home' }) }
  app.once('before-quit', () => navi.destroy())
  // 将 onFocus 和 onBlur 接到宿主的焦点事件
})
```

[完整窗口与 IPC 示例](examples/electron/main.cjs) 演示如何把应用里的控件换算为屏幕坐标。跨应用时可由宿主直接提供全局 DIP 矩形。macOS 另有可选的 `npm run mac:focus`，需要 Swift 工具链和辅助功能权限。默认示例只跟随自己的控件。

## 动作和素材

输入时，三颗光点依次轻跳。记录时，三行短光逐行写出，收回光球。检查时，一束短光在两个点之间来回扫过。常规工作保持原来的往返飞行。用 `navi.configure({ signals: false })` 可单独关闭提示光，保留光晕。

```ts
// 在应用各自的事件处理器里调用
function onInput() { navi.play('typing', true) }
function onNoteStart() { navi.play('recording') }
function onReview() { navi.play('review') }
function onTaskEnd() { navi.play('idle') }
```

| 用途 | 内容 |
| --- | --- |
| 对话和任务 | idle、listening、working、waiting、thinking、review、typing、recording、sleeping |
| 表情和反馈 | waving、jumping、success、failed、surprised、nodding、shaking、spinning |
| 飞行姿势 | fly-right、fly-left、focus、landing |
| 外观 | 长翼光球。grove 为原配色，可选 frost、dusk 两种色调 |
| [透明姿势](assets/poses) | 21 张 512×512 PNG，[待机首帧](assets/light.png) |
| [通用逐帧图](assets/motions.png) | 21 行各 12 帧，每格 128×128，按 [描述文件](assets/motions.json) 的行序和周期播放 |
| [动作轨道](assets/tracks.json) | 与 paint 配合使用的数值通道 |
| [Codex 宠物包](assets/codex/navi) | pet.json 和透明 spritesheet.png。将整个 navi 目录放入 `$CODEX_HOME/pets/`，默认路径为 `~/.codex/pets/navi/`。已有同名宠物时先保留原文件 |

Codex 的九行动画由客户端控制。等待和检查行带有提示光。输入和记录可在 Web、Electron 或通用素材中单独使用。任意坐标飞行和跨应用跟随需要运行 Web 或 Electron 宿主。[协议比较与指令参考](docs/protocol.md) 列出坐标、权限、素材和替换方式。

### 翼展与飞行

纳薇的上翼沿翼面长 207 单位，球体基准半径 83 单位。待机、倾听、工作、等待沿用原头像的四翼曲线和节奏。转身时，远侧翅膀随透视自然缩短。

飞行时，上翼先发力，下翼稍后跟上。爬升、滑行、减速用不同的翼展和倾角。突然换目标时，纳薇保留刚才的速度，转弯时仍在拍翅。摇头以左右转身为主，转圈时沿椭圆飞行，远处看起来更小。

## 从 0.2 升级

指令和 v2 轨道格式不变。typing 仍使用原来的动作名和周期，recording 追加在逐帧图末行。四个原头像动作和过渡保持原样。左右飞、摇头和转圈的周期已调整，使用逐帧素材时请同步更新 motions.json 和 motions.png。预览时可用 `navi.setPlaybackRate(1 / 3)` 慢放，传入 1 恢复原速。

## 从 0.1 升级

删除旧的 style 设置即可使用光球。动作名称与焦点指令保持不变。自定义绘制器请同时升级到 v2 轨道，旧的 26 通道数据不再适用。只调用 mount、play 或 focusScreen 时无需处理轨道。

## 复现和验证

- `npm test` 构建并测试轨道、改道、边界、连续跟随与减弱动态。
- `npm run browser` 在本机 Chrome 检查所有动作、响应式布局、焦点切换与卸载。
- `npm run smoke` 在有桌面的环境启动临时 Electron 窗口，检查聚焦、返航和双向巡航。
- `npm run assets` 用 Chrome 从同一套前端绘制函数导出素材，检查 Codex 单元格边界。可设置 `CHROME` 指向 Chromium 可执行文件。
- `npm run site` 将单文件演示和 MIT 许可写入 `docs/index.html`。GitHub Pages 从 main 的 `/docs` 提供预览，CI 会检查页面与当前构建是否一致。
- `npm run preview` 用 Chrome 和 FFmpeg 录制首页短片、完整动图和三种任务动作。不同系统的 Canvas 抗锯齿可能有细微差别。

## 许可

代码、角色绘制、场景和本仓生成的素材使用 [MIT 许可](LICENSE)。画面由本仓曲线与绘制代码生成，无外部贴图或字体文件。引用的宿主、工具与格式各自遵循其许可。
