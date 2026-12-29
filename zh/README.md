# TorrentPlayer 简体中文版（系统默认字体版）

本仓库是 [torrentplayer/torrentplayer](https://github.com/torrentplayer/torrentplayer) 的**独立中文版构建仓库**：
不存放上游源码、不修改上游任何文件；每次构建时取上游对应 tag 的源码，再叠加本仓库 `zh/` 目录里的
中文语言包与注入脚本，自动产出 Windows / Linux 安装包。

- 上游仓库：<https://github.com/torrentplayer/torrentplayer>（Apache-2.0 / MIT）
- 本仓库（**本版：不打包字体，界面用电脑系统默认字体**）：<https://github.com/awpde/torrentplayer-zh>
- 内置鸿蒙字体（HarmonyOS Sans SC）的版本：<https://github.com/awpde/torrentplayer>
- 中文版发布页：<https://github.com/awpde/torrentplayer-zh/releases>

## 自动更新机制

| 工作流 | 触发 | 作用 |
| --- | --- | --- |
| [`zh-release.yml`](../.github/workflows/zh-release.yml) | 每天北京时间 08:00（UTC 00:00）+ 手动 | 检查上游最新**正式版** → 用上游 tag 源码 + 本仓库 `zh/` 构建 **Windows / Linux** 安装包 → 发布到本仓库 release（tag 形如 `zh-v0.3.3`） |

- 只构建 **Windows (x64)** 与 **Linux (x64)**，**不构建 macOS**（macOS 用户请用上游官方发布）。
- 只补建缺失的平台：某个平台已有安装包就不重打；两个平台都齐全后自动跳过，直到上游再发新版。
  需要全量重打：**Actions → 中文版发布 (zh-release) → Run workflow**，勾选 `force`。
- 中文版 release 的 tag 以 `zh-` 开头，只存在于本仓库，不会影响上游。
- GitHub 定时任务用 UTC，`cron: '0 0 * * *'` 即**北京时间每天 08:00**（高峰期可能延迟几分钟到十几分钟启动）；
  公共仓库若连续 60 天没有任何提交活动，GitHub 会自动暂停定时任务，届时在 Actions 页面重新启用即可。

## 字体：直接用本机默认字体

本版**不打包任何字体文件，也不改上游的字体设置**：

- 上游界面本来就使用 `system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`；
  中文会自动回退到系统自带中文字体 —— Windows 上是微软雅黑，macOS 上是苹方，Linux 上是系统默认中文（如 Noto Sans CJK）。
- 安装包体积因此更小（不含约 25MB 的字体）。
- 如果系统装了鸿蒙字体并想让界面优先用它，可在系统里把它设为默认界面字体，或改用上面的鸿蒙字体版。

## 目录结构

```
zh/
├── locale.zh.js            # 中英文对照词典（exact 精确整句 + rules 正则规则）
├── i18n.js                 # 运行时 DOM 翻译器（启动扫描 + MutationObserver 跟踪 Svelte 更新）
└── scripts/
    ├── build-frontend.mjs  # 前端构建 + 把语言包注入 ui/dist
    └── make-tauri-config.mjs  # 生成 src-tauri/tauri.zh.conf.json（窗口标题、安装包描述、beforeBuildCommand）
```

## 翻译是怎么生效的

上游 UI 没有 i18n 框架，文案直接写死在 Svelte 模板与 TS 模块里。为了能“零改动跟随上游”：

1. 构建时 `zh/scripts/build-frontend.mjs` 把 `i18n.js`、`locale.zh.js` 复制进 `ui/dist/zh/`，
   并在 `dist/index.html` 中引入（`<html lang="zh-CN">`、标题改为「TorrentPlayer 中文版」）。
2. 应用启动后 `i18n.js` 遍历整个 DOM：文本节点按 `locale.zh.js` 的 `exact`（整句）→ `rules`（正则）翻译；
   `title` / `placeholder` / `aria-label` / `alt` 等属性同样翻译；` · ` 连接的状态行（如下载状态）逐段翻译。
3. `MutationObserver` 持续监听新增/变化的节点和属性，Svelte 的响应式更新、弹窗、提示都会即时中文化。
4. 未收录的文案保持英文原文——上游改文案、加新功能都不会让构建失败。

## 如何补充/修改翻译

编辑 `zh/locale.zh.js`：

- **固定文案**：在 `exact` 里加一行 `'English text': '中文翻译',`
- **带数字/变量的文案**：在 `rules` 里加一条 `['^正则$', '替换（$1 引用捕获组）'],`
- 词典是运行时加载的普通 JS 文件，**不需要重新编译 Rust**；提交到 `main` 后下次 release 构建自动生效。
- 本地自检（无需浏览器）：

```bash
node -e "
require('./zh/locale.zh.js'); require('./zh/i18n.js');
const t = globalThis.__ZH_TRANSLATE__;
console.log(t('Search'), t('↓ 2.4 MB/s · 14 peers · 37% · 4 min left'));
"
```

## 本地构建中文版

需要 Rust（见上游 `rust-toolchain.toml`）、Node 22、Tauri 对应平台依赖（见上游 `docs/building.md`）：

```bash
node zh/scripts/make-tauri-config.mjs     # 生成 src-tauri/tauri.zh.conf.json
npm --prefix ui run tauri -- build \
  --config src-tauri/tauri.sidecar.conf.json \
  --config src-tauri/tauri.zh.conf.json   # 需先按上游脚本准备 FFmpeg sidecar
```

> 正常发布无需本地构建，交给 GitHub Actions 即可（公开仓库免费）。

## 已知说明

- 安装包**未做代码签名**：Windows 会弹 SmartScreen，选择「更多信息 → 仍要运行」即可。
- 少数由 Rust 后端动态拼接的错误/事件文案、以及搜索结果里的分类细分（如 `Movies/HD`）可能仍显示英文，
  欢迎在 `locale.zh.js` 补充规则。
- 上游界面更新后如个别词条失效，页面只会显示英文原文；在 `rules`/`exact` 补一条即可。
