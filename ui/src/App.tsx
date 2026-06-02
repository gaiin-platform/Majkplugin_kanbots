/**
 * KanBots Board Plugin — UI
 * Full KanBots-faithful layout with:
 *   - Left sidebar: Workspace / Worktrees / Activity / Chats
 *   - Top bar: breadcrumb, search, $cost, Autopilot, + New task
 *   - Filter bar: status pills, sort, issue count
 *   - Board: INBOX / TODO / IN PROGRESS / REVIEW / DONE columns with drag-and-drop
 *   - Right-side detail panel on card click
 *   - Dispatch button per card
 */

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import ReactDOM from 'react-dom';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable,
  useDraggable,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  useGetIssues,
  useSetWorkspace,
  useCreateIssue,
  useUpdateIssue,
  useDeleteIssue,
  useGetWorktrees,
  useGetActivity,
  useGetWorkspaceInfo,
  useGetStats,
} from './generated/hooks';

// ─── Design tokens (hex equivalents of real KanBots oklch tokens) ─────────────
const T = {
  bg:         '#111110',
  bgSidebar:  '#141312',
  bgCard:     '#1c1b1a',
  bgHov:      '#222120',
  bgInput:    '#1a1917',
  bgBadge:    '#2a2927',
  bgPanel:    '#191817',
  hair:       '#2e2c2a',
  hairSoft:   '#232120',
  ink:        '#f5f0eb',
  ink1:       '#ddd7d0',
  ink2:       '#a89f97',
  ink3:       '#6e6560',
  ink4:       '#46403c',
  accent:     '#c4703a',
  accentSoft: 'rgba(196,112,58,0.14)',
  accentLine: 'rgba(196,112,58,0.4)',
  accentInk:  '#2d1a0e',
  running:    '#c4703a',
  awaiting:   '#c4a83a',
  review:     '#3ac47a',
  failed:     '#c43a3a',
  queued:     '#3a7ac4',
  green:      '#3ac47a',
  amber:      '#c4a83a',
  red:        '#c43a3a',
  blue:       '#3a7ac4',
  purple:     '#7a5cc4',
  mono:       "'JetBrains Mono', 'SF Mono', ui-monospace, Menlo, monospace",
  sans:       "-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif",
} as const;

// ─── Column definitions ────────────────────────────────────────────────────────
const COLUMNS = [
  { id: 'inbox',      label: 'Inbox',       glyph: '#6e6560', glow: false, dotColor: '#6e6560' },
  { id: 'todo',       label: 'Todo',        glyph: '#3a7ac4', glow: false, dotColor: '#3a7ac4' },
  { id: 'inProgress', label: 'In Progress', glyph: '#c4703a', glow: true,  dotColor: '#c4703a' },
  { id: 'review',     label: 'Review',      glyph: '#3ac47a', glow: true,  dotColor: '#3ac47a' },
  { id: 'done',       label: 'Done',        glyph: '#46403c', glow: false, dotColor: '#46403c' },
] as const;
type ColId = typeof COLUMNS[number]['id'];

const STATUS_TO_COL: Record<string, ColId> = {
  inbox: 'inbox', backlog: 'todo', todo: 'todo',
  inProgress: 'inProgress', 'in-progress': 'inProgress',
  review: 'review', done: 'done', closed: 'done',
};

const TAG_MAP: Record<string, string> = {
  feature: 'FEAT', enhancement: 'FEAT', feat: 'FEAT',
  bug: 'BUG', fix: 'FIX', chore: 'CHORE', infra: 'INFRA',
  docs: 'DOCS', implementation: 'IMPL', impl: 'IMPL', autopilot: 'AUTOPILOT',
};

const TAG_COLOR: Record<string, { bg: string; fg: string; border: string }> = {
  FEAT:     { bg: 'rgba(58,122,196,0.15)',  fg: '#6aa8d8', border: 'rgba(58,122,196,0.3)'  },
  BUG:      { bg: 'rgba(196,58,58,0.15)',   fg: '#d47070', border: 'rgba(196,58,58,0.3)'   },
  FIX:      { bg: 'rgba(196,58,58,0.15)',   fg: '#d47070', border: 'rgba(196,58,58,0.3)'   },
  CHORE:    { bg: 'rgba(110,101,96,0.2)',   fg: '#a89f97', border: 'rgba(110,101,96,0.3)'  },
  IMPL:     { bg: 'rgba(196,112,58,0.15)',  fg: '#d4884a', border: 'rgba(196,112,58,0.3)'  },
  DOCS:     { bg: 'rgba(122,92,196,0.15)',  fg: '#9a7cd4', border: 'rgba(122,92,196,0.3)'  },
  INFRA:    { bg: 'rgba(58,196,122,0.15)',  fg: '#4ad484', border: 'rgba(58,196,122,0.3)'  },
  AUTOPILOT:{ bg: 'rgba(196,112,58,0.2)',   fg: '#c4703a', border: 'rgba(196,112,58,0.4)'  },
};

// ─── Types ─────────────────────────────────────────────────────────────────────
interface Issue {
  id: string;
  title: string;
  status: string;
  priority: string | null;
  issueType: string | null;
  body: string | null;
  createdAt: string;
  updatedAt: string;
}

// ─── Helpers ───────────────────────────────────────────────────────────────────
function tagLabel(t: string | null): string | null {
  return t ? (TAG_MAP[t.toLowerCase()] ?? null) : null;
}

