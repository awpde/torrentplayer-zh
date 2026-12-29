#!/usr/bin/env node
/*
 * 由上游 src-tauri/tauri.conf.json 生成中文版覆盖配置 src-tauri/tauri.zh.conf.json：
 *  - 窗口标题改为「TorrentPlayer 中文版」
 *  - 安装包描述改为中文
 *  - beforeBuildCommand 指向 zh/scripts/build-frontend.mjs（构建前端并注入中文化）
 *
 * 不打包字体、不修改字体栈：界面直接使用本机系统默认字体。
 * 构建时通过 `tauri build --config src-tauri/tauri.zh.conf.json` 合并生效。
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const root = resolve(scriptDir, '..', '..');
const basePath = join(root, 'src-tauri', 'tauri.conf.json');
const outPath = join(root, 'src-tauri', 'tauri.zh.conf.json');

const base = JSON.parse(readFileSync(basePath, 'utf8'));

const override = {
  app: { windows: [] },
  // cwd 相对于 src-tauri 目录：'..' 即仓库根目录
  build: { beforeBuildCommand: { script: 'node zh/scripts/build-frontend.mjs', cwd: '..' } },
  bundle: {
    shortDescription: '无服务器、无账号的 BitTorrent 流媒体播放器',
    longDescription:
      'TorrentPlayer 中文版：直接从 BT 网络流式播放任意种子中的视频或音频，秒开即播，可跳转到任意时间点，无需服务器、账号或中转。',
  },
};

// 窗口配置在 Tauri 中按数组整体替换：复制原窗口配置，只改标题。
const windows = (base.app && base.app.windows) || [];
override.app.windows = windows.map((win, index) => ({
  ...win,
  title: index === 0 ? 'TorrentPlayer 中文版' : win.title,
}));

writeFileSync(outPath, JSON.stringify(override, null, 2) + '\n', 'utf8');
console.log(`[zh] 已生成 ${outPath}`);
