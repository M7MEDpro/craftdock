# CraftDock

A desktop workspace built for **Minecraft plugin developers** to manage local servers, proxy networks (Velocity / BungeeCord / Waterfall), remote hosts (SFTP + RCON / Pterodactyl), plugins, YAML configs, JAR versions, build watchers, offline dev alt clients, and AI coding agents — all in one quiet, high-craft interface.

## Key Features

- **Multi-Workspace Support** — Separate client projects and plugin networks into isolated workspaces while sharing alt profiles and the local JAR cache.
- **Prominent Restart & Lifecycle Controls** — Dedicated **Restart** (`Ctrl+Shift+R`), **Start**, **Stop**, and **Force Kill** actions across the server header, overview roster, sidebar hover controls, config editor (**Save & Restart**), plugins (**Restart to Apply**), and network view (**Restart All**).
- **Single Servers, Imports & Proxy Networks** — Create local Paper, Purpur, Folia, Velocity, Waterfall, or BungeeCord servers; import existing server folders with auto-detected JAR/port; or spin up a pre-wired proxy + backend network with forwarding secrets configured automatically.
- **Remote Server Support** — Connect online servers via **SFTP + RCON** or **Pterodactyl Client API**.
- **Plugin Manager + Drag & Drop + Build Watchers** — Drag and drop `.jar` files directly onto the plugin list, inspect `paper-plugin.yml` / `plugin.yml` / `bungee.yml` / `velocity-plugin.json` metadata, toggle plugins on/off (`.jar` ↔ `.jar.disabled`), jump directly to each plugin's config folder, and watch Gradle `build/libs` or Maven `target` outputs to auto-copy and restart.
- **Config Editor with Live YAML Validation** — Split file tree + CodeMirror 6 editor with syntax highlighting, live YAML error line reporting, `Ctrl+S` save, and **Save & Restart**.
- **Console with Copy Errors** — Real-time level filters, search, command history, quick dev command chips, and a 1-click **Copy Errors** button for debugging or pasting straight into an AI agent.
- **Offline Dev Alt Accounts & Side-by-Side Launch** — Create tagged offline dev profiles with deterministic UUIDv3, direct Quick Play join (`--quickPlayMultiplayer`), and 1-click **Launch 2 Alts Side-by-Side** (`854×480`).
- **Built-in AI Agent Bridge (MCP + REST + Stdio)** — Localhost-only server on `127.0.0.1:47821` exposing **15 MCP tools** (`start_server`, `stop_server`, `restart_server`, `send_command`, `get_logs`, `list_plugins`, `toggle_plugin`, `read_config`, `write_config`, `launch_alt`, etc.) with 1-click connect snippets for **Antigravity, Cursor, Windsurf, Claude Code, Gemini CLI, Claude Desktop, Codex, and custom REST scripts**, plus optional Bearer auth and a zero-dependency stdio shim (`scripts/craftdock-mcp-stdio.mjs`).
- **Command Palette (`Ctrl+K`)** — Jump between servers, restart instances, switch workspaces, and launch alts from the keyboard.

## Development & Testing

```bash
npm install --legacy-peer-deps
npm run dev
npm test
npm run typecheck
npm run build
npm run build:win
```

## License

MIT