function ageString(iso: string): string {
  const t = new Date(iso).getTime();
  if (!t || Number.isNaN(t)) return '';
  const sec = Math.max(1, Math.floor((Date.now() - t) / 1000));
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h`;
  const day = Math.floor(hr / 24);
  if (day < 30) return `${day}d`;
  return `${Math.floor(day / 30)}mo`;
}

// ─── Recent projects ──────────────────────────────────────────────────────────
const RECENTS_KEY = 'kanbots-recent-projects';
function loadRecents(): string[] {
  try { return JSON.parse(localStorage.getItem(RECENTS_KEY) || '[]'); } catch { return []; }
}
function saveRecent(p: string) {
  try {
    const list = [p, ...loadRecents().filter(x => x !== p)].slice(0, 5);
    localStorage.setItem(RECENTS_KEY, JSON.stringify(list));
  } catch { /* ignore */ }
}

// ─── Logo ─────────────────────────────────────────────────────────────────────
function KbLogo({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }}>
      <rect x="3"  y="3"  width="7" height="9" rx="1.5" stroke={T.accent} strokeWidth="1.8"/>
      <rect x="3"  y="14" width="7" height="7" rx="1.5" stroke={T.accent} strokeWidth="1.8"/>
      <rect x="13" y="3"  width="8" height="6" rx="1.5" stroke={T.accent} strokeWidth="1.8"/>
      <rect x="13" y="11" width="8" height="10" rx="1.5" fill={T.accent}/>
    </svg>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// WORKSPACE PICKER  — matches real KanBots desktop app UI
// ─────────────────────────────────────────────────────────────────────────────
const KB_ORANGE = '#e8611a';
const KB_BG     = '#161514';
const KB_CARD   = '#1e1d1c';
const KB_BORDER = '#2a2825';
const KB_INK    = '#f0ede8';
const KB_INK2   = '#8a8480';
const KB_INK3   = '#4a4440';

function WorkspacePicker({ onSelect }: { onSelect: (p: string) => void }) {
  const recents = loadRecents();
  const [opening, setOpening] = useState(false);
  const [hovBtn, setHovBtn] = useState(false);

  const handleOpenFolder = async () => {
    setOpening(true);
    try {
      // Call the backend openFolderDialog function via direct fetch
      // (hook may not be generated yet; client.request is private so use fetch)
      const apiUrl = (() => {
        const p = window.location.pathname;
        const m = p.match(/(\/plugins\/[^/]+\/[^/]+)\//);
        return m ? `${m[1]}/api/openFolderDialog` : `../api/openFolderDialog`;
      })();

      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      const data = json.data ?? json; // handle both wrapped and unwrapped
      if (!data.cancelled && data.path) {
        onSelect(data.path);
      }
    } catch (err) {
      console.error('openFolderDialog error:', err);
    } finally {
      setOpening(false);
    }
  };

  return (
    <div style={{
      width: '100%', height: '100vh',
      background: KB_BG,
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      fontFamily: T.sans, color: KB_INK,
      padding: '0 24px', overflow: 'auto',
    }}>
      {/* Logo + Title */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, marginBottom: 36 }}>
        {/* Orange rounded-square logo */}
        <div style={{
          width: 56, height: 56, borderRadius: 14,
          background: KB_ORANGE,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: `0 8px 32px ${KB_ORANGE}55`,
        }}>
          {/* KanBots logo SVG — white on orange */}
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
            <rect x="3"  y="3"  width="7" height="9"  rx="1.5" stroke="white" strokeWidth="1.8"/>
            <rect x="3"  y="14" width="7" height="7"  rx="1.5" stroke="white" strokeWidth="1.8"/>
            <rect x="13" y="3"  width="8" height="6"  rx="1.5" stroke="white" strokeWidth="1.8"/>
            <rect x="13" y="11" width="8" height="10" rx="1.5" fill="white"/>
          </svg>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 22, fontWeight: 700, color: KB_INK, letterSpacing: '-0.02em', marginBottom: 6 }}>
            kanbots
          </div>
          <div style={{ fontSize: 13.5, color: KB_INK2, letterSpacing: '-0.01em' }}>
            Pick a project folder to open its workspace.
          </div>
        </div>
      </div>

      {/* Open folder button */}
      <button
        onClick={handleOpenFolder}
        disabled={opening}
        onMouseEnter={() => setHovBtn(true)}
        onMouseLeave={() => setHovBtn(false)}
        style={{
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 9,
          height: 46, padding: '0 32px',
          background: opening ? '#c44e10' : (hovBtn ? '#f0701f' : KB_ORANGE),
          color: '#ffffff',
          border: 'none', borderRadius: 999,
          fontSize: 14.5, fontWeight: 600, letterSpacing: '-0.01em',
          cursor: opening ? 'default' : 'pointer',
          fontFamily: 'inherit',
          boxShadow: hovBtn && !opening ? `0 4px 20px ${KB_ORANGE}66` : 'none',
          transition: 'background 120ms ease, box-shadow 120ms ease',
          marginBottom: recents.length > 0 ? 36 : 0,
        }}
      >
        {opening ? (
          <>
            <span style={{
              width: 14, height: 14, borderRadius: '50%',
              border: '2px solid rgba(255,255,255,0.35)',
              borderTopColor: 'white',
              display: 'inline-block',
              animation: 'kb-spin 0.7s linear infinite',
            }}/>
            Opening…
          </>
        ) : (
          <>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
            </svg>
            Open folder…
          </>
        )}
      </button>

      {/* Recent workspaces */}
      {recents.length > 0 && (
        <div style={{ width: '100%', maxWidth: 420 }}>
          {/* Section label */}
          <div style={{
            fontSize: 10, fontWeight: 700, letterSpacing: '0.12em',
            textTransform: 'uppercase', color: KB_INK3,
            marginBottom: 10, paddingLeft: 2,
          }}>
            Recent
          </div>

          {/* Recent cards */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {recents.map(p => (
              <RecentCard key={p} path={p} onSelect={onSelect} />
            ))}
          </div>
        </div>
      )}

      {/* Cloud sign-in link */}
      <div style={{ marginTop: 40, fontSize: 12.5, color: KB_INK3, textAlign: 'center' }}>
        Want team sync?{' '}
        <span
          role="button"
          tabIndex={0}
          style={{ color: KB_ORANGE, cursor: 'pointer', textDecoration: 'none' }}
          onClick={() => window.open('https://kanbots.app', '_blank')}
          onKeyDown={e => e.key === 'Enter' && window.open('https://kanbots.app', '_blank')}
        >
          Sign in to Kanbots Cloud
        </span>
      </div>
    </div>
  );
}

function RecentCard({ path: p, onSelect }: { path: string; onSelect: (p: string) => void }) {
  const [hov, setHov] = useState(false);
  const name = p.split('/').pop() ?? p;
  return (
    <button
      onClick={() => onSelect(p)}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        display: 'flex', alignItems: 'center', gap: 12,
        width: '100%', padding: '10px 14px',
        background: hov ? '#252321' : KB_CARD,
        border: `1px solid ${hov ? '#3a3632' : KB_BORDER}`,
        borderRadius: 10, cursor: 'pointer', textAlign: 'left',
        color: KB_INK, fontFamily: 'inherit',
        transition: 'background 100ms ease, border-color 100ms ease',
      }}
    >
      {/* Folder icon */}
      <div style={{
        width: 34, height: 34, borderRadius: 8, flexShrink: 0,
        background: 'rgba(232,97,26,0.12)', border: '1px solid rgba(232,97,26,0.2)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={KB_ORANGE} strokeWidth="1.8">
          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
        </svg>
      </div>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{
          fontSize: 13.5, fontWeight: 600, color: KB_INK,
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          marginBottom: 2,
        }}>
          {name}
        </div>
        <div style={{
          fontSize: 11, color: KB_INK2, fontFamily: T.mono,
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        }}>
          {p}
        </div>
      </div>
      {/* Arrow */}
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={hov ? KB_INK2 : KB_INK3} strokeWidth="2.2" style={{ flexShrink: 0 }}>
        <path d="M9 18l6-6-6-6"/>
      </svg>
    </button>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// AGENT STATUS PILL helper
// ─────────────────────────────────────────────────────────────────────────────
function agentStatusForIssue(issue: Issue): 'idle' | 'running' | 'blocked' | 'queued' {
  const col = STATUS_TO_COL[issue.status] ?? 'todo';
  if (col === 'inProgress') return 'running';
  if (col === 'review')     return 'blocked';
  if (col === 'todo')       return 'queued';
  return 'idle';
}

function AgentPill({ status }: { status: ReturnType<typeof agentStatusForIssue> }) {
  if (status === 'idle') return null;
  const cfg = {
    running: { label: 'RUNNING',        bg: 'rgba(196,112,58,0.18)', fg: T.running, border: 'rgba(196,112,58,0.4)', dot: T.running },
    blocked: { label: 'WAITING ON YOU', bg: 'rgba(196,168,58,0.18)', fg: T.awaiting, border: 'rgba(196,168,58,0.4)', dot: T.awaiting },
    queued:  { label: 'QUEUED',         bg: 'rgba(58,122,196,0.18)', fg: T.queued,  border: 'rgba(58,122,196,0.4)',  dot: T.queued },
  }[status];
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 4,
      fontFamily: T.mono, fontSize: 9, fontWeight: 700, letterSpacing: '0.07em',
      padding: '2px 7px', borderRadius: 10,
      background: cfg.bg, color: cfg.fg, border: `1px solid ${cfg.border}`,
    }}>
      <span className={status === 'running' ? 'kb-pulse' : undefined} style={{
        width: 5, height: 5, borderRadius: '50%', background: cfg.dot, flexShrink: 0,
      }}/>
      {cfg.label}
    </span>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TASK CARD (draggable)
// ─────────────────────────────────────────────────────────────────────────────
function TaskCard({
  issue, selected, onSelect, onDispatch, onMove, onDelete, onEdit, isDragging = false,
}: {
  issue: Issue;
  selected?: boolean;
  onSelect: (id: string) => void;
  onDispatch: (id: string) => void;
  onMove: (id: string, col: ColId) => void;
  onDelete: (id: string) => void;
  onEdit: (i: Issue) => void;
  isDragging?: boolean;
}) {
  const [hov, setHov] = useState(false);
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const tag = tagLabel(issue.issueType);
  const tc = tag ? (TAG_COLOR[tag] ?? null) : null;
  const age = issue.createdAt ? ageString(issue.updatedAt || issue.createdAt) : '';
  const colId = STATUS_TO_COL[issue.status] ?? 'todo';
  const agentStatus = agentStatusForIssue(issue);

  const drag = useDraggable({ id: `card:${issue.id}` });

  useEffect(() => {
    if (!menu) return;
    const fn = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenu(false); };
    document.addEventListener('mousedown', fn);
    return () => document.removeEventListener('mousedown', fn);
  }, [menu]);

  const isSelected = selected;

  return (
    <div
      ref={drag.setNodeRef}
      {...drag.listeners}
      {...drag.attributes}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      onClick={e => { if (!(e.target as HTMLElement).closest('button')) onSelect(issue.id); }}
      style={{
        background: isSelected ? '#222120' : (hov ? T.bgHov : T.bgCard),
        border: `1px solid ${isSelected ? T.accentLine : (hov ? T.hair : T.hairSoft)}`,
        borderRadius: 10, padding: '11px 12px 10px',
        display: 'flex', flexDirection: 'column', gap: 7,
        cursor: 'pointer', position: 'relative', width: '100%',
        transition: '120ms ease', fontFamily: T.sans,
        boxShadow: isSelected ? `0 0 0 1px ${T.accentLine}` : undefined,
        opacity: isDragging ? 0.4 : 1,
        outline: 'none',
      }}
    >
      {/* Row 1: tag + id + priority + agent pill + menu */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
        {tag && tc && (
          <span style={{
            fontFamily: T.mono, fontSize: 9.5, fontWeight: 700, letterSpacing: '0.07em',
            padding: '2px 6px', borderRadius: 4,
            background: tc.bg, color: tc.fg, border: `1px solid ${tc.border}`,
          }}>{tag}</span>
        )}
        <span style={{ fontFamily: T.mono, fontSize: 10, color: T.ink3 }}>#{issue.id}</span>
        {issue.priority && (
          <span style={{ fontFamily: T.mono, fontSize: 9.5, fontWeight: 700, color: T.ink4, textTransform: 'uppercase' }}>
            {issue.priority.toUpperCase()}
          </span>
        )}
        <AgentPill status={agentStatus} />
        {/* Context menu */}
        <div ref={menuRef} style={{ marginLeft: 'auto', position: 'relative' }} onClick={e => e.stopPropagation()}>
          <button onClick={() => setMenu(o => !o)} style={{
            background: 'transparent', border: 'none', color: T.ink3,
            cursor: 'pointer', padding: '1px 6px', fontSize: 14, lineHeight: 1,
            borderRadius: 4, opacity: hov || menu ? 1 : 0, transition: 'opacity 100ms',
            fontFamily: 'inherit',
          }}>···</button>
          {menu && (
            <div style={{
              position: 'absolute', right: 0, top: 'calc(100% + 4px)',
              zIndex: 300, background: T.bgCard, border: `1px solid ${T.hair}`,
              borderRadius: 8, padding: '4px 0', minWidth: 160,
              boxShadow: '0 8px 30px rgba(0,0,0,0.55)',
            }}>
              <div style={{ padding: '3px 12px 4px', fontSize: 9.5, color: T.ink3, textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 700 }}>Move to</div>
              {COLUMNS.filter(c => c.id !== colId).map(c => (
                <button key={c.id} onClick={() => { onMove(issue.id, c.id); setMenu(false); }}
                  style={{ display: 'flex', alignItems: 'center', gap: 7, width: '100%', padding: '6px 12px', background: 'transparent', border: 'none', fontSize: 12, color: T.ink1, cursor: 'pointer', fontFamily: 'inherit' }}
                  onMouseEnter={e => (e.currentTarget.style.background = T.bgHov)}
                  onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                >
                  <span style={{ width: 7, height: 7, borderRadius: 2, background: c.dotColor, flexShrink: 0 }}/>
                  {c.label}
                </button>
              ))}
              <div style={{ height: 1, background: T.hairSoft, margin: '4px 0' }} />
              <button onClick={() => { onEdit(issue); setMenu(false); }}
                style={{ display: 'block', width: '100%', textAlign: 'left', padding: '6px 12px', background: 'transparent', border: 'none', fontSize: 12, color: T.ink1, cursor: 'pointer', fontFamily: 'inherit' }}
                onMouseEnter={e => (e.currentTarget.style.background = T.bgHov)}
                onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
              >Edit</button>
              <button onClick={() => { onDelete(issue.id); setMenu(false); }}
                style={{ display: 'block', width: '100%', textAlign: 'left', padding: '6px 12px', background: 'transparent', border: 'none', fontSize: 12, color: T.red, cursor: 'pointer', fontFamily: 'inherit' }}
                onMouseEnter={e => (e.currentTarget.style.background = 'rgba(196,58,58,0.1)')}
                onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
              >Delete</button>
            </div>
          )}
        </div>
      </div>

      {/* Title */}
      <div style={{ fontSize: 13.5, lineHeight: 1.35, fontWeight: 500, color: T.ink, letterSpacing: '-0.01em' }}>
        {issue.title}
      </div>

      {/* Body preview */}
      {issue.body && (
        <div style={{ fontSize: 11.5, color: T.ink3, lineHeight: 1.45, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' as const }}>
          {issue.body}
        </div>
      )}

      {/* Footer: age + Dispatch button */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
        {age && <span style={{ fontSize: 10, fontFamily: T.mono, color: T.ink4 }}>{age}</span>}
        <div style={{ flex: 1 }} />
        {/* Dispatch button — shows on hover */}
        <button
          onClick={e => { e.stopPropagation(); onDispatch(issue.id); }}
          style={{
            height: 22, padding: '0 9px', borderRadius: 5,
            background: hov ? T.accentSoft : 'transparent',
            border: `1px solid ${hov ? T.accentLine : 'transparent'}`,
            color: hov ? T.accent : 'transparent',
            fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
            transition: '120ms ease', flexShrink: 0,
          }}
        >Dispatch ▶</button>
      </div>
    </div>
  );
}

// Ghost card shown during drag
function DragGhost({ issue }: { issue: Issue }) {
  const tag = tagLabel(issue.issueType);
  const tc = tag ? (TAG_COLOR[tag] ?? null) : null;
  return (
    <div style={{
      background: T.bgCard, border: `1px solid ${T.hair}`,
      borderRadius: 10, padding: '11px 12px', width: 270,
      boxShadow: '0 16px 40px rgba(0,0,0,0.6)', opacity: 0.92,
      fontFamily: T.sans,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 7 }}>
        {tag && tc && (
          <span style={{ fontFamily: T.mono, fontSize: 9.5, fontWeight: 700, padding: '2px 6px', borderRadius: 4, background: tc.bg, color: tc.fg, border: `1px solid ${tc.border}` }}>{tag}</span>
        )}
        <span style={{ fontFamily: T.mono, fontSize: 10, color: T.ink3 }}>#{issue.id}</span>
      </div>
      <div style={{ fontSize: 13, fontWeight: 500, color: T.ink, letterSpacing: '-0.01em' }}>{issue.title}</div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TASK MODAL (create / edit) — matches real KanBots New Task UI
// ─────────────────────────────────────────────────────────────────────────────
function toBranchSlug(title: string): string {
  return title.toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 48)
    || 'new-task';
}

// ─── SECTION LABEL ─────────────────────────────────────────────────────────────
function SectionLabel({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
      <span style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.10em', color: T.ink3 }}>
        {children}
      </span>
      {right && <span style={{ fontSize: 10, color: T.ink4, letterSpacing: '0.01em' }}>{right}</span>}
    </div>
  );
}

// ─── PILL BUTTON ───────────────────────────────────────────────────────────────
function PillBtn({ label, selected, onClick }: { label: string; selected: boolean; onClick: () => void }) {
  const [hov, setHov] = useState(false);
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        height: 26, padding: '0 10px', borderRadius: 999,
        background: selected ? 'rgba(232,97,26,0.15)' : (hov ? T.bgHov : 'transparent'),
        border: `1px solid ${selected ? 'rgba(232,97,26,0.5)' : T.hair}`,
        color: selected ? KB_ORANGE : T.ink2,
        fontSize: 11.5, fontWeight: selected ? 600 : 400,
        cursor: 'pointer', fontFamily: 'inherit',
        transition: 'all 100ms ease',
      }}
    >
      {label}
    </button>
  );
}

// ─── START MODE CARD ───────────────────────────────────────────────────────────
function StartModeCard({
  selected, onClick, icon, title, desc,
}: { selected: boolean; onClick: () => void; icon: React.ReactNode; title: string; desc: string }) {
  const [hov, setHov] = useState(false);
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        flex: 1, padding: '11px 10px',
        background: selected ? 'rgba(232,97,26,0.07)' : (hov ? T.bgHov : T.bgInput),
        border: `1.5px solid ${selected ? KB_ORANGE : (hov ? T.hair : T.hairSoft)}`,
        borderRadius: 9, cursor: 'pointer', textAlign: 'left',
        display: 'flex', flexDirection: 'column', gap: 5,
        fontFamily: 'inherit', transition: 'all 100ms ease',
        outline: 'none',
      }}
    >
      <div style={{ fontSize: 17 }}>{icon}</div>
      <div style={{ fontSize: 12, fontWeight: 600, color: selected ? KB_ORANGE : T.ink1, letterSpacing: '-0.01em' }}>{title}</div>
      <div style={{ fontSize: 10.5, color: T.ink3, lineHeight: 1.45 }}>{desc}</div>
    </button>
  );
}

// ─── TASK MODAL ────────────────────────────────────────────────────────────────
function TaskModal({ initial, defaultStatus, onSave, onClose, workspacePath }: {
  initial?: Issue;
  defaultStatus: ColId;
  onSave: (d: Partial<Issue> & { title: string }) => Promise<void>;
  onClose: () => void;
  workspacePath: string;
}) {
  const isEdit = !!initial;

  // ── form state ──────────────────────────────────────────────────────────────
  const [title, setTitle]       = useState(initial?.title ?? '');
  const [body, setBody]         = useState(initial?.body ?? '');
  const [pri, setPri]           = useState(initial?.priority ?? 'p2');
  const [type, setType]         = useState(initial?.issueType ?? 'feature');
  const [template, setTemplate] = useState<string>(initial?.issueType ?? 'feature');
  const [startMode, setStartMode] = useState<'spec' | 'dispatch' | 'queue'>('spec');
  const [saving, setSaving]     = useState(false);
  const [previewMode, setPreviewMode] = useState(false);

  // auto-run checkboxes
  const [chkTypecheck, setChkTypecheck]   = useState(false);
  const [chkUnit, setChkUnit]             = useState(true);
  const [chkLint, setChkLint]             = useState(false);
  const [chkE2e, setChkE2e]               = useState(true);
  const [chkPreview, setChkPreview]       = useState(true);

  // branch name derived from title
  const branchSlug = useMemo(() => toBranchSlug(title), [title]);
  const branchName = `claude/${branchSlug}`;

  // workspace folder name
  const wsName = workspacePath ? workspacePath.split('/').pop() ?? workspacePath : '—';

  // type → tag display
  const typeToTag: Record<string, string> = {
    feature: 'FEAT', feat: 'FEAT', fix: 'FIX', bug: 'BUG',
    chore: 'CHORE', infra: 'INFRA', docs: 'DOCS',
  };
  const tagDisplay = typeToTag[type] ?? 'FEAT';

  // footer description
  const footerDesc: Record<typeof startMode, string> = {
    spec:     'Will create a worktree and run /spec — agent waits for approval.',
    dispatch: 'Will create a worktree and dispatch the agent immediately.',
    queue:    'Will sit in the Backlog — you start it manually.',
  };

  // create button label
  const createLabel = isEdit ? 'Save changes' : (
    startMode === 'spec'     ? 'Create & spec ⌘↵' :
    startMode === 'dispatch' ? 'Create & dispatch ⌘↵' :
                               'Add to backlog ⌘↵'
  );

  // map startMode → ColId for saving
  const startModeToStatus: Record<typeof startMode, ColId> = {
    spec:     'todo',
    dispatch: 'inProgress',
    queue:    'todo',
  };

  // sync template → type
  const TEMPLATES = [
    { id: 'bug',     label: '! Bug fix'  },
    { id: 'feature', label: '+ Feature'  },
    { id: 'chore',   label: '↔ Refactor' },
    { id: 'review',  label: '? Review'   },
    { id: 'spike',   label: '* Spike'    },
  ];

  const onTemplateSelect = (id: string) => {
    setTemplate(id);
    setType(id === 'review' || id === 'spike' ? 'chore' : id);
  };

  // keyboard shortcut ⌘↵
  const save = async () => {
    if (!title.trim() || saving) return;
    setSaving(true);
    const status = isEdit
      ? (STATUS_TO_COL[initial!.status] ?? defaultStatus)
      : startModeToStatus[startMode];
    try {
      await onSave({ title: title.trim(), body, status, priority: pri, issueType: type });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  // Keep a stable ref to save so the keydown handler always sees fresh state
  const saveRef = useRef(save);
  useEffect(() => { saveRef.current = save; });

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); saveRef.current(); }
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  // ── shared styles ───────────────────────────────────────────────────────────
  const S = {
    inp: {
      width: '100%', background: '#181715', border: `1px solid ${T.hair}`,
      color: T.ink, borderRadius: 7, padding: '8px 11px', fontSize: 13,
      outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' as const,
    },
    sel: {
      background: '#181715', border: `1px solid ${T.hair}`,
      color: T.ink2, borderRadius: 7, padding: '6px 10px', fontSize: 12,
      outline: 'none', fontFamily: 'inherit', cursor: 'pointer',
    },
    divider: { height: 1, background: T.hairSoft, margin: '16px 0' } as React.CSSProperties,
  };

  // ── TAG COLOR for preview card ──────────────────────────────────────────────
  const tagColor = TAG_COLOR[tagDisplay] ?? TAG_COLOR.FEAT;

  const modalContent = (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          position: 'fixed', inset: 0,
          zIndex: 9998,
          background: 'rgba(0,0,0,0.65)',
          backdropFilter: 'blur(3px)',
          animation: 'kb-scrim-in 150ms ease',
        }}
      />

      {/* Dialog */}
      <div style={{
        position: 'fixed',
        top: '50%', left: '50%',
        transform: 'translate(-50%, -50%)',
        zIndex: 9999,
        width: 'min(900px, calc(100vw - 24px))',
        maxHeight: '90vh',
        display: 'flex', flexDirection: 'column',
        background: '#171615',
        border: `1px solid #2e2c2a`,
        borderRadius: 12,
        boxShadow: '0 32px 80px rgba(0,0,0,0.75)',
        animation: 'kb-modal-in 150ms ease',
        overflow: 'hidden',
      }}>

        {/* ── HEADER ─────────────────────────────────────────────────────── */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '13px 18px 13px 16px',
          borderBottom: `1px solid ${T.hairSoft}`,
          flexShrink: 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <KbLogo size={14} />
            <span style={{ fontSize: 13, color: T.ink3, fontWeight: 400 }}>kanbots</span>
            <span style={{ fontSize: 13, color: T.ink4 }}>·</span>
            <span style={{ fontSize: 13, fontWeight: 600, color: T.ink1 }}>
              {isEdit ? 'Edit task' : 'New task'}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {!isEdit && (
              <span style={{ fontSize: 11, color: T.ink4, letterSpacing: '0.01em' }}>
                Press <kbd style={{ fontFamily: T.mono, fontSize: 10, color: T.ink3, background: T.bgBadge, border: `1px solid ${T.hair}`, borderRadius: 4, padding: '1px 5px' }}>⌘↵</kbd> to create
              </span>
            )}
            <button onClick={onClose} style={{
              width: 24, height: 24, borderRadius: 6,
              background: 'transparent', border: `1px solid transparent`,
              color: T.ink3, cursor: 'pointer', fontSize: 16, lineHeight: 1,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              transition: 'all 100ms ease',
            }}
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = T.bgHov; (e.currentTarget as HTMLButtonElement).style.borderColor = T.hair; }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'transparent'; (e.currentTarget as HTMLButtonElement).style.borderColor = 'transparent'; }}
            >×</button>
          </div>
        </div>

        {/* ── BODY (two-panel) ───────────────────────────────────────────── */}
        <div style={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden' }}>

          {/* LEFT PANEL — 65% */}
          <div style={{
            flex: '0 0 65%', width: '65%', overflowY: 'auto',
            padding: '18px 20px 0 20px',
            borderRight: `1px solid ${T.hairSoft}`,
            display: 'flex', flexDirection: 'column', gap: 0,
          }}>

            {/* 1 · TITLE */}
            <div style={{ marginBottom: 16 }}>
              <SectionLabel right="→ becomes branch + PR title">Title</SectionLabel>
              <input
                autoFocus
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="What is the task?"
                style={{ ...S.inp, fontSize: 14, fontWeight: 500 }}
              />
              <div style={{ marginTop: 5, display: 'flex', alignItems: 'center', gap: 5, fontSize: 11 }}>
                <span style={{ color: T.ink4 }}>branch will be</span>
                <span style={{ fontFamily: T.mono, color: KB_ORANGE, fontSize: 10.5 }}>{branchName}</span>
              </div>
            </div>

            {/* 2 · TEMPLATE */}
            {!isEdit && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ height: 1, background: T.hairSoft, marginBottom: 14 }} />
                <SectionLabel>Template</SectionLabel>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {TEMPLATES.map(t => (
                    <PillBtn key={t.id} label={t.label} selected={template === t.id} onClick={() => onTemplateSelect(t.id)} />
                  ))}
                </div>
              </div>
            )}

            {/* 3 · DESCRIPTION */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ height: 1, background: T.hairSoft, marginBottom: 14 }} />
              <SectionLabel>Description</SectionLabel>
              <div style={{ fontSize: 10.5, color: T.ink4, marginBottom: 6 }}>
                Markdown · use <code style={{ fontFamily: T.mono, color: T.ink3 }}>AC:</code> for acceptance criteria
              </div>
              {/* Toolbar */}
              <div style={{
                display: 'flex', alignItems: 'center', gap: 2,
                padding: '5px 8px',
                background: '#181715', border: `1px solid ${T.hair}`,
                borderBottom: 'none', borderRadius: '7px 7px 0 0',
              }}>
                {['B', 'I', '</>', 'H2', 'H3', '≡', '1.', '⌖', '⎙', 'Preview'].map(tool => (
                  <button key={tool} onClick={tool === 'Preview' ? () => setPreviewMode(p => !p) : undefined}
                    style={{
                      padding: '2px 6px', borderRadius: 4, border: 'none',
                      background: (tool === 'Preview' && previewMode) ? T.bgBadge : 'transparent',
                      color: (tool === 'Preview' && previewMode) ? T.ink1 : T.ink3,
                      fontSize: tool === 'Preview' ? 10 : 11, fontWeight: tool === 'B' ? 700 : (tool === 'I' ? 400 : 500),
                      fontStyle: tool === 'I' ? 'italic' : 'normal',
                      fontFamily: ['</>','H2','H3','≡','1.','⌖','⎙'].includes(tool) ? T.mono : 'inherit',
                      cursor: 'pointer', letterSpacing: tool === 'Preview' ? '0.04em' : 0,
                    }}
                  >{tool}</button>
                ))}
              </div>
              {previewMode ? (
                <div style={{
                  ...S.inp, padding: '10px 12px', minHeight: 110,
                  borderRadius: '0 0 7px 7px', lineHeight: 1.65,
                  fontSize: 12.5, color: body ? T.ink1 : T.ink4,
                  whiteSpace: 'pre-wrap',
                }}>
                  {body || '(no description)'}
                </div>
              ) : (
                <textarea
                  value={body}
                  onChange={e => setBody(e.target.value)}
                  rows={5}
                  placeholder={`What is the user-facing outcome?\nAC:\n- acceptance criteria here\n\nTip: paste an image (⌘V / Ctrl+V) to attach it.`}
                  style={{
                    ...S.inp, resize: 'vertical', lineHeight: 1.6,
                    borderRadius: '0 0 7px 7px', fontSize: 12.5, minHeight: 110,
                  }}
                />
              )}
            </div>

            {/* 4 · HOW SHOULD THIS START? */}
            {!isEdit && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ height: 1, background: T.hairSoft, marginBottom: 14 }} />
                <SectionLabel>How should this start?</SectionLabel>
                <div style={{ display: 'flex', gap: 8 }}>
                  <StartModeCard
                    selected={startMode === 'spec'}
                    onClick={() => setStartMode('spec')}
                    icon={<span style={{ color: KB_ORANGE }}>⚡</span>}
                    title="Spec first"
                    desc="Run /spec to refine acceptance criteria. Wait for my approval."
                  />
                  <StartModeCard
                    selected={startMode === 'dispatch'}
                    onClick={() => setStartMode('dispatch')}
                    icon={<span style={{ color: T.green }}>▶</span>}
                    title="Create & dispatch"
                    desc="Spawn the agent immediately on a fresh worktree."
                  />
                  <StartModeCard
                    selected={startMode === 'queue'}
                    onClick={() => setStartMode('queue')}
                    icon={<span style={{ color: T.blue }}>⏱</span>}
                    title="Queue for later"
                    desc="Sit in the Backlog. I'll start it manually."
                  />
                </div>
              </div>
            )}

            {/* 5 · AGENT */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ height: 1, background: T.hairSoft, marginBottom: 14 }} />
              <SectionLabel>Agent</SectionLabel>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: 120 }}>
                  <div style={{ fontSize: 10, color: T.ink4, marginBottom: 4, letterSpacing: '0.04em' }}>assignee</div>
                  <select style={{ ...S.sel, width: '100%' }}>
                    <option>claude auto</option>
                    <option>claude opus</option>
                    <option>claude sonnet</option>
                  </select>
                </div>
                <div style={{ flex: 1, minWidth: 120 }}>
                  <div style={{ fontSize: 10, color: T.ink4, marginBottom: 4, letterSpacing: '0.04em' }}>model</div>
                  <select style={{ ...S.sel, width: '100%' }}>
                    <option>auto</option>
                    <option>claude-3-7-sonnet</option>
                    <option>claude-opus-4</option>
                  </select>
                </div>
                <div style={{ flex: 1, minWidth: 100 }}>
                  <div style={{ fontSize: 10, color: T.ink4, marginBottom: 4, letterSpacing: '0.04em' }}>effort</div>
                  <select style={{ ...S.sel, width: '100%' }}>
                    <option>medium</option>
                    <option>low</option>
                    <option>high</option>
                  </select>
                </div>
              </div>
            </div>

            {/* 6 · AUTO-RUN ON EACH STEP */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ height: 1, background: T.hairSoft, marginBottom: 14 }} />
              <SectionLabel right="surface failures inline on the card">Auto-run on each step</SectionLabel>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                {([
                  { id: 'tc',  label: 'Typecheck', meta: 'pnpm typecheck · ~4s',              val: chkTypecheck, set: setChkTypecheck },
                  { id: 'ut',  label: 'Unit tests', meta: 'vitest · ~12s',                    val: chkUnit,      set: setChkUnit      },
                  { id: 'li',  label: 'Lint',        meta: 'eslint --cache · ~2s',             val: chkLint,      set: setChkLint      },
                  { id: 'e2e', label: 'End-to-end',  meta: 'playwright · only on review-ready', val: chkE2e,     set: setChkE2e       },
                  { id: 'pr',  label: 'Branch preview', meta: 'live URL on the card',          val: chkPreview,   set: setChkPreview   },
                ] as const).map(item => (
                  <label key={item.id} style={{
                    display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer',
                    padding: '5px 8px', borderRadius: 6,
                    background: item.val ? 'rgba(232,97,26,0.04)' : 'transparent',
                    border: `1px solid ${item.val ? 'rgba(232,97,26,0.2)' : 'transparent'}`,
                    transition: 'all 100ms ease',
                  }}>
                    <input
                      type="checkbox" checked={item.val}
                      onChange={e => item.set(e.target.checked)}
                      style={{ accentColor: KB_ORANGE, width: 13, height: 13, flexShrink: 0, cursor: 'pointer' }}
                    />
                    <span style={{ fontSize: 12, fontWeight: 500, color: item.val ? T.ink1 : T.ink2 }}>{item.label}</span>
                    <span style={{ fontSize: 10.5, color: T.ink4, fontFamily: T.mono, marginLeft: 2 }}>—</span>
                    <span style={{ fontSize: 10.5, color: T.ink4, fontFamily: T.mono }}>{item.meta}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* 7 · LABELS */}
            <div style={{ marginBottom: 20 }}>
              <div style={{ height: 1, background: T.hairSoft, marginBottom: 14 }} />
              <SectionLabel>Labels</SectionLabel>
              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                {/* TYPE */}
                <div>
                  <div style={{ fontSize: 9, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: T.ink4, marginBottom: 5 }}>Type</div>
                  <div style={{ display: 'flex', gap: 5 }}>
                    {(['feature', 'fix', 'chore', 'infra', 'docs'] as const).map(t => (
                      <PillBtn key={t} label={t} selected={type === t} onClick={() => setType(t)} />
                    ))}
                  </div>
                </div>
                {/* PRIORITY */}
                <div>
                  <div style={{ fontSize: 9, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: T.ink4, marginBottom: 5 }}>Priority</div>
                  <div style={{ display: 'flex', gap: 5 }}>
                    {(['p0', 'p1', 'p2', 'p3'] as const).map(p => (
                      <PillBtn key={p} label={p.toUpperCase()} selected={pri === p} onClick={() => setPri(p)} />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT PANEL — 35% live card preview */}
          <div style={{
            flex: '0 0 35%', width: '35%', padding: '18px 16px',
            background: '#131211',
            display: 'flex', flexDirection: 'column', gap: 10,
            overflowY: 'auto',
          }}>
            <SectionLabel>How it'll appear</SectionLabel>
            <div style={{
              fontSize: 9, fontWeight: 700, textTransform: 'uppercase',
              letterSpacing: '0.12em', color: T.ink4, marginBottom: 2,
            }}>
              {startMode === 'dispatch' ? 'In Progress' : startMode === 'spec' ? 'Todo' : 'Backlog'}
            </div>

            {/* Preview card */}
            <div style={{
              background: T.bgCard, border: `1px solid ${T.hair}`,
              borderRadius: 9, padding: '10px 12px',
              boxShadow: '0 2px 12px rgba(0,0,0,0.35)',
            }}>
              {/* Top row: tag + id + priority + status pill */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 7, flexWrap: 'wrap' }}>
                <span style={{
                  fontSize: 9, fontWeight: 700, letterSpacing: '0.06em',
                  padding: '2px 6px', borderRadius: 5,
                  background: tagColor.bg, color: tagColor.fg, border: `1px solid ${tagColor.border}`,
                }}>
                  {tagDisplay}
                </span>
                <span style={{ fontSize: 10, color: T.ink4, fontFamily: T.mono }}>#0</span>
                <span style={{ fontSize: 10, color: T.ink3 }}>
                  {pri.toUpperCase()}
                </span>
                {/* Agent status pill on preview */}
                <span style={{
                  fontSize: 9, fontWeight: 700, letterSpacing: '0.06em',
                  padding: '2px 7px', borderRadius: 10,
                  background: 'rgba(58,122,196,0.18)', color: T.blue, border: '1px solid rgba(58,122,196,0.4)',
                  fontFamily: T.mono,
                }}>
                  QUEUED
                </span>
              </div>
              {/* Title */}
              <div style={{
                fontSize: 12.5, fontWeight: 500, color: title ? T.ink1 : T.ink4,
                lineHeight: 1.45, marginBottom: 5,
                wordBreak: 'break-word',
              }}>
                {title || 'Task title will appear here…'}
              </div>
              {/* Branch */}
              <div style={{ fontSize: 10, fontFamily: T.mono, color: T.ink4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {branchName}
              </div>
              {/* Timestamp */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
                <span style={{ fontSize: 10, color: T.ink4 }}>just now</span>
              </div>
            </div>

            {/* Worktree note */}
            <div style={{ fontSize: 10.5, color: T.ink4, lineHeight: 1.55, marginTop: 2 }}>
              Branch <span style={{ fontFamily: T.mono, color: T.ink3 }}>{branchName}</span> off{' '}
              <span style={{ fontFamily: T.mono, color: T.ink3 }}>main</span> in{' '}
              <span style={{ fontFamily: T.mono, color: T.ink3 }}>.kanbots/worktrees/issue-0</span>
            </div>
          </div>
        </div>

        {/* ── FOOTER ─────────────────────────────────────────────────────── */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '12px 18px',
          borderTop: `1px solid ${T.hairSoft}`,
          flexShrink: 0,
          gap: 10,
          background: '#141312',
        }}>
          {/* Left: action description */}
          <div style={{ fontSize: 11, color: T.ink4, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {isEdit ? 'Editing task.' : footerDesc[startMode]}
          </div>

          {/* Center: workspace */}
          <div style={{ fontSize: 11, color: T.ink4, whiteSpace: 'nowrap', flexShrink: 0 }}>
            Will run in:{' '}
            <span style={{ color: T.ink3, fontFamily: T.mono, fontSize: 10.5 }}>{wsName}</span>
          </div>

          {/* Right: buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            <button onClick={onClose} style={{
              height: 32, padding: '0 14px', borderRadius: 7,
              background: 'transparent', color: T.ink2,
              border: `1px solid ${T.hair}`, fontSize: 12,
              cursor: 'pointer', fontFamily: 'inherit',
            }}>Cancel</button>

            {/* Split button: main action + dropdown arrow */}
            <div style={{ display: 'flex', borderRadius: 7, overflow: 'hidden' }}>
              <button
                onClick={save}
                disabled={!title.trim() || saving}
                style={{
                  height: 32, padding: '0 15px',
                  background: !title.trim() || saving ? '#6b3010' : KB_ORANGE,
                  color: !title.trim() || saving ? 'rgba(255,255,255,0.45)' : '#fff',
                  border: 'none', borderRight: `1px solid rgba(0,0,0,0.25)`,
                  fontSize: 12, fontWeight: 600,
                  cursor: !title.trim() || saving ? 'default' : 'pointer',
                  fontFamily: 'inherit', transition: 'background 120ms ease',
                }}
              >
                {saving ? 'Saving…' : createLabel}
              </button>
              <button style={{
                height: 32, width: 28,
                background: !title.trim() ? '#6b3010' : KB_ORANGE,
                color: !title.trim() ? 'rgba(255,255,255,0.35)' : '#fff',
                border: 'none', fontSize: 11,
                cursor: 'pointer', fontFamily: 'inherit',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                transition: 'background 120ms ease',
              }}>▾</button>
            </div>
          </div>
        </div>

      </div>
    </>
  );

  return ReactDOM.createPortal(modalContent, document.body);
}

// ─────────────────────────────────────────────────────────────────────────────
// DETAIL PANEL (right side)
// ─────────────────────────────────────────────────────────────────────────────
function DetailPanel({ issue, workspacePath, onClose, onEdit, onDispatch }: {
  issue: Issue;
  workspacePath: string;
  onClose: () => void;
  onEdit: (i: Issue) => void;
  onDispatch: (id: string) => void;
}) {
  const tag = tagLabel(issue.issueType);
  const tc = tag ? (TAG_COLOR[tag] ?? null) : null;
  const age = ageString(issue.updatedAt || issue.createdAt);
  const agentStatus = agentStatusForIssue(issue);

  const sectionHdr: React.CSSProperties = {
    fontSize: 9.5, fontWeight: 700, color: T.ink3, textTransform: 'uppercase', letterSpacing: '0.1em',
    padding: '10px 16px 5px', borderTop: `1px solid ${T.hairSoft}`, marginTop: 4,
  };

  return (
    <div style={{
      width: 340, flexShrink: 0,
      background: T.bgPanel, borderLeft: `1px solid ${T.hair}`,
      display: 'flex', flexDirection: 'column', overflowY: 'auto',
      fontFamily: T.sans, animation: 'kb-slide-in 180ms ease',
    }}>
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between',
        padding: '14px 16px 10px', borderBottom: `1px solid ${T.hair}`,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
          {tag && tc && (
            <span style={{
              fontFamily: T.mono, fontSize: 9.5, fontWeight: 700, letterSpacing: '0.07em',
              padding: '2px 7px', borderRadius: 4,
              background: tc.bg, color: tc.fg, border: `1px solid ${tc.border}`,
            }}>{tag}</span>
          )}
          <span style={{ fontFamily: T.mono, fontSize: 11, color: T.ink3 }}>#{issue.id}</span>
          {issue.priority && (
            <span style={{ fontFamily: T.mono, fontSize: 9.5, fontWeight: 700, color: T.ink4 }}>
              {issue.priority.toUpperCase()}
            </span>
          )}
        </div>
        <button onClick={onClose} style={{
          background: 'transparent', border: 'none', color: T.ink3, cursor: 'pointer',
          fontSize: 18, lineHeight: 1, padding: '0 2px', flexShrink: 0,
        }}>×</button>
      </div>

      {/* Title */}
      <div style={{ padding: '12px 16px 6px' }}>
        <div style={{ fontSize: 15, fontWeight: 700, color: T.ink, lineHeight: 1.3, letterSpacing: '-0.02em' }}>
          {issue.title}
        </div>
      </div>

      {/* Agent status */}
      {agentStatus !== 'idle' && (
        <div style={{ padding: '6px 16px' }}>
          <AgentPill status={agentStatus} />
        </div>
      )}

      {/* Action buttons */}
      <div style={{ display: 'flex', gap: 7, padding: '10px 16px 4px' }}>
        <button onClick={() => onDispatch(issue.id)} style={{
          flex: 1, height: 30, borderRadius: 7,
          background: T.accent, color: T.accentInk, border: 'none',
          fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5,
        }}>
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <polygon points="5 3 19 12 5 21 5 3"/>
          </svg>
          Dispatch
        </button>
        <button onClick={() => onEdit(issue)} style={{
          height: 30, padding: '0 12px', borderRadius: 7,
          background: T.bgInput, border: `1px solid ${T.hair}`,
          color: T.ink2, fontSize: 12, cursor: 'pointer', fontFamily: 'inherit',
        }}>Edit</button>
      </div>

      {/* Body */}
      <div style={sectionHdr}>Description</div>
      <div style={{ padding: '4px 16px 10px', fontSize: 12.5, color: issue.body ? T.ink2 : T.ink4, lineHeight: 1.6 }}>
        {issue.body || <em style={{ color: T.ink4 }}>No description</em>}
      </div>

      {/* Properties */}
      <div style={sectionHdr}>Properties</div>
      <div style={{ padding: '4px 16px 10px', display: 'flex', flexDirection: 'column', gap: 6 }}>
        {[
          { label: 'Status',   value: COLUMNS.find(c => c.id === (STATUS_TO_COL[issue.status] ?? 'todo'))?.label ?? issue.status },
          { label: 'Priority', value: issue.priority?.toUpperCase() ?? 'None' },
          { label: 'Type',     value: issue.issueType ?? 'None' },
          { label: 'Created',  value: issue.createdAt ? new Date(issue.createdAt).toLocaleString() : '—' },
          { label: 'Updated',  value: age ? `${age} ago` : '—' },
        ].map(({ label, value }) => (
          <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
            <span style={{ color: T.ink3, width: 60, flexShrink: 0 }}>{label}</span>
            <span style={{ color: T.ink2, fontFamily: ['Priority', 'Created', 'Updated'].includes(label) ? T.mono : 'inherit', fontSize: ['Created', 'Updated'].includes(label) ? 11 : 12 }}>
              {value}
            </span>
          </div>
        ))}
      </div>

      {/* Run thread area (placeholder for live agent output) */}
      <div style={sectionHdr}>Agent Thread</div>
      <div style={{
        margin: '4px 16px 16px',
        background: T.bgInput, border: `1px solid ${T.hairSoft}`,
        borderRadius: 8, padding: '10px 12px', minHeight: 80,
        fontSize: 11.5, fontFamily: T.mono, color: T.ink3, lineHeight: 1.7,
      }}>
        {agentStatus === 'running' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, color: T.running }}>
            <span className="kb-pulse" style={{ width: 7, height: 7, borderRadius: '50%', background: T.running, flexShrink: 0 }}/>
            <span>Agent running…</span>
          </div>
        )}
        {agentStatus === 'blocked' && (
          <div style={{ color: T.awaiting }}>⚠ Awaiting decision</div>
        )}
        {agentStatus === 'queued' && (
          <div style={{ color: T.queued }}>Queued — waiting to be dispatched</div>
        )}
        {agentStatus === 'idle' && (
          <div style={{ color: T.ink4 }}>No active agent run</div>
        )}
      </div>

      {/* Reply box */}
      <div style={{ padding: '0 16px 16px' }}>
        <div style={{ fontSize: 9.5, fontWeight: 700, color: T.ink3, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6 }}>Reply</div>
        <div style={{
          background: T.bgInput, border: `1px solid ${T.hair}`, borderRadius: 8,
          padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 8,
        }}>
          <textarea placeholder="Type a message or /spec /review /split…" rows={3} style={{
            background: 'transparent', border: 'none', outline: 'none',
            color: T.ink, fontSize: 12, fontFamily: T.sans, lineHeight: 1.5,
            resize: 'none', width: '100%', boxSizing: 'border-box',
          }}/>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button style={{
              height: 26, padding: '0 12px', borderRadius: 6,
              background: T.accent, color: T.accentInk, border: 'none',
              fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
            }}>Send</button>
          </div>
        </div>
        <div style={{ marginTop: 5, display: 'flex', gap: 5 }}>
          {['/spec', '/review', '/split'].map(cmd => (
            <button key={cmd} style={{
              padding: '2px 8px', borderRadius: 5,
              background: T.bgBadge, border: `1px solid ${T.hairSoft}`,
              color: T.ink3, fontSize: 10, fontFamily: T.mono, cursor: 'pointer',
            }}>{cmd}</button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// BOARD COLUMN (droppable)
// ─────────────────────────────────────────────────────────────────────────────
function BoardColumn({ col, issues, selectedId, onSelect, onDispatch, onMove, onDelete, onEdit, onAdd, dragActiveId }: {
  col: typeof COLUMNS[number];
  issues: Issue[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onDispatch: (id: string) => void;
  onMove: (id: string, c: ColId) => void;
  onDelete: (id: string) => void;
  onEdit: (i: Issue) => void;
  onAdd: () => void;
  dragActiveId: string | null;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `col:${col.id}` });
  const [hov, setHov] = useState(false);

  return (
    <div
      ref={setNodeRef}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        flex: '0 0 270px', minWidth: 0,
        display: 'flex', flexDirection: 'column',
        borderRight: `1px solid ${T.hairSoft}`,
        background: isOver ? 'rgba(196,112,58,0.04)' : 'transparent',
        transition: 'background 120ms',
        minHeight: 0,
      }}
    >
      {/* Column header */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 7,
        padding: '13px 12px 9px 14px',
        borderBottom: `1px solid ${T.hairSoft}`,
      }}>
        <span style={{
          width: 9, height: 9, borderRadius: 2.5, flexShrink: 0,
          background: col.dotColor,
          boxShadow: col.glow ? `0 0 7px ${col.dotColor}88` : undefined,
        }}/>
        <span style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: T.ink1, flex: 1 }}>
          {col.label}
        </span>
        <span style={{ fontSize: 11, color: T.ink4, fontFamily: T.mono, background: T.bgBadge, padding: '1px 7px', borderRadius: 999, border: `1px solid ${T.hairSoft}` }}>
          {issues.length}
        </span>
        <button onClick={onAdd} style={{
          width: 20, height: 20, borderRadius: 5, flexShrink: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: T.ink2, background: hov ? T.bgHov : 'transparent',
          border: 'none', cursor: 'pointer', fontSize: 16, lineHeight: 1,
          opacity: hov ? 1 : 0, transition: 'opacity 120ms',
        }}>+</button>
      </div>

      {/* Cards */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '8px 8px 16px 10px', display: 'flex', flexDirection: 'column', gap: 7 }}>
        {issues.length === 0 ? (
          <div style={{ padding: '10px 4px', color: T.ink4, fontSize: 12, textAlign: 'center' }}>—</div>
        ) : (
          issues.map(issue => (
            <TaskCard
              key={issue.id}
              issue={issue}
              selected={selectedId === issue.id}
              onSelect={onSelect}
              onDispatch={onDispatch}
              onMove={onMove}
              onDelete={onDelete}
              onEdit={onEdit}
              isDragging={dragActiveId === issue.id}
            />
          ))
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SIDEBAR USER DROPDOWN + PLACEHOLDER MODALS
// ─────────────────────────────────────────────────────────────────────────────

type WsAction = 'archive'|'stats'|'providers'|'cloud'|'houserules'|'reposcripts'|'repos'|'cardtemplates'|'settings';

/** Generic "coming soon" placeholder modal for sidebar actions */
function WsActionModal({ title, icon, onClose }: { title: string; icon: string; onClose: () => void }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  const content = (
    <>
      {/* Backdrop */}
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 9998, background: 'rgba(0,0,0,0.55)' }} />
      {/* Dialog */}
      <div style={{
        position: 'fixed', top: '50%', left: '50%',
        transform: 'translate(-50%,-50%)',
        zIndex: 9999, width: 480,
        background: '#1c1b1a', border: `1px solid ${T.hair}`,
        borderRadius: 14, boxShadow: '0 24px 64px rgba(0,0,0,0.7)',
        display: 'flex', flexDirection: 'column',
        animation: 'kb-modal-in 150ms ease',
        fontFamily: T.sans,
      }}>
        {/* Header */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10,
          padding: '16px 20px', borderBottom: `1px solid ${T.hairSoft}`,
        }}>
          <span style={{ fontSize: 20 }}>{icon}</span>
          <span style={{ fontSize: 15, fontWeight: 700, color: T.ink1, flex: 1 }}>{title}</span>
          <button onClick={onClose} style={{
            background: 'transparent', border: 'none', color: T.ink3,
            cursor: 'pointer', fontSize: 18, lineHeight: 1, padding: '2px 6px',
            borderRadius: 6,
          }}>✕</button>
        </div>
        {/* Body */}
        <div style={{ padding: '32px 24px', textAlign: 'center' }}>
          <div style={{ fontSize: 36, marginBottom: 14 }}>{icon}</div>
          <div style={{ fontSize: 15, fontWeight: 600, color: T.ink1, marginBottom: 8 }}>{title}</div>
          <div style={{ fontSize: 13, color: T.ink3, lineHeight: 1.6 }}>
            This panel is coming soon. Stay tuned for updates.
          </div>
        </div>
        {/* Footer */}
        <div style={{ padding: '12px 20px', borderTop: `1px solid ${T.hairSoft}`, display: 'flex', justifyContent: 'flex-end' }}>
          <button onClick={onClose} style={{
            height: 32, padding: '0 18px', borderRadius: 7,
            background: KB_ORANGE, color: '#fff',
            border: 'none', fontSize: 12, fontWeight: 600,
            cursor: 'pointer', fontFamily: 'inherit',
          }}>Close</button>
        </div>
      </div>
    </>
  );
  return ReactDOM.createPortal(content, document.body);
}

const SIDEBAR_MENU_ITEMS: { id: WsAction; icon: string; label: string; mono?: boolean; active?: boolean }[] = [
  { id: 'archive',       icon: '📦', label: 'Archive'        },
  { id: 'stats',         icon: '📊', label: 'Stats & cost'   },
  { id: 'providers',     icon: '⚡', label: 'Providers'      },
  { id: 'cloud',         icon: '☁️', label: 'Cloud'          },
  { id: 'houserules',    icon: '📜', label: 'House rules',    active: true },
  { id: 'reposcripts',   icon: '>_', label: 'Repo scripts',   mono: true },
  { id: 'repos',         icon: '📋', label: 'Repos'          },
  { id: 'cardtemplates', icon: '⊞',  label: 'Card templates' },
  { id: 'settings',      icon: '⚙️', label: 'Settings'       },
];

const WS_ACTION_META: Record<WsAction, { title: string; icon: string }> = {
  archive:       { title: 'Archive',          icon: '📦' },
  stats:         { title: 'Stats & cost',      icon: '📊' },
  providers:     { title: 'Providers',         icon: '⚡' },
  cloud:         { title: 'Cloud',             icon: '☁️' },
  houserules:    { title: 'House rules',       icon: '📜' },
  reposcripts:   { title: 'Repo scripts',      icon: '>_' },
  repos:         { title: 'Repos',             icon: '📋' },
  cardtemplates: { title: 'Card templates',    icon: '⊞'  },
  settings:      { title: 'Settings',          icon: '⚙️' },
};

function SidebarMenuItem({ item, onClick }: {
  item: typeof SIDEBAR_MENU_ITEMS[number];
  onClick: () => void;
}) {
  const [hov, setHov] = useState(false);
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        display: 'flex', alignItems: 'center', gap: 10,
        width: '100%', padding: '10px 16px',
        background: item.active ? '#2f2b24' : (hov ? '#2a2a2a' : 'transparent'),
        border: 'none',
        color: item.active ? KB_ORANGE : '#c8c4c0',
        fontSize: 13, cursor: 'pointer', fontFamily: 'inherit',
        textAlign: 'left',
        transition: 'background 80ms ease',
      }}
    >
      <span style={{
        fontSize: item.mono ? 11 : 14, width: 20, textAlign: 'center', flexShrink: 0,
        fontFamily: item.mono ? T.mono : 'inherit',
        color: item.active ? KB_ORANGE : '#6e6560',
      }}>{item.icon}</span>
      <span style={{ fontFamily: item.mono ? T.mono : 'inherit', fontSize: item.mono ? 12 : 13 }}>{item.label}</span>
      {item.active && (
        <span style={{ marginLeft: 'auto', width: 6, height: 6, borderRadius: '50%', background: KB_ORANGE, flexShrink: 0 }} />
      )}
    </button>
  );
}

