#!/usr/bin/env node
/**
 * majk-claude — MAJK AI Bridge CLI Shim
 *
 * This script mimics the `claude -p --output-format stream-json` interface
 * that KanBots uses to dispatch agents (see packages/dispatcher/src/adapters/claude-code.ts).
 *
 * Instead of calling the real Claude CLI, it:
 *   1. Reads the MAJK AI bridge config from ~/.kanbots-majk-bridge.json
 *   2. Reads the prompt from stdin
 *   3. POSTs to http://127.0.0.1:{port}/v1/chat with Bearer auth
 *   4. Streams the NDJSON response to stdout
 *
 * The response format exactly matches what KanBots' stream-parser.ts expects:
 *   {"type":"system","subtype":"init","session_id":"...","model":"..."}
 *   {"type":"assistant","message":{"content":[{"type":"text","text":"<chunk>"}]}}
 *   {"type":"result","is_error":false,"result":"...","duration_ms":N,...}
 *
 * Usage (KanBots calls this automatically when configured to use majk-claude):
 *   majk-claude -p --output-format stream-json --verbose --permission-mode bypassPermissions
 *
 * To configure KanBots to use this shim, open KanBots Settings → AI Provider
 * and set the Claude command to "majk-claude" (or the full path to this script).
 */

'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const BRIDGE_CONFIG_PATH = path.join(os.homedir(), '.kanbots-majk-bridge.json');
const CONNECT_TIMEOUT_MS = 5000;
const REQUEST_TIMEOUT_MS = 300000; // 5 minutes for long agent runs

// ─── argument parsing ────────────────────────────────────────────────────────

const args = process.argv.slice(2);

// Extract named flag values (--flag value or --flag=value)
function getFlag(name, defaultVal) {
  for (let i = 0; i < args.length; i++) {
    if (args[i] === name && i + 1 < args.length) return args[i + 1];
    if (args[i].startsWith(name + '=')) return args[i].slice(name.length + 1);
  }
  return defaultVal;
}

function hasFlag(name) {
  return args.includes(name);
}

// We accept but don't require these args (they were built by KanBots adapter)
const outputFormat = getFlag('--output-format', 'stream-json');
const model        = getFlag('--model', null);
const systemPrompt = getFlag('--append-system-prompt', null);
// --tools, --resume, --verbose, --permission-mode bypassPermissions etc. are ignored

// Verify format — we only support stream-json
if (outputFormat !== 'stream-json') {
  process.stderr.write(`majk-claude: unsupported --output-format '${outputFormat}' (only 'stream-json' is supported)\n`);
  process.exit(1);
}

// ─── read bridge config ───────────────────────────────────────────────────────

let bridgeConfig;
try {
  const raw = fs.readFileSync(BRIDGE_CONFIG_PATH, 'utf8');
  bridgeConfig = JSON.parse(raw);
  if (!bridgeConfig.port || !bridgeConfig.token) {
    throw new Error('Missing port or token in bridge config');
  }
} catch (err) {
  process.stderr.write(
    `majk-claude: could not read MAJK AI bridge config at ${BRIDGE_CONFIG_PATH}\n` +
    `  Make sure the KanBots Board plugin is running in MAJK.\n` +
    `  Error: ${err.message}\n`
  );
  process.exit(1);
}

// ─── read prompt from stdin ───────────────────────────────────────────────────

function readStdin() {
  return new Promise((resolve, reject) => {
    const chunks = [];
    process.stdin.on('data', (chunk) => chunks.push(chunk));
    process.stdin.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    process.stdin.on('error', reject);
  });
}

// ─── post to bridge ───────────────────────────────────────────────────────────

function postToBridge(port, token, payload) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(payload);
    const options = {
      hostname: '127.0.0.1',
      port,
      path: '/v1/chat',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body),
        'Authorization': `Bearer ${token}`,
      },
      timeout: CONNECT_TIMEOUT_MS,
    };

    const req = http.request(options, (res) => {
      if (res.statusCode === 401) {
        reject(new Error('Bridge auth failed: token mismatch (restart MAJK plugin)'));
        res.resume();
        return;
      }
      if (res.statusCode !== 200) {
        let errBody = '';
        res.on('data', (d) => { errBody += d; });
        res.on('end', () => {
          reject(new Error(`Bridge returned HTTP ${res.statusCode}: ${errBody.slice(0, 200)}`));
        });
        return;
      }

      // Stream NDJSON lines from bridge response → stdout
      let lineBuffer = '';
      res.setTimeout(REQUEST_TIMEOUT_MS);

      res.on('data', (chunk) => {
        lineBuffer += chunk.toString('utf8');
        const lines = lineBuffer.split('\n');
        lineBuffer = lines.pop() ?? ''; // keep incomplete line in buffer
        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed) {
            process.stdout.write(trimmed + '\n');
          }
        }
      });

      res.on('end', () => {
        // Flush any remaining buffer content
        if (lineBuffer.trim()) {
          process.stdout.write(lineBuffer.trim() + '\n');
        }
        resolve();
      });

      res.on('error', reject);
    });

    req.on('error', (err) => {
      if (err.code === 'ECONNREFUSED') {
        reject(new Error(
          `Could not connect to MAJK AI bridge on port ${port}.\n` +
          `  Is the KanBots Board plugin running in MAJK?\n` +
          `  Config file: ${BRIDGE_CONFIG_PATH}`
        ));
      } else {
        reject(err);
      }
    });

    req.on('timeout', () => {
      req.destroy(new Error(`Connection to bridge timed out after ${CONNECT_TIMEOUT_MS}ms`));
    });

    req.write(body);
    req.end();
  });
}

// ─── main ─────────────────────────────────────────────────────────────────────

async function main() {
  let prompt;
  try {
    prompt = await readStdin();
  } catch (err) {
    process.stderr.write(`majk-claude: failed to read stdin: ${err.message}\n`);
    process.exit(1);
  }

  if (!prompt.trim()) {
    process.stderr.write('majk-claude: empty prompt received from stdin\n');
    process.exit(1);
  }

  // Build the messages array
  const messages = [{ role: 'user', content: prompt.trim() }];

  const payload = { messages };
  if (model) payload.model = model;
  if (systemPrompt) payload.system = systemPrompt;

  try {
    await postToBridge(bridgeConfig.port, bridgeConfig.token, payload);
    process.exit(0);
  } catch (err) {
    process.stderr.write(`majk-claude: bridge error: ${err.message}\n`);
    // Emit a result event with the error so KanBots can display it
    const errEvent = {
      type: 'result',
      is_error: true,
      result: `MAJK AI bridge error: ${err.message}`,
      subtype: 'error',
      duration_ms: 0,
      total_cost_usd: 0,
      usage: { input_tokens: 0, output_tokens: 0 },
    };
    process.stdout.write(JSON.stringify(errEvent) + '\n');
    process.exit(1);
  }
}

main().catch((err) => {
  process.stderr.write(`majk-claude: unexpected error: ${err.message}\n`);
  process.exit(1);
});
