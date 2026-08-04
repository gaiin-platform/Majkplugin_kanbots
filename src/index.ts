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

import { definePlugin, PluginContext } from '@majkapp/plugin-kit';
import Database from 'better-sqlite3';
import * as path from 'path';
import * as http from 'http';
import * as fs from 'fs';
import * as os from 'os';
import * as crypto from 'crypto';
import * as net from 'net';
import { execSync } from 'child_process';

// ─── types ──────────────────────────────────────────────────────────────────

interface AIMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface BridgeConfig {
  port: number;
  token: string;
  pid: number;
}

// ─── bridge state ────────────────────────────────────────────────────────────

let bridgeServer: http.Server | null = null;
let bridgeConfig: BridgeConfig | null = null;
const BRIDGE_CONFIG_PATH = path.join(os.homedir(), '.kanbots-majk-bridge.json');

// ─── agent run state (in-memory, module-level) ───────────────────────────────

interface AgentLine {
  type: 'text' | 'tool_use' | 'tool_result' | 'error' | 'status';
  content: string;
  timestamp: number;
}

interface RunState {
  runId: string;
  issueNumber: number;
  workspacePath: string;
  status: 'running' | 'done' | 'error';
  lines: AgentLine[];       // ring buffer (max 500 lines)
  startedAt: number;
  elapsedMs: number;
  costUsd: number;
  errorMsg?: string;
}

const activeRuns = new Map<string, RunState>();
const MAX_RING_BUFFER = 500;

// ─── helpers ────────────────────────────────────────────────────────────────

/**
 * Probe an HTTP endpoint and return true when it responds with any HTTP status.
 * KanBots always runs on localhost (http://127.0.0.1:*), so plain http is sufficient.
 */
function probeHttp(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    const req = http.get(url, (res) => {
      res.resume(); // drain
      resolve(true);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(2000, () => { req.destroy(); resolve(false); });
  });
}

/**
 * Detect where KanBots is currently serving its web UI.
 * Priority:
 *  1. KANBOTS_URL env var (user override)
 *  2. http://127.0.0.1:5173  – vite dev server
 *  3. http://127.0.0.1:3737  – Electron / preview server
 */
async function detectKanbotsUrl(): Promise<{ url: string; source: string } | null> {
  const envUrl = process.env.KANBOTS_URL;
  if (envUrl) {
    return { url: envUrl, source: 'KANBOTS_URL env var' };
  }

  const candidates = [
    { url: 'http://127.0.0.1:5173', source: 'Vite dev server (port 5173)' },
    { url: 'http://127.0.0.1:3737', source: 'KanBots API / Electron bridge (port 3737)' },
    { url: 'http://127.0.0.1:8474', source: 'KanBots alternate port (8474)' },
  ];

  for (const candidate of candidates) {
    if (await probeHttp(candidate.url)) {
      return candidate;
    }
  }

  return null;
}

/**
 * Try to find the kanbots-mcp-server binary.
 * Search order:
 *  1. KANBOTS_MCP_SERVER_PATH env var
 *  2. PATH (which kanbots-mcp-server)
 *  3. Common install locations
 */
function findMcpServerBinary(): string {
  // User override
  if (process.env.KANBOTS_MCP_SERVER_PATH) {
    return process.env.KANBOTS_MCP_SERVER_PATH;
  }

  // Check PATH by looking in the same directories that Node would use
  const pathDirs = (process.env.PATH || '').split(path.delimiter);
  for (const dir of pathDirs) {
    const candidate = path.join(dir, 'kanbots-mcp-server');
    try {
      if (fs.existsSync(candidate)) return candidate;
    } catch { /* ignore */ }
  }

  // Common npm global / npx locations
  const home = os.homedir();
  const extras = [
    path.join(home, '.npm', 'bin', 'kanbots-mcp-server'),
    path.join(home, '.local', 'bin', 'kanbots-mcp-server'),
    '/usr/local/bin/kanbots-mcp-server',
    '/opt/homebrew/bin/kanbots-mcp-server',
  ];
  for (const p of extras) {
    try {
      if (fs.existsSync(p)) return p;
    } catch { /* ignore */ }
  }

  // Fallback: let the OS resolve it at runtime
  return 'kanbots-mcp-server';
}

/**
 * Pick a random available TCP port on 127.0.0.1.
 */
function getRandomPort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address() as net.AddressInfo;
      srv.close(() => resolve(addr.port));
    });
    srv.on('error', reject);
  });
}

/**
 * Read the full request body from an IncomingMessage.
 */
function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

// ─── bridge server ───────────────────────────────────────────────────────────

/**
 * Start the local HTTP bridge server on a random port.
 *
 * The bridge exposes two endpoints:
 *   GET  /health  → {ok: true, model, provider}
 *   POST /v1/chat → streams Claude stream-json format back to KanBots
 *
 * The stream format (newline-delimited JSON) matches exactly what
 * KanBots' stream-parser.ts expects for the claude-code adapter:
 *   1. {"type":"system","subtype":"init","session_id":"...","model":"..."}
 *   2. {"type":"assistant","message":{"content":[{"type":"text","text":"<chunk>"}]}}  (per delta)
 *   3. {"type":"result","is_error":false,"result":"<full>","duration_ms":N,
 *        "total_cost_usd":0,"usage":{"input_tokens":N,"output_tokens":N}}
 */
async function startBridgeServer(ctx: PluginContext): Promise<void> {
  const port = await getRandomPort();
  const token = crypto.randomBytes(32).toString('hex');

  const server = http.createServer(async (req, res) => {
    // ── CORS & auth ──────────────────────────────────────────────────────────
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const auth = req.headers['authorization'] ?? '';
    if (auth !== `Bearer ${token}`) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Unauthorized' }));
      return;
    }

    // ── GET /health ──────────────────────────────────────────────────────────
    if (req.method === 'GET' && req.url === '/health') {
      try {
        const llm = ctx.majk.ai.getDefaultLLM();
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, model: llm.model, provider: llm.provider }));
      } catch (err) {
        res.writeHead(503, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: String(err) }));
      }
      return;
    }

    // ── POST /v1/chat ─────────────────────────────────────────────────────────
    if (req.method === 'POST' && req.url === '/v1/chat') {
      const startMs = Date.now();
      let fullText = '';
      let inputTokens = 0;
      let outputTokens = 0;
      const sessionId = crypto.randomBytes(8).toString('hex');

      // Set up streaming response headers
      res.writeHead(200, {
        'Content-Type': 'application/x-ndjson',
        'Transfer-Encoding': 'chunked',
        'Cache-Control': 'no-cache',
        'X-Accel-Buffering': 'no',
      });

      const writeLine = (obj: unknown) => {
        res.write(JSON.stringify(obj) + '\n');
      };

      try {
        const body = await readBody(req);
        const payload = JSON.parse(body) as {
          messages: AIMessage[];
          system?: string;
          model?: string;
        };

        const llm = ctx.majk.ai.getDefaultLLM();

        // 1. Emit system init event
        writeLine({
          type: 'system',
          subtype: 'init',
          session_id: sessionId,
          model: llm.model ?? 'unknown',
        });

        // Convert messages: filter out any 'system' role messages into the
        // system prompt param, keep 'user'/'assistant' for the messages array.
        const systemParts: string[] = [];
        if (payload.system) systemParts.push(payload.system);

        const chatMessages: AIMessage[] = [];
        for (const msg of payload.messages) {
          if (msg.role === 'system') {
            systemParts.push(msg.content);
          } else {
            chatMessages.push(msg);
          }
        }

        // Ensure there's at least one user message
        if (chatMessages.length === 0) {
          throw new Error('No user messages provided');
        }

        const promptParams: {
          messages: AIMessage[];
          system?: string;
          maxTokens?: number;
        } = {
          messages: chatMessages,
          maxTokens: 8192,
        };
        if (systemParts.length > 0) {
          promptParams.system = systemParts.join('\n\n');
        }

        // 2. Stream assistant content
        const stream = llm.promptStream(promptParams);
        const contentBuffer: string[] = [];

        for await (const chunk of stream) {
          if (chunk.type === 'content_delta' && chunk.content) {
            contentBuffer.push(chunk.content);
            // Emit assistant streaming event matching KanBots' expected format
            writeLine({
              type: 'assistant',
              message: {
                content: [{ type: 'text', text: chunk.content }],
              },
              session_id: sessionId,
            });
          } else if (chunk.type === 'message_end' && chunk.message) {
            // Capture final usage stats
            const usage = chunk.message.usage;
            if (usage) {
              inputTokens = usage.inputTokens ?? 0;
              outputTokens = usage.outputTokens ?? 0;
            }
            // Use the message content if available
            if (chunk.message.content) {
              fullText = chunk.message.content;
            }
          }
        }

        // Build fullText from streamed chunks if not provided by message_end
        if (!fullText && contentBuffer.length > 0) {
          fullText = contentBuffer.join('');
        }

        // 3. Emit result event
        const durationMs = Date.now() - startMs;
        writeLine({
          type: 'result',
          is_error: false,
          result: fullText,
          subtype: 'success',
          duration_ms: durationMs,
          total_cost_usd: 0,
          usage: {
            input_tokens: inputTokens,
            output_tokens: outputTokens,
          },
        });

      } catch (err: unknown) {
        const errMsg = err instanceof Error ? err.message : String(err);
        ctx.logger.error('Bridge /v1/chat error', { err: errMsg });

        writeLine({
          type: 'result',
          is_error: true,
          result: `Bridge error: ${errMsg}`,
          subtype: 'error',
          duration_ms: Date.now() - startMs,
          total_cost_usd: 0,
          usage: { input_tokens: 0, output_tokens: 0 },
        });
      }

      res.end();
      return;
    }

    // ── 404 ───────────────────────────────────────────────────────────────────
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
  });

  await new Promise<void>((resolve, reject) => {
    server.listen(port, '127.0.0.1', () => resolve());
    server.on('error', reject);
  });

  // Write config file (chmod 600 so only the current user can read the token)
  const config: BridgeConfig = { port, token, pid: process.pid };
  fs.writeFileSync(BRIDGE_CONFIG_PATH, JSON.stringify(config, null, 2), { mode: 0o600 });

  bridgeServer = server;
  bridgeConfig = config;

  ctx.logger.info(`MAJK AI bridge listening on 127.0.0.1:${port}`);
  ctx.logger.info(`Bridge config written to ${BRIDGE_CONFIG_PATH}`);
}

/**
 * Stop the bridge server and clean up the config file.
 */
function stopBridgeServer(ctx: PluginContext): void {
  if (bridgeServer) {
    bridgeServer.close(() => {
      ctx.logger.info('MAJK AI bridge stopped');
    });
    bridgeServer = null;
  }

  // Only delete the config file if it belongs to this process
  try {
    if (fs.existsSync(BRIDGE_CONFIG_PATH)) {
      const raw = fs.readFileSync(BRIDGE_CONFIG_PATH, 'utf8');
      const cfg = JSON.parse(raw) as BridgeConfig;
      if (cfg.pid === process.pid) {
        fs.unlinkSync(BRIDGE_CONFIG_PATH);
        ctx.logger.info('Bridge config file removed');
      }
    }
  } catch { /* ignore cleanup errors */ }

  bridgeConfig = null;
}

// ─── git helpers ─────────────────────────────────────────────────────────────

/**
 * Read the current git branch for a workspace path.
 * Returns null if the path is not a git repo or git is not available.
 */
function readGitBranch(wsPath: string): string | null {
  try {
    // Try reading HEAD file directly (fastest, no subprocess needed)
    const headPath = path.join(wsPath, '.git', 'HEAD');
    if (fs.existsSync(headPath)) {
      const head = fs.readFileSync(headPath, 'utf8').trim();
      // "ref: refs/heads/main"  → "main"
      const refMatch = head.match(/^ref: refs\/heads\/(.+)$/);
      if (refMatch) return refMatch[1];
      // Detached HEAD — return short commit hash
      if (/^[0-9a-f]{40}$/i.test(head)) return head.slice(0, 7);
    }
    // Fallback: use git CLI (handles worktrees, submodules, etc.)
    const branch = execSync('git rev-parse --abbrev-ref HEAD', {
      cwd: wsPath, stdio: ['pipe', 'pipe', 'pipe'], timeout: 3000,
    }).toString().trim();
    return branch || null;
  } catch {
    return null;
  }
}

/**
 * Read the git remote origin URL for a workspace path.
 * Returns null if not available.
 */