function SidebarUserDropdown({ anchorRect, totalIssues, onClose, onAction }: {
  anchorRect: DOMRect;
  totalIssues: number;
  onClose: () => void;
  onAction: (id: WsAction) => void;
}) {
  const menuRef = useRef<HTMLDivElement>(null);

  // Measure rendered height to position upward correctly
  const [menuH, setMenuH] = useState(0);
  useEffect(() => {
    if (menuRef.current) setMenuH(menuRef.current.offsetHeight);
  });

  // Close on outside click
  useEffect(() => {
    const fn = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) onClose();
    };
    const t = setTimeout(() => document.addEventListener('mousedown', fn), 0);
    return () => { clearTimeout(t); document.removeEventListener('mousedown', fn); };
  }, [onClose]);

  // Close on Escape
  useEffect(() => {
    const fn = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, [onClose]);

  // Position: open upward from top of anchor card, left-aligned
  const top  = menuH > 0 ? anchorRect.top - menuH - 6 : anchorRect.top - 400;
  const left = anchorRect.left;

  const content = (
    <div
      ref={menuRef}
      style={{
        position: 'fixed',
        top,
        left,
        zIndex: 9999,
        minWidth: 260,
        width: anchorRect.width,
        background: '#1e1e1e',
        border: '1px solid #2a2a2a',
        borderRadius: 10,
        boxShadow: '0 -8px 40px rgba(0,0,0,0.7)',
        overflow: 'hidden',
        fontFamily: T.sans,
        animation: 'sb-menu-in 130ms ease',
      }}
    >
      {/* Menu items */}
      <div style={{ padding: '5px 0' }}>
        {SIDEBAR_MENU_ITEMS.map(item => (
          <SidebarMenuItem
            key={item.id}
            item={item}
            onClick={() => { onAction(item.id); onClose(); }}
          />
        ))}
      </div>

      {/* Divider */}
      <div style={{ height: 1, background: '#2a2a2a' }} />

      {/* Pinned bottom card (mirrors the sidebar card) */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10,
        padding: '10px 14px', cursor: 'pointer',
      }}
      onClick={onClose}
      onMouseEnter={e => (e.currentTarget.style.background = '#252525')}
      onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
      >
        <div style={{
          width: 28, height: 28, borderRadius: '50%', flexShrink: 0,
          background: '#c084fc',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 12, fontWeight: 700, color: '#fff',
        }}>Y</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#f0ede8', marginBottom: 2 }}>you</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: '#8a8480' }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#3ac47a', flexShrink: 0, display: 'inline-block' }} />
            0 runs · {totalIssues} issues
          </div>
        </div>
        <span style={{
          fontFamily: T.mono, fontSize: 10, color: '#6e6560',
          background: '#1a1a1a', border: '1px solid #444',
          borderRadius: 5, padding: '2px 6px', flexShrink: 0,
        }}>⌘K</span>
      </div>
    </div>
  );
  return ReactDOM.createPortal(content, document.body);
}

