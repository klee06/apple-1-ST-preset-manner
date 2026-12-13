/**
 * 生成可分发的酒馆助手脚本 JSON（离线单文件版）
 *
 * 用法：pnpm release
 * 输出：导入到酒馆/小熊猫的苹果1号-预设管理器-v<version>-离线版.json
 *
 * 原理：把 dist/预设管理器/index.js（ESM）base64 打包进脚本内容，
 * 运行时转成 Blob URL 再 import，朋友导入后无需本地服务即可使用。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const distFile = path.join(root, 'dist', '预设管理器', 'index.js');
const outDir = path.join(root, '导入到酒馆');

if (!fs.existsSync(distFile)) {
  console.error('未找到构建产物：', distFile, '\n请先执行 pnpm build');
  process.exit(1);
}

const code = fs.readFileSync(distFile);
const b64 = code.toString('base64');
const version = pkg.version || '0.0.0';
const name = `小熊猫的🍎1号-预设管理器 v${version}`;

const content = `// ${name}（离线单文件版，构建于 ${new Date().toLocaleString('zh-CN')}）
(async () => {
  try {
    const b64 = '${b64}';
    const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bin], { type: 'text/javascript' }));
    await import(url);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (e) {
    console.error('[预设管理器] 加载失败', e);
  }
})();`;

const out = {
  type: 'script',
  enabled: true,
  name,
  id: 'b1f0c1a2-3d4e-4f60-9a7b-8c5d2e1f0a93',
  content,
  info: `${name} · 分组 / 聊天绑定 / 快照库`,
  button: { enabled: true, buttons: [] },
  data: {},
  export_with: { data: true, button: true },
};

fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, `预设管理器-v${version}-离线版.json`);
fs.writeFileSync(outFile, JSON.stringify(out, null, 2), 'utf8');
console.log('已生成：', outFile);
console.log('体积：', (fs.statSync(outFile).size / 1024 / 1024).toFixed(2), 'MB');