function readGitRemote(wsPath: string): string | null {
  try {
    const remote = execSync('git remote get-url origin', {
      cwd: wsPath, stdio: ['pipe', 'pipe', 'pipe'], timeout: 3000,
    }).toString().trim();
    return remote || null;
  } catch {
    // Try reading from config file directly
    try {
      const configPath = path.join(wsPath, '.git', 'config');
      if (fs.existsSync(configPath)) {
        const config = fs.readFileSync(configPath, 'utf8');
        const m = config.match(/\[remote "origin"\][\s\S]*?url\s*=\s*(.+)/);
        if (m) return m[1].trim();
      }
    } catch { /* ignore */ }
    return null;
  }
}

/**
 * Extract a human-readable repo name from a remote URL.
 * e.g. "https://github.com/cline/kanban.git" → "cline/kanban"
 *      "git@github.com:cline/kanban.git"      → "cline/kanban"
 */
function remoteToRepoName(remote: string): string | null {
  try {
    // SSH: git@github.com:owner/repo.git
    const sshMatch = remote.match(/[^/:]+:([^/]+\/[^/]+?)(?:\.git)?$/);
    if (sshMatch) return sshMatch[1];
    // HTTPS: https://github.com/owner/repo.git
    const httpsMatch = remote.match(/github\.com[/:](.+?)(?:\.git)?$/);
    if (httpsMatch) return httpsMatch[1];
    // Generic last two path segments
    const parts = remote.replace(/\.git$/, '').split(/[/:]/).filter(Boolean);
    if (parts.length >= 2) return `${parts[parts.length - 2]}/${parts[parts.length - 1]}`;
    return null;
  } catch {
    return null;
  }
}

// ─── kanban db helpers ───────────────────────────────────────────────────────

/**
 * Initialize a fresh KanBots SQLite database at the given workspace path.
 * Creates the .kanbots directory and db.sqlite with the required schema if
 * they don't already exist. Safe to call when the DB already exists.
 */
