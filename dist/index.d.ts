/**
 * Kanbots Board Plugin for MAJK
 *
 * Embeds the KanBots kanban UI (http://127.0.0.1:5173 or the Electron-served
 * app at http://127.0.0.1:3737) inside a MAJK plugin screen and registers the
 * kanbots-mcp-server so it is available to every MAJK agent.
 *
 * Architecture:
 * - HTTP Bridge Server: A local HTTP server (127.0.0.1:<random-port>) forwards
 *   LLM requests from KanBots to ctx.majk.ai (via the official providers API),
 *   allowing KanBots to use MAJK's configured LLM provider instead of requiring
 *   a separate Claude/Codex account.
 * - CLI Shim: bin/majk-claude.js mimics the `claude -p --output-format stream-json`
 *   interface, reading requests from stdin and forwarding to the bridge server.
 * - MCP: kanbots-mcp-server is registered for AI agent tool access.
 * - UI: Full-screen iframe pointing at the running KanBots web UI.
 *
 * All AI tasks are routed through ctx.majk.ai providers API — no external
 * provider credentials or direct HTTP calls to third-party AI services.
 */
declare const plugin: import("@majkapp/plugin-kit").InProcessPlugin;
export = plugin;