// ─────────────────────────────────────────────────────────────────────────────
// SIDEBAR
// ─────────────────────────────────────────────────────────────────────────────
function Sidebar({ workspacePath, onSwitchWorkspace, totalIssues }: {
  workspacePath: string;
  onSwitchWorkspace: () => void;
  totalIssues: number;
}) {
  const infoQ      = useGetWorkspaceInfo({ workspacePath });
  const worktreesQ = useGetWorktrees({ workspacePath });
  const activityQ  = useGetActivity({ workspacePath, limit: 15 });
  const [fileFilter, setFileFilter] = useState('');
  const [showUserMenu, setShowUserMenu]   = useState(false);
  const [activeAction, setActiveAction]   = useState<WsAction | null>(null);
  const [anchorRect, setAnchorRect]       = useState<DOMRect | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  const info      = infoQ.data as any;
  const worktrees = ((worktreesQ.data as any)?.worktrees ?? []) as any[];
  const events    = ((activityQ.data as any)?.events ?? []) as any[];
  const files     = (info?.files ?? []) as { name: string; isDir: boolean }[];
  const branch    = info?.branch ?? 'main';
  const projectName = workspacePath.split('/').pop() ?? workspacePath;

  const filteredFiles = files.filter((f: any) =>
    !fileFilter || f.name.toLowerCase().includes(fileFilter.toLowerCase())
  );

  const sectionHdr = (label: string, badge?: number, extra?: React.ReactNode) => (
    <div style={{
      display: 'flex', alignItems: 'center',
      padding: '7px 12px 4px',
      fontSize: 9.5, fontWeight: 700, color: T.ink3,
      textTransform: 'uppercase', letterSpacing: '0.1em',
    }}>
      <span style={{ color: T.ink4, marginRight: 4, fontSize: 8 }}>▸</span>
      <span style={{ flex: 1 }}>{label}</span>
      {badge !== undefined && (
        <span style={{ fontFamily: T.mono, fontSize: 9.5, background: T.bgBadge, padding: '1px 6px', borderRadius: 999, color: T.ink3 }}>{badge}</span>
      )}
      {extra}
    </div>
  );

  return (
    <div style={{
      width: 216, flexShrink: 0, background: T.bgSidebar,
      borderRight: `1px solid ${T.hair}`,
      display: 'flex', flexDirection: 'column',
      overflow: 'hidden',
      fontFamily: T.sans, fontSize: 12, color: T.ink2,
    }}>
      {/* ── Scrollable body ─────────────────────────────── */}
      <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden' }}>

      {/* Workspace header */}
      <div style={{ padding: '10px 8px 8px' }}>
        <button onClick={onSwitchWorkspace} style={{
          display: 'flex', alignItems: 'center', gap: 8, width: '100%', textAlign: 'left',
          background: 'rgba(196,112,58,0.08)', border: `1px solid ${T.accentLine}`,
          borderRadius: 8, padding: '7px 10px', cursor: 'pointer', color: T.ink, fontFamily: 'inherit',
        }}
        onMouseEnter={e => (e.currentTarget.style.background = T.accentSoft)}
        onMouseLeave={e => (e.currentTarget.style.background = 'rgba(196,112,58,0.08)')}
        >
          <KbLogo size={13} />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: T.ink, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{projectName}</div>
            <div style={{ fontSize: 10, fontFamily: T.mono, color: T.ink3 }}>{branch}</div>
          </div>
          <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke={T.ink4} strokeWidth="2.5" style={{ flexShrink: 0 }}>
            <path d="M6 9l6 6 6-6"/>
          </svg>
        </button>
      </div>

      <div style={{ height: 1, background: T.hairSoft }} />

      {/* WORKSPACE section */}
      {sectionHdr('Workspace')}
      <div style={{ padding: '2px 8px 4px' }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 6,
          background: T.bgInput, border: `1px solid ${T.hairSoft}`,
          borderRadius: 6, padding: '4px 8px', marginBottom: 4,
        }}>
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke={T.ink3} strokeWidth="2.5">
            <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
          </svg>
          <input value={fileFilter} onChange={e => setFileFilter(e.target.value)} placeholder="Filter files…"
            style={{ background: 'transparent', border: 'none', outline: 'none', color: T.ink, fontSize: 11, width: '100%', fontFamily: 'inherit' }} />
          {fileFilter && <button onClick={() => setFileFilter('')} style={{ background: 'transparent', border: 'none', color: T.ink3, cursor: 'pointer', padding: 0, fontSize: 11 }}>✕</button>}
        </div>
        {filteredFiles.slice(0, 18).map((f: any) => (
          <div key={f.name} style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '2px 2px', fontSize: 11, color: T.ink2 }}>
            <span style={{ color: T.ink4, fontSize: 10, width: 12, textAlign: 'center', flexShrink: 0 }}>{f.isDir ? '▸' : '·'}</span>
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>{f.name}</span>
          </div>
        ))}
      </div>

      <div style={{ height: 1, background: T.hairSoft, margin: '4px 0' }} />

      {/* WORKTREES */}
      {sectionHdr('Worktrees', worktrees.length)}
      <div style={{ padding: '2px 8px 8px', display: 'flex', flexDirection: 'column', gap: 3 }}>
        {worktrees.length === 0
          ? <div style={{ fontSize: 11, color: T.ink4, padding: '4px 4px' }}>No worktrees</div>
          : worktrees.map((wt: any, i: number) => (
            <div key={i} style={{
              background: i === 0 ? 'rgba(196,112,58,0.07)' : 'transparent',
              border: `1px solid ${i === 0 ? 'rgba(196,112,58,0.25)' : 'transparent'}`,
              borderRadius: 6, padding: '5px 8px',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <span style={{
                  width: 6, height: 6, borderRadius: '50%', flexShrink: 0,
                  background: wt.changes > 0 ? T.amber : T.green,
                }}/>
                <span style={{ fontFamily: T.mono, fontSize: 10.5, fontWeight: 700, color: T.ink, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>{wt.branch}</span>
                {wt.isMain && <span style={{ fontSize: 8.5, fontFamily: T.mono, fontWeight: 700, color: T.ink3, background: T.bgBadge, padding: '1px 5px', borderRadius: 3 }}>MAIN</span>}
              </div>
              <div style={{ fontFamily: T.mono, fontSize: 10, color: T.ink3, paddingLeft: 11, marginTop: 1 }}>
                {wt.changes > 0 ? (
                  <span style={{ color: T.amber }}>{wt.changes} changes</span>
                ) : (
                  <span>clean</span>
                )}
              </div>
            </div>
          ))}
      </div>

      <div style={{ height: 1, background: T.hairSoft, margin: '2px 0' }} />

      {/* ACTIVITY */}
      {sectionHdr('Activity', events.length)}
      <div style={{ padding: '2px 10px 8px', display: 'flex', flexDirection: 'column', gap: 1 }}>
        {events.length === 0
          ? <div style={{ fontSize: 11, color: T.ink4, padding: '3px 2px' }}>No recent activity</div>
          : events.map((ev: any) => (
            <div key={ev.id} style={{ display: 'flex', alignItems: 'baseline', gap: 5, padding: '2px 0' }}>
              <span style={{ fontSize: 10, color: ev.type === 'error' ? T.red : T.ink4, fontFamily: T.mono, flexShrink: 0 }}>{ev.type === 'error' ? '!' : '·'}</span>
              <span style={{ fontSize: 10, fontFamily: T.mono, color: T.ink4, flexShrink: 0 }}>#{ev.issueNumber}</span>
              <span style={{ fontSize: 11, color: T.ink2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>{ev.message || ev.type}</span>
              <span style={{ fontSize: 10, fontFamily: T.mono, color: T.ink4, flexShrink: 0 }}>{ageString(ev.createdAt)}</span>
            </div>
          ))}
      </div>

      <div style={{ height: 1, background: T.hairSoft, margin: '2px 0' }} />

      {/* CHATS */}
      {sectionHdr('Chats', undefined, (
        <button style={{ marginLeft: 'auto', background: 'transparent', border: 'none', color: T.ink3, cursor: 'pointer', fontSize: 14, lineHeight: 1, padding: '0 2px' }}>+</button>
      ))}
      <div style={{ padding: '3px 8px 8px' }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 6,
          background: T.bgInput, border: `1px solid ${T.hairSoft}`,
          borderRadius: 6, padding: '4px 8px',
        }}>
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke={T.ink3} strokeWidth="2.5">
            <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
          </svg>
          <input placeholder="Search chats…" style={{ background: 'transparent', border: 'none', outline: 'none', color: T.ink, fontSize: 11, width: '100%', fontFamily: 'inherit' }} />
        </div>
      </div>

      </div>{/* end scrollable body */}

      {/* ── Pinned user card ──────────────────────────────── */}
      <div style={{ flexShrink: 0, borderTop: '1px solid #333', padding: '8px 10px' }}>
        <div
          ref={cardRef}
          onClick={() => {
            if (cardRef.current) setAnchorRect(cardRef.current.getBoundingClientRect());
            setShowUserMenu(o => !o);
          }}
          style={{
            display: 'flex', alignItems: 'center', gap: 9,
            background: showUserMenu ? '#2e2e2e' : '#252525',
            border: `1.5px solid ${showUserMenu ? '#6ab4ff' : '#4a9eff'}`,
            borderRadius: 10,
            padding: '10px 12px',
            cursor: 'pointer',
          }}
          onMouseEnter={e => (e.currentTarget.style.background = '#2e2e2e')}
          onMouseLeave={e => (e.currentTarget.style.background = showUserMenu ? '#2e2e2e' : '#252525')}
        >
          {/* Avatar */}
          <div style={{
            width: 28, height: 28, borderRadius: '50%', flexShrink: 0,
            background: '#c084fc',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 13, fontWeight: 700, color: '#fff',
          }}>Y</div>

          {/* Name + stats */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#f0ede8', lineHeight: 1.2 }}>you</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: '#8a8480', marginTop: 2 }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#3ac47a', flexShrink: 0, display: 'inline-block' }} />
              0 runs · {totalIssues} issues
            </div>
          </div>

          {/* ⌘K badge + chevron */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
            <span style={{
              fontFamily: T.mono, fontSize: 11, color: '#8a8480',
              background: '#1a1a1a', border: '1px solid #444',
              borderRadius: 6, padding: '3px 8px',
            }}>⌘K</span>
            <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#8a8480" strokeWidth="2.5">
              <path d="M18 15l-6-6-6 6"/>
            </svg>
          </div>
        </div>
      </div>

      {/* Sidebar user dropdown (portalled) */}
      {showUserMenu && anchorRect && (
        <SidebarUserDropdown
          anchorRect={anchorRect}
          totalIssues={totalIssues}
          onClose={() => setShowUserMenu(false)}
          onAction={id => setActiveAction(id)}
        />
      )}

      {/* Action modals — rich implementations first, placeholder fallback */}
      {activeAction === 'stats' && (
        <StatsCostModal
          workspacePath={workspacePath}
          onClose={() => setActiveAction(null)}
        />
      )}
      {activeAction === 'providers' && (
        <ProvidersModal
          onClose={() => setActiveAction(null)}
        />
      )}
      {activeAction && activeAction !== 'stats' && activeAction !== 'providers' && (
        <WsActionModal
          title={WS_ACTION_META[activeAction].title}
          icon={WS_ACTION_META[activeAction].icon}
          onClose={() => setActiveAction(null)}
        />
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// STATS & COST MODAL
// ─────────────────────────────────────────────────────────────────────────────

function StatCard({ label, value, subtitle, accent }: {
  label: string; value: string; subtitle: string; accent?: boolean;
}) {
  return (
    <div style={{
      flex: 1,
      background: accent ? '#2a2218' : '#1e1e1e',
      borderRadius: 10,
      padding: '16px 18px',
      borderLeft: accent ? `3px solid ${KB_ORANGE}` : '3px solid transparent',
      display: 'flex', flexDirection: 'column', gap: 4,
      minWidth: 0,
    }}>
      <div style={{ fontSize: 10, fontWeight: 700, color: '#6e6560', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{label}</div>
      <div style={{ fontSize: 24, fontWeight: 800, color: '#f0ede8', fontFamily: T.mono, lineHeight: 1.1 }}>{value}</div>
      <div style={{ fontSize: 11, color: '#6e6560', fontFamily: T.mono }}>{subtitle}</div>
    </div>
  );
}

function SpendChart({ buckets }: { buckets: { date: string; cost: number; runs: number }[] }) {
  const maxCost = Math.max(...buckets.map(b => b.cost), 0.01);
  const maxRuns = Math.max(...buckets.map(b => b.runs), 1);
  // Use runs as proxy for bar height when all costs are $0
  const allZeroCost = buckets.every(b => b.cost === 0);
  const getValue = (b: typeof buckets[0]) => allZeroCost ? b.runs : b.cost;
  const maxVal = allZeroCost ? maxRuns : maxCost;

  return (
    <div style={{ background: '#1a1a1a', borderRadius: 8, padding: '16px 14px 10px', position: 'relative' }}>
      {/* Bars */}
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: 72 }}>
        {buckets.map((b, i) => {
          const ratio = maxVal > 0 ? getValue(b) / maxVal : 0;
          const barH  = Math.max(ratio * 60, ratio > 0 ? 4 : 1);
          const isToday = i === buckets.length - 1;
          return (
            <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: 68 }}>
              <div style={{
                width: '100%', height: barH,
                background: isToday ? KB_ORANGE : (ratio > 0 ? '#6e3c1a' : '#2a2420'),
                borderRadius: '2px 2px 0 0',
                transition: 'height 200ms ease',
              }} />
            </div>
          );
        })}
      </div>
      {/* X-axis labels */}
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }}>
        <span style={{ fontSize: 10, color: '#6e6560', fontFamily: T.mono }}>{buckets[0]?.date ?? ''}</span>
        <span style={{ fontSize: 10, color: '#6e6560', fontFamily: T.mono }}>today</span>
      </div>
    </div>
  );
}

function StatsCostModal({ workspacePath, onClose }: {
  workspacePath: string;
  onClose: () => void;
}) {
  const statsQ = useGetStats({ workspacePath });
  const stats  = statsQ.data;

  const fmt = (n: number) => `$${n.toFixed(2)}`;

  const buckets: { date: string; cost: number; runs: number }[] =
    (stats?.dailyBuckets as any) ?? [];
  const byProvider: { workspace: string; provider: string; cost: number; runs: number }[] =
    (stats?.byProvider as any) ?? [];

  const projectName = workspacePath.split('/').pop() ?? workspacePath;
  const dbPath = (stats as any)?.dbPath ?? `${workspacePath}/.kanbots/db.sqlite`;

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  const content = (
    <>
      {/* Backdrop */}
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 9998, background: 'rgba(0,0,0,0.6)' }} />

      {/* Dialog */}
      <div style={{
        position: 'fixed', top: '50%', left: '50%',
        transform: 'translate(-50%,-50%)',
        zIndex: 9999, width: 'min(800px, calc(100vw - 24px))',
        maxHeight: '90vh', display: 'flex', flexDirection: 'column',
        background: '#1c1b1a', border: `1px solid ${T.hair}`,
        borderRadius: 14, boxShadow: '0 24px 64px rgba(0,0,0,0.75)',
        fontFamily: T.sans, animation: 'kb-modal-in 150ms ease',
        overflow: 'hidden',
      }}>

        {/* HEADER */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10,
          padding: '14px 20px', borderBottom: `1px solid ${T.hairSoft}`,
          flexShrink: 0,
        }}>
          <KbLogo size={16} />
          <span style={{ fontSize: 11, color: T.ink3 }}>kanbots</span>
          <span style={{ fontSize: 11, color: T.hair }}>·</span>
          <span style={{ fontSize: 14, fontWeight: 700, color: T.ink1 }}>Stats &amp; cost</span>
          <div style={{ flex: 1 }} />
          {statsQ.loading && <span style={{ fontSize: 11, color: T.ink3 }}>Loading…</span>}
          <button onClick={onClose} style={{
            background: 'transparent', border: 'none', color: T.ink3,
            cursor: 'pointer', fontSize: 18, lineHeight: 1, padding: '2px 6px',
            borderRadius: 6, fontFamily: 'inherit',
          }}>✕</button>
        </div>

        {/* BODY — scrollable */}
        <div style={{ overflowY: 'auto', padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: 20 }}>

          {/* TOP STATS ROW */}
          <div style={{ display: 'flex', gap: 10 }}>
            <StatCard label="TODAY"       value={fmt(stats?.today      ?? 0)} subtitle="since midnight"                      accent />
            <StatCard label="LAST 7 DAYS" value={fmt(stats?.last7Days  ?? 0)} subtitle={`${stats?.runs7Days   ?? 0} runs`} />
            <StatCard label="LAST 14 DAYS"value={fmt(stats?.last14Days ?? 0)} subtitle={`${stats?.runs14Days  ?? 0} runs`} />
            <StatCard label="ALL TIME"    value={fmt(stats?.allTime    ?? 0)} subtitle={`${stats?.runsAllTime ?? 0} runs`} />
          </div>

          {/* CHART SECTION */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: T.ink1 }}>Spend over the last 14 days</span>
              <span style={{ fontSize: 11, color: '#6e6560', fontFamily: T.mono }}>max $0.00 on a single day</span>
            </div>
            <SpendChart buckets={buckets.length > 0 ? buckets : Array(14).fill({ date: '', cost: 0, runs: 0 })} />
          </div>

          {/* BY WORKSPACE × PROVIDER */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: T.ink1 }}>By workspace × provider</span>
              <span style={{ fontSize: 11, color: '#6e6560' }}>
                {byProvider.length === 0 ? 'no data' : `${byProvider.length} pair${byProvider.length !== 1 ? 's' : ''}`}
              </span>
            </div>

            {byProvider.length === 0 ? (
              <div style={{ padding: '14px 16px', background: '#252525', borderRadius: 8, fontSize: 12, color: T.ink3 }}>
                No agent runs yet. Dispatch your first agent to see data here.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {byProvider.map((row, i) => (
                  <div key={i} style={{
                    display: 'flex', alignItems: 'center', gap: 12,
                    background: '#252525', borderRadius: 6, padding: '10px 14px',
                  }}>
                    {/* Workspace name */}
                    <span style={{ fontSize: 12, color: T.ink1, flex: 1, fontFamily: T.mono, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {row.workspace}
                    </span>
                    {/* Provider badge */}
                    <span style={{
                      fontSize: 10, fontWeight: 700, fontFamily: T.mono,
                      background: '#3a2e10', color: '#d4a845',
                      border: '1px solid #5a4820', borderRadius: 5,
                      padding: '2px 7px', flexShrink: 0,
                    }}>{row.provider}</span>
                    {/* Cost */}
                    <span style={{ fontSize: 12, fontFamily: T.mono, color: T.ink1, flexShrink: 0, minWidth: 48, textAlign: 'right' }}>
                      {fmt(row.cost)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>{/* end body */}

        {/* FOOTER */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '12px 20px', borderTop: `1px solid ${T.hairSoft}`,
          flexShrink: 0, background: '#181716',
        }}>
          <span style={{ fontSize: 10.5, fontFamily: T.mono, color: '#6e6560', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
            {dbPath} · all data stays on this machine.
          </span>
          <button onClick={onClose} style={{
            height: 30, padding: '0 16px', borderRadius: 7,
            background: 'transparent', color: T.ink2,
            border: `1px solid ${T.hair}`, fontSize: 12,
            cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0, marginLeft: 16,
          }}>Close</button>
        </div>

      </div>
    </>
  );

  return ReactDOM.createPortal(content, document.body);
}

// ─────────────────────────────────────────────────────────────────────────────
// AI PROVIDERS MODAL
// ─────────────────────────────────────────────────────────────────────────────

interface ProviderDef {
  id: string;
  title: string;
  desc: string;
  authText?: string;
  authLinkText?: string;
  actionLabel?: string;
  configured?: boolean;
  configuredLabel?: string;
  extraField?: { label: string; placeholder: string; helper: string };
}

const PROVIDER_DEFS: ProviderDef[] = [
  {
    id: 'claude-code',
    title: 'Claude Code subscription',
    desc: 'Use your Claude Code account session. Best for agentic runs.',
    authText: 'Opens claude.com in your browser to complete OAuth.',
    authLinkText: 'Learn more',
    actionLabel: 'Sign in with Claude Code',
  },
  {
    id: 'codex',
    title: 'Codex CLI (OpenAI)',
    desc: "Run agent tasks through OpenAI's codex CLI. Requires 'codex' on PATH.",
    authText: "Spawns 'codex login' and opens auth.openai.com. You can also set OPENAI_API_KEY.",
    authLinkText: 'Learn more',
    actionLabel: 'Sign in with codex',
  },
  {
    id: 'gemini',
    title: 'Google Gemini CLI',
    desc: "Requires 'gemini' on PATH (install via 'npm i -g @google/gemini-cli').",
    authText: "Run 'gemini /login' in your terminal. You can also set GEMINI_API_KEY.",
    authLinkText: 'Learn more',
    actionLabel: 'Open sign-in instructions',
  },
  {
    id: 'amp',
    title: 'Sourcegraph Amp',
    desc: "Requires 'amp' on PATH (install via 'npm i -g @sourcegraph/amp').",
    authText: "Run 'amp /login'. You can also set AMP_API_KEY.",
    authLinkText: 'Learn more',
    actionLabel: 'Open sign-in instructions',
  },
  {
    id: 'cursor',
    title: 'Cursor Agent',
    desc: "Requires 'cursor-agent' on PATH (install via 'curl -fsSL https://app.cursor.com/install | bash').",
    authText: "Run 'cursor-agent login'. You can also set CURSOR_API_KEY.",
    authLinkText: 'Learn more',
    actionLabel: 'Open sign-in instructions',
  },
  {
    id: 'copilot',
    title: 'GitHub Copilot',
    desc: "Requires Node on PATH (dispatcher invokes via 'npx -y @github/copilot').",
    authText: "Run 'gh auth login' with a Copilot-enabled account. Sets up ~/.config/gh/hosts.yml.",
    authLinkText: 'Learn more',
    actionLabel: 'Open sign-in instructions',
  },
  {
    id: 'opencode',
    title: 'SST OpenCode',
    desc: "Requires 'opencode' on PATH (install via 'npm i -g opencode-ai').",
    authText: 'Run \'opencode auth\'. You can also set ANTHROPIC_API_KEY, OPENAI_API_KEY.',
    authLinkText: 'Learn more',
    actionLabel: 'Open sign-in instructions',
  },
  {
    id: 'droid',
    title: 'Factory Droid',
    desc: "Requires 'droid' on PATH (install via 'curl -fsSL https://app.factory.ai/cli | sh').",
    authText: "Run 'droid login'. You can also set FACTORY_API_KEY.",
    authLinkText: 'Learn more',
    actionLabel: 'Open sign-in instructions',
  },
  {
    id: 'ccr',
    title: 'Claude Code Router',
    desc: "Route Claude Code turns through alternate providers via CCR. Requires 'ccr' on PATH.",
    configured: true,
    configuredLabel: '✓ Claude Code Router configured.',
  },
  {
    id: 'qwen',
    title: 'Qwen Code',
    desc: "Requires 'qwen-code' on PATH (install via 'npm i -g @qwen-code/qwen-code').",
    authText: "Run 'qwen-code login'. You can also set DASHSCOPE_API_KEY or QWEN_API_KEY.",
    authLinkText: 'Learn more',
    actionLabel: 'Open sign-in instructions',
  },
  {
    id: 'acp',
    title: 'ACP (Agent Client Protocol)',
    desc: "Experimental transport for any agent that speaks Zed's Agent Client Protocol.",
    authText: 'ACP delegates to whichever agent is configured.',
    authLinkText: 'Learn more',
    actionLabel: 'Open sign-in instructions',
    extraField: {
      label: 'ACP command',
      placeholder: 'gemini --experimental-acp --yolo',
      helper: 'Run any ACP-compatible CLI (Gemini, Cursor, etc.) via Agent Client Protocol.',
    },
  },
];

function ProviderCard({ provider }: { provider: ProviderDef }) {
  const [enabled, setEnabled]   = useState(false);
  const [acpCmd,  setAcpCmd]    = useState('');

  const cardBorder = enabled ? `1px solid ${KB_ORANGE}33` : '1px solid #2a2a2a';

  return (
    <div style={{
      background: '#1e1e1e',
      border: cardBorder,
      borderRadius: 10,
      padding: '16px 18px',
      display: 'flex',
      flexDirection: 'column',
      gap: 10,
      transition: 'border-color 150ms',
    }}>
      {/* Row 1: title + configured badge */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: '#f0ede8', flex: 1 }}>
          {provider.title}
        </span>
        {provider.configured && (
          <span style={{
            fontSize: 10, fontWeight: 700,
            background: '#1a3a1a', color: '#4ade80',
            border: '1px solid #2a5a2a', borderRadius: 999,
            padding: '2px 9px', flexShrink: 0,
          }}>configured</span>
        )}
      </div>

      {/* Row 2: description */}
      <div style={{ fontSize: 12, color: '#8a8480', lineHeight: 1.5 }}>
        {provider.desc}
      </div>

      {/* If configured (CCR): show status line, no further controls */}
      {provider.configured ? (
        <div style={{ fontSize: 12, color: '#4ade80' }}>
          {provider.configuredLabel}
        </div>
      ) : (
        <>
          {/* Enabled checkbox */}
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', userSelect: 'none' }}>
            <div
              onClick={() => setEnabled(e => !e)}
              style={{
                width: 16, height: 16, borderRadius: 4, flexShrink: 0,
                background: enabled ? KB_ORANGE : 'transparent',
                border: `2px solid ${enabled ? KB_ORANGE : '#4a4440'}`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                transition: 'background 120ms, border-color 120ms',
                cursor: 'pointer',
              }}
            >
              {enabled && (
                <svg width="9" height="7" viewBox="0 0 9 7" fill="none">
                  <path d="M1 3.5L3.5 6L8 1" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              )}
            </div>
            <span style={{ fontSize: 12, color: '#c8c4c0' }}>Enabled</span>
          </label>

          {/* Auth instruction */}
          {provider.authText && (
            <div style={{ fontSize: 12, color: '#8a8480', lineHeight: 1.5 }}>
              {provider.authText}{' '}
              {provider.authLinkText && (
                <span style={{ color: KB_ORANGE, cursor: 'pointer' }}>{provider.authLinkText}</span>
              )}
            </div>
          )}

          {/* Action button */}
          {provider.actionLabel && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button style={{
                height: 30, padding: '0 14px', borderRadius: 7,
                background: KB_ORANGE, color: '#fff',
                border: 'none', fontSize: 12, fontWeight: 600,
                cursor: 'pointer', fontFamily: 'inherit',
                flexShrink: 0,
              }}>{provider.actionLabel}</button>
            </div>
          )}

          {/* Default model row */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 12, color: '#8a8480', flexShrink: 0 }}>Default model</span>
            <select style={{
              background: '#252423', border: '1px solid #3a3836',
              color: '#a89f97', borderRadius: 6, padding: '3px 8px',
              fontSize: 11.5, fontFamily: 'inherit', cursor: 'pointer', outline: 'none',
              flex: 1, maxWidth: 200,
            }}>
              <option value="">(none)</option>
            </select>
          </div>

          {/* Extra ACP command field */}
          {provider.extraField && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 2 }}>
              <label style={{ fontSize: 11, fontWeight: 700, color: '#8a8480', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                {provider.extraField.label}
              </label>
              <input
                value={acpCmd}
                onChange={e => setAcpCmd(e.target.value)}
                placeholder={provider.extraField.placeholder}
                style={{
                  background: '#252423', border: '1px solid #3a3836',
                  color: '#f0ede8', borderRadius: 6, padding: '6px 10px',
                  fontSize: 12, fontFamily: T.mono, outline: 'none', width: '100%',
                }}
              />
              <div style={{ fontSize: 11, color: '#6e6560' }}>{provider.extraField.helper}</div>
              <button style={{
                alignSelf: 'flex-start', height: 28, padding: '0 12px', borderRadius: 6,
                background: KB_ORANGE, color: '#fff',
                border: 'none', fontSize: 12, fontWeight: 600,
                cursor: 'pointer', fontFamily: 'inherit',
              }}>Save</button>
            </div>
          )}

          {/* Test + Save row */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, borderTop: '1px solid #2a2a2a', paddingTop: 10 }}>
            <button style={{
              height: 28, padding: '0 12px', borderRadius: 6,
              background: 'transparent', color: '#c8c4c0',
              border: '1px solid #3a3836', fontSize: 11.5,
              cursor: 'pointer', fontFamily: 'inherit',
            }}>Test connection</button>
            <button style={{
              height: 28, padding: '0 14px', borderRadius: 6,
              background: KB_ORANGE, color: '#fff',
              border: 'none', fontSize: 11.5, fontWeight: 600,
              cursor: 'pointer', fontFamily: 'inherit',
            }}>Save</button>
          </div>
        </>
      )}
    </div>
  );
}

function ProvidersModal({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  const content = (
    <>
      {/* Backdrop */}
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 9998, background: 'rgba(0,0,0,0.6)' }} />

      {/* Dialog */}
      <div style={{
        position: 'fixed', top: '50%', left: '50%',
        transform: 'translate(-50%,-50%)',
        zIndex: 9999,
        width: 'min(800px, calc(100vw - 24px))',
        height: 'min(88vh, 820px)',
        display: 'flex', flexDirection: 'column',
        background: '#1c1b1a', border: `1px solid ${T.hair}`,
        borderRadius: 14, boxShadow: '0 24px 64px rgba(0,0,0,0.75)',
        fontFamily: T.sans, animation: 'kb-modal-in 150ms ease',
        overflow: 'hidden',
      }}>

        {/* HEADER */}
        <div style={{
          display: 'flex', alignItems: 'center',
          padding: '16px 22px', borderBottom: `1px solid ${T.hairSoft}`,
          flexShrink: 0,
        }}>
          <span style={{ fontSize: 15, fontWeight: 700, color: T.ink1, flex: 1 }}>AI providers</span>
          <button onClick={onClose} style={{
            background: 'transparent', border: 'none', color: T.ink3,
            cursor: 'pointer', fontSize: 18, lineHeight: 1, padding: '2px 6px',
            borderRadius: 6, fontFamily: 'inherit',
          }}>✕</button>
        </div>

        {/* SCROLLABLE BODY */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: 16 }}>

          {/* DEFAULTS section */}
          <div>
            <div style={{
              fontSize: 10, fontWeight: 700, color: '#6e6560',
              textTransform: 'uppercase', letterSpacing: '0.1em',
              marginBottom: 10,
            }}>DEFAULTS</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ fontSize: 13, color: '#c8c4c0', flexShrink: 0 }}>Default provider</span>
              <select style={{
                background: '#252423', border: '1px solid #3a3836',
                color: '#a89f97', borderRadius: 6, padding: '5px 10px',
                fontSize: 12, fontFamily: 'inherit', cursor: 'pointer', outline: 'none',
                minWidth: 160,
              }}>
                <option value="">(none)</option>
                {PROVIDER_DEFS.map(p => (
                  <option key={p.id} value={p.id}>{p.title}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Divider */}
          <div style={{ height: 1, background: '#2a2a2a' }} />

          {/* Provider cards */}
          {PROVIDER_DEFS.map(provider => (
            <ProviderCard key={provider.id} provider={provider} />
          ))}

        </div>

        {/* FOOTER */}
        <div style={{
          flexShrink: 0, padding: '12px 22px',
          borderTop: `1px solid ${T.hairSoft}`,
          background: '#181716',
          display: 'flex', justifyContent: 'flex-start',
        }}>
          <button onClick={onClose} style={{
            height: 30, padding: '0 16px', borderRadius: 7,
            background: 'transparent', color: T.ink2,
            border: `1px solid ${T.hair}`, fontSize: 12,
            cursor: 'pointer', fontFamily: 'inherit',
          }}>Close</button>
        </div>

      </div>
    </>
  );

  return ReactDOM.createPortal(content, document.body);
}

// ─────────────────────────────────────────────────────────────────────────────
// AUTOPILOT MODAL
// ─────────────────────────────────────────────────────────────────────────────

const AP_PERSONAS = [
  { id: 'pm',   icon: '🎯', title: 'Product Manager',      desc: 'User value, prioritization, market fit' },
  { id: 'eng',  icon: '🏗️', title: 'Senior Engineer',      desc: 'Architecture, dev experience, tech debt' },
  { id: 'ux',   icon: '🎨', title: 'UX Designer',          desc: 'Flows, polish, accessibility' },
  { id: 'grow', icon: '📈', title: 'Growth Lead',           desc: 'Activation, retention, virality' },
  { id: 'rel',  icon: '🛡️', title: 'Reliability Engineer', desc: 'Robustness, observability, security' },
] as const;
type PersonaId = typeof AP_PERSONAS[number]['id'];

function PersonaCard({
  persona, selected, onClick,
}: {
  persona: typeof AP_PERSONAS[number];
  selected: boolean;
  onClick: () => void;
}) {
  const [hov, setHov] = useState(false);
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        display: 'flex', flexDirection: 'column', gap: 6,
        padding: '12px 14px',
        background: selected ? 'rgba(232,97,26,0.08)' : (hov ? '#252321' : '#252321'),
        border: `1.5px solid ${selected ? KB_ORANGE : (hov ? '#3d3a37' : '#333130')}`,
        borderRadius: 9, cursor: 'pointer', textAlign: 'left',
        fontFamily: 'inherit', transition: 'border-color 120ms, background 120ms',
        outline: 'none',
      }}
    >
      <div style={{ fontSize: 22, lineHeight: 1 }}>{persona.icon}</div>
      <div style={{ fontSize: 13, fontWeight: 600, color: selected ? KB_ORANGE : T.ink1 }}>
        {persona.title}
      </div>
      <div style={{ fontSize: 11.5, color: T.ink3, lineHeight: 1.45 }}>
        {persona.desc}
      </div>
    </button>
  );
}

