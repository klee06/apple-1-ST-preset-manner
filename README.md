# 小熊猫的🍎1号 · 预设管理器

SillyTavern 预设管理器（酒馆助手脚本）。基于 [tavern_helper_template](https://github.com/StageDog/tavern_helper_template) 的工程化版本，可本地实时调试、可打包分发给朋友。

当前版本：**v1.4.0**

## 能做什么

- **多级文件夹分组**：任意层级，如 `古代 / 战斗 / 嘻嘻哈哈老师`；`＋ 文件夹` 里输入 `A/B/C` 可一次建多层，分组头上的 `＋` 直接在它下面建子文件夹。
- **推理预设按预设独立绑定**：`预设1 → 思维链1`、`预设2 → 思维链2` 互不干扰。编辑非当前预设的绑定只会记录，不会把当前正在用的推理预设切走。
- **角色 / 聊天绑定快照**：绑定对象统一是快照（预设名 + 条目/分组开关 + 预设正则/脚本 + 推理一整套状态），**聊天优先于角色**，本聊天没单独绑才回落到角色。绑定页可切「按对象 / 按快照」两种视图；按快照视图会按快照文件夹层层展开，看到每个快照被绑到了哪个角色、哪个聊天。旧版「直接绑预设」的记录继续生效，清单里标橙色提醒改绑。
- **快照库**：把「当前预设 + 每条条目开关 + 酒馆助手条目分组及分组开关 + 推理预设 + 预设正则开关 + 预设脚本开关」整体定格（全局 / 角色作用域不进快照）。快照可放多级文件夹、可批量选择后移动 / 删除、可一键还原，也可「绑到当前聊天 / 绑到当前角色」。
- **界面**：圆润品牌区（站酷快乐体子集内联）、三标签（预设 / 绑定 / 快照）、卡片式布局、深浅色主题。

## 与酒馆助手的条目分组兼容

BaiBai Tools 这类插件会把「预设条目分组」写进预设自己的扩展字段：

```
preset.extensions.baibaiToolkit.presetPromptGroups = {
  version: 1,
  groups: [{ id, name, order, collapsed, enabled }],   // enabled=false = 整组关闭
  prompts: { [promptId]: { groupId } },
}
```

本插件在做快照时会把这份结构**原样深拷贝**进快照的 `promptState.groups`，同时记录 `preset.prompt_order` 里每个 `character_id` 的 `{identifier, enabled}`。还原时只回写「条目开关」和「分组状态」，不动提示词内容、顺序和其它参数；写回后调用酒馆的 `selectPreset` 让 `OAI_PRESET_CHANGED_BEFORE/AFTER` 走一遍，条目列表和分组 UI 都会重新加载，不会出现「快照里看是关的、实际还开着」。

## 目录结构

```
预设管理器/
├─ src/预设管理器/
│  ├─ index.js          # 主脚本：悬浮球、窗口、分组、拖拽、推理绑定
│  ├─ features.js       # 扩展：角色/聊天绑定、快照库、绑定树
│  └─ brand.woff2       # 品牌字体子集（构建时已内联进 CSS）
├─ tools/
│  ├─ serve.mjs         # 本地静态服务（5500），给酒馆助手实时监听用
│  ├─ preview.html      # 假酒馆上下文的预览页，不接酒馆也能调 UI
│  └─ make-release.mjs  # 生成离线单文件 JSON
├─ 导入到酒馆/
│  ├─ 预设管理器-实时修改.json       # 开发用：每次刷新从 localhost:5500 拉最新代码
│  └─ 预设管理器-v1.2.0-离线版.json  # 分发用：自带全部代码，导入即用
├─ 存档/                 # 旧版 v1.1 脚本备份
├─ dist/                 # 构建产物（不入库）
└─ 酒馆助手脚本-小熊猫的🍎1号-预设管理器v1.1.json  # 最初的单文件版本
```

## 开发流程

```powershell
pnpm install          # 首次
pnpm watch            # 监听 src，产物写 dist/预设管理器/index.js，并在 6621 端口推送更新
pnpm serve            # 另开一个终端，静态服务 5500（CORS 已放开）
```

1. 酒馆里导入 `导入到酒馆/预设管理器-实时修改.json`（只需一次）。
2. 酒馆助手脚本设置里打开「实时监听」。
3. 改代码 → 保存 → 酒馆自动重载脚本，不用反复导入。
4. 不接酒馆时，直接打开 <http://localhost:5500/tools/preview.html> 调界面。

## 发版流程

```powershell
# 1. 改 package.json 里的 version
pnpm release          # 生产构建 + 生成 导入到酒馆/预设管理器-v<版本>-离线版.json
```

把生成的 JSON 发给朋友（或传到 GitHub，让他们下载 raw 文件导入）。离线版把代码 base64 打包后用 Blob URL `import()`，不依赖本地服务。

## 让装了脚本的人自动更新

仓库：<https://github.com/klee06/apple-1-ST-preset-manner>

`导入到酒馆/预设管理器-GitHub自动更新.json` 用 `VERSION` 常量指定 tag（当前 `v1.2.2`），拉不到时自动回退到 `FALLBACK`（当前 `v1.2.1`），每次刷新依次尝试 jsDelivr → fastly → raw。tag 是不可变地址，不会出现“别人拿到一半新一半旧”的情况。

存根源码在 `stub/预设管理器-存根.js`，改完跑 `pnpm stub` 生成上面那个 JSON（不要手改 JSON 里的转义）。

用户更新只要三步：酒馆助手 → 脚本库 → 本脚本 → 把第一行 `const VERSION = '...'` 整行替换成公告版本 → 保存（`content` 一变酒馆助手会重建 iframe，当场生效，刷新只是保险）。版本写错会自动回退旧版，标题右侧的版本号变橙色提示。

发新版按这个顺序：

```powershell
# 1. 改 package.json 的 version（比如 1.2.1）
pnpm build                                   # 生产构建
git add -f dist                              # dist 默认不跟踪，发版时强制加入
git commit -m "build: v1.2.1"
git tag -a v1.2.1 -m "v1.2.1"
git push origin main --tags                  # 代码和 tag 一起推
```

```powershell
# 2. 改 stub/预设管理器-存根.js 里的 VERSION（FALLBACK 一般不动），再生成新 JSON
pnpm stub        # 输出 导入到酒馆/预设管理器-GitHub自动更新.json
```

注意：

1. 仓库必须是 **Public**，私有仓库的 raw / jsDelivr 都取不到。
2. tag 里必须包含 `dist/预设管理器/index.js`，否则 404；用 `git ls-tree -r v1.2.1 -- dist` 可以确认。
3. `dist` 平时不跟踪（避免每次 `pnpm watch` 都让工作区变脏），只有打 tag 那次才 `git add -f`。

> 国内访问 `raw.githubusercontent.com` 经常失败，所以脚本优先走 jsDelivr；两个源都不通时会打 `console.error`，不影响酒馆其它功能。

## 数据存放

都在酒馆页面的 `localStorage`：

- `th_preset_manager_folders_v6`：文件夹、映射、推理绑定、角色/聊天绑定、快照
- `th_preset_manager_cfg_v6`：主题、悬浮球外观等

数据结构 `schema: 7`，旧 v5 键会自动兼容读取。

## 推到 GitHub

```powershell
git init -b main      # 若还没初始化
git add -A
git commit -m "feat: v1.2 多级分组 / 绑定树 / 快照库 / 新品牌区"
git remote add origin https://github.com/<你的账号>/<仓库名>.git
git push -u origin main
```

仓库里不要提交 `node_modules`；`dist` 平时不跟踪，发版打 tag 时用 `git add -f dist` 临时加入。别人克隆后 `pnpm install && pnpm build` 即可。

## 已知限制

- 快照只记录**预设作用域**的正则与脚本（跟着预设走的那部分）。全局 / 角色作用域是所有预设、所有聊天共用的，采集与还原都不碰，避免一份快照连带改到别处。
- 正则 / 脚本开关的读写依赖酒馆助手的 `getTavernRegexes`、`updateTavernRegexesWith`、`getScriptTrees`、`updateScriptTreesWith`。版本较旧时快照只能记录预设与推理预设，界面不显示「预设正则 x/y」「预设脚本 x/y」徽标。
- 酒馆助手条目分组（含整组开关）读写 `preset.extensions.baibaiToolkit.presetPromptGroups`，采集与还原都以正在用的实时数据为准，所以刚点完分组开关、还没手动保存也能被快照记住；目标预设本来没有分组字段时不会凭空写入。
- 快照只记状态（预设名、条目与分组开关、预设正则/脚本开关、推理预设），不保存预设本体；预设被删掉时快照无法重建它。