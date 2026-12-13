// 由 stub/预设管理器-存根.js 生成酒馆助手可直接导入的 JSON
// 用法：node tools/make-stub-json.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const stub = readFileSync(join(root, 'stub', '预设管理器-存根.js'), 'utf8');
const version = /const VERSION = '([^']+)'/.exec(stub)?.[1] ?? 'unknown';
const fallback = /const FALLBACK = '([^']+)'/.exec(stub)?.[1] ?? '';

const payload = {
  type: 'script',
  enabled: true,
  name: `小熊猫的🍎1号-预设管理器 ${version}`,
  id: 'c2a7d3b4-5e6f-4a81-9c3d-7b2e1f4a6c58',
  content: stub,
  info: `自动更新版：拉取 tag ${version}，失败自动回退 ${fallback}`,
  button: { enabled: true, buttons: [] },
  data: {},
  export_with: { data: true, button: true },
};

const out = join(root, '导入到酒馆', '预设管理器-GitHub自动更新.json');
writeFileSync(out, JSON.stringify(payload, null, 2), 'utf8');
console.log(`已生成 ${out}\n  VERSION=${version}  FALLBACK=${fallback}  ${stub.length} 字符`);