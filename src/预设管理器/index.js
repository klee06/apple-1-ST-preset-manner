import { mountFeatures } from './features.js';

export function mount() {
  'use strict';

  const localWin = window;
  const win = window.top || window.parent || window;
  const doc = win.document;
  const TH = localWin.TavernHelper || win.TavernHelper || null;

  // ========== 版本信息（由启动器脚本写入 window.__TH_PM_BOOT__）==========
  const BOOT = (() => {
    try { return localWin.__TH_PM_BOOT__ || {}; } catch { return {}; }
  })();
  const RUN_VER = String(BOOT.tag || 'dev');
  const REQ_VER = String(BOOT.requested || RUN_VER);
  const IS_FALLBACK = RUN_VER !== REQ_VER;

  const STORAGE_KEY = 'th_preset_manager_folders_v6';
  const CFG_KEY = 'th_preset_manager_cfg_v6';
  const OLD_STORAGE_KEY_V5 = 'th_preset_manager_folders_v5';
  const OLD_CFG_KEY_V5 = 'th_preset_manager_cfg_v5';
  const ICON_PAGE_URL = 'https://iili.io/oTNKarG.png';
  const UNCATEGORIZED_KEY = '__UNCATEGORIZED__';
  const UNNAMED_FOLDER = '未命名';

  // ========== 0. 全局清理函数 ==========
  const cleanupCallbacks = [];
  function fullCleanup() {
    cleanupCallbacks.forEach(fn => { try { fn(); } catch {} });
    cleanupCallbacks.length = 0;
    ['th-pm-ball', 'th-pm-wrapper', 'th-pm-overlay', 'th-pm-style', 'th-pm-ext-entry', 'th-pm-menu-item', 'th-pm-drag-ghost'].forEach(id => {
      const el = doc.getElementById(id);
      if (el) el.remove();
    });
  }
  fullCleanup();

  localWin.addEventListener('unload', fullCleanup);
  localWin.addEventListener('pagehide', fullCleanup);
  if (win !== localWin) {
    win.addEventListener('unload', fullCleanup);
  }

  // ========== 1. 单色线性 SVG 图标库 ==========
  const ICONS = {
    appleLogo: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 7c0-2.5 1.8-4.5 4-5 0 2.5-1.5 4.2-4 5z"/><path d="M12 7.5c-3.5-1.5-7.5 1-7.5 6 0 4.5 3.2 8.5 5.8 8.5 1.1 0 1.4-.6 1.7-.6s.6.6 1.7.6c2.6 0 5.8-4 5.8-8.5 0-5-4-7.5-7.5-6z"/></svg>`,
    chevron: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="5 9 12 16 19 9"/></svg>`,
    hand: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 11V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v0"/><path d="M14 10V4a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v2"/><path d="M10 10.5V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/></svg>`,
    classify: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4V2"/><path d="M15 16v-2"/><path d="M8 9h2"/><path d="M20 9h2"/><path d="M17.8 11.8L19 13"/><path d="M15 9h0"/><path d="M17.8 6.2L19 5"/><path d="M3 21l9-9"/><path d="M12.2 6.2L11 5"/></svg>`,
    import: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
    export: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
    trash: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`,
    think: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
    palette: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>`,
    help: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
    close: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
    clear: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
    locate: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/><line x1="12" y1="2" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="2" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="22" y2="12"/></svg>`,
    folder: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>`,
    folderMove: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/><path d="M12 11v6"/><path d="M9 14l3 3 3-3"/></svg>`,
    checkIdle: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" stroke-opacity="0.45"/><polyline points="8.5 12.5 11 15 15.5 9.5"/></svg>`,
    checkActive: `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1.2 14.2L6.6 12l1.4-1.4 2.8 2.8 5.8-5.8L18 9l-7.2 7.2z"/></svg>`,
    copy: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
    edit: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`,
    appleFallback: `<svg width="100%" height="100%" viewBox="0 0 64 64" fill="none"><path d="M32 18c-3-6 2-12 8-12 0 6-4 10-8 12z" fill="#6ee7b7"/><path d="M32 18c-9-4-20 3-20 17 0 13 9 23 17 23 3 0 4-2 6-2s3 2 6 2c8 0 15-10 15-23 0-14-11-21-20-17l-2 1-2-1z" fill="#fb7185"/><circle cx="24" cy="34" r="2.2" fill="#fff"/><circle cx="40" cy="34" r="2.2" fill="#fff"/><path d="M29 39c2 2 4 2 6 0" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>`,
    plus: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
    dots: `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></svg>`,
    up: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 15 12 9 18 15"/></svg>`,
    appleSolid: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12.7 6.8c-.3-1.9 1.2-3.7 3.2-4.3.4 2-1.2 3.8-3.2 4.3z"/><path d="M12 7.6c-1.2-1-3.1-1.6-4.8-.8C4.4 8.2 3 11.7 3.7 15.2c.9 4.2 3.8 6.8 6 6.8.8 0 1.5-.4 2.3-.4s1.5.4 2.3.4c2.2 0 5.1-2.6 6-6.8.7-3.5-.7-7-3.5-8.4-1.7-.8-3.6-.2-4.8.8z"/></svg>`,
    down: `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`,
    arrowRight: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="13 6 19 12 13 18"/></svg>`
  };

  // ========== 2. 配置与数据读写 ==========
  function loadCfg() {
    const defaults = {
      ballOpacity: 0.95,
      ballSize: 58,
      ballTop: '45%',
      ballSide: 'right',
      ballLeft: '',
      theme: 'auto',
      winWidth: 420,
      winHeight: 540,
      dockRatio: 0.30,
      showBall: true,
      showInMenu: true,
      customBallIcon: '',
      cachedIconUrl: '',
      moreOpen: false
    };
    try {
      let raw = win.localStorage.getItem(CFG_KEY);
      if (!raw) {
        const oldRaw = win.localStorage.getItem(OLD_CFG_KEY_V5);
        if (oldRaw) raw = oldRaw;
      }
      return Object.assign(defaults, JSON.parse(raw || '{}'));
    } catch {
      return defaults;
    }
  }
  function saveCfg(cfg) {
    try { win.localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); return true; }
    catch (e) { console.warn('[预设管理器] 配置保存失败（可能超出本地存储限额）', e); return false; }
  }

  // ========== 2.0 版本比较 / 检测更新 ==========
  const REPO_SLUG = 'klee06/apple-1-ST-preset-manner';
  function verArr(v) {
    return String(v || '').replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
  }
  function cmpVer(a, b) {
    const A = verArr(a), B = verArr(b);
    for (let i = 0; i < 3; i++) { const d = (A[i] || 0) - (B[i] || 0); if (d) return d > 0 ? 1 : -1; }
    return 0;
  }
  function copyText(text) {
    try {
      if (win.navigator && win.navigator.clipboard && typeof win.navigator.clipboard.writeText === 'function') {
        win.navigator.clipboard.writeText(text);
        return true;
      }
    } catch {}
    try {
      const ta = doc.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      doc.body.appendChild(ta);
      ta.select();
      const ok = doc.execCommand('copy');
      ta.remove();
      return ok;
    } catch { return false; }
  }

  async function checkUpdate() {
    const chip = winEl ? winEl.querySelector('.th-pm-ver') : null;
    const restore = () => {
      if (!chip) return;
      chip.classList.remove('is-checking');
      chip.textContent = chip.dataset.prevVer || RUN_VER;
    };
    if (chip) {
      chip.dataset.prevVer = chip.textContent;
      chip.classList.add('is-checking');
      chip.textContent = '检查中…';
    }
    const bust = Date.now();
    const urls = [
      `https://raw.githubusercontent.com/${REPO_SLUG}/main/package.json?t=${bust}`,
      `https://cdn.jsdelivr.net/gh/${REPO_SLUG}@main/package.json?t=${bust}`,
    ];
    let latest = '';
    for (const u of urls) {
      try {
        const r = await win.fetch(u, { cache: 'no-store' });
        if (!r.ok) continue;
        const j = await r.json();
        if (j && j.version) { latest = 'v' + String(j.version).replace(/^v/i, ''); break; }
      } catch {}
    }
    restore();
    if (!latest) return showToast('检查更新失败：连不上 jsDelivr / GitHub，稍后再试', 'error');

    if (cmpVer(latest, RUN_VER) > 0) {
      const ok = await showConfirm('发现新版本', `最新版：${latest}\n你当前：${RUN_VER}\n\n更新方法：酒馆助手 → 脚本库 → 本脚本，把第一行 const VERSION = '...' 改成 '${latest}'，保存即生效。\n\n点「确定」把版本号复制到剪贴板。`);
      if (ok) showToast(copyText(latest) ? `已复制 ${latest}` : `请手动输入 ${latest}`, 'success');
    } else if (cmpVer(latest, RUN_VER) < 0) {
      showToast(`当前 ${RUN_VER} 比线上 main（${latest}）还新，应该是刚发版还没同步`, 'success');
    } else {
      showToast(`已是最新版本（${RUN_VER}）`, 'success');
    }
  }

  // ========== 2.1 文件夹路径工具（用「古代/战斗/嘻嘻哈哈老师」这种路径表示多级目录） ==========
  const PATH_SEP = '/';
  function folderName(path) {
    if (!path) return '';
    const i = path.lastIndexOf(PATH_SEP);
    return i < 0 ? path : path.slice(i + 1);
  }
  function folderParent(path) {
    const i = path.lastIndexOf(PATH_SEP);
    return i < 0 ? '' : path.slice(0, i);
  }
  function folderDepth(path) {
    if (!path) return 0;
    return path.split(PATH_SEP).length - 1;
  }
  function joinPath(parent, name) {
    return parent ? `${parent}${PATH_SEP}${name}` : name;
  }
  function isSameOrChild(path, ancestor) {
    return path === ancestor || path.startsWith(ancestor + PATH_SEP);
  }
  function replacePathPrefix(path, oldPrefix, newPrefix) {
    if (path === oldPrefix) return newPrefix;
    if (path.startsWith(oldPrefix + PATH_SEP)) return newPrefix + path.slice(oldPrefix.length);
    return path;
  }
  /** 校验名称：不能为空、不能带分隔符、同级不能重名 */
  function isValidFolderName(name) { return !!name && !name.includes(PATH_SEP) && name.trim() === name; }

  function emptyFolderData() {
    return {
      schema: 7,
      folders: [],
      mapping: {},
      groupOrder: [],
      // 预设名 -> 推理预设名：每个预设独立绑定，互不影响
      reasoningMap: {},
      // 分组名 -> 推理预设名：分组默认值，只对该分组内「没有单独绑定」的预设生效
      groupReasoningMap: {},
      // 角色/聊天 绑定：{ characters: {角色键: 配置}, chats: {聊天键: 配置} }
      bindings: { characters: {}, chats: {} },
      // 快照库
      snapshots: [],
      snapFolders: [],
      groupReasoningMigrated: false
    };
  }

  function normalizeFolderData(raw) {
    const base = emptyFolderData();
    const d = raw && typeof raw === 'object' ? raw : {};
    const out = Object.assign(base, d);
    out.folders = Array.isArray(d.folders) ? d.folders : [];
    out.mapping = d.mapping && typeof d.mapping === 'object' ? d.mapping : {};
    out.groupOrder = Array.isArray(d.groupOrder) ? d.groupOrder : [];
    out.reasoningMap = d.reasoningMap && typeof d.reasoningMap === 'object' ? d.reasoningMap : {};
    out.groupReasoningMap = d.groupReasoningMap && typeof d.groupReasoningMap === 'object' ? d.groupReasoningMap : {};
    out.bindings = d.bindings && typeof d.bindings === 'object' ? d.bindings : { characters: {}, chats: {} };
    if (!out.bindings.characters || typeof out.bindings.characters !== 'object') out.bindings.characters = {};
    if (!out.bindings.chats || typeof out.bindings.chats !== 'object') out.bindings.chats = {};
    out.snapshots = Array.isArray(d.snapshots) ? d.snapshots : [];
    out.snapFolders = Array.isArray(d.snapFolders) ? d.snapFolders : [];
    return out;
  }

  function loadFolderData() {
    try {
      let raw = win.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const oldRaw = win.localStorage.getItem(OLD_STORAGE_KEY_V5);
        if (oldRaw) {
          raw = oldRaw;
          win.localStorage.setItem(STORAGE_KEY, oldRaw);
        }
      }
      return normalizeFolderData(JSON.parse(raw || '{}'));
    } catch {
      return emptyFolderData();
    }
  }
  function saveFolderData(data) {
    try {
      win.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      return true;
    } catch (e) {
      try { showToast('本地存储写入失败（可能已超出浏览器配额），请删除部分快照后重试', 'error'); } catch {}
      return false;
    }
  }

  function getAutoGroupKey(name) {
    const bracketMatch = name.match(/^[【\[]([^】\]]+)[】\]]/);
    if (bracketMatch) return bracketMatch[1].trim();
    const cleaned = name
      .replace(/[\s_-]*[vV]?\d+(\.\d+)*.*$/, '')
      .replace(/[\s_-]*\([^)]*\)$/, '')
      .replace(/[\s_-]*（[^）]*）$/, '')
      .trim();
    return cleaned.length >= 2 ? cleaned : '其他预设';
  }

  function getVisualLen(str) {
    let len = 0;
    for (const ch of String(str || '')) {
      len += ch.charCodeAt(0) > 255 ? 2 : 1;
    }
    return len;
  }
  function sliceByVisualLen(str, maxVisual) {
    let len = 0, out = '';
    for (const ch of String(str || '')) {
      const w = ch.charCodeAt(0) > 255 ? 2 : 1;
      if (len + w > maxVisual) break;
      out += ch;
      len += w;
    }
    return out;
  }
  function formatReasonPillText(raw) {
    const s = String(raw || '').trim();
    if (!s) return '推理';
    const words = s.split(/\s+/);
    const first = words[0];
    if (getVisualLen(first) > 13) {
      return sliceByVisualLen(first, 13) + '…';
    }
    if (words.length > 1) {
      return first + '…';
    }
    return first;
  }

  async function resolveBallIcon(cfg, ballEl) {
    const customUrl = cfg.customBallIcon || '';
    if (customUrl) {
      ballEl.innerHTML = `<img src="${customUrl}" alt="预设" />`;
      const img = ballEl.querySelector('img');
      img.onerror = () => { ballEl.innerHTML = ICONS.appleFallback; };
      return;
    }
    ballEl.innerHTML = ICONS.appleFallback;
    if (/\.(png|jpe?g|gif|webp|svg)(\?.*)?$/i.test(ICON_PAGE_URL)) {
      ballEl.innerHTML = `<img src="${ICON_PAGE_URL}" alt="预设" />`;
      return;
    }
    const proxies = [
      url => `https://api.allorigins.win/get?url=${encodeURIComponent(url)}`,
      url => `https://corsproxy.io/?${encodeURIComponent(url)}`,
      url => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(url)}`
    ];
    for (const makeUrl of proxies) {
      try {
        const res = await fetch(makeUrl(ICON_PAGE_URL));
        if (!res.ok) continue;
        const raw = await res.text();
        let html = raw;
        try { const j = JSON.parse(raw); if (j.contents) html = j.contents; } catch {}
        const match = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)
          || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i)
          || html.match(/https:\/\/iili\.io\/[a-zA-Z0-9_.-]+\.(?:png|jpe?g|webp|gif)/i);
        if (match) {
          const directUrl = match[1] || match[0];
          cfg.cachedIconUrl = directUrl;
          saveCfg(cfg);
          ballEl.innerHTML = `<img src="${directUrl}" alt="预设" />`;
          return;
        }
      } catch {}
    }
  }

  // ========== 3. 酒馆预设 & 推理格式化预设接口 ==========
  let isBusy = false;
  let pmFeatures = null;

  function getSTContext() {
    return win.SillyTavern && typeof win.SillyTavern.getContext === 'function'
      ? win.SillyTavern.getContext()
      : (localWin.SillyTavern && typeof localWin.SillyTavern.getContext === 'function' ? localWin.SillyTavern.getContext() : null);
  }

  function getPresetManager(apiOverride) {
    const ctx = getSTContext();
    if (!ctx || typeof ctx.getPresetManager !== 'function') return null;
    try { return apiOverride ? ctx.getPresetManager(apiOverride) : ctx.getPresetManager(); } catch { return null; }
  }

  function getSelectEl() {
    const pm = getPresetManager();
    if (pm && pm.select) {
      const el = pm.select instanceof HTMLElement ? pm.select : pm.select[0];
      if (el) return el;
    }
    return doc.querySelector('#settings_preset_openai, #settings_preset');
  }

  function getApiId() {
    const pm = getPresetManager();
    if (pm && pm.apiId) return pm.apiId;
    const select = getSelectEl();
    if (select && select.id === 'settings_preset_openai') return 'openai';
    const ctx = getSTContext();
    if (ctx && ctx.mainApi) return ctx.mainApi;
    return 'openai';
  }

  async function getPresetList() {
    const select = getSelectEl();
    if (select) {
      const domNames = Array.from(select.options).map(o => o.text.trim()).filter(Boolean);
      if (domNames.length > 0) return domNames;
    }
    if (TH && typeof TH.getPresetNames === 'function') {
      try { return await TH.getPresetNames(); } catch {}
    }
    return [];
  }

  function getCurrentPresetName() {
    const select = getSelectEl();
    if (!select) return '';
    return select.options[select.selectedIndex]?.text?.trim() || '';
  }

  async function switchPreset(name) {
    const select = getSelectEl();
    if (!select) return;
    const opt = Array.from(select.options).find(o => o.text.trim() === name);
    if (!opt) return;
    const pm = getPresetManager();
    const prev = select.value;
    select.value = opt.value;
    /* 走酒馆自己的 selectPreset：它会等 preset 应用完（OAI_PRESET_CHANGED_AFTER / PRESET_CHANGED），
       这样后面的酒馆助手脚本作用域、百宝箱分组都已经切到目标预设，不会写到上一个预设身上 */
    try {
      if (pm && typeof pm.selectPreset === 'function') { await pm.selectPreset(opt.value); return; }
    } catch {}
    if (prev !== opt.value) {
      select.dispatchEvent(new Event('change', { bubbles: true }));
      if (win.$) win.$(select).trigger('change');
    }
  }

  /* 让酒馆把「当前预设」重新应用一遍：
     - 内存里的 preset 数据已被改过（syncPresetAddToMemory）
     - 触发 change → OAI_PRESET_CHANGED_BEFORE/AFTER → promptManager 重载条目、酒馆助手分组重载、界面刷新 */
  async function refreshPresetLive() {
    const select = getSelectEl();
    if (!select) return false;
    const pm = getPresetManager();
    try {
      if (pm && typeof pm.selectPreset === 'function') { await pm.selectPreset(select.value); return true; }
    } catch {}
    try {
      select.dispatchEvent(new Event('change', { bubbles: true }));
      if (win.$) win.$(select).trigger('change');
      return true;
    } catch { return false; }
  }

  async function ensureKeepActivePreset(activeBefore) {
    if (activeBefore && getCurrentPresetName() !== activeBefore) {
      await switchPreset(activeBefore);
    }
  }

  function syncPresetAddToMemory(name, data) {
    const pm = getPresetManager();
    if (pm && typeof pm.getPresetList === 'function') {
      const list = pm.getPresetList();
      if (list && list.presets && list.preset_names) {
        if (Array.isArray(list.preset_names)) {
          const idx = list.preset_names.indexOf(name);
          if (idx === -1) { list.preset_names.push(name); list.presets.push(data); }
          else list.presets[idx] = data;
        } else if (typeof list.preset_names === 'object') {
          if (list.preset_names[name] === undefined) {
            list.preset_names[name] = list.presets.length;
            list.presets.push(data);
          } else list.presets[list.preset_names[name]] = data;
        }
      }
    }
    const select = getSelectEl();
    if (select && !Array.from(select.options).some(o => o.text.trim() === name)) {
      const opt = doc.createElement('option');
      opt.value = name; opt.textContent = name;
      select.appendChild(opt);
    }
  }

  function syncPresetRemoveFromMemory(name) {
    const pm = getPresetManager();
    if (pm && typeof pm.getPresetList === 'function') {
      const list = pm.getPresetList();
      if (list && list.presets && list.preset_names) {
        if (Array.isArray(list.preset_names)) {
          const idx = list.preset_names.indexOf(name);
          if (idx !== -1) { list.preset_names.splice(idx, 1); list.presets.splice(idx, 1); }
        } else if (typeof list.preset_names === 'object') {
          if (list.preset_names[name] !== undefined) delete list.preset_names[name];
        }
      }
    }
    const select = getSelectEl();
    if (select) {
      Array.from(select.options).forEach(o => { if (o.text.trim() === name) o.remove(); });
    }
  }

  async function getPresetData(name) {
    const pm = getPresetManager();
    if (pm) {
      if (typeof pm.getCompletionPresetByName === 'function') {
        try { const p = pm.getCompletionPresetByName(name); if (p) return JSON.parse(JSON.stringify(p)); } catch {}
      }
      if (typeof pm.getPresetList === 'function') {
        const list = pm.getPresetList();
        if (list && list.presets && list.preset_names) {
          const idx = Array.isArray(list.preset_names) ? list.preset_names.indexOf(name) : list.preset_names[name];
          if (idx !== undefined && idx !== -1 && list.presets[idx]) return JSON.parse(JSON.stringify(list.presets[idx]));
        }
      }
    }
    if (TH && typeof TH.getPreset === 'function') {
      try { const d = await TH.getPreset(name); if (d) return JSON.parse(JSON.stringify(d)); } catch {}
    }
    return null;
  }

  async function saveNewPresetBackground(name, data) {
    const activeBefore = getCurrentPresetName();
    const ctx = getSTContext();
    const pm = getPresetManager();
    const apiId = getApiId();

    if (ctx && typeof ctx.getRequestHeaders === 'function') {
      try {
        const res = await win.fetch('/api/presets/save', {
          method: 'POST',
          headers: ctx.getRequestHeaders(),
          body: JSON.stringify({ apiId, name, preset: data })
        });
        if (res.ok) {
          syncPresetAddToMemory(name, data);
          if (pm && typeof pm.updatePresetList === 'function') try { await pm.updatePresetList(); } catch {}
          await ensureKeepActivePreset(activeBefore);
          return true;
        }
      } catch {}
    }
    if (TH) {
      for (const fn of ['createOrReplacePreset', 'createPreset', 'importPreset']) {
        if (typeof TH[fn] === 'function') {
          try { await TH[fn](name, data); syncPresetAddToMemory(name, data); await ensureKeepActivePreset(activeBefore); return true; } catch {}
        }
      }
    }
    if (pm && typeof pm.savePreset === 'function') {
      try { await pm.savePreset(name, data, { skipConfirm: true }); syncPresetAddToMemory(name, data); await ensureKeepActivePreset(activeBefore); return true; } catch {}
    }
    const fileInput = doc.querySelector('#preset_import_file_openai, #preset_import_file');
    if (fileInput) {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const file = new File([blob], `${name}.json`, { type: 'application/json' });
      const dt = new DataTransfer();
      dt.items.add(file);
      fileInput.files = dt.files;
      if (win.$) win.$(fileInput).trigger('change');
      else fileInput.dispatchEvent(new Event('change', { bubbles: true }));
      await new Promise(r => setTimeout(r, 350));
      await ensureKeepActivePreset(activeBefore);
      return true;
    }
    return false;
  }

  async function deletePresetsBackground(names, silent = false) {
    const activeBefore = getCurrentPresetName();
    const ctx = getSTContext();
    const pm = getPresetManager();
    const apiId = getApiId();
    let deletedCount = 0;

    for (const name of names) {
      let ok = false;
      if (ctx && typeof ctx.getRequestHeaders === 'function') {
        try {
          const res = await win.fetch('/api/presets/delete', {
            method: 'POST',
            headers: ctx.getRequestHeaders(),
            body: JSON.stringify({ apiId, name })
          });
          if (res.ok) ok = true;
        } catch {}
      }
      if (!ok && TH && typeof TH.deletePreset === 'function') try { await TH.deletePreset(name); ok = true; } catch {}
      if (!ok && pm && typeof pm.deletePreset === 'function') try { await pm.deletePreset(name); ok = true; } catch {}
      if (ok) {
        deletedCount++;
        syncPresetRemoveFromMemory(name);
        const data = loadFolderData();
        delete data.mapping[name];
        delete data.reasoningMap[name];
        saveFolderData(data);
      }
    }
    if (pm && typeof pm.updatePresetList === 'function') try { await pm.updatePresetList(); } catch {}
    for (const name of names) syncPresetRemoveFromMemory(name);
    if (!names.includes(activeBefore)) await ensureKeepActivePreset(activeBefore);
    if (!silent) {
      if (deletedCount > 0) showToast(`已在后台彻底删除 ${deletedCount} 个预设`, 'success');
      else showToast('删除失败，请检查酒馆接口', 'error');
    }
  }

  async function clonePreset(name) {
    if (isBusy) return false;
    const confirmed = await showConfirm('确认后台复制', `确定要在后台复制预设「${name}」吗？\n将完整复制本体及附带的正则、酒馆助手等配置，且不会切换当前预设。`);
    if (!confirmed) return false;

    isBusy = true;
    try {
      const data = await getPresetData(name);
      if (!data) { showToast(`未能读取「${name}」的预设数据`, 'error'); return false; }
      const existing = await getPresetList();
      let copyName = `${name} - 副本`;
      let idx = 2;
      while (existing.includes(copyName)) copyName = `${name} - 副本${idx++}`;
      const ok = await saveNewPresetBackground(copyName, data);
      if (ok) {
        const folderData = loadFolderData();
        if (folderData.mapping[name]) folderData.mapping[copyName] = folderData.mapping[name];
        if (folderData.reasoningMap[name]) folderData.reasoningMap[copyName] = folderData.reasoningMap[name];
        saveFolderData(folderData);
        showToast(`已在后台复制为「${copyName}」`, 'success');
      } else showToast('复制失败：未找到可用的后台保存接口', 'error');
      return ok;
    } finally { isBusy = false; }
  }

  async function exportPresets(names) {
    let count = 0;
    for (const name of names) {
      const data = await getPresetData(name);
      if (!data) continue;
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = doc.createElement('a');
      a.href = url; a.download = `${name}.json`;
      doc.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
      count++;
      await new Promise(r => setTimeout(r, 150));
    }
    showToast(`已导出 ${count} 个预设`, 'success');
  }

  async function renamePreset(oldName, newName) {
    if (!newName || newName === oldName || isBusy) return;
    isBusy = true;
    const activeBefore = getCurrentPresetName();
    try {
      let ok = false;
      if (TH && typeof TH.renamePreset === 'function') try { await TH.renamePreset(oldName, newName); ok = true; } catch {}
      if (!ok) {
        const data = await getPresetData(oldName);
        if (data && await saveNewPresetBackground(newName, data)) { await deletePresetsBackground([oldName], true); ok = true; }
      }
      const fdata = loadFolderData();
      if (fdata.mapping[oldName]) { fdata.mapping[newName] = fdata.mapping[oldName]; delete fdata.mapping[oldName]; }
      if (fdata.reasoningMap[oldName]) { fdata.reasoningMap[newName] = fdata.reasoningMap[oldName]; delete fdata.reasoningMap[oldName]; }
      const rebind = (bag) => Object.values(bag || {}).forEach(v => { if (v && v.preset === oldName) v.preset = newName; });
      rebind(fdata.bindings.characters); rebind(fdata.bindings.chats);
      saveFolderData(fdata);
      if (activeBefore === oldName) await switchPreset(newName);
      else await ensureKeepActivePreset(activeBefore);
      if (ok) showToast(`已重命名为「${newName}」`, 'success');
      else showToast('重命名失败', 'error');
    } finally { isBusy = false; }
  }

  async function importPresetFile(file) {
    if (!file || !file.name.toLowerCase().endsWith('.json')) { showToast('请选择有效的 .json 预设文件', 'error'); return false; }
    try {
      const json = JSON.parse(await file.text());
      let targetName = file.name.replace(/\.json$/i, '');
      const existing = await getPresetList();
      if (existing.includes(targetName)) {
        const action = await showImportConflictModal(targetName);
        if (action === 'skip') {
          showToast(`已跳过重名预设「${targetName}」`, 'success');
          return false;
        }
        if (action === 'rename') {
          let copyName = `${targetName} - 导入`;
          let idx = 2;
          while (existing.includes(copyName)) copyName = `${targetName} - 导入${idx++}`;
          targetName = copyName;
        }
      }
      const ok = await saveNewPresetBackground(targetName, json);
      if (ok) { showToast(`已在后台导入「${targetName}」`, 'success'); return true; }
      showToast('导入失败：未找到后台保存接口', 'error');
      return false;
    } catch (e) { showToast(`JSON 解析失败：${e.message}`, 'error'); return false; }
  }

  // ----- 推理内容格式化预设读写与同步 -----
  function formatTagLabel(prefix) {
    const p = String(prefix || '').trim();
    if (!p) return '';
    const m = p.match(/^<([^>\s/]+)>$/);
    if (m) return m[1];
    return p.replace(/^<|>$/g, '');
  }

  function parseTagInputToPair(rawInput) {
    const t = String(rawInput || '').trim();
    if (!t) return { prefix: '', suffix: '' };
    const fullMatch = t.match(/^<([^>\s/]+)><\/\1>$/);
    if (fullMatch) return { prefix: `<${fullMatch[1]}>`, suffix: `</${fullMatch[1]}>` };
    const singleMatch = t.match(/^<([^>\s/]+)>$/);
    if (singleMatch) return { prefix: `<${singleMatch[1]}>`, suffix: `</${singleMatch[1]}>` };
    const clean = t.replace(/[<>/\s]/g, '');
    return { prefix: `<${clean}>`, suffix: `</${clean}>` };
  }

  function getReasoningSelectEl() {
    const pm = getPresetManager('reasoning');
    if (pm && pm.select) {
      const el = pm.select instanceof HTMLElement ? pm.select : pm.select[0];
      if (el) return el;
    }
    return doc.querySelector('#reasoning_select, #reasoning_presets, select[data-preset-manager-for="reasoning"]');
  }

  function getReasoningPresets() {
    const results = [];
    const seen = new Set();
    const pm = getPresetManager('reasoning');

    if (pm && typeof pm.getPresetList === 'function') {
      try {
        const list = pm.getPresetList();
        if (list && Array.isArray(list.presets)) {
          list.presets.forEach(p => {
            const name = p?.name;
            if (name && !seen.has(name)) {
              seen.add(name);
              results.push({ name, tagLabel: formatTagLabel(p.prefix) });
            }
          });
        }
      } catch {}
    }

    const select = getReasoningSelectEl();
    if (select) {
      Array.from(select.options).forEach(opt => {
        const name = opt.text.trim();
        if (name && !seen.has(name)) { seen.add(name); results.push({ name, tagLabel: '' }); }
      });
    }
    return results;
  }

  let appliedReason = '';

  function getReasoningPresetOfSelect() {
    const select = getReasoningSelectEl();
    if (!select) return '';
    return (select.options[select.selectedIndex]?.text || '').trim();
  }

  async function applyReasoningPreset(name) {
    if (!name) return false;
    const pm = getPresetManager('reasoning');
    const select = getReasoningSelectEl();
    let applied = false;

    if (select) {
      const opt = Array.from(select.options).find(o => o.text.trim() === name || o.value === name);
      if (opt) {
        select.value = opt.value;
        if (win.$) win.$(select).val(opt.value).trigger('change');
        select.dispatchEvent(new Event('change', { bubbles: true }));
        applied = true;
      }
    }
    if (pm) {
      try {
        if (typeof pm.findPreset === 'function' && typeof pm.selectPreset === 'function') {
          const val = pm.findPreset(name);
          if (val !== undefined && val !== -1) { await pm.selectPreset(val); applied = true; }
        } else if (typeof pm.selectPreset === 'function') {
          await pm.selectPreset(name);
          applied = true;
        }
      } catch {}
    }
    if (applied) appliedReason = name;
    return applied;
  }

  /** 该预设实际生效的推理格式化预设：自身绑定优先，其次分组默认 */
  function getBoundReasonForPreset(presetName, data) {
    if (!presetName) return '';
    const d = data || loadFolderData();
    const own = d.reasoningMap[presetName];
    if (own) return own;
    const group = getPresetGroupInfo(presetName, d).label;
    return d.groupReasoningMap[group] || '';
  }

  async function syncReasoningForPreset(presetName) {
    if (!presetName) return '';
    const target = getBoundReasonForPreset(presetName);
    if (!target) return '';
    if (getReasoningPresetOfSelect() === target) { appliedReason = target; return target; }
    const ok = await applyReasoningPreset(target);
    return ok ? target : '';
  }

  async function createReasoningPresetInST(name, rawTag) {
    const { prefix, suffix } = parseTagInputToPair(rawTag);
    const presetObj = { name, prefix, suffix, separator: '\n' };
    const ctx = getSTContext();
    const pm = getPresetManager('reasoning');

    if (pm && typeof pm.savePreset === 'function') {
      try {
        await pm.savePreset(name, presetObj, { skipConfirm: true });
        if (typeof pm.updatePresetList === 'function') try { await pm.updatePresetList(); } catch {}
        return true;
      } catch {}
    }
    if (ctx && typeof ctx.getRequestHeaders === 'function') {
      try {
        const res = await win.fetch('/api/presets/save', {
          method: 'POST',
          headers: ctx.getRequestHeaders(),
          body: JSON.stringify({ apiId: 'reasoning', name, preset: presetObj })
        });
        if (res.ok) {
          const select = getReasoningSelectEl();
          if (select && !Array.from(select.options).some(o => o.text.trim() === name)) {
            const opt = doc.createElement('option');
            opt.value = name; opt.textContent = name;
            select.appendChild(opt);
          }
          if (pm && typeof pm.updatePresetList === 'function') try { await pm.updatePresetList(); } catch {}
          return true;
        }
      } catch {}
    }
    return false;
  }

  function buildOrderedGroups(presets, folderData, keyword = '') {
    const kw = keyword.trim().toLowerCase();
    const folders = Array.isArray(folderData.folders) ? folderData.folders : [];
    const order = Array.isArray(folderData.groupOrder) ? folderData.groupOrder : [];
    const orderIndex = (p) => {
      const i = order.indexOf(p);
      return i === -1 ? 100000 + folders.indexOf(p) : i;
    };
    const sortedFolders = [...folders].sort((a, b) => orderIndex(a) - orderIndex(b));

    const nodes = new Map();
    const ensure = (path, type = 'custom') => {
      if (!nodes.has(path)) {
        nodes.set(path, { type, rawName: path, label: folderName(path), depth: folderDepth(path), items: [] });
      }
      return nodes.get(path);
    };
    sortedFolders.forEach(p => ensure(p));

    const uncatItems = [];
    presets.forEach(name => {
      if (kw && !name.toLowerCase().includes(kw)) return;
      const mapped = folderData.mapping[name];
      if (mapped === UNCATEGORIZED_KEY) { uncatItems.push(name); return; }
      if (mapped && folders.includes(mapped)) { ensure(mapped).items.push(name); return; }
      ensure(getAutoGroupKey(name), 'auto').items.push(name);
    });

    // 搜索时剪枝：目录自身或任意后代有命中才显示
    const visibleCache = new Map();
    const hasVisible = (path) => {
      if (visibleCache.has(path)) return visibleCache.get(path);
      const node = nodes.get(path);
      let v = !!(node && node.items.length);
      if (!v) v = sortedFolders.some(p => folderParent(p) === path && hasVisible(p));
      visibleCache.set(path, v);
      return v;
    };

    const out = [];
    const emit = (parent) => {
      sortedFolders.filter(p => folderParent(p) === parent).forEach(p => {
        if (kw && !hasVisible(p)) return;
        out.push(nodes.get(p));
        emit(p);
      });
    };
    emit('');

    // 父目录缺失的孤儿目录，按根目录处理，避免数据损坏后整棵树消失
    sortedFolders.filter(p => p !== '' && !folders.includes(folderParent(p))).forEach(p => {
      if (!out.includes(nodes.get(p)) && (!kw || hasVisible(p))) out.push(nodes.get(p));
    });

    const autoNodes = [...nodes.values()].filter(n => n.type === 'auto' && n.items.length);
    autoNodes.sort((a, b) => orderIndex(a.rawName) - orderIndex(b.rawName));
    out.push(...autoNodes);

    if (uncatItems.length > 0) {
      out.push({ type: 'uncategorized', rawName: '未分类', label: '未分类', depth: 0, items: uncatItems });
    }

    if (!kw) {
      let changed = false;
      folders.forEach(f => { if (!order.includes(f)) { order.push(f); changed = true; } });
      if (changed) saveFolderData(folderData);
    }

    return out;
  }

  // ========== 4. 注入样式 ==========
  const style = doc.createElement('style');
  style.id = 'th-pm-style';
  style.textContent = `
    #th-pm-ball {
      position: fixed !important;
      cursor: pointer; user-select: none; touch-action: none; z-index: 99998;
      background: transparent !important; border: none !important; border-radius: 0 !important;
      box-shadow: none !important; overflow: visible !important;
      display: flex; align-items: center; justify-content: center;
      transition: left 0.25s cubic-bezier(0.34, 1.56, 0.64, 1), transform 0.2s, opacity 0.2s;
    }
    #th-pm-ball img {
      width: 100%; height: 100%; object-fit: contain; pointer-events: none; display: block;
      filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.28));
    }
    #th-pm-ball svg { filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.25)); }
    #th-pm-ball.docked-left:hover { transform: translateX(52%) scale(1.06); }
    #th-pm-ball.docked-right:hover { transform: translateX(-52%) scale(1.06); }

    #th-pm-overlay {
      position: fixed !important; top: 0 !important; left: 0 !important;
      width: 100vw !important; height: 100dvh !important;
      margin: 0 !important; padding: 12px !important; box-sizing: border-box !important;
      display: none; align-items: center !important; justify-content: center !important;
      z-index: 99999 !important; pointer-events: none;
    }

    #th-pm-window, #th-pm-drag-ghost {
      --pm-bg: rgba(255, 255, 255, 0.88);
      --pm-text: #27272a;
      --pm-subtext: #71717a;
      --pm-border: rgba(0, 0, 0, 0.09);
      --pm-card: rgba(255, 255, 255, 0.65);
      --pm-hover: rgba(0, 0, 0, 0.05);
      --pm-active-bg: rgba(99, 102, 241, 0.12);
      --pm-active-border: #6366f1;
      --pm-danger: #ef4444;
      --pm-shadow: 0 24px 56px -12px rgba(0, 0, 0, 0.2), inset 0 1px 1px rgba(255,255,255,0.9);
    }
    #th-pm-window[data-theme="dark"], #th-pm-drag-ghost[data-theme="dark"] {
      --pm-bg: rgba(24, 24, 28, 0.90);
      --pm-text: #f4f4f5;
      --pm-subtext: #a1a1aa;
      --pm-border: rgba(255, 255, 255, 0.12);
      --pm-card: rgba(255, 255, 255, 0.06);
      --pm-hover: rgba(255, 255, 255, 0.09);
      --pm-active-bg: rgba(129, 140, 248, 0.16);
      --pm-active-border: #818cf8;
      --pm-shadow: 0 24px 56px -12px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255,255,255,0.08);
    }
    #th-pm-window[data-theme="auto"], #th-pm-drag-ghost[data-theme="auto"] {
      --pm-bg: var(--SmartThemeBlurTintColor, rgba(30, 30, 36, 0.88));
      --pm-text: var(--SmartThemeBodyColor, #f4f4f5);
      --pm-subtext: var(--SmartThemeEmColor, #a1a1aa);
      --pm-border: var(--SmartThemeBorderColor, rgba(255, 255, 255, 0.14));
      --pm-card: rgba(128, 128, 128, 0.09);
      --pm-hover: rgba(128, 128, 128, 0.16);
      --pm-active-bg: rgba(128, 128, 128, 0.22);
      --pm-active-border: var(--SmartThemeQuoteColor, #a1a1aa);
      --pm-shadow: 0 16px 36px rgba(0, 0, 0, 0.35);
    }

    #th-pm-window {
      position: relative; pointer-events: auto; margin: 0 !important;
      min-width: 280px; min-height: 280px;
      background: var(--pm-bg); color: var(--pm-text);
      border: 1px solid var(--pm-border); border-radius: 22px; box-shadow: var(--pm-shadow);
      display: flex; flex-direction: column;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; font-size: 13px;
      backdrop-filter: blur(24px) saturate(150%); -webkit-backdrop-filter: blur(24px) saturate(150%);
      overflow: hidden; box-sizing: border-box;
    }

    @font-face {
      font-family: 'XPPRound';
      src: url(data:font/woff2;base64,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) format('woff2');
      font-weight: 400; font-style: normal; font-display: swap;
    }

    #th-pm-header {
      padding: 14px 15px 11px; display: flex; align-items: center; justify-content: space-between;
      user-select: none; flex-shrink: 0; gap: 8px; position: relative;
    }
    #th-pm-header::after {
      content: ''; position: absolute; left: 14px; right: 14px; bottom: 0; height: 1px;
      background: linear-gradient(90deg, transparent, var(--pm-border) 16%, var(--pm-border) 84%, transparent);
    }
    #th-pm-title-wrap { display: flex; align-items: center; gap: 9px; min-width: 0; }
    .th-pm-logo {
      width: 34px; height: 34px; border-radius: 11px; flex-shrink: 0;
      display: flex; align-items: center; justify-content: center; color: #fff;
      background: linear-gradient(145deg, #ffa887 0%, #ff7091 46%, #e0578a 100%);
      box-shadow: 0 5px 14px -6px rgba(224, 87, 138, 0.8), inset 0 1px 0 rgba(255, 255, 255, 0.55);
      position: relative; overflow: hidden;
    }
    .th-pm-logo::after {
      content: ''; position: absolute; inset: 0; border-radius: inherit;
      background: radial-gradient(120% 80% at 20% 10%, rgba(255, 255, 255, 0.45), transparent 58%);
    }
    .th-pm-logo svg { width: 21px; height: 21px; position: relative; z-index: 1; filter: drop-shadow(0 1px 1px rgba(150, 40, 70, 0.35)); }
    .th-pm-title-text { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
    .th-pm-title-main {
      display: flex; align-items: center; gap: 5px;
      font-family: 'XPPRound', -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei UI", sans-serif;
      font-size: 17px; line-height: 1; letter-spacing: 0.4px; color: var(--pm-text);
      white-space: nowrap; font-weight: 400;
    }
    .th-pm-badge {
      font-family: 'XPPRound', sans-serif; font-size: 9.5px; line-height: 1;
      padding: 2px 5px 3px; border-radius: 7px; letter-spacing: 0;
      color: #ff7091; background: rgba(255, 112, 145, 0.13);
      border: 1px solid rgba(255, 112, 145, 0.22);
      transform: translateY(0.5px);
    }
    .th-pm-title-sub {
      font-size: 8.5px; font-weight: 600; color: var(--pm-subtext);
      letter-spacing: 0.2em; text-transform: uppercase; white-space: nowrap;
      opacity: 0.7; padding-left: 1px;
    }
    .th-pm-ver {
      display: inline-block; margin-left: 4px; padding: 1px 5px 2px;
      font-size: 9.5px; font-weight: 600; letter-spacing: 0.03em; text-transform: none;
      border-radius: 5px; color: var(--pm-subtext);
      background: rgba(128, 128, 128, 0.14);
      border: 1px solid transparent; cursor: pointer; vertical-align: 1px;
      transition: color 0.15s, background 0.15s, border-color 0.15s;
    }
    .th-pm-ver:hover {
      color: var(--pm-text); background: var(--pm-hover); border-color: var(--pm-border);
    }
    .th-pm-ver.is-checking { opacity: 0.65; }
    .th-pm-ver.is-warn {
      color: #c2761d; background: rgba(194, 118, 29, 0.14);
      border-color: rgba(194, 118, 29, 0.28);
    }
    .th-pm-ver.is-dev {
      color: #7a8190; background: rgba(122, 129, 144, 0.16);
    }

    .th-pm-actions { display: flex; gap: 5px; align-items: center; position: relative; flex-shrink: 0; }
    .th-pm-icon-btn {
      background: var(--pm-card); border: 1px solid var(--pm-border); color: var(--pm-subtext);
      width: 29px; height: 29px; border-radius: 50%; cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      transition: background 0.15s, color 0.15s;
      padding: 0;
    }
    .th-pm-icon-btn:hover { background: var(--pm-hover); color: var(--pm-text); }
    .th-pm-icon-btn.is-open { background: var(--pm-hover); color: var(--pm-text); }

    #th-pm-more-btn svg { transition: transform 0.42s cubic-bezier(0.34, 1.56, 0.64, 1); }
    #th-pm-more-btn.is-open svg { transform: rotate(180deg); }

    @keyframes th-pm-jelly-bar {
      0%   { opacity: 0; transform: translateY(-8px) scaleY(0.65); }
      50%  { opacity: 1; transform: translateY(2px) scaleY(1.08); }
      75%  { transform: translateY(-1px) scaleY(0.97); }
      100% { opacity: 1; transform: translateY(0) scaleY(1); }
    }

    #th-pm-more-bar {
      display: none; flex-direction: row; flex-wrap: wrap; align-items: center; gap: 5px;
      margin: 0 16px 8px; padding: 6px 8px;
      background: var(--pm-card); border: 1px solid var(--pm-border); border-radius: 14px;
      flex-shrink: 0; transform-origin: top center;
    }
    #th-pm-more-bar.is-open {
      display: flex;
      animation: th-pm-jelly-bar 0.46s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
    }
    .th-pm-hbar-btn {
      flex: 1 1 auto; display: flex; align-items: center; justify-content: center; gap: 4px;
      padding: 5px 8px; border-radius: 9px; border: 1px solid transparent;
      background: transparent; color: var(--pm-text); font-size: 11.5px; cursor: pointer; white-space: nowrap;
      transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1), background 0.15s;
    }
    .th-pm-hbar-btn:hover { background: var(--pm-hover); transform: translateY(-1px); }
    .th-pm-hbar-btn:active { transform: scale(0.94); }
    .th-pm-hbar-btn.active-mode { background: var(--pm-active-bg); border-color: var(--pm-active-border); color: var(--pm-active-border); font-weight: 600; }
    .th-pm-hbar-btn.active-danger { background: rgba(239,68,68,0.14); border-color: var(--pm-danger); color: var(--pm-danger); font-weight: 600; }

    #th-pm-toast {
      position: absolute; top: 52px; left: 50%; transform: translateX(-50%) translateY(-6px);
      background: var(--pm-text); color: var(--pm-bg); padding: 8px 14px; border-radius: 14px;
      font-size: 12px; font-weight: 500; line-height: 1.45; text-align: center;
      box-shadow: 0 10px 24px rgba(0,0,0,0.28);
      opacity: 0; pointer-events: none; transition: opacity 0.2s ease, transform 0.2s ease; z-index: 80;
      width: max-content; max-width: 92%; white-space: normal; word-break: break-word; box-sizing: border-box; cursor: pointer;
    }
    #th-pm-toast.show { opacity: 1; transform: translateX(-50%) translateY(0); pointer-events: auto; }
    #th-pm-toast.error { background: var(--pm-danger); color: #fff; }

    #th-pm-palette-pop {
      position: absolute; top: 38px; right: 0; width: 220px; background: var(--pm-bg);
      border: 1px solid var(--pm-border); border-radius: 16px; padding: 12px;
      box-shadow: 0 12px 32px rgba(0,0,0,0.25); backdrop-filter: blur(26px);
      display: none; flex-direction: column; gap: 9px; z-index: 45;
    }
    #th-pm-palette-pop.is-open { display: flex; }

    .th-pm-pop-title { font-size: 11.5px; color: var(--pm-subtext); font-weight: 600; display: flex; justify-content: space-between; align-items: center; }
    .th-pm-theme-pills { display: flex; gap: 5px; }
    .th-pm-pill {
      flex: 1; padding: 5px 0; border-radius: 8px; border: 1px solid var(--pm-border);
      background: var(--pm-card); color: var(--pm-text); font-size: 11px; cursor: pointer; text-align: center;
    }
    .th-pm-pill.active { background: var(--pm-text); color: var(--pm-bg); border-color: transparent; }
    .th-pm-range { width: 100%; accent-color: var(--pm-text); cursor: pointer; }
    .th-pm-icon-row { display: flex; gap: 5px; align-items: center; }
    .th-pm-icon-row .th-pm-mini-input { flex: 1; min-width: 0; }
    .th-pm-icon-pick { flex: 0 0 auto; width: 30px; height: 30px; padding: 0; }
    .th-pm-mini-input {
      flex: 1; min-width: 0; font-size: 11px; padding: 4px 7px; border-radius: 7px;
      border: 1px solid var(--pm-border); background: var(--pm-card); color: var(--pm-text); outline: none;
    }

    #th-pm-toolbar { padding: 0 16px 10px; display: flex; gap: 6px; align-items: center; flex-shrink: 0; }
    .th-pm-search-wrap {
      flex: 1; position: relative; display: flex; align-items: center; min-width: 0;
    }
    #th-pm-search {
      width: 100%; box-sizing: border-box;
      background: var(--pm-card); border: 1px solid var(--pm-border); color: var(--pm-text);
      padding: 6px 28px 6px 10px; border-radius: 10px; outline: none; font-size: 12.5px; min-width: 0;
    }
    #th-pm-search:focus { border-color: var(--pm-active-border); }
    #th-pm-search-clear {
      display: none; position: absolute; right: 6px;
      width: 18px; height: 18px; border-radius: 50%; border: none; padding: 0;
      background: var(--pm-hover); color: var(--pm-subtext);
      cursor: pointer; align-items: center; justify-content: center;
      transition: background 0.15s, color 0.15s, transform 0.15s;
    }
    #th-pm-search-clear:hover { background: var(--pm-border); color: var(--pm-text); }
    #th-pm-search-clear:active { transform: scale(0.9); }

    #th-pm-locate-btn {
      background: var(--pm-card); color: var(--pm-subtext); border: 1px solid var(--pm-border);
      width: 30px; height: 30px; border-radius: 10px; padding: 0; cursor: pointer; flex-shrink: 0;
      display: flex; align-items: center; justify-content: center;
      transition: background 0.15s, color 0.15s, border-color 0.15s;
    }
    #th-pm-locate-btn:hover { background: var(--pm-hover); color: var(--pm-text); border-color: var(--pm-active-border); }

    #th-pm-add-folder {
      background: var(--pm-card); color: var(--pm-text); border: 1px solid var(--pm-border);
      padding: 6px 10px; border-radius: 10px; font-size: 12px; font-weight: 500; cursor: pointer; white-space: nowrap;
    }
    #th-pm-add-folder:hover { background: var(--pm-hover); }

    #th-pm-batch-bar {
      margin: 0 16px 8px; padding: 7px 12px; border-radius: 12px; background: var(--pm-card);
      border: 1px solid var(--pm-text); display: none; align-items: center; justify-content: space-between; font-size: 12px; flex-shrink: 0; gap: 6px;
    }
    #th-pm-batch-bar.danger-bar { border-color: var(--pm-danger); color: var(--pm-danger); }
    .th-pm-batch-btns { display: flex; gap: 5px; flex-shrink: 0; }
    .th-pm-batch-btn {
      border: none; border-radius: 8px; padding: 4px 9px; font-size: 11.5px; cursor: pointer;
      color: var(--pm-bg); background: var(--pm-text);
    }
    .th-pm-batch-btn.danger { background: var(--pm-danger); color: #fff; }
    .th-pm-batch-btn.cancel { background: var(--pm-card); color: var(--pm-text); border: 1px solid var(--pm-border); }
    .th-pm-batch-btn:disabled { opacity: 0.35; cursor: not-allowed; }

    #th-pm-body-wrap {
      position: relative;
      flex: 1;
      min-height: 90px;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    #th-pm-body {
      padding: 2px 16px 12px;
      overflow-y: auto;
      flex: 1;
      height: 100%;
      min-height: 0;
    }

    #th-pm-scroll-zone {
      display: none;
      position: absolute;
      top: 4px;
      right: 0;
      bottom: 4px;
      width: 25%;
      z-index: 15;
      touch-action: none;
      cursor: ns-resize;
      user-select: none;
      align-items: center;
      justify-content: center;
      pointer-events: auto;
      border-top-left-radius: 14px;
      border-bottom-left-radius: 14px;
      overflow: hidden;
    }
    #th-pm-scroll-zone.is-open {
      display: flex;
    }
    #th-pm-scroll-zone::before {
      content: '';
      position: absolute;
      left: 0;
      top: 10%;
      bottom: 10%;
      width: 1px;
      background: linear-gradient(to bottom, transparent, var(--pm-border) 25%, var(--pm-border) 75%, transparent);
      opacity: 0.75;
      transition: opacity 0.25s ease;
    }
    #th-pm-scroll-zone::after {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(270deg, var(--pm-active-bg) 0%, transparent 100%);
      border-left: 1px solid var(--pm-active-border);
      opacity: 0;
      pointer-events: none;
    }
    #th-pm-scroll-zone.is-hinting::after {
      animation: th-pm-scroll-veil 1.5s cubic-bezier(0.4, 0, 0.2, 1) forwards;
    }

    .th-pm-scroll-hint-pill {
      position: relative;
      z-index: 2;
      display: inline-flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      padding: 9px 7px;
      border-radius: 999px;
      background: var(--pm-bg);
      border: 1px solid var(--pm-border);
      color: var(--pm-text);
      font-size: 10px;
      font-weight: 500;
      letter-spacing: 1.5px;
      writing-mode: vertical-rl;
      box-shadow: 0 8px 20px rgba(0, 0, 0, 0.10), inset 0 1px 0 rgba(255, 255, 255, 0.25);
      backdrop-filter: blur(14px) saturate(140%);
      -webkit-backdrop-filter: blur(14px) saturate(140%);
      opacity: 0;
      pointer-events: none;
    }
    .th-pm-scroll-hint-pill svg {
      color: var(--pm-active-border);
      opacity: 0.9;
    }
    #th-pm-scroll-zone.is-hinting .th-pm-scroll-hint-pill {
      animation: th-pm-scroll-pill 1.5s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }

    @keyframes th-pm-scroll-veil {
      0%   { opacity: 0; }
      20%  { opacity: 0.85; }
      45%  { opacity: 0.25; }
      70%  { opacity: 0.9; }
      100% { opacity: 0; }
    }
    @keyframes th-pm-scroll-pill {
      0%   { opacity: 0; transform: translateY(4px) scale(0.94); }
      18%  { opacity: 0.95; transform: translateY(0) scale(1); }
      45%  { opacity: 0.55; transform: translateY(-2px) scale(0.98); }
      72%  { opacity: 0.95; transform: translateY(1px) scale(1); }
      100% { opacity: 0; transform: translateY(0) scale(0.96); }
    }

    #th-pm-body::-webkit-scrollbar, #th-pm-dock-grid::-webkit-scrollbar, #th-pm-confirm-msg::-webkit-scrollbar { width: 4px; }
    #th-pm-body::-webkit-scrollbar-thumb, #th-pm-dock-grid::-webkit-scrollbar-thumb, #th-pm-confirm-msg::-webkit-scrollbar-thumb { background: var(--pm-border); border-radius: 4px; }

    #th-pm-split-bar {
      display: none; height: 14px; flex-shrink: 0; cursor: ns-resize; touch-action: none;
      align-items: center; justify-content: center; user-select: none; margin: 0 16px;
    }
    #th-pm-split-bar.is-open { display: flex; }
    .th-pm-split-pill { width: 38px; height: 4px; border-radius: 99px; background: var(--pm-border); transition: background 0.15s, width 0.15s; }
    #th-pm-split-bar:hover .th-pm-split-pill, #th-pm-split-bar.is-dragging .th-pm-split-pill { background: var(--pm-active-border); width: 56px; }

    #th-pm-drag-dock {
      display: none; flex-direction: column; flex: 0 0 auto; height: 120px; min-height: 72px;
      margin: 0 14px 14px; padding: 8px 11px;
      background: var(--pm-card); border: 1px solid var(--pm-border); border-radius: 16px;
      box-shadow: inset 0 1px 0 rgba(255,255,255,0.25), 0 -4px 16px rgba(0,0,0,0.05);
      backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px);
      box-sizing: border-box; overflow: hidden; transition: box-shadow 0.15s;
    }
    #th-pm-drag-dock.is-open { display: flex; }
    #th-pm-drag-dock.drag-outside { box-shadow: inset 0 0 0 2px var(--pm-active-border); }
    .th-pm-dock-header {
      font-size: 11px; font-weight: 600; color: var(--pm-subtext);
      margin-bottom: 6px; display: flex; justify-content: space-between; align-items: center; letter-spacing: 0.3px; flex-shrink: 0;
    }
    #th-pm-dock-grid { display: flex; flex-wrap: wrap; align-content: flex-start; gap: 6px; overflow-y: auto; flex: 1; padding-right: 2px; }
    .th-pm-dock-chip {
      display: inline-flex; align-items: center; gap: 5px; padding: 5px 9px; border-radius: 10px;
      background: var(--pm-bg); border: 1px solid var(--pm-border); color: var(--pm-text);
      font-size: 11.5px; font-weight: 500; max-width: 100%; box-sizing: border-box;
      transition: transform 0.15s, border-color 0.15s, background 0.15s, box-shadow 0.15s; user-select: none;
    }
    .th-pm-dock-chip svg { color: var(--pm-subtext); flex-shrink: 0; }
    .th-pm-dock-chip span.dock-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 130px; }
    .th-pm-dock-chip span.dock-cnt { font-size: 10.5px; color: var(--pm-subtext); }
    .th-pm-dock-chip.drag-over {
      border-color: var(--pm-active-border); background: var(--pm-active-bg);
      box-shadow: 0 0 0 2px var(--pm-active-border); transform: scale(1.04);
    }
    .th-pm-dock-chip.is-new-btn { border-style: dashed; color: var(--pm-subtext); cursor: pointer; }
    .th-pm-dock-chip.is-new-btn:hover { color: var(--pm-text); border-color: var(--pm-text); }

    .th-pm-group {
      margin-bottom: 10px; border: 1px solid var(--pm-border); border-radius: 14px;
      background: var(--pm-card); overflow: hidden; transition: box-shadow 0.15s, border-color 0.15s;
    }
    .th-pm-group.is-dragging-placeholder { border: 1.5px dashed var(--pm-active-border); opacity: 0.28; }
    .th-pm-group-header { padding: 9px 12px; font-weight: 600; font-size: 12.5px; display: flex; justify-content: space-between; align-items: center; cursor: pointer; user-select: none; gap: 6px; position: relative; }
    .th-pm-group-header.is-drag-mode { cursor: grab; touch-action: none; }
    .th-pm-group-title-wrap { display: flex; align-items: center; gap: 6px; color: var(--pm-text); min-width: 0; flex: 1; }
    .th-pm-group-title-wrap svg { color: var(--pm-subtext); flex-shrink: 0; }
    .th-pm-group-title-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .th-pm-group-count { font-size: 11px; color: var(--pm-subtext); font-weight: 400; flex-shrink: 0; }
    .th-pm-group-ops { display: flex; align-items: center; gap: 3px; flex-shrink: 0; }

    .th-pm-reason-pill {
      display: inline-flex; align-items: center; gap: 4px;
      padding: 2px 8px; border-radius: 9px; border: 1px solid var(--pm-border);
      background: transparent; color: var(--pm-subtext); font-size: 10.5px;
      cursor: pointer; white-space: nowrap; flex-shrink: 0;
    }
    .th-pm-reason-pill svg { flex-shrink: 0; }
    .th-pm-reason-pill:hover { background: var(--pm-hover); color: var(--pm-text); }
    .th-pm-reason-pill.bound {
      background: var(--pm-active-bg); border-color: var(--pm-active-border); color: var(--pm-active-border); font-weight: 600;
    }

    .th-pm-group-list { padding: 0 6px 6px; }
    .th-pm-item {
      display: flex; align-items: center; justify-content: space-between;
      padding: 7px 9px; border-radius: 10px; margin-top: 3px; gap: 6px;
      user-select: none; border: 1.5px solid transparent; transition: background 0.15s, border-color 0.15s;
    }
    .th-pm-item:hover { background: var(--pm-hover); }
    .th-pm-item.active { background: var(--pm-active-bg); border-color: var(--pm-active-border); font-weight: 600; }
    @keyframes th-pm-locate-flash {
      0%, 100% { box-shadow: 0 0 0 0 transparent; }
      25%, 70% { box-shadow: 0 0 0 2.5px var(--pm-active-border); }
    }
    .th-pm-item.is-locate-flash {
      animation: th-pm-locate-flash 1.4s ease;
    }
    .th-pm-active-tag {
      font-size: 10px; padding: 1px 6px; border-radius: 6px;
      background: var(--pm-active-border); color: #fff; font-weight: 500; flex-shrink: 0;
    }

    .th-pm-item.is-drag-mode { cursor: grab; touch-action: none; }
    .th-pm-item.is-dragging-placeholder {
      border: 1.5px dashed var(--pm-active-border) !important; background: transparent !important; opacity: 0.25 !important;
    }

    .th-pm-radio-dot {
      width: 15px; height: 15px; border-radius: 50%; border: 1.5px solid var(--pm-subtext);
      display: flex; align-items: center; justify-content: center; flex-shrink: 0; cursor: pointer;
    }
    .th-pm-radio-dot.checked { border-color: var(--pm-text); }
    .th-pm-radio-dot.checked::after { content: ''; width: 7px; height: 7px; border-radius: 50%; background: var(--pm-text); }

    .th-pm-item-name {
      flex: 1 1 auto; min-width: 0;
      display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2;
      line-height: 1.42; word-break: break-word;
    }
    .th-pm-item-ops { display: flex; gap: 0; align-items: center; flex: 0 0 auto; }
    .th-pm-mini-btn {
      background: transparent; border: none; color: var(--pm-subtext); cursor: pointer;
      padding: 4px; border-radius: 6px; display: flex; align-items: center; justify-content: center;
    }
    .th-pm-mini-btn:hover { background: var(--pm-hover); color: var(--pm-text); }
    .th-pm-mini-btn.is-active-check { color: var(--pm-active-border); }
    .th-pm-mini-btn.th-pm-item-reason { gap: 3px; padding: 4px 5px; }
    .th-pm-item-reason span {
      font-size: 10px; max-width: 56px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .th-pm-item-reason.is-bound { color: var(--pm-active-border); background: var(--pm-active-bg); }

    /* ================= 标签页 ================= */
    #th-pm-tabs {
      display: flex; gap: 2px; padding: 0 10px; flex-shrink: 0;
      border-bottom: 1px solid var(--pm-border);
    }
    .th-pm-tab {
      flex: 1; border: none; background: transparent; color: var(--pm-subtext);
      font-family: 'XPPRound', -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei UI", sans-serif;
      font-size: 13.5px; font-weight: 400; letter-spacing: 0.06em;
      padding: 9px 0 10px; cursor: pointer; position: relative;
      transition: color 0.16s, background 0.16s;
    }
    .th-pm-tab:hover { color: var(--pm-text); }
    .th-pm-tab.is-active { color: var(--pm-text); }
    .th-pm-tab.is-active::after {
      content: ''; position: absolute; left: 50%; transform: translateX(-50%);
      bottom: 0; width: 22px; height: 2.5px; border-radius: 99px;
      background: linear-gradient(90deg, #ff7091, var(--pm-active-border));
    }
    .th-pm-panel { display: none; flex-direction: column; flex: 1; min-height: 0; }
    .th-pm-panel.is-active { display: flex; }
    @keyframes thPmFadeUp { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
    .th-pm-panel-scroll { flex: 1; min-height: 0; overflow-y: auto; padding: 12px; }
    .th-pm-panel-scroll::-webkit-scrollbar { width: 4px; }
    .th-pm-panel-scroll::-webkit-scrollbar-thumb { background: var(--pm-border); border-radius: 4px; }

    .th-pm-sec { margin-bottom: 16px; }
    .th-pm-sec-head { display: flex; align-items: center; justify-content: space-between; margin: 0 2px 8px; }
    .th-pm-sec-title { font-size: 11.5px; font-weight: 700; color: var(--pm-subtext); letter-spacing: 0.05em; }
    .th-pm-count { font-size: 10.5px; color: var(--pm-subtext); }
    .th-pm-dim { color: var(--pm-subtext); font-size: 11.5px; }
    .th-pm-empty {
      padding: 22px 14px; text-align: center; color: var(--pm-subtext);
      font-size: 11.5px; line-height: 1.7; border: 1px dashed var(--pm-border);
      border-radius: 12px; background: var(--pm-card);
    }
    .th-pm-hint { font-size: 10.5px; color: var(--pm-subtext); line-height: 1.6; margin-top: 8px; padding: 0 2px; }
    .th-pm-hint b { color: var(--pm-text); font-weight: 600; }
    .th-pm-check { display: inline-flex; align-items: center; gap: 5px; font-size: 10.5px; color: var(--pm-subtext); cursor: pointer; }
    .th-pm-check input { width: 12px; height: 12px; accent-color: var(--pm-active-border); }

    .th-pm-chip {
      display: inline-flex; align-items: center; max-width: 150px; overflow: hidden;
      text-overflow: ellipsis; white-space: nowrap;
      padding: 2px 7px; border-radius: 7px; font-size: 10px;
      border: 1px solid var(--pm-border); color: var(--pm-subtext); background: var(--pm-card);
    }
    .th-pm-chip.is-on { color: var(--pm-active-border); border-color: var(--pm-active-border); background: var(--pm-active-bg); }
    .th-pm-chip.is-warn { color: #b46a3c; border-color: rgba(180, 106, 60, .45); background: rgba(180, 106, 60, .1); }

    /* ================= 绑定 ================= */
    .th-pm-bind-card {
      border: 1px solid var(--pm-border); background: var(--pm-card);
      border-radius: 14px; padding: 10px 12px; margin-bottom: 8px;
    }
    .th-pm-bind-row { display: flex; align-items: center; gap: 8px; }
    .th-pm-bind-kind {
      font-size: 9.5px; padding: 2px 6px; border-radius: 6px; flex-shrink: 0;
      border: 1px solid var(--pm-border); color: var(--pm-subtext);
    }
    .th-pm-bind-kind.chat { color: #0ea5e9; border-color: rgba(14, 165, 233, 0.5); }
    .th-pm-bind-kind.character { color: #a855f7; border-color: rgba(168, 85, 247, 0.5); }
    .th-pm-bind-name {
      font-size: 12.5px; font-weight: 600; color: var(--pm-text); flex: 1;
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .th-pm-bind-val { flex-shrink: 0; }
    .th-pm-bind-actions { display: flex; gap: 6px; margin-top: 8px; }
    .th-pm-select {
      flex: 1; min-width: 0; background: var(--pm-bg); color: var(--pm-text);
      border: 1px solid var(--pm-border); border-radius: 9px; padding: 5px 8px;
      font-size: 11.5px; outline: none;
    }
    .th-pm-select:focus { border-color: var(--pm-active-border); }
    .th-pm-list { display: flex; flex-direction: column; gap: 4px; }
    .th-pm-bind-item {
      display: flex; align-items: center; gap: 6px; padding: 7px 9px;
      border: 1px solid var(--pm-border); border-radius: 10px; background: var(--pm-card);
    }
    .th-pm-bind-nm { font-size: 11px; color: var(--pm-subtext); flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .th-pm-bind-p { font-size: 11px; color: var(--pm-text); max-width: 42%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

    /* ===== 分段控件 / 绑定树 ===== */
    .th-pm-seg {
      display: inline-flex; padding: 2px; gap: 2px; border-radius: 9px;
      background: var(--pm-hover); margin: 0 0 9px;
    }
    .th-pm-seg button {
      border: none; background: transparent; color: var(--pm-subtext); font-size: 10.5px;
      padding: 4px 10px; border-radius: 7px; cursor: pointer; font-family: inherit;
      transition: background 0.15s, color 0.15s;
    }
    .th-pm-seg button.is-on { background: var(--pm-bg); color: var(--pm-text); box-shadow: 0 1px 4px rgba(0, 0, 0, 0.14); }
    .th-pm-tree { display: flex; flex-direction: column; gap: 1px; }
    .th-pm-tree-folder {
      display: flex; align-items: center; gap: 5px; font-size: 11.5px; font-weight: 600;
      color: var(--pm-text); padding: 6px 0 3px;
    }
    .th-pm-tree-folder svg { color: var(--pm-active-border); opacity: 0.85; flex-shrink: 0; }
    .th-pm-tree-fnm { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .th-pm-tree-cnt { font-size: 9.5px; color: var(--pm-subtext); font-weight: 500; }
    .th-pm-tree-caret {
      width: 9px; height: 9px; flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center;
      color: var(--pm-subtext); transition: transform 0.16s; opacity: 0.8;
    }
    .th-pm-tree-caret::before { content: '▸'; font-size: 8px; line-height: 1; }
    .th-pm-tree-caret.is-open { transform: rotate(90deg); }
    .th-pm-tree-folder.is-toggle, .th-pm-tree-snap.is-toggle { cursor: pointer; border-radius: 6px; }
    .th-pm-tree-folder.is-toggle:hover, .th-pm-tree-snap.is-toggle:hover { background: var(--pm-hover); }
    .th-pm-tree-snap { display: flex; align-items: center; gap: 5px; padding: 4px 0 2px; min-width: 0; }
    .th-pm-tree-dot { width: 5px; height: 5px; border-radius: 50%; background: var(--pm-subtext); opacity: 0.5; flex-shrink: 0; }
    .th-pm-tree-snapnm { font-size: 11px; color: var(--pm-text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .th-pm-tree-bind { display: flex; align-items: center; gap: 5px; padding: 3px 0; font-size: 10.5px; color: var(--pm-subtext); min-width: 0; }
    .th-pm-tree-nm { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .th-pm-tree-arrow { opacity: 0.5; flex-shrink: 0; }
    .th-pm-tree-p { color: var(--pm-text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

    /* ================= 快照 ================= */
    .th-pm-snap-bar { display: flex; gap: 6px; margin-bottom: 10px; }
    .th-pm-snap-bar .th-pm-mini-input { flex: 1; min-width: 0; }
    .th-pm-snap-bar .th-pm-search-wrap { flex: 1; min-width: 0; }
    .th-pm-snap-search-input {
      width: 100%; box-sizing: border-box;
      background: var(--pm-card); border: 1px solid var(--pm-border); color: var(--pm-text);
      padding: 6px 28px 6px 10px; border-radius: 10px; outline: none; font-size: 12.5px; min-width: 0;
      font-family: inherit;
    }
    .th-pm-snap-search-input:focus { border-color: var(--pm-active-border); }
    .th-pm-snap-search-clear {
      display: none; position: absolute; right: 6px;
      width: 18px; height: 18px; border-radius: 50%; border: none; padding: 0;
      background: var(--pm-hover); color: var(--pm-subtext);
      cursor: pointer; align-items: center; justify-content: center;
      transition: background 0.15s, color 0.15s, transform 0.15s;
    }
    .th-pm-snap-search-clear svg { width: 11px; height: 11px; }
    .th-pm-snap-search-clear:hover { background: var(--pm-border); color: var(--pm-text); }
    .th-pm-snap-search-clear:active { transform: scale(0.9); }
    .th-pm-folder-plus { color: var(--pm-subtext); }
    .th-pm-folder-plus:hover { color: #ff7091; background: rgba(255, 112, 145, 0.12); }
    .th-pm-snap-path { display: flex; align-items: center; flex-wrap: wrap; gap: 2px; margin: 0 2px 10px; }
    .th-pm-crumb {
      border: none; background: transparent; color: var(--pm-subtext); font-size: 11px;
      padding: 2px 5px; border-radius: 6px; cursor: pointer;
    }
    .th-pm-crumb:hover { background: var(--pm-hover); color: var(--pm-text); }
    .th-pm-crumb.is-current { color: var(--pm-text); font-weight: 600; }
    .th-pm-crumb-sep { color: var(--pm-subtext); font-size: 10px; opacity: 0.6; }

    .th-pm-folder-card {
      display: flex; align-items: center; gap: 7px; padding: 9px 10px; margin-bottom: 5px;
      border: 1px solid var(--pm-border); border-radius: 11px; background: var(--pm-card);
      cursor: pointer; transition: border-color 0.15s, transform 0.15s;
    }
    .th-pm-folder-card:hover { border-color: var(--pm-active-border); transform: translateY(-1px); }
    .th-pm-folder-ic { display: flex; color: var(--pm-active-border); flex-shrink: 0; }
    .th-pm-folder-nm { flex: 1; font-size: 12px; font-weight: 600; color: var(--pm-text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .th-pm-folder-cnt { font-size: 10px; color: var(--pm-subtext); flex-shrink: 0; }

    .th-pm-snap-card {
      border: 1px solid var(--pm-border); border-radius: 13px; background: var(--pm-card);
      padding: 10px 12px; margin-bottom: 7px; transition: border-color 0.15s, box-shadow 0.15s;
    }
    .th-pm-snap-card:hover { border-color: var(--pm-active-border); box-shadow: 0 6px 18px -10px var(--pm-active-border); }
    .th-pm-snap-top { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
    .th-pm-snap-name { font-size: 12.5px; font-weight: 650; color: var(--pm-text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .th-pm-snap-time { font-size: 9.5px; color: var(--pm-subtext); flex-shrink: 0; font-variant-numeric: tabular-nums; }
    .th-pm-snap-meta { display: flex; flex-wrap: wrap; gap: 4px; margin: 7px 0 9px; }
    .th-pm-snap-ops { display: flex; flex-wrap: wrap; gap: 5px; justify-content: space-between; align-items: center; }
    .th-pm-snap-ops .th-pm-cardmenu-wrap { margin-left: auto; }
    .th-pm-snap-ops .th-pm-batch-btn { padding: 4px 9px; font-size: 10.5px; border-radius: 8px; }

    /* ===== 多级文件夹缩进 ===== */
    .th-pm-depth-guide {
      position: absolute; top: 7px; bottom: 7px; width: 1px;
      background: var(--pm-border); border-radius: 1px; pointer-events: none;
    }

    /* ===== 面包屑下拉 ===== */
    .th-pm-crumb-wrap { position: relative; display: inline-flex; align-items: center; gap: 1px; }
    .th-pm-crumb-caret {
      border: none; background: transparent; color: var(--pm-subtext); cursor: pointer;
      display: inline-flex; align-items: center; justify-content: center;
      padding: 1px; border-radius: 5px; opacity: 0.55; transition: opacity 0.15s, background 0.15s;
    }
    .th-pm-crumb-caret:hover { background: var(--pm-hover); opacity: 1; }
    .th-pm-crumb-caret svg { width: 11px; height: 11px; }
    .th-pm-crumb-wrap.is-open .th-pm-crumb-caret { opacity: 1; }
    .th-pm-crumb-menu {
      display: none; position: absolute; top: calc(100% + 5px); left: 0; z-index: 40;
      min-width: 170px; max-width: 250px; max-height: 264px; overflow-y: auto; padding: 5px;
      background: var(--pm-bg); border: 1px solid var(--pm-border); border-radius: 12px;
      box-shadow: 0 14px 34px -12px rgba(0, 0, 0, 0.45);
      backdrop-filter: blur(18px) saturate(150%);
    }
    .th-pm-crumb-menu::-webkit-scrollbar { width: 4px; }
    .th-pm-crumb-menu::-webkit-scrollbar-thumb { background: var(--pm-border); border-radius: 4px; }
    .th-pm-crumb-wrap.is-open .th-pm-crumb-menu { display: block; }
    .th-pm-cm-head {
      font-size: 9px; letter-spacing: 0.1em; text-transform: uppercase;
      color: var(--pm-subtext); opacity: 0.65; padding: 3px 7px 5px;
    }
    .th-pm-cm-empty { font-size: 11px; color: var(--pm-subtext); padding: 4px 8px; }
    .th-pm-cm-item {
      display: flex; align-items: center; gap: 5px; width: 100%; border: none; background: transparent;
      color: var(--pm-text); font-size: 11.5px; padding: 5px 7px; border-radius: 8px; cursor: pointer;
      text-align: left; font-family: inherit;
    }
    .th-pm-cm-item:hover { background: var(--pm-hover); }
    .th-pm-cm-item > svg { flex-shrink: 0; opacity: 0.6; }
    .th-pm-cm-pad { flex-shrink: 0; }
    .th-pm-cm-nm { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .th-pm-cm-new {
      display: block; width: 100%; margin-top: 3px; padding: 6px 7px; border: none;
      border-top: 1px dashed var(--pm-border); background: transparent;
      color: var(--pm-active-border); font-size: 11px; cursor: pointer; text-align: left; font-family: inherit;
    }
    .th-pm-cm-new:hover { background: var(--pm-hover); }

    /* ===== 卡片「⋯」菜单 ===== */
    .th-pm-cardmenu-wrap { position: relative; display: inline-flex; flex-shrink: 0; }
    .th-pm-cardmenu {
      display: none; position: absolute; right: 0; top: calc(100% + 4px); z-index: 45;
      min-width: 134px; padding: 4px; background: var(--pm-bg); border: 1px solid var(--pm-border);
      border-radius: 11px; box-shadow: 0 12px 30px -12px rgba(0, 0, 0, 0.5);
      backdrop-filter: blur(18px) saturate(150%);
    }
    .th-pm-cardmenu-wrap.is-open .th-pm-cardmenu { display: block; }
    .th-pm-cardmenu button {
      display: block; width: 100%; padding: 6px 9px; border: none; background: transparent;
      color: var(--pm-text); font-size: 11.5px; text-align: left; border-radius: 7px; cursor: pointer; font-family: inherit;
    }
    .th-pm-cardmenu button:hover { background: var(--pm-hover); }
    .th-pm-cardmenu button.danger { color: #ef4444; }

    /* ===== 快照批量选择 ===== */
    .th-pm-snap-card { position: relative; }
    .th-pm-snap-card.is-sel { border-color: var(--pm-active-border); box-shadow: inset 0 0 0 1px var(--pm-active-border); }
    .th-pm-check-dot {
      position: absolute; top: 9px; left: 9px; width: 15px; height: 15px; border-radius: 50%;
      border: 1.5px solid var(--pm-border); display: flex; align-items: center; justify-content: center;
      font-size: 9.5px; line-height: 1; color: #fff; background: var(--pm-card);
    }
    .th-pm-snap-card.is-sel .th-pm-check-dot { background: var(--pm-active-border); border-color: var(--pm-active-border); }
    .th-pm-snap-card.is-selectable .th-pm-snap-top,
    .th-pm-snap-card.is-selectable .th-pm-snap-meta,
    .th-pm-snap-card.is-selectable .th-pm-snap-ops,
    .th-pm-snap-card.is-sel .th-pm-snap-top,
    .th-pm-snap-card.is-sel .th-pm-snap-meta,
    .th-pm-snap-card.is-sel .th-pm-snap-ops { padding-left: 22px; }
    .th-pm-snap-batchbar {
      position: sticky; bottom: 0; display: flex; align-items: center; gap: 5px; flex-wrap: wrap;
      margin-top: 8px; padding: 8px; border: 1px solid var(--pm-border); border-radius: 12px;
      background: var(--pm-bg); box-shadow: 0 -8px 22px -14px rgba(0, 0, 0, 0.5); z-index: 6;
    }
    .th-pm-sel-count { font-size: 11px; color: var(--pm-subtext); margin-right: auto; }
    .th-pm-batch-btn.is-on { border-color: var(--pm-active-border); background: var(--pm-active-bg); color: var(--pm-text); }
    .th-pm-mv-nm { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin-left: 6px; }

    #th-pm-drag-ghost {
      position: fixed; pointer-events: none; z-index: 100005;
      background: var(--pm-bg); color: var(--pm-text); border: 1.5px solid var(--pm-active-border);
      padding: 8px 12px; border-radius: 12px; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 12.5px; font-weight: 500; box-shadow: var(--pm-shadow); display: none;
      transform: translate(-50%, -50%) scale(1.03);
      backdrop-filter: blur(20px) saturate(150%); -webkit-backdrop-filter: blur(20px) saturate(150%);
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis; box-sizing: border-box;
      transition: width 0.36s cubic-bezier(0.34, 1.56, 0.64, 1),
                  height 0.36s cubic-bezier(0.34, 1.56, 0.64, 1),
                  padding 0.36s cubic-bezier(0.34, 1.56, 0.64, 1),
                  border-radius 0.36s cubic-bezier(0.34, 1.56, 0.64, 1),
                  transform 0.36s cubic-bezier(0.34, 1.56, 0.64, 1),
                  background 0.2s;
    }
    #th-pm-drag-ghost.is-dock-dot {
      width: 18px !important; height: 18px !important; padding: 0 !important; border-radius: 50% !important;
      font-size: 0 !important; color: transparent !important;
      background: var(--pm-active-border) !important; border-color: #fff !important;
      box-shadow: 0 4px 14px rgba(99, 102, 241, 0.55) !important;
      transform: translate(-50%, -50%) scale(1.18);
    }

    .th-pm-modal-mask {
      position: absolute; inset: 0; background: rgba(0, 0, 0, 0.42); backdrop-filter: blur(5px);
      display: none; align-items: center; justify-content: center; z-index: 55; padding: 18px; box-sizing: border-box;
    }
    .th-pm-modal-card {
      width: 88%; max-width: 340px; max-height: 78%; overflow-y: auto;
      background: var(--pm-bg); border: 1px solid var(--pm-border); border-radius: 16px; padding: 14px;
      display: flex; flex-direction: column; gap: 9px; box-shadow: 0 16px 36px rgba(0,0,0,0.32); box-sizing: border-box;
    }
    .th-pm-modal-card::-webkit-scrollbar { width: 4px; }
    .th-pm-modal-card::-webkit-scrollbar-thumb { background: var(--pm-border); border-radius: 4px; }
    .th-pm-modal-head {
      display: flex; align-items: center; justify-content: space-between;
      position: sticky; top: -14px; margin: -14px -14px 2px; padding: 11px 14px 8px;
      background: var(--pm-bg); border-bottom: 1px solid var(--pm-border); z-index: 5;
      backdrop-filter: blur(18px);
    }
    .th-pm-modal-card input, .th-pm-modal-card textarea {
      width: 100%; box-sizing: border-box; background: var(--pm-card); border: 1px solid var(--pm-border);
      color: var(--pm-text); border-radius: 10px; padding: 7px 10px; font-size: 12px; outline: none; font-family: inherit;
    }
    .th-pm-modal-card input:focus, .th-pm-modal-card textarea:focus { border-color: var(--pm-active-border); }
    .th-pm-modal-tip { font-size: 11.5px; color: var(--pm-subtext); line-height: 1.5; }
    .th-pm-modal-msg {
      font-size: 12.5px; line-height: 1.55; color: var(--pm-text); white-space: pre-line;
      max-height: 40vh; overflow-y: auto; word-break: break-all; padding-right: 4px;
    }
    .th-pm-dc-btns { display: flex; gap: 6px; justify-content: flex-end; flex-wrap: wrap; }
    .th-pm-help-sec { background: var(--pm-card); border: 1px solid var(--pm-border); border-radius: 10px; padding: 9px 11px; font-size: 11.5px; line-height: 1.55; color: var(--pm-text); }
    .th-pm-help-title { font-weight: 600; font-size: 12px; margin-bottom: 5px; color: var(--pm-text); }
    .th-pm-help-sub { font-weight: 600; font-size: 11.5px; margin-top: 6px; margin-bottom: 2px; color: var(--pm-text); }
    .th-pm-help-txt { font-size: 11.5px; line-height: 1.55; color: var(--pm-text); padding-left: 10px; }
    .th-pm-help-sec code { background: rgba(128,128,128,0.2); padding: 1px 4px; border-radius: 4px; font-size: 11px; }

    .th-pm-move-list { display: flex; flex-direction: column; gap: 5px; max-height: 200px; overflow-y: auto; }
    .th-pm-move-opt {
      display: flex; align-items: center; justify-content: space-between; gap: 6px;
      padding: 8px 10px; border-radius: 10px; border: 1px solid var(--pm-border);
      background: var(--pm-card); color: var(--pm-text); font-size: 12px; cursor: pointer; text-align: left;
    }
    .th-pm-move-opt:hover { background: var(--pm-hover); }
    .th-pm-move-opt.is-current { border-color: var(--pm-active-border); background: var(--pm-active-bg); font-weight: 600; }

    #th-pm-resize-handle {
      position: absolute; right: 0; bottom: 0; width: 28px; height: 28px;
      cursor: nwse-resize; touch-action: none; z-index: 30;
      display: flex; align-items: flex-end; justify-content: flex-end; padding: 6px; box-sizing: border-box; opacity: 0.55;
    }
    #th-pm-resize-handle::after {
      content: ''; width: 10px; height: 10px; border-right: 2px solid var(--pm-subtext);
      border-bottom: 2px solid var(--pm-subtext); border-bottom-right-radius: 4px;
    }
  `;
  doc.head.appendChild(style);

  // ========== 5. 创建 DOM ==========
  const cfg = loadCfg();
  let batchMode = null;
  let dragMode = false;
  let hasAutoClassifyUndo = false;
  const selectedSet = new Set();
  const dragUndoStack = [];
  const dragRedoStack = [];

  const ball = doc.createElement('div');
  ball.id = 'th-pm-ball';
  ball.title = '点击打开/关闭预设管理器（靠近边缘自动吸附）';
  doc.documentElement.appendChild(ball);
  resolveBallIcon(cfg, ball);

  const ghost = doc.createElement('div');
  ghost.id = 'th-pm-drag-ghost';
  ghost.setAttribute('data-theme', cfg.theme);
  doc.documentElement.appendChild(ghost);

  function getViewport() {
    return { vw: doc.documentElement.clientWidth || win.innerWidth, vh: doc.documentElement.clientHeight || win.innerHeight };
  }

  function applyBallStyle() {
    const { vw } = getViewport();
    const s = cfg.ballSize;
    ball.style.width = `${s}px`;
    ball.style.height = `${s}px`;
    ball.style.opacity = cfg.ballOpacity;
    ball.style.top = cfg.ballTop;
    ball.style.display = cfg.showBall ? 'flex' : 'none';
    ball.classList.remove('docked-left', 'docked-right');

    if (cfg.ballSide === 'left') {
      ball.style.left = `${-s * 0.5}px`;
      ball.classList.add('docked-left');
    } else if (cfg.ballSide === 'right') {
      ball.style.left = `${vw - s * 0.5}px`;
      ball.classList.add('docked-right');
    } else {
      ball.style.left = cfg.ballLeft || `${vw - s - 20}px`;
    }
  }
  applyBallStyle();

  const overlay = doc.createElement('div');
  overlay.id = 'th-pm-overlay';
  overlay.innerHTML = `
    <div id="th-pm-window" data-theme="${cfg.theme}">
      <div id="th-pm-toast" title="点击关闭提示"></div>
      <div id="th-pm-header">
        <div id="th-pm-title-wrap">
          <div class="th-pm-logo">${ICONS.appleSolid}</div>
          <div class="th-pm-title-text">
            <div class="th-pm-title-main"><span>小熊猫的苹果</span><span class="th-pm-badge">1号</span></div>
            <div class="th-pm-title-sub">Preset Manager<span class="th-pm-ver ${IS_FALLBACK ? 'is-warn' : (RUN_VER === 'dev' ? 'is-dev' : '')}" title="${IS_FALLBACK ? `脚本里写的是 ${REQ_VER}，但拉取失败，已自动回退到 ${RUN_VER}；点击检测更新` : `当前运行版本 ${RUN_VER}；点击检测更新`}">${RUN_VER}</span></div>
          </div>
        </div>
        <div class="th-pm-actions">
          <button class="th-pm-icon-btn ${cfg.moreOpen ? 'is-open' : ''}" id="th-pm-more-btn" title="展开/收起功能栏">${ICONS.chevron}</button>
          <button class="th-pm-icon-btn" id="th-pm-palette-btn" title="外观与悬浮球美化">${ICONS.palette}</button>
          <button class="th-pm-icon-btn" id="th-pm-help-btn" title="使用帮助">${ICONS.help}</button>
          <button class="th-pm-icon-btn" id="th-pm-close" title="关闭">${ICONS.close}</button>

          <div id="th-pm-palette-pop">
            <div class="th-pm-pop-title">界面主题</div>
            <div class="th-pm-theme-pills">
              <div class="th-pm-pill ${cfg.theme === 'light' ? 'active' : ''}" data-t="light">日版白</div>
              <div class="th-pm-pill ${cfg.theme === 'dark' ? 'active' : ''}" data-t="dark">夜版黑</div>
              <div class="th-pm-pill ${cfg.theme === 'auto' ? 'active' : ''}" data-t="auto">自适应</div>
            </div>
            <div class="th-pm-pop-title"><span>悬浮球透明度</span><span id="th-pm-op-val">${Math.round(cfg.ballOpacity * 100)}%</span></div>
            <input type="range" class="th-pm-range" id="th-pm-opacity" min="0.1" max="1" step="0.05" value="${cfg.ballOpacity}" />
            <div class="th-pm-pop-title"><span>悬浮球大小</span><span id="th-pm-sz-val">${cfg.ballSize}px</span></div>
            <input type="range" class="th-pm-range" id="th-pm-ballsize" min="36" max="96" step="2" value="${cfg.ballSize}" />
            <div class="th-pm-pop-title">自定义悬浮球图片</div>
            <div class="th-pm-icon-row">
              <input type="text" class="th-pm-mini-input" id="th-pm-icon-url" placeholder="粘贴图片直链（留空恢复默认）..." value="${cfg.customBallIcon || ''}" />
              <button class="th-pm-mini-btn th-pm-icon-pick" id="th-pm-icon-pick" title="从本地选一张图（会缩到 256px 内，沿图片边沿显示，不套圆圈）">${ICONS.import || '＋'}</button>
              <input type="file" id="th-pm-icon-file" accept="image/*" style="display:none" />
            </div>
          </div>
        </div>
      </div>

      <div id="th-pm-tabs">
        <button class="th-pm-tab is-active" data-tab="presets">预设</button>
        <button class="th-pm-tab" data-tab="binding">绑定</button>
        <button class="th-pm-tab" data-tab="snap">快照</button>
      </div>

      <div id="th-pm-panel-presets" class="th-pm-panel is-active">
      <div id="th-pm-more-bar" class="${cfg.moreOpen ? 'is-open' : ''}">
        <button class="th-pm-hbar-btn" id="th-pm-dragmode-btn" title="分屏拖拽整理">${ICONS.hand}<span>拖拽</span></button>
        <button class="th-pm-hbar-btn" id="th-pm-classify-btn" title="按关键词一键分类">${ICONS.classify}<span>分类</span></button>
        <button class="th-pm-hbar-btn" id="th-pm-bind-reason-btn" title="一键匹配并绑定酒馆推理格式化预设">${ICONS.think}<span>绑定推理</span></button>
        <button class="th-pm-hbar-btn" id="th-pm-import-btn" title="后台导入预设 (.json)">${ICONS.import}<span>导入</span></button>
        <button class="th-pm-hbar-btn" id="th-pm-export-btn" title="批量导出预设">${ICONS.export}<span>导出</span></button>
        <button class="th-pm-hbar-btn" id="th-pm-delmode-btn" title="后台批量删除预设">${ICONS.trash}<span>删除</span></button>
      </div>

      <div id="th-pm-toolbar">
        <div class="th-pm-search-wrap">
          <input type="text" id="th-pm-search" placeholder="搜索预设..." />
          <button id="th-pm-search-clear" title="清空搜索内容">${ICONS.clear}</button>
        </div>
        <button id="th-pm-locate-btn" title="定位当前正在使用的预设">${ICONS.locate}</button>
        <button id="th-pm-add-folder">＋ 文件夹</button>
      </div>

      <div id="th-pm-batch-bar">
        <span id="th-pm-batch-tip">已选择 0 项</span>
        <div class="th-pm-batch-btns">
          <button class="th-pm-batch-btn cancel" id="th-pm-drag-undo" style="display:none;">↶ 撤回</button>
          <button class="th-pm-batch-btn cancel" id="th-pm-drag-redo" style="display:none;">↷ 恢复</button>
          <button class="th-pm-batch-btn" id="th-pm-batch-all">全选</button>
          <button class="th-pm-batch-btn" id="th-pm-batch-confirm">确认</button>
          <button class="th-pm-batch-btn cancel" id="th-pm-batch-cancel">取消</button>
        </div>
      </div>

      <div id="th-pm-body-wrap">
        <div id="th-pm-body"></div>
        <div id="th-pm-scroll-zone" title="此区域可上下滑动列表">
          <div class="th-pm-scroll-hint-pill">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="7 8 12 3 17 8"/><polyline points="7 16 12 21 17 16"/></svg>
            <span>可滑动</span>
          </div>
        </div>
      </div>

      <div id="th-pm-split-bar" title="上下拖动调整上下分区大小">
        <div class="th-pm-split-pill"></div>
      </div>

      <div id="th-pm-drag-dock">
        <div class="th-pm-dock-header">
          <span>所有文件夹（拖入此处归类）</span>
          <span>空白处进「未分类」</span>
        </div>
        <div id="th-pm-dock-grid"></div>
      </div>
      </div>

      <div id="th-pm-panel-binding" class="th-pm-panel"></div>
      <div id="th-pm-panel-snap" class="th-pm-panel"></div>

      <div id="th-pm-confirm-modal" class="th-pm-modal-mask">
        <div class="th-pm-modal-card">
          <div class="th-pm-pop-title" id="th-pm-confirm-title">确认操作</div>
          <div class="th-pm-modal-msg" id="th-pm-confirm-msg"></div>
          <div class="th-pm-dc-btns">
            <button class="th-pm-batch-btn cancel" id="th-pm-confirm-no">取消</button>
            <button class="th-pm-batch-btn" id="th-pm-confirm-yes">确定</button>
          </div>
        </div>
      </div>

      <div id="th-pm-conflict-modal" class="th-pm-modal-mask">
        <div class="th-pm-modal-card">
          <div class="th-pm-pop-title">导入重名提示</div>
          <div class="th-pm-modal-msg" id="th-pm-conflict-msg"></div>
          <div class="th-pm-dc-btns">
            <button class="th-pm-batch-btn cancel" id="th-pm-conflict-skip">跳过</button>
            <button class="th-pm-batch-btn" id="th-pm-conflict-rename">自动重命名保留副本</button>
            <button class="th-pm-batch-btn danger" id="th-pm-conflict-overwrite">覆盖原预设</button>
          </div>
        </div>
      </div>

      <div id="th-pm-prompt-modal" class="th-pm-modal-mask">
        <div class="th-pm-modal-card">
          <div class="th-pm-pop-title" id="th-pm-prompt-title">输入名称</div>
          <input type="text" id="th-pm-prompt-input" placeholder="请输入..." />
          <div class="th-pm-dc-btns">
            <button class="th-pm-batch-btn cancel" id="th-pm-prompt-no">取消</button>
            <button class="th-pm-batch-btn" id="th-pm-prompt-yes">确定</button>
          </div>
        </div>
      </div>

      <div id="th-pm-move-modal" class="th-pm-modal-mask">
        <div class="th-pm-modal-card">
          <div class="th-pm-pop-title" id="th-pm-move-title">快速归档</div>
          <div class="th-pm-modal-tip" id="th-pm-move-current"></div>
          <label style="display:flex;align-items:center;gap:6px;font-size:11.5px;cursor:pointer;color:var(--pm-text);">
            <input type="checkbox" id="th-pm-move-series" style="width:auto;" /> <span id="th-pm-move-series-label">同时将同前缀预设一并移入</span>
          </label>
          <div class="th-pm-move-list" id="th-pm-move-list"></div>
          <div class="th-pm-dc-btns">
            <button class="th-pm-batch-btn cancel" id="th-pm-move-new">+ 新建文件夹</button>
            <button class="th-pm-batch-btn cancel" id="th-pm-move-close">关闭</button>
          </div>
        </div>
      </div>

      <div id="th-pm-reason-modal" class="th-pm-modal-mask">
        <div class="th-pm-modal-card">
          <div class="th-pm-pop-title" id="th-pm-reason-title">推理格式化绑定</div>
          <div class="th-pm-modal-tip" id="th-pm-reason-current"></div>
          <div class="th-pm-move-list" id="th-pm-reason-list"></div>
          <div class="th-pm-pop-title" style="margin-top:4px;">新增酒馆推理格式化预设</div>
          <input type="text" id="th-pm-reason-new-name" placeholder="新预设名称（留空则自动使用当前分组名称）" />
          <input type="text" id="th-pm-reason-new-tag" placeholder="推理标签（填 think 即可自动生成 ）" />
          <div class="th-pm-dc-btns">
            <button class="th-pm-batch-btn cancel" id="th-pm-reason-unbind">解绑</button>
            <button class="th-pm-batch-btn cancel" id="th-pm-reason-close">关闭</button>
            <button class="th-pm-batch-btn" id="th-pm-reason-create">新增并绑定</button>
          </div>
        </div>
      </div>

      <div id="th-pm-help-modal" class="th-pm-modal-mask">
        <div class="th-pm-modal-card">
          <div class="th-pm-modal-head">
            <span class="th-pm-pop-title" style="font-size:13px;">使用指南</span>
            <button class="th-pm-mini-btn" id="th-pm-help-close-top" title="关闭">${ICONS.close}</button>
          </div>

          <div class="th-pm-help-sec">
            <div class="th-pm-help-title">版本与更新</div>
            <div class="th-pm-help-sub">• 当前运行版本：</div>
            <div class="th-pm-help-txt"><code>${RUN_VER}</code>${IS_FALLBACK ? `（脚本里写的是 <code>${REQ_VER}</code>，拉取失败，已自动回退）` : ''}
              <button class="th-pm-batch-btn" id="th-pm-check-update" style="margin-left:8px;padding:3px 9px;font-size:11px;">检测更新</button>
            </div>
            <div class="th-pm-help-sub">• 更新方法：</div>
            <div class="th-pm-help-txt">酒馆助手 → 脚本库 → 本脚本，把第一行的 <code>const VERSION = '...'</code> 整行替换成公告里给的版本号，保存后刷新酒馆。</div>
            <div class="th-pm-help-sub">• 更新失败会自愈：</div>
            <div class="th-pm-help-txt">版本号写错、或新版 tag 还没推上去时，会自动用回退版本启动，不会白屏；这种情况下标题右侧的版本号会变成橙色。</div>
            <div class="th-pm-help-sub">• 检测更新：</div>
            <div class="th-pm-help-txt">点标题右侧的版本号，或点上面的「检测更新」按钮，会去线上比对最新版本：有新版本会弹窗告诉你最新版号和要替换的那一行（点「确定」还能把新版本号复制走），已是最新则直接提示，不会改你任何设置。</div>
            <div class="th-pm-help-sub">• 悬浮球图片：</div>
            <div class="th-pm-help-txt">外观面板里可以填图片直链，也可以点右侧文件夹按钮「本地选图」直接选一张图（自动缩到 256px 以内再存，不会撑爆本地存储）。图片按原始比例、沿自身轮廓显示，不裁圆、不加底框。</div>
          </div>

          <div class="th-pm-help-sec">
            <div class="th-pm-help-title">作者与免费声明</div>
            <div class="th-pm-help-sub">• 脚本作者：</div>
            <div class="th-pm-help-txt">discord@小熊猫卷饼</div>
            <div class="th-pm-help-sub">• 免费声明：</div>
            <div class="th-pm-help-txt">本脚本免费发布于 Discord。如果你是通过闲鱼、淘宝、代购或任何付费渠道购买获得的，说明你被骗了，请立即申请退款并举报倒卖者。</div>
          </div>

          <div class="th-pm-help-sec">
            <div class="th-pm-help-title">1. 插件核心能力（纯本地运行）</div>
            <div class="th-pm-help-txt">本插件完全运行在你的浏览器本地前端，所有数据仅保存在当前设备中，不上传任何第三方服务器。</div>
            <div class="th-pm-help-sub">• 后台预设管理：</div>
            <div class="th-pm-help-txt">无需切换当前正在对话的预设，即可在后台直接导入（支持点击选择或直接拖入 .json 文件，重名时可选择覆盖/自动重命名/跳过）、完整复制（含正则与酒馆助手配置）、重命名、批量导出或彻底删除预设。</div>
            <div class="th-pm-help-sub">• 定位当前与文件夹管理：</div>
            <div class="th-pm-help-txt">点击搜索栏旁的准星图标可一键展开并定位到当前正在使用的预设；预设区是<b>单层分类</b>（新建文件夹只建一层，需要嵌套请去快照区），支持重命名与解散分组（删除非空分组时会自动将预设移入上一层，绝不误删预设本体）；支持一键按关键词自动分类，并支持撤回与恢复。</div>
          </div>

          <div class="th-pm-help-sec">
            <div class="th-pm-help-title">2. 分屏拖拽与快速归档</div>
            <div class="th-pm-help-sub">• 上下分屏拖拽模式：</div>
            <div class="th-pm-help-txt">点击功能栏「拖拽」后，界面自动变为上下分屏——上半屏浏览预设，下半屏固定展示所有文件夹，中间拉杆可自由调节上下分区大小。右侧 1/4 区域为专属上下滑动区（开启分屏时会闪烁 1.5 秒提示）。拖动触发下方文件夹时预设块会缩成小点以免遮挡；未拖入下半屏区域时松手自动回归原分组。</div>
            <div class="th-pm-help-sub">• 快速归档弹窗：</div>
            <div class="th-pm-help-txt">点击预设右侧的文件夹移动图标，可查看各分组当前的预设数量与推理绑定状态，支持一键将同前缀的整套预设一并移入目标文件夹。</div>
          </div>

          <div class="th-pm-help-sec">
            <div class="th-pm-help-title">3. 推理格式化预设联动</div>
            <div class="th-pm-help-sub">• 一键匹配：</div>
            <div class="th-pm-help-txt">点功能栏「绑定推理」可按名称自动匹配分组与酒馆里的推理格式化预设；也可以点分组右侧的推理标签手动绑定或直接新建（新名称留空会自动用分组名当预设名）。</div>
            <div class="th-pm-help-sub">• 分组默认与单个覆盖：</div>
            <div class="th-pm-help-txt">日常就按<b>分组</b>分配推理预设——在分组标题右侧的推理标签上绑一次，这组里的所有预设都跟着用，分类（同一作者的不同版本）搬来搬去也不会丢推理绑定。只有个别预设需要例外时，才会在它的行上单独挂一个推理标签；没单独绑定的预设不再显示空的推理按钮，列表更干净。</div>
            <div class="th-pm-help-sub">• 切换同步：</div>
            <div class="th-pm-help-txt">绑定后，无论在本窗口还是酒馆原下拉框切换该分组的预设，都会自动同步切换对应的推理格式化预设。</div>
            <div class="th-pm-help-sub">• 互不串味：</div>
            <div class="th-pm-help-txt">给某个<b>不是当前正在用</b>的预设改推理绑定，只会写进它自己的绑定，不会动你当前生效的推理预设；只有切到那个预设时才生效。分组默认值也只对"没有单独绑定"的预设起作用。</div>
          </div>

          <div class="th-pm-help-sec">
            <div class="th-pm-help-title">4. 角色 / 聊天绑定快照</div>
            <div class="th-pm-help-sub">• 只绑快照：</div>
            <div class="th-pm-help-txt">绑定对象统一是<b>快照</b>——因为一份快照里已经装了预设本体、条目与分组开关、正则 / 脚本、推理预设，绑一个就等于整套定稿；直接绑预设只切了个名字，反而不完整。旧版「直接绑预设」的记录会保留且继续生效，在清单里标成橙色，建议改成快照。</div>
            <div class="th-pm-help-sub">• 优先级：</div>
            <div class="th-pm-help-txt"><b>聊天 &gt; 角色</b>。角色绑定给整套对话兜底；某个聊天想单独用别的快照，就给它单独绑聊天——哪怕角色绑的是快照1，这个聊天仍会用快照2；这个聊天没单独绑时才回落到角色的快照。</div>
            <div class="th-pm-help-sub">• 自动套用：</div>
            <div class="th-pm-help-txt">绑定面板右上角「切聊天时自动套用」默认开启。切角色 / 切聊天（包括点开一条旧聊天、新建聊天里的第一条消息）后，插件会先逐项比对当前状态与绑定快照——预设、条目开关、分组开关、预设正则、预设脚本、推理，只要有一项不符就自动还原，效果和手动点一次「还原」完全一致；酒馆自己异步切预设会晚几百毫秒，所以会在几秒内复查几轮，直到对齐为止，仍不齐会弹提示让你手动还原。</div>
            <div class="th-pm-help-sub">• 绑定清单：</div>
            <div class="th-pm-help-txt">「按对象」看每个角色/聊天绑了哪份快照；「按快照」按快照区的文件夹分层展开——顶层只列文件夹和里面的快照数量，点文件夹展开下一层，点快照再展开「谁在用它」，跟快照页的目录结构一一对应，快照再多也不会拉成一条长龙。快照被删掉时，指向它的绑定会一起清掉，不会悄悄退化成「只切预设」。</div>
          </div>

          <div class="th-pm-help-sec">
            <div class="th-pm-help-title">5. 快照库（含多级文件夹）</div>
            <div class="th-pm-help-sub">• 快照里存了什么：</div>
            <div class="th-pm-help-txt">只记<b>状态</b>，不存预设本体：当前预设名、<b>每条预设条目的开关</b>、<b>酒馆助手的条目分组及各组开关</b>、推理格式化预设、<b>预设正则</b>与<b>预设脚本</b>的开关，以及当时的角色与聊天。快照不是预设备份，不复制正文和参数；预设本体被删掉时，快照会提示找不到该预设，而不是凭空重建一个。</div>
            <div class="th-pm-help-sub">• 只记「跟着预设走」的那部分：</div>
            <div class="th-pm-help-txt">正则和脚本有全局、角色、预设三种作用域。<b>快照只记录预设作用域</b>（挂在预设身上的那部分），全局和角色作用域是所有预设、所有聊天共用的，不采集也不还原——这样还原一份快照绝不会顺带改到别的预设或别的角色。卡片上的「预设正则 1/2」「预设脚本 1/2」就是这份记录。</div>
            <div class="th-pm-help-sub">• 条目与分组：</div>
            <div class="th-pm-help-txt">用酒馆助手给预设条目分了组（整组可以一键开关）的，快照会把分组名单和每组开/关一起记下来；还原时只改「开关」和「分组状态」，不动提示词内容、顺序和其它参数。卡片上的「条目 8/12」「分组 5 · 2 关」就是这份记录。采集和还原都走酒馆正在用的实时数据，所以刚在界面上开关完、还没手动保存的分组状态也能记住；预设里原本没有分组字段的，还原时不会凭空塞一个陌生字段进去。</div>
            <div class="th-pm-help-sub">• 多级分类：</div>
            <div class="th-pm-help-txt">快照区可以任意建多级文件夹（如 <code>古代 / 战斗 / 嘻嘻哈哈老师</code>）。进入某一层后，点文件夹卡上的 <b>＋</b> 就是在它下面建子文件夹；面包屑上的 <b>⌄</b> 可以跨级跳，也能「在此新建文件夹」。删除文件夹只会把里面的快照上移，不会删快照。</div>
            <div class="th-pm-help-sub">• 还原与绑定：</div>
            <div class="th-pm-help-txt">「还原」会切到快照里的预设，并把条目/分组开关、预设正则/预设脚本/推理一起恢复（全局与角色作用域不碰）；「绑到当前聊天 / 绑到当前角色」让对象一进来就直接用这套状态。搜索框有字时右侧会出现一键清空。</div>
          </div>

          <div class="th-pm-dc-btns">
            <button class="th-pm-batch-btn" id="th-pm-help-close">我知道了</button>
          </div>
        </div>
      </div>

      <input type="file" id="th-pm-file-input" accept=".json" style="display:none" multiple />
      <div id="th-pm-resize-handle" title="拖拽右下角缩放窗口"></div>
    </div>
  `;
  doc.documentElement.appendChild(overlay);

  const winEl = overlay.querySelector('#th-pm-window');
  const palettePop = overlay.querySelector('#th-pm-palette-pop');
  const moreBar = overlay.querySelector('#th-pm-more-bar');
  const moreBtn = overlay.querySelector('#th-pm-more-btn');
  const bodyEl = winEl.querySelector('#th-pm-body');
  const scrollZoneEl = winEl.querySelector('#th-pm-scroll-zone');
  const splitBarEl = winEl.querySelector('#th-pm-split-bar');
  const dragDockEl = winEl.querySelector('#th-pm-drag-dock');
  const dockGridEl = winEl.querySelector('#th-pm-dock-grid');
  const toastEl = winEl.querySelector('#th-pm-toast');
  const helpModal = winEl.querySelector('#th-pm-help-modal');
  const searchInput = winEl.querySelector('#th-pm-search');
  const searchClearBtn = winEl.querySelector('#th-pm-search-clear');
  let toastTimer = null;

  toastEl.addEventListener('click', () => { toastEl.className = ''; clearTimeout(toastTimer); });

  function showToast(msg, type = 'success') {
    toastEl.textContent = msg;
    toastEl.className = type === 'error' ? 'show error' : 'show';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.className = ''; }, type === 'error' ? 4500 : 2800);
  }

  function showConfirm(title, msg, isDanger = false) {
    return new Promise((resolve) => {
      const modal = winEl.querySelector('#th-pm-confirm-modal');
      const yesBtn = winEl.querySelector('#th-pm-confirm-yes');
      const noBtn = winEl.querySelector('#th-pm-confirm-no');
      const msgEl = winEl.querySelector('#th-pm-confirm-msg');
      winEl.querySelector('#th-pm-confirm-title').textContent = title;
      msgEl.textContent = msg;
      msgEl.scrollTop = 0;
      yesBtn.className = isDanger ? 'th-pm-batch-btn danger' : 'th-pm-batch-btn';
      modal.style.display = 'flex';
      const cleanup = (res) => { modal.style.display = 'none'; yesBtn.onclick = null; noBtn.onclick = null; resolve(res); };
      yesBtn.onclick = () => cleanup(true);
      noBtn.onclick = () => cleanup(false);
    });
  }

  function showImportConflictModal(presetName) {
    return new Promise((resolve) => {
      const modal = winEl.querySelector('#th-pm-conflict-modal');
      const msgEl = winEl.querySelector('#th-pm-conflict-msg');
      const skipBtn = winEl.querySelector('#th-pm-conflict-skip');
      const renameBtn = winEl.querySelector('#th-pm-conflict-rename');
      const overwriteBtn = winEl.querySelector('#th-pm-conflict-overwrite');
      msgEl.textContent = `检测到酒馆中已存在同名预设「${presetName}」。\n请选择如何处理本次导入：`;
      modal.style.display = 'flex';
      const cleanup = (res) => {
        modal.style.display = 'none';
        skipBtn.onclick = null;
        renameBtn.onclick = null;
        overwriteBtn.onclick = null;
        resolve(res);
      };
      skipBtn.onclick = () => cleanup('skip');
      renameBtn.onclick = () => cleanup('rename');
      overwriteBtn.onclick = () => cleanup('overwrite');
    });
  }

  function showPrompt(title, defaultValue = '', placeholder = '请输入...') {
    return new Promise((resolve) => {
      const modal = winEl.querySelector('#th-pm-prompt-modal');
      const input = winEl.querySelector('#th-pm-prompt-input');
      const yesBtn = winEl.querySelector('#th-pm-prompt-yes');
      const noBtn = winEl.querySelector('#th-pm-prompt-no');
      winEl.querySelector('#th-pm-prompt-title').textContent = title;
      input.placeholder = placeholder;
      input.value = defaultValue;
      modal.style.display = 'flex';
      setTimeout(() => { input.focus(); input.select(); }, 30);
      const cleanup = (val) => { modal.style.display = 'none'; yesBtn.onclick = null; noBtn.onclick = null; input.onkeydown = null; resolve(val); };
      yesBtn.onclick = () => cleanup(input.value);
      noBtn.onclick = () => cleanup(null);
      input.onkeydown = (e) => {
        if (e.key === 'Enter') { e.preventDefault(); cleanup(input.value); }
        else if (e.key === 'Escape') { e.preventDefault(); cleanup(null); }
      };
    });
  }

  function applyDockHeight() {
    if (!dragMode) return;
    const totalAvail = Math.max(200, bodyEl.offsetHeight + dragDockEl.offsetHeight);
    const ratio = Math.max(0.18, Math.min(0.62, cfg.dockRatio || 0.30));
    const targetDockH = Math.max(76, Math.min(totalAvail - 96, Math.round(totalAvail * ratio)));
    dragDockEl.style.height = `${targetDockH}px`;
  }

  function applyWindowBounds() {
    const { vw, vh } = getViewport();
    const maxW = Math.max(280, vw - 24);
    const maxH = Math.max(280, vh - 24);
    winEl.style.maxWidth = `${maxW}px`;
    winEl.style.maxHeight = `${maxH}px`;
    winEl.style.width = `${Math.min(cfg.winWidth, maxW)}px`;
    winEl.style.height = `${Math.min(cfg.winHeight, maxH)}px`;
    if (dragMode) win.requestAnimationFrame(applyDockHeight);
  }
  applyWindowBounds();
  const onWinResize = () => { applyBallStyle(); applyWindowBounds(); };
  win.addEventListener('resize', onWinResize);
  cleanupCallbacks.push(() => win.removeEventListener('resize', onWinResize));

  function toggleWindow(forceState) {
    const isOpen = typeof forceState === 'boolean' ? forceState : overlay.style.display !== 'flex';
    if (isOpen) {
      applyWindowBounds();
      overlay.style.display = 'flex';
      batchMode = null; dragMode = false; selectedSet.clear();
      palettePop.classList.remove('is-open');
      updateModeBars();
      renderList();
      if (pmFeatures) { try { pmFeatures.refresh(); } catch {} }
    } else {
      overlay.style.display = 'none';
    }
  }

  const nativeSelect = getSelectEl();
  if (nativeSelect) {
    const onNativePresetChange = () => {
      const cur = getCurrentPresetName();
      if (cur) syncReasoningForPreset(cur);
      if (overlay.style.display === 'flex') renderList();
    };
    nativeSelect.addEventListener('change', onNativePresetChange);
    cleanupCallbacks.push(() => nativeSelect.removeEventListener('change', onNativePresetChange));
  }

  /** v6 的推理绑定是按分组存的，迁移为「每个预设一份独立绑定 + 分组默认」 */
  async function migrateReasoningBindings() {
    const d = loadFolderData();
    if (d.groupReasoningMigrated) return;
    const presets = await getPresetList();
    if (!presets.length) return;
    const fromGroup = {};
    Object.keys(d.reasoningMap).forEach(key => {
      if (!presets.includes(key)) { fromGroup[key] = d.reasoningMap[key]; delete d.reasoningMap[key]; }
    });
    Object.keys(fromGroup).forEach(group => {
      if (!d.groupReasoningMap[group]) d.groupReasoningMap[group] = fromGroup[group];
      presets.forEach(p => {
        if (d.reasoningMap[p]) return;
        if (getPresetGroupInfo(p, d).label === group) d.reasoningMap[p] = fromGroup[group];
      });
    });
    d.groupReasoningMigrated = true;
    saveFolderData(d);
  }
  migrateReasoningBindings().catch(() => {});

  // ========== 6. 左下角菜单与扩展栏 ==========
  function injectBottomMenu() {
    const menuContent = doc.querySelector('#options .options-content');
    if (!menuContent || doc.getElementById('th-pm-menu-item')) return;
    const item = doc.createElement('a');
    item.id = 'th-pm-menu-item';
    item.className = 'interactable';
    item.style.display = cfg.showInMenu ? 'flex' : 'none';
    item.innerHTML = `<i class="fa-solid fa-folder-open"></i><span>预设独立管理</span>`;
    item.addEventListener('click', () => {
      const optMenu = doc.getElementById('options');
      if (optMenu) optMenu.style.display = 'none';
      toggleWindow(true);
    });
    menuContent.appendChild(item);
  }
  injectBottomMenu();

  function injectExtEntry() {
    const extContainer = doc.querySelector('#extensions_settings, #extensions_settings2');
    if (!extContainer || doc.getElementById('th-pm-ext-entry')) return;
    const extEntry = doc.createElement('div');
    extEntry.id = 'th-pm-ext-entry';
    extEntry.className = 'inline-drawer';
    extEntry.innerHTML = `
      <div class="inline-drawer-toggle inline-drawer-header">
        <b>预设独立管理器</b>
        <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
      </div>
      <div class="inline-drawer-content" style="padding: 8px; display:none;">
        <button id="th-pm-ext-open-btn" class="menu_button" style="width:100%; margin-bottom:8px;">打开预设管理页面</button>
        <label style="display:flex; align-items:center; gap:6px; font-size:12px; margin-bottom:6px; cursor:pointer;">
          <input type="checkbox" id="th-pm-ext-show-ball" ${cfg.showBall ? 'checked' : ''} /> 显示悬浮球图标
        </label>
        <label style="display:flex; align-items:center; gap:6px; font-size:12px; cursor:pointer;">
          <input type="checkbox" id="th-pm-ext-show-menu" ${cfg.showInMenu ? 'checked' : ''} /> 出现在左下角菜单里
        </label>
      </div>
    `;
    extContainer.appendChild(extEntry);
    extEntry.querySelector('#th-pm-ext-open-btn').addEventListener('click', () => toggleWindow(true));
    extEntry.querySelector('#th-pm-ext-show-ball').addEventListener('change', (e) => {
      cfg.showBall = e.target.checked; saveCfg(cfg); applyBallStyle();
    });
    extEntry.querySelector('#th-pm-ext-show-menu').addEventListener('change', (e) => {
      cfg.showInMenu = e.target.checked; saveCfg(cfg);
      const m = doc.getElementById('th-pm-menu-item');
      if (m) m.style.display = cfg.showInMenu ? 'flex' : 'none';
    });
  }
  injectExtEntry();

  if (doc.body) {
    const menuObserver = new MutationObserver(() => {
      injectBottomMenu();
      injectExtEntry();
    });
    menuObserver.observe(doc.body, { childList: true, subtree: true });
    cleanupCallbacks.push(() => menuObserver.disconnect());
  }

  // ========== 7. 悬浮球拖拽与边缘半隐藏吸附 ==========
  let ballDragging = false, ballMoved = false, ox = 0, oy = 0, bsX = 0, bsY = 0;
  ball.addEventListener('pointerdown', (e) => {
    ballDragging = true; ballMoved = false; bsX = e.clientX; bsY = e.clientY;
    ball.style.transition = 'none';
    const rect = ball.getBoundingClientRect();
    ox = e.clientX - rect.left; oy = e.clientY - rect.top;
    try { ball.setPointerCapture(e.pointerId); } catch {}
  });
  ball.addEventListener('pointermove', (e) => {
    if (!ballDragging) return;
    if (Math.hypot(e.clientX - bsX, e.clientY - bsY) > 4) ballMoved = true;
    if (!ballMoved) return;
    const { vh } = getViewport();
    ball.style.left = `${e.clientX - ox}px`;
    ball.style.top = `${Math.max(10, Math.min(vh - cfg.ballSize - 10, e.clientY - oy))}px`;
    ball.classList.remove('docked-left', 'docked-right');
  });
  ball.addEventListener('pointerup', (e) => {
    if (!ballDragging) return;
    ballDragging = false;
    try { ball.releasePointerCapture(e.pointerId); } catch {}
    ball.style.transition = '';
    if (!ballMoved) { toggleWindow(); return; }
    const { vw } = getViewport();
    const rect = ball.getBoundingClientRect();
    cfg.ballTop = `${rect.top}px`;
    if (rect.left <= 60) cfg.ballSide = 'left';
    else if (vw - rect.right <= 60) cfg.ballSide = 'right';
    else { cfg.ballSide = 'free'; cfg.ballLeft = `${rect.left}px`; }
    saveCfg(cfg); applyBallStyle();
  });

  // ========== 8. 窗口右下角缩放 & 手动拖拉分区条 ==========
  const resizeHandle = winEl.querySelector('#th-pm-resize-handle');
  let resizing = false, rX = 0, rY = 0, rW = 0, rH = 0;
  resizeHandle.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    resizing = true; rX = e.clientX; rY = e.clientY; rW = winEl.offsetWidth; rH = winEl.offsetHeight;
    try { resizeHandle.setPointerCapture(e.pointerId); } catch {}
  });
  resizeHandle.addEventListener('pointermove', (e) => {
    if (!resizing) return;
    const { vw, vh } = getViewport();
    winEl.style.width = `${Math.max(280, Math.min(vw - 24, rW + (e.clientX - rX) * 2))}px`;
    winEl.style.height = `${Math.max(280, Math.min(vh - 24, rH + (e.clientY - rY) * 2))}px`;
    if (dragMode) applyDockHeight();
  });
  const endResize = (e) => {
    if (!resizing) return;
    resizing = false;
    try { resizeHandle.releasePointerCapture(e.pointerId); } catch {}
    cfg.winWidth = winEl.offsetWidth; cfg.winHeight = winEl.offsetHeight; saveCfg(cfg);
  };
  resizeHandle.addEventListener('pointerup', endResize);
  resizeHandle.addEventListener('pointercancel', endResize);

  let splitting = false, sStartY = 0, sStartDockH = 0, sTotalH = 0;
  splitBarEl.addEventListener('pointerdown', (e) => {
    if (!dragMode) return;
    e.preventDefault(); e.stopPropagation();
    splitting = true;
    sStartY = e.clientY;
    sStartDockH = dragDockEl.offsetHeight;
    sTotalH = Math.max(200, bodyEl.offsetHeight + sStartDockH);
    splitBarEl.classList.add('is-dragging');
    try { splitBarEl.setPointerCapture(e.pointerId); } catch {}
  });
  splitBarEl.addEventListener('pointermove', (e) => {
    if (!splitting) return;
    e.preventDefault();
    const dy = e.clientY - sStartY;
    const newDockH = Math.max(72, Math.min(sTotalH - 96, sStartDockH - dy));
    dragDockEl.style.height = `${newDockH}px`;
    cfg.dockRatio = newDockH / sTotalH;
  });
  const endSplit = (e) => {
    if (!splitting) return;
    splitting = false;
    splitBarEl.classList.remove('is-dragging');
    try { splitBarEl.releasePointerCapture(e.pointerId); } catch {}
    saveCfg(cfg);
  };
  splitBarEl.addEventListener('pointerup', endSplit);
  splitBarEl.addEventListener('pointercancel', endSplit);

  // ========== 8.5 右侧 1/4 专属滑动区交互 ==========
  let szDragging = false, szMoved = false, szStartX = 0, szStartY = 0, szStartScroll = 0;
  let szLastY = 0, szLastTime = 0, szVelocity = 0, szInertiaRaf = null;

  function stopSzInertia() {
    if (szInertiaRaf) { win.cancelAnimationFrame(szInertiaRaf); szInertiaRaf = null; }
  }

  scrollZoneEl.addEventListener('wheel', (e) => {
    if (!dragMode) return;
    e.preventDefault();
    stopSzInertia();
    bodyEl.scrollTop += e.deltaY;
  }, { passive: false });

  scrollZoneEl.addEventListener('pointerdown', (e) => {
    if (!dragMode) return;
    e.preventDefault();
    e.stopPropagation();
    stopSzInertia();
    szDragging = true;
    szMoved = false;
    szStartX = e.clientX;
    szStartY = e.clientY;
    szLastY = e.clientY;
    szLastTime = performance.now();
    szVelocity = 0;
    szStartScroll = bodyEl.scrollTop;
    try { scrollZoneEl.setPointerCapture(e.pointerId); } catch {}
  });

  scrollZoneEl.addEventListener('pointermove', (e) => {
    if (!szDragging) return;
    e.preventDefault();
    const dy = e.clientY - szStartY;
    if (Math.abs(dy) > 4 || Math.abs(e.clientX - szStartX) > 4) szMoved = true;
    if (!szMoved) return;

    const now = performance.now();
    const dt = Math.max(8, now - szLastTime);
    szVelocity = (szLastY - e.clientY) / dt;
    szLastY = e.clientY;
    szLastTime = now;
    bodyEl.scrollTop = szStartScroll - dy;
  });

  const endScrollZone = (e) => {
    if (!szDragging) return;
    szDragging = false;
    try { scrollZoneEl.releasePointerCapture(e.pointerId); } catch {}

    if (!szMoved) {
      scrollZoneEl.style.pointerEvents = 'none';
      const under = doc.elementFromPoint(e.clientX, e.clientY);
      scrollZoneEl.style.pointerEvents = '';
      const btn = under && under.closest('button');
      if (btn) btn.click();
      return;
    }

    let v = szVelocity * 14;
    if (Math.abs(v) > 0.6) {
      const tick = () => {
        if (Math.abs(v) < 0.3) { szInertiaRaf = null; return; }
        bodyEl.scrollTop += v;
        v *= 0.92;
        szInertiaRaf = win.requestAnimationFrame(tick);
      };
      szInertiaRaf = win.requestAnimationFrame(tick);
    }
  };
  scrollZoneEl.addEventListener('pointerup', endScrollZone);
  scrollZoneEl.addEventListener('pointercancel', endScrollZone);

  // ========== 9. 帮助弹窗 ==========
  winEl.querySelector('#th-pm-help-btn').addEventListener('click', () => { helpModal.style.display = 'flex'; });
  winEl.querySelector('#th-pm-help-close').addEventListener('click', () => { helpModal.style.display = 'none'; });
  winEl.querySelector('#th-pm-help-close-top').addEventListener('click', () => { helpModal.style.display = 'none'; });

  // ========== 10. 推理格式化绑定弹窗 & 快速归档弹窗 ==========
  const reasonModal = winEl.querySelector('#th-pm-reason-modal');
  const reasonListEl = winEl.querySelector('#th-pm-reason-list');
  const reasonNewNameEl = winEl.querySelector('#th-pm-reason-new-name');
  const reasonNewTagEl = winEl.querySelector('#th-pm-reason-new-tag');
  let activeReasonTarget = { type: 'group', name: '' };

  function openReasoningModal(target) {
    activeReasonTarget = typeof target === 'string' ? { type: 'group', name: target } : target;
    const data = loadFolderData();
    const isPreset = activeReasonTarget.type === 'preset';
    const name = activeReasonTarget.name;
    const groupLabel = isPreset ? getPresetGroupInfo(name, data).label : name;
    const ownBound = isPreset ? (data.reasoningMap[name] || '') : (data.groupReasoningMap[name] || '');
    const inherited = (isPreset && !ownBound) ? (data.groupReasoningMap[groupLabel] || '') : '';
    const displayed = ownBound || inherited;
    const allReasons = getReasoningPresets();

    winEl.querySelector('#th-pm-reason-title').textContent = isPreset
      ? `推理格式化 · ${name}`
      : `推理格式化 · 分组默认 · ${name}`;
    winEl.querySelector('#th-pm-reason-current').textContent = isPreset
      ? (ownBound
        ? `该预设已单独绑定：「${ownBound}」，只在切换到此预设时生效。`
        : (inherited ? `未单独绑定，当前继承分组「${groupLabel}」的默认值：「${inherited}」` : '该预设尚未绑定推理格式化预设'))
      : (ownBound ? `分组默认：「${ownBound}」，只对没有单独绑定的预设生效` : '尚未设置分组默认值（不影响已单独绑定的预设）');

    reasonListEl.innerHTML = '';
    if (allReasons.length === 0) {
      reasonListEl.innerHTML = `<div class="th-pm-modal-tip">暂未读取到酒馆推理格式化预设，可在下方直接新增。</div>`;
    } else {
      allReasons.forEach(r => {
        const isCur = r.name === displayed;
        const btn = doc.createElement('button');
        btn.className = `th-pm-move-opt ${isCur ? 'is-current' : ''}`;
        const tagBadge = r.tagLabel ? `<span style="opacity:0.75;font-size:11px;"><${r.tagLabel}></span>` : '';
        btn.innerHTML = `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${r.name}</span><span style="display:flex;align-items:center;gap:6px;flex-shrink:0;">${tagBadge}<span>${isCur ? '当前' : '选择'}</span></span>`;
        btn.onclick = async () => {
          const d = loadFolderData();
          if (isPreset) d.reasoningMap[name] = r.name;
          else d.groupReasoningMap[name] = r.name;
          saveFolderData(d);
          reasonModal.style.display = 'none';
          const cur = getCurrentPresetName();
          let extra = '';
          if (cur && getBoundReasonForPreset(cur, d) === r.name) {
            const ok = await syncReasoningForPreset(cur);
            if (ok) extra = '，已同步到当前预设';
          }
          renderList();
          showToast(
            isPreset
              ? `已为「${name}」绑定推理格式「${r.name}」${extra}`
              : `已设置分组「${name}」默认推理格式「${r.name}」${extra}`,
            'success'
          );
        };
        reasonListEl.appendChild(btn);
      });
    }
    reasonNewNameEl.value = ''; reasonNewTagEl.value = '';
    reasonModal.style.display = 'flex';
  }

  winEl.querySelector('#th-pm-reason-close').addEventListener('click', () => { reasonModal.style.display = 'none'; });
  winEl.querySelector('#th-pm-reason-unbind').addEventListener('click', async () => {
    const d = loadFolderData();
    const cur = getCurrentPresetName();
    if (activeReasonTarget.type === 'preset') delete d.reasoningMap[activeReasonTarget.name];
    else delete d.groupReasoningMap[activeReasonTarget.name];
    saveFolderData(d);
    reasonModal.style.display = 'none';
    if (cur && cur === activeReasonTarget.name) await syncReasoningForPreset(cur);
    renderList();
    showToast(activeReasonTarget.type === 'preset'
      ? `已解除「${activeReasonTarget.name}」的推理格式绑定`
      : `已清除分组「${activeReasonTarget.name}」的默认推理格式`, 'success');
  });
  winEl.querySelector('#th-pm-reason-create').addEventListener('click', async () => {
    const isPreset = activeReasonTarget.type === 'preset';
    const newName = reasonNewNameEl.value.trim() || activeReasonTarget.name;
    const newTag = reasonNewTagEl.value.trim() || 'think';
    if (!newName) return showToast('请输入新推理预设的名称', 'error');
    const ok = await createReasoningPresetInST(newName, newTag);
    if (ok) {
      const d = loadFolderData();
      if (isPreset) d.reasoningMap[activeReasonTarget.name] = newName;
      else d.groupReasoningMap[activeReasonTarget.name] = newName;
      saveFolderData(d);
      reasonModal.style.display = 'none';
      const cur = getCurrentPresetName();
      if (cur && getBoundReasonForPreset(cur, d) === newName) await syncReasoningForPreset(cur);
      renderList(); showToast(`已在酒馆新增「${newName}」并完成绑定`, 'success');
    } else showToast('写入酒馆推理格式化预设失败', 'error');
  });

  async function autoBindReasoningPresets() {
    const allReasons = getReasoningPresets();
    if (allReasons.length === 0) return showToast('未读取到酒馆里的推理格式化预设', 'error');
    const presets = await getPresetList();
    const data = loadFolderData();
    const orderedGroups = buildOrderedGroups(presets, data, '');
    let count = 0;
    let boundPresets = 0;
    orderedGroups.forEach(g => {
      const lg = g.rawName.toLowerCase();
      const matched = allReasons.find(r => {
        const lr = r.name.toLowerCase();
        if (lr.length >= 2 && (lg.includes(lr) || lr.includes(lg))) return true;
        return g.items.some(p => lr.length >= 2 && (p.toLowerCase().includes(lr) || lr.includes(p.toLowerCase())));
      });
      if (matched) {
        // 分组默认 + 逐个预设写入独立绑定，避免同组预设互相串
        data.groupReasoningMap[g.rawName] = matched.name;
        g.items.forEach(p => { if (!data.reasoningMap[p]) { data.reasoningMap[p] = matched.name; boundPresets++; } });
        count++;
      }
    });
    saveFolderData(data);
    const curPreset = getCurrentPresetName();
    if (curPreset) await syncReasoningForPreset(curPreset);
    renderList();
    showToast(count > 0 ? `已匹配 ${count} 个分组、为 ${boundPresets} 个预设写入独立绑定` : '未找到名称匹配的推理格式化预设，可在预设右侧手动绑定', 'success');
  }

  const moveModal = winEl.querySelector('#th-pm-move-modal');
  const moveListEl = winEl.querySelector('#th-pm-move-list');
  const moveSeriesCheck = winEl.querySelector('#th-pm-move-series');
  const moveSeriesLabel = winEl.querySelector('#th-pm-move-series-label');
  let moveTargetPreset = '';

  function getPresetGroupInfo(name, folderData) {
    const mapped = folderData.mapping[name];
    if (mapped === UNCATEGORIZED_KEY) return { type: 'uncategorized', label: '未分类' };
    if (mapped && folderData.folders.includes(mapped)) return { type: 'custom', label: mapped };
    return { type: 'auto', label: getAutoGroupKey(name) };
  }

  async function openMoveModal(presetName) {
    moveTargetPreset = presetName;
    const allPresets = await getPresetList();
    const data = loadFolderData();
    const curInfo = getPresetGroupInfo(presetName, data);
    const seriesKey = getAutoGroupKey(presetName);
    const sameSeriesPresets = allPresets.filter(p => getAutoGroupKey(p) === seriesKey);

    winEl.querySelector('#th-pm-move-title').textContent = `快速归档「${presetName}」`;
    winEl.querySelector('#th-pm-move-current').textContent = `当前所在分组：${curInfo.label}`;
    moveSeriesCheck.checked = false;
    moveSeriesLabel.textContent = `同时将同前缀「${seriesKey}」共 ${sameSeriesPresets.length} 项一并移入`;
    moveListEl.innerHTML = '';

    const allGroups = buildOrderedGroups(allPresets, data, '');

    const applyMove = (targetGroup) => {
      const d = loadFolderData();
      const prev = JSON.stringify({ folders: d.folders, mapping: d.mapping, groupOrder: d.groupOrder });
      const itemsToMove = moveSeriesCheck.checked ? sameSeriesPresets : [presetName];

      if (targetGroup.type === 'custom') {
        itemsToMove.forEach(n => { d.mapping[n] = targetGroup.rawName; });
      } else if (targetGroup.type === 'uncategorized') {
        itemsToMove.forEach(n => { d.mapping[n] = UNCATEGORIZED_KEY; });
      } else if (targetGroup.type === 'auto') {
        if (!d.folders.includes(targetGroup.rawName)) d.folders.push(targetGroup.rawName);
        targetGroup.items.forEach(n => { d.mapping[n] = targetGroup.rawName; });
        itemsToMove.forEach(n => { d.mapping[n] = targetGroup.rawName; });
      }

      if (JSON.stringify({ folders: d.folders, mapping: d.mapping, groupOrder: d.groupOrder }) !== prev) {
        dragUndoStack.push(prev); dragRedoStack.length = 0; saveFolderData(d);
      }
      moveModal.style.display = 'none'; renderList(); updateModeBars();
      showToast(`已将 ${itemsToMove.length} 项移入「${targetGroup.rawName}」`, 'success');
    };

    allGroups.forEach(g => {
      const isCur = (g.rawName === curInfo.label);
      const rName = data.reasoningMap[g.rawName];
      const rBadge = rName ? `<span style="font-size:10.5px;opacity:0.7;">[${formatReasonPillText(rName)}]</span>` : '';
      const btn = doc.createElement('button');
      btn.className = `th-pm-move-opt ${isCur ? 'is-current' : ''}`;
      btn.innerHTML = `
        <span style="display:flex;align-items:center;gap:6px;overflow:hidden;padding-left:${(g.depth || 0) * 12}px;">
          ${ICONS.folder}
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${g.rawName}">${g.label || g.rawName}</span>
          <span style="opacity:0.6;font-size:11px;">(${g.items.length})</span>
          ${rBadge}
        </span>
        <span style="flex-shrink:0;">${isCur ? '当前所在' : '移入'}</span>
      `;
      btn.onclick = () => applyMove(g);
      moveListEl.appendChild(btn);
    });

    if (!allGroups.some(g => g.type === 'uncategorized')) {
      const isUncat = curInfo.type === 'uncategorized';
      const uncatBtn = doc.createElement('button');
      uncatBtn.className = `th-pm-move-opt ${isUncat ? 'is-current' : ''}`;
      uncatBtn.innerHTML = `<span style="display:flex;align-items:center;gap:6px;">${ICONS.folder} 未分类 <span style="opacity:0.6;font-size:11px;">(0)</span></span><span>${isUncat ? '当前所在' : '移入'}</span>`;
      uncatBtn.onclick = () => applyMove({ type: 'uncategorized', rawName: '未分类', items: [] });
      moveListEl.appendChild(uncatBtn);
    }

    moveModal.style.display = 'flex';
  }

  winEl.querySelector('#th-pm-move-close').addEventListener('click', () => { moveModal.style.display = 'none'; });
  winEl.querySelector('#th-pm-move-new').addEventListener('click', async () => {
    const input = await showPrompt('新建文件夹', '', '输入文件夹名称（预设区为单层分类，不支持 / 多级）');
    if (!input || !input.trim()) return;
    const nm = input.trim();
    if (!isValidFolderName(nm)) return showToast('名称不能包含 / 且首尾不能有空格', 'error');
    const nf = nm;
    const data = loadFolderData();
    const allPresets = await getPresetList();
    const seriesKey = getAutoGroupKey(moveTargetPreset);
    const itemsToMove = moveSeriesCheck.checked ? allPresets.filter(p => getAutoGroupKey(p) === seriesKey) : [moveTargetPreset];

    dragUndoStack.push(JSON.stringify({ folders: data.folders, mapping: data.mapping, groupOrder: data.groupOrder }));
    dragRedoStack.length = 0;
    if (!data.folders.includes(nf)) data.folders.push(nf);
    if (!data.groupOrder.includes(nf)) data.groupOrder.push(nf);
    itemsToMove.forEach(n => { data.mapping[n] = nf; });
    saveFolderData(data);
    moveModal.style.display = 'none'; renderList(); updateModeBars();
    showToast(`已新建「${nf}」并移入 ${itemsToMove.length} 项`, 'success');
  });

  // ========== 11. 一键智能分类 ==========
  async function runAutoClassify() {
    const presets = await getPresetList();
    if (presets.length === 0) return showToast('当前没有可分类的预设', 'error');
    const data = loadFolderData();
    const prevSnapshot = JSON.stringify({ folders: data.folders, mapping: data.mapping, groupOrder: data.groupOrder });
    let matchedFolderCount = 0;
    const newMapping = {};
    const sortedFolders = [...data.folders].filter(f => f !== UNNAMED_FOLDER).sort((a, b) => b.length - a.length);

    presets.forEach(name => {
      const lowerName = name.toLowerCase();
      const autoKey = getAutoGroupKey(name).toLowerCase();
      const matched = sortedFolders.find(f => {
        const lf = f.toLowerCase();
        return lowerName.includes(lf) || autoKey.includes(lf) || (lf.length >= 2 && lf === autoKey);
      });
      if (matched) { newMapping[name] = matched; matchedFolderCount++; }
    });

    data.mapping = newMapping;
    if (JSON.stringify({ folders: data.folders, mapping: data.mapping, groupOrder: data.groupOrder }) !== prevSnapshot) {
      dragUndoStack.push(prevSnapshot); dragRedoStack.length = 0; hasAutoClassifyUndo = true;
      saveFolderData(data); renderList(); updateModeBars();
      showToast(`分类完成：${matchedFolderCount} 项匹配到文件夹，其余已按前缀归组`, 'success');
    } else showToast('当前预设已处于最佳分类状态', 'success');
  }

  // ========== 12. 上下分屏拖拽整理逻辑（严格仅限下半屏有效，放其他任何地方都无效并回归原分组） ==========
  let dragPayload = null, dragSourceEl = null, activeDropEl = null, isOverDockOutside = false, autoScrollRaf = null, lastDragY = 0;

  function renderDragDock(groups) {
    dockGridEl.innerHTML = '';
    groups.forEach(g => {
      const chip = doc.createElement('div');
      chip.className = 'th-pm-dock-chip';
      chip.dataset.gtype = g.type;
      chip.dataset.gname = g.rawName;
      chip.dataset.gitems = JSON.stringify(g.items);
      chip.innerHTML = `${ICONS.folder}<span class="dock-name" title="${g.rawName}" style="padding-left:${(g.depth || 0) * 10}px">${g.label || g.rawName}</span><span class="dock-cnt">(${g.items.length})</span>`;
      dockGridEl.appendChild(chip);
    });

    if (!groups.some(g => g.type === 'uncategorized')) {
      const uncatChip = doc.createElement('div');
      uncatChip.className = 'th-pm-dock-chip';
      uncatChip.dataset.gtype = 'uncategorized';
      uncatChip.dataset.gname = '未分类';
      uncatChip.dataset.gitems = '[]';
      uncatChip.innerHTML = `${ICONS.folder}<span class="dock-name">未分类</span><span class="dock-cnt">(0)</span>`;
      dockGridEl.appendChild(uncatChip);
    }

    const addChip = doc.createElement('div');
    addChip.className = 'th-pm-dock-chip is-new-btn';
    addChip.textContent = '＋ 新建文件夹';
    addChip.addEventListener('click', async () => {
      const fn = await showPrompt('新建文件夹', '', '请输入新文件夹名称...');
      if (!fn || !fn.trim()) return;
      const nf = fn.trim();
      const d = loadFolderData();
      if (!d.folders.includes(nf)) {
        d.folders.push(nf);
        if (!d.groupOrder.includes(nf)) d.groupOrder.push(nf);
        saveFolderData(d);
        renderList();
        showToast(`已创建文件夹「${nf}」`, 'success');
      }
    });
    dockGridEl.appendChild(addChip);
  }

  function startAutoScrollLoop() {
    if (autoScrollRaf) return;
    const step = () => {
      if (!dragPayload) { autoScrollRaf = null; return; }
      const dockRect = dockGridEl.getBoundingClientRect();
      if (lastDragY >= dockRect.top && lastDragY <= dockRect.bottom) {
        if (lastDragY < dockRect.top + 26) dockGridEl.scrollTop -= 4;
        else if (lastDragY > dockRect.bottom - 26) dockGridEl.scrollTop += 4;
      }
      autoScrollRaf = win.requestAnimationFrame(step);
    };
    autoScrollRaf = win.requestAnimationFrame(step);
  }
  function stopAutoScrollLoop() { if (autoScrollRaf) { win.cancelAnimationFrame(autoScrollRaf); autoScrollRaf = null; } }

  function isPointInRect(x, y, r) {
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  }

  function findDockChipAtPoint(x, y) {
    const dockRect = dragDockEl.getBoundingClientRect();
    if (!isPointInRect(x, y, dockRect)) return null;
    for (const c of dockGridEl.querySelectorAll('.th-pm-dock-chip:not(.is-new-btn)')) {
      const r = c.getBoundingClientRect();
      if (isPointInRect(x, y, r)) return c;
    }
    return null;
  }

  function updateDragHover(clientX, clientY) {
    lastDragY = clientY;
    const dockRect = dragDockEl.getBoundingClientRect();
    const inDock = isPointInRect(clientX, clientY, dockRect);
    const targetChip = inDock ? findDockChipAtPoint(clientX, clientY) : null;

    if (activeDropEl && activeDropEl !== targetChip) activeDropEl.classList.remove('drag-over');

    const isSameGroup = targetChip && (
      dragPayload?.type === 'group' && targetChip.dataset.gname === dragPayload.name
    );

    if (targetChip && !isSameGroup) {
      activeDropEl = targetChip;
      activeDropEl.classList.add('drag-over');
      dragDockEl.classList.remove('drag-outside');
      isOverDockOutside = false;
      ghost.classList.add('is-dock-dot');
    } else {
      activeDropEl = null;
      ghost.classList.remove('is-dock-dot');
      if (inDock) {
        dragDockEl.classList.add('drag-outside');
        isOverDockOutside = true;
      } else {
        dragDockEl.classList.remove('drag-outside');
        isOverDockOutside = false;
      }
    }
  }

  function finishPointerDrag() {
    if (!dragPayload) return;
    stopAutoScrollLoop();
    if (dragSourceEl) dragSourceEl.classList.remove('is-dragging-placeholder');
    ghost.classList.remove('is-dock-dot');
    ghost.style.display = 'none';
    dragDockEl.classList.remove('drag-outside');

    const data = loadFolderData();
    const itemsToMove = dragPayload.type === 'preset' ? [dragPayload.name] : dragPayload.items;
    const prevSnapshot = JSON.stringify({ folders: data.folders, mapping: data.mapping, groupOrder: data.groupOrder });

    if (activeDropEl) {
      activeDropEl.classList.remove('drag-over');
      const targetType = activeDropEl.dataset.gtype;
      const targetName = activeDropEl.dataset.gname;

      if (targetType === 'custom') {
        itemsToMove.forEach(n => { data.mapping[n] = targetName; });
      } else if (targetType === 'uncategorized') {
        itemsToMove.forEach(n => { data.mapping[n] = UNCATEGORIZED_KEY; });
      } else if (targetType === 'auto') {
        if (!data.folders.includes(targetName)) data.folders.push(targetName);
        if (!data.groupOrder.includes(targetName)) data.groupOrder.push(targetName);
        JSON.parse(activeDropEl.dataset.gitems || '[]').forEach(n => { data.mapping[n] = targetName; });
        itemsToMove.forEach(n => { data.mapping[n] = targetName; });
      }

      if (JSON.stringify({ folders: data.folders, mapping: data.mapping, groupOrder: data.groupOrder }) !== prevSnapshot) {
        dragUndoStack.push(prevSnapshot);
        dragRedoStack.length = 0;
        saveFolderData(data);
        renderList();
        updateModeBars();
        showToast(`已移入「${targetName}」`, 'success');
      }
    } else if (isOverDockOutside) {
      itemsToMove.forEach(n => { data.mapping[n] = UNCATEGORIZED_KEY; });
      if (JSON.stringify({ folders: data.folders, mapping: data.mapping, groupOrder: data.groupOrder }) !== prevSnapshot) {
        dragUndoStack.push(prevSnapshot);
        dragRedoStack.length = 0;
        saveFolderData(data);
        renderList();
        updateModeBars();
        showToast('已移出至「未分类」文件夹', 'success');
      }
    }

    dragPayload = null; dragSourceEl = null; activeDropEl = null; isOverDockOutside = false;
  }

  function handleMove(x, y) { if (!dragPayload) return; ghost.style.left = `${x}px`; ghost.style.top = `${y}px`; updateDragHover(x, y); }
  const onDocPointerMove = (e) => { if (dragPayload) { e.preventDefault(); handleMove(e.clientX, e.clientY); } };
  const onDocTouchMove = (e) => { if (dragPayload) { e.preventDefault(); const t = e.touches[0]; if (t) handleMove(t.clientX, t.clientY); } };
  const onDocPointerEnd = () => { if (dragPayload) finishPointerDrag(); };
  doc.addEventListener('pointermove', onDocPointerMove);
  doc.addEventListener('touchmove', onDocTouchMove, { passive: false });
  doc.addEventListener('pointerup', onDocPointerEnd);
  doc.addEventListener('touchend', onDocPointerEnd);
  doc.addEventListener('pointercancel', onDocPointerEnd);
  cleanupCallbacks.push(() => {
    doc.removeEventListener('pointermove', onDocPointerMove);
    doc.removeEventListener('touchmove', onDocTouchMove);
    doc.removeEventListener('pointerup', onDocPointerEnd);
    doc.removeEventListener('touchend', onDocPointerEnd);
    doc.removeEventListener('pointercancel', onDocPointerEnd);
  });

  function bindDragSource(el, payload, label) {
    const startDrag = (clientX, clientY, e) => {
      if (!dragMode || dragPayload) return;
      if (e.target.closest('button') || e.target.closest('a')) return;
      e.preventDefault(); e.stopPropagation();
      dragPayload = payload; dragSourceEl = el;
      const rect = el.getBoundingClientRect();
      el.classList.add('is-dragging-placeholder');
      ghost.setAttribute('data-theme', cfg.theme);
      ghost.classList.remove('is-dock-dot');
      ghost.textContent = label;
      ghost.style.width = `${Math.min(rect.width, 280)}px`;
      ghost.style.left = `${clientX}px`; ghost.style.top = `${clientY}px`; ghost.style.display = 'block';
      updateDragHover(clientX, clientY); startAutoScrollLoop();
    };
    el.addEventListener('pointerdown', (e) => startDrag(e.clientX, e.clientY, e));
    el.addEventListener('touchstart', (e) => { const t = e.touches[0]; if (t) startDrag(t.clientX, t.clientY, e); }, { passive: false });
  }

  // ========== 13. 模式栏状态同步（含分屏控制） ==========
  function updateModeBars() {
    const bar = winEl.querySelector('#th-pm-batch-bar');
    const dragBtn = winEl.querySelector('#th-pm-dragmode-btn');
    const expBtn = winEl.querySelector('#th-pm-export-btn');
    const delBtn = winEl.querySelector('#th-pm-delmode-btn');
    const undoBtn = winEl.querySelector('#th-pm-drag-undo');
    const redoBtn = winEl.querySelector('#th-pm-drag-redo');
    const confirmBtn = winEl.querySelector('#th-pm-batch-confirm');
    const allBtn = winEl.querySelector('#th-pm-batch-all');
    const cancelBtn = winEl.querySelector('#th-pm-batch-cancel');
    const tip = winEl.querySelector('#th-pm-batch-tip');

    dragBtn.classList.toggle('active-mode', dragMode);
    scrollZoneEl.classList.toggle('is-open', dragMode);
    splitBarEl.classList.toggle('is-open', dragMode);
    dragDockEl.classList.toggle('is-open', dragMode);
    expBtn.classList.toggle('active-mode', batchMode === 'export');
    delBtn.classList.toggle('active-danger', batchMode === 'delete');

    if (dragMode) {
      bar.style.display = 'flex'; bar.classList.remove('danger-bar');
      tip.textContent = '分屏拖拽：拖入下方文件夹，上方松手无效';
      undoBtn.style.display = 'inline-block'; redoBtn.style.display = 'inline-block';
      undoBtn.disabled = dragUndoStack.length === 0; redoBtn.disabled = dragRedoStack.length === 0;
      allBtn.style.display = 'none'; confirmBtn.style.display = 'none'; cancelBtn.textContent = '退出';
      win.requestAnimationFrame(applyDockHeight);
      return;
    }
    if (batchMode) {
      undoBtn.style.display = 'none'; redoBtn.style.display = 'none'; cancelBtn.textContent = '取消';
      bar.style.display = 'flex'; allBtn.style.display = 'inline-block'; confirmBtn.style.display = 'inline-block';
      bar.classList.toggle('danger-bar', batchMode === 'delete');
      confirmBtn.classList.toggle('danger', batchMode === 'delete');
      confirmBtn.textContent = batchMode === 'export' ? `导出 (${selectedSet.size})` : `删除 (${selectedSet.size})`;
      tip.textContent = batchMode === 'export' ? `批量导出：已选 ${selectedSet.size} 项` : `批量删除：已选 ${selectedSet.size} 项`;
      return;
    }
    if (hasAutoClassifyUndo && (dragUndoStack.length > 0 || dragRedoStack.length > 0)) {
      bar.style.display = 'flex'; bar.classList.remove('danger-bar');
      tip.textContent = '已执行一键分类，可随时撤回';
      undoBtn.style.display = 'inline-block'; redoBtn.style.display = 'inline-block';
      undoBtn.disabled = dragUndoStack.length === 0; redoBtn.disabled = dragRedoStack.length === 0;
      allBtn.style.display = 'none'; confirmBtn.style.display = 'none'; cancelBtn.textContent = '关闭';
      return;
    }
    undoBtn.style.display = 'none'; redoBtn.style.display = 'none'; bar.style.display = 'none';
  }

  winEl.querySelector('#th-pm-drag-undo').addEventListener('click', () => {
    if (dragUndoStack.length === 0) return;
    const data = loadFolderData();
    dragRedoStack.push(JSON.stringify({ folders: data.folders, mapping: data.mapping, groupOrder: data.groupOrder }));
    const prev = JSON.parse(dragUndoStack.pop());
    data.folders = prev.folders || data.folders;
    data.mapping = prev.mapping || {};
    if (prev.groupOrder) data.groupOrder = prev.groupOrder;
    saveFolderData(data); renderList(); updateModeBars();
    showToast('已撤回上一步分类/拖拽', 'success');
  });
  winEl.querySelector('#th-pm-drag-redo').addEventListener('click', () => {
    if (dragRedoStack.length === 0) return;
    const data = loadFolderData();
    dragUndoStack.push(JSON.stringify({ folders: data.folders, mapping: data.mapping, groupOrder: data.groupOrder }));
    const next = JSON.parse(dragRedoStack.pop());
    data.folders = next.folders || data.folders;
    data.mapping = next.mapping || {};
    if (next.groupOrder) data.groupOrder = next.groupOrder;
    saveFolderData(data); renderList(); updateModeBars();
    showToast('已恢复操作', 'success');
  });

  // ========== 14. 渲染列表 ==========
  function boundNameToObj(name, allReasons) {
    if (!name) return null;
    return allReasons.find(r => r.name === name) || { name, tagLabel: '' };
  }

  async function renderList() {
    const keepScrollTop = bodyEl.scrollTop;
    const keyword = searchInput.value;
    const folderData = loadFolderData();
    const presets = await getPresetList();
    const current = getCurrentPresetName();
    const allReasons = getReasoningPresets();

    const orderedGroups = buildOrderedGroups(presets, folderData, keyword);
    if (dragMode) {
      const fullGroupsForDock = keyword.trim() ? buildOrderedGroups(presets, folderData, '') : orderedGroups;
      renderDragDock(fullGroupsForDock);
    }

    bodyEl.innerHTML = '';
    orderedGroups.forEach((group) => {
      const groupEl = doc.createElement('div');
      groupEl.className = 'th-pm-group';
      groupEl.dataset.gtype = group.type; groupEl.dataset.gname = group.rawName; groupEl.dataset.gitems = JSON.stringify(group.items);

      const boundReasonName = folderData.groupReasoningMap[group.rawName] || '';
      const boundReasonObj = boundNameToObj(boundReasonName, allReasons);
      const rawLabel = boundReasonObj ? (boundReasonObj.tagLabel || boundReasonObj.name) : '';
      const reasonDisplay = formatReasonPillText(rawLabel);
      const reasonBadgeHtml = `<button class="th-pm-reason-pill ${boundReasonName ? 'bound' : ''}" title="${boundReasonName ? `分组默认推理格式：${boundReasonName}（只对未单独绑定的预设生效）` : '点击设置该分组的默认推理格式化预设'}">${ICONS.think}<span>${boundReasonName ? reasonDisplay : '默认'}</span></button>`;

      const headerEl = doc.createElement('div');
      headerEl.className = `th-pm-group-header ${dragMode ? 'is-drag-mode' : ''}`;
      headerEl.innerHTML = `
        <div class="th-pm-group-title-wrap" style="padding-left:${(group.depth || 0) * 14}px">${group.depth ? `<span class="th-pm-depth-guide" style="left:${(group.depth || 0) * 14 - 8}px"></span>` : ''}${ICONS.folder}<span class="th-pm-group-title-text" title="${group.rawName}">${group.label || group.rawName}</span><span class="th-pm-group-count">(${group.items.length})</span></div>
        <div class="th-pm-group-ops">
          ${reasonBadgeHtml}
          <button class="th-pm-mini-btn th-pm-rename-folder" title="重命名">${ICONS.edit}</button>
          <button class="th-pm-mini-btn th-pm-del-folder" title="删除">${ICONS.close}</button>
        </div>
      `;

      const listEl = doc.createElement('div');
      listEl.className = 'th-pm-group-list';
      if (dragMode) {
        bindDragSource(headerEl, { type: 'group', name: group.rawName, items: group.items }, `整组：${group.rawName} (${group.items.length})`);
      }

      headerEl.addEventListener('click', async (e) => {
        if (dragMode) return;
        if (e.target.closest('.th-pm-reason-pill')) { e.stopPropagation(); openReasoningModal({ type: 'group', name: group.rawName }); return; }
        if (e.target.closest('.th-pm-rename-folder')) {
          e.stopPropagation();
          const isCustom = group.type === 'custom';
          const oldName = group.label || folderName(group.rawName);
          const input = await showPrompt('重命名文件夹', oldName, '请输入新的名称...');
          if (!input || !input.trim()) return;
          const nm = input.trim();
          if (!isValidFolderName(nm)) return showToast('名称不能包含 / 且首尾不能有空格', 'error');
          if (nm === oldName) return;
          const data = loadFolderData();
          dragUndoStack.push(JSON.stringify({ folders: data.folders, mapping: data.mapping, groupOrder: data.groupOrder })); dragRedoStack.length = 0;

          if (isCustom) {
            const oldPath = group.rawName;
            const newPath = joinPath(folderParent(oldPath), nm);
            if (data.folders.some(f => f !== oldPath && f === newPath)) return showToast('同级已存在同名文件夹', 'error');
            data.folders = data.folders.map(f => replacePathPrefix(f, oldPath, newPath));
            Object.keys(data.mapping).forEach(k => {
              const v = data.mapping[k];
              if (v && isSameOrChild(v, oldPath)) data.mapping[k] = replacePathPrefix(v, oldPath, newPath);
            });
            data.groupOrder = data.groupOrder.map(g => replacePathPrefix(g, oldPath, newPath));
            const grm = {};
            Object.entries(data.groupReasoningMap).forEach(([k, v]) => { grm[replacePathPrefix(k, oldPath, newPath)] = v; });
            data.groupReasoningMap = grm;
          } else {
            if (data.folders.includes(nm)) return showToast('同名文件夹已存在', 'error');
            data.folders.push(nm);
            if (!data.groupOrder.includes(nm)) data.groupOrder.push(nm);
            group.items.forEach(item => { data.mapping[item] = nm; });
          }
          saveFolderData(data); renderList(); showToast(`已重命名为「${nm}」`, 'success');
          return;
        }
        if (e.target.closest('.th-pm-del-folder')) {
          e.stopPropagation();
          const data = loadFolderData();
          const isCustom = group.type === 'custom';
          const path = group.rawName;
          const subtree = isCustom ? data.folders.filter(f => isSameOrChild(f, path)) : [];
          const subCount = Math.max(0, subtree.length - 1);
          if (group.items.length === 0 && subCount === 0) {
            const ok = await showConfirm('删除空文件夹', `确定要删除「${group.rawName}」吗？`, true);
            if (!ok) return;
            if (isCustom) {
              data.folders = data.folders.filter(f => f !== path);
              data.groupOrder = data.groupOrder.filter(g => g !== path);
              delete data.groupReasoningMap[path];
            }
            saveFolderData(data); renderList();
            showToast('已删除空文件夹', 'success'); return;
          }
          const parent = folderParent(path);
          const targetName = isCustom ? (parent || '未分类') : '未分类';
          const msg = `确定删除「${group.label || group.rawName}」吗？\n其中 ${group.items.length} 个预设、${subCount} 个子文件夹会移到「${targetName}」，预设本身不会丢失。`;
          const ok = await showConfirm('确认删除文件夹', msg, true);
          if (!ok) return;
          dragUndoStack.push(JSON.stringify({ folders: data.folders, mapping: data.mapping, groupOrder: data.groupOrder })); dragRedoStack.length = 0;

          const affected = isCustom
            ? Object.keys(data.mapping).filter(k => data.mapping[k] && isSameOrChild(data.mapping[k], path))
            : group.items;
          affected.forEach(k => { data.mapping[k] = isCustom && parent ? parent : UNCATEGORIZED_KEY; });

          if (isCustom) {
            data.folders = data.folders.filter(f => !isSameOrChild(f, path));
            data.groupOrder = data.groupOrder.filter(g => !isSameOrChild(g, path));
            subtree.forEach(p => { delete data.groupReasoningMap[p]; });
          }
          saveFolderData(data); renderList(); showToast(`已删除「${group.label || group.rawName}」`, 'success');
          return;
        }
        listEl.style.display = listEl.style.display === 'none' ? 'block' : 'none';
      });

      group.items.forEach(name => {
        const isActive = (name === current);
        const itemReasonName = folderData.reasoningMap[name] || '';
        const itemReasonLabel = itemReasonName
          ? formatReasonPillText((allReasons.find(r => r.name === itemReasonName) || {}).tagLabel || itemReasonName)
          : '';
        const itemEl = doc.createElement('div');
        itemEl.className = `th-pm-item ${isActive ? 'active' : ''} ${dragMode ? 'is-drag-mode' : ''}`;
        itemEl.innerHTML = `
          ${batchMode ? `<div class="th-pm-radio-dot ${selectedSet.has(name) ? 'checked' : ''}"></div>` : ''}
          <span class="th-pm-item-name" title="${name}">${name}</span>
          ${isActive ? `<span class="th-pm-active-tag">使用中</span>` : ''}
          <div class="th-pm-item-ops">
            ${itemReasonName
              ? `<button class="th-pm-mini-btn th-pm-item-reason is-bound" title="该预设单独绑定了推理格式：${itemReasonName}（分组默认不生效，点击修改或解绑）">${ICONS.think}<span>${itemReasonLabel}</span></button>`
              : ''}
            <button class="th-pm-mini-btn th-pm-switch ${isActive ? 'is-active-check' : ''}" title="${isActive ? '当前正在使用此预设' : '切换到此预设'}">${isActive ? ICONS.checkActive : ICONS.checkIdle}</button>
            <button class="th-pm-mini-btn th-pm-move" title="所在分组：${group.rawName}（点击快速归档）">${ICONS.folderMove}</button>
            <button class="th-pm-mini-btn th-pm-copy" title="后台复制完整预设">${ICONS.copy}</button>
            <button class="th-pm-mini-btn th-pm-rename" title="后台重命名">${ICONS.edit}</button>
          </div>
        `;
        if (dragMode) bindDragSource(itemEl, { type: 'preset', name }, name);
        else if (batchMode) {
          itemEl.addEventListener('click', (e) => {
            if (e.target.closest('button')) return;
            if (selectedSet.has(name)) selectedSet.delete(name); else selectedSet.add(name);
            updateModeBars(); renderList();
          });
        }
        const reasonBtn = itemEl.querySelector('.th-pm-item-reason');
        if (reasonBtn) reasonBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openReasoningModal({ type: 'preset', name });
        });
        itemEl.querySelector('.th-pm-switch').addEventListener('click', async (e) => {
          e.stopPropagation();
          if (isActive) return showToast('当前已在使用此预设', 'success');
          const targetReason = getBoundReasonForPreset(name, folderData);
          const reasonTip = targetReason ? `\n并同步切换推理格式化预设为「${targetReason}」` : '';
          const ok = await showConfirm('切换预设', `确定要将当前预设切换为「${name}」吗？${reasonTip}`);
          if (!ok) return;
          await switchPreset(name);
          const rSynced = targetReason ? await syncReasoningForPreset(name) : '';
          showToast(rSynced ? `已切换「${name}」并同步推理「${rSynced}」` : `已切换至「${name}」`, 'success');
          setTimeout(renderList, 180);
        });
        itemEl.querySelector('.th-pm-move').addEventListener('click', (e) => { e.stopPropagation(); openMoveModal(name); });
        itemEl.querySelector('.th-pm-copy').addEventListener('click', async (e) => { e.stopPropagation(); if (await clonePreset(name)) setTimeout(renderList, 250); });
        itemEl.querySelector('.th-pm-rename').addEventListener('click', async (e) => {
          e.stopPropagation();
          const newName = await showPrompt('重命名预设', name, '请输入新的预设名称...');
          if (newName && newName.trim() && newName.trim() !== name) { await renamePreset(name, newName.trim()); setTimeout(renderList, 250); }
        });
        listEl.appendChild(itemEl);
      });
      groupEl.appendChild(headerEl); groupEl.appendChild(listEl); bodyEl.appendChild(groupEl);
    });
    bodyEl.scrollTop = keepScrollTop;
  }

  // ========== 15. 顶部按钮与设置绑定 ==========
  moreBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const willOpen = !moreBar.classList.contains('is-open');
    moreBar.classList.toggle('is-open', willOpen);
    moreBtn.classList.toggle('is-open', willOpen);
    cfg.moreOpen = willOpen; saveCfg(cfg);
  });

  winEl.querySelector('#th-pm-palette-btn').addEventListener('click', (e) => { e.stopPropagation(); palettePop.classList.toggle('is-open'); });
  const onDocClickClosePalette = (e) => { if (!palettePop.contains(e.target) && !e.target.closest('#th-pm-palette-btn')) palettePop.classList.remove('is-open'); };
  doc.addEventListener('click', onDocClickClosePalette);
  cleanupCallbacks.push(() => doc.removeEventListener('click', onDocClickClosePalette));

  winEl.querySelector('#th-pm-close').addEventListener('click', () => toggleWindow(false));

  function updateSearchClearBtn() {
    searchClearBtn.style.display = searchInput.value.length > 0 ? 'flex' : 'none';
  }
  searchInput.addEventListener('input', () => {
    updateSearchClearBtn();
    renderList();
  });
  searchClearBtn.addEventListener('click', () => {
    searchInput.value = '';
    updateSearchClearBtn();
    searchInput.focus();
    renderList();
  });

  winEl.querySelector('#th-pm-locate-btn').addEventListener('click', async () => {
    const current = getCurrentPresetName();
    if (!current) return showToast('当前未选中任何预设', 'error');
    if (searchInput.value.trim()) {
      searchInput.value = '';
      updateSearchClearBtn();
      await renderList();
    }
    const activeItem = bodyEl.querySelector('.th-pm-item.active');
    if (!activeItem) return showToast(`未在列表中找到「${current}」`, 'error');
    const parentList = activeItem.closest('.th-pm-group-list');
    if (parentList && parentList.style.display === 'none') {
      parentList.style.display = 'block';
    }
    activeItem.scrollIntoView({ behavior: 'smooth', block: 'center' });
    activeItem.classList.remove('is-locate-flash');
    void activeItem.offsetWidth;
    activeItem.classList.add('is-locate-flash');
  });

  const fileInput = winEl.querySelector('#th-pm-file-input');
  winEl.querySelector('#th-pm-import-btn').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async (e) => {
    for (const file of e.target.files) await importPresetFile(file);
    fileInput.value = ''; setTimeout(renderList, 300);
  });
  winEl.addEventListener('dragover', (e) => { if (e.dataTransfer && e.dataTransfer.types.includes('Files')) e.preventDefault(); });
  winEl.addEventListener('drop', async (e) => {
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      e.preventDefault();
      for (const file of e.dataTransfer.files) await importPresetFile(file);
      setTimeout(renderList, 300);
    }
  });

  winEl.querySelector('#th-pm-dragmode-btn').addEventListener('click', () => {
    dragMode = !dragMode; hasAutoClassifyUndo = false;
    if (dragMode) { batchMode = null; selectedSet.clear(); }
    updateModeBars();
    if (dragMode) {
      scrollZoneEl.classList.remove('is-hinting');
      void scrollZoneEl.offsetWidth;
      scrollZoneEl.classList.add('is-hinting');
    }
    renderList();
  });
  winEl.querySelector('#th-pm-classify-btn').addEventListener('click', runAutoClassify);
  winEl.querySelector('#th-pm-bind-reason-btn').addEventListener('click', autoBindReasoningPresets);
  winEl.querySelector('#th-pm-export-btn').addEventListener('click', () => {
    dragMode = false; hasAutoClassifyUndo = false;
    batchMode = batchMode === 'export' ? null : 'export'; selectedSet.clear();
    updateModeBars(); renderList();
  });
  winEl.querySelector('#th-pm-delmode-btn').addEventListener('click', () => {
    dragMode = false; hasAutoClassifyUndo = false;
    batchMode = batchMode === 'delete' ? null : 'delete'; selectedSet.clear();
    updateModeBars(); renderList();
  });

  winEl.querySelector('#th-pm-batch-cancel').addEventListener('click', () => {
    dragMode = false; batchMode = null; hasAutoClassifyUndo = false; selectedSet.clear(); updateModeBars(); renderList();
  });
  winEl.querySelector('#th-pm-batch-all').addEventListener('click', async () => {
    const presets = await getPresetList();
    if (selectedSet.size === presets.length) selectedSet.clear(); else presets.forEach(p => selectedSet.add(p));
    updateModeBars(); renderList();
  });
  winEl.querySelector('#th-pm-batch-confirm').addEventListener('click', async () => {
    if (selectedSet.size === 0) return showToast('请先点击预设前的圆圈选择至少一项', 'error');
    const targets = Array.from(selectedSet);
    if (batchMode === 'export') await exportPresets(targets);
    else if (batchMode === 'delete') {
      const current = getCurrentPresetName();
      const listStr = targets.map((t, i) => `${i + 1}. ${t}`).join('\n');
      const warnMsg = targets.includes(current)
        ? `注意：选中项中包含当前正在使用的预设「${current}」！\n\n确定要在后台永久删除以下 ${targets.length} 个预设吗（含正则与酒馆助手配置，不可恢复）：\n${listStr}`
        : `确定要在后台永久删除以下 ${targets.length} 个预设吗（不会切换当前预设，操作不可恢复）：\n${listStr}`;
      if (!(await showConfirm('确认后台删除', warnMsg, true))) return;
      await deletePresetsBackground(targets);
    }
    batchMode = null; selectedSet.clear(); updateModeBars(); setTimeout(renderList, 300);
  });

  winEl.querySelectorAll('.th-pm-pill[data-t]').forEach(pill => {
    pill.addEventListener('click', () => {
      winEl.querySelectorAll('.th-pm-pill[data-t]').forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      const t = pill.dataset.t;
      winEl.setAttribute('data-theme', t); ghost.setAttribute('data-theme', t);
      cfg.theme = t; saveCfg(cfg);
    });
  });
  winEl.querySelector('#th-pm-opacity').addEventListener('input', (e) => {
    cfg.ballOpacity = parseFloat(e.target.value); winEl.querySelector('#th-pm-op-val').textContent = `${Math.round(cfg.ballOpacity * 100)}%`;
    saveCfg(cfg); applyBallStyle();
  });
  winEl.querySelector('#th-pm-ballsize').addEventListener('input', (e) => {
    cfg.ballSize = parseInt(e.target.value, 10); winEl.querySelector('#th-pm-sz-val').textContent = `${cfg.ballSize}px`;
    saveCfg(cfg); applyBallStyle();
  });
  winEl.querySelector('#th-pm-icon-url').addEventListener('change', (e) => {
    const v = e.target.value.trim();
    if (v && /freeimage\.host\/account|imgur\.com\/a\/|postimg\.cc\/image\//i.test(v)) {
      return showToast('这看起来是网页地址，不是图片直链；请右键图片「复制图片地址」再粘贴', 'error');
    }
    cfg.customBallIcon = v; saveCfg(cfg); resolveBallIcon(cfg, ball);
    showToast(v ? '悬浮球图标已更新' : '已恢复默认图标', 'success');
  });

  /* 本地选图：缩到 256px 内再存 dataURL，既清晰又不会把 localStorage 撑爆；显示时不裁剪、不套圆圈 */
  winEl.querySelector('#th-pm-icon-pick').addEventListener('click', () => winEl.querySelector('#th-pm-icon-file').click());
  winEl.querySelector('#th-pm-icon-file').addEventListener('change', e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 256;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const cv = doc.createElement('canvas');
        cv.width = w; cv.height = h;
        cv.getContext('2d').drawImage(img, 0, 0, w, h);
        let dataUrl = '';
        try { dataUrl = cv.toDataURL('image/png'); } catch { dataUrl = reader.result; }
        if (dataUrl.length > 900000) return showToast('图片太大了，换一张小一点的（建议 512px 以内）', 'error');
        cfg.customBallIcon = dataUrl;
        if (!saveCfg(cfg)) { cfg.customBallIcon = ''; return showToast('图片太大存不下，换一张小一点的', 'error'); }
        winEl.querySelector('#th-pm-icon-url').value = '';
        resolveBallIcon(cfg, ball);
        showToast('悬浮球图片已更新', 'success');
      };
      img.onerror = () => showToast('这张图片读不出来，换一张试试', 'error');
      img.src = reader.result;
    };
    reader.onerror = () => showToast('读取图片失败', 'error');
    reader.readAsDataURL(file);
    e.target.value = '';
  });

  /* 检测更新：标题栏版本号可点，帮助里也有一个入口 */
  const verChip = winEl.querySelector('.th-pm-ver');
  if (verChip) verChip.addEventListener('click', () => { checkUpdate().catch(() => showToast('检查更新失败，稍后再试', 'error')); });
  const helpCheckBtn = winEl.querySelector('#th-pm-check-update');
  if (helpCheckBtn) helpCheckBtn.addEventListener('click', () => { checkUpdate().catch(() => showToast('检查更新失败，稍后再试', 'error')); });

  winEl.querySelector('#th-pm-add-folder').addEventListener('click', async () => {
    const input = await showPrompt('新建文件夹', '', '输入文件夹名称（预设区为单层分类，不支持 / 多级）');
    if (!input || !input.trim()) return;
    const nm = input.trim();
    if (!isValidFolderName(nm)) return showToast('文件夹名称不能包含 / 且首尾不能有空格', 'error');
    const data = loadFolderData();
    if (data.folders.includes(nm)) return showToast('该文件夹已存在', 'error');
    data.folders.push(nm);
    if (!data.groupOrder.includes(nm)) data.groupOrder.push(nm);
    saveFolderData(data); renderList();
    showToast(`已创建文件夹「${nm}」`, 'success');
  });

  // ========== 15. 角色/聊天绑定 + 快照库 ==========
  pmFeatures = mountFeatures({
    win, localWin, doc, winEl, ICONS,
    getSTContext,
    getPresetList,
    getCurrentPresetName,
    switchPreset,
    getPresetData,
    saveNewPresetBackground,
    refreshPresetLive,
    applyReasoningPreset,
    getReasoningSelectEl,
    syncReasoningForPreset,
    loadFolderData,
    saveFolderData,
    showToast,
    showConfirm,
    showPrompt,
    renderList,
    registerCleanup: fn => cleanupCallbacks.push(fn),
  });
  cleanupCallbacks.push(() => { try { pmFeatures && pmFeatures.dispose(); } catch {} });
}

mount();
