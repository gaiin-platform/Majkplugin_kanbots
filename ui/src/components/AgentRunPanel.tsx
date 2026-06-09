/**
 * AgentRunPanel — live streaming agent run panel.
 * Replaces the static "Agent Thread" placeholder in DetailPanel.
 *
 * Props:
 *   runId        — the active run ID returned by dispatchAgent
 *   issueTitle   — shown in panel header
 *   onApprove    — called when user clicks "Approve / Promote to Review"
 *   onRetry      — called when user clicks "Retry" after error
 *   onClose      — optional close handler
 */

import React, { useEffect, useRef, useCallback, useState } from 'react';
import type { AgentLine } from '../generated/types';
import { client } from '../generated/client';

// ─── colours (always dark panel, same as DetailPanel interior) ───────────────
const P = {
  bg:       '#161616',
  border:   '#2a2a2a',
  text:     '#d4d4d4',
  dim:      '#666',
  accent:   '#e8611a',
  accentBg: 'rgba(232,97,26,0.12)',
  green:    '#4caf50',
  greenBg:  'rgba(76,175,80,0.12)',
  red:      '#f44336',
  redBg:    'rgba(244,67,54,0.12)',
  yellow:   '#ffc107',
  mono:     '"JetBrains Mono", "Fira Code", "Consolas", monospace',
};

// ─── line colour helpers ──────────────────────────────────────────────────────
function lineColor(type: AgentLine['type']): string {
  switch (type) {
    case 'error':      return P.red;
    case 'status':     return P.accent;
    case 'tool_use':   return P.yellow;
    case 'tool_result':return '#64b5f6';
    default:           return P.text;
  }
}

function linePrefix(type: AgentLine['type']): string {
  switch (type) {
    case 'error':      return '✖ ';
    case 'status':     return '◈ ';
    case 'tool_use':   return '⚙ ';
    case 'tool_result':return '↩ ';
    default:           return '';
  }
}

