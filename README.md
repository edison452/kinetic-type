# KINETIC TYPE

纯黑色画布上的动能粒子排版。`Let nature take its course` 与 `and feel with your heart` 由数万个细腻像素颗粒组成；指针轻掠使画面微摆，并通过 2D 流体网格扰动字形、随后弹性回位。

**KINETIC TYPE** 是一个独立的 Three.js / Vite 创意实验，不依赖任何前端框架、业务网站或外部数据，支持在终端中直接替换为你喜欢的任意中英文句子。

🌐 **在线预览**：[https://edison452.github.io/kinetic-type/](https://edison452.github.io/kinetic-type/)

---

## ✨ 项目简介与作用

**KINETIC TYPE** 是一个零前端框架、轻量纯粹的动态粒子排版开源项目。页面采用纯黑背景（`#000000`）与纯白像素颗粒粒子（`#ffffff`），将文字栅格化为数万颗精细粒子并置于实时演化的 2D 流体速度场中：

* **入场汇聚**：打开页面时，数万粒子会在 `1.75s` 内从散落状态平滑汇聚成清晰字形。
* **流体飘散**：鼠标划过或点击画布时，轨迹向流体网格注入动量，大量粒子随水流大范围飘散，并伴随轻微的 3D 透视倾斜。
* **弹性回位**：流体速度衰减后，粒子通过速度交接机制优雅地吸回原本的文字位置。

### 你可以拿它做什么？
* 作为 **个人主页 / 作品集** 的极简开屏交互视觉；
* 换成自己喜欢的 **座右铭、诗句或标语**，一键发布为在线个人页面；
* 作为学习 **Three.js + 离屏 Canvas 采样 + 2D 欧拉流体网格** 的轻量源码模板。

---

## 🚀 快速开始（安装与启动）

请确保本机已安装 [Node.js](https://nodejs.org/)（建议 `v18+` 或 `v20+`）。

```bash
# 1. 克隆项目到本地
git clone https://github.com/edison452/kinetic-type.git
cd kinetic-type

# 2. 安装依赖
npm install

# 3. 启动本地开发预览
npm run dev
```

启动后，在浏览器打开终端显示的本地地址（默认 `http://localhost:5173`）即可体验交互效果。

> **Windows PowerShell 提示**：如果系统禁止运行 `npm.ps1` 脚本，把命令中的 `npm` 换成 `npm.cmd`（例如 `npm.cmd install`、`npm.cmd run dev`），或改用 CMD / Git Bash 即可。

---

## ✍️ 如何更换成你自己喜欢的文字？（单窗口实时热更新）

页面保持完全纯净，没有任何多余按钮，**所有换字操作均在终端中完成**（支持中文、英文及多行）。

### 方式一：在 `npm run dev` 同一个窗口里直接输入（最推荐）

启动 `npm run dev` 后，**不需要新开终端窗口**，直接在当前终端提示符 `输入新文字 >` 后打字并回车，页面就会**自动热更新**成你的新文字：

```text
输入新文字 > Hello World
输入新文字 > 顺其自然 | 用心感受
输入新文字 > reset
```

* **单行文字**：直接输入句子回车即可；
* **多行文字**：用 `|`（或中文 `｜`）分隔不同行；
* **恢复默认**：输入 `reset` 回车；
* **退出服务**：输入 `q` 或按 `Ctrl + C`。

### 方式二：独立命令行修改

如果不想启动预览、只想直接修改源码文字，也可以单独运行：

```bash
# 一行命令直接修改
npm run text -- "Let nature take its course" "and feel with your heart"

# 或交互式逐行输入
npm run text
```

### 方式三：直接编辑 `index.html`（单一数据源）

程序直接以 [`index.html`](./index.html) 中的 `[data-particle-line]` 作为唯一文字来源，打开并修改以下几行后保存，浏览器同样会自动热更新：

```html
<div class="wordmark-source" data-particle-source>
  <p class="wordmark-line" data-particle-line>Let nature take its course</p>
  <p class="wordmark-line" data-particle-line>and feel with your heart</p>
</div>
```

> 方式一（终端输入）和方式二（`npm run text`）本质上都会自动同步改写 `index.html`，三种方式完全互通、互不冲突。

---

## 🌐 发布到你自己的 GitHub Pages

项目已内置自动部署工作流 [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml)：

1. Fork 或推送本仓库到你的 GitHub；
2. 进入仓库 **Settings → Pages → Build and deployment**，将 **Source** 改为 **GitHub Actions**；
3. 之后每次修改文字并 `git push` 到 `main` 分支，GitHub 会自动构建并更新你的在线预览页。

---

## 🧩 技术栈与项目结构

* **核心技术**：Vite + 纯原生 ES Modules（零框架）+ Three.js（WebGL）+ 离屏 Canvas 2D 文字采样 + 2D 压力传播流体网格

```text
kinetic-type/
├── .github/workflows/deploy.yml  # GitHub Pages 自动部署配置
├── scripts/
│   ├── dev.mjs                   # 单窗口交互式开发服务器 (npm run dev)
│   ├── set-text.mjs              # 独立终端改字脚本 (npm run text)
│   └── text-utils.mjs            # 文字配置读写工具
├── index.html                    # 页面入口与唯一文字数据源 ([data-particle-line])
├── src/
│   ├── style.css                 # 纯黑/纯白极简样式与 3D 透视倾斜
│   ├── main.js                   # 页面入口
│   └── engine/
│       ├── FluidGrid.js          # 2D 压力传播流体速度场
│       └── ParticleWordmark.js   # 离屏 Canvas 采样 + Three.js 粒子引擎
├── THIRD_PARTY_NOTICES.md        # 第三方开源许可说明
├── vite.config.js                # Vite 构建配置
└── package.json
```

---

## 📄 开源协议

本项目采用 [MIT License](./LICENSE) 开源，欢迎自由下载、修改、学习与分享。
