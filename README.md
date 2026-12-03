# Scratchpad (草稿纸 & 粘贴板)

A minimalist, zero-dependency side-pane **Scratchpad + Prompt Clipboard** MCP App plugin for Antigravity.

- **Repository**: https://github.com/zxj0302/scratchpad-plugin

## Features

- **Resizable Vertical Split**: Top pane for quick scratchpad notes; bottom pane for frequently used text snippets and prompts. Drag the divider or collapse the clipboard anytime.
- **Instant Local Auto-Save**: Scratchpad notes persist atomically as `scratchpad.md` and clipboard items as `clips.json` inside `${PLUGIN_DATA}` (with corrupt-JSON automatic backup and concurrent write serialization).
- **Conversation Integration**:
  - **Attach**: Attach selected notes or any saved prompt as context for your next message.
  - **Send**: One-click send a saved prompt directly to the active conversation.
  - **Insert / Copy**: Insert snippets into the scratchpad at the cursor or copy to clipboard.
  - **Agent Tools**: Ask the agent to read or append to your scratchpad (`read_scratchpad`, `append_scratchpad`) or list/save prompts (`list_clips`, `save_clip`).
- **Auto Theme & Bilingual UI**: Adapts automatically to Antigravity Light/Dark themes and host locale (English / Simplified Chinese).
- **Cross-Platform & Zero Runtime Dependencies**: Uses Antigravity's built-in `node` runtime (`scripts/server.mjs`) and a single-file UI bundle (`dist/app.html`) with no `node_modules` required at install time.

## Installation

### From GitHub / Local Directory

```bash
git clone https://github.com/zxj0302/scratchpad-plugin.git
agy plugin install ./scratchpad-plugin
```

Or copy the plugin folder into `~/.gemini/config/plugins/scratchpad/`.

## Development

```bash
npm install
npm run build      # Builds dist/app.html and standalone scripts/server.mjs
npm run validate   # Validates plugin.json, mcp_config.json, and bundle rules
npm test           # Runs zero-dependency server integration tests
```

---

### 简体中文简介

一个开箱即用、零外部运行时依赖的 Antigravity 侧边栏插件：
- **上半部分「草稿纸」**：随手记录想法，本地自动保存为 `scratchpad.md`，支持一键附加到对话、复制、两步清空与即时撤销。
- **下半部分「粘贴板」**：保存常用文本或 Prompt，支持置顶、搜索筛选、点击复制、插入草稿纸、**一键发送**与**附给对话**。
- **界面语言自适应**：根据 Antigravity 宿主语言自动切换中/英文界面，并自动适配深浅色主题。
