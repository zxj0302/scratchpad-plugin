# Scratchpad (草稿纸 & 粘贴板)

[![HOL Guard](https://img.shields.io/endpoint?url=https%3A%2F%2Fhol.org%2Fapi%2Fregistry%2Fbadges%2Fplugin%3Fslug%3Dzxj0302%252Fscratchpad-plugin%26metric%3Drelease)](https://hol.org/registry/plugins/zxj0302%2Fscratchpad-plugin?utm_source=hol_marketplace&utm_medium=plugins_badge&utm_campaign=plugins&utm_content=zxj0302%2Fscratchpad-plugin&ref=plugin-author-d6bfda13)

[![Mentioned in Awesome Antigravity Plugins](https://img.shields.io/badge/Awesome-Antigravity%20Plugins-6366f1?logo=google&logoColor=white)](https://github.com/biTQ-m/awesome-antigravity-plugins)

A minimalist, zero-dependency side-pane **Scratchpad + Prompt Clipboard** MCP App plugin for Antigravity.

- **Repository**: https://github.com/zxj0302/scratchpad-plugin
- **Support / Issues**: https://github.com/zxj0302/scratchpad-plugin/issues

## Features

- **Resizable Vertical Split**: Top pane for quick scratchpad notes; bottom pane for frequently used text snippets and prompts. Drag the divider or collapse the clipboard anytime.
- **Instant Local Auto-Save & Stat-Cached Reads**: Scratchpad notes persist atomically as `scratchpad.md` and clipboard items as `clips.json` inside `${PLUGIN_DATA}` (with corrupt-JSON automatic backup, concurrent write serialization, and inode/mtime/size read caching).
- **Live Cross-Conversation Sync & Conflict Merge**: Automatically syncs across open conversations via visibility/resize/focus/hover triggers and 2s revision-checked polling, with a pre-load read-only guard and an optimistic concurrency conflict banner (`Load latest` / `Merge both` / `Overwrite`).
- **Conversation Integration**:
  - **Attach**: Attach selected notes or any saved prompt as context for your next message.
  - **Send**: One-click send a saved prompt directly to the active conversation.
  - **Insert / Copy**: Insert snippets into the scratchpad at the cursor or copy to clipboard.
  - **Agent Tools**: Ask the agent to read or append to your scratchpad (`read_scratchpad`, `append_scratchpad`) or list/save prompts (`list_clips`, `save_clip`).
- **Auto Theme & Bilingual UI**: Adapts automatically to Antigravity Light/Dark themes and host locale (English / Simplified Chinese).
- **Cross-Platform & Zero Runtime Dependencies**: Uses Antigravity's built-in `node` runtime (`scripts/server.mjs`) and a single-file UI bundle (`dist/app.html`) with no `node_modules` required at install time.

## Installation

### From GitHub (Recommended)

```bash
agy plugin install https://github.com/zxj0302/scratchpad-plugin
```

### From Local Directory

```bash
git clone https://github.com/zxj0302/scratchpad-plugin.git
agy plugin install ./scratchpad-plugin
```

Or copy the plugin folder into `~/.gemini/config/plugins/scratchpad/`.

## MCP Tools

| Tool | Visibility | Purpose |
| --- | --- | --- |
| `open_scratchpad` | Model & UI (`aux_pane`, `global`) | Opens the side-pane or full-page Scratchpad & Clipboard view. |
| `read_scratchpad` | Model | Reads the current Markdown content from `scratchpad.md`. |
| `append_scratchpad` | Model | Appends to or replaces the scratchpad content (`mode: "append" \| "replace"`). |
| `list_clips` | Model | Lists saved clipboard snippets and pinned prompts. |
| `save_clip` | Model | Saves a new snippet or prompt to `clips.json`. |

*(Internal app-only tools `app_load_note`, `app_save_note`, `app_save_clips`, and `app_mutate_clip` have `visibility: ["app"]` and are restricted to the sandboxed UI view.)*

## Data & Privacy

- **100% Local Storage**: Notes (`scratchpad.md`) and clipboard snippets (`clips.json`) are stored strictly on your local disk under `${PLUGIN_DATA}` (never inside the workspace or read-only plugin directory).
- **Safe Persistence**: All writes are serialized and atomic (temp-file + rename), with automatic `.corrupt.<timestamp>.bak` backups if `clips.json` is ever malformed.
- **Zero Telemetry & Zero Network Calls**: The MCP server runs purely over local `stdio`, and the self-contained UI (`dist/app.html`) makes zero external network requests and requires no custom CSP relaxations.

## Development

```bash
npm install
npm run build      # Builds dist/app.html and standalone scripts/server.mjs
npm run validate   # Validates plugin.json, mcp_config.json, and bundle rules
npm test           # Runs zero-dependency server integration tests
```

## Support & License

- **Bug Reports & Support**: Please open an issue at https://github.com/zxj0302/scratchpad-plugin/issues.
- **License**: [MIT](./LICENSE)

---

### 简体中文简介

一个开箱即用、零外部运行时依赖的 Antigravity 侧边栏插件：
- **上半部分「草稿纸」**：随手记录想法，本地原子自动保存为 `scratchpad.md`（150ms 防抖，首屏加载完成前只读保护），支持跨对话实时同步、并发冲突「载入最新 / 合并两份 / 覆盖保存」、一键附加到对话、复制、两步清空与即时撤销。
- **下半部分「粘贴板」**：保存常用文本或 Prompt，支持置顶、搜索筛选、点击复制、插入草稿纸、**一键发送**与**附给对话**。
- **界面语言自适应**：根据 Antigravity 宿主语言自动切换中/英文界面，并自动适配深浅色主题。
- **纯本地与零外联**：所有数据仅保存在本地 `${PLUGIN_DATA}` 目录，无任何外部网络请求或遥测。
