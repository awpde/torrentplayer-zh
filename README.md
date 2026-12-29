# TorrentPlayer 简体中文版（系统默认字体）

本仓库**只存放中文覆盖层**（中文词典、注入脚本、发布工作流），不存放上游源码。
每次构建时由 GitHub Actions 取上游 [torrentplayer/torrentplayer](https://github.com/torrentplayer/torrentplayer) 对应正式版 tag 的源码，
叠加 `zh/` 后产出 Windows / Linux 中文版安装包。

- **下载中文版**：<https://github.com/awpde/torrentplayer-zh/releases>
- **本版特点**：不内置字体，界面直接用你电脑的**系统默认字体**（Windows 微软雅黑等），安装包更小
- **内置鸿蒙字体（HarmonyOS Sans SC）的版本**：<https://github.com/awpde/torrentplayer>
- **自动更新**：每天北京时间 08:00 检查上游正式版，有新版本自动构建并发布（Windows / Linux，不含 macOS）
- **详细说明**：[zh/README.md](zh/README.md)