function AutopilotModal({ onClose }: { onClose: () => void }) {
  const [tab, setTab]           = useState<'feature' | 'qa'>('feature');
  const [selected, setSelected] = useState<Set<PersonaId>>(new Set());
  const [effort, setEffort]     = useState('medium');
  const [parallel, setParallel] = useState('1');

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  const togglePersona = (id: PersonaId) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const footerHint = selected.size === 0
    ? 'Pick one or more personas.'
    : AP_PERSONAS.filter(p => selected.has(p.id)).map(p => p.title).join(', ');

  const selStyle: React.CSSProperties = {
    background: '#252423', border: '1px solid #3a3836',
    color: '#a89f97', borderRadius: 6, padding: '4px 8px',
    fontSize: 11.5, fontFamily: 'inherit', cursor: 'pointer', outline: 'none',
  };

  const canStart = selected.size > 0 && tab === 'feature';

  const content = (
    <>
      {/* Backdrop */}
      <div onClick={onClose} style={{
        position: 'fixed', inset: 0, zIndex: 9998,
        background: 'rgba(0,0,0,0.62)',
        backdropFilter: 'blur(3px)',
        animation: 'kb-scrim-in 150ms ease',
      }} />

      {/* Dialog */}
      <div style={{
        position: 'fixed',
        top: '50%', left: '50%',
        transform: 'translate(-50%, -50%)',
        zIndex: 9999,
        width: 'min(700px, calc(100vw - 24px))',
        maxHeight: '92vh',
        display: 'flex', flexDirection: 'column',
        background: '#1e1c1b',
        border: '1px solid #2e2c2a',
        borderRadius: 12,
        boxShadow: '0 32px 80px rgba(0,0,0,0.72)',
        animation: 'kb-modal-in 150ms ease',
        overflow: 'hidden',
        fontFamily: T.sans,
      }}>

        {/* HEADER */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '14px 18px 0', flexShrink: 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <KbLogo size={14} />
            <span style={{ fontSize: 13, color: T.ink3 }}>kanbots</span>
            <span style={{ fontSize: 13, color: T.ink4 }}>·</span>
            <span style={{ fontSize: 13, fontWeight: 600, color: T.ink1 }}>Start an autopilot</span>
          </div>
          <button onClick={onClose} style={{
            width: 26, height: 26, borderRadius: 6,
            background: 'transparent', border: '1px solid transparent',
            color: T.ink3, cursor: 'pointer', fontSize: 17, lineHeight: 1,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            transition: 'all 100ms',
          }}
          onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = T.bgHov; (e.currentTarget as HTMLButtonElement).style.borderColor = T.hair; }}
          onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'transparent'; (e.currentTarget as HTMLButtonElement).style.borderColor = 'transparent'; }}
          >×</button>
        </div>

        {/* TABS */}
        <div style={{ padding: '12px 18px 0', flexShrink: 0 }}>
          <div style={{ display: 'flex', borderBottom: `1px solid ${T.hairSoft}` }}>
            {(['feature', 'qa'] as const).map(t => (
              <button key={t}
                onClick={() => { if (t === 'feature') setTab(t); }}
                style={{
                  padding: '7px 14px 8px',
                  background: 'transparent', border: 'none',
                  borderBottom: tab === t ? `2px solid ${KB_ORANGE}` : '2px solid transparent',
                  color: tab === t ? T.ink : T.ink3,
                  fontSize: 12.5, fontWeight: tab === t ? 600 : 400,
                  cursor: t === 'qa' ? 'default' : 'pointer',
                  fontFamily: 'inherit', marginBottom: -1,
                  display: 'inline-flex', alignItems: 'center', gap: 6,
                  transition: 'color 100ms',
                }}
              >
                {t === 'feature' ? 'Feature dev' : 'QA'}
                {t === 'qa' && (
                  <span style={{
                    fontSize: 9, fontWeight: 700, letterSpacing: '0.06em',
                    background: '#2a2927', color: T.ink4,
                    border: `1px solid ${T.hairSoft}`,
                    borderRadius: 4, padding: '1px 5px',
                  }}>soon</span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* BODY */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '18px 18px 0' }}>
          {tab === 'qa' ? (
            <div style={{
              display: 'flex', flexDirection: 'column', alignItems: 'center',
              justifyContent: 'center', minHeight: 220, gap: 10,
            }}>
              <div style={{ fontSize: 32 }}>🔬</div>
              <div style={{ fontSize: 14, color: T.ink2, fontWeight: 600 }}>Coming soon</div>
              <div style={{ fontSize: 12, color: T.ink4, textAlign: 'center', maxWidth: 300 }}>
                Automated QA agents will run your test suite and file bugs automatically.
              </div>
            </div>
          ) : (
            <>
              <p style={{ margin: '0 0 16px', fontSize: 12.5, color: T.ink3, lineHeight: 1.6 }}>
                Pick one or more personas. The autopilot will cycle through them in order,
                ideating and shipping features until you stop it.
              </p>

              {/* Settings row */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 11, color: T.ink4, fontWeight: 600, letterSpacing: '0.04em' }}>model</span>
                  <select style={selStyle}><option>(no providers configured)</option><option>claude-3-7-sonnet</option><option>claude-opus-4</option></select>
                </div>
                <span style={{ color: T.hair, fontSize: 13 }}>·</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 11, color: T.ink4, fontWeight: 600, letterSpacing: '0.04em' }}>effort</span>
                  <select value={effort} onChange={e => setEffort(e.target.value)} style={selStyle}>
                    {['low','medium','high'].map(v => <option key={v} value={v}>{v}</option>)}
                  </select>
                </div>
                <span style={{ color: T.hair, fontSize: 13 }}>·</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 11, color: T.ink4, fontWeight: 600, letterSpacing: '0.04em' }}>parallel</span>
                  <select value={parallel} onChange={e => setParallel(e.target.value)} style={selStyle}>
                    {['1','2','3','4'].map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
              </div>

              {/* Persona grid */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 16 }}>
                {AP_PERSONAS.map(p => (
                  <PersonaCard key={p.id} persona={p} selected={selected.has(p.id)} onClick={() => togglePersona(p.id)} />
                ))}
              </div>

              {/* Hint */}
              <p style={{ margin: '0 0 18px', fontSize: 11.5, color: T.ink4, lineHeight: 1.6 }}>
                Need a different perspective?{' '}
                <span style={{ color: KB_ORANGE, cursor: 'pointer' }}>Refresh personas</span>
                {' '}— create custom ones from the Suggest feature flow on the Backlog column.
              </p>
            </>
          )}
        </div>

        {/* FOOTER */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '12px 18px',
          borderTop: `1px solid ${T.hairSoft}`,
          flexShrink: 0, background: '#181716', gap: 10,
        }}>
          <div style={{ fontSize: 11.5, color: T.ink3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
            {footerHint}
          </div>
          <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
            <button onClick={onClose} style={{
              height: 32, padding: '0 14px', borderRadius: 7,
              background: 'transparent', color: T.ink2,
              border: `1px solid ${T.hair}`, fontSize: 12,
              cursor: 'pointer', fontFamily: 'inherit',
            }}>Cancel</button>
            <button disabled={!canStart} style={{
              height: 32, padding: '0 16px', borderRadius: 7,
              background: canStart ? KB_ORANGE : '#5a2e10',
              color: canStart ? '#fff' : 'rgba(255,255,255,0.3)',
              border: 'none', fontSize: 12, fontWeight: 600,
              cursor: canStart ? 'pointer' : 'default',
              fontFamily: 'inherit', transition: 'background 120ms',
            }}>Start autopilot</button>
          </div>
        </div>

      </div>
    </>
  );

  return ReactDOM.createPortal(content, document.body);
}

