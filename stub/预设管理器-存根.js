// 小熊猫的🍎1号 · 预设管理器 启动器  (loader rev 2)
// ⚠️ 更新：只改下面这一行的版本号（例如 v1.2.1 → v1.2.2），把整行换成公告给的那行，其他一个字都别动
const VERSION = 'v1.3.0';
const FALLBACK = 'v1.2.2'; // VERSION 拉不到时自动回退到这个版本，别改

const REPO = 'klee06/apple-1-ST-preset-manner';
const FILE = 'dist/' + encodeURI('预设管理器') + '/index.js';

async function boot(tag) {
  const urls = [
    'https://cdn.jsdelivr.net/gh/' + REPO + '@' + tag + '/' + FILE,
    'https://fastly.jsdelivr.net/gh/' + REPO + '@' + tag + '/' + FILE,
    'https://raw.githubusercontent.com/' + REPO + '/' + tag + '/' + FILE,
  ];
  for (const u of urls) {
    // 先写好版本信息，插件挂载时就能读到“我到底跑的是哪一版”
    window.__TH_PM_BOOT__ = { requested: VERSION, tag: tag };
    try {
      await import(u);
      console.log('[预设管理器] 已加载 ' + tag + ' ← ' + u);
      return true;
    } catch (e) {
      console.warn('[预设管理器] 这个源不通，换下一个：' + u);
    }
  }
  return false;
}

if (!(await boot(VERSION))) {
  if (FALLBACK !== VERSION && (await boot(FALLBACK))) {
    console.warn('[预设管理器] ' + VERSION + ' 拉取失败，已自动回退到 ' + FALLBACK);
  } else {
    console.error(
      '[预设管理器] ' + VERSION + ' 拉不到，检查：版本号是否写错 / 仓库是否 Public / 该版本 tag 是否已 push',
    );
  }
}