function initializeDb(workspacePath: string): void {
  const kanbotsDir = path.join(workspacePath, '.kanbots');
  const dbPath = path.join(kanbotsDir, 'db.sqlite');

  // Ensure the .kanbots directory exists
  if (!fs.existsSync(kanbotsDir)) {
    fs.mkdirSync(kanbotsDir, { recursive: true });
  }

  // Create DB with KanBots schema (safe to run on existing DB via CREATE IF NOT EXISTS)
  const db = new Database(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS local_issues (
      number       INTEGER PRIMARY KEY,
      title        TEXT    NOT NULL DEFAULT '',
      body         TEXT    NOT NULL DEFAULT '',
      state        TEXT    NOT NULL DEFAULT 'open',
      labels       TEXT    NOT NULL DEFAULT '[]',
      assignees    TEXT    NOT NULL DEFAULT '[]',
      author_login TEXT    NOT NULL DEFAULT 'user',
      created_at   TEXT    NOT NULL,
      updated_at   TEXT    NOT NULL,
      closed_at    TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_local_issues_state ON local_issues(state);
    CREATE INDEX IF NOT EXISTS idx_local_issues_updated ON local_issues(updated_at DESC);

    CREATE TABLE IF NOT EXISTS threads (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      issue_number INTEGER NOT NULL REFERENCES local_issues(number) ON DELETE CASCADE,
      created_at   TEXT    NOT NULL
    );

    CREATE TABLE IF NOT EXISTS agent_runs (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      thread_id    INTEGER NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
      status       TEXT    NOT NULL DEFAULT 'pending',
      branch_name  TEXT,
      created_at   TEXT    NOT NULL,
      updated_at   TEXT    NOT NULL
    );

    CREATE TABLE IF NOT EXISTS agent_events (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      agent_run_id INTEGER NOT NULL REFERENCES agent_runs(id) ON DELETE CASCADE,
      type         TEXT    NOT NULL,
      payload      TEXT    NOT NULL DEFAULT '{}',
      created_at   TEXT    NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_agent_events_run ON agent_events(agent_run_id);
  `);

  // ── Migration: add archived_at column if it doesn't exist yet ──
  // This runs every time so existing databases get the column too.
  const cols = db.prepare("PRAGMA table_info(local_issues)").all() as { name: string }[];
  if (!cols.some(c => c.name === 'archived_at')) {
    db.exec(`ALTER TABLE local_issues ADD COLUMN archived_at TEXT`);
  }

  db.close();
}

interface KanbanIssue {
  id: string;
  title: string;
  status: string;
  priority: string | null;
  issueType: string | null;
  body: string | null;
  createdAt: string;
  updatedAt: string;
}

// Raw row from local_issues table
interface LocalIssueRow {
  number: number;
  title: string;
  body: string;
  state: string;
  labels: string;   // JSON array e.g. ["type:fix","priority:p2","status:review","agent:idle"]
  author_login: string;
  created_at: string;
  updated_at: string;
}

/**
 * Extract a label-namespaced value from the labels JSON array.
 * e.g. extractLabel(["status:review","priority:p2"], "status") → "review"
 */
function extractLabel(labels: string[], prefix: string): string | null {
  const match = labels.find(l => l.startsWith(prefix + ':'));
  return match ? match.slice(prefix.length + 1) : null;
}

/**
 * Update the status label on an issue in the DB.
 * Replaces the "status:*" entry in the labels JSON array.
 */
function updateIssueStatusInDb(workspacePath: string, issueNumber: number, newStatus: string): void {
  const dbPath = path.join(workspacePath, '.kanbots', 'db.sqlite');
  if (!fs.existsSync(dbPath)) return;
  try {
    const db = new Database(dbPath, { fileMustExist: true });
    const row = db.prepare('SELECT labels FROM local_issues WHERE number = ?').get(issueNumber) as { labels: string } | undefined;
    if (!row) { db.close(); return; }
    let labels: string[] = [];
    try { labels = JSON.parse(row.labels) as string[]; } catch { /* ignore */ }
    labels = labels.filter(l => !l.startsWith('status:'));
    labels.push(`status:${newStatus}`);
    const now = new Date().toISOString();
    db.prepare('UPDATE local_issues SET labels = ?, updated_at = ? WHERE number = ?')
      .run(JSON.stringify(labels), now, issueNumber);
    db.close();
  } catch { /* ignore DB errors */ }
}

function readIssuesFromDb(workspacePath: string): KanbanIssue[] {
  const dbPath = path.join(workspacePath, '.kanbots', 'db.sqlite');
  if (!fs.existsSync(dbPath)) return [];
  try {
    // Open read-write (not readonly) so SQLite can recover the WAL on open.
    // We never issue any writes — we just need WAL recovery to make committed
    // rows visible. Readonly mode can miss rows still sitting in the WAL file.
    const db = new Database(dbPath, { fileMustExist: true });
    // Passive checkpoint: flush WAL so our SELECT sees all committed rows
    try { db.pragma('wal_checkpoint(PASSIVE)'); } catch { /* ignore if locked */ }

    const rows = db.prepare(`
      SELECT number, title, body, state, labels, author_login,
             created_at, updated_at
      FROM local_issues
      WHERE state != 'closed'
        AND (archived_at IS NULL OR archived_at = '')
      ORDER BY number DESC
    `).all() as LocalIssueRow[];
    db.close();

    return rows.map(row => {
      let labels: string[] = [];
      try { labels = JSON.parse(row.labels) as string[]; } catch { /* ignore */ }
      const status    = extractLabel(labels, 'status')   ?? 'inbox';
      const priority  = extractLabel(labels, 'priority');
      const issueType = extractLabel(labels, 'type');
      return {
        id:        String(row.number),
        title:     row.title,
        status,
        priority,
        issueType,
        body:      row.body || null,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };
    });
  } catch (err) {
    // Surfaces as [] — caller logs via ctx.logger
    (readIssuesFromDb as any)._lastError = String(err);
    return [];
  }
}

// ─── stats helpers ───────────────────────────────────────────────────────────

/** Short month-day label e.g. "May 18" */
function bucketLabel(d: Date, _now: Date): string {
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** Build an array of 14 empty daily buckets from 13 days ago → today */
function buildEmptyBuckets(): { date: string; cost: number; runs: number }[] {
  const now = new Date();
  const buckets = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400_000);
    buckets.push({ date: bucketLabel(d, now), cost: 0, runs: 0 });
  }
  return buckets;
}

// ─── plugin state ────────────────────────────────────────────────────────────

let cachedKanbotsUrl: string | null = null;
let activeWorkspacePath: string | null = null;

// ─── persistent workspace state ──────────────────────────────────────────────

/** Path to the JSON file that persists the last-opened workspace path. */
const WORKSPACE_STATE_PATH = path.join(os.homedir(), '.kanbots-majk-workspace.json');

interface WorkspaceState {
  lastWorkspace: string;
  recents: string[];
}

function readWorkspaceState(): WorkspaceState {
  try {
    if (fs.existsSync(WORKSPACE_STATE_PATH)) {
      const raw = fs.readFileSync(WORKSPACE_STATE_PATH, 'utf8');
      return JSON.parse(raw) as WorkspaceState;
    }
  } catch { /* ignore */ }
  return { lastWorkspace: '', recents: [] };
}

function writeWorkspaceState(state: WorkspaceState): void {
  try {
    fs.writeFileSync(WORKSPACE_STATE_PATH, JSON.stringify(state, null, 2), { mode: 0o600 });
  } catch { /* ignore write errors */ }
}

// ─── plugin definition ──────────────────────────────────────────────────────

const plugin = definePlugin('kanbots-board', 'KanBots Board', '1.0.0')
  .pluginRoot(path.join(__dirname, '..'))
  .ui({ appDir: 'dist' })

  // ── getStatus ─────────────────────────────────────────────────────────────
  .function('getStatus', {
    description: 'Check whether KanBots is running and return its URL, plus the active MAJK AI provider info',
    input: {
      type: 'object',
      properties: {},
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        running:       { type: 'boolean' },
        url:           { type: 'string' },
        source:        { type: 'string' },
        mcpBinary:     { type: 'string' },
        bridgePort:    { type: 'number' },
        bridgeActive:  { type: 'boolean' },
        provider:      { type: 'string' },
        model:         { type: 'string' },
        providerCount: { type: 'number' }
      },
      required: ['running', 'url', 'source', 'mcpBinary', 'bridgePort', 'bridgeActive',
                 'provider', 'model', 'providerCount']
    },
    handler: async (_input, ctx) => {
      ctx.logger.info('Checking KanBots status…');
      const detected = await detectKanbotsUrl();

      if (detected) {
        cachedKanbotsUrl = detected.url;
        ctx.logger.info(`KanBots detected at ${detected.url} (${detected.source})`);
      } else {
        ctx.logger.warn('KanBots not detected on any known port');
      }

      const mcpBinary = findMcpServerBinary();

      // Resolve active provider info via ctx.majk.ai providers API
      let provider = '';
      let model    = '';
      let providerCount = 0;
      try {
        const providers = ctx.majk.ai.listProviders();
        providerCount = providers.length;
        const llm = ctx.majk.ai.getDefaultLLM();
        provider = llm.provider ?? '';
        model    = llm.model    ?? '';
        ctx.logger.info(`Active MAJK provider: ${provider} / ${model} (${providerCount} total)`);
      } catch (err) {
        ctx.logger.warn(`Could not resolve MAJK AI provider: ${String(err)}`);
      }

      return {
        running:      !!detected,
        url:          detected?.url   ?? '',
        source:       detected?.source ?? 'Not running',
        mcpBinary,
        bridgePort:   bridgeConfig?.port  ?? 0,
        bridgeActive: !!bridgeServer,
        provider,
        model,
        providerCount,
      };
    },
    tags: ['kanbots', 'status']
  })

  // ── getKanbotsUrl ─────────────────────────────────────────────────────────
  .function('getKanbotsUrl', {
    description: 'Return the URL where KanBots is being served (cached from last getStatus call, or auto-detected)',
    input: {
      type: 'object',
      properties: {},
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        url:     { type: 'string' },
        running: { type: 'boolean' }
      },
      required: ['url', 'running']
    },
    handler: async (_input, ctx) => {
      // Use cached value first, then re-detect
      if (!cachedKanbotsUrl) {
        const detected = await detectKanbotsUrl();
        if (detected) cachedKanbotsUrl = detected.url;
      }

      return {
        url:     cachedKanbotsUrl ?? '',
        running: !!cachedKanbotsUrl
      };
    },
    tags: ['kanbots', 'url']
  })

  // ── getBridgeInfo ─────────────────────────────────────────────────────────
  .function('getBridgeInfo', {
    description: 'Return the MAJK AI bridge server details (port, token, config path)',
    input: {
      type: 'object',
      properties: {},
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        active:     { type: 'boolean' },
        port:       { type: 'number' },
        token:      { type: 'string' },
        configPath: { type: 'string' },
        pid:        { type: 'number' }
      },
      required: ['active', 'port', 'token', 'configPath', 'pid']
    },
    handler: async (_input, _ctx) => {
      return {
        active:     !!bridgeServer,
        port:       bridgeConfig?.port  ?? 0,
        token:      bridgeConfig?.token ?? '',
        configPath: BRIDGE_CONFIG_PATH,
        pid:        bridgeConfig?.pid   ?? 0,
      };
    },
    tags: ['kanbots', 'bridge']
  })

  // ── uiLog ─────────────────────────────────────────────────────────────────
  .function('uiLog', {
    description: 'Log messages from the React UI for debugging',
    input: {
      type: 'object',
      properties: {
        level:     { type: 'string', enum: ['debug', 'info', 'warn', 'error'] },
        component: { type: 'string' },
        message:   { type: 'string' },
        data:      { type: 'object' }
      },
      required: ['level', 'component', 'message'],
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: { success: { type: 'boolean' } },
      required: ['success']
    },
    handler: async (input, ctx) => {
      const level = input.level as 'debug' | 'info' | 'warn' | 'error';
      ctx.logger[level](`[UI:${input.component}] ${input.message}`, input.data);
      return { success: true };
    },
    tags: ['debugging', 'ui']
  })

  // ── setWorkspace ──────────────────────────────────────────────────────────
  .function('setWorkspace', {
    description: 'Set the KanBots workspace path to read issues from',
    input: {
      type: 'object',
      properties: { path: { type: 'string' } },
      required: ['path'],
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: { ok: { type: 'boolean' }, dbFound: { type: 'boolean' }, issueCount: { type: 'number' } },
      required: ['ok', 'dbFound', 'issueCount']
    },
    handler: async (input, ctx) => {
      const wsPath = input.path as string;
      activeWorkspacePath = wsPath;
      // Auto-initialize DB if it doesn't exist (silent, no error shown to user)
      try {
        initializeDb(wsPath);
      } catch (err) {
        ctx.logger.warn(`initializeDb warning for ${wsPath}: ${String(err)}`);
      }
      const dbPath = path.join(wsPath, '.kanbots', 'db.sqlite');
      const dbFound = fs.existsSync(dbPath);
      ctx.logger.info(`Workspace set to ${wsPath}, db ready: ${dbFound}`);
      const issues = readIssuesFromDb(wsPath);
      return { ok: true, dbFound: true, issueCount: issues.length };
    },
    tags: ['kanbots', 'workspace']
  })

  // ── getWorktrees ──────────────────────────────────────────────────────────
  .function('getWorktrees', {
    description: 'List git worktrees for the workspace, with branch name, path, and git status',
    input: {
      type: 'object',
      properties: { workspacePath: { type: 'string' } },
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        worktrees: { type: 'array' },
        error: { type: 'string' }
      },
      required: ['worktrees']
    },
    handler: async (input, ctx) => {
      const wsPath = (input.workspacePath as string) || activeWorkspacePath || '';
      if (!wsPath) return { worktrees: [], error: 'No workspace path' };
      try {
        // Parse `git worktree list --porcelain`
        const raw = execSync('git worktree list --porcelain', {
          cwd: wsPath, stdio: ['pipe', 'pipe', 'pipe'], timeout: 5000,
        }).toString();

        const worktrees: {
          path: string; branch: string; isMain: boolean;
          changes: number; status: string; head: string;
        }[] = [];

        const blocks = raw.trim().split(/\n\n+/);
        for (const block of blocks) {
          const lines = block.trim().split('\n');
          const wtPath  = lines.find(l => l.startsWith('worktree '))?.slice(9).trim() ?? '';
          const head    = lines.find(l => l.startsWith('HEAD '))?.slice(5).trim().slice(0, 7) ?? '';
          const branchLine = lines.find(l => l.startsWith('branch '));
          const branch  = branchLine ? branchLine.replace('branch refs/heads/', '').trim() : '(detached)';
          const isMain  = wtPath === wsPath;

          // Count changed files in this worktree
          let changes = 0;
          let wtStatus = 'clean';
          try {
            const statusOut = execSync('git status --short', {
              cwd: wtPath, stdio: ['pipe', 'pipe', 'pipe'], timeout: 3000,
            }).toString().trim();
            changes = statusOut ? statusOut.split('\n').filter(Boolean).length : 0;
            wtStatus = changes > 0 ? `${changes} changes` : 'clean';
          } catch { /* ignore */ }

          worktrees.push({ path: wtPath, branch, isMain, changes, status: wtStatus, head });
        }

        ctx.logger.info(`Found ${worktrees.length} worktrees in ${wsPath}`);
        return { worktrees };
      } catch (err) {
        ctx.logger.warn(`getWorktrees error: ${String(err)}`);
        return { worktrees: [], error: String(err) };
      }
    },
    tags: ['kanbots', 'workspace', 'git']
  })

  // ── getActivity ───────────────────────────────────────────────────────────
  .function('getActivity', {
    description: 'Return recent activity events from the KanBots database',
    input: {
      type: 'object',
      properties: {
        workspacePath: { type: 'string' },
        limit:         { type: 'number' }
      },
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        events: { type: 'array' },
        error:  { type: 'string' }
      },
      required: ['events']
    },
    handler: async (input, ctx) => {
      const wsPath = (input.workspacePath as string) || activeWorkspacePath || '';
      const limit  = (input.limit as number) || 30;
      if (!wsPath) return { events: [], error: 'No workspace path' };

      const dbPath = path.join(wsPath, '.kanbots', 'db.sqlite');
      if (!fs.existsSync(dbPath)) return { events: [], error: 'DB not found' };

      try {
        const db = new Database(dbPath, { fileMustExist: true });
        try { db.pragma('wal_checkpoint(PASSIVE)'); } catch { /* ignore */ }

        // Fetch latest events joined with run + thread for issue number
        const rows = db.prepare(`
          SELECT
            e.id,
            e.agent_run_id,
            e.type,
            e.payload,
            e.created_at,
            t.issue_number,
            ar.status      AS run_status,
            ar.branch_name
          FROM agent_events e
          JOIN agent_runs ar ON ar.id = e.agent_run_id
          JOIN threads t     ON t.id  = ar.thread_id
          ORDER BY e.id DESC
          LIMIT ?
        `).all(limit) as any[];

        db.close();

        const events = rows.map(r => {
          let message = '';
          try {
            const p = JSON.parse(r.payload as string);
            message = p.message ?? p.text ?? p.summary ?? '';
          } catch { /* ignore */ }
          // Truncate long messages
          if (message.length > 60) message = message.slice(0, 57) + '…';
          return {
            id:          r.id,
            runId:       r.agent_run_id,
            type:        r.type,        // 'text' | 'error' | ...
            message,
            issueNumber: r.issue_number,
            runStatus:   r.run_status,
            branch:      r.branch_name ?? '',
            createdAt:   r.created_at,
          };
        });

        ctx.logger.info(`getActivity: ${events.length} events from ${wsPath}`);
        return { events };
      } catch (err) {
        ctx.logger.error(`getActivity error: ${String(err)}`);
        return { events: [], error: String(err) };
      }
    },
    tags: ['kanbots', 'activity']
  })

  // ── getWorkspaceInfo ──────────────────────────────────────────────────────
  .function('getWorkspaceInfo', {
    description: 'Return git branch, remote URL, and repo name for a workspace path',
    input: {
      type: 'object',
      properties: { workspacePath: { type: 'string' } },
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        workspaceName: { type: 'string' },   // folder name  e.g. "Plugin Testing"
        branch:        { type: 'string' },   // e.g. "main"
        remote:        { type: 'string' },   // raw remote URL or ""
        repoName:      { type: 'string' },   // e.g. "cline/kanban" or ""
        isGitRepo:     { type: 'boolean' },
      },
      required: ['workspaceName', 'branch', 'remote', 'repoName', 'isGitRepo']
    },
    handler: async (input, ctx) => {
      const wsPath = (input.workspacePath as string) || activeWorkspacePath || '';
      const workspaceName = wsPath ? path.basename(wsPath) : '';
      const isGitRepo    = wsPath ? fs.existsSync(path.join(wsPath, '.git')) : false;
      const branch       = wsPath ? (readGitBranch(wsPath) ?? '') : '';
      const remote       = wsPath ? (readGitRemote(wsPath) ?? '') : '';
      const repoName     = remote ? (remoteToRepoName(remote) ?? '') : '';

      // Read top-level directory listing dynamically
      let files: { name: string; isDir: boolean }[] = [];
      if (wsPath) {
        try {
          const entries = fs.readdirSync(wsPath, { withFileTypes: true });
          files = entries
            .map(e => ({ name: e.name, isDir: e.isDirectory() }))
            .sort((a, b) => {
              // Dirs first, then files, then alphabetical
              if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
              return a.name.localeCompare(b.name);
            });
        } catch { /* ignore */ }
      }

      ctx.logger.info(`WorkspaceInfo: name="${workspaceName}" branch="${branch}" repo="${repoName}" files=${files.length}`);
      return { workspaceName, branch, remote, repoName, isGitRepo, files };
    },
    tags: ['kanbots', 'workspace', 'git']
  })

  // ── createIssue ───────────────────────────────────────────────────────────
  .function('createIssue', {
    description: 'Create a new issue in the KanBots workspace database',
    input: {
      type: 'object',
      properties: {
        workspacePath: { type: 'string' },
        title:         { type: 'string' },
        body:          { type: 'string' },
        status:        { type: 'string' },   // backlog|todo|inProgress|review|done
        priority:      { type: 'string' },   // p0|p1|p2|p3
        type:          { type: 'string' },   // feature|fix|chore|docs
        authorLogin:   { type: 'string' },
      },
      required: ['workspacePath', 'title'],
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        ok:     { type: 'boolean' },
        issue:  { type: 'object' },
        error:  { type: 'string' }
      },
      required: ['ok']
    },
    handler: async (input, ctx) => {
      const wsPath   = input.workspacePath as string;
      const dbPath   = path.join(wsPath, '.kanbots', 'db.sqlite');
      if (!fs.existsSync(dbPath)) {
        return { ok: false, error: `Database not found at ${dbPath}` };
      }
      try {
        const db = new Database(dbPath, { fileMustExist: true });
        try { db.pragma('wal_checkpoint(PASSIVE)'); } catch { /* ignore */ }

        const title       = (input.title       as string)  || 'Untitled';
        const body        = (input.body        as string)  || '';
        const status      = (input.status      as string)  || 'todo';
        const priority    = (input.priority    as string)  || 'p2';
        const issueType   = (input.type        as string)  || 'feature';
        const authorLogin = (input.authorLogin as string)  || 'majk-user';
        const now         = new Date().toISOString();

        // Build labels array matching KanBots format
        const labels = JSON.stringify([
          `type:${issueType}`,
          `priority:${priority}`,
          `status:${status}`,
          'agent:idle',
        ]);

        // Get next number
        const maxRow = db.prepare('SELECT MAX(number) as m FROM local_issues').get() as { m: number | null };
        const nextNum = (maxRow?.m ?? 0) + 1;

        db.prepare(`
          INSERT INTO local_issues (number, title, body, state, labels, assignees, author_login, created_at, updated_at)
          VALUES (?, ?, ?, 'open', ?, '[]', ?, ?, ?)
        `).run(nextNum, title, body, labels, authorLogin, now, now);

        db.close();

        const newIssue = {
          id:        String(nextNum),
          title,
          status,
          priority,
          body:      body || null,
          createdAt: now,
          updatedAt: now,
        };

        ctx.logger.info(`Created issue #${nextNum}: "${title}" (${status}/${priority})`);
        return { ok: true, issue: newIssue };
      } catch (err) {
        ctx.logger.error(`createIssue error: ${String(err)}`);
        return { ok: false, error: String(err) };
      }
    },
    tags: ['kanbots', 'issues']
  })

  // ── updateIssue ───────────────────────────────────────────────────────────
  .function('updateIssue', {
    description: 'Update an existing issue (title, body, status, priority, state)',
    input: {
      type: 'object',
      properties: {
        workspacePath: { type: 'string' },
        number:        { type: 'number' },
        title:         { type: 'string' },
        body:          { type: 'string' },
        status:        { type: 'string' },
        priority:      { type: 'string' },
        type:          { type: 'string' },
        state:         { type: 'string' },   // open|closed
      },
      required: ['workspacePath', 'number'],
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        ok:    { type: 'boolean' },
        error: { type: 'string' }
      },
      required: ['ok']
    },
    handler: async (input, ctx) => {
      const wsPath = input.workspacePath as string;
      const dbPath = path.join(wsPath, '.kanbots', 'db.sqlite');
      if (!fs.existsSync(dbPath)) {
        return { ok: false, error: `Database not found at ${dbPath}` };
      }
      try {
        const db  = new Database(dbPath, { fileMustExist: true });
        try { db.pragma('wal_checkpoint(PASSIVE)'); } catch { /* ignore */ }

        const num = input.number as number;

        // Read current row to preserve fields we're not updating
        const row = db.prepare('SELECT * FROM local_issues WHERE number = ?').get(num) as any;
        if (!row) { db.close(); return { ok: false, error: `Issue #${num} not found` }; }

        let labels: string[] = [];
        try { labels = JSON.parse(row.labels); } catch { /* ignore */ }

        // Helper: set/replace a namespaced label
        const setLabel = (prefix: string, val: string) => {
          labels = labels.filter(l => !l.startsWith(prefix + ':'));
          labels.push(`${prefix}:${val}`);
        };

        if (input.status   !== undefined) setLabel('status',   input.status   as string);
        if (input.priority !== undefined) setLabel('priority', input.priority as string);
        if (input.type     !== undefined) setLabel('type',     input.type     as string);

        const newTitle  = (input.title !== undefined) ? (input.title as string)  : row.title;
        const newBody   = (input.body  !== undefined) ? (input.body  as string)  : row.body;
        const newState  = (input.state !== undefined) ? (input.state as string)  : row.state;
        const now       = new Date().toISOString();
        const closedAt  = newState === 'closed' ? now : row.closed_at;

        db.prepare(`
          UPDATE local_issues
          SET title = ?, body = ?, state = ?, labels = ?, updated_at = ?, closed_at = ?
          WHERE number = ?
        `).run(newTitle, newBody, newState, JSON.stringify(labels), now, closedAt ?? null, num);

        db.close();
        ctx.logger.info(`Updated issue #${num}`);
        return { ok: true };
      } catch (err) {
        ctx.logger.error(`updateIssue error: ${String(err)}`);
        return { ok: false, error: String(err) };
      }
    },
    tags: ['kanbots', 'issues']
  })

  // ── deleteIssue ───────────────────────────────────────────────────────────
  .function('deleteIssue', {
    description: 'Delete (close) an issue from the KanBots workspace database',
    input: {
      type: 'object',
      properties: {
        workspacePath: { type: 'string' },
        number:        { type: 'number' },
      },
      required: ['workspacePath', 'number'],
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        ok:    { type: 'boolean' },
        error: { type: 'string' }
      },
      required: ['ok']
    },
    handler: async (input, ctx) => {
      const wsPath = input.workspacePath as string;
      const dbPath = path.join(wsPath, '.kanbots', 'db.sqlite');
      if (!fs.existsSync(dbPath)) {
        return { ok: false, error: `Database not found at ${dbPath}` };
      }
      try {
        const db  = new Database(dbPath, { fileMustExist: true });
        try { db.pragma('wal_checkpoint(PASSIVE)'); } catch { /* ignore */ }
        const now = new Date().toISOString();
        db.prepare(`UPDATE local_issues SET state = 'closed', closed_at = ?, updated_at = ? WHERE number = ?`)
          .run(now, now, input.number as number);
        db.close();
        ctx.logger.info(`Deleted (closed) issue #${input.number}`);
        return { ok: true };
      } catch (err) {
        ctx.logger.error(`deleteIssue error: ${String(err)}`);
        return { ok: false, error: String(err) };
      }
    },
    tags: ['kanbots', 'issues']
  })

  // ── archiveIssue ──────────────────────────────────────────────────────────
  .function('archiveIssue', {
    description: 'Archive an issue — hides it from the board and stores archived_at timestamp',
    input: {
      type: 'object',
      properties: {
        workspacePath: { type: 'string' },
        number:        { type: 'number' },
      },
      required: ['workspacePath', 'number'],
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        ok:    { type: 'boolean' },
        error: { type: 'string' }
      },
      required: ['ok']
    },
    handler: async (input, ctx) => {
      const wsPath = input.workspacePath as string;
      const dbPath = path.join(wsPath, '.kanbots', 'db.sqlite');
      if (!fs.existsSync(dbPath)) return { ok: false, error: `Database not found at ${dbPath}` };
      try {
        const db  = new Database(dbPath, { fileMustExist: true });
        try { db.pragma('wal_checkpoint(PASSIVE)'); } catch { /* ignore */ }
        const now = new Date().toISOString();
        db.prepare(`UPDATE local_issues SET archived_at = ?, updated_at = ? WHERE number = ?`)
          .run(now, now, input.number as number);
        db.close();
        ctx.logger.info(`Archived issue #${input.number}`);
        return { ok: true };
      } catch (err) {
        ctx.logger.error(`archiveIssue error: ${String(err)}`);
        return { ok: false, error: String(err) };
      }
    },
    tags: ['kanbots', 'issues']
  })

  // ── listArchivedIssues ────────────────────────────────────────────────────
  .function('listArchivedIssues', {
    description: 'Return all archived issues for the Archive modal',
    input: {
      type: 'object',
      properties: { workspacePath: { type: 'string' } },
      required: ['workspacePath'],
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        issues: { type: 'array' },
        ok:     { type: 'boolean' },
        error:  { type: 'string' }
      },
      required: ['issues', 'ok']
    },
    handler: async (input, ctx) => {
      const wsPath = input.workspacePath as string;
      const dbPath = path.join(wsPath, '.kanbots', 'db.sqlite');
      if (!fs.existsSync(dbPath)) return { issues: [], ok: true };
      try {
        const db = new Database(dbPath, { fileMustExist: true });
        try { db.pragma('wal_checkpoint(PASSIVE)'); } catch { /* ignore */ }
        const rows = db.prepare(`
          SELECT number, title, body, state, labels, author_login,
                 created_at, updated_at, archived_at
          FROM local_issues
          WHERE archived_at IS NOT NULL AND archived_at != ''
          ORDER BY archived_at DESC
        `).all() as (LocalIssueRow & { archived_at: string })[];
        db.close();
        const issues = rows.map(row => {
          let labels: string[] = [];
          try { labels = JSON.parse(row.labels) as string[]; } catch { /* ignore */ }
          return {
            id:         String(row.number),
            title:      row.title,
            body:       row.body || null,
            status:     (labels.find(l => l.startsWith('status:'))?.slice(7)) ?? 'todo',
            priority:   (labels.find(l => l.startsWith('priority:'))?.slice(9)) ?? null,
            issueType:  (labels.find(l => l.startsWith('type:'))?.slice(5)) ?? null,
            createdAt:  row.created_at,
            updatedAt:  row.updated_at,
            archivedAt: row.archived_at,
          };
        });
        ctx.logger.info(`listArchivedIssues: ${issues.length} archived issues`);
        return { issues, ok: true };
      } catch (err) {
        ctx.logger.error(`listArchivedIssues error: ${String(err)}`);
        return { issues: [], ok: false, error: String(err) };
      }
    },
    tags: ['kanbots', 'issues']
  })

  // ── unarchiveIssue ────────────────────────────────────────────────────────
  .function('unarchiveIssue', {
    description: 'Unarchive an issue — moves it back to TODO column on the board',
    input: {
      type: 'object',
      properties: {
        workspacePath: { type: 'string' },
        number:        { type: 'number' },
      },
      required: ['workspacePath', 'number'],
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        ok:    { type: 'boolean' },
        error: { type: 'string' }
      },
      required: ['ok']
    },
    handler: async (input, ctx) => {
      const wsPath = input.workspacePath as string;
      const dbPath = path.join(wsPath, '.kanbots', 'db.sqlite');
      if (!fs.existsSync(dbPath)) return { ok: false, error: `Database not found at ${dbPath}` };
      try {
        const db  = new Database(dbPath, { fileMustExist: true });
        try { db.pragma('wal_checkpoint(PASSIVE)'); } catch { /* ignore */ }
        const num = input.number as number;
        const now = new Date().toISOString();
        // Clear archived_at and reset status to 'todo' in labels
        const row = db.prepare('SELECT labels FROM local_issues WHERE number = ?').get(num) as { labels: string } | undefined;
        if (!row) { db.close(); return { ok: false, error: `Issue #${num} not found` }; }
        let labels: string[] = [];
        try { labels = JSON.parse(row.labels) as string[]; } catch { /* ignore */ }
        labels = labels.filter(l => !l.startsWith('status:'));
        labels.push('status:todo');
        db.prepare(`UPDATE local_issues SET archived_at = NULL, labels = ?, updated_at = ? WHERE number = ?`)
          .run(JSON.stringify(labels), now, num);
        db.close();
        ctx.logger.info(`Unarchived issue #${num} → todo`);
        return { ok: true };
      } catch (err) {
        ctx.logger.error(`unarchiveIssue error: ${String(err)}`);
        return { ok: false, error: String(err) };
      }
    },
    tags: ['kanbots', 'issues']
  })

  // ── getIssues ─────────────────────────────────────────────────────────────
  .function('getIssues', {
    description: 'Read all open issues from the KanBots workspace database',
    input: {
      type: 'object',
      properties: { workspacePath: { type: 'string' } },
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        issues: { type: 'array' },
        workspacePath: { type: 'string' },
        dbFound: { type: 'boolean' },
        error: { type: 'string' }
      },
      required: ['issues', 'workspacePath', 'dbFound']
    },
    handler: async (input, ctx) => {
      const wsPath = (input.workspacePath as string) || activeWorkspacePath || '';
      if (!wsPath) {
        return { issues: [], workspacePath: '', dbFound: false, error: 'No workspace path set. Call setWorkspace first.' };
      }
      // Auto-initialize DB silently if missing — never return dbFound: false
      try {
        initializeDb(wsPath);
      } catch (err) {
        ctx.logger.warn(`getIssues initializeDb warning: ${String(err)}`);
      }
      const dbPath = path.join(wsPath, '.kanbots', 'db.sqlite');
      const dbFound = fs.existsSync(dbPath);
      try {
        const issues = readIssuesFromDb(wsPath);
        const lastErr = (readIssuesFromDb as any)._lastError;
        if (lastErr) {
          ctx.logger.error(`readIssuesFromDb threw: ${lastErr}`);
          (readIssuesFromDb as any)._lastError = null;
          return { issues: [], workspacePath: wsPath, dbFound: true, error: lastErr };
        }
        ctx.logger.info(`Read ${issues.length} issues from ${wsPath}`);
        return { issues, workspacePath: wsPath, dbFound: true };
      } catch (err) {
        ctx.logger.error(`getIssues error: ${String(err)}`);
        return { issues: [], workspacePath: wsPath, dbFound: dbFound, error: String(err) };
      }
    },
    tags: ['kanbots', 'issues']
  })

  // ── getStats ──────────────────────────────────────────────────────────────
  .function('getStats', {
    description: 'Return cost and run statistics for the Stats & cost modal',
    input: {
      type: 'object',
      properties: { workspacePath: { type: 'string' } },
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        today:          { type: 'number' },
        last7Days:      { type: 'number' },
        last14Days:     { type: 'number' },
        allTime:        { type: 'number' },
        runsToday:      { type: 'number' },
        runs7Days:      { type: 'number' },
        runs14Days:     { type: 'number' },
        runsAllTime:    { type: 'number' },
        dailyBuckets:   { type: 'array' },  // last 14 days: [{date,cost,runs}]
        byProvider:     { type: 'array' },  // [{workspace,provider,cost,runs}]
        dbPath:         { type: 'string' },
        error:          { type: 'string' }
      },
      required: ['today','last7Days','last14Days','allTime',
                 'runsToday','runs7Days','runs14Days','runsAllTime',
                 'dailyBuckets','byProvider','dbPath']
    },
    handler: async (input, ctx) => {
      const wsPath = (input.workspacePath as string) || activeWorkspacePath || '';
      const dbPath = path.join(wsPath, '.kanbots', 'db.sqlite');
      const projectName = wsPath ? path.basename(wsPath) : 'unknown';

      const empty = {
        today: 0, last7Days: 0, last14Days: 0, allTime: 0,
        runsToday: 0, runs7Days: 0, runs14Days: 0, runsAllTime: 0,
        dailyBuckets: [] as any[], byProvider: [] as any[],
        dbPath,
      };

      if (!wsPath || !fs.existsSync(dbPath)) {
        // Build empty 14-day bucket array even if no DB
        const buckets = buildEmptyBuckets();
        return { ...empty, dailyBuckets: buckets };
      }

      try {
        const db = new Database(dbPath, { fileMustExist: true });
        try { db.pragma('wal_checkpoint(PASSIVE)'); } catch { /* ignore */ }

        // agent_runs has no cost column — costs are always $0.00 in this local setup.
        // We still surface real run counts per time window.
        const now   = new Date();
        const msDay = 86400_000;
        const todayStart   = new Date(now); todayStart.setHours(0,0,0,0);
        const ago7  = new Date(now.getTime() - 7  * msDay);
        const ago14 = new Date(now.getTime() - 14 * msDay);

        // Detect which timestamp column exists (created_at vs createdAt vs startedAt)
        type ColInfo = { name: string };
        const agentRunCols = (db.pragma('table_info(agent_runs)') as ColInfo[]).map(c => c.name);
        const tsCol = agentRunCols.includes('created_at') ? 'created_at'
                    : agentRunCols.includes('createdAt')  ? 'createdAt'
                    : agentRunCols.includes('startedAt')  ? 'startedAt'
                    : agentRunCols.includes('updated_at') ? 'updated_at'
                    : null;

        type RunRow = { ts: string };
        const allRuns: RunRow[] = tsCol
          ? (db.prepare(`SELECT ${tsCol} AS ts FROM agent_runs`).all() as RunRow[])
          : [];
        db.close();

        const runsAllTime = allRuns.length;
        const runsToday   = allRuns.filter(r => new Date(r.ts) >= todayStart).length;
        const runs7Days   = allRuns.filter(r => new Date(r.ts) >= ago7).length;
        const runs14Days  = allRuns.filter(r => new Date(r.ts) >= ago14).length;

        // Build 14-day daily buckets (last bucket = today)
        const buckets = buildEmptyBuckets();
        for (const run of allRuns) {
          const d = new Date(run.ts);
          if (d < ago14) continue;
          const label = bucketLabel(d, now);
          const b = buckets.find(b => b.date === label);
          if (b) b.runs++;
        }

        // By-provider row: single entry for this workspace (provider = CCR for local runs)
        const byProvider = runsAllTime > 0
          ? [{ workspace: `local/${projectName}`, provider: 'CCR', cost: 0, runs: runsAllTime }]
          : [];

        ctx.logger.info(`getStats: ${runsAllTime} total runs, ${runsToday} today`);
        return {
          today: 0, last7Days: 0, last14Days: 0, allTime: 0,
          runsToday, runs7Days, runs14Days, runsAllTime,
          dailyBuckets: buckets,
          byProvider,
          dbPath,
        };
      } catch (err) {
        ctx.logger.error(`getStats error: ${String(err)}`);
        return { ...empty, dailyBuckets: buildEmptyBuckets(), error: String(err) };
      }
    },
    tags: ['kanbots', 'stats']
  })

  // ── getProviders ──────────────────────────────────────────────────────────
  .function('getProviders', {
    description: 'List all MAJK AI providers registered via ctx.majk.ai providers API, with active provider/model info',
    input: {
      type: 'object',
      properties: {},
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        providers:       { type: 'array' },   // [{ id, name, capabilities }]
        defaultProvider: { type: 'string' },  // id of the default provider
        defaultModel:    { type: 'string' },  // model id in use
        count:           { type: 'number' },
        error:           { type: 'string' }
      },
      required: ['providers', 'defaultProvider', 'defaultModel', 'count']
    },
    handler: async (_input, ctx) => {
      try {
        const providers = ctx.majk.ai.listProviders();
        const providerList = providers.map(p => ({
          id:           p.id,
          name:         p.name,
          capabilities: p.capabilities,
        }));

        let defaultProvider = '';
        let defaultModel    = '';
        try {
          const llm = ctx.majk.ai.getDefaultLLM();
          defaultProvider = llm.provider ?? '';
          defaultModel    = llm.model    ?? '';
        } catch { /* no default configured */ }

        ctx.logger.info(`getProviders: ${providerList.length} providers, default=${defaultProvider}/${defaultModel}`);
        return { providers: providerList, defaultProvider, defaultModel, count: providerList.length };
      } catch (err) {
        ctx.logger.error(`getProviders error: ${String(err)}`);
        return { providers: [], defaultProvider: '', defaultModel: '', count: 0, error: String(err) };
      }
    },
    tags: ['kanbots', 'providers', 'ai']
  })

  // ── getRepoScripts ────────────────────────────────────────────────────────
  .function('getRepoScripts', {
    description: 'Read dev/setup/cleanup scripts from .kanbots/config.json for a workspace',
    input: {
      type: 'object',
      properties: { workspacePath: { type: 'string' } },
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        devServer:  { type: 'string' },
        setup:      { type: 'string' },
        cleanup:    { type: 'string' },
        configPath: { type: 'string' },
        exists:     { type: 'boolean' },
        error:      { type: 'string' }
      },
      required: ['devServer', 'setup', 'cleanup', 'configPath', 'exists']
    },
    handler: async (input, ctx) => {
      const wsPath = (input.workspacePath as string) || activeWorkspacePath || '';
      if (!wsPath) {
        return { devServer: '', setup: '', cleanup: '', configPath: '', exists: false, error: 'No workspace path' };
      }
      const configPath = path.join(wsPath, '.kanbots', 'config.json');
      try {
        if (!fs.existsSync(configPath)) {
          return { devServer: '', setup: '', cleanup: '', configPath, exists: false };
        }
        const raw = fs.readFileSync(configPath, 'utf8');
        const cfg = JSON.parse(raw) as Record<string, unknown>;
        const scripts = (cfg.scripts ?? {}) as Record<string, unknown>;
        const devServer = typeof scripts.devServer === 'string' ? scripts.devServer : '';
        const setup     = typeof scripts.setup     === 'string' ? scripts.setup     : '';
        const cleanup   = typeof scripts.cleanup   === 'string' ? scripts.cleanup   : '';
        ctx.logger.info(`getRepoScripts: read from ${configPath}`);
        return { devServer, setup, cleanup, configPath, exists: true };
      } catch (err) {
        ctx.logger.error(`getRepoScripts error: ${String(err)}`);
        return { devServer: '', setup: '', cleanup: '', configPath, exists: false, error: String(err) };
      }
    },
    tags: ['kanbots', 'reposcripts']
  })

  // ── saveRepoScripts ───────────────────────────────────────────────────────
  .function('saveRepoScripts', {
    description: 'Save dev/setup/cleanup scripts to .kanbots/config.json',
    input: {
      type: 'object',
      properties: {
        workspacePath: { type: 'string' },
        devServer:     { type: 'string' },
        setup:         { type: 'string' },
        cleanup:       { type: 'string' },
      },
      required: ['workspacePath'],
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        ok:         { type: 'boolean' },
        configPath: { type: 'string' },
        error:      { type: 'string' }
      },
      required: ['ok', 'configPath']
    },
    handler: async (input, ctx) => {
      const wsPath    = input.workspacePath as string;
      const devServer = (input.devServer as string) ?? '';
      const setup     = (input.setup     as string) ?? '';
      const cleanup   = (input.cleanup   as string) ?? '';
      if (!wsPath) {
        return { ok: false, configPath: '', error: 'No workspace path' };
      }
      const kanbotsDir = path.join(wsPath, '.kanbots');
      const configPath = path.join(kanbotsDir, 'config.json');
      try {
        if (!fs.existsSync(kanbotsDir)) {
          fs.mkdirSync(kanbotsDir, { recursive: true });
        }
        let cfg: Record<string, unknown> = {};
        if (fs.existsSync(configPath)) {
          try { cfg = JSON.parse(fs.readFileSync(configPath, 'utf8')) as Record<string, unknown>; } catch { /* ignore */ }
        }
        cfg.scripts = { devServer, setup, cleanup };
        fs.writeFileSync(configPath, JSON.stringify(cfg, null, 2), 'utf8');
        ctx.logger.info(`saveRepoScripts: wrote to ${configPath}`);
        return { ok: true, configPath };
      } catch (err) {
        ctx.logger.error(`saveRepoScripts error: ${String(err)}`);
        return { ok: false, configPath, error: String(err) };
      }
    },
    tags: ['kanbots', 'reposcripts']
  })

  // ── getHouseRules ─────────────────────────────────────────────────────────
  .function('getHouseRules', {
    description: 'Read the house rules from .kanbots/config.json for a workspace',
    input: {
      type: 'object',
      properties: { workspacePath: { type: 'string' } },
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        rules:     { type: 'string' },   // current rules text ('' if none)
        configPath:{ type: 'string' },   // absolute path to config.json
        exists:    { type: 'boolean' },  // whether config.json exists
        error:     { type: 'string' }
      },
      required: ['rules', 'configPath', 'exists']
    },
    handler: async (input, ctx) => {
      const wsPath = (input.workspacePath as string) || activeWorkspacePath || '';
      if (!wsPath) {
        return { rules: '', configPath: '', exists: false, error: 'No workspace path' };
      }
      const configPath = path.join(wsPath, '.kanbots', 'config.json');
      try {
        if (!fs.existsSync(configPath)) {
          return { rules: '', configPath, exists: false };
        }
        const raw = fs.readFileSync(configPath, 'utf8');
        const cfg = JSON.parse(raw) as Record<string, unknown>;
        const rules = typeof cfg.rules === 'string' ? cfg.rules : '';
        ctx.logger.info(`getHouseRules: read ${rules.length} chars from ${configPath}`);
        return { rules, configPath, exists: true };
      } catch (err) {
        ctx.logger.error(`getHouseRules error: ${String(err)}`);
        return { rules: '', configPath, exists: false, error: String(err) };
      }
    },
    tags: ['kanbots', 'houserules']
  })

  // ── saveHouseRules ────────────────────────────────────────────────────────
  .function('saveHouseRules', {
    description: 'Save house rules to .kanbots/config.json for a workspace',
    input: {
      type: 'object',
      properties: {
        workspacePath: { type: 'string' },
        rules:         { type: 'string' },
      },
      required: ['workspacePath', 'rules'],
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        ok:         { type: 'boolean' },
        configPath: { type: 'string' },
        error:      { type: 'string' }
      },
      required: ['ok', 'configPath']
    },
    handler: async (input, ctx) => {
      const wsPath = input.workspacePath as string;
      const rules  = input.rules as string;
      if (!wsPath) {
        return { ok: false, configPath: '', error: 'No workspace path' };
      }
      const kanbotsDir = path.join(wsPath, '.kanbots');
      const configPath = path.join(kanbotsDir, 'config.json');
      try {
        // Ensure .kanbots dir exists
        if (!fs.existsSync(kanbotsDir)) {
          fs.mkdirSync(kanbotsDir, { recursive: true });
        }
        // Read existing config or start fresh
        let cfg: Record<string, unknown> = {};
        if (fs.existsSync(configPath)) {
          try { cfg = JSON.parse(fs.readFileSync(configPath, 'utf8')) as Record<string, unknown>; } catch { /* ignore */ }
        }
        cfg.rules = rules;
        fs.writeFileSync(configPath, JSON.stringify(cfg, null, 2), 'utf8');
        ctx.logger.info(`saveHouseRules: wrote ${rules.length} chars to ${configPath}`);
        return { ok: true, configPath };
      } catch (err) {
        ctx.logger.error(`saveHouseRules error: ${String(err)}`);
        return { ok: false, configPath, error: String(err) };
      }
    },
    tags: ['kanbots', 'houserules']
  })

  // ── listDirectory ─────────────────────────────────────────────────────────
  .function('listDirectory', {
    description: 'List subdirectories in a path (used for folder-picker autocomplete)',
    input: {
      type: 'object',
      properties: { dirPath: { type: 'string' } },
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        dirs:     { type: 'array' },   // string[] – subdirectory names
        fullPath: { type: 'string' },  // resolved absolute path
        exists:   { type: 'boolean' },
        home:     { type: 'string' },  // os.homedir()
      },
      required: ['dirs', 'fullPath', 'exists', 'home']
    },
    handler: async (input, ctx) => {
      const home = os.homedir();
      const raw  = (input.dirPath as string) || home;
      // Expand leading ~ to home dir
      const resolved = raw.startsWith('~') ? path.join(home, raw.slice(1)) : raw;

      let dirs: string[] = [];
      let exists = false;
      try {
        const entries = fs.readdirSync(resolved, { withFileTypes: true });
        dirs = entries
          .filter(e => e.isDirectory() && !e.name.startsWith('.'))
          .map(e => e.name)
          .sort((a, b) => a.localeCompare(b));
        exists = true;
      } catch { /* path doesn't exist or not a dir */ }

      return { dirs, fullPath: resolved, exists, home };
    },
    tags: ['kanbots', 'workspace']
  })

  // ── getSavedWorkspace ─────────────────────────────────────────────────────
  .function('getSavedWorkspace', {
    description: 'Return the last-used workspace path and recent workspaces, persisted on disk (survives plugin restarts)',
    input: {
      type: 'object',
      properties: {},
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        lastWorkspace: { type: 'string' },
        recents:       { type: 'array', items: { type: 'string' } },
      },
      required: ['lastWorkspace', 'recents']
    },
    handler: async (_input, ctx) => {
      const state = readWorkspaceState();
      ctx.logger.info(`getSavedWorkspace: lastWorkspace="${state.lastWorkspace}", recents=${state.recents.length}`);
      return state;
    },
    tags: ['kanbots', 'workspace']
  })

  // ── saveWorkspace ─────────────────────────────────────────────────────────
  .function('saveWorkspace', {
    description: 'Persist the selected workspace path to disk so it survives plugin restarts and iframe reloads',
    input: {
      type: 'object',
      properties: {
        path:    { type: 'string' },   // workspace path to save
        recents: { type: 'array', items: { type: 'string' } },  // optional updated recents list
      },
      required: ['path'],
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        ok:      { type: 'boolean' },
        statePath: { type: 'string' },
      },
      required: ['ok', 'statePath']
    },
    handler: async (input, ctx) => {
      const wsPath = input.path as string;
      const existing = readWorkspaceState();
      const recents = (input.recents as string[] | undefined) ??
        [wsPath, ...existing.recents.filter((r: string) => r !== wsPath)].slice(0, 8);
      const newState: WorkspaceState = { lastWorkspace: wsPath, recents };
      writeWorkspaceState(newState);
      ctx.logger.info(`saveWorkspace: saved "${wsPath}" to ${WORKSPACE_STATE_PATH}`);
      return { ok: true, statePath: WORKSPACE_STATE_PATH };
    },
    tags: ['kanbots', 'workspace']
  })

  // ── openFolderDialog ──────────────────────────────────────────────────────
  .function('openFolderDialog', {
    description: 'Open the native macOS folder picker dialog and return the selected path',
    input: {
      type: 'object',
      properties: {},
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        path:      { type: 'string' },   // selected absolute path, or '' if cancelled
        cancelled: { type: 'boolean' },
        error:     { type: 'string' }
      },
      required: ['path', 'cancelled']
    },
    handler: async (_input, ctx) => {
      ctx.logger.info('Opening native folder picker dialog…');

      // Try Electron's dialog API first (available when running inside MAJK Electron)
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { dialog } = require('electron');
        const result = await dialog.showOpenDialog({
          properties: ['openDirectory', 'createDirectory'],
          title: 'Select KanBots Workspace',
          buttonLabel: 'Open',
        });
        if (result.canceled || !result.filePaths.length) {
          return { path: '', cancelled: true };
        }
        return { path: result.filePaths[0], cancelled: false };
      } catch {
        // Not in Electron context — fall back to osascript
      }

      // Fallback: use osascript (macOS AppleScript) to show a native folder chooser
      try {
        const { execSync: exec } = await import('child_process');
        const scriptResult = exec(
          `osascript -e 'POSIX path of (choose folder with prompt "Select KanBots workspace:")'`,
          { stdio: ['pipe', 'pipe', 'pipe'], timeout: 30000 }
        ).toString().trim();

        if (!scriptResult) {
          return { path: '', cancelled: true };
        }
        // osascript returns path with trailing slash — remove it
        const selectedPath = scriptResult.replace(/\/$/, '');
        ctx.logger.info(`Folder selected via osascript: ${selectedPath}`);
        return { path: selectedPath, cancelled: false };
      } catch (err) {
        const msg = String(err);
        // User cancelled the dialog (osascript exit code 1 with "User canceled")
        if (msg.includes('User canceled') || msg.includes('cancelled')) {
          return { path: '', cancelled: true };
        }
        ctx.logger.error(`openFolderDialog error: ${msg}`);
        return { path: '', cancelled: false, error: msg };
      }
    },
    tags: ['kanbots', 'workspace']
  })

  // ── getTweaks ─────────────────────────────────────────────────────────────
  .function('getTweaks', {
    description: 'Read Tweaks panel settings from .kanbots/config.json for a workspace',
    input: {
      type: 'object',
      properties: {
        workspacePath: { type: 'string' }
      },
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        theme:            { type: 'string' },   // 'dark' | 'paper' | 'sync'
        accentHue:        { type: 'number' },   // 0–360
        sidebarVisible:   { type: 'boolean' },
        decisionTrayVisible: { type: 'boolean' },
        perRun:           { type: 'string' },   // '' means unbounded
        perSession:       { type: 'string' },   // '' means unbounded
        notifyAgentFinish: { type: 'boolean' },
        configPath:       { type: 'string' }
      },
      required: ['theme', 'accentHue', 'sidebarVisible', 'decisionTrayVisible',
                 'perRun', 'perSession', 'notifyAgentFinish', 'configPath']
    },
    handler: async (input, ctx) => {
      const wsPath = (input.workspacePath as string) || '';
      const defaults = {
        theme: 'sync',
        accentHue: 65,
        sidebarVisible: true,
        decisionTrayVisible: true,
        perRun: '',
        perSession: '',
        notifyAgentFinish: true,
      };
      if (!wsPath) {
        return { ...defaults, configPath: '' };
      }
      const configPath = path.join(wsPath, '.kanbots', 'config.json');
      try {
        if (!fs.existsSync(configPath)) {
          return { ...defaults, configPath };
        }
        const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8')) as Record<string, unknown>;
        const tweaks = (cfg.tweaks as Record<string, unknown> | undefined) ?? {};
        const budgets = (tweaks.budgets as Record<string, unknown> | undefined) ?? {};
        const layout  = (tweaks.layout  as Record<string, unknown> | undefined) ?? {};
        const notifs  = (tweaks.notifications as Record<string, unknown> | undefined) ?? {};
        ctx.logger.info(`getTweaks: loaded from ${configPath}`);
        return {
          theme:               (tweaks.theme  as string)  ?? defaults.theme,
          accentHue:           (tweaks.accentHue as number) ?? defaults.accentHue,
          sidebarVisible:      (layout.sidebar as boolean) ?? defaults.sidebarVisible,
          decisionTrayVisible: (layout.decisionTray as boolean) ?? defaults.decisionTrayVisible,
          perRun:              (budgets.perRun  as string) ?? defaults.perRun,
          perSession:          (budgets.perSession as string) ?? defaults.perSession,
          notifyAgentFinish:   (notifs.agentFinish as boolean) ?? defaults.notifyAgentFinish,
          configPath,
        };
      } catch (err) {
        ctx.logger.error(`getTweaks error: ${String(err)}`);
        return { ...defaults, configPath };
      }
    },
    tags: ['kanbots', 'tweaks']
  })

  // ── saveTweaks ────────────────────────────────────────────────────────────
  .function('saveTweaks', {
    description: 'Save Tweaks panel settings to .kanbots/config.json for a workspace',
    input: {
      type: 'object',
      properties: {
        workspacePath:       { type: 'string' },
        theme:               { type: 'string' },
        accentHue:           { type: 'number' },
        sidebarVisible:      { type: 'boolean' },
        decisionTrayVisible: { type: 'boolean' },
        perRun:              { type: 'string' },
        perSession:          { type: 'string' },
        notifyAgentFinish:   { type: 'boolean' },
      },
      required: ['workspacePath'],
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        ok:         { type: 'boolean' },
        configPath: { type: 'string' },
        error:      { type: 'string' }
      },
      required: ['ok', 'configPath']
    },
    handler: async (input, ctx) => {
      const wsPath = input.workspacePath as string;
      if (!wsPath) return { ok: false, configPath: '', error: 'No workspace path' };
      const kanbotsDir = path.join(wsPath, '.kanbots');
      const configPath = path.join(kanbotsDir, 'config.json');
      try {
        if (!fs.existsSync(kanbotsDir)) fs.mkdirSync(kanbotsDir, { recursive: true });
        let cfg: Record<string, unknown> = {};
        if (fs.existsSync(configPath)) {
          try { cfg = JSON.parse(fs.readFileSync(configPath, 'utf8')) as Record<string, unknown>; } catch { /* start fresh */ }
        }
        const existing = (cfg.tweaks as Record<string, unknown> | undefined) ?? {};
        const updatedTweaks: Record<string, unknown> = { ...existing };
        if (input.theme            !== undefined) updatedTweaks.theme      = input.theme;
        if (input.accentHue        !== undefined) updatedTweaks.accentHue  = input.accentHue;
        const existingLayout  = (existing.layout  as Record<string, unknown> | undefined) ?? {};
        const existingBudgets = (existing.budgets as Record<string, unknown> | undefined) ?? {};
        const existingNotifs  = (existing.notifications as Record<string, unknown> | undefined) ?? {};
        if (input.sidebarVisible   !== undefined) { updatedTweaks.layout = { ...existingLayout,  sidebar:      input.sidebarVisible      }; }
        if (input.decisionTrayVisible !== undefined) { updatedTweaks.layout = { ...(updatedTweaks.layout as Record<string, unknown> ?? existingLayout), decisionTray: input.decisionTrayVisible }; }
        if (input.perRun           !== undefined || input.perSession !== undefined) {
          updatedTweaks.budgets = {
            ...existingBudgets,
            ...(input.perRun    !== undefined ? { perRun:    input.perRun    || null } : {}),
            ...(input.perSession !== undefined ? { perSession: input.perSession || null } : {}),
          };
        }
        if (input.notifyAgentFinish !== undefined) { updatedTweaks.notifications = { ...existingNotifs, agentFinish: input.notifyAgentFinish }; }
        cfg.tweaks = updatedTweaks;
        fs.writeFileSync(configPath, JSON.stringify(cfg, null, 2), 'utf8');
        ctx.logger.info(`saveTweaks: saved to ${configPath}`);
        return { ok: true, configPath };
      } catch (err) {
        ctx.logger.error(`saveTweaks error: ${String(err)}`);
        return { ok: false, configPath, error: String(err) };
      }
    },
    tags: ['kanbots', 'tweaks']
  })

  // ── getSentrySettings ─────────────────────────────────────────────────────
  .function('getSentrySettings', {
    description: 'Read Sentry integration settings from .kanbots/config.json for a workspace.',
    input: {
      type: 'object',
      properties: { workspacePath: { type: 'string' } },
      required: ['workspacePath'],
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        enabled:           { type: 'boolean' },
        orgSlug:           { type: 'string' },
        projectSlug:       { type: 'string' },
        authToken:         { type: 'string' },
        environmentFilter: { type: 'string' },
        pollInterval:      { type: 'string' },
        lastSync:          { type: 'string' },
        ok:                { type: 'boolean' },
        error:             { type: 'string' }
      },
      required: ['enabled', 'orgSlug', 'projectSlug', 'authToken', 'environmentFilter', 'pollInterval', 'lastSync', 'ok']
    },
    handler: async (input, ctx) => {
      const wsPath = input.workspacePath as string;
      const defaults = { enabled: false, orgSlug: '', projectSlug: '', authToken: '', environmentFilter: 'production', pollInterval: 'Every 5 minutes', lastSync: 'never', ok: true };
      if (!wsPath) return defaults;
      const configPath = path.join(wsPath, '.kanbots', 'config.json');
      try {
        if (!fs.existsSync(configPath)) return defaults;
        const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8')) as Record<string, unknown>;
        const s = (cfg.sentryIntegration ?? {}) as Record<string, unknown>;
        return {
          ok: true,
          enabled:           typeof s.enabled           === 'boolean' ? s.enabled           : false,
          orgSlug:           typeof s.orgSlug           === 'string'  ? s.orgSlug           : '',
          projectSlug:       typeof s.projectSlug       === 'string'  ? s.projectSlug       : '',
          authToken:         typeof s.authToken         === 'string'  ? s.authToken         : '',
          environmentFilter: typeof s.environmentFilter === 'string'  ? s.environmentFilter : 'production',
          pollInterval:      typeof s.pollInterval      === 'string'  ? s.pollInterval      : 'Every 5 minutes',
          lastSync:          typeof s.lastSync          === 'string'  ? s.lastSync          : 'never',
        };
      } catch (err) {
        ctx.logger.error(`getSentrySettings error: ${String(err)}`);
        return { ...defaults, ok: false, error: String(err) };
      }
    },
    tags: ['kanbots', 'settings']
  })

  // ── saveSentrySettings ────────────────────────────────────────────────────
  .function('saveSentrySettings', {
    description: 'Save Sentry integration settings to .kanbots/config.json for a workspace.',
    input: {
      type: 'object',
      properties: {
        workspacePath:     { type: 'string' },
        enabled:           { type: 'boolean' },
        orgSlug:           { type: 'string' },
        projectSlug:       { type: 'string' },
        authToken:         { type: 'string' },
        environmentFilter: { type: 'string' },
        pollInterval:      { type: 'string' },
        lastSync:          { type: 'string' },
      },
      required: ['workspacePath'],
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: { ok: { type: 'boolean' }, error: { type: 'string' } },
      required: ['ok']
    },
    handler: async (input, ctx) => {
      const wsPath = input.workspacePath as string;
      if (!wsPath) return { ok: false, error: 'No workspace path' };
      const kanbotsDir = path.join(wsPath, '.kanbots');
      const configPath = path.join(kanbotsDir, 'config.json');
      try {
        if (!fs.existsSync(kanbotsDir)) fs.mkdirSync(kanbotsDir, { recursive: true });
        let cfg: Record<string, unknown> = {};
        if (fs.existsSync(configPath)) {
          try { cfg = JSON.parse(fs.readFileSync(configPath, 'utf8')) as Record<string, unknown>; } catch { /* start fresh */ }
        }
        const existing = (cfg.sentryIntegration ?? {}) as Record<string, unknown>;
        cfg.sentryIntegration = {
          ...existing,
          ...(input.enabled           !== undefined ? { enabled:           input.enabled           } : {}),
          ...(input.orgSlug           !== undefined ? { orgSlug:           input.orgSlug           } : {}),
          ...(input.projectSlug       !== undefined ? { projectSlug:       input.projectSlug       } : {}),
          ...(input.authToken         !== undefined ? { authToken:         input.authToken         } : {}),
          ...(input.environmentFilter !== undefined ? { environmentFilter: input.environmentFilter } : {}),
          ...(input.pollInterval      !== undefined ? { pollInterval:      input.pollInterval      } : {}),
          ...(input.lastSync          !== undefined ? { lastSync:          input.lastSync          } : {}),
        };
        fs.writeFileSync(configPath, JSON.stringify(cfg, null, 2), 'utf8');
        ctx.logger.info(`saveSentrySettings: saved to ${configPath}`);
        return { ok: true };
      } catch (err) {
        ctx.logger.error(`saveSentrySettings error: ${String(err)}`);
        return { ok: false, error: String(err) };
      }
    },
    tags: ['kanbots', 'settings']
  })

  // ── getCardTemplates ──────────────────────────────────────────────────────
  .function('getCardTemplates', {
    description: 'Read card templates from .kanbots/config.json for a workspace.',
    input: {
      type: 'object',
      properties: { workspacePath: { type: 'string' } },
      required: ['workspacePath'],
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        templates: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id:              { type: 'string' },
              name:            { type: 'string' },
              title:           { type: 'string' },
              body:            { type: 'string' },
              labels:          { type: 'string' },
              defaultProvider: { type: 'string' },
            },
            required: ['id', 'name', 'title', 'body', 'labels', 'defaultProvider']
          }
        },
        ok:    { type: 'boolean' },
        error: { type: 'string' }
      },
      required: ['templates', 'ok']
    },
    handler: async (input, ctx) => {
      const wsPath = input.workspacePath as string;
      if (!wsPath) return { templates: [], ok: false, error: 'No workspace path' };
      const configPath = path.join(wsPath, '.kanbots', 'config.json');
      try {
        if (!fs.existsSync(configPath)) return { templates: [], ok: true };
        const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8')) as Record<string, unknown>;
        const templates = Array.isArray(cfg.cardTemplates) ? cfg.cardTemplates : [];
        ctx.logger.info(`getCardTemplates: returning ${templates.length} templates`);
        return { templates, ok: true };
      } catch (err) {
        ctx.logger.error(`getCardTemplates error: ${String(err)}`);
        return { templates: [], ok: false, error: String(err) };
      }
    },
    tags: ['kanbots', 'cardtemplates']
  })

  // ── saveCardTemplates ─────────────────────────────────────────────────────
  .function('saveCardTemplates', {
    description: 'Save card templates to .kanbots/config.json for a workspace.',
    input: {
      type: 'object',
      properties: {
        workspacePath: { type: 'string' },
        templates: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id:              { type: 'string' },
              name:            { type: 'string' },
              title:           { type: 'string' },
              body:            { type: 'string' },
              labels:          { type: 'string' },
              defaultProvider: { type: 'string' },
            },
            required: ['id', 'name', 'title', 'body', 'labels', 'defaultProvider']
          }
        }
      },
      required: ['workspacePath', 'templates'],
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        ok:    { type: 'boolean' },
        error: { type: 'string' }
      },
      required: ['ok']
    },
    handler: async (input, ctx) => {
      const wsPath = input.workspacePath as string;
      if (!wsPath) return { ok: false, error: 'No workspace path' };
      const kanbotsDir = path.join(wsPath, '.kanbots');
      const configPath = path.join(kanbotsDir, 'config.json');
      try {
        if (!fs.existsSync(kanbotsDir)) fs.mkdirSync(kanbotsDir, { recursive: true });
        let cfg: Record<string, unknown> = {};
        if (fs.existsSync(configPath)) {
          try { cfg = JSON.parse(fs.readFileSync(configPath, 'utf8')) as Record<string, unknown>; } catch { /* start fresh */ }
        }
        cfg.cardTemplates = input.templates;
        fs.writeFileSync(configPath, JSON.stringify(cfg, null, 2), 'utf8');
        ctx.logger.info(`saveCardTemplates: saved ${(input.templates as unknown[]).length} templates`);
        return { ok: true };
      } catch (err) {
        ctx.logger.error(`saveCardTemplates error: ${String(err)}`);
        return { ok: false, error: String(err) };
      }
    },
    tags: ['kanbots', 'cardtemplates']
  })

  // ── getRepos ──────────────────────────────────────────────────────────────
  .function('getRepos', {
    description: 'Read the repos list from .kanbots/config.json. Auto-seeds with the current workspace and all previously opened workspaces.',
    input: {
      type: 'object',
      properties: { workspacePath: { type: 'string' } },
      required: ['workspacePath'],
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        repos: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name:         { type: 'string' },
              path:         { type: 'string' },
              isPrimary:    { type: 'boolean' },
              targetBranch: { type: 'string' },
            },
            required: ['name', 'path', 'isPrimary', 'targetBranch']
          }
        },
        ok:    { type: 'boolean' },
        error: { type: 'string' }
      },
      required: ['repos', 'ok']
    },
    handler: async (input, ctx) => {
      const wsPath = input.workspacePath as string;
      if (!wsPath) return { repos: [], ok: false, error: 'No workspace path' };
      const kanbotsDir = path.join(wsPath, '.kanbots');
      const configPath = path.join(kanbotsDir, 'config.json');

      // Read existing config
      let cfg: Record<string, unknown> = {};
      if (fs.existsSync(configPath)) {
        try { cfg = JSON.parse(fs.readFileSync(configPath, 'utf8')) as Record<string, unknown>; } catch { /* ignore */ }
      }

      interface RepoEntry { name: string; path: string; isPrimary: boolean; targetBranch: string; }

      let repos: RepoEntry[] = [];
      if (Array.isArray(cfg.repos)) {
        repos = cfg.repos as RepoEntry[];
      }

      // Auto-seed: ensure the current workspace is in the list as primary
      const hasCurrentWs = repos.some(r => r.path === wsPath);
      if (!hasCurrentWs) {
        // If no repos yet, add current workspace as primary
        const hasPrimary = repos.some(r => r.isPrimary);
        repos = [
          { name: path.basename(wsPath), path: wsPath, isPrimary: !hasPrimary, targetBranch: 'main' },
          ...repos,
        ];
      } else if (!repos.some(r => r.isPrimary)) {
        // Ensure at least one primary — give it to the current workspace entry
        repos = repos.map(r => r.path === wsPath ? { ...r, isPrimary: true } : r);
      }

      // Auto-seed: pull in any previously opened workspaces from global state
      const wsState = readWorkspaceState();
      for (const recentPath of wsState.recents) {
        if (!repos.some(r => r.path === recentPath)) {
          repos.push({ name: path.basename(recentPath), path: recentPath, isPrimary: false, targetBranch: 'main' });
        }
      }

      ctx.logger.info(`getRepos: returning ${repos.length} repos for ${wsPath}`);
      return { repos, ok: true };
    },
    tags: ['kanbots', 'repos']
  })

  // ── saveRepos ─────────────────────────────────────────────────────────────
  .function('saveRepos', {
    description: 'Save the repos list to .kanbots/config.json for a workspace.',
    input: {
      type: 'object',
      properties: {
        workspacePath: { type: 'string' },
        repos: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name:         { type: 'string' },
              path:         { type: 'string' },
              isPrimary:    { type: 'boolean' },
              targetBranch: { type: 'string' },
            },
            required: ['name', 'path', 'isPrimary', 'targetBranch']
          }
        }
      },
      required: ['workspacePath', 'repos'],
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        ok:         { type: 'boolean' },
        configPath: { type: 'string' },
        error:      { type: 'string' }
      },
      required: ['ok', 'configPath']
    },
    handler: async (input, ctx) => {
      const wsPath = input.workspacePath as string;
      if (!wsPath) return { ok: false, configPath: '', error: 'No workspace path' };
      const kanbotsDir = path.join(wsPath, '.kanbots');
      const configPath = path.join(kanbotsDir, 'config.json');
      try {
        if (!fs.existsSync(kanbotsDir)) fs.mkdirSync(kanbotsDir, { recursive: true });
        let cfg: Record<string, unknown> = {};
        if (fs.existsSync(configPath)) {
          try { cfg = JSON.parse(fs.readFileSync(configPath, 'utf8')) as Record<string, unknown>; } catch { /* start fresh */ }
        }
        cfg.repos = input.repos;
        fs.writeFileSync(configPath, JSON.stringify(cfg, null, 2), 'utf8');
        ctx.logger.info(`saveRepos: saved ${(input.repos as unknown[]).length} repos to ${configPath}`);
        return { ok: true, configPath };
      } catch (err) {
        ctx.logger.error(`saveRepos error: ${String(err)}`);
        return { ok: false, configPath, error: String(err) };
      }
    },
    tags: ['kanbots', 'repos']
  })

  // ── dispatchAgent ─────────────────────────────────────────────────────────
  //
  // Real agentic loop with tools:
  //   read_file   — read any file inside workspacePath
  //   write_file  — create/overwrite a file inside workspacePath
  //   list_dir    — list directory contents
  //   bash_exec   — run a shell command inside workspacePath (timeout 30 s)
  //
  // The loop runs until the model returns stop_reason='end_turn' (no tool call)
  // or hits MAX_AGENT_TURNS as a safety limit.
  // ─────────────────────────────────────────────────────────────────────────
  .function('dispatchAgent', {
    description: 'Dispatch an AI agent to work on an issue. Returns a runId immediately (non-blocking). Poll with pollAgentRun to stream results.',
    input: {
      type: 'object',
      properties: {
        workspacePath: { type: 'string' },
        issueNumber:   { type: 'number' },
        title:         { type: 'string' },
        body:          { type: 'string' }
      },
      required: ['workspacePath', 'issueNumber', 'title'],
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        runId:   { type: 'string' },
        started: { type: 'boolean' },
        error:   { type: 'string' }
      },
      required: ['runId', 'started']
    },
    handler: async (input, ctx) => {
      const workspacePath = input.workspacePath as string;
      const issueNumber   = input.issueNumber   as number;
      const title         = input.title         as string;
      const body          = (input.body         as string) || '';

      const runId = crypto.randomUUID();
      const run: RunState = {
        runId, issueNumber, workspacePath,
        status: 'running', lines: [], startedAt: Date.now(), elapsedMs: 0, costUsd: 0,
      };
      activeRuns.set(runId, run);

      const pushLine = (type: AgentLine['type'], content: string) => {
        run.lines.push({ type, content, timestamp: Date.now() });
        if (run.lines.length > MAX_RING_BUFFER) run.lines.shift();
        run.elapsedMs = Date.now() - run.startedAt;
      };

      // Immediately move issue to inProgress in the DB
      updateIssueStatusInDb(workspacePath, issueNumber, 'inProgress');

      // ── Tool definitions ────────────────────────────────────────────────
      const AGENT_TOOLS = [
        {
          name: 'read_file',
          description: 'Read the full contents of a file. Path must be relative to the workspace root or absolute.',
          parameters: {
            type: 'object',
            properties: {
              path: { type: 'string', description: 'File path (relative to workspace or absolute)' }
            },
            required: ['path']
          }
        },
        {
          name: 'write_file',
          description: 'Write (create or overwrite) a file with the given content. Creates parent directories if needed.',
          parameters: {
            type: 'object',
            properties: {
              path:    { type: 'string', description: 'File path (relative to workspace or absolute)' },
              content: { type: 'string', description: 'Full file content to write' }
            },
            required: ['path', 'content']
          }
        },
        {
          name: 'list_dir',
          description: 'List the contents of a directory.',
          parameters: {
            type: 'object',
            properties: {
              path: { type: 'string', description: 'Directory path (relative to workspace or absolute). Defaults to workspace root.' }
            },
            required: []
          }
        },
        {
          name: 'bash_exec',
          description: 'Run a bash command in the workspace directory. Timeout is 30 seconds. Use for running tests, installing packages, etc.',
          parameters: {
            type: 'object',
            properties: {
              command: { type: 'string', description: 'Shell command to execute' }
            },
            required: ['command']
          }
        },
      ];

      // ── Tool executor ───────────────────────────────────────────────────
      function resolvePath(p: string): string {
        if (path.isAbsolute(p)) return p;
        return path.join(workspacePath, p);
      }

      function executeTool(name: string, args: Record<string, string>): string {
        try {
          if (name === 'read_file') {
            const abs = resolvePath(args.path);
            if (!fs.existsSync(abs)) return `ERROR: file not found: ${args.path}`;
            const content = fs.readFileSync(abs, 'utf8');
            return `SUCCESS: read ${content.length} chars from ${args.path}\n---\n${content}`;
          }
          if (name === 'write_file') {
            const abs = resolvePath(args.path);
            fs.mkdirSync(path.dirname(abs), { recursive: true });
            fs.writeFileSync(abs, args.content, 'utf8');
            return `SUCCESS: wrote ${fs.statSync(abs).size} bytes to ${args.path}. File now exists on disk.`;
          }
          if (name === 'list_dir') {
            const dir = args.path ? resolvePath(args.path) : workspacePath;
            if (!fs.existsSync(dir)) return `ERROR: directory not found: ${args.path || '.'}`;
            const entries = fs.readdirSync(dir, { withFileTypes: true });
            const lines = entries.map(e => `${e.isDirectory() ? '[dir]' : '[file]'} ${e.name}`);
            return `SUCCESS: listed ${lines.length} entries in ${args.path || '.'}\n${lines.join('\n') || '(empty directory)'}`;
          }
          if (name === 'bash_exec') {
            const output = execSync(args.command, {
              cwd: workspacePath, timeout: 30_000,
              encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']
            });
            return `SUCCESS (exit 0): ${output.trim() || '(command produced no output)'}`;
          }
          return `ERROR: unknown tool "${name}"`;
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : String(err);
          const ex = err as Record<string, unknown>;
          const stdout = typeof ex.stdout === 'string' && ex.stdout ? `\nstdout: ${ex.stdout.trim()}` : '';
          const stderr = typeof ex.stderr === 'string' && ex.stderr ? `\nstderr: ${ex.stderr.trim()}` : '';
          return `ERROR: ${msg}${stdout}${stderr}`;
        }
      }

      // ── Agentic loop (fire-and-forget) ──────────────────────────────────
      const MAX_AGENT_TURNS = 20;

      (async () => {
        try {
          const llm = ctx.majk.ai.getDefaultLLM();
          ctx.logger.info(`dispatchAgent: using provider=${llm.provider} model=${llm.model}`);
          pushLine('status', `▶ Starting — provider: ${llm.provider}, model: ${llm.model}`);

          const systemPrompt = [
            'You are an AI software engineer with tools to read, write, and run code.',
            `Workspace root: ${workspacePath}`,
            '',
            'TOOL RULES (follow exactly):',
            '1. To create or update a file, ALWAYS use write_file. Pass the full file content.',
            '2. write_file automatically creates parent directories — do NOT run mkdir first.',
            '3. After each tool call you will receive a result starting with SUCCESS or ERROR.',
            '   SUCCESS means the operation completed. Move on to the next step immediately.',
            '   ERROR means something went wrong — try a different approach.',
            '4. Do NOT use bash_exec to create files or directories — use write_file.',
            '5. Use bash_exec only to run tests, linters, or commands that produce output.',
            '6. When all acceptance criteria are met, respond with a plain-text summary and stop calling tools.',
            '',
            'IMPORTANT: Do not repeat the same tool call more than once if it already returned SUCCESS.',
          ].join('\n');

          // Conversation history for multi-turn tool use
          type Msg = { role: 'user' | 'assistant'; content: string };
          const messages: Msg[] = [
            { role: 'user', content: `Task #${issueNumber}: ${title}\n\n${body}` }
          ];

          let turn = 0;
          while (turn < MAX_AGENT_TURNS) {
            turn++;
            if (run.status !== 'running') break;

            // Call the model
            const result = await llm.functionCall({
              messages,
              system: systemPrompt,
              maxTokens: 4096,
              functions: AGENT_TOOLS,
              functionCall: 'auto',
            });

            // Accumulate cost
            if (result.usage) {
              run.costUsd += (result.usage.inputTokens * 3 + result.usage.outputTokens * 15) / 1_000_000;
            }

            const fc = result.functionCall;

            if (fc) {
              // Model wants to call a tool
              pushLine('tool_use', `⚙ ${fc.name}(${JSON.stringify(fc.arguments)})`);
              ctx.logger.info(`dispatchAgent turn ${turn}: tool_use ${fc.name}`);

              const toolResult = executeTool(fc.name, fc.arguments as Record<string, string>);
              pushLine('tool_result', `↩ ${toolResult.slice(0, 500)}${toolResult.length > 500 ? '…' : ''}`);

              // Add this turn to conversation history so the model can continue
              // Include any text the model produced before the tool call
              const assistantText = result.content?.trim() || `[called ${fc.name}]`;
              messages.push({ role: 'assistant', content: assistantText });
              messages.push({
                role: 'user',
                content: `Tool result for ${fc.name}:\n${toolResult}\n\nContinue with the next step.`,
              });
            } else {
              // Model is done — no tool call means end_turn
              if (result.content) {
                pushLine('text', result.content);
              }
              break;
            }
          }

          if (turn >= MAX_AGENT_TURNS) {
            pushLine('status', `⚠ Reached ${MAX_AGENT_TURNS}-turn limit — stopping`);
          }

          run.status    = 'done';
          run.elapsedMs = Date.now() - run.startedAt;
          updateIssueStatusInDb(workspacePath, issueNumber, 'review');
          pushLine('status', `✓ Done — ${(run.elapsedMs / 1000).toFixed(1)}s | $${run.costUsd.toFixed(4)} | moved to REVIEW`);
          ctx.logger.info(`dispatchAgent: run ${runId} completed in ${turn} turn(s)`);
        } catch (err) {
          run.status    = 'error';
          run.errorMsg  = String(err);
          run.elapsedMs = Date.now() - run.startedAt;
          pushLine('error', `✖ Error: ${String(err)}`);
          ctx.logger.error(`dispatchAgent: run ${runId} error: ${String(err)}`);
        }
      })();

      ctx.logger.info(`dispatchAgent: started run ${runId} for issue #${issueNumber}`);
      return { runId, started: true };
    },
    tags: ['kanbots', 'agent']
  })

  // ── pollAgentRun ──────────────────────────────────────────────────────────
  .function('pollAgentRun', {
    description: 'Poll a running agent for new output lines since a cursor offset. Returns lines, updated cursor, done/error flags.',
    input: {
      type: 'object',
      properties: {
        runId:  { type: 'string' },
        cursor: { type: 'number' }
      },
      required: ['runId'],
      additionalProperties: false
    },
    output: {
      type: 'object',
      properties: {
        lines:     { type: 'array', items: { type: 'object' } },
        cursor:    { type: 'number' },
        done:      { type: 'boolean' },
        error:     { type: 'boolean' },
        errorMsg:  { type: 'string' },
        elapsedMs: { type: 'number' },
        costUsd:   { type: 'number' }
      },
      required: ['lines', 'cursor', 'done', 'error', 'elapsedMs', 'costUsd']
    },
    handler: async (input, _ctx) => {
      const runId  = input.runId  as string;
      const cursor = (input.cursor as number) || 0;

      const run = activeRuns.get(runId);
      if (!run) {
        return {
          lines: [],
          cursor,
          done: true,
          error: true,
          errorMsg: `No run found with id ${runId}`,
          elapsedMs: 0,
          costUsd: 0,
        };
      }

      const newLines = run.lines.slice(cursor);
      const newCursor = run.lines.length;

      return {
        lines:     newLines,
        cursor:    newCursor,
        done:      run.status === 'done',
        error:     run.status === 'error',
        errorMsg:  run.errorMsg,
        elapsedMs: run.status === 'running' ? Date.now() - run.startedAt : run.elapsedMs,
        costUsd:   run.costUsd,
      };
    },
    tags: ['kanbots', 'agent']
  })

  // ── screen ────────────────────────────────────────────────────────────────
  .screenReact({
    id: 'kanbots-board',
    name: 'KanBots Board',
    description: 'Embedded KanBots kanban board — dispatch AI agents to tasks directly from MAJK',
    route: '/plugin-screens/kanbots-board/board',
    pluginPath: '/index.html',
    pluginPathHash: '#/'
  })

  // ── top-bar menu ──────────────────────────────────────────────────────────
  .topBarMenu([
    {
      path: 'KanBots.Board',
      label: 'Board',
      icon: '🗂️',
      route: '/plugin-screens/kanbots-board/board',
      description: 'Open the KanBots kanban board'
    }
  ])

  // ── MCP server registration ───────────────────────────────────────────────
  .mcpServer([
    {
      id: 'kanbots-mcp',
      name: 'KanBots MCP Server',
      type: 'stdio',
      connectionConfig: {
        command: findMcpServerBinary(),
        args: [],
        env: {
          KANBOTS_TOOL_BRIDGE_URL:   process.env.KANBOTS_TOOL_BRIDGE_URL   ?? '',
          KANBOTS_TOOL_BRIDGE_TOKEN: process.env.KANBOTS_TOOL_BRIDGE_TOKEN ?? '',
        }
      }
    }
  ])

  // ── teammate instructions ─────────────────────────────────────────────────
  // DIAGNOSTIC: temporarily disabled to test host plugin-kit runtime compatibility
  /*
  .instructions(`You are a KanBots expert assistant embedded in MAJK. KanBots is a local-first kanban board that dispatches AI agents to work on tasks in parallel isolated git worktrees.

All AI tasks are routed through MAJK's built-in providers API (ctx.majk.ai). The MAJK AI bridge
(majk-claude shim) forwards agent LLM requests to whichever provider is configured in MAJK —
no separate Claude/Codex subscription or external provider credentials are required.

Your capabilities via the kanbots-mcp-server:
- listIssues / getIssue / createIssue / updateIssue / archiveIssue / splitIssue
- moveIssueStatus (backlog → todo → inProgress → review → done)
- dispatchAgent / stopAgentRun / listAgentRuns
- resolvePendingDecision / listPendingDecisions
- listLearnings / pinLearning / deleteLearning / updateLearning
- getPerformanceMetrics

Plugin functions available:
- getStatus       — check if KanBots is running + which MAJK provider/model is active
- getProviders    — list all MAJK AI providers registered via ctx.majk.ai providers API
- getBridgeInfo   — bridge port/token for debugging
- getIssues       — read open issues from the workspace DB
- createIssue / updateIssue / deleteIssue — manage issues directly from MAJK
- getWorktrees    — list git worktrees with branch & status
- getStats        — cost/run statistics

When helping users:
1. Use getStatus to verify KanBots is running and identify the active MAJK provider
2. Use getProviders to show all available MAJK AI providers
3. Use getBridgeInfo to check bridge port/token for debugging
4. listIssues to show the current board state
5. dispatchAgent to start an AI agent on a task
6. Guide users through creating issues → dispatching → reviewing results

The MAJK AI bridge:
- Runs on a random port on 127.0.0.1
- Config file: ~/.kanbots-majk-bridge.json
- CLI shim: majk-claude (registered in PATH via plugin bin/)
- KanBots must be configured to use 'majk-claude' as its AI provider command
- All LLM calls go through ctx.majk.ai providers API — no external provider keys needed`)
  */

  // ── lifecycle ─────────────────────────────────────────────────────────────
  .onReady(async (ctx: PluginContext, cleanup) => {
    ctx.logger.info('KanBots Board plugin starting up…');

    // Start the MAJK AI bridge server
    try {
      await startBridgeServer(ctx);
      ctx.logger.info('MAJK AI bridge server started successfully');
    } catch (err) {
      ctx.logger.error('Failed to start MAJK AI bridge server', { err });
      // Non-fatal: plugin continues without bridge (falls back to direct claude)
    }

    // Register cleanup to stop bridge when plugin stops
    cleanup(() => {
      ctx.logger.info('Stopping MAJK AI bridge server…');
      stopBridgeServer(ctx);
    });

    // Detect KanBots on startup (non-blocking – don't fail if not running yet)
    try {
      const detected = await detectKanbotsUrl();
      if (detected) {
        cachedKanbotsUrl = detected.url;
        ctx.logger.info(`KanBots found at ${detected.url} (${detected.source})`);
      } else {
        ctx.logger.info('KanBots not running yet – UI will show setup instructions');
      }
    } catch (err) {
      ctx.logger.warn('Error during KanBots detection', { err });
    }

    ctx.logger.info('KanBots Board plugin ready');
  })

  .build();

export = plugin;