// ─────────────────────────────────────────────────────────────────────────────
// WORKSPACE DROPDOWN
// ─────────────────────────────────────────────────────────────────────────────
const WS_MENU_ITEMS = [
  { id: 'archive',       icon: '📦', label: 'Archive'       },
  { id: 'stats',         icon: '📊', label: 'Stats & cost'  },
  { id: 'providers',     icon: '⚡', label: 'Providers'     },
  { id: 'cloud',         icon: '☁️', label: 'Cloud'         },
  { id: 'houserules',    icon: '📜', label: 'House rules',   active: true },
  { id: 'reposcripts',   icon: '>_', label: 'Repo scripts', mono: true   },
  { id: 'repos',         icon: '📋', label: 'Repos'         },
  { id: 'cardtemplates', icon: '⊞',  label: 'Card templates'},
  { id: 'settings',      icon: '⚙️', label: 'Settings'      },
] as const;

function WorkspaceDropdown({ projectName, totalIssues, onClose }: {
  projectName: string;
  totalIssues: number;
  onClose: () => void;
}) {
  const menuRef = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    const fn = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) onClose();
    };
    // Small delay so the button's own click doesn't immediately close it
    const t = setTimeout(() => document.addEventListener('mousedown', fn), 0);
    return () => { clearTimeout(t); document.removeEventListener('mousedown', fn); };
  }, [onClose]);

  // Close on Escape
  useEffect(() => {
    const fn = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, [onClose]);

  return (
    <div
      ref={menuRef}
      style={{
        position: 'absolute',
        top: 'calc(100% + 6px)',
        left: 0,
        zIndex: 9999,
        minWidth: 260,
        background: '#1e1e1e',
        border: '1px solid #2a2a2a',
        borderRadius: 10,
        boxShadow: '0 16px 48px rgba(0,0,0,0.65)',
        overflow: 'hidden',
        fontFamily: T.sans,
      }}
    >
      {/* Menu items */}
      <div style={{ padding: '5px 0' }}>
        {WS_MENU_ITEMS.map(item => {
          const isActive = 'active' in item && item.active;
          const isMono   = 'mono' in item && item.mono;
          return (
            <WsMenuItem
              key={item.id}
              icon={item.icon}
              label={item.label}
              active={isActive}
              mono={isMono}
              onClick={onClose}
            />
          );
        })}
      </div>

      {/* Divider */}
      <div style={{ height: 1, background: '#2a2a2a' }} />

      {/* Pinned bottom card */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10,
        padding: '10px 14px',
        cursor: 'pointer',
      }}
      onMouseEnter={e => (e.currentTarget.style.background = '#252525')}
      onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
      >
        {/* Avatar */}
        <div style={{
          width: 30, height: 30, borderRadius: '50%', flexShrink: 0,
          background: 'linear-gradient(135deg, #c084fc, #f472b6)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 13, fontWeight: 700, color: '#fff',
        }}>Y</div>

        {/* Info */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#f0ede8', marginBottom: 2 }}>you</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: '#8a8480' }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#3ac47a', flexShrink: 0, display: 'inline-block' }} />
            0 runs · {totalIssues} issues
          </div>
        </div>

        {/* ⌘K badge */}
        <span style={{
          fontFamily: T.mono, fontSize: 9.5, color: '#6e6560',
          background: '#2a2927', border: '1px solid #333130',
          borderRadius: 5, padding: '2px 6px', flexShrink: 0,
        }}>⌘K</span>
      </div>
    </div>
  );
}