// ─── ElapsedTimer — ticks every second while running ─────────────────────────
function ElapsedTimer({ startMs, frozen }: { startMs: number; frozen?: number }) {
  const [elapsed, setElapsed] = useState(frozen ?? 0);

  useEffect(() => {
    if (frozen !== undefined) { setElapsed(frozen); return; }
    const tick = () => setElapsed(Date.now() - startMs);
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [startMs, frozen]);

  const secs = Math.floor(elapsed / 1000);
  const mins = Math.floor(secs / 60);
  const s    = secs % 60;
  return <span>{mins > 0 ? `${mins}m ` : ''}{s}s</span>;
}

// ─── AgentRunPanel ────────────────────────────────────────────────────────────

export interface AgentRunPanelProps {
  runId: string;
  issueTitle?: string;
  onApprove?: () => void;
  onRetry?: () => void;
  onClose?: () => void;
  /** Called when agent finishes (done or error) — use to trigger a board refetch */
  onDone?: (success: boolean) => void;
}

export function AgentRunPanel({ runId, issueTitle, onApprove, onRetry, onClose, onDone }: AgentRunPanelProps) {
  const [lines,     setLines]     = useState<AgentLine[]>([]);
  const [cursor,    setCursor]    = useState(0);
  const [done,      setDone]      = useState(false);
  const [hasError,  setHasError]  = useState(false);
  const [errorMsg,  setErrorMsg]  = useState<string | undefined>();
  const [elapsedMs, setElapsedMs] = useState(0);
  const [costUsd,   setCostUsd]   = useState(0);
  const [startedAt] = useState(Date.now());

  const logRef   = useRef<HTMLDivElement>(null);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const cursorRef  = useRef(0);

  // keep cursorRef in sync
  useEffect(() => { cursorRef.current = cursor; }, [cursor]);

  // auto-scroll to bottom
  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [lines]);

  // polling loop
  const poll = useCallback(async () => {
    try {
      const result = await client.pollAgentRun({ runId, cursor: cursorRef.current });
      if (result.lines.length > 0) {
        setLines(prev => [...prev, ...result.lines]);
        setCursor(result.cursor);
      }
      setElapsedMs(result.elapsedMs);
      setCostUsd(result.costUsd);

      if (result.done || result.error) {
        setDone(result.done);
        setHasError(result.error);
        setErrorMsg(result.errorMsg);
        if (pollingRef.current) clearInterval(pollingRef.current);
        // Notify parent so it can refetch board data
        onDone?.(result.done && !result.error);
      }
    } catch (err) {
      // ignore transient fetch errors during polling
    }
  }, [runId]);

  useEffect(() => {
    poll(); // immediate first poll
    pollingRef.current = setInterval(poll, 800);
    return () => { if (pollingRef.current) clearInterval(pollingRef.current); };
  }, [poll]);

  // ── status badge ──────────────────────────────────────────────────────────
  const statusBadge = () => {
    if (hasError) return { label: 'ERROR', bg: P.redBg,   color: P.red   };
    if (done)     return { label: 'DONE',  bg: P.greenBg, color: P.green };
    return              { label: 'RUNNING', bg: P.accentBg, color: P.accent };
  };
  const badge = statusBadge();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>

      {/* ── header bar ── */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 8,
        justifyContent: 'space-between',
        padding: '6px 0',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {/* spinning ring when running */}
          {!done && !hasError && (
            <span style={{
              display: 'inline-block',
              width: 12, height: 12,
              borderRadius: '50%',
              border: `2px solid ${P.accent}`,
              borderTopColor: 'transparent',
              animation: 'kb-spin 0.7s linear infinite',
            }} />
          )}
          <span style={{ fontWeight: 600, fontSize: 13, color: P.text }}>
            Agent Thread
            {issueTitle && (
              <span style={{ color: P.dim, fontWeight: 400, marginLeft: 6, fontSize: 12 }}>
                — {issueTitle.length > 40 ? issueTitle.slice(0, 40) + '…' : issueTitle}
              </span>
            )}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {/* status badge */}
          <span style={{
            fontSize: 10, fontWeight: 700, letterSpacing: '0.05em',
            padding: '2px 7px', borderRadius: 4,
            background: badge.bg, color: badge.color,
          }}>
            {badge.label}
          </span>
          {/* elapsed */}
          <span style={{ fontSize: 11, color: P.dim, fontFamily: P.mono }}>
            <ElapsedTimer startMs={startedAt} frozen={done || hasError ? elapsedMs : undefined} />
          </span>
          {/* cost */}
          <span style={{ fontSize: 11, color: P.dim, fontFamily: P.mono }}>
            ${costUsd.toFixed(4)}
          </span>
          {/* close */}
          {onClose && (
            <button onClick={onClose} style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: P.dim, fontSize: 16, lineHeight: 1, padding: '0 2px',
            }} title="Close panel">×</button>
          )}
        </div>
      </div>

      {/* ── log box ── */}
      <div
        ref={logRef}
        style={{
          background: P.bg,
          border: `1px solid ${P.border}`,
          borderRadius: 6,
          padding: '10px 12px',
          minHeight: 160,
          maxHeight: 320,
          overflowY: 'auto',
          fontFamily: P.mono,
          fontSize: 12,
          lineHeight: '1.65',
          color: P.text,
        }}
      >
        {lines.length === 0 && !done && !hasError && (
          <span style={{ color: P.dim }}>Waiting for agent output…</span>
        )}
        {lines.map((line, i) => (
          <div key={i} style={{ color: lineColor(line.type), wordBreak: 'break-word' }}>
            {linePrefix(line.type)}{line.content}
          </div>
        ))}
        {done && !hasError && (
          <div style={{ color: P.green, marginTop: 4 }}>
            ✓ Agent completed — {(elapsedMs / 1000).toFixed(1)}s | ${costUsd.toFixed(4)}
          </div>
        )}
        {hasError && (
          <div style={{ color: P.red, marginTop: 4 }}>
            ✖ {errorMsg || 'Agent encountered an error'}
          </div>
        )}
      </div>

      {/* ── action buttons ── */}
      {(done || hasError) && (
        <div style={{ display: 'flex', gap: 8, paddingTop: 2 }}>
          {done && onApprove && (
            <button
              onClick={onApprove}
              style={{
                flex: 1,
                background: P.green, color: '#fff',
                border: 'none', borderRadius: 7,
                padding: '8px 0', fontSize: 13, fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              ✓ Approve &amp; Promote to Review
            </button>
          )}
          {hasError && onRetry && (
            <button
              onClick={onRetry}
              style={{
                flex: 1,
                background: P.accent, color: '#fff',
                border: 'none', borderRadius: 7,
                padding: '8px 0', fontSize: 13, fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              ↺ Retry
            </button>
          )}
        </div>
      )}
    </div>
  );
}
