# KINETIC TYPE

> **极简黑白交互式流体粒子文字** — 基于 Three.js 与 2D 流体压力传播网格，支持在终端中一行命令替换为你喜欢的任意中英文句子。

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

## ✍️ 如何更换成你自己喜欢的文字？（支持热更新）

页面保持完全纯净，没有任何多余按钮，**所有换字操作均在终端中完成**（支持中文、英文及 1～3 行）。

> [!IMPORTANT]
> **运行过程中换字需要新开一个终端窗口：**
> 由于 `npm run dev` 会占用当前终端窗口的前台，请**保持第一个终端不要关闭**，**新开第二个终端窗口**进入项目目录执行下方改字命令。
>
> 命令执行完毕后会自动写入 `src/config.js` 和 `index.html`，Vite 会立即检测到文件变化并触发**浏览器热更新**，无需重启服务器即可实时看到新文字！（如果不想开两个窗口，也可以先在原窗口按 `Ctrl + C` 停掉服务，改完文字再重新运行 `npm run dev`。）

### 方式一：一行命令直接修改（推荐）

```bash
# 英文示例（两行）
npm run text -- "Let nature take its course" "and feel with your heart"

# 中文示例（两行）
npm run text -- "顺其自然" "用心感受"

# 单行示例
npm run text -- "Stay Curious"
```

### 方式二：交互式终端输入

直接运行下面的命令，按终端提示逐行输入并回车即可：

```bash
npm run text
```

### 方式三：手动修改配置文件

也可以直接打开 [`src/config.js`](./src/config.js)，修改 `WORDMARK_CONFIG.lines` 数组后保存，浏览器同样会自动热更新。

---

## 📋 常用命令速查

| 命令 | 说明 |
| :--- | :--- |
| `npm install` | 安装项目依赖（Three.js & Vite） |
| `npm run dev` | 启动本地开发服务器（支持保存/改字后自动热更新） |
| `npm run text` | 交互式修改页面文字（运行中请在新终端窗口执行） |
| `npm run text -- "第一行" "第二行"` | 一行命令直接修改页面文字并触发热更新 |
| `npm run build` | 打包生产环境静态文件到 `dist/` 目录 |
| `npm run preview` | 本地预览 `dist/` 中的生产构建产物 |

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
│   └── set-text.mjs              # 终端改字脚本 (npm run text)
├── index.html                    # 极简页面入口与无障碍兜底文字
├── src/
│   ├── config.js                 # 文字内容、字体与流体物理参数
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