function WsMenuItem({ icon, label, active, mono, onClick }: {
  icon: string;
  label: string;
  active?: boolean;
  mono?: boolean;
  onClick: () => void;
}) {
  const [hov, setHov] = useState(false);
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        display: 'flex', alignItems: 'center', gap: 10,
        width: '100%', padding: '7px 14px',
        background: active ? '#2f2b24' : (hov ? '#252525' : 'transparent'),
        border: 'none',
        color: active ? KB_ORANGE : '#c8c4c0',
        fontSize: 13, cursor: 'pointer', fontFamily: 'inherit',
        textAlign: 'left',
        transition: 'background 80ms ease',
      }}
    >
      <span style={{
        fontSize: mono ? 11 : 14, width: 18, textAlign: 'center', flexShrink: 0,
        fontFamily: mono ? T.mono : 'inherit',
        color: active ? KB_ORANGE : '#6e6560',
      }}>{icon}</span>
      <span style={{ fontFamily: mono ? T.mono : 'inherit', fontSize: mono ? 12 : 13 }}>{label}</span>
      {active && (
        <span style={{
          marginLeft: 'auto',
          width: 6, height: 6, borderRadius: '50%',
          background: KB_ORANGE, flexShrink: 0,
        }} />
      )}
    </button>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// BOARD
