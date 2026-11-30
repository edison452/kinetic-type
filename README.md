# KINETIC TYPE

> **Interactive kinetic particle typography powered by Three.js and a 2D Eulerian fluid grid, easily customizable with your own text.**
>
> 基于 **Three.js** 与 **2D 欧拉流体网格** 打造的极简黑白动态粒子文字项目，支持在终端中一行指令替换为任意自定义字句。

---

## ✨ 项目介绍与作用

**KINETIC TYPE** 是一个极简、零前端框架的动态粒子排版开源项目。页面采用纯粹的 **纯黑背景（`#000000`）+ 纯白像素颗粒粒子（`#ffffff`）**，无多余界面元素干扰，将静态文字栅格化为数万颗精细粒子并置于实时演化的 2D 流体速度场中：

* 入场时粒子从散落状态在 `1.75s` 内平滑汇聚成形；
* 鼠标划过或点击画布时，轨迹向流体网格注入动量，文字随之产生丝滑的流体尾迹飘散，并伴随轻微的 3D 透视倾斜；
* 当流体速度衰减后，弹性回位机制将飘散的粒子自然吸回原本的清晰字形。

### 适用场景
* **极简个人主页 / 作品集开屏视觉**：干净、纯粹、有记忆点的交互式文字展示。
* **自定义宣言 / 座右铭页面**：通过终端命令替换成任意中英文句子，一键部署为个人网页。
* **WebGL & 流体物理学习模板**：纯原生 ES Modules + Vite + Three.js，核心代码精简清晰。

---

## 🚀 安装与启动

请确保本机已安装 [Node.js](https://nodejs.org/)（建议 `v18+` 或 `v20+`）。

```bash
# 1. 克隆仓库到本地
git clone https://github.com/edison452/kinetic-type.git
cd kinetic-type

# 2. 安装依赖
npm install

# 3. 启动本地开发服务器
npm run dev
```

启动后在浏览器打开终端提示的本地地址（默认 `http://localhost:5173`）即可预览交互效果。

### 生产构建与预览

```bash
# 打包生产版本（输出到 dist/ 目录）
npm run build

# 本地预览打包后的静态站点
npm run preview
```

---

## ✍️ 如何在终端中更换成你自己的文字？

页面保持完全纯净，**更换文字全部在终端通过指令完成**（支持中文、英文及 1~3 行），如果在运行 `npm run dev`，改完后浏览器会自动热更新生效：

### 方式一：一行指令直接修改（推荐）

```bash
npm run text -- "Let nature take its course" "and feel with your heart"
```

也可以换成中文或任意句子，例如：

```bash
npm run text -- "顺其自然" "用心感受"
```

### 方式二：交互式终端输入

直接运行：

```bash
npm run text
```

终端会依次提示你输入第 1 行、第 2 行（可选）、第 3 行（可选）文字，回车后自动同步写入 `src/config.js` 和 `index.html`。

> 也可以直接手动编辑 [`src/config.js`](./src/config.js) 中的 `WORDMARK_CONFIG.lines` 数组。

---

## 🧩 项目结构

```text
kinetic-type/
├── .github/workflows/deploy.yml  # GitHub Pages 自动部署工作流
├── scripts/
│   └── set-text.mjs              # 终端改字 CLI 脚本 (npm run text)
├── index.html                    # 极简页面入口与无障碍兜底文字
├── src/
│   ├── config.js                 # 文字内容、字体与流体物理参数配置
│   ├── style.css                 # 纯黑/纯白极简样式与 3D 透视倾斜
│   ├── main.js                   # 入口脚本
│   └── engine/
│       ├── FluidGrid.js          # 2D 欧拉流体速度场（子步动量注入、平流与扩散）
│       └── ParticleWordmark.js   # 离屏 Canvas 文字采样 + Three.js 粒子渲染引擎
├── vite.config.js                # Vite 构建配置
└── package.json
```

---

## 🌐 部署到 GitHub Pages

项目已内置 `.github/workflows/deploy.yml`：
1. 推送或 Fork 本仓库到你的 GitHub；
2. 在仓库 **Settings → Pages → Build and deployment** 中将 Source 设为 **GitHub Actions**；
3. 每次推送到 `main` 分支都会自动构建并发布在线预览页面。

---

## 🙏 灵感致谢与开源协议

* 创意与交互架构灵感源自 [7-an/voidtype](https://github.com/7-an/voidtype)。
* 本项目采用 [MIT License](./LICENSE) 开源，欢迎自由下载、修改与分享。
