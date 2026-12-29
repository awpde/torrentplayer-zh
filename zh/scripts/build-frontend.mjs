#!/usr/bin/env node
/*
 * 构建中文版前端（系统默认字体版）：
 * 等价于在 ui/ 下执行 `npm run build`，然后把中文语言包注入 dist。
 *
 * 不修改上游任何源码文件，也不打包任何字体：界面文字直接使用本机系统默认字体
 * （Windows → 微软雅黑 / Segoe UI，Linux → 系统默认中文字体）。
 *
 * 用法：node zh/scripts/build-frontend.mjs [--skip-build]
 * Tauri 在构建时把它作为 beforeBuildCommand（见 make-tauri-config.mjs 生成的 tauri.zh.conf.json）。
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const root = resolve(scriptDir, '..', '..');
const uiDir = join(root, 'ui');
const distDir = join(uiDir, 'dist');
const zhDir = join(root, 'zh');

function run(command, args, options) {
  const result = spawnSync(command, args, { stdio: 'inherit', ...options });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} exited with code ${result.status}`);
  }
}

function inject() {
  // 1) 复制语言包到 dist/zh/
  const target = join(distDir, 'zh');
  mkdirSync(target, { recursive: true });
  for (const file of ['i18n.js', 'locale.zh.js']) {
    cpSync(join(zhDir, file), join(target, file));
  }

  // 2) 改写 dist/index.html：语言、标题、脚本引用（不改任何字体样式）
  const indexPath = join(distDir, 'index.html');
  let html = readFileSync(indexPath, 'utf8');
  if (!html.includes('/zh/i18n.js')) {
    html = html.replace(/<html([^>]*)lang="[^"]*"/i, '<html$1lang="zh-CN"');
    if (!/lang="zh-CN"/i.test(html)) {
      html = html.replace(/<html/i, '<html lang="zh-CN"');
    }
    html = html.replace(/<title>[^<]*<\/title>/i, '<title>TorrentPlayer 中文版</title>');
    const scripts =
      '    <script src="/zh/locale.zh.js"></script>\n    <script src="/zh/i18n.js"></script>\n  </body>';
    html = html.replace(/<\/body>/i, scripts);
    writeFileSync(indexPath, html, 'utf8');
  }
  console.log('[zh] 已注入中文语言包 -> ui/dist/zh（界面使用系统默认字体，未打包任何字体文件）');
}

function main() {
  const skipBuild = process.argv.includes('--skip-build');
  if (!existsSync(join(uiDir, 'node_modules'))) {
    console.log('[zh] ui/node_modules 不存在，先执行 npm ci …');
    run('npm', ['ci', '--no-audit', '--no-fund'], { cwd: uiDir, shell: true });
  }
  if (!skipBuild) {
    console.log('[zh] 构建前端（vite build）…');
    run('npm', ['run', 'build'], { cwd: uiDir, shell: true });
  }
  if (!existsSync(join(distDir, 'index.html'))) {
    throw new Error('ui/dist/index.html 不存在，前端构建似乎未产出结果');
  }
  inject();
}

main();