// ─────────────────────────────────────────────────────────────────────────────
function Board({ workspacePath, onBack }: { workspacePath: string; onBack: () => void }) {
  const issuesQ     = useGetIssues({ workspacePath }, { refetchInterval: 5000 });
  const updateIssue = useUpdateIssue();
  const deleteIssue = useDeleteIssue();
  const createIssue = useCreateIssue();
  const infoQ       = useGetWorkspaceInfo({ workspacePath });

  const [dialog, setDialog]         = useState<{ issue?: Issue; status: ColId } | null>(null);
  const [showAutopilot, setShowAutopilot] = useState(false);
  const [showWsMenu, setShowWsMenu] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQ, setSearchQ]       = useState('');
  const [dragActiveId, setDragActiveId] = useState<string | null>(null);

  const rawIssues: Issue[]  = (issuesQ.data?.issues ?? []) as Issue[];
  const projectName         = workspacePath.split('/').pop() ?? workspacePath;
  const branch              = (infoQ.data as any)?.branch ?? 'main';
  const dbFound: boolean    = (issuesQ.data as any)?.dbFound ?? true;
  const totalIssues         = rawIssues.length;

  const filtered = rawIssues.filter(i => !searchQ || i.title.toLowerCase().includes(searchQ.toLowerCase()));

  const selectedIssue = useMemo(() => filtered.find(i => i.id === selectedId) ?? null, [filtered, selectedId]);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const handleMove = useCallback(async (id: string, col: ColId) => {
    await updateIssue.mutate({ workspacePath, number: parseInt(id), status: col });
    issuesQ.refetch();
  }, [workspacePath]);

  const handleDelete = useCallback(async (id: string) => {
    if (!window.confirm('Delete this issue?')) return;
    await deleteIssue.mutate({ workspacePath, number: parseInt(id) });
    if (selectedId === id) setSelectedId(null);
    issuesQ.refetch();
  }, [workspacePath, selectedId]);

  const handleDispatch = useCallback(async (id: string) => {
    // Move to inProgress on dispatch (simulates dispatching an agent)
    await updateIssue.mutate({ workspacePath, number: parseInt(id), status: 'inProgress' });
    issuesQ.refetch();
  }, [workspacePath]);

  const handleSave = useCallback(async (data: Partial<Issue> & { title: string }) => {
    if (dialog?.issue) {
      await updateIssue.mutate({
        workspacePath, number: parseInt(dialog.issue.id),
        title: data.title, body: data.body || '',
        status: data.status || dialog.issue.status,
        priority: data.priority || dialog.issue.priority || 'p2',
        type: data.issueType || dialog.issue.issueType || 'feature',
      });
    } else {
      await createIssue.mutate({
        workspacePath, title: data.title, body: data.body || '',
        status: data.status || 'todo', priority: data.priority || 'p2',
        type: data.issueType || 'feature',
      });
    }
    issuesQ.refetch();
  }, [dialog, workspacePath]);

  function onDragStart(event: DragStartEvent) {
    const id = String(event.active.id).replace('card:', '');
    setDragActiveId(id);
  }

  async function onDragEnd(event: DragEndEvent) {
    setDragActiveId(null);
    const { active, over } = event;
    if (!over) return;
    const issueId  = String(active.id).replace('card:', '');
    const targetColId = String(over.id).replace('col:', '') as ColId;
    if (!COLUMNS.find(c => c.id === targetColId)) return;
    const current = rawIssues.find(i => i.id === issueId);
    if (!current) return;
    if ((STATUS_TO_COL[current.status] ?? 'todo') === targetColId) return;
    await handleMove(issueId, targetColId);
  }

  const dragActiveIssue = dragActiveId ? rawIssues.find(i => i.id === dragActiveId) : null;

  return (
    <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd}>
      <div style={{
        display: 'flex', flexDirection: 'row',
        width: '100%', height: '100vh', overflow: 'hidden',
        background: T.bg, color: T.ink, fontFamily: T.sans,
        fontSize: 13, lineHeight: 1.45, WebkitFontSmoothing: 'antialiased',
      }}>
        {/* Sidebar */}
        <Sidebar workspacePath={workspacePath} onSwitchWorkspace={onBack} totalIssues={totalIssues} />

        {/* Main area */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>

          {/* Top bar */}
          <div style={{
            height: 46, flexShrink: 0,
            display: 'flex', alignItems: 'center', gap: 8,
            padding: '0 14px', borderBottom: `1px solid ${T.hair}`,
          }}>
            {/* Breadcrumb */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12.5, color: T.ink2, minWidth: 0 }}>
              <KbLogo size={12} />
              <span style={{ color: T.ink3 }}>kanbots</span>
              <span style={{ color: T.hair }}>/</span>
              {/* Workspace name — clickable, opens dropdown */}
              <div style={{ position: 'relative' }}>
                <button
                  onClick={() => setShowWsMenu(o => !o)}
                  style={{
                    background: showWsMenu ? T.bgHov : 'transparent',
                    border: `1px solid ${showWsMenu ? T.hair : 'transparent'}`,
                    borderRadius: 5, padding: '2px 6px',
                    color: T.ink1, fontSize: 12.5, fontFamily: 'inherit',
                    cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4,
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    transition: 'background 100ms, border-color 100ms',
                  }}
                  onMouseEnter={e => { if (!showWsMenu) { (e.currentTarget as HTMLButtonElement).style.background = T.bgHov; (e.currentTarget as HTMLButtonElement).style.borderColor = T.hair; } }}
                  onMouseLeave={e => { if (!showWsMenu) { (e.currentTarget as HTMLButtonElement).style.background = 'transparent'; (e.currentTarget as HTMLButtonElement).style.borderColor = 'transparent'; } }}
                >
                  {projectName}
                  <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ flexShrink: 0, opacity: 0.5 }}>
                    <path d="M6 9l6 6 6-6"/>
                  </svg>
                </button>
                {showWsMenu && (
                  <WorkspaceDropdown
                    projectName={projectName}
                    totalIssues={totalIssues}
                    onClose={() => setShowWsMenu(false)}
                  />
                )}
              </div>
              <span style={{ fontFamily: T.mono, fontSize: 10, fontWeight: 700, background: T.bgBadge, color: T.ink3, padding: '1px 6px', borderRadius: 4, border: `1px solid ${T.hair}`, whiteSpace: 'nowrap' }}>{branch}</span>
            </div>
            <div style={{ flex: 1 }} />
            {/* Search */}
            <div style={{
              display: 'flex', alignItems: 'center', gap: 7, height: 28, padding: '0 10px',
              background: T.bgInput, border: `1px solid ${T.hair}`, borderRadius: 7, width: 240,
            }}>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke={T.ink3} strokeWidth="2.5">
                <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
              </svg>
              <input value={searchQ} onChange={e => setSearchQ(e.target.value)}
                placeholder="Search issues, branches…"
                style={{ background: 'transparent', border: 'none', outline: 'none', color: T.ink, fontSize: 12, width: '100%', fontFamily: 'inherit' }} />
              {!searchQ && <span style={{ fontSize: 9.5, color: T.ink4, fontFamily: T.mono, background: T.bgBadge, padding: '1px 5px', borderRadius: 3, flexShrink: 0 }}>⌘K</span>}
            </div>
            {/* $0.00 today */}
            <div style={{
              height: 28, padding: '0 11px', background: T.bgInput, border: `1px solid ${T.hair}`,
              borderRadius: 7, display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, flexShrink: 0,
            }}>
              <span style={{ fontFamily: T.mono, color: T.ink, fontWeight: 700 }}>$0.00</span>
              <span style={{ color: T.ink3 }}>today</span>
            </div>
            {/* Autopilot */}
            <button onClick={() => setShowAutopilot(true)} style={{
              height: 28, padding: '0 11px', background: T.bgInput, border: `1px solid ${T.hair}`,
              borderRadius: 7, fontSize: 12, color: T.ink2, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0,
              display: 'inline-flex', alignItems: 'center', gap: 6,
              transition: 'border-color 120ms, color 120ms',
            }}
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = KB_ORANGE; (e.currentTarget as HTMLButtonElement).style.color = T.ink1; }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = T.hair; (e.currentTarget as HTMLButtonElement).style.color = T.ink2; }}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20z"/><path d="M12 8v4l3 3"/>
              </svg>
              Autopilot
            </button>
            {/* + New task */}
            <button onClick={() => setDialog({ status: 'todo' })} style={{
              height: 28, padding: '0 11px', gap: 5,
              display: 'inline-flex', alignItems: 'center',
              background: T.accent, color: T.accentInk,
              border: 'none', borderRadius: 7, fontSize: 12, fontWeight: 700, cursor: 'pointer',
              fontFamily: 'inherit', flexShrink: 0,
            }}>
              + New task
              <span style={{ fontSize: 9, fontFamily: T.mono, background: 'rgba(0,0,0,0.22)', color: T.accentInk, padding: '1px 4px', borderRadius: 3 }}>N</span>
            </button>
          </div>

          {/* Sub-header */}
          <div style={{
            height: 34, flexShrink: 0, display: 'flex', alignItems: 'center', gap: 6,
            padding: '0 14px', borderBottom: `1px solid ${T.hairSoft}`, fontSize: 12.5,
          }}>
            <span style={{ color: T.ink2 }}>{projectName}</span>
            <span style={{ color: T.ink4 }}>/</span>
            <span style={{ color: T.ink, fontWeight: 600 }}>Board</span>
          </div>

          {/* Filter bar */}
          <div style={{
            height: 40, flexShrink: 0, display: 'flex', alignItems: 'center', gap: 6,
            padding: '0 14px', borderBottom: `1px solid ${T.hairSoft}`, overflowX: 'auto',
          }}>
            {[
              { label: 'Open', active: true },
              { label: 'Has agent', active: false },
            ].map(({ label, active }) => (
              <button key={label} style={{
                height: 24, padding: '0 10px', borderRadius: 6, flexShrink: 0,
                background: active ? T.accentSoft : T.bgInput,
                border: `1px solid ${active ? T.accentLine : T.hairSoft}`,
                color: active ? T.accent : T.ink2,
                fontSize: 11.5, fontWeight: active ? 600 : 400, cursor: 'pointer', fontFamily: 'inherit',
              }}>{label}</button>
            ))}
            <button style={{
              height: 24, padding: '0 10px', borderRadius: 6, flexShrink: 0,
              background: T.bgInput, border: `1px solid ${T.hairSoft}`,
              color: T.ink2, fontSize: 11.5, cursor: 'pointer', fontFamily: 'inherit',
              display: 'inline-flex', alignItems: 'center', gap: 4,
            }}>View: Custom <span style={{ fontSize: 10 }}>▾</span></button>
            <div style={{ flex: 1 }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: T.ink3 }}>
                <span style={{ textTransform: 'uppercase', fontSize: 9.5, letterSpacing: '0.07em', fontWeight: 700 }}>SORT</span>
                <div style={{
                  display: 'inline-flex', alignItems: 'center', gap: 4,
                  height: 24, padding: '0 9px',
                  background: T.bgInput, border: `1px solid ${T.hairSoft}`,
                  borderRadius: 6, cursor: 'pointer', fontSize: 11.5, color: T.ink2,
                }}>Manual <span style={{ fontSize: 9 }}>▾</span></div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, fontFamily: T.mono, color: T.ink3 }}>
                <span>{totalIssues} issues</span>
                <span style={{ color: T.hair }}>·</span>
                <span>0 active runs</span>
                <span style={{ color: T.hair }}>·</span>
                <span>0 awaiting</span>
              </div>
            </div>
          </div>

          {/* DB not found banner — suppressed: DB is auto-initialized on workspace open */}

          {/* Board + detail panel */}
          <div style={{ flex: 1, display: 'flex', minHeight: 0, overflow: 'hidden' }}>
            {/* Kanban columns */}
            <div style={{ flex: 1, display: 'flex', overflowX: 'auto', overflowY: 'hidden', minHeight: 0, alignItems: 'flex-start' }}>
              {issuesQ.loading && rawIssues.length === 0 ? (
                <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: T.ink3 }}>Loading…</div>
              ) : (
                COLUMNS.map(col => (
                  <BoardColumn
                    key={col.id}
                    col={col}
                    issues={filtered.filter(i => (STATUS_TO_COL[i.status] ?? 'todo') === col.id)}
                    selectedId={selectedId}
                    onSelect={id => setSelectedId(prev => prev === id ? null : id)}
                    onDispatch={handleDispatch}
                    onMove={handleMove}
                    onDelete={handleDelete}
                    onEdit={issue => setDialog({ issue, status: STATUS_TO_COL[issue.status] ?? col.id })}
                    onAdd={() => setDialog({ status: col.id })}
                    dragActiveId={dragActiveId}
                  />
                ))
              )}
            </div>

            {/* Detail panel */}
            {selectedIssue && (
              <DetailPanel
                issue={selectedIssue}
                workspacePath={workspacePath}
                onClose={() => setSelectedId(null)}
                onEdit={issue => { setSelectedId(null); setDialog({ issue, status: STATUS_TO_COL[issue.status] ?? 'todo' }); }}
                onDispatch={handleDispatch}
              />
            )}
          </div>
        </div>
      </div>

      {/* DnD ghost overlay */}
      <DragOverlay dropAnimation={null}>
        {dragActiveIssue ? <DragGhost issue={dragActiveIssue} /> : null}
      </DragOverlay>

      {/* Task modal */}
      {dialog && (
        <TaskModal
          initial={dialog.issue}
          defaultStatus={dialog.status}
          onSave={handleSave}
          onClose={() => setDialog(null)}
          workspacePath={workspacePath}
        />
      )}

      {/* Autopilot modal */}
      {showAutopilot && (
        <AutopilotModal onClose={() => setShowAutopilot(false)} />
      )}
    </DndContext>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ROOT
// ─────────────────────────────────────────────────────────────────────────────
export default function App() {
  const [workspace, setWorkspace] = useState<string | null>(() => loadRecents()[0] ?? null);
  const setWsMutation = useSetWorkspace();

  const handleSelect = useCallback(async (p: string) => {
    saveRecent(p);
    try { await setWsMutation.mutate({ path: p }); } catch { /* non-fatal */ }
    setWorkspace(p);
  }, [setWsMutation]);

  if (!workspace) return <WorkspacePicker onSelect={handleSelect} />;
  return <Board workspacePath={workspace} onBack={() => setWorkspace(null)} />;
}
