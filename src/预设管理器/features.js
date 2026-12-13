/**
 * 预设管理器 · 扩展功能
 * 1) 角色 / 聊天 绑定（聊天优先于角色）
 * 2) 快照库（多级分类，记录预设定稿 + 正则 / 脚本开关状态）
 *
 * 通过 mountFeatures(ctx) 挂载，ctx 由 index.js 注入，避免和主脚本的闭包互相依赖。
 */

/* 快照只记录「跟着这个预设走」的作用域：预设正则 / 预设脚本。
   全局、角色作用域是所有预设、所有聊天共用的，进快照就会连带影响别的功能，所以一律不采集、不还原。 */
const REGEX_SCOPES = [['preset', '预设正则']];
const SCRIPT_SCOPES = [['preset', '预设脚本']];

const uid = () => `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const esc = (s) =>
  String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pad2 = n => String(n).padStart(2, '0');
const fmtTime = ts => {
  const d = new Date(ts);
  return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};

export function mountFeatures(ctx) {
  const { win, localWin, doc, winEl, showToast, showConfirm, showPrompt } = ctx;

  /* ---------------- 通用 ---------------- */
  function thFn(name) {
    for (const w of [localWin, win]) {
      try {
        if (w && typeof w[name] === 'function') return w[name].bind(w);
      } catch {}
    }
    for (const w of [localWin, win]) {
      try {
        const ns = w && w.TavernHelper;
        if (ns && typeof ns[name] === 'function') return ns[name].bind(ns);
      } catch {}
    }
    return null;
  }

  const data = () => ctx.loadFolderData();
  const save = d => ctx.saveFolderData(d);

  /* ---------------- 上下文识别 ---------------- */
  function getContextInfo() {
    const c = ctx.getSTContext();
    if (!c) return null;
    let char = null;
    try {
      const list = c.characters || [];
      const ch = list[c.characterId];
      if (ch) char = { key: `char:${ch.avatar || ch.name}`, name: ch.name || ch.avatar || '未命名角色' };
    } catch {}
    let chatId = '';
    try {
      chatId = typeof c.getCurrentChatId === 'function' ? c.getCurrentChatId() : (c.chatId || '');
    } catch {}
    const chatKey = chatId ? `chat:${char ? char.key.slice(5) : 'group'}/${chatId}` : '';
    const chatName = chatId ? String(chatId) : '';
    return { char, chatKey, chatName };
  }

  /* ---------------- 绑定：读写与套用 ---------------- */
  function resolveBinding(d, info) {
    if (!d || !info) return null;
    if (info.chatKey && d.bindings.chats[info.chatKey]) return { ...d.bindings.chats[info.chatKey], from: 'chat' };
    if (info.char && d.bindings.characters[info.char.key]) return { ...d.bindings.characters[info.char.key], from: 'character' };
    return null;
  }

  let applyToken = 0;
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  /* 归一化分组：只比「有哪些组、每个组开没开、条目归到哪个组」，忽略折叠状态 */
  function normGroups(g) {
    if (!g || typeof g !== 'object') return null;
    const groups = (Array.isArray(g.groups) ? g.groups : [])
      .map(x => ({ id: String(x && x.id), name: String((x && x.name) || ''), enabled: !(x && x.enabled === false) }))
      .sort((a, b) => a.id.localeCompare(b.id));
    const prompts = Object.keys(g.prompts || {}).sort()
      .map(k => [k, String((g.prompts[k] && g.prompts[k].groupId) || '')]);
    return { groups, prompts };
  }

  /* 当前状态是否已经和快照一致（预设、条目、分组、预设正则/脚本、推理） */
  async function snapshotMatches(snap) {
    if (!snap) return false;
    if (snap.preset && ctx.getCurrentPresetName() !== snap.preset) return false;
    const live = isCurrentPreset(snap.preset) ? getLivePreset() : null;
    const st = snap.promptState;
    if (st) {
      if (Array.isArray(st.promptOrder) && live && Array.isArray(live.prompt_order)) {
        const cur = new Map(live.prompt_order.map(e => [String(e && e.character_id), Array.isArray(e && e.order) ? e.order : []]));
        for (const e of st.promptOrder) {
          const order = cur.get(String(e.character_id));
          if (!order) continue;
          const m = new Map(order.filter(o => o && o.identifier).map(o => [o.identifier, o.enabled !== false]));
          for (const o of (e.order || [])) {
            if (o && m.has(o.identifier) && m.get(o.identifier) !== !!o.enabled) return false;
          }
        }
      }
      if (st.groups && live) {
        const curGroups = live.extensions && live.extensions.baibaiToolkit && live.extensions.baibaiToolkit.presetPromptGroups;
        if (JSON.stringify(normGroups(curGroups)) !== JSON.stringify(normGroups(st.groups))) return false;
      }
    }
    try {
      const rx = thFn('getTavernRegexes');
      if (rx && snap.regex && Array.isArray(snap.regex.preset) && snap.regex.preset.length) {
        const m = new Map((rx({ type: 'preset' }) || []).map(r => [r.id, !!r.enabled]));
        for (const r of snap.regex.preset) { if (r && m.has(r.id) && m.get(r.id) !== !!r.enabled) return false; }
      }
      const stf = thFn('getScriptTrees');
      if (stf && snap.scripts && Array.isArray(snap.scripts.preset) && snap.scripts.preset.length) {
        const m = new Map(flattenScripts(stf({ type: 'preset' })).map(s => [s.id, !!s.enabled]));
        for (const s of snap.scripts.preset) { if (s && m.has(s.id) && m.get(s.id) !== !!s.enabled) return false; }
      }
    } catch {}
    if (snap.reasoning) {
      const cur = currentReasoningName();
      if (cur && cur !== snap.reasoning) return false;
    }
    return true;
  }

  /* 切进聊天/角色后：先比一次，不符合就按「还原」那套整份套上；酒馆有时会在我们之后再自动切预设，
     所以隔几拍再验一次，直到一致或放弃，避免被人家盖回去。 */
  async function applyBindingForCurrentChat(reason = 'auto') {
    const manual = reason === 'manual';
    const d = data();
    if (d.autoApply === false && !manual) return;
    const info = getContextInfo();
    const b = resolveBinding(d, info);
    if (!b) return;
    if (!b.snapshotId) {
      /* 旧版「只绑预设」记录：保持原来的轻量行为 */
      if (!b.preset) return;
      if (ctx.getCurrentPresetName() === b.preset) return;
      const list = await ctx.getPresetList();
      if (!list.includes(b.preset)) return;
      await ctx.switchPreset(b.preset);
      if (typeof ctx.syncReasoningForPreset === 'function') await ctx.syncReasoningForPreset(b.preset);
      if (manual) showToast(`已按${b.from === 'chat' ? '聊天' : '角色'}绑定切换到「${b.preset}」`, 'success');
      return;
    }
    const snap = d.snapshots.find(s => s.id === b.snapshotId);
    if (!snap) {
      if (manual) showToast('这条绑定指向的快照已被删除', 'error');
      return;
    }
    const token = ++applyToken;
    let applied = false;
    for (const delay of [0, 600, 1400, 2600, 4500]) {
      if (delay) await sleep(delay);
      if (token !== applyToken) return;
      if (await snapshotMatches(snap)) {
        if (manual) showToast(`当前状态已经和快照「${snap.name}」一致`, 'success');
        return;
      }
      await applySnapshot(snap, { silent: !manual });
      applied = true;
    }
    if (token !== applyToken) return;
    if (await snapshotMatches(snap)) {
      if (manual) showToast(`已按${b.from === 'chat' ? '聊天' : '角色'}绑定套用快照「${snap.name}」`, 'success');
    } else if (applied) {
      showToast(`绑定快照「${snap.name}」没能完全套上，请打开快照页点一次「还原」`, 'error');
    }
  }

  function bindToSnapshot(kind, snapId) {
    const info = getContextInfo();
    if (!info) return showToast('尚未读取到酒馆上下文', 'error');
    const key = kind === 'chat' ? info.chatKey : (info.char && info.char.key);
    if (!key) return showToast(kind === 'chat' ? '当前没有打开的聊天' : '当前没有选中的角色', 'error');
    const d = data();
    const snap = d.snapshots.find(s => s.id === snapId);
    if (!snap) return showToast('请先选择一个快照', 'error');
    const bag = kind === 'chat' ? d.bindings.chats : d.bindings.characters;
    bag[key] = {
      snapshotId: snap.id,
      snapshotName: snap.name,
      preset: snap.preset || '',
      name: kind === 'chat' ? info.chatName : (info.char && info.char.name) || key,
      updatedAt: Date.now(),
    };
    save(d);
    renderBinding();
    fillPresetSelects();
    showToast(kind === 'chat' ? `已把当前聊天绑定到快照「${snap.name}」` : `已把该角色绑定到快照「${snap.name}」`, 'success');
  }

  function bindCurrent(kind) {
    const sel = winEl.querySelector(kind === 'chat' ? '#th-pm-bind-chat-select' : '#th-pm-bind-char-select');
    const snapId = sel && sel.value;
    if (!snapId) return showToast('还没有可选快照，先去「快照」页新建一个', 'error');
    bindToSnapshot(kind, snapId);
  }

  /* 快照被删掉时，指向它的绑定也一并移除（不退回“只切预设”，避免悄悄少了条目/开关状态） */
  function dropBindingsForSnapshots(dd, ids) {
    ['chats', 'characters'].forEach(k => {
      const bag = dd.bindings[k] || {};
      Object.keys(bag).forEach(key => {
        const b = bag[key];
        if (b && ids.includes(b.snapshotId)) delete bag[key];
      });
    });
  }

  function clearBinding(kind, key) {
    const d = data();
    const bag = kind === 'chat' ? d.bindings.chats : d.bindings.characters;
    const k = key || (kind === 'chat' ? getContextInfo()?.chatKey : getContextInfo()?.char?.key);
    if (!k || !bag[k]) return;
    delete bag[k];
    save(d);
    renderBinding();
    showToast('已解除绑定', 'success');
  }

  /* ---------------- 快照：采集与还原 ---------------- */
  function captureRegex() {
    const out = {};
    REGEX_SCOPES.forEach(([type]) => {
      const fn = thFn('getTavernRegexes');
      if (!fn) return;
      try {
        const arr = fn({ type });
        if (Array.isArray(arr) && arr.length) {
          out[type] = arr.map(r => ({ id: r.id, name: r.script_name, enabled: !!r.enabled }));
        }
      } catch {}
    });
    return out;
  }

  function flattenScripts(trees, out = []) {
    (Array.isArray(trees) ? trees : []).forEach(t => {
      if (!t || !t.id) return;
      out.push({ id: t.id, name: t.name || t.id, enabled: !!t.enabled });
      if (Array.isArray(t.scripts)) flattenScripts(t.scripts, out);
    });
    return out;
  }

  function captureScripts() {
    const out = {};
    SCRIPT_SCOPES.forEach(([type]) => {
      const fn = thFn('getScriptTrees');
      if (!fn) return;
      try {
        const trees = fn({ type });
        const flat = flattenScripts(trees);
        if (flat.length) out[type] = flat;
      } catch {}
    });
    return out;
  }

  /* 预设作用域的正则挂在预设身上，写回时必须带 name，否则只会改到「当前内存」而不会落进预设 */
  async function applyRegexState(state, presetName) {
    if (!state) return 0;
    let n = 0;
    for (const [type] of REGEX_SCOPES) {
      const list = state[type];
      if (!Array.isArray(list) || !list.length) continue;
      const upd = thFn('updateTavernRegexesWith');
      if (!upd) continue;
      const want = {};
      list.forEach(r => { if (r && r.id) want[r.id] = !!r.enabled; });
      const opt = presetName ? { type, name: presetName } : { type };
      try {
        await upd(regexes => {
          (regexes || []).forEach(r => { if (r && r.id in want && r.enabled !== want[r.id]) { r.enabled = want[r.id]; n++; } });
          return regexes;
        }, opt);
      } catch (e) { console.warn('[预设管理器] 正则还原失败', type, e); }
    }
    return n;
  }

  function applyScriptState(state) {
    if (!state) return 0;
    let n = 0;
    for (const [type] of SCRIPT_SCOPES) {
      const list = state[type];
      if (!Array.isArray(list) || !list.length) continue;
      const upd = thFn('updateScriptTreesWith');
      if (!upd) continue;
      const want = {};
      list.forEach(s => { if (s && s.id) want[s.id] = !!s.enabled; });
      const walk = trees => {
        (trees || []).forEach(t => {
          if (!t) return;
          if (t.id in want && t.enabled !== want[t.id]) { t.enabled = want[t.id]; n++; }
          if (Array.isArray(t.scripts)) walk(t.scripts);
        });
      };
      try { upd(trees => { walk(trees); return trees; }, { type }); } catch (e) { console.warn('[预设管理器] 脚本还原失败', type, e); }
    }
    return n;
  }

  /* ---------------- 快照：预设条目 / 分组开关 ----------------
     预设条目开关存在 preset.prompt_order（每个 character_id 一套 {identifier, enabled}）；
     酒馆助手（BaiBai Tools 等）的条目分组存在 preset.extensions.baibaiToolkit.presetPromptGroups，
     结构是 { version, groups:[{id,name,order,collapsed,enabled}], prompts:{[promptId]:{groupId}} }，
     其中 group.enabled=false 表示整组关闭。两样都要进快照，否则还原时分组状态是错的。 */
  function readBaibaiGroups(presetData) {
    const ext = presetData && presetData.extensions;
    const bag = ext && ext.baibaiToolkit;
    const g = bag && bag.presetPromptGroups;
    return g && typeof g === 'object' ? g : null;
  }

  /* 当前预设的「实时」数据（酒馆内存里正在用的那份）。
     百宝箱的分组开关、条目勾选往往只先落到这份实时数据里，等保存才进预设本体；
     采集/还原都以它为准，才不会拿到一份旧数据。 */
  function getLivePreset() {
    try {
      const st = ctx.getSTContext();
      const live = st && st.chatCompletionSettings;
      return live && typeof live === 'object' ? live : null;
    } catch { return null; }
  }
  function isCurrentPreset(presetName) {
    try { return !!presetName && ctx.getCurrentPresetName() === presetName; } catch { return false; }
  }

  function capturePromptState(presetData, presetName) {
    if (!presetData || typeof presetData !== 'object') return null;
    const live = isCurrentPreset(presetName) ? getLivePreset() : null;
    const src = (live && Array.isArray(live.prompt_order) ? live : presetData);
    const promptOrder = Array.isArray(src.prompt_order)
      ? src.prompt_order.map(e => ({
        character_id: e && e.character_id != null ? e.character_id : '',
        order: (Array.isArray(e && e.order) ? e.order : [])
          .filter(o => o && o.identifier)
          .map(o => ({ identifier: o.identifier, enabled: o.enabled !== false })),
      }))
      : [];
    const groups = readBaibaiGroups(src) || readBaibaiGroups(presetData);
    if (!promptOrder.length && !groups) return null;
    return {
      promptOrder,
      groups: groups ? JSON.parse(JSON.stringify(groups)) : null,
    };
  }

  function countState(state) {
    const orders = (state && state.promptOrder) || [];
    const total = orders.reduce((n, e) => n + (e.order || []).length, 0);
    const off = orders.reduce((n, e) => n + (e.order || []).filter(o => !o.enabled).length, 0);
    const gs = (state && state.groups && Array.isArray(state.groups.groups)) ? state.groups.groups : [];
    const gOff = gs.filter(g => g && g.enabled === false).length;
    return { total, off, groups: gs.length, groupsOff: gOff };
  }

  /* 只改「开关」和「分组状态」，其余（提示词内容、顺序、参数）保持预设当前的样子，避免整包覆盖 */
  async function applyPromptState(presetName, state) {
    const res = { entries: 0, groups: 0, groupsTotal: 0 };
    if (!state || !presetName) return res;
    const cur = await ctx.getPresetData(presetName);
    if (!cur) return res;
    let changed = false;

    const livePreset = isCurrentPreset(presetName) ? getLivePreset() : null;
    let liveTouched = false;

    const applyEntries = orderArr => {
      if (!Array.isArray(orderArr) || !Array.isArray(state.promptOrder)) return 0;
      let n = 0;
      const savedByChar = new Map(state.promptOrder.map(e => [String(e.character_id), e]));
      orderArr.forEach(entry => {
        const saved = savedByChar.get(String(entry && entry.character_id));
        if (!saved) return;
        const want = new Map((saved.order || []).map(o => [o.identifier, o.enabled]));
        (entry.order || []).forEach(o => {
          if (!o || !want.has(o.identifier)) return;
          const flag = want.get(o.identifier);
          if ((o.enabled !== false) !== flag) {
            o.enabled = flag;
            n++;
          }
        });
      });
      return n;
    };

    const n1 = applyEntries(cur.prompt_order);
    if (n1) { res.entries += n1; changed = true; }
    if (livePreset) {
      const n2 = applyEntries(livePreset.prompt_order);
      if (n2) liveTouched = true;
    }

    if (state.groups && Array.isArray(state.groups.groups) && state.groups.groups.length) {
      const next = JSON.parse(JSON.stringify(state.groups));
      cur.extensions = (cur.extensions && typeof cur.extensions === 'object') ? cur.extensions : {};
      const bag = (cur.extensions.baibaiToolkit && typeof cur.extensions.baibaiToolkit === 'object') ? cur.extensions.baibaiToolkit : {};
      if (JSON.stringify(bag.presetPromptGroups || null) !== JSON.stringify(next)) {
        bag.presetPromptGroups = next;
        cur.extensions.baibaiToolkit = bag;
        changed = true;
      }
      /* 百宝箱的分组是「实时读」的：只写文件、不同步到正在用的内存，界面和生成都还是旧分组 */
      if (livePreset) {
        livePreset.extensions = (livePreset.extensions && typeof livePreset.extensions === 'object') ? livePreset.extensions : {};
        const liveBag = (livePreset.extensions.baibaiToolkit && typeof livePreset.extensions.baibaiToolkit === 'object') ? livePreset.extensions.baibaiToolkit : {};
        liveBag.presetPromptGroups = JSON.parse(JSON.stringify(next));
        livePreset.extensions.baibaiToolkit = liveBag;
        liveTouched = true;
      }
      res.groupsTotal = next.groups.length;
      res.groups = next.groups.filter(g => g && g.enabled === false).length;
    }

    if (changed) {
      const ok = await ctx.saveNewPresetBackground(presetName, cur);
      if (ok && typeof ctx.refreshPresetLive === 'function') {
        try { await ctx.refreshPresetLive(); } catch (e) { console.warn('[预设管理器] 刷新预设失败', e); }
      }
    } else if (liveTouched && typeof ctx.refreshPresetLive === 'function') {
      /* 只补齐了实时内存（存量预设本来就和快照一致），也要让界面重画一次 */
      try { await ctx.refreshPresetLive(); } catch {}
    }
    return res;
  }

  async function applySnapshot(snap, opt = {}) {
    if (!snap) return false;
    const d = data();
    const list = await ctx.getPresetList();
    if (snap.preset) {
      if (!list.includes(snap.preset)) return showToast(`快照里的预设「${snap.preset}」已不存在（快照只记开关状态，不保存预设本体）`, 'error');
      const cur = ctx.getCurrentPresetName();
      if (cur !== snap.preset) await ctx.switchPreset(snap.preset);
    }
    const rn = await applyRegexState(snap.regex, snap.preset);
    const sn = applyScriptState(snap.scripts);
    let promptTip = '';
    if (snap.promptState && snap.preset) {
      const ps = await applyPromptState(snap.preset, snap.promptState);
      if (ps.entries) promptTip += `、条目 ${ps.entries} 项`;
      if (ps.groupsTotal) promptTip += `、分组 ${ps.groupsTotal} 组${ps.groups ? `（${ps.groups} 组关）` : ''}`;
    }
    let reasonTip = '';
    if (snap.reasoning) {
      const ok = await ctx.applyReasoningPreset(snap.reasoning);
      if (ok) reasonTip = `，推理「${snap.reasoning}」`;
    }
    if (!opt.silent) {
      showToast(`已还原快照「${snap.name}」：预设正则 ${rn} 项、预设脚本 ${sn} 项${promptTip}${reasonTip}`, 'success');
    }
    renderBinding();
    return true;
  }

  async function createSnapshot() {
    const preset = ctx.getCurrentPresetName();
    if (!preset) return showToast('当前没有正在使用的预设', 'error');
    const name = await showPrompt('新建快照', `${preset} · ${fmtTime(Date.now())}`, '给这个快照起个名字...');
    if (!name || !name.trim()) return;
    const presetData = await ctx.getPresetData(preset);
    const info = getCurrentInfoSafe();
    const snap = {
      id: uid(),
      name: name.trim(),
      folderId: snapPath.length ? snapPath[snapPath.length - 1] : '',
      createdAt: Date.now(),
      preset,
      promptState: capturePromptState(presetData, preset),
      reasoning: currentReasoningName(),
      regex: captureRegex(),
      scripts: captureScripts(),
      charKey: info?.char?.key || '',
      charName: info?.char?.name || '',
      chatKey: info?.chatKey || '',
    };
    const d = data();
    d.snapshots.unshift(snap);
    if (!save(d)) { showToast('快照保存失败：本地存储空间不足', 'error'); return; }
    renderSnap();
    showToast(`已保存快照「${snap.name}」`, 'success');
  }

  function currentReasoningName() {
    try {
      const sel = ctx.getReasoningSelectEl();
      if (!sel) return '';
      return (sel.options[sel.selectedIndex]?.text || '').trim();
    } catch { return ''; }
  }

  function getCurrentInfoSafe() {
    try { return getContextInfo(); } catch { return null; }
  }

  /* ---------------- 快照分类 ---------------- */
  let snapPath = [];

  function folderChildren(parentId) {
    return data().snapFolders.filter(f => (f.parentId || '') === parentId);
  }
  function folderById(id) {
    return data().snapFolders.find(f => f.id === id) || null;
  }
  function pathOf(id) {
    const out = [];
    let cur = folderById(id);
    let guard = 0;
    while (cur && guard++ < 20) { out.unshift(cur); cur = cur.parentId ? folderById(cur.parentId) : null; }
    return out;
  }

  /* ---------------- 渲染：绑定面板 ----------------
     绑定只认快照：快照里已经含预设本体、条目/分组开关、正则与脚本、推理，绑一个对象就够了。 */
  function snapLabel(s) {
    const chain = (s.folderId ? pathOf(s.folderId).map(f => f.name) : []).concat([s.name]);
    return chain.join(' / ');
  }

  function fillPresetSelects() {
    const d = data();
    const list = d.snapshots.slice().sort((a, b) => b.createdAt - a.createdAt);
    const info = getCurrentInfoSafe();
    const curCharId = info && info.char ? (d.bindings.characters[info.char.key] || {}).snapshotId : '';
    const curChatId = info && info.chatKey ? (d.bindings.chats[info.chatKey] || {}).snapshotId : '';
    ['#th-pm-bind-char-select', '#th-pm-bind-chat-select'].forEach(sel => {
      const el = winEl.querySelector(sel);
      if (!el) return;
      const chosen = sel.includes('char') ? curCharId : curChatId;
      el.innerHTML = list.length
        ? list.map(s => `<option value="${esc(s.id)}" ${s.id === chosen ? 'selected' : ''}>${esc(snapLabel(s))}${s.preset ? ` · ${esc(s.preset)}` : ''}</option>`).join('')
        : '<option value="">（还没有快照，先去「快照」页新建一个）</option>';
    });
  }

  function nameOfBinding(kind, key, v) {
    if (v && v.name) return v.name;
    if (kind === 'character') {
      const avatar = key.replace(/^char:/, '');
      try {
        const c = ctx.getSTContext();
        const ch = (c && Array.isArray(c.characters) ? c.characters : []).find(x => (x.avatar || x.name) === avatar);
        if (ch && ch.name) return ch.name;
      } catch {}
      return avatar;
    }
    return key.replace(/^chat:/, '');
  }

  function bindingChip(b) {
    if (!b) return '<span class="th-pm-dim">未绑定</span>';
    if (b.snapshotId) {
      const s = data().snapshots.find(x => x.id === b.snapshotId);
      const nm = s ? s.name : (b.snapshotName || '快照已删除');
      return `<span class="th-pm-chip is-on" title="绑定到快照：${esc(nm)}">📷 ${esc(nm)}</span>`;
    }
    return `<span class="th-pm-chip is-warn" title="旧版预设绑定：只切预设，不含条目/分组/正则/脚本状态">预设 ${esc(b.preset || '')}</span>`;
  }

  function bindingTarget(b) {
    if (!b) return '';
    if (b.snapshotId) {
      const s = data().snapshots.find(x => x.id === b.snapshotId);
      return s ? snapLabel(s) : (b.snapshotName || '快照已删除');
    }
    return b.preset || '';
  }

  function renderBinding() {
    const info = getCurrentInfoSafe();
    const d = data();
    const charName = winEl.querySelector('#th-pm-bind-char-name');
    const chatName = winEl.querySelector('#th-pm-bind-chat-name');
    const charVal = winEl.querySelector('#th-pm-bind-char-val');
    const chatVal = winEl.querySelector('#th-pm-bind-chat-val');
    const auto = winEl.querySelector('#th-pm-auto-bind');
    if (!info) {
      if (charName) charName.textContent = '未选择角色';
      if (chatName) chatName.textContent = '未打开聊天';
      if (charVal) charVal.innerHTML = '<span class="th-pm-dim">未绑定</span>';
      if (chatVal) chatVal.innerHTML = '<span class="th-pm-dim">未绑定</span>';
    } else {
      if (charName) charName.textContent = info.char ? info.char.name : '未选择角色';
      if (chatName) chatName.textContent = info.chatName || '未打开聊天';
      const cb = info.char ? d.bindings.characters[info.char.key] : null;
      const ab = info.chatKey ? d.bindings.chats[info.chatKey] : null;
      if (charVal) charVal.innerHTML = bindingChip(cb);
      if (chatVal) chatVal.innerHTML = bindingChip(ab);
    }
    if (auto) auto.checked = d.autoApply !== false;

    const rows = [];
    Object.entries(d.bindings.characters).forEach(([k, v]) => {
      rows.push({ kind: 'character', key: k, name: nameOfBinding('character', k, v), target: bindingTarget(v), snapshotId: v.snapshotId || '' });
    });
    Object.entries(d.bindings.chats).forEach(([k, v]) => {
      rows.push({ kind: 'chat', key: k, name: nameOfBinding('chat', k, v), target: bindingTarget(v), snapshotId: v.snapshotId || '' });
    });
    const listEl = winEl.querySelector('#th-pm-bind-list');
    const countEl = winEl.querySelector('#th-pm-bind-count');
    if (countEl) countEl.textContent = rows.length ? `${rows.length} 条` : '';
    if (listEl) {
      listEl.innerHTML = rows.length
        ? rows.map(r => `
          <div class="th-pm-bind-item">
            <span class="th-pm-bind-kind ${r.kind}">${r.kind === 'chat' ? '聊天' : '角色'}</span>
            <span class="th-pm-bind-nm" title="${esc(r.name)}">${esc(r.name)}</span>
            <span class="th-pm-bind-p" title="${esc(r.target)}">${r.snapshotId ? '📷 ' : ''}${esc(r.target)}</span>
            <button class="th-pm-mini-btn" data-del="${esc(r.key)}" data-kind="${r.kind}" title="解除绑定">${ctx.ICONS.close}</button>
          </div>`).join('')
        : '<div class="th-pm-empty">还没有任何绑定。上面选一个快照，点「绑定快照」即可。</div>';
      listEl.querySelectorAll('[data-del]').forEach(btn => {
        btn.addEventListener('click', () => clearBinding(btn.dataset.kind, btn.dataset.del));
      });
    }
    renderBindingTree(rows);
  }

  let bindView = 'obj';

  /* 按快照查看：文件夹 → 快照 → 绑定了谁，逐层可折叠 */
  let bindOpen = new Set();
  function renderBindingTree(rowsIn) {
    const tree = winEl.querySelector('#th-pm-bind-tree');
    if (!tree) return;
    const d = data();
    const rows = rowsIn || [];
    const bySnap = {};
    rows.filter(r => r.snapshotId).forEach(r => { (bySnap[r.snapshotId] = bySnap[r.snapshotId] || []).push(r); });
    const has = id => !!(bySnap[id] && bySnap[id].length);
    const html = [];
    const kindTag = r => `<span class="th-pm-bind-kind ${r.kind}">${r.kind === 'chat' ? '聊天' : '角色'}</span>`;
    const caret = open => `<span class="th-pm-tree-caret ${open ? 'is-open' : ''}"></span>`;

    const bindRow = (r, depth) => {
      html.push(`<div class="th-pm-tree-bind" style="padding-left:${depth * 13 + 15}px">
        ${kindTag(r)}<span class="th-pm-tree-nm" title="${esc(r.name)}">${esc(r.name)}</span>
        <span class="th-pm-tree-arrow">→</span><span class="th-pm-tree-p" title="${esc(r.target)}">${esc(r.target)}</span>
      </div>`);
    };

    const snapBlock = (s, depth) => {
      const binds = bySnap[s.id] || [];
      const key = 's:' + s.id;
      const open = bindOpen.has(key);
      html.push(`<div class="th-pm-tree-snap is-toggle" data-ts="${esc(s.id)}" style="padding-left:${depth * 13 + 15}px">
        ${caret(open)}
        <span class="th-pm-tree-snapnm" title="${esc(s.name)}">${esc(s.name)}</span>
        <span class="th-pm-chip">${esc(s.preset || '')}</span>
        <span class="th-pm-tree-cnt">${binds.length}</span>
      </div>`);
      if (open) binds.forEach(r => bindRow(r, depth + 1));
    };

    const subtreeHas = (fid, guard = 0) => {
      if (guard > 12) return false;
      return d.snapFolders.some(x => x.parentId === fid && (d.snapshots.some(s => s.folderId === x.id && has(s.id)) || subtreeHas(x.id, guard + 1)));
    };
    const subtreeCount = (fid, guard = 0) => {
      if (guard > 12) return 0;
      return d.snapFolders.filter(x => x.parentId === fid).reduce((n, x) =>
        n + d.snapshots.filter(s => s.folderId === x.id && has(s.id)).length + subtreeCount(x.id, guard + 1), 0);
    };

    const walk = (parentId, depth) => {
      d.snapFolders.filter(f => (f.parentId || '') === parentId).forEach(f => {
        const snaps = d.snapshots.filter(s => s.folderId === f.id && has(s.id)).sort((a, b) => b.createdAt - a.createdAt);
        if (!snaps.length && !subtreeHas(f.id)) return;
        const key = 'f:' + f.id;
        const open = bindOpen.has(key);
        const total = snaps.length + subtreeCount(f.id);
        html.push(`<div class="th-pm-tree-folder is-toggle" data-tf="${esc(f.id)}" style="padding-left:${depth * 13}px">
          ${caret(open)}
          ${ctx.ICONS.folder}<span class="th-pm-tree-fnm" title="${esc(f.name)}">${esc(f.name)}</span>
          <span class="th-pm-tree-cnt">${total}</span>
        </div>`);
        if (open) {
          snaps.forEach(s => snapBlock(s, depth + 1));
          walk(f.id, depth + 1);
        }
      });
    };

    walk('', 0);
    d.snapshots.filter(s => !s.folderId && has(s.id)).sort((a, b) => b.createdAt - a.createdAt).forEach(s => snapBlock(s, 0));

    Object.keys(bySnap).filter(id => !d.snapshots.some(s => s.id === id)).forEach(id => {
      html.push(`<div class="th-pm-tree-folder">${ctx.ICONS.folder}<span class="th-pm-tree-fnm">已删除的快照</span></div>`);
      bySnap[id].forEach(r => bindRow(r, 0));
    });

    /* 旧版「直接绑预设」的绑定：保留可用，但不在快照树下，单独列出来提醒改绑快照 */
    const legacy = rows.filter(r => !r.snapshotId);
    if (legacy.length) {
      html.push(`<div class="th-pm-tree-folder"><span class="th-pm-tree-fnm">旧版预设绑定 · 建议改成快照</span><span class="th-pm-tree-cnt">${legacy.length}</span></div>`);
      legacy.forEach(r => bindRow(r, 0));
    }

    tree.innerHTML = html.length
      ? html.join('')
      : '<div class="th-pm-empty">还没有「快照 → 对象」的绑定。在快照页点「⋯ → 绑到当前聊天」，这里就会按文件夹列出来。</div>';
    tree.querySelectorAll('[data-tf]').forEach(el => el.addEventListener('click', () => {
      const k = 'f:' + el.dataset.tf;
      if (bindOpen.has(k)) bindOpen.delete(k); else bindOpen.add(k);
      renderBindingTree(rows);
    }));
    tree.querySelectorAll('[data-ts]').forEach(el => el.addEventListener('click', () => {
      const k = 's:' + el.dataset.ts;
      if (bindOpen.has(k)) bindOpen.delete(k); else bindOpen.add(k);
      renderBindingTree(rows);
    }));
    tree.hidden = bindView !== 'snap';
    tree.style.display = bindView === 'snap' ? 'block' : 'none';
  }

/* ---------------- 渲染：快照面板 ---------------- */
  let snapKeyword = '';
  let snapSelectMode = false;
  const snapSel = new Set();
  let snapScopeIds = [];

  function folderKids(parentId) {
    return data().snapFolders.filter(f => (f.parentId || '') === parentId);
  }
  function folderById(id) {
    return data().snapFolders.find(f => f.id === id) || null;
  }
  function pathOf(id) {
    const out = [];
    let cur = folderById(id);
    let guard = 0;
    while (cur && guard++ < 20) { out.unshift(cur); cur = cur.parentId ? folderById(cur.parentId) : null; }
    return out;
  }
  function descendantIds(id) {
    const out = [];
    const walk = pid => folderKids(pid).forEach(f => { out.push(f.id); walk(f.id); });
    walk(id);
    return out;
  }
  function closeCardMenus() {
    winEl.querySelectorAll('.th-pm-cardmenu-wrap.is-open, .th-pm-crumb-wrap.is-open').forEach(w => w.classList.remove('is-open'));
  }

  /* 面包屑每级的下拉：可跨级直接跳到任意层 */
  function menuItems(parentId, base, depth) {
    return folderKids(parentId).map(f => {
      const b = base.concat([f.id]);
      const item = `<button class="th-pm-cm-item" data-goto="${b.join('|')}">
          <span class="th-pm-cm-pad" style="width:${depth * 11}px"></span>${ctx.ICONS.folder}<span class="th-pm-cm-nm">${esc(f.name)}</span>
        </button>`;
      return item + (depth < 3 ? menuItems(f.id, b, depth + 1) : '');
    }).join('');
  }

  function renderSnap() {
    const d = data();
    const pathEl = winEl.querySelector('#th-pm-snap-path');
    const bodyEl = winEl.querySelector('#th-pm-snap-body');
    if (!pathEl || !bodyEl) return;

    const segs = [{ id: '', name: '全部快照' }].concat(
      snapPath.map((id, i) => { const f = folderById(id); return { id, name: f ? f.name : '已删除', i }; })
    );
    pathEl.innerHTML = segs.map((seg, i) => {
      const isLast = i === segs.length - 1;
      const prefix = segs.slice(1, i + 1).map(s => s.id);
      const items = menuItems(seg.id, prefix, 0);
      return `<span class="th-pm-crumb-wrap">
        <button class="th-pm-crumb ${isLast ? 'is-current' : ''}" data-nav="${i - 1}">${esc(seg.name)}</button>
        <button class="th-pm-crumb-caret" data-caret="${i}">${ctx.ICONS.down || '▾'}</button>
        <div class="th-pm-crumb-menu">
          <div class="th-pm-cm-head">跳到</div>
          ${items || '<div class="th-pm-cm-empty">这一层还没有子文件夹</div>'}
          <button class="th-pm-cm-new" data-cmnew="${prefix.join('|')}">＋ 在此新建文件夹</button>
        </div>
      </span>${isLast ? '' : '<span class="th-pm-crumb-sep">/</span>'}`;
    }).join('');

    const here = snapPath.length ? snapPath[snapPath.length - 1] : '';
    const kw = snapKeyword.trim().toLowerCase();
    /* 搜索框与关键字保持同步（进入/退出文件夹、点清空时都要回填） */
    const kwEl = winEl.querySelector('#th-pm-snap-search');
    if (kwEl && kwEl.value !== snapKeyword) kwEl.value = snapKeyword;
    const clearEl = winEl.querySelector('#th-pm-snap-search-clear');
    if (clearEl) clearEl.style.display = snapKeyword ? 'flex' : 'none';
    const folders = kw ? [] : folderKids(here);
    const snaps = d.snapshots
      .filter(s => (kw ? true : (s.folderId || '') === here))
      .filter(s => !kw || (s.name + s.preset + (s.reasoning || '')).toLowerCase().includes(kw))
      .sort((a, b) => b.createdAt - a.createdAt);
    snapScopeIds = snaps.map(s => s.id);

    const folderHtml = folders.map(f => {
      const cnt = d.snapshots.filter(s => s.folderId === f.id).length;
      const sub = folderKids(f.id).length;
      return `<div class="th-pm-folder-card" data-enter="${f.id}">
        <span class="th-pm-folder-ic">${ctx.ICONS.folder}</span>
        <span class="th-pm-folder-nm" title="${esc(f.name)}">${esc(f.name)}</span>
        <span class="th-pm-folder-cnt">${cnt}${sub ? ` · ${sub} 层` : ''}</span>
        <span class="th-pm-cardmenu-wrap">
          <button class="th-pm-mini-btn th-pm-folder-plus" data-fnew="${f.id}" title="在「${esc(f.name)}」下新建子文件夹">${ctx.ICONS.plus || '＋'}</button>
          <button class="th-pm-mini-btn" data-fmenu="${f.id}" title="更多">${ctx.ICONS.dots || '⋯'}</button>
          <span class="th-pm-cardmenu">
            <button data-frename="${f.id}">重命名</button>
            <button data-fmove="${f.id}">移动到…</button>
            <button class="danger" data-frm="${f.id}">删除</button>
          </span>
        </span>
      </div>`;
    }).join('');

    const snapHtml = snaps.map(s => {
      const rx = Object.values(s.regex || {}).flat();
      const rxOn = rx.filter(x => x.enabled).length;
      const sc = Object.values(s.scripts || {}).flat();
      const scOn = sc.filter(x => x.enabled).length;
      const psum = countState(s.promptState);
      const sel = snapSel.has(s.id);
      return `<div class="th-pm-snap-card ${sel ? 'is-sel' : ''} ${snapSelectMode ? 'is-selectable' : ''}" data-snap="${s.id}">
        ${snapSelectMode ? `<span class="th-pm-check-dot">${sel ? '✓' : ''}</span>` : ''}
        <div class="th-pm-snap-top">
          <span class="th-pm-snap-name" title="${esc(s.name)}">${esc(s.name)}</span>
          <span class="th-pm-snap-time">${fmtTime(s.createdAt)}</span>
        </div>
        <div class="th-pm-snap-meta">
          <span class="th-pm-chip">${esc(s.preset || '—')}</span>
          ${s.reasoning ? `<span class="th-pm-chip">推理 ${esc(s.reasoning)}</span>` : ''}
          ${psum.total ? `<span class="th-pm-chip" title="预设条目：共 ${psum.total} 条，快照中 ${psum.off} 条是关的">条目 ${psum.total - psum.off}/${psum.total}</span>` : ''}
          ${psum.groups ? `<span class="th-pm-chip ${psum.groupsOff ? 'is-warn' : ''}" title="酒馆助手条目分组：共 ${psum.groups} 组，快照中 ${psum.groupsOff} 组是关的">分组 ${psum.groups}${psum.groupsOff ? ` · ${psum.groupsOff} 关` : ''}</span>` : ''}
          ${rx.length ? `<span class="th-pm-chip" title="只记录随预设走的「预设正则」，全局 / 角色正则不进快照">预设正则 ${rxOn}/${rx.length}</span>` : ''}
          ${sc.length ? `<span class="th-pm-chip" title="只记录随预设走的「预设脚本」，全局 / 角色脚本不进快照">预设脚本 ${scOn}/${sc.length}</span>` : ''}
        </div>
        <div class="th-pm-snap-ops">
          <button class="th-pm-batch-btn" data-act="apply">还原</button>
          <span class="th-pm-cardmenu-wrap">
            <button class="th-pm-mini-btn" data-smenu="${s.id}" title="更多操作">${ctx.ICONS.dots || '⋯'}</button>
            <span class="th-pm-cardmenu" data-menu-of="${s.id}">
              <button data-act="bindchat">绑到当前聊天</button>
              <button data-act="bindchar">绑到当前角色</button>
              <button data-act="move">移动到…</button>
              <button data-act="rename">改名</button>
              <button class="danger" data-act="del">删除</button>
            </span>
          </span>
        </div>
      </div>`;
    }).join('');

    bodyEl.innerHTML = (folderHtml || snapHtml)
      ? (folderHtml + snapHtml)
      : `<div class="th-pm-empty">${kw ? '没有匹配的快照' : '这里还没有快照，点上方「新建快照」把当前预设定格下来'}</div>`;

    const batchbar = winEl.querySelector('#th-pm-snap-batchbar');
    if (batchbar) {
      batchbar.hidden = !snapSelectMode;
      batchbar.style.display = snapSelectMode ? 'flex' : 'none';
      const cntEl = batchbar.querySelector('.th-pm-sel-count');
      if (cntEl) cntEl.textContent = `已选 ${snapSel.size}`;
    }
    const selBtn = winEl.querySelector('#th-pm-snap-select');
    if (selBtn) selBtn.classList.toggle('is-on', snapSelectMode);

    /* 面包屑：点名称回到该层，点箭头展开下拉，可跨级跳转 */
    pathEl.querySelectorAll('[data-nav]').forEach(b => {
      b.addEventListener('click', () => {
        const i = Number(b.dataset.nav);
        snapPath = i < 0 ? [] : snapPath.slice(0, i + 1);
        renderSnap();
      });
    });
    pathEl.querySelectorAll('[data-goto]').forEach(b => {
      b.addEventListener('click', () => {
        snapPath = b.dataset.goto.split('|').filter(Boolean);
        snapKeyword = '';
        const kwEl = winEl.querySelector('#th-pm-snap-search');
        if (kwEl) kwEl.value = '';
        renderSnap();
      });
    });
    pathEl.querySelectorAll('[data-cmnew]').forEach(b => {
      b.addEventListener('click', async () => {
        const base = b.dataset.cmnew ? b.dataset.cmnew.split('|').filter(Boolean) : [];
        const raw = await showPrompt('新建文件夹', '', '输入文件夹名称（不支持 /，需要更深就逐层新建）');
        if (!raw || !raw.trim()) return;
        const nm = raw.trim();
        if (nm.includes('/')) return showToast('名称里不能包含 /，请逐层新建', 'error');
        const dd = data();
        const parentId = base.length ? base[base.length - 1] : '';
        if (dd.snapFolders.some(x => (x.parentId || '') === parentId && x.name === nm)) return showToast('这一层已经有同名文件夹', 'error');
        const nf = { id: uid(), name: nm, parentId };
        dd.snapFolders.push(nf);
        save(dd); renderSnap();
        showToast(`已创建「${nm}」`, 'success');
      });
    });

    /* 文件夹卡上的 ＋：直接在这一层下新建子文件夹，并进入该层 */
    bodyEl.querySelectorAll('[data-fnew]').forEach(btn => {
      btn.addEventListener('click', async e => {
        e.stopPropagation();
        const parentId = btn.dataset.fnew;
        const raw = await showPrompt('新建子文件夹', '', '输入名称（不支持 /，需要更深就再逐层新建）');
        if (!raw || !raw.trim()) return;
        const nm = raw.trim();
        if (nm.includes('/')) return showToast('名称里不能包含 /，请逐层新建', 'error');
        const dd = data();
        if (dd.snapFolders.some(x => (x.parentId || '') === parentId && x.name === nm)) return showToast('这一层已经有同名文件夹', 'error');
        const nf = { id: uid(), name: nm, parentId };
        dd.snapFolders.push(nf);
        save(dd);
        snapPath = [...snapPath, parentId, nf.id];
        renderSnap();
        showToast(`已在「${nm}」里建好，共 ${snapPath.length} 层`, 'success');
      });
    });

    bodyEl.querySelectorAll('[data-enter]').forEach(el => {
      el.addEventListener('click', e => {
        if (e.target.closest('button') || e.target.closest('.th-pm-cardmenu')) return;
        snapPath = [...snapPath, el.dataset.enter];
        snapKeyword = '';
        renderSnap();
      });
    });

    /* 关闭所有卡片菜单（事件委托在 buildPanels 中统一处理） */
    bodyEl.querySelectorAll('[data-frename]').forEach(btn => {
      btn.addEventListener('click', async e => {
        e.stopPropagation();
        const f = folderById(btn.dataset.frename);
        if (!f) return;
        const n = await showPrompt('重命名文件夹', f.name, '请输入新的名称...');
        if (!n || !n.trim()) return;
        const dd = data();
        const t = dd.snapFolders.find(x => x.id === f.id);
        if (t) t.name = n.trim();
        save(dd); renderSnap();
      });
    });
    bodyEl.querySelectorAll('[data-fmove]').forEach(btn => {
      btn.addEventListener('click', async e => { e.stopPropagation(); await moveFolderDialog(btn.dataset.fmove); });
    });
    bodyEl.querySelectorAll('[data-frm]').forEach(btn => {
      btn.addEventListener('click', async e => {
        e.stopPropagation();
        const id = btn.dataset.frm;
        const f = folderById(id);
        if (!f) return;
        const kids = descendantIds(id);
        const inHere = data().snapshots.filter(s => s.folderId === id).length;
        const ok = await showConfirm('删除文件夹', `确定删除「${f.name}」？\n其中 ${inHere} 个快照会移到上一层，${kids.length} 个子文件夹会一并删除，快照本身不会丢失。`, true);
        if (!ok) return;
        const dd = data();
        const parent = f.parentId || '';
        dd.snapFolders = dd.snapFolders.filter(x => x.id !== id && !kids.includes(x.id));
        dd.snapshots.forEach(s => { if (s.folderId === id || kids.includes(s.folderId)) s.folderId = parent; });
        if (snapPath.includes(id)) snapPath = snapPath.slice(0, snapPath.indexOf(id));
        save(dd); renderSnap();
      });
    });

    bodyEl.querySelectorAll('[data-snap]').forEach(card => {
      const id = card.dataset.snap;
      const snap = () => data().snapshots.find(s => s.id === id);
      card.addEventListener('click', e => {
        if (!snapSelectMode) return;
        if (e.target.closest('.th-pm-cardmenu-wrap')) return;
        if (snapSel.has(id)) snapSel.delete(id); else snapSel.add(id);
        renderSnap();
      });
      card.querySelectorAll('[data-act]').forEach(btn => {
        btn.addEventListener('click', async e => {
          e.stopPropagation();
          const s = snap();
          if (!s) return;
          const act = btn.dataset.act;
          closeCardMenus();
          if (act === 'apply') {
            const ok = await showConfirm('还原快照', `将切换到预设「${s.preset}」，并还原条目 / 分组开关与预设正则、预设脚本状态，确定继续？`);
            if (ok) await applySnapshot(s);
          } else if (act === 'bindchat') {
            const info = getCurrentInfoSafe();
            if (!info || !info.chatKey) return showToast('当前没有打开的聊天', 'error');
            bindToSnapshot('chat', s.id);
          } else if (act === 'bindchar') {
            const info = getCurrentInfoSafe();
            if (!info || !info.char) return showToast('当前没有选中的角色', 'error');
            bindToSnapshot('character', s.id);
          } else if (act === 'rename') {
            const n = await showPrompt('重命名快照', s.name, '请输入新的快照名称...');
            if (!n || !n.trim()) return;
            const dd = data();
            const t = dd.snapshots.find(x => x.id === id);
            if (t) t.name = n.trim();
            save(dd); renderSnap();
          } else if (act === 'move') {
            await moveSnapshotDialog([id]);
          } else if (act === 'del') {
            const ok = await showConfirm('删除快照', `确定删除快照「${s.name}」吗？`, true);
            if (!ok) return;
            const dd = data();
            dd.snapshots = dd.snapshots.filter(x => x.id !== id);
            dropBindingsForSnapshots(dd, [id]);
            snapSel.delete(id);
            save(dd); renderSnap();
          }
        });
      });
    });
  }

  /* 移动快照到某个文件夹（支持批量） */
  async function moveSnapshotDialog(ids) {
    const list = Array.isArray(ids) ? ids : [ids];
    const rows = [`<button class="th-pm-move-opt" data-mv="" style="padding-left:12px;justify-content:flex-start">${ctx.ICONS.folder}<span class="th-pm-mv-nm">全部快照（根目录）</span></button>`];
    const walk = (parentId, depth) => folderKids(parentId).forEach(f => {
      rows.push(`<button class="th-pm-move-opt" data-mv="${f.id}" style="padding-left:${12 + depth * 14}px;justify-content:flex-start">${ctx.ICONS.folder}<span class="th-pm-mv-nm">${esc(f.name)}</span></button>`);
      walk(f.id, depth + 1);
    });
    walk('', 0);
    const modal = doc.createElement('div');
    modal.className = 'th-pm-modal-mask';
    modal.style.display = 'flex';
    modal.innerHTML = `<div class="th-pm-modal-card">
      <div class="th-pm-pop-title">移动 ${list.length} 个快照到</div>
      <div class="th-pm-move-list">${rows.join('')}</div>
      <div class="th-pm-dc-btns"><button class="th-pm-batch-btn cancel" data-close>取消</button></div>
    </div>`;
    winEl.appendChild(modal);
    modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
    modal.querySelector('[data-close]').addEventListener('click', () => modal.remove());
    modal.querySelectorAll('[data-mv]').forEach(b => {
      b.addEventListener('click', () => {
        const dd = data();
        dd.snapshots.forEach(s => { if (list.includes(s.id)) s.folderId = b.dataset.mv || ''; });
        save(dd); modal.remove(); snapSel.clear(); snapSelectMode = false; renderSnap();
        showToast(`已移动 ${list.length} 个快照`, 'success');
      });
    });
  }

  /* 移动文件夹本身（禁止移动到自己的子目录） */
  async function moveFolderDialog(id) {
    const f = folderById(id);
    if (!f) return;
    const banned = [id, ...descendantIds(id)];
    const rows = [`<button class="th-pm-move-opt" data-mvf="" style="padding-left:12px;justify-content:flex-start">${ctx.ICONS.folder}<span class="th-pm-mv-nm">根目录</span></button>`];
    const walk = (parentId, depth) => folderKids(parentId).forEach(x => {
      if (!banned.includes(x.id)) {
        rows.push(`<button class="th-pm-move-opt" data-mvf="${x.id}" style="padding-left:${12 + depth * 14}px;justify-content:flex-start">${ctx.ICONS.folder}<span class="th-pm-mv-nm">${esc(x.name)}</span></button>`);
      }
      walk(x.id, depth + 1);
    });
    walk('', 0);
    const modal = doc.createElement('div');
    modal.className = 'th-pm-modal-mask';
    modal.style.display = 'flex';
    modal.innerHTML = `<div class="th-pm-modal-card">
      <div class="th-pm-pop-title">把「${esc(f.name)}」移动到</div>
      <div class="th-pm-move-list">${rows.join('')}</div>
      <div class="th-pm-dc-btns"><button class="th-pm-batch-btn cancel" data-close>取消</button></div>
    </div>`;
    winEl.appendChild(modal);
    modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
    modal.querySelector('[data-close]').addEventListener('click', () => modal.remove());
    modal.querySelectorAll('[data-mvf]').forEach(b => {
      b.addEventListener('click', () => {
        const dd = data();
        const t = dd.snapFolders.find(x => x.id === id);
        if (t) t.parentId = b.dataset.mvf || '';
        save(dd); modal.remove(); renderSnap();
      });
    });
  }

  /* ---------------- 面板骨架 ---------------- */
  function buildPanels() {
    const bindPanel = winEl.querySelector('#th-pm-panel-binding');
    const snapPanel = winEl.querySelector('#th-pm-panel-snap');
    if (!bindPanel || !snapPanel) return;

    bindPanel.innerHTML = `
      <div class="th-pm-panel-scroll">
        <div class="th-pm-sec">
          <div class="th-pm-sec-head">
            <span class="th-pm-sec-title">当前上下文</span>
            <label class="th-pm-check"><input type="checkbox" id="th-pm-auto-bind" /> 切聊天时自动套用</label>
          </div>
          <div class="th-pm-bind-card">
            <div class="th-pm-bind-row">
              <span class="th-pm-bind-kind character">角色</span>
              <span class="th-pm-bind-name" id="th-pm-bind-char-name">—</span>
              <span class="th-pm-bind-val" id="th-pm-bind-char-val"></span>
            </div>
            <div class="th-pm-bind-actions">
              <select class="th-pm-select" id="th-pm-bind-char-select"></select>
              <button class="th-pm-batch-btn" id="th-pm-bind-char-set">绑定快照</button>
              <button class="th-pm-batch-btn cancel" id="th-pm-bind-char-clear">清除</button>
            </div>
          </div>
          <div class="th-pm-bind-card">
            <div class="th-pm-bind-row">
              <span class="th-pm-bind-kind chat">聊天</span>
              <span class="th-pm-bind-name" id="th-pm-bind-chat-name">—</span>
              <span class="th-pm-bind-val" id="th-pm-bind-chat-val"></span>
            </div>
            <div class="th-pm-bind-actions">
              <select class="th-pm-select" id="th-pm-bind-chat-select"></select>
              <button class="th-pm-batch-btn" id="th-pm-bind-chat-set">绑定快照</button>
              <button class="th-pm-batch-btn cancel" id="th-pm-bind-chat-clear">清除</button>
            </div>
          </div>
          <div class="th-pm-hint">绑定只认<b>快照</b>：一份快照里已经装了预设本体、条目与分组开关、正则 / 脚本、推理预设，绑一个就等于整套定稿。优先级：<b>聊天</b> &gt; <b>角色</b>；本聊天没单独绑就自动用角色的。</div>
        </div>
        <div class="th-pm-sec">
          <div class="th-pm-sec-head"><span class="th-pm-sec-title">已建立的绑定</span><span class="th-pm-count" id="th-pm-bind-count"></span></div>
          <div class="th-pm-seg" id="th-pm-bind-seg">
            <button class="is-on" data-view="obj">按对象</button>
            <button data-view="snap">按快照</button>
          </div>
          <div id="th-pm-bind-list" class="th-pm-list"></div>
          <div id="th-pm-bind-tree" class="th-pm-tree" style="display:none"></div>
        </div>
      </div>`;

    snapPanel.innerHTML = `
      <div class="th-pm-panel-scroll">
        <div class="th-pm-snap-bar">
          <button class="th-pm-batch-btn" id="th-pm-snap-new">＋ 新建快照</button>
          <button class="th-pm-batch-btn cancel" id="th-pm-snap-folder">＋ 文件夹</button>
          <div class="th-pm-search-wrap">
            <input class="th-pm-snap-search-input" id="th-pm-snap-search" placeholder="搜索快照..." />
            <button class="th-pm-snap-search-clear" id="th-pm-snap-search-clear" title="清空搜索内容">${ctx.ICONS.clear || '✕'}</button>
          </div>
          <button class="th-pm-batch-btn cancel" id="th-pm-snap-select" title="批量选择">选择</button>
        </div>
        <div id="th-pm-snap-path" class="th-pm-snap-path"></div>
        <div id="th-pm-snap-body" class="th-pm-snap-body"></div>
        <div class="th-pm-snap-batchbar" id="th-pm-snap-batchbar" hidden>
          <span class="th-pm-sel-count">已选 0</span>
          <button class="th-pm-batch-btn cancel" data-b="all">全选</button>
          <button class="th-pm-batch-btn" data-b="move">移动</button>
          <button class="th-pm-batch-btn danger" data-b="del">删除</button>
          <button class="th-pm-batch-btn cancel" data-b="cancel">取消</button>
        </div>
      </div>`;

    winEl.querySelector('#th-pm-auto-bind').addEventListener('change', e => {
      const d = data(); d.autoApply = e.target.checked; save(d);
      showToast(e.target.checked ? '已开启：切换聊天自动套用绑定' : '已关闭自动套用', 'success');
    });
    winEl.querySelector('#th-pm-bind-seg').addEventListener('click', e => {
      const b = e.target.closest('[data-view]');
      if (!b) return;
      bindView = b.dataset.view;
      winEl.querySelectorAll('#th-pm-bind-seg button').forEach(x => x.classList.toggle('is-on', x.dataset.view === bindView));
      const list = winEl.querySelector('#th-pm-bind-list');
      const tree = winEl.querySelector('#th-pm-bind-tree');
      if (list) list.style.display = bindView === 'obj' ? 'flex' : 'none';
      if (tree) tree.style.display = bindView === 'snap' ? 'block' : 'none';
      renderBinding();
    });
    winEl.querySelector('#th-pm-bind-char-set').addEventListener('click', () => bindCurrent('character'));
    winEl.querySelector('#th-pm-bind-chat-set').addEventListener('click', () => bindCurrent('chat'));
    winEl.querySelector('#th-pm-bind-char-clear').addEventListener('click', () => clearBinding('character'));
    winEl.querySelector('#th-pm-bind-chat-clear').addEventListener('click', () => clearBinding('chat'));
    winEl.querySelector('#th-pm-snap-new').addEventListener('click', createSnapshot);
    winEl.querySelector('#th-pm-snap-folder').addEventListener('click', async () => {
      const raw = await showPrompt('新建文件夹', '', '输入文件夹名称（不支持 /，需要更深就在文件夹卡上点 ＋）');
      if (!raw || !raw.trim()) return;
      const nm = raw.trim();
      if (nm.includes('/')) return showToast('名称里不能包含 /，请逐层新建', 'error');
      const d = data();
      const parentId = snapPath.length ? snapPath[snapPath.length - 1] : '';
      if (d.snapFolders.some(x => (x.parentId || '') === parentId && x.name === nm)) return showToast('这一层已经有同名文件夹', 'error');
      const nf = { id: uid(), name: nm, parentId };
      d.snapFolders.push(nf);
      save(d); snapPath = [...snapPath, nf.id]; renderSnap();
      showToast(`已创建「${nm}」`, 'success');
    });
    winEl.querySelector('#th-pm-snap-search').addEventListener('input', e => {
      snapKeyword = e.target.value;
      const clearBtn = winEl.querySelector('#th-pm-snap-search-clear');
      if (clearBtn) clearBtn.style.display = e.target.value ? 'flex' : 'none';
      renderSnap();
    });
    winEl.querySelector('#th-pm-snap-search-clear').addEventListener('click', () => {
      const input = winEl.querySelector('#th-pm-snap-search');
      if (input) { input.value = ''; input.focus(); }
      snapKeyword = '';
      const clearBtn = winEl.querySelector('#th-pm-snap-search-clear');
      if (clearBtn) clearBtn.style.display = 'none';
      renderSnap();
    });

    winEl.querySelector('#th-pm-snap-select').addEventListener('click', () => {
      snapSelectMode = !snapSelectMode;
      if (!snapSelectMode) snapSel.clear();
      renderSnap();
    });
    winEl.querySelector('#th-pm-snap-batchbar').addEventListener('click', async e => {
      const btn = e.target.closest('[data-b]');
      if (!btn) return;
      const b = btn.dataset.b;
      if (b === 'cancel') { snapSelectMode = false; snapSel.clear(); renderSnap(); return; }
      if (b === 'all') {
        const allOn = snapScopeIds.length && snapScopeIds.every(id => snapSel.has(id));
        if (allOn) snapSel.clear(); else snapScopeIds.forEach(id => snapSel.add(id));
        renderSnap(); return;
      }
      if (!snapSel.size) return showToast('先选中要操作的快照', 'warn');
      if (b === 'move') { await moveSnapshotDialog([...snapSel]); return; }
      if (b === 'del') {
        const ok = await showConfirm('删除快照', `确定删除选中的 ${snapSel.size} 个快照吗？`, true);
        if (!ok) return;
        const dd = data();
        const ids = [...snapSel];
        dd.snapshots = dd.snapshots.filter(s => !ids.includes(s.id));
        dropBindingsForSnapshots(dd, ids);
        snapSel.clear(); snapSelectMode = false;
        save(dd); renderSnap();
        showToast(`已删除 ${ids.length} 个快照`, 'success');
      }
    });

    /* 点空白关闭卡片菜单 */
    winEl.addEventListener('click', e => {
      if (e.target.closest('.th-pm-cardmenu-wrap')) return;
      winEl.querySelectorAll('.th-pm-cardmenu-wrap.is-open').forEach(w => w.classList.remove('is-open'));
      if (!e.target.closest('.th-pm-crumb-wrap')) {
        winEl.querySelectorAll('.th-pm-crumb-wrap.is-open').forEach(w => w.classList.remove('is-open'));
      }
    });

    /* 事件委托：卡片「⋯」菜单与面包屑箭头 */
    const snapBodyEl = winEl.querySelector('#th-pm-snap-body');
    snapBodyEl.addEventListener('click', e => {
      const mb = e.target.closest('[data-fmenu], [data-smenu]');
      if (!mb) return;
      e.stopPropagation();
      const wrap = mb.closest('.th-pm-cardmenu-wrap');
      if (!wrap) return;
      const willOpen = !wrap.classList.contains('is-open');
      closeCardMenus();
      if (willOpen) wrap.classList.add('is-open');
    });
    const snapPathEl = winEl.querySelector('#th-pm-snap-path');
    snapPathEl.addEventListener('click', e => {
      const caret = e.target.closest('[data-caret]');
      if (!caret) return;
      e.stopPropagation();
      const wrap = caret.closest('.th-pm-crumb-wrap');
      const willOpen = !wrap.classList.contains('is-open');
      closeCardMenus();
      if (willOpen) wrap.classList.add('is-open');
    });
  }

  /* ---------------- 标签切换 ---------------- */
  let activeTab = 'presets';
  function showTab(tab) {
    activeTab = tab;
    winEl.querySelectorAll('.th-pm-tab').forEach(b => b.classList.toggle('is-active', b.dataset.tab === tab));
    winEl.querySelectorAll('.th-pm-panel').forEach(p => p.classList.toggle('is-active', p.id === `th-pm-panel-${tab}`));
    if (tab === 'binding') { fillPresetSelects(); renderBinding(); }
    if (tab === 'snap') renderSnap();
  }

  buildPanels();
  winEl.querySelectorAll('.th-pm-tab').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));

  /* ---------------- 监听聊天/角色切换 ---------------- */
  let chatTimer = null;
  const scheduleApply = () => {
    clearTimeout(chatTimer);
    chatTimer = setTimeout(() => { applyBindingForCurrentChat('auto').catch(() => {}); }, 600);
  };

  const c = ctx.getSTContext();
  if (c && c.eventSource && typeof c.eventSource.on === 'function') {
    const types = c.eventTypes || {};
    /* 只认「真的进了聊天」：CHAT_CHANGED / 开局第一句。
       不在 CHARACTER_PAGE_LOADED 上动手，避免只是翻角色卡就悄悄换掉当前预设。 */
    const evts = [types.CHAT_CHANGED, types.CHARACTER_FIRST_MESSAGE_SELECTED].filter(Boolean);
    evts.forEach(ev => c.eventSource.on(ev, scheduleApply));
    ctx.registerCleanup(() => { evts.forEach(ev => { try { c.eventSource.removeListener(ev, scheduleApply); } catch {} }); });
  }

  return {
    showTab,
    renderBinding,
    renderSnap,
    refresh: () => { if (activeTab === 'binding') { fillPresetSelects(); renderBinding(); } if (activeTab === 'snap') renderSnap(); },
    applyBindingForCurrentChat,
    dispose: () => clearTimeout(chatTimer),
  };
}
