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

import { useState, useEffect, useLayoutEffect, useCallback, useRef, useMemo } from 'react';
import { PluginThemeProvider, usePluginTheme } from '@majkapp/plugin-theme';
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
  useGetProviders,
  useGetSavedWorkspace,
  useSaveWorkspace,
  useGetTweaks,
  useSaveTweaks,
  useDispatchAgent,
  usePollAgentRun,
  useArchiveIssue,
  useListArchivedIssues,
  useUnarchiveIssue,
  useGetRepos,
  useSaveRepos,
  useGetCardTemplates,
  useSaveCardTemplates,
  useGetSentrySettings,
  useSaveSentrySettings,
} from './generated/hooks';
import type { ArchivedIssue, RepoEntry, CardTemplate } from './generated/types';
import { TweaksPanel, type TweaksState } from './components/TweaksPanel';
import { AgentRunPanel } from './components/AgentRunPanel';

// ─── Design tokens — CSS variable references (resolved at render from theme class) ──
const T = {
  bg:         'var(--kb-bg)',
  bgSidebar:  'var(--kb-bg-sidebar)',
  bgCard:     'var(--kb-bg-card)',
  bgHov:      'var(--kb-bg-hov)',
  bgInput:    'var(--kb-bg-input)',
  bgBadge:    'var(--kb-bg-badge)',
  bgPanel:    'var(--kb-bg-panel)',
  bgModal:    'var(--kb-bg-modal)',
  bgModalAlt: 'var(--kb-bg-modal-alt)',
  bgFooter:   'var(--kb-bg-footer)',
  bgDark:     'var(--kb-bg-dark)',
  bgColHdr:   'var(--kb-bg-col-hdr)',
  hair:       'var(--kb-hair)',
  hairSoft:   'var(--kb-hair-soft)',
  ink:        'var(--kb-ink)',
  ink1:       'var(--kb-ink1)',
  ink2:       'var(--kb-ink2)',
  ink3:       'var(--kb-ink3)',
  ink4:       'var(--kb-ink4)',
  accent:     'var(--kb-accent)',
  accentSoft: 'var(--kb-accent-soft)',
  accentLine: 'var(--kb-accent-line)',
  accentInk:  'var(--kb-accent-ink)',
  running:    'var(--kb-running)',
  awaiting:   'var(--kb-awaiting)',
  review:     'var(--kb-review)',
  failed:     'var(--kb-failed)',
  queued:     'var(--kb-queued)',
  green:      'var(--kb-green)',
  amber:      'var(--kb-amber)',
  red:        'var(--kb-red)',
  blue:       'var(--kb-blue)',
  purple:     'var(--kb-purple)',
  mono:       "'JetBrains Mono', 'SF Mono', ui-monospace, Menlo, monospace",
  sans:       "-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif",
  // Avatar
  avatarBg:   'var(--kb-avatar-bg)',
  // Button states
  btnPress:   'var(--kb-btn-press)',
  btnHover:   'var(--kb-btn-hover)',
  // Accent alpha variants
  accentA04:  'var(--kb-accent-a04)',
  accentA07:  'var(--kb-accent-a07)',
  accentA12:  'var(--kb-accent-a12)',
  accentA15:  'var(--kb-accent-a15)',
  accentA20:  'var(--kb-accent-a20)',
  accentA35:  'var(--kb-accent-a35)',
  accentA50:  'var(--kb-accent-a50)',
  // Delete hover
  deleteHov:  'var(--kb-delete-hov)',
  // Green soft (active default banner)
  greenSoftBg:     'var(--kb-green-soft-bg)',
  greenSoftBorder: 'var(--kb-green-soft-border)',
  // Agent pill bg/border
  pillRunBg:     'var(--kb-pill-run-bg)',
  pillRunBorder: 'var(--kb-pill-run-border)',
  pillBlkBg:     'var(--kb-pill-blk-bg)',
  pillBlkBorder: 'var(--kb-pill-blk-border)',
  pillQueBg:     'var(--kb-pill-que-bg)',
  pillQueBorder: 'var(--kb-pill-que-border)',
} as const;

// ─── Tag colour tokens (CSS-variable backed) ───────────────────────────────────
const TAG_COLOR_VARS: Record<string, { bg: string; fg: string; border: string }> = {
  FEAT:     { bg: 'var(--kb-tag-feat-bg)',  fg: 'var(--kb-tag-feat-fg)',  border: 'var(--kb-tag-feat-border)'  },
  BUG:      { bg: 'var(--kb-tag-bug-bg)',   fg: 'var(--kb-tag-bug-fg)',   border: 'var(--kb-tag-bug-border)'   },
  FIX:      { bg: 'var(--kb-tag-bug-bg)',   fg: 'var(--kb-tag-bug-fg)',   border: 'var(--kb-tag-bug-border)'   },
  CHORE:    { bg: 'var(--kb-tag-chore-bg)', fg: 'var(--kb-tag-chore-fg)', border: 'var(--kb-tag-chore-border)' },
  IMPL:     { bg: 'var(--kb-tag-impl-bg)',  fg: 'var(--kb-tag-impl-fg)',  border: 'var(--kb-tag-impl-border)'  },
  DOCS:     { bg: 'var(--kb-tag-docs-bg)',  fg: 'var(--kb-tag-docs-fg)',  border: 'var(--kb-tag-docs-border)'  },
  INFRA:    { bg: 'var(--kb-tag-infra-bg)', fg: 'var(--kb-tag-infra-fg)', border: 'var(--kb-tag-infra-border)' },
  AUTOPILOT:{ bg: 'var(--kb-tag-auto-bg)',  fg: 'var(--kb-tag-auto-fg)',  border: 'var(--kb-tag-auto-border)'  },
};

// ─── Column definitions ────────────────────────────────────────────────────────
const COLUMNS = [
  { id: 'inbox',      label: 'Inbox',       glyph: 'var(--kb-ink4)',    glow: false, dotColor: 'var(--kb-ink4)'    },
  { id: 'todo',       label: 'Todo',        glyph: 'var(--kb-queued)',  glow: false, dotColor: 'var(--kb-queued)'  },
  { id: 'inProgress', label: 'In Progress', glyph: 'var(--kb-running)', glow: true,  dotColor: 'var(--kb-running)' },
  { id: 'review',     label: 'Review',      glyph: 'var(--kb-review)',  glow: true,  dotColor: 'var(--kb-review)'  },
  { id: 'done',       label: 'Done',        glyph: 'var(--kb-ink4)',    glow: false, dotColor: 'var(--kb-ink4)'    },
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

// TAG_COLOR is aliased to the CSS-variable-backed version for full theme support
const TAG_COLOR = TAG_COLOR_VARS;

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
const KB_ORANGE = 'var(--kb-orange)';
const KB_BG     = 'var(--kb-ws-bg)';
const KB_CARD   = 'var(--kb-ws-card)';
const KB_BORDER = 'var(--kb-ws-border)';
const KB_INK    = 'var(--kb-ws-ink)';
const KB_INK2   = 'var(--kb-ws-ink2)';
const KB_INK3   = 'var(--kb-ws-ink3)';

function WorkspacePicker({ onSelect, recents }: { onSelect: (p: string) => void; recents: string[] }) {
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
          background: opening ? T.btnPress : (hovBtn ? T.btnHover : KB_ORANGE),
          color: '#fff',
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
              borderTopColor: '#fff',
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
        background: hov ? T.bgHov : KB_CARD,
        border: `1px solid ${hov ? T.hair : KB_BORDER}`,
        borderRadius: 10, cursor: 'pointer', textAlign: 'left',
        color: KB_INK, fontFamily: 'inherit',
        transition: 'background 100ms ease, border-color 100ms ease',
      }}
    >
      {/* Folder icon */}
      <div style={{
        width: 34, height: 34, borderRadius: 8, flexShrink: 0,
        background: T.accentA12, border: `1px solid ${T.accentA20}`,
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
    running: { label: 'RUNNING',        bg: T.pillRunBg, fg: T.running, border: T.pillRunBorder, dot: T.running },
    blocked: { label: 'WAITING ON YOU', bg: T.pillBlkBg, fg: T.awaiting, border: T.pillBlkBorder, dot: T.awaiting },
    queued:  { label: 'QUEUED',         bg: T.pillQueBg, fg: T.queued,  border: T.pillQueBorder,  dot: T.queued },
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
  issue, selected, onSelect, onDispatch, onMove, onDelete, onEdit, onArchive, isDragging = false, activeRunId,
}: {
  issue: Issue;
  selected?: boolean;
  onSelect: (id: string) => void;
  onDispatch: (id: string) => void;
  onMove: (id: string, col: ColId) => void;
  onDelete: (id: string) => void;
  onEdit: (i: Issue) => void;
  onArchive: (id: string) => void;
  isDragging?: boolean;
  activeRunId?: string;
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
        background: isSelected ? T.bgHov : (hov ? T.bgHov : T.bgCard),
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
              boxShadow: '0 8px 30px rgba(0,0,0,0.4)',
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
              <button onClick={() => { onArchive(issue.id); setMenu(false); }}
                style={{ display: 'flex', alignItems: 'center', gap: 7, width: '100%', padding: '6px 12px', background: 'transparent', border: 'none', fontSize: 12, color: T.ink1, cursor: 'pointer', fontFamily: 'inherit' }}
                onMouseEnter={e => (e.currentTarget.style.background = T.bgHov)}
                onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
              ><span>🗃️</span> Archive</button>
              <div style={{ height: 1, background: T.hairSoft, margin: '4px 0' }} />
              <button onClick={() => { onEdit(issue); setMenu(false); }}
                style={{ display: 'block', width: '100%', textAlign: 'left', padding: '6px 12px', background: 'transparent', border: 'none', fontSize: 12, color: T.ink1, cursor: 'pointer', fontFamily: 'inherit' }}
                onMouseEnter={e => (e.currentTarget.style.background = T.bgHov)}
                onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
              >Edit</button>
              <button onClick={() => { onDelete(issue.id); setMenu(false); }}
                style={{ display: 'block', width: '100%', textAlign: 'left', padding: '6px 12px', background: 'transparent', border: 'none', fontSize: 12, color: T.red, cursor: 'pointer', fontFamily: 'inherit' }}
                onMouseEnter={e => (e.currentTarget.style.background = T.deleteHov)}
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

      {/* Footer: age + running indicator + Dispatch button */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
        {age && <span style={{ fontSize: 10, fontFamily: T.mono, color: T.ink4 }}>{age}</span>}
        <div style={{ flex: 1 }} />
        {/* Running indicator — shown when this card has an active agent run */}
        {activeRunId && (
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 4,
            fontSize: 10, fontWeight: 700, letterSpacing: '0.04em',
            padding: '2px 7px', borderRadius: 4,
            background: 'rgba(232,97,26,0.15)', color: '#e8611a',
            border: '1px solid rgba(232,97,26,0.4)',
          }}>
            <span style={{
              display: 'inline-block', width: 7, height: 7,
              borderRadius: '50%', border: '1.5px solid #e8611a',
              borderTopColor: 'transparent',
              animation: 'kb-spin 0.7s linear infinite', flexShrink: 0,
            }}/>
            RUNNING
          </span>
        )}
        {/* Dispatch button — shows on hover when not already running */}
        {!activeRunId && (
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
        )}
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
      boxShadow: '0 16px 40px rgba(0,0,0,0.4)', opacity: 0.92,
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
        background: selected ? T.accentA15 : (hov ? T.bgHov : 'transparent'),
        border: `1px solid ${selected ? T.accentA50 : T.hair}`,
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
        background: selected ? T.accentA07 : (hov ? T.bgHov : T.bgInput),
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
  onSave: (d: Partial<Issue> & { title: string; startMode?: 'spec' | 'dispatch' | 'queue' }) => Promise<void>;
  onClose: () => void;
  workspacePath: string;
}) {
  // Live MAJK providers for agent dropdown
  const { data: provData } = useGetProviders();
  const majkProviders = (provData?.providers ?? []) as { id: string; name: string; capabilities: Record<string, boolean> }[];
  const defaultProvider = provData?.defaultProvider ?? '';
  const defaultModel    = provData?.defaultModel ?? '';
  const isEdit = !!initial;

  // ── form state ──────────────────────────────────────────────────────────────
  const [title, setTitle]       = useState(initial?.title ?? '');
  const [body, setBody]         = useState(initial?.body ?? '');
  const [pri, setPri]           = useState(initial?.priority ?? 'p2');
  const [type, setType]         = useState(initial?.issueType ?? 'feature');
  const [template, setTemplate] = useState<string>(initial?.issueType ?? 'feature');
  const [startMode, setStartMode] = useState<'spec' | 'dispatch' | 'queue'>('dispatch');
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
    console.log('[KanBots] TaskModal save:', { title: title.trim(), startMode, status });
    try {
      await onSave({
        title: title.trim(), body, status, priority: pri, issueType: type,
        startMode: isEdit ? undefined : startMode,
      });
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
      width: '100%', background: T.bgInput, border: `1px solid ${T.hair}`,
      color: T.ink, borderRadius: 7, padding: '8px 11px', fontSize: 13,
      outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' as const,
    },
    sel: {
      background: T.bgInput, border: `1px solid ${T.hair}`,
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
          background: 'rgba(0,0,0,0.5)',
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
        background: T.bgModal,
        border: `1px solid ${T.hair}`,
        borderRadius: 12,
        boxShadow: '0 32px 80px rgba(0,0,0,0.5)',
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
                background: T.bgInput, border: `1px solid ${T.hair}`,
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
                <div style={{ flex: 1, minWidth: 160 }}>
                  <div style={{ fontSize: 10, color: T.ink4, marginBottom: 4, letterSpacing: '0.04em' }}>preferred provider</div>
                  <select style={{ ...S.sel, width: '100%' }}>
                    {majkProviders.length === 0 ? (
                      <option value="">⚡ MAJK default (no providers configured)</option>
                    ) : (
                      <>
                        <option value="">
                          ⚡ MAJK default{defaultProvider ? ` (${defaultProvider})` : ''}
                        </option>
                        {majkProviders.map(p => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </>
                    )}
                  </select>
                </div>
                <div style={{ flex: 1, minWidth: 160 }}>
                  <div style={{ fontSize: 10, color: T.ink4, marginBottom: 4, letterSpacing: '0.04em' }}>model</div>
                  <select style={{ ...S.sel, width: '100%' }}>
                    <option value="">
                      auto{defaultModel ? ` (${defaultModel})` : ' (MAJK default)'}
                    </option>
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
              {majkProviders.length > 0 && (
                <div style={{ marginTop: 6, fontSize: 10.5, color: T.ink4 }}>
                  All agent LLM calls route through the MAJK AI bridge → <span style={{ color: T.accent }}>MAJK Settings → LLM Providers</span> to manage.
                </div>
              )}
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
                    background: item.val ? T.accentA04 : 'transparent',
                    border: `1px solid ${item.val ? T.accentA20 : 'transparent'}`,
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
            background: T.bgDark,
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
                  background: T.pillQueBg, color: T.blue, border: `1px solid ${T.pillQueBorder}`,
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
          background: T.bgFooter,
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
                  background: !title.trim() || saving ? T.accentA35 : KB_ORANGE,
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
                background: !title.trim() ? T.accentA35 : KB_ORANGE,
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
function DetailPanel({ issue, workspacePath, onClose, onEdit, onDispatch, activeRunId, onAgentApprove, onAgentRetry, onAgentDone }: {
  issue: Issue;
  workspacePath: string;
  onClose: () => void;
  onEdit: (i: Issue) => void;
  onDispatch: (id: string) => void;
  activeRunId?: string;
  onAgentApprove?: (issueId: string) => void;
  onAgentRetry?: (issueId: string) => void;
  onAgentDone?: (issueId: string, success: boolean) => void;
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

      {/* Run thread area — live AgentRunPanel or static placeholder */}
      <div style={{ ...sectionHdr, borderTop: `1px solid ${T.hairSoft}` }}>Agent Thread</div>
      <div style={{ margin: '4px 16px 16px' }}>
        {activeRunId ? (
          <AgentRunPanel
            runId={activeRunId}
            issueTitle={issue.title}
            onApprove={onAgentApprove ? () => onAgentApprove(issue.id) : undefined}
            onRetry={onAgentRetry ? () => onAgentRetry(issue.id) : undefined}
            onDone={onAgentDone ? (success) => onAgentDone(issue.id, success) : undefined}
          />
        ) : (
          <div style={{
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
function BoardColumn({ col, issues, selectedId, onSelect, onDispatch, onMove, onDelete, onEdit, onArchive, onAdd, dragActiveId, activeRunIds }: {
  col: typeof COLUMNS[number];
  issues: Issue[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onDispatch: (id: string) => void;
  onMove: (id: string, c: ColId) => void;
  onDelete: (id: string) => void;
  onEdit: (i: Issue) => void;
  onArchive: (id: string) => void;
  onAdd: () => void;
  dragActiveId: string | null;
  activeRunIds?: Record<string, string>;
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
        background: isOver ? T.accentA04 : 'transparent',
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
              onArchive={onArchive}
              isDragging={dragActiveId === issue.id}
              activeRunId={activeRunIds?.[issue.id]}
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

type WsAction = 'archive'|'stats'|'providers'|'houserules'|'reposcripts'|'repos'|'cardtemplates'|'settings';

// ─────────────────────────────────────────────────────────────────────────────
// ARCHIVE MODAL
// ─────────────────────────────────────────────────────────────────────────────
function ArchiveModal({
  workspacePath,
  onClose,
  onUnarchived,
  onOpenIssue,
}: {
  workspacePath: string;
  onClose: () => void;
  onUnarchived: () => void;
  onOpenIssue: (issue: ArchivedIssue) => void;
}) {
  const [search, setSearch] = useState('');
  const archivedQ = useListArchivedIssues({ workspacePath });
  const unarchiveHook = useUnarchiveIssue();

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  const allIssues: ArchivedIssue[] = (archivedQ.data?.issues ?? []) as ArchivedIssue[];
  const q = search.trim().toLowerCase();
  const filtered = q
    ? allIssues.filter(i =>
        i.title.toLowerCase().includes(q) ||
        `#${i.id}`.includes(q) ||
        (i.issueType ?? '').toLowerCase().includes(q) ||
        (i.body ?? '').toLowerCase().includes(q)
      )
    : allIssues;

  function fmtAgo(iso: string) {
    const diff = Date.now() - new Date(iso).getTime();
    const mins  = Math.floor(diff / 60_000);
    const hrs   = Math.floor(diff / 3_600_000);
    const days  = Math.floor(diff / 86_400_000);
    if (mins < 1)  return 'just now';
    if (mins < 60) return `${mins}m ago`;
    if (hrs  < 24) return `${hrs}h ago`;
    return `${days}d ago`;
  }

  async function handleUnarchive(issue: ArchivedIssue) {
    await unarchiveHook.mutate({ workspacePath, number: parseInt(issue.id) });
    archivedQ.refetch();
    onUnarchived();
  }

  const TAG_COLORS: Record<string, { bg: string; fg: string; border: string }> = {
    FEAT:     { bg: 'rgba(79,139,255,0.13)', fg: '#4f8bff', border: 'rgba(79,139,255,0.3)' },
    BUG:      { bg: 'rgba(220,53,69,0.12)',  fg: '#dc3545', border: 'rgba(220,53,69,0.3)'  },
    FIX:      { bg: 'rgba(255,152,0,0.13)',  fg: '#ff9800', border: 'rgba(255,152,0,0.3)'  },
    CHORE:    { bg: 'rgba(100,100,100,0.13)',fg: T.ink3,    border: 'rgba(100,100,100,0.25)'},
    INFRA:    { bg: 'rgba(0,188,212,0.12)',  fg: '#00bcd4', border: 'rgba(0,188,212,0.3)'  },
    DOCS:     { bg: 'rgba(103,58,183,0.12)', fg: '#9c27b0', border: 'rgba(103,58,183,0.3)' },
    IMPL:     { bg: 'rgba(0,150,136,0.12)',  fg: '#009688', border: 'rgba(0,150,136,0.3)'  },
  };
  const TAG_MAP_LOCAL: Record<string, string> = {
    feature: 'FEAT', enhancement: 'FEAT', feat: 'FEAT',
    bug: 'BUG', fix: 'FIX', chore: 'CHORE', infra: 'INFRA',
    docs: 'DOCS', implementation: 'IMPL', impl: 'IMPL',
  };

  const content = (
    <>
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 9998, background: 'rgba(0,0,0,0.5)' }} />
      <div style={{
        position: 'fixed', top: '50%', left: '50%',
        transform: 'translate(-50%,-50%)',
        zIndex: 9999, width: 600, maxHeight: '80vh',
        background: T.bgModal, border: `1px solid ${T.hair}`,
        borderRadius: 14, boxShadow: '0 24px 64px rgba(0,0,0,0.5)',
        display: 'flex', flexDirection: 'column',
        animation: 'kb-modal-in 150ms ease',
        fontFamily: T.sans,
      }}>
        {/* Header */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10,
          padding: '16px 20px 14px',
          borderBottom: `1px solid ${T.hairSoft}`,
          flexShrink: 0,
        }}>
          <span style={{ fontSize: 18 }}>🗃️</span>
          <div>
            <div style={{ fontSize: 11, color: T.ink3, fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase' }}>kanbots</div>
            <div style={{ fontSize: 15, fontWeight: 700, color: T.ink, letterSpacing: '-0.01em', lineHeight: 1.1 }}>Archive</div>
          </div>
          <div style={{ flex: 1 }} />
          <span style={{ fontSize: 12, color: T.ink3, fontFamily: T.mono, marginRight: 8 }}>
            {filtered.length} of {allIssues.length}
          </span>
          <button onClick={onClose} style={{
            background: 'transparent', border: 'none', color: T.ink3,
            cursor: 'pointer', fontSize: 18, lineHeight: 1, padding: '2px 4px',
            borderRadius: 5,
          }}>✕</button>
        </div>

        {/* Search */}
        <div style={{ padding: '12px 16px 10px', flexShrink: 0 }}>
          <input
            autoFocus
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search archived tasks by title, #number, label, or body…"
            style={{
              width: '100%', boxSizing: 'border-box',
              padding: '8px 12px', borderRadius: 8,
              background: T.bgCard, border: `1px solid ${T.hair}`,
              color: T.ink, fontSize: 13, fontFamily: T.sans,
              outline: 'none',
            }}
          />
        </div>

        {/* List */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '4px 0 12px' }}>
          {archivedQ.loading && (
            <div style={{ padding: '24px 20px', color: T.ink3, fontSize: 13, textAlign: 'center' }}>Loading…</div>
          )}
          {!archivedQ.loading && filtered.length === 0 && (
            <div style={{ padding: '24px 20px', color: T.ink3, fontSize: 13, textAlign: 'center' }}>
              {allIssues.length === 0 ? 'No archived tasks yet.' : 'No tasks match your search.'}
            </div>
          )}
          {filtered.map(issue => {
            const rawTag = issue.issueType ?? '';
            const tag = (TAG_MAP_LOCAL[rawTag.toLowerCase()] ?? rawTag.toUpperCase()) || null;
            const tc  = tag ? (TAG_COLORS[tag] ?? null) : null;
            return (
              <div key={issue.id} style={{
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '10px 16px', borderBottom: `1px solid ${T.hairSoft}`,
              }}
                onMouseEnter={e => (e.currentTarget.style.background = T.bgHov)}
                onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
              >
                {/* Left: number + tag + title */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 3 }}>
                    <span style={{ fontFamily: T.mono, fontSize: 10.5, color: T.ink3 }}>#{issue.id}</span>
                    {tag && tc && (
                      <span style={{
                        fontFamily: T.mono, fontSize: 9, fontWeight: 700, letterSpacing: '0.07em',
                        padding: '1px 5px', borderRadius: 3,
                        background: tc.bg, color: tc.fg, border: `1px solid ${tc.border}`,
                      }}>{tag}</span>
                    )}
                    <span style={{
                      fontSize: 13, fontWeight: 500, color: T.ink,
                      overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    }}>{issue.title}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {issue.priority && (
                      <span style={{ fontFamily: T.mono, fontSize: 9.5, fontWeight: 700, color: T.ink4, textTransform: 'uppercase' }}>
                        {issue.priority.toUpperCase()}
                      </span>
                    )}
                    <span style={{ fontSize: 11, color: T.ink4 }}>
                      archived {fmtAgo(issue.archivedAt)}
                    </span>
                  </div>
                </div>

                {/* Right: Open + Unarchive buttons */}
                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  <button
                    onClick={() => { onOpenIssue(issue); onClose(); }}
                    style={{
                      padding: '5px 11px', borderRadius: 6, fontSize: 12, fontWeight: 600,
                      background: T.bgCard, border: `1px solid ${T.hair}`,
                      color: T.ink1, cursor: 'pointer', fontFamily: T.sans,
                    }}
                    onMouseEnter={e => (e.currentTarget.style.background = T.bgHov)}
                    onMouseLeave={e => (e.currentTarget.style.background = T.bgCard)}
                  >Open</button>
                  <button
                    onClick={() => handleUnarchive(issue)}
                    style={{
                      padding: '5px 11px', borderRadius: 6, fontSize: 12, fontWeight: 600,
                      background: T.accentSoft, border: `1px solid ${T.accentLine}`,
                      color: T.accent, cursor: 'pointer', fontFamily: T.sans,
                    }}
                    onMouseEnter={e => (e.currentTarget.style.opacity = '0.8')}
                    onMouseLeave={e => (e.currentTarget.style.opacity = '1')}
                  >Unarchive</button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );

  return ReactDOM.createPortal(content, document.body);
}

/** Generic "coming soon" placeholder modal for sidebar actions */
// ─────────────────────────────────────────────────────────────────────────────
// CARD TEMPLATES MODAL
// ─────────────────────────────────────────────────────────────────────────────

function emptyTemplate(): CardTemplate {
  return { id: crypto.randomUUID(), name: '', title: '', body: '', labels: '', defaultProvider: '' };
}

function CardTemplatesModal({ workspacePath, onClose }: { workspacePath: string; onClose: () => void }) {
  const templatesQ      = useGetCardTemplates({ workspacePath });
  const saveTemplates   = useSaveCardTemplates();
  const { data: provData } = useGetProviders();
  const majkProviderLabel = provData?.defaultProvider
    ? `majk · ${provData.defaultProvider}`
    : 'majk';
  const [templates, setTemplates] = useState<CardTemplate[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);   // id being edited
  const [editDraft, setEditDraft] = useState<CardTemplate | null>(null); // draft for the edit form
  const [isNew, setIsNew] = useState(false);                          // true = adding new

  useEffect(() => {
    if (templatesQ.data?.templates) setTemplates(templatesQ.data.templates);
  }, [templatesQ.data]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (editingId) { setEditingId(null); setEditDraft(null); } else onClose(); } };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose, editingId]);

  async function persist(next: CardTemplate[]) {
    setTemplates(next);
    await saveTemplates.mutate({ workspacePath, templates: next });
  }

  function handleEdit(t: CardTemplate) {
    setEditDraft({ ...t });
    setEditingId(t.id);
    setIsNew(false);
  }

  function handleAddNew() {
    const t = { ...emptyTemplate(), defaultProvider: majkProviderLabel };
    setEditDraft(t);
    setEditingId(t.id);
    setIsNew(true);
  }

  function handleDelete(id: string) {
    persist(templates.filter(t => t.id !== id));
    if (editingId === id) { setEditingId(null); setEditDraft(null); }
  }

  function handleSaveDraft() {
    if (!editDraft) return;
    if (isNew) {
      persist([...templates, editDraft]);
    } else {
      persist(templates.map(t => t.id === editDraft.id ? editDraft : t));
    }
    setEditingId(null);
    setEditDraft(null);
    setIsNew(false);
  }

  function handleCancelDraft() {
    setEditingId(null);
    setEditDraft(null);
    setIsNew(false);
  }

  // Badge colours matching existing TAG_COLOR pattern
  const LABEL_BADGE_BG  = 'rgba(99,102,241,0.18)';
  const LABEL_BADGE_TXT = '#a5b4fc';
  const CODE_BADGE_BG   = 'rgba(34,197,94,0.15)';
  const CODE_BADGE_TXT  = '#4ade80';

  const inputStyle: React.CSSProperties = {
    width: '100%', boxSizing: 'border-box',
    height: 30, padding: '0 8px',
    background: T.bgInput, border: `1px solid ${T.hair}`,
    borderRadius: 6, color: T.ink1, fontSize: 12,
    fontFamily: T.sans, outline: 'none',
  };
  const labelStyle: React.CSSProperties = {
    fontSize: 11, fontWeight: 600, color: T.ink3,
    marginBottom: 4, display: 'block',
  };

  const content = (
    <>
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 9998, background: 'rgba(0,0,0,0.45)' }} />
      <div style={{
        position: 'fixed', top: '50%', left: '50%',
        transform: 'translate(-50%,-50%)',
        zIndex: 9999, width: 560, maxHeight: '86vh',
        background: T.bgModal, border: `1px solid ${T.hair}`,
        borderRadius: 14, boxShadow: '0 24px 64px rgba(0,0,0,0.45)',
        display: 'flex', flexDirection: 'column',
        animation: 'kb-modal-in 150ms ease', fontFamily: T.sans,
      }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '14px 18px', borderBottom: `1px solid ${T.hairSoft}` }}>
          <span style={{ fontSize: 16 }}>⊞</span>
          <span style={{ fontSize: 12, color: T.ink3, fontWeight: 500 }}>kanbots</span>
          <span style={{ fontSize: 12, color: T.ink3 }}>·</span>
          <span style={{ fontSize: 14, fontWeight: 700, color: T.ink1, flex: 1 }}>Card templates</span>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: T.ink3, cursor: 'pointer', fontSize: 17, lineHeight: 1, padding: '2px 6px', borderRadius: 6 }}>✕</button>
        </div>

        {/* Description */}
        <div style={{ padding: '10px 18px 0', fontSize: 12, color: T.ink3, lineHeight: 1.6 }}>
          Saved prompt + label + agent presets. Use them from the "From template" quick-pick at the top of the new-task modal to spawn a card with one click. Drag to reorder; the order surfaces in the quick-pick.
        </div>

        {/* Template list + edit form */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '12px 18px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {templatesQ.loading && (
            <div style={{ textAlign: 'center', padding: '20px 0', color: T.ink3, fontSize: 12 }}>Loading…</div>
          )}

          {/* Template rows */}
          {templates.map(t => (
            <div key={t.id}>
              {/* Row */}
              <div style={{
                background: T.bgCard, border: `1px solid ${editingId === t.id ? T.accent : T.hair}`,
                borderRadius: editingId === t.id ? '8px 8px 0 0' : 8,
                padding: '9px 12px', display: 'flex', alignItems: 'center', gap: 8,
              }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ fontWeight: 700, fontSize: 13, color: T.ink1 }}>{t.name || '(unnamed)'}</span>
                  <div style={{ display: 'flex', gap: 5, marginTop: 4, flexWrap: 'wrap' }}>
                    {t.labels.split(',').map(l => l.trim()).filter(Boolean).map(l => (
                      <span key={l} style={{ fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 4, background: LABEL_BADGE_BG, color: LABEL_BADGE_TXT }}>{l}</span>
                    ))}
                    {t.defaultProvider && (
                      <span style={{ fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 4, background: CODE_BADGE_BG, color: CODE_BADGE_TXT }}>{t.defaultProvider}</span>
                    )}
                  </div>
                </div>
                <button onClick={() => editingId === t.id ? handleCancelDraft() : handleEdit(t)} style={{
                  height: 24, padding: '0 10px', borderRadius: 5,
                  background: 'transparent', border: `1px solid ${T.hair}`,
                  color: T.ink2, fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                }}>{editingId === t.id ? 'Cancel' : 'Edit'}</button>
                <button onClick={() => handleDelete(t.id)} style={{
                  height: 24, padding: '0 10px', borderRadius: 5,
                  background: 'transparent', border: `1px solid ${T.hair}`,
                  color: T.ink3, fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                }}>Delete</button>
              </div>

              {/* Inline edit form */}
              {editingId === t.id && editDraft && (
                <div style={{
                  background: T.bgCard, border: `1px solid ${T.accent}`, borderTop: `1px solid ${T.hairSoft}`,
                  borderRadius: '0 0 8px 8px', padding: '12px 12px 14px',
                  display: 'flex', flexDirection: 'column', gap: 10,
                }}>
                  {/* Name */}
                  <div>
                    <label style={labelStyle}>Name</label>
                    <input style={inputStyle} value={editDraft.name} placeholder="Bug triage"
                      onChange={e => setEditDraft({ ...editDraft, name: e.target.value })} />
                  </div>
                  {/* Title */}
                  <div>
                    <label style={labelStyle}>Title</label>
                    <input style={inputStyle} value={editDraft.title} placeholder="Bug"
                      onChange={e => setEditDraft({ ...editDraft, title: e.target.value })} />
                  </div>
                  {/* Body */}
                  <div>
                    <label style={{ ...labelStyle, display: 'flex', gap: 6, alignItems: 'baseline' }}>
                      Body <span style={{ fontWeight: 400, color: T.ink4, fontSize: 10 }}>use {'{'}{'{'}'cursor'{'}'}'{'}'} for caret placement</span>
                    </label>
                    <textarea
                      value={editDraft.body}
                      placeholder={'Steps to reproduce:\n1. {{cursor}}\n\nExpected:\n\nActual:'}
                      onChange={e => setEditDraft({ ...editDraft, body: e.target.value })}
                      rows={5}
                      style={{
                        ...inputStyle, height: 'auto', padding: '6px 8px',
                        resize: 'vertical', lineHeight: 1.5,
                        fontFamily: T.mono, fontSize: 11,
                      }}
                    />
                  </div>
                  {/* Labels */}
                  <div>
                    <label style={labelStyle}>Labels</label>
                    <input style={inputStyle} value={editDraft.labels} placeholder="type:fix, priority:p2"
                      onChange={e => setEditDraft({ ...editDraft, labels: e.target.value })} />
                  </div>
                  {/* Default provider — locked to MAJK in this plugin */}
                  <div>
                    <label style={labelStyle}>Default provider</label>
                    <div style={{
                      ...inputStyle, display: 'flex', alignItems: 'center', gap: 8,
                      background: T.bgCard, color: T.ink2, cursor: 'default',
                    }}>
                      <span style={{ fontSize: 14 }}>⚡</span>
                      <span style={{ flex: 1 }}>{majkProviderLabel}</span>
                      <span style={{ fontSize: 10, color: T.ink4, fontStyle: 'italic' }}>MAJK only</span>
                    </div>
                  </div>
                  {/* Form actions */}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 2 }}>
                    <button onClick={handleCancelDraft} style={{
                      height: 28, padding: '0 14px', borderRadius: 6,
                      background: 'transparent', border: `1px solid ${T.hair}`,
                      color: T.ink2, fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                    }}>Cancel</button>
                    <button onClick={handleSaveDraft} style={{
                      height: 28, padding: '0 14px', borderRadius: 6,
                      background: KB_ORANGE, border: 'none',
                      color: '#fff', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                    }}>Save template</button>
                  </div>
                </div>
              )}
            </div>
          ))}

          {/* New template form (when adding) */}
          {isNew && editDraft && (
            <div style={{
              background: T.bgCard, border: `1px solid ${T.accent}`,
              borderRadius: 8, padding: '12px 12px 14px',
              display: 'flex', flexDirection: 'column', gap: 10,
            }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: T.ink2, marginBottom: 2 }}>New template</div>
              <div>
                <label style={labelStyle}>Name</label>
                <input style={inputStyle} value={editDraft.name} placeholder="Bug triage" autoFocus
                  onChange={e => setEditDraft({ ...editDraft, name: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle}>Title</label>
                <input style={inputStyle} value={editDraft.title} placeholder="Bug"
                  onChange={e => setEditDraft({ ...editDraft, title: e.target.value })} />
              </div>
              <div>
                <label style={{ ...labelStyle, display: 'flex', gap: 6, alignItems: 'baseline' }}>
                  Body <span style={{ fontWeight: 400, color: T.ink4, fontSize: 10 }}>use {'{'}{'{'}'cursor'{'}'}'{'}'} for caret placement</span>
                </label>
                <textarea
                  value={editDraft.body}
                  placeholder={'Steps to reproduce:\n1. {{cursor}}\n\nExpected:\n\nActual:'}
                  onChange={e => setEditDraft({ ...editDraft, body: e.target.value })}
                  rows={5}
                  style={{
                    ...inputStyle, height: 'auto', padding: '6px 8px',
                    resize: 'vertical', lineHeight: 1.5,
                    fontFamily: T.mono, fontSize: 11,
                  }}
                />
              </div>
              <div>
                <label style={labelStyle}>Labels</label>
                <input style={inputStyle} value={editDraft.labels} placeholder="type:fix, priority:p2"
                  onChange={e => setEditDraft({ ...editDraft, labels: e.target.value })} />
              </div>
              {/* Default provider — locked to MAJK in this plugin */}
              <div>
                <label style={labelStyle}>Default provider</label>
                <div style={{
                  ...inputStyle, display: 'flex', alignItems: 'center', gap: 8,
                  background: T.bgCard, color: T.ink2, cursor: 'default',
                }}>
                  <span style={{ fontSize: 14 }}>⚡</span>
                  <span style={{ flex: 1 }}>{majkProviderLabel}</span>
                  <span style={{ fontSize: 10, color: T.ink4, fontStyle: 'italic' }}>MAJK only</span>
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 2 }}>
                <button onClick={handleCancelDraft} style={{
                  height: 28, padding: '0 14px', borderRadius: 6,
                  background: 'transparent', border: `1px solid ${T.hair}`,
                  color: T.ink2, fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                }}>Cancel</button>
                <button onClick={handleSaveDraft} style={{
                  height: 28, padding: '0 14px', borderRadius: 6,
                  background: KB_ORANGE, border: 'none',
                  color: '#fff', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                }}>Save template</button>
              </div>
            </div>
          )}

          {/* + New template button */}
          {!isNew && (
            <button onClick={handleAddNew} style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              height: 32, borderRadius: 8,
              background: 'transparent', border: `1px dashed ${T.hair}`,
              color: T.ink3, fontSize: 12, fontWeight: 600,
              cursor: 'pointer', fontFamily: 'inherit',
            }}>
              <span style={{ fontSize: 15, lineHeight: 1 }}>+</span> New template
            </button>
          )}
        </div>

        {/* Footer */}
        <div style={{ padding: '10px 18px', borderTop: `1px solid ${T.hairSoft}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <span style={{ fontSize: 11, color: T.ink4, lineHeight: 1.5, flex: 1 }}>
            Templates live in the workspace database.{' '}
            <code style={{ fontFamily: T.mono, background: T.bgCard, padding: '1px 4px', borderRadius: 3, fontSize: 10 }}>{'{{cursor}}'}</code>
            {' '}inside the body marks where the create-task modal places the caret.
          </span>
          <button onClick={onClose} style={{
            height: 30, padding: '0 16px', borderRadius: 7, flexShrink: 0,
            background: KB_ORANGE, border: 'none',
            color: '#fff', fontSize: 12, fontWeight: 600,
            cursor: 'pointer', fontFamily: 'inherit',
          }}>Close</button>
        </div>
      </div>
    </>
  );
  return ReactDOM.createPortal(content, document.body);
}

// ─────────────────────────────────────────────────────────────────────────────
// REPOS MODAL
// ─────────────────────────────────────────────────────────────────────────────
function ReposModal({ workspacePath, onClose }: { workspacePath: string; onClose: () => void }) {
  const reposQ    = useGetRepos({ workspacePath });
  const saveRepos = useSaveRepos();

  // Local editable copy of repos
  const [repos, setRepos] = useState<RepoEntry[]>([]);
  const [saving, setSaving] = useState(false);
  const [confirmRemoveIdx, setConfirmRemoveIdx] = useState<number | null>(null);

  // Seed local state once query loads
  useEffect(() => {
    if (reposQ.data?.repos) setRepos(reposQ.data.repos);
  }, [reposQ.data]);

  // Escape key
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  async function persistRepos(next: RepoEntry[]) {
    setRepos(next);
    setSaving(true);
    try { await saveRepos.mutate({ workspacePath, repos: next }); } finally { setSaving(false); }
  }

  function handleSetPrimary(idx: number) {
    persistRepos(repos.map((r, i) => ({ ...r, isPrimary: i === idx })));
  }

  function handleRemove(idx: number) {
    setConfirmRemoveIdx(idx);
  }

  function confirmRemove() {
    if (confirmRemoveIdx === null) return;
    persistRepos(repos.filter((_, i) => i !== confirmRemoveIdx));
    setConfirmRemoveIdx(null);
  }

  function handleBranchChange(idx: number, val: string) {
    const next = repos.map((r, i) => i === idx ? { ...r, targetBranch: val } : r);
    setRepos(next);
  }

  function handleBranchBlur(_idx: number) {
    // repos state is already up-to-date from handleBranchChange; just persist it
    persistRepos(repos);
  }

  async function handleAddRepo() {
    try {
      const { client: kbClient } = await import('./generated/client');
      const res = await kbClient.openFolderDialog({});
      if (res.cancelled || !res.path) return;
      const folderPath = res.path;
      if (repos.some(r => r.path === folderPath)) return; // already in list
      const name = folderPath.split('/').filter(Boolean).pop() ?? folderPath;
      const next: RepoEntry[] = [
        ...repos,
        { name, path: folderPath, isPrimary: repos.length === 0, targetBranch: 'main' },
      ];
      persistRepos(next);
    } catch { /* ignore */ }
  }

  const BADGE_BLUE  = 'rgba(59,130,246,0.18)';
  const BADGE_BLUE_TXT = '#60a5fa';

  const content = (
    <>
      {/* Backdrop */}
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 9998, background: 'rgba(0,0,0,0.45)' }} />
      {/* Dialog */}
      <div style={{
        position: 'fixed', top: '50%', left: '50%',
        transform: 'translate(-50%,-50%)',
        zIndex: 9999, width: 560, maxHeight: '82vh',
        background: T.bgModal, border: `1px solid ${T.hair}`,
        borderRadius: 14, boxShadow: '0 24px 64px rgba(0,0,0,0.45)',
        display: 'flex', flexDirection: 'column',
        animation: 'kb-modal-in 150ms ease', fontFamily: T.sans,
      }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '16px 20px', borderBottom: `1px solid ${T.hairSoft}` }}>
          <span style={{ fontSize: 18 }}>📋</span>
          <span style={{ fontSize: 13, color: T.ink3, fontWeight: 500 }}>kanbots</span>
          <span style={{ fontSize: 13, color: T.ink3 }}>·</span>
          <span style={{ fontSize: 15, fontWeight: 700, color: T.ink1, flex: 1 }}>Repos</span>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: T.ink3, cursor: 'pointer', fontSize: 18, lineHeight: 1, padding: '2px 6px', borderRadius: 6 }}>✕</button>
        </div>

        {/* Description */}
        <div style={{ padding: '14px 20px 0', fontSize: 12, color: T.ink3, lineHeight: 1.6 }}>
          Local repos mounted into this workspace. Agent runs target the primary repo by default; add more so the same board can dispatch runs across sibling checkouts (e.g. monorepos split into separate git folders, paired client+server repos).
        </div>

        {/* Repo list */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '14px 20px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {reposQ.loading && (
            <div style={{ textAlign: 'center', padding: '24px 0', color: T.ink3, fontSize: 13 }}>Loading…</div>
          )}
          {!reposQ.loading && repos.length === 0 && (
            <div style={{ textAlign: 'center', padding: '24px 0', color: T.ink3, fontSize: 13 }}>No repos yet. Add one below.</div>
          )}
          {repos.map((repo, idx) => (
            <div key={repo.path} style={{
              background: T.bgCard, border: `1px solid ${T.hair}`,
              borderRadius: 10, padding: '12px 14px',
              display: 'flex', flexDirection: 'column', gap: 8,
            }}>
              {/* Top row: name + PRIMARY badge + action buttons */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontWeight: 700, color: T.ink1, fontSize: 13, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {repo.name}
                </span>
                {repo.isPrimary && (
                  <span style={{
                    fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 4,
                    background: BADGE_BLUE, color: BADGE_BLUE_TXT, letterSpacing: '0.05em', textTransform: 'uppercase',
                  }}>PRIMARY</span>
                )}
                {/* Buttons — hidden while confirmation is showing for this card */}
                {confirmRemoveIdx !== idx && (
                  <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                    {!repo.isPrimary && (
                      <button onClick={() => handleSetPrimary(idx)} style={{
                        height: 26, padding: '0 10px', borderRadius: 6,
                        background: 'transparent', border: `1px solid ${T.hair}`,
                        color: T.ink2, fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                      }}>Set primary</button>
                    )}
                    <button onClick={() => handleRemove(idx)} style={{
                      height: 26, padding: '0 10px', borderRadius: 6,
                      background: 'transparent', border: `1px solid ${T.hair}`,
                      color: T.ink3, fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                    }}>Remove</button>
                  </div>
                )}
              </div>
              {/* Path */}
              <div style={{ fontFamily: T.mono, fontSize: 11, color: T.ink3, wordBreak: 'break-all' }}>{repo.path}</div>
              {/* Inline remove confirmation */}
              {confirmRemoveIdx === idx && (
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  padding: '8px 10px', borderRadius: 7,
                  background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.22)',
                }}>
                  <span style={{ fontSize: 12, color: T.ink2, flex: 1, lineHeight: 1.4 }}>
                    Remove <span style={{ fontFamily: T.mono, color: T.ink1, wordBreak: 'break-all' }}>{repo.path}</span> from this workspace?
                  </span>
                  <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                    <button onClick={() => setConfirmRemoveIdx(null)} style={{
                      height: 26, padding: '0 12px', borderRadius: 6,
                      background: 'transparent', border: `1px solid ${T.hair}`,
                      color: T.ink2, fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                    }}>Cancel</button>
                    <button onClick={confirmRemove} style={{
                      height: 26, padding: '0 12px', borderRadius: 6,
                      background: 'rgba(239,68,68,0.85)', border: 'none',
                      color: '#fff', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                    }}>Remove</button>
                  </div>
                </div>
              )}
              {/* Target branch */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 11, color: T.ink3, whiteSpace: 'nowrap' }}>Target branch</span>
                <input
                  value={repo.targetBranch}
                  onChange={e => handleBranchChange(idx, e.target.value)}
                  onBlur={() => handleBranchBlur(idx)}
                  spellCheck={false}
                  style={{
                    flex: 1, height: 26, padding: '0 8px',
                    background: T.bgInput ?? T.bgCard, border: `1px solid ${T.hair}`,
                    borderRadius: 6, color: T.ink1, fontSize: 11,
                    fontFamily: T.mono, outline: 'none',
                  }}
                />
              </div>
            </div>
          ))}

          {/* + Add repo button */}
          <button onClick={handleAddRepo} style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
            height: 34, borderRadius: 8,
            background: 'transparent', border: `1px dashed ${T.hair}`,
            color: T.ink3, fontSize: 12, fontWeight: 600,
            cursor: 'pointer', fontFamily: 'inherit',
          }}>
            <span style={{ fontSize: 16, lineHeight: 1 }}>+</span> Add repo
          </button>
        </div>

        {/* Footer */}
        <div style={{ padding: '12px 20px', borderTop: `1px solid ${T.hairSoft}`, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
          <span style={{ fontSize: 11, color: T.ink4, lineHeight: 1.5, flex: 1 }}>
            Repos are stored locally in .kanbots/. The target branch is a free-text input for v1; a real branch picker is a follow-up.
            {saving && <span style={{ marginLeft: 8, color: T.ink3 }}>Saving…</span>}
          </span>
          <button onClick={onClose} style={{
            height: 32, padding: '0 18px', borderRadius: 7, flexShrink: 0,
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

// ─────────────────────────────────────────────────────────────────────────────
// SETTINGS MODAL (Sentry integration)
// ─────────────────────────────────────────────────────────────────────────────
function SettingsModal({ workspacePath, onClose }: { workspacePath: string; onClose: () => void }) {
  const settingsQ    = useGetSentrySettings({ workspacePath });
  const saveSettings = useSaveSentrySettings();

  // Local form state
  const [enabled,           setEnabled]           = useState(false);
  const [orgSlug,           setOrgSlug]           = useState('');
  const [projectSlug,       setProjectSlug]       = useState('');
  const [authToken,         setAuthToken]         = useState('');
  const [environmentFilter, setEnvironmentFilter] = useState('production');
  const [pollInterval,      setPollInterval]      = useState('Every 5 minutes');
  const [lastSync,          setLastSync]          = useState('never');
  const [saving,            setSaving]            = useState(false);
  const [testing,           setTesting]           = useState(false);
  const [syncing,           setSyncing]           = useState(false);
  const [statusMsg,         setStatusMsg]         = useState('');

  // Seed form from query result
  useEffect(() => {
    if (!settingsQ.data) return;
    const d = settingsQ.data;
    setEnabled(d.enabled ?? false);
    setOrgSlug(d.orgSlug ?? '');
    setProjectSlug(d.projectSlug ?? '');
    setAuthToken(d.authToken ?? '');
    setEnvironmentFilter(d.environmentFilter ?? 'production');
    setPollInterval(d.pollInterval ?? 'Every 5 minutes');
    setLastSync(d.lastSync ?? 'never');
  }, [settingsQ.data]);

  // Escape key
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  async function handleSave() {
    setSaving(true);
    setStatusMsg('');
    try {
      await saveSettings.mutate({
        workspacePath,
        enabled, orgSlug, projectSlug, authToken, environmentFilter, pollInterval,
      });
      setStatusMsg('Saved.');
      setTimeout(() => setStatusMsg(''), 2500);
    } catch {
      setStatusMsg('Save failed.');
    } finally {
      setSaving(false);
    }
  }

  async function handleTestConnection() {
    if (!orgSlug || !projectSlug || !authToken) {
      setStatusMsg('Fill in org slug, project slug, and auth token first.');
      return;
    }
    setTesting(true);
    setStatusMsg('');
    try {
      // Simple check: try to hit Sentry API
      const url = `https://sentry.io/api/0/projects/${orgSlug}/${projectSlug}/`;
      const r = await fetch(url, {
        headers: { Authorization: `Bearer ${authToken}` },
        signal: AbortSignal.timeout(8000),
      });
      if (r.ok) {
        setStatusMsg('✓ Connection successful.');
      } else {
        setStatusMsg(`✗ Sentry returned ${r.status} ${r.statusText}.`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setStatusMsg(`✗ ${msg}`);
    } finally {
      setTesting(false);
    }
  }

  async function handleSyncNow() {
    setSyncing(true);
    setStatusMsg('');
    try {
      const now = new Date().toISOString();
      await saveSettings.mutate({ workspacePath, lastSync: now });
      setLastSync(now);
      setStatusMsg('Synced.');
      setTimeout(() => setStatusMsg(''), 3000);
    } catch {
      setStatusMsg('Sync failed.');
    } finally {
      setSyncing(false);
    }
  }

  // Shared input style
  const inputStyle: React.CSSProperties = {
    width: '100%', height: 34, padding: '0 10px',
    background: T.bgInput, border: `1px solid ${T.hair}`,
    borderRadius: 7, color: T.ink, fontSize: 13,
    fontFamily: T.sans, outline: 'none', boxSizing: 'border-box',
  };

  const labelStyle: React.CSSProperties = {
    fontSize: 12, fontWeight: 600, color: T.ink2, marginBottom: 5, display: 'block',
  };

  const content = (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          position: 'fixed', inset: 0,
          background: 'rgba(0,0,0,0.55)',
          zIndex: 2000,
          animation: 'kb-modal-in 150ms ease',
        }}
      />
      {/* Modal */}
      <div style={{
        position: 'fixed',
        top: '50%', left: '50%',
        transform: 'translate(-50%, -50%)',
        width: 480, maxWidth: 'calc(100vw - 32px)',
        maxHeight: 'calc(100vh - 48px)',
        display: 'flex', flexDirection: 'column',
        background: T.bgModal, border: `1px solid ${T.hair}`,
        borderRadius: 14,
        zIndex: 2001,
        animation: 'kb-modal-in 150ms ease',
        overflow: 'hidden',
      }}>
        {/* Header */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10,
          padding: '16px 20px', borderBottom: `1px solid ${T.hairSoft}`, flexShrink: 0,
        }}>
          <span style={{ fontSize: 16 }}>⊞</span>
          <span style={{ fontSize: 13, fontWeight: 600, color: T.ink3 }}>kanbots</span>
          <span style={{ color: T.ink4, fontSize: 13 }}>·</span>
          <span style={{ fontSize: 15, fontWeight: 700, color: T.ink, letterSpacing: '-0.01em' }}>Sentry integration</span>
          <button onClick={onClose} style={{
            marginLeft: 'auto', width: 28, height: 28, borderRadius: 6,
            border: 'none', background: 'transparent', cursor: 'pointer',
            color: T.ink3, fontSize: 18, lineHeight: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>×</button>
        </div>

        {/* Body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '20px 20px 4px' }}>

          {/* Enabled toggle */}
          <div style={{
            display: 'flex', alignItems: 'flex-start', gap: 12,
            padding: '12px 14px', borderRadius: 9,
            background: enabled ? T.accentSoft : T.bgCard,
            border: `1px solid ${enabled ? T.accentLine : T.hairSoft}`,
            marginBottom: 18,
          }}>
            <input
              type="checkbox"
              id="sentry-enabled"
              checked={enabled}
              onChange={e => setEnabled(e.target.checked)}
              style={{ marginTop: 2, accentColor: T.accent, cursor: 'pointer', width: 15, height: 15, flexShrink: 0 }}
            />
            <label htmlFor="sentry-enabled" style={{ fontSize: 13, color: T.ink1, cursor: 'pointer', lineHeight: 1.5 }}>
              <strong>Enabled</strong>
              <span style={{ display: 'block', fontSize: 11, color: T.ink3, marginTop: 2 }}>
                Polls Sentry on the interval below; new errors land in Inbox.
              </span>
            </label>
          </div>

          {/* Organization slug */}
          <div style={{ marginBottom: 14 }}>
            <label htmlFor="sentry-org" style={labelStyle}>Organization slug</label>
            <input
              id="sentry-org"
              type="text"
              value={orgSlug}
              onChange={e => setOrgSlug(e.target.value)}
              placeholder="my-org"
              style={inputStyle}
            />
          </div>

          {/* Project slug */}
          <div style={{ marginBottom: 14 }}>
            <label htmlFor="sentry-project" style={labelStyle}>Project slug</label>
            <input
              id="sentry-project"
              type="text"
              value={projectSlug}
              onChange={e => setProjectSlug(e.target.value)}
              placeholder="my-project"
              style={inputStyle}
            />
          </div>

          {/* Auth token */}
          <div style={{ marginBottom: 6 }}>
            <label htmlFor="sentry-token" style={labelStyle}>Auth token</label>
            <input
              id="sentry-token"
              type="password"
              value={authToken}
              onChange={e => setAuthToken(e.target.value)}
              placeholder="Sentry auth token"
              style={inputStyle}
            />
            <div style={{ marginTop: 5, fontSize: 11, color: T.ink4, lineHeight: 1.5 }}>
              Scopes required:{' '}
              <code style={{ fontFamily: T.mono, background: T.bgCard, padding: '1px 5px', borderRadius: 4, fontSize: 11, color: T.ink2 }}>project:read</code>
              {' '}+{' '}
              <code style={{ fontFamily: T.mono, background: T.bgCard, padding: '1px 5px', borderRadius: 4, fontSize: 11, color: T.ink2 }}>event:read</code>
            </div>
          </div>

          {/* Divider */}
          <div style={{ height: 1, background: T.hairSoft, margin: '16px 0' }} />

          {/* Environment filter */}
          <div style={{ marginBottom: 14 }}>
            <label htmlFor="sentry-env" style={labelStyle}>Environment filter</label>
            <input
              id="sentry-env"
              type="text"
              value={environmentFilter}
              onChange={e => setEnvironmentFilter(e.target.value)}
              placeholder="production"
              style={inputStyle}
            />
          </div>

          {/* Poll interval */}
          <div style={{ marginBottom: 14 }}>
            <label htmlFor="sentry-interval" style={labelStyle}>Poll interval</label>
            <select
              id="sentry-interval"
              value={pollInterval}
              onChange={e => setPollInterval(e.target.value)}
              style={{ ...inputStyle, height: 34, cursor: 'pointer' }}
            >
              {['Every 1 minute', 'Every 5 minutes', 'Every 15 minutes', 'Every 30 minutes', 'Every hour'].map(opt => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </div>

          {/* Last sync */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8,
            padding: '9px 12px', borderRadius: 7,
            background: T.bgCard, border: `1px solid ${T.hairSoft}`,
            marginBottom: 16,
          }}>
            <span style={{ fontSize: 12, color: T.ink3, fontWeight: 600 }}>Last sync:</span>
            <span style={{ fontSize: 12, color: T.ink2, fontFamily: T.mono }}>
              {lastSync === 'never' ? 'never' : new Date(lastSync).toLocaleString()}
            </span>
          </div>

          {/* Test / Sync action buttons */}
          <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
            <button
              onClick={handleTestConnection}
              disabled={testing}
              style={{
                height: 30, padding: '0 14px', borderRadius: 7,
                border: `1px solid ${T.hair}`, background: T.bgCard,
                color: T.ink2, fontSize: 12, fontWeight: 500, cursor: 'pointer',
                fontFamily: 'inherit', opacity: testing ? 0.6 : 1,
              }}
            >{testing ? 'Testing…' : 'Test connection'}</button>
            <button
              onClick={handleSyncNow}
              disabled={syncing || !enabled}
              style={{
                height: 30, padding: '0 14px', borderRadius: 7,
                border: `1px solid ${T.hair}`, background: T.bgCard,
                color: T.ink2, fontSize: 12, fontWeight: 500, cursor: 'pointer',
                fontFamily: 'inherit', opacity: (syncing || !enabled) ? 0.5 : 1,
              }}
            >{syncing ? 'Syncing…' : 'Sync now'}</button>
            {statusMsg && (
              <span style={{ fontSize: 12, color: statusMsg.startsWith('✓') ? T.green : statusMsg.startsWith('Saved') ? T.green : T.red, alignSelf: 'center', marginLeft: 4 }}>
                {statusMsg}
              </span>
            )}
          </div>
        </div>

        {/* Footer */}
        <div style={{
          padding: '12px 20px',
          borderTop: `1px solid ${T.hairSoft}`,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
          flexShrink: 0,
        }}>
          <span style={{ fontSize: 11, color: T.ink4, lineHeight: 1.5 }}>
            🔒 Token is encrypted via the OS keyring.
          </span>
          <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
            <button onClick={onClose} style={{
              height: 32, padding: '0 16px', borderRadius: 7,
              border: `1px solid ${T.hair}`, background: 'transparent',
              color: T.ink2, fontSize: 12, fontWeight: 500, cursor: 'pointer', fontFamily: 'inherit',
            }}>Close</button>
            <button
              onClick={handleSave}
              disabled={saving}
              style={{
                height: 32, padding: '0 18px', borderRadius: 7,
                background: KB_ORANGE, color: '#fff',
                border: 'none', fontSize: 12, fontWeight: 600,
                cursor: 'pointer', fontFamily: 'inherit', opacity: saving ? 0.7 : 1,
              }}
            >{saving ? 'Saving…' : 'Save'}</button>
          </div>
        </div>
      </div>
    </>
  );
  return ReactDOM.createPortal(content, document.body);
}

function WsActionModal({ title, icon, onClose }: { title: string; icon: string; onClose: () => void }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  const content = (
    <>
      {/* Backdrop */}
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 9998, background: 'rgba(0,0,0,0.45)' }} />
      {/* Dialog */}
      <div style={{
        position: 'fixed', top: '50%', left: '50%',
        transform: 'translate(-50%,-50%)',
        zIndex: 9999, width: 480,
        background: T.bgModal, border: `1px solid ${T.hair}`,
        borderRadius: 14, boxShadow: '0 24px 64px rgba(0,0,0,0.45)',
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
  { id: 'providers',     icon: '⚡', label: 'MAJK Providers'  },
  { id: 'houserules',    icon: '📜', label: 'House rules',    active: true },
  { id: 'reposcripts',   icon: '>_', label: 'Repo scripts',   mono: true },
  { id: 'repos',         icon: '📋', label: 'Repos'          },
  { id: 'cardtemplates', icon: '⊞',  label: 'Card templates' },
  { id: 'settings',      icon: '⚙️', label: 'Settings'       },
];

const WS_ACTION_META: Record<WsAction, { title: string; icon: string }> = {
  archive:       { title: 'Archive',          icon: '📦' },
  stats:         { title: 'Stats & cost',      icon: '📊' },
  providers:     { title: 'MAJK Providers',    icon: '⚡' },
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
        background: item.active ? T.accentA12 : (hov ? T.bgHov : 'transparent'),
        border: 'none',
        color: item.active ? KB_ORANGE : T.ink2,
        fontSize: 13, cursor: 'pointer', fontFamily: 'inherit',
        textAlign: 'left',
        transition: 'background 80ms ease',
      }}
    >
      <span style={{
        fontSize: item.mono ? 11 : 14, width: 20, textAlign: 'center', flexShrink: 0,
        fontFamily: item.mono ? T.mono : 'inherit',
        color: item.active ? KB_ORANGE : T.ink4,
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
        background: T.bgModal,
        border: `1px solid ${T.hair}`,
        borderRadius: 10,
        boxShadow: '0 -8px 40px rgba(0,0,0,0.4)',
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
      <div style={{ height: 1, background: T.hair }} />

      {/* Pinned bottom card (mirrors the sidebar card) */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10,
        padding: '10px 14px', cursor: 'pointer',
      }}
      onClick={onClose}
      onMouseEnter={e => (e.currentTarget.style.background = T.bgHov)}
      onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
      >
        <div style={{
          width: 28, height: 28, borderRadius: '50%', flexShrink: 0,
          background: T.avatarBg,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 12, fontWeight: 700, color: '#fff',
        }}>Y</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: T.ink1, marginBottom: 2 }}>you</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: T.ink3 }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: T.green, flexShrink: 0, display: 'inline-block' }} />
            0 runs · {totalIssues} issues
          </div>
        </div>
        <span style={{
          fontFamily: T.mono, fontSize: 10, color: T.ink3,
          background: T.bgBadge, border: `1px solid ${T.hair}`,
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
function Sidebar({ workspacePath, onSwitchWorkspace, totalIssues, onArchiveOpen }: {
  workspacePath: string;
  onSwitchWorkspace: () => void;
  totalIssues: number;
  onArchiveOpen?: () => void;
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
          background: T.accentSoft, border: `1px solid ${T.accentLine}`,
          borderRadius: 8, padding: '7px 10px', cursor: 'pointer', color: T.ink, fontFamily: 'inherit',
        }}
        onMouseEnter={e => (e.currentTarget.style.background = T.accentSoft)}
        onMouseLeave={e => (e.currentTarget.style.background = T.accentSoft)}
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
              background: i === 0 ? T.accentA07 : 'transparent',
              border: `1px solid ${i === 0 ? T.accentLine : 'transparent'}`,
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
      <div style={{ flexShrink: 0, borderTop: `1px solid ${T.hair}`, padding: '8px 10px' }}>
        <div
          ref={cardRef}
          onClick={() => {
            if (cardRef.current) setAnchorRect(cardRef.current.getBoundingClientRect());
            setShowUserMenu(o => !o);
          }}
          style={{
            display: 'flex', alignItems: 'center', gap: 9,
            background: showUserMenu ? T.bgHov : T.bgCard,
            border: `1.5px solid ${'var(--kb-user-card-border)'}`,
            borderRadius: 10,
            padding: '10px 12px',
            cursor: 'pointer',
          }}
          onMouseEnter={e => (e.currentTarget.style.background = T.bgHov)}
          onMouseLeave={e => (e.currentTarget.style.background = showUserMenu ? T.bgHov : T.bgCard)}
        >
          {/* Avatar */}
          <div style={{
            width: 28, height: 28, borderRadius: '50%', flexShrink: 0,
            background: T.avatarBg,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 13, fontWeight: 700, color: '#fff',
          }}>Y</div>

          {/* Name + stats */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: T.ink1, lineHeight: 1.2 }}>you</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: T.ink3, marginTop: 2 }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: T.green, flexShrink: 0, display: 'inline-block' }} />
              0 runs · {totalIssues} issues
            </div>
          </div>

          {/* ⌘K badge + chevron */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
            <span style={{
              fontFamily: T.mono, fontSize: 11, color: T.ink3,
              background: T.bgBadge, border: `1px solid ${T.hair}`,
              borderRadius: 6, padding: '3px 8px',
            }}>⌘K</span>
            <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke={T.ink3} strokeWidth="2.5">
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
          onAction={id => {
            if (id === 'archive') {
              setShowUserMenu(false);
              onArchiveOpen?.();
            } else {
              setActiveAction(id);
            }
          }}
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
        <MajkProvidersModal
          onClose={() => setActiveAction(null)}
        />
      )}
      {activeAction === 'houserules' && (
        <HouseRulesModal
          workspacePath={workspacePath}
          onClose={() => setActiveAction(null)}
        />
      )}
      {activeAction === 'reposcripts' && (
        <RepoScriptsModal
          workspacePath={workspacePath}
          onClose={() => setActiveAction(null)}
        />
      )}
      {activeAction === 'repos' && (
        <ReposModal
          workspacePath={workspacePath}
          onClose={() => setActiveAction(null)}
        />
      )}
      {activeAction === 'cardtemplates' && (
        <CardTemplatesModal
          workspacePath={workspacePath}
          onClose={() => setActiveAction(null)}
        />
      )}
      {activeAction === 'settings' && (
        <SettingsModal
          workspacePath={workspacePath}
          onClose={() => setActiveAction(null)}
        />
      )}
      {activeAction && activeAction !== 'archive' && activeAction !== 'stats' && activeAction !== 'providers' && activeAction !== 'houserules' && activeAction !== 'reposcripts' && activeAction !== 'repos' && activeAction !== 'cardtemplates' && activeAction !== 'settings' && (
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
      background: accent ? T.accentSoft : T.bgModal,
      borderRadius: 10,
      padding: '16px 18px',
      borderLeft: accent ? `3px solid ${KB_ORANGE}` : '3px solid transparent',
      display: 'flex', flexDirection: 'column', gap: 4,
      minWidth: 0,
    }}>
      <div style={{ fontSize: 10, fontWeight: 700, color: T.ink4, textTransform: 'uppercase', letterSpacing: '0.08em' }}>{label}</div>
      <div style={{ fontSize: 24, fontWeight: 800, color: T.ink1, fontFamily: T.mono, lineHeight: 1.1 }}>{value}</div>
      <div style={{ fontSize: 11, color: T.ink4, fontFamily: T.mono }}>{subtitle}</div>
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
    <div style={{ background: T.bgDark, borderRadius: 8, padding: '16px 14px 10px', position: 'relative' }}>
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
                background: isToday ? KB_ORANGE : (ratio > 0 ? T.accentA35 : T.hairSoft),
                borderRadius: '2px 2px 0 0',
                transition: 'height 200ms ease',
              }} />
            </div>
          );
        })}
      </div>
      {/* X-axis labels */}
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }}>
        <span style={{ fontSize: 10, color: T.ink4, fontFamily: T.mono }}>{buckets[0]?.date ?? ''}</span>
        <span style={{ fontSize: 10, color: T.ink4, fontFamily: T.mono }}>today</span>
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
        background: T.bgModal, border: `1px solid ${T.hair}`,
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
              <span style={{ fontSize: 11, color: T.ink4, fontFamily: T.mono }}>max $0.00 on a single day</span>
            </div>
            <SpendChart buckets={buckets.length > 0 ? buckets : Array(14).fill({ date: '', cost: 0, runs: 0 })} />
          </div>

          {/* BY WORKSPACE × PROVIDER */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: T.ink1 }}>By workspace × provider</span>
              <span style={{ fontSize: 11, color: T.ink4 }}>
                {byProvider.length === 0 ? 'no data' : `${byProvider.length} pair${byProvider.length !== 1 ? 's' : ''}`}
              </span>
            </div>

            {byProvider.length === 0 ? (
              <div style={{ padding: '14px 16px', background: T.bgCard, borderRadius: 8, fontSize: 12, color: T.ink3 }}>
                No agent runs yet. Dispatch your first agent to see data here.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {byProvider.map((row, i) => (
                  <div key={i} style={{
                    display: 'flex', alignItems: 'center', gap: 12,
                    background: T.bgCard, borderRadius: 6, padding: '10px 14px',
                  }}>
                    {/* Workspace name */}
                    <span style={{ fontSize: 12, color: T.ink1, flex: 1, fontFamily: T.mono, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {row.workspace}
                    </span>
                    {/* Provider badge */}
                    <span style={{
                      fontSize: 10, fontWeight: 700, fontFamily: T.mono,
                      background: T.accentA15, color: T.amber,
                      border: `1px solid ${T.accentLine}`, borderRadius: 5,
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
          flexShrink: 0, background: T.bgFooter,
        }}>
          <span style={{ fontSize: 10.5, fontFamily: T.mono, color: T.ink4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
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
// MAJK PROVIDERS MODAL  (backed by ctx.majk.ai providers API)
// ─────────────────────────────────────────────────────────────────────────────

function MajkProvidersModal({ onClose }: { onClose: () => void }) {
  const { data: provData, loading } = useGetProviders();

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  const providers = (provData?.providers ?? []) as { id: string; name: string; capabilities: Record<string, boolean> }[];
  const defaultProvider = provData?.defaultProvider ?? '';
  const defaultModel    = provData?.defaultModel ?? '';
  const count           = provData?.count ?? 0;

  const content = (
    <>
      {/* Backdrop */}
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 9998, background: 'rgba(0,0,0,0.6)' }} />

      {/* Dialog */}
      <div style={{
        position: 'fixed', top: '50%', left: '50%',
        transform: 'translate(-50%,-50%)',
        zIndex: 9999,
        width: 'min(680px, calc(100vw - 24px))',
        maxHeight: 'min(88vh, 780px)',
        display: 'flex', flexDirection: 'column',
        background: T.bgModal, border: `1px solid ${T.hair}`,
        borderRadius: 14, boxShadow: '0 24px 64px rgba(0,0,0,0.75)',
        fontFamily: T.sans, animation: 'kb-modal-in 150ms ease',
        overflow: 'hidden',
      }}>

        {/* HEADER */}
        <div style={{
          display: 'flex', alignItems: 'center',
          padding: '16px 22px', borderBottom: `1px solid ${T.hairSoft}`,
          flexShrink: 0, gap: 10,
        }}>
          <span style={{ fontSize: 20 }}>⚡</span>
          <span style={{ fontSize: 15, fontWeight: 700, color: T.ink1, flex: 1 }}>MAJK AI Providers</span>
          <button onClick={onClose} style={{
            background: 'transparent', border: 'none', color: T.ink3,
            cursor: 'pointer', fontSize: 18, lineHeight: 1, padding: '2px 6px',
            borderRadius: 6, fontFamily: 'inherit',
          }}>✕</button>
        </div>

        {/* SCROLLABLE BODY */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: 16 }}>

          {/* Active default banner */}
          {defaultProvider && (
            <div style={{
              background: T.greenSoftBg, border: `1px solid ${T.greenSoftBorder}`,
              borderRadius: 10, padding: '12px 16px',
              display: 'flex', flexDirection: 'column', gap: 4,
            }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: T.green, textTransform: 'uppercase', letterSpacing: '0.1em' }}>Active default</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 13, fontWeight: 600, color: T.ink }}>{defaultProvider}</span>
                {defaultModel && (
                  <span style={{
                    fontSize: 11, background: T.bgBadge, border: `1px solid ${T.hair}`,
                    color: T.ink2, borderRadius: 6, padding: '2px 8px', fontFamily: T.mono,
                  }}>{defaultModel}</span>
                )}
              </div>
              <div style={{ fontSize: 11.5, color: T.ink4 }}>All KanBots agent tasks route through this provider via the MAJK AI bridge.</div>
            </div>
          )}

          {/* Provider list */}
          {loading ? (
            <div style={{ color: T.ink3, fontSize: 13, textAlign: 'center', padding: '32px 0' }}>Loading MAJK providers…</div>
          ) : providers.length === 0 ? (
            <div style={{
              background: T.bgModal, border: `1px solid ${T.hair}`, borderRadius: 10,
              padding: '28px 20px', textAlign: 'center',
            }}>
              <div style={{ fontSize: 32, marginBottom: 10 }}>⚡</div>
              <div style={{ fontSize: 14, fontWeight: 600, color: T.ink1, marginBottom: 6 }}>No providers configured</div>
              <div style={{ fontSize: 12.5, color: T.ink3, lineHeight: 1.6 }}>
                Add an AI provider in MAJK Settings → LLM Providers.<br />
                KanBots will automatically use whichever provider is set as default.
              </div>
            </div>
          ) : (
            providers.map(p => {
              const isDefault = p.id === defaultProvider;
              const caps = Object.entries(p.capabilities ?? {}).filter(([, v]) => v).map(([k]) => k);
              return (
                <div key={p.id} style={{
                  background: T.bgModal,
                  border: `1px solid ${isDefault ? T.accentLine : T.hair}`,
                  borderRadius: 10, padding: '14px 16px',
                  display: 'flex', flexDirection: 'column', gap: 8,
                  transition: 'border-color 150ms',
                }}>
                  {/* Title row */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: T.ink1, flex: 1 }}>{p.name}</span>
                    <span style={{ fontSize: 10, color: T.ink3, fontFamily: T.mono }}>{p.id}</span>
                    {isDefault && (
                      <span style={{
                        fontSize: 10, fontWeight: 700,
                        background: T.accentSoft, color: KB_ORANGE,
                        border: `1px solid ${T.accentLine}`, borderRadius: 999,
                        padding: '2px 9px', flexShrink: 0,
                      }}>default</span>
                    )}
                  </div>

                  {/* Active model (when default) */}
                  {isDefault && defaultModel && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 11.5, color: T.ink3 }}>Active model</span>
                      <span style={{
                        fontSize: 11.5, background: T.bgBadge, border: `1px solid ${T.hair}`,
                        color: T.ink2, borderRadius: 6, padding: '2px 8px', fontFamily: T.mono,
                      }}>{defaultModel}</span>
                    </div>
                  )}

                  {/* Capability badges */}
                  {caps.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                      {caps.map(cap => (
                        <span key={cap} style={{
                          fontSize: 10.5, background: T.bgBadge, border: `1px solid ${T.hair}`,
                          color: T.ink3, borderRadius: 5, padding: '2px 7px',
                        }}>{cap}</span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}

          {/* Footer note */}
          <div style={{ fontSize: 11.5, color: T.ink3, textAlign: 'center', paddingTop: 4, lineHeight: 1.6 }}>
            Providers are managed in <strong style={{ color: T.ink2 }}>MAJK Settings → LLM Providers</strong>.<br />
            KanBots routes all agent LLM calls through MAJK’s active provider — no external API keys needed here.
          </div>
        </div>

        {/* FOOTER */}
        <div style={{
          flexShrink: 0, padding: '12px 22px',
          borderTop: `1px solid ${T.hairSoft}`,
          background: T.bgFooter,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <span style={{ fontSize: 11.5, color: T.ink3 }}>
            {count} provider{count !== 1 ? 's' : ''} registered in MAJK
          </span>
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
// REPO SCRIPTS MODAL
// ─────────────────────────────────────────────────────────────────────────────

const MAX_SCRIPT_BYTES = 4096;

interface RepoScriptFieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  helperText: string;
}

function RepoScriptField({ label, value, onChange, placeholder, helperText }: RepoScriptFieldProps) {
  const byteLen   = new TextEncoder().encode(value).length;
  const overLimit = byteLen > MAX_SCRIPT_BYTES;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <label style={{ fontSize: 12.5, fontWeight: 600, color: T.ink1, fontFamily: T.sans }}>
        {label}
      </label>
      <textarea
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        spellCheck={false}
        rows={3}
        style={{
          width: '100%',
          boxSizing: 'border-box',
          height: 60,
          background: T.bgInput,
          border: `1px solid ${overLimit ? 'var(--kb-red)' : T.hair}`,
          borderRadius: 6,
          padding: '8px 10px',
          color: T.ink1,
          fontSize: 12.5,
          fontFamily: T.mono,
          lineHeight: 1.6,
          resize: 'vertical',
          outline: 'none',
        }}
        onFocus={e => { e.currentTarget.style.borderColor = overLimit ? 'var(--kb-red)' : KB_ORANGE; }}
        onBlur={e => { e.currentTarget.style.borderColor = overLimit ? 'var(--kb-red)' : T.hair; }}
      />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <span style={{ fontSize: 11, color: T.ink4, lineHeight: 1.5, flex: 1 }}>{helperText}</span>
        <span style={{
          fontSize: 11, fontFamily: T.mono, flexShrink: 0,
          color: overLimit ? T.red : T.ink4,
          fontWeight: overLimit ? 700 : 400,
        }}>
          {byteLen.toLocaleString()} / {MAX_SCRIPT_BYTES.toLocaleString()} bytes
        </span>
      </div>
    </div>
  );
}

function RepoScriptsModal({ workspacePath, onClose }: { workspacePath: string; onClose: () => void }) {
  const [devServer,      setDevServer]      = useState('');
  const [setup,          setSetup]          = useState('');
  const [cleanup,        setCleanup]        = useState('');
  const [savedDevServer, setSavedDevServer] = useState('');
  const [savedSetup,     setSavedSetup]     = useState('');
  const [savedCleanup,   setSavedCleanup]   = useState('');
  const [configPath,     setConfigPath]     = useState('');
  const [loading,        setLoading]        = useState(true);
  const [saving,         setSaving]         = useState(false);
  const [saveError,      setSaveError]      = useState('');
  const [saveOk,         setSaveOk]         = useState(false);

  const overAny =
    new TextEncoder().encode(devServer).length > MAX_SCRIPT_BYTES ||
    new TextEncoder().encode(setup).length     > MAX_SCRIPT_BYTES ||
    new TextEncoder().encode(cleanup).length   > MAX_SCRIPT_BYTES;

  const isDirty =
    devServer !== savedDevServer ||
    setup     !== savedSetup     ||
    cleanup   !== savedCleanup;

  useEffect(() => {
    setLoading(true);
    import('./generated/client').then(({ client }) =>
      (client as any).getRepoScripts({ workspacePath })
    ).then((res: any) => {
      setDevServer(res.devServer ?? '');   setSavedDevServer(res.devServer ?? '');
      setSetup(res.setup ?? '');           setSavedSetup(res.setup ?? '');
      setCleanup(res.cleanup ?? '');       setSavedCleanup(res.cleanup ?? '');
      setConfigPath(res.configPath ?? '');
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [workspacePath]);

  const handleSave = async () => {
    if (overAny || saving) return;
    setSaving(true); setSaveError(''); setSaveOk(false);
    try {
      const { client } = await import('./generated/client');
      const res = await (client as any).saveRepoScripts({ workspacePath, devServer, setup, cleanup });
      if (res.ok) {
        setSavedDevServer(devServer);
        setSavedSetup(setup);
        setSavedCleanup(cleanup);
        setSaveOk(true);
        setTimeout(() => setSaveOk(false), 2000);
      } else {
        setSaveError(res.error ?? 'Save failed');
      }
    } catch (e) {
      setSaveError(String(e));
    } finally {
      setSaving(false);
    }
  };

  const displayPath = configPath
    ? configPath.replace(/^\/Users\/[^/]+/, '~')
    : (workspacePath ? workspacePath.replace(/^\/Users\/[^/]+/, '~') + '/.kanbots/config.json' : '.kanbots/config.json');

  const content = (
    <>
      {/* Backdrop */}
      <div onClick={onClose} style={{
        position: 'fixed', inset: 0, zIndex: 9998,
        background: 'rgba(0,0,0,0.5)',
        backdropFilter: 'blur(3px)',
        animation: 'kb-scrim-in 150ms ease',
      }} />

      {/* Dialog */}
      <div style={{
        position: 'fixed',
        top: '50%', left: '50%',
        transform: 'translate(-50%, -50%)',
        zIndex: 9999,
        width: 'min(640px, calc(100vw - 24px))',
        maxHeight: '92vh',
        display: 'flex', flexDirection: 'column',
        background: T.bgModal,
        border: `1px solid ${T.hair}`,
        borderRadius: 12,
        boxShadow: '0 32px 80px rgba(0,0,0,0.72)',
        animation: 'kb-modal-in 150ms ease',
        overflow: 'hidden',
        fontFamily: T.sans,
      }}>

        {/* HEADER */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '14px 18px 10px', flexShrink: 0,
          borderBottom: `1px solid ${T.hairSoft}`,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <KbLogo size={14} />
            <span style={{ fontSize: 13, color: T.ink3 }}>kanbots</span>
            <span style={{ fontSize: 13, color: T.ink4 }}>·</span>
            <span style={{ fontSize: 13, fontWeight: 600, color: T.ink1 }}>Repo scripts</span>
          </div>
          <button onClick={onClose} style={{
            width: 26, height: 26, borderRadius: 6,
            background: 'transparent', border: '1px solid transparent',
            color: T.ink3, cursor: 'pointer', fontSize: 17, lineHeight: 1,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
          onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = T.bgHov; }}
          onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'transparent'; }}
          >×</button>
        </div>

        {/* DESCRIPTION */}
        <div style={{ padding: '10px 18px 0', flexShrink: 0 }}>
          <p style={{ margin: 0, fontSize: 12, color: T.ink4, lineHeight: 1.6 }}>
            Shell commands that run inside the bound repo. Used by the in-app preview and by
            one-shot setup / cleanup actions in the command palette. Stored in{' '}
            <span style={{ fontFamily: T.mono, color: T.ink3 }}>.kanbots/config.json</span>{' '}
            and executed via the system shell.
          </p>
        </div>

        {/* SCRIPT FIELDS */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 18px 4px', display: 'flex', flexDirection: 'column', gap: 20 }}>
          {loading ? (
            <div style={{ padding: '32px 0', display: 'flex', justifyContent: 'center' }}>
              <span style={{
                width: 20, height: 20,
                border: `2px solid ${T.hair}`,
                borderTopColor: KB_ORANGE,
                borderRadius: '50%',
                display: 'inline-block',
                animation: 'kb-spin 0.7s linear infinite',
              }} />
            </div>
          ) : (
            <>
              <RepoScriptField
                label="Dev server"
                value={devServer}
                onChange={setDevServer}
                placeholder="pnpm dev"
                helperText="Used by the in-app preview when set, falls back to 'pnpm dev' otherwise."
              />
              <RepoScriptField
                label="Setup"
                value={setup}
                onChange={setSetup}
                placeholder="pnpm i"
                helperText="One-shot script run from the command palette. Use for 'pnpm i', env priming, etc."
              />
              <RepoScriptField
                label="Cleanup"
                value={cleanup}
                onChange={setCleanup}
                placeholder="rm -rf .turbo dist"
                helperText="One-shot script run from the command palette after you're done in this repo."
              />
            </>
          )}
        </div>

        {/* FOOTER */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '10px 18px',
          borderTop: `1px solid ${T.hairSoft}`,
          flexShrink: 0,
          gap: 10,
          marginTop: 4,
        }}>
          <span style={{
            fontSize: 10.5, fontFamily: T.mono, color: T.ink4,
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            maxWidth: 300, lineHeight: 1.4,
          }} title={configPath}>
            {loading ? '…' : `Saved to ${displayPath}. Dev-server change takes effect on next preview start.`}
          </span>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            {saveOk && (
              <span style={{ fontSize: 11.5, color: T.green, fontWeight: 600 }}>✓ Saved</span>
            )}
            {saveError && (
              <span style={{ fontSize: 11.5, color: T.red }} title={saveError}>Error saving</span>
            )}
            <button onClick={onClose} style={{
              background: 'transparent',
              border: `1px solid ${T.hair}`,
              borderRadius: 6,
              padding: '5px 14px',
              color: T.ink2, cursor: 'pointer', fontSize: 12,
              fontFamily: 'inherit',
            }}
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = T.bgHov; }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'transparent'; }}
            >Close</button>

            <button
              onClick={handleSave}
              disabled={saving || overAny || loading || !isDirty}
              style={{
                background: (saving || overAny || loading || !isDirty) ? T.accentSoft : KB_ORANGE,
                border: 'none',
                borderRadius: 6,
                padding: '5px 16px',
                color: (saving || overAny || loading || !isDirty) ? T.ink3 : '#fff',
                cursor: (saving || overAny || loading || !isDirty) ? 'not-allowed' : 'pointer',
                fontSize: 12, fontWeight: 600, fontFamily: 'inherit',
                display: 'flex', alignItems: 'center', gap: 6,
              }}
            >
              {saving ? (
                <>
                  <span style={{
                    width: 10, height: 10,
                    border: '2px solid rgba(255,255,255,0.3)',
                    borderTopColor: '#fff',
                    borderRadius: '50%', display: 'inline-block',
                    animation: 'kb-spin 0.7s linear infinite',
                  }} />
                  Saving…
                </>
              ) : 'Save'}
            </button>
          </div>
        </div>

      </div>
    </>
  );

  return ReactDOM.createPortal(content, document.body);
}

// ─────────────────────────────────────────────────────────────────────────────
// HOUSE RULES MODAL
// ─────────────────────────────────────────────────────────────────────────────

const MAX_RULES_BYTES = 8192;

// Markdown toolbar button data
const HR_TOOLBAR = [
  { id: 'bold',     label: 'B',   title: 'Bold',           style: { fontWeight: 700 as const }  },
  { id: 'italic',   label: 'I',   title: 'Italic',         style: { fontStyle: 'italic' as const } },
  { id: 'code',     label: '</>', title: 'Inline code',    style: { fontFamily: 'monospace' }   },
  { id: 'h2',       label: 'H2',  title: 'Heading 2',      style: {}                             },
  { id: 'h3',       label: 'H3',  title: 'Heading 3',      style: {}                             },
  { id: 'ul',       label: '≡',   title: 'Bullet list',    style: { fontSize: 16 }              },
  { id: 'ol',       label: '1.',  title: 'Numbered list',  style: {}                             },
  { id: 'quote',    label: '"',   title: 'Blockquote',     style: { fontSize: 16 }              },
  { id: 'link',     label: '🔗',  title: 'Link',           style: {}                             },
  { id: 'image',    label: '🖼',  title: 'Image',          style: {}                             },
] as const;

// Map toolbar id → markdown insertion
const HR_TOOLBAR_INSERT: Record<string, (sel: string) => { prefix: string; suffix: string; placeholder: string }> = {
  bold:   (sel) => ({ prefix: '**', suffix: '**',  placeholder: sel || 'bold text'   }),
  italic: (sel) => ({ prefix: '_',  suffix: '_',   placeholder: sel || 'italic text' }),
  code:   (sel) => ({ prefix: '`',  suffix: '`',   placeholder: sel || 'code'        }),
  h2:     (sel) => ({ prefix: '## ', suffix: '',   placeholder: sel || 'Heading'     }),
  h3:     (sel) => ({ prefix: '### ', suffix: '',  placeholder: sel || 'Heading'     }),
  ul:     (sel) => ({ prefix: '- ', suffix: '',    placeholder: sel || 'item'        }),
  ol:     (sel) => ({ prefix: '1. ', suffix: '',   placeholder: sel || 'item'        }),
  quote:  (sel) => ({ prefix: '> ', suffix: '',    placeholder: sel || 'quote'       }),
  link:   (sel) => ({ prefix: '[', suffix: '](url)', placeholder: sel || 'link text' }),
  image:  (sel) => ({ prefix: '![', suffix: '](url)', placeholder: sel || 'alt text' }),
};

function HouseRulesModal({ workspacePath, onClose }: { workspacePath: string; onClose: () => void }) {
  const [rules, setRules]             = useState('');
  const [savedRules, setSavedRules]   = useState('');
  const [configPath, setConfigPath]   = useState('');
  const [loading, setLoading]         = useState(true);
  const [saving, setSaving]           = useState(false);
  const [saveError, setSaveError]     = useState('');
  const [saveOk, setSaveOk]           = useState(false);
  const [preview, setPreview]         = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Byte count (UTF-8)
  const byteLen = new TextEncoder().encode(rules).length;
  const overLimit = byteLen > MAX_RULES_BYTES;

  // Load on mount
  useEffect(() => {
    setLoading(true);
    import('./generated/client').then(({ client }) => {
      return (client as any).getHouseRules({ workspacePath });
    }).then((res: any) => {
      setRules(res.rules ?? '');
      setSavedRules(res.rules ?? '');
      setConfigPath(res.configPath ?? '');
      setLoading(false);
    }).catch(() => {
      setLoading(false);
    });
  }, [workspacePath]);

  // Toolbar click: insert markdown syntax around selection
  const handleToolbar = (id: string) => {
    const ta = textareaRef.current;
    if (!ta) return;
    const start = ta.selectionStart ?? 0;
    const end   = ta.selectionEnd ?? 0;
    const sel   = rules.slice(start, end);
    const ins = HR_TOOLBAR_INSERT[id]?.(sel);
    if (!ins) return;
    const replacement = ins.prefix + (sel || ins.placeholder) + ins.suffix;
    const newVal = rules.slice(0, start) + replacement + rules.slice(end);
    setRules(newVal);
    // Restore focus + cursor after state update
    requestAnimationFrame(() => {
      ta.focus();
      const cursorPos = start + ins.prefix.length + (sel || ins.placeholder).length + ins.suffix.length;
      ta.setSelectionRange(cursorPos, cursorPos);
    });
  };

  const handleSave = async () => {
    if (overLimit || saving) return;
    setSaving(true); setSaveError(''); setSaveOk(false);
    try {
      const { client } = await import('./generated/client');
      const res = await (client as any).saveHouseRules({ workspacePath, rules });
      if (res.ok) {
        setSavedRules(rules);
        setSaveOk(true);
        setTimeout(() => setSaveOk(false), 2000);
      } else {
        setSaveError(res.error ?? 'Save failed');
      }
    } catch (e) {
      setSaveError(String(e));
    } finally {
      setSaving(false);
    }
  };

  const isDirty = rules !== savedRules;

  // Compact display path
  const displayPath = configPath
    ? configPath.replace(/^\/Users\/[^/]+/, '~')
    : (workspacePath ? workspacePath.replace(/^\/Users\/[^/]+/, '~') + '/.kanbots/config.json' : '.kanbots/config.json');

  const content = (
    <>
      {/* Backdrop */}
      <div onClick={onClose} style={{
        position: 'fixed', inset: 0, zIndex: 9998,
        background: 'rgba(0,0,0,0.5)',
        backdropFilter: 'blur(3px)',
        animation: 'kb-scrim-in 150ms ease',
      }} />

      {/* Dialog */}
      <div style={{
        position: 'fixed',
        top: '50%', left: '50%',
        transform: 'translate(-50%, -50%)',
        zIndex: 9999,
        width: 'min(640px, calc(100vw - 24px))',
        maxHeight: '92vh',
        display: 'flex', flexDirection: 'column',
        background: T.bgModal,
        border: `1px solid ${T.hair}`,
        borderRadius: 12,
        boxShadow: '0 32px 80px rgba(0,0,0,0.72)',
        animation: 'kb-modal-in 150ms ease',
        overflow: 'hidden',
        fontFamily: T.sans,
      }}>

        {/* HEADER */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '14px 18px 10px', flexShrink: 0,
          borderBottom: `1px solid ${T.hairSoft}`,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <KbLogo size={14} />
            <span style={{ fontSize: 13, color: T.ink3 }}>kanbots</span>
            <span style={{ fontSize: 13, color: T.ink4 }}>·</span>
            <span style={{ fontSize: 13, fontWeight: 600, color: T.ink1 }}>House rules</span>
          </div>
          <button onClick={onClose} style={{
            width: 26, height: 26, borderRadius: 6,
            background: 'transparent', border: '1px solid transparent',
            color: T.ink3, cursor: 'pointer', fontSize: 17, lineHeight: 1,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
          onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = T.bgHov; }}
          onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'transparent'; }}
          >×</button>
        </div>

        {/* DESCRIPTION */}
        <div style={{ padding: '10px 18px 0', flexShrink: 0 }}>
          <p style={{ margin: 0, fontSize: 12, color: T.ink4, lineHeight: 1.6 }}>
            House rules are included at the start of every agent prompt for this workspace.
            Use them to set conventions, style guides, or constraints for your AI agents.
          </p>
        </div>

        {/* TOOLBAR + EDITOR */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '12px 18px 0', display: 'flex', flexDirection: 'column', gap: 0 }}>

          {/* Toolbar row */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 1,
            background: T.bgInput, border: `1px solid ${T.hair}`,
            borderBottom: 'none',
            borderRadius: '6px 6px 0 0',
            padding: '4px 6px',
            flexWrap: 'wrap',
          }}>
            {HR_TOOLBAR.map((btn) => (
              <button
                key={btn.id}
                title={btn.title}
                disabled={preview}
                onClick={() => handleToolbar(btn.id)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  borderRadius: 4,
                  padding: '3px 7px',
                  color: preview ? T.ink4 : T.ink2,
                  cursor: preview ? 'default' : 'pointer',
                  fontSize: 12,
                  fontFamily: 'inherit',
                  lineHeight: 1,
                  minWidth: 26,
                  ...btn.style,
                }}
                onMouseEnter={e => { if (!preview) (e.currentTarget as HTMLButtonElement).style.background = T.bgHov; }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'transparent'; }}
              >{btn.label}</button>
            ))}
            {/* Separator */}
            <div style={{ width: 1, height: 16, background: T.hair, margin: '0 4px' }} />
            {/* Preview toggle */}
            <button
              onClick={() => setPreview(p => !p)}
              style={{
                background: preview ? T.bgHov : 'transparent',
                border: preview ? `1px solid ${T.hair}` : '1px solid transparent',
                borderRadius: 4, padding: '3px 8px',
                color: preview ? KB_ORANGE : T.ink3,
                cursor: 'pointer', fontSize: 11.5, fontFamily: 'inherit',
              }}
              onMouseEnter={e => { if (!preview) (e.currentTarget as HTMLButtonElement).style.background = T.bgHov; }}
              onMouseLeave={e => { if (!preview) (e.currentTarget as HTMLButtonElement).style.background = 'transparent'; }}
            >Preview</button>
          </div>

          {/* Editor / Preview area */}
          {preview ? (
            <div style={{
              background: T.bgInput,
              border: `1px solid ${T.hair}`,
              borderRadius: '0 0 6px 6px',
              padding: '12px 14px',
              minHeight: 240,
              color: T.ink1,
              fontSize: 13,
              lineHeight: 1.7,
              fontFamily: T.sans,
              whiteSpace: 'pre-wrap',
              overflowY: 'auto',
            }}>
              {rules
                ? rules
                : <span style={{ color: T.ink4, fontStyle: 'italic' }}>Nothing to preview</span>
              }
            </div>
          ) : (
            <div style={{ position: 'relative' }}>
              <textarea
                ref={textareaRef}
                value={rules}
                onChange={e => setRules(e.target.value)}
                placeholder={`# House rules\n\n- Always write tests for new features\n- Keep functions under 50 lines\n- Use TypeScript strict mode\n- Commit messages: type(scope): description`}
                spellCheck={false}
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  minHeight: 240,
                  background: T.bgInput,
                  border: `1px solid ${overLimit ? 'var(--kb-red)' : T.hair}`,
                  borderRadius: '0 0 6px 6px',
                  padding: '12px 14px',
                  color: T.ink1,
                  fontSize: 13,
                  fontFamily: T.mono,
                  lineHeight: 1.7,
                  resize: 'vertical',
                  outline: 'none',
                }}
                onFocus={e => { e.currentTarget.style.borderColor = overLimit ? 'var(--kb-red)' : KB_ORANGE; }}
                onBlur={e => { e.currentTarget.style.borderColor = overLimit ? 'var(--kb-red)' : T.hair; }}
                disabled={loading}
              />
            </div>
          )}

          {/* Below textarea: "No rules set" hint + byte counter */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '6px 2px 12px',
          }}>
            {!rules && !loading ? (
              <span style={{ fontSize: 11.5, color: T.ink4, fontStyle: 'italic' }}>
                No rules set — agents will use their default behaviour.
              </span>
            ) : (
              <span />
            )}
            <span style={{
              fontSize: 11, fontFamily: T.mono,
              color: overLimit ? T.red : T.ink4,
              fontWeight: overLimit ? 700 : 400,
            }}>
              {byteLen.toLocaleString()} / {MAX_RULES_BYTES.toLocaleString()} bytes
            </span>
          </div>
        </div>

        {/* FOOTER */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '10px 18px',
          borderTop: `1px solid ${T.hairSoft}`,
          flexShrink: 0,
          gap: 10,
        }}>
          {/* Path hint */}
          <span style={{
            fontSize: 10.5, fontFamily: T.mono, color: T.ink4,
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            maxWidth: 260,
          }} title={configPath}>
            {loading ? '…' : displayPath}
          </span>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            {/* Save feedback */}
            {saveOk && (
              <span style={{ fontSize: 11.5, color: T.green, fontWeight: 600 }}>✓ Saved</span>
            )}
            {saveError && (
              <span style={{ fontSize: 11.5, color: T.red }} title={saveError}>Error saving</span>
            )}

            {/* Close */}
            <button onClick={onClose} style={{
              background: 'transparent',
              border: `1px solid ${T.hair}`,
              borderRadius: 6,
              padding: '5px 14px',
              color: T.ink2, cursor: 'pointer', fontSize: 12,
              fontFamily: 'inherit',
            }}
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = T.bgHov; }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'transparent'; }}
            >Close</button>

            {/* Save */}
            <button
              onClick={handleSave}
              disabled={saving || overLimit || loading || !isDirty}
              style={{
                background: (saving || overLimit || loading || !isDirty) ? T.accentSoft : KB_ORANGE,
                border: 'none',
                borderRadius: 6,
                padding: '5px 16px',
                color: (saving || overLimit || loading || !isDirty) ? T.ink3 : '#fff',
                cursor: (saving || overLimit || loading || !isDirty) ? 'not-allowed' : 'pointer',
                fontSize: 12,
                fontWeight: 600,
                fontFamily: 'inherit',
                display: 'flex', alignItems: 'center', gap: 6,
              }}
            >
              {saving ? (
                <>
                  <span style={{
                    width: 10, height: 10,
                    border: '2px solid rgba(255,255,255,0.3)',
                    borderTopColor: '#fff',
                    borderRadius: '50%',
                    display: 'inline-block',
                    animation: 'kb-spin 0.7s linear infinite',
                  }} />
                  Saving…
                </>
              ) : 'Save'}
            </button>
          </div>
        </div>

      </div>
    </>
  );

  return ReactDOM.createPortal(content, document.body);
}

// (CloudModal removed — cloud auth is no longer supported;
//  all AI tasks route through MAJK providers API)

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
        background: selected ? T.accentSoft : (hov ? T.bgHov : T.bgCard),
        border: `1.5px solid ${selected ? KB_ORANGE : (hov ? T.hair : T.hairSoft)}`,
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

  // Live MAJK providers for model dropdown
  const { data: apProvData } = useGetProviders();
  const apProviders = (apProvData?.providers ?? []) as { id: string; name: string }[];
  const apDefaultProvider = apProvData?.defaultProvider ?? '';
  const apDefaultModel    = apProvData?.defaultModel ?? '';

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
    background: T.bgInput, border: `1px solid ${T.hair}`,
    color: T.ink2, borderRadius: 6, padding: '4px 8px',
    fontSize: 11.5, fontFamily: 'inherit', cursor: 'pointer', outline: 'none',
  };

  const canStart = selected.size > 0 && tab === 'feature';

  const content = (
    <>
      {/* Backdrop */}
      <div onClick={onClose} style={{
        position: 'fixed', inset: 0, zIndex: 9998,
        background: 'rgba(0,0,0,0.5)',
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
        background: T.bgModal,
        border: `1px solid ${T.hair}`,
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
                    background: T.bgBadge, color: T.ink4,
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
                  <span style={{ fontSize: 11, color: T.ink4, fontWeight: 600, letterSpacing: '0.04em' }}>provider</span>
                  <select style={selStyle}>
                    {apProviders.length === 0 ? (
                      <option value="">⚡ MAJK default (none configured)</option>
                    ) : (
                      <>
                        <option value="">
                          ⚡ MAJK default{apDefaultProvider ? ` (${apDefaultProvider}` : ''}{apDefaultModel ? ` / ${apDefaultModel})` : (apDefaultProvider ? ')' : '')}
                        </option>
                        {apProviders.map(p => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </>
                    )}
                  </select>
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
          flexShrink: 0, background: T.bgFooter, gap: 10,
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
              background: canStart ? KB_ORANGE : T.accentSoft,
              color: canStart ? '#fff' : T.ink3,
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
  { id: 'archive',       icon: '📦', label: 'Archive'         },
  { id: 'stats',         icon: '📊', label: 'Stats & cost'    },
  { id: 'providers',     icon: '⚡', label: 'MAJK Providers'  },
  { id: 'houserules',    icon: '📜', label: 'House rules',   active: true },
  { id: 'reposcripts',   icon: '>_', label: 'Repo scripts', mono: true   },
  { id: 'repos',         icon: '📋', label: 'Repos'           },
  { id: 'cardtemplates', icon: '⊞',  label: 'Card templates'  },
  { id: 'settings',      icon: '⚙️', label: 'Settings'        },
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
        background: T.bgModal,
        border: `1px solid ${T.hair}`,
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
      <div style={{ height: 1, background: T.hair }} />

      {/* Pinned bottom card */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10,
        padding: '10px 14px',
        cursor: 'pointer',
      }}
      onMouseEnter={e => (e.currentTarget.style.background = T.bgHov)}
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
          <div style={{ fontSize: 13, fontWeight: 700, color: T.ink1, marginBottom: 2 }}>you</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: T.ink3 }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: T.green, flexShrink: 0, display: 'inline-block' }} />
            0 runs · {totalIssues} issues
          </div>
        </div>

        {/* ⌘K badge */}
        <span style={{
          fontFamily: T.mono, fontSize: 9.5, color: T.ink4,
          background: T.bgBadge, border: `1px solid ${T.hairSoft}`,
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
        background: active ? T.accentA12 : (hov ? T.bgHov : 'transparent'),
        border: 'none',
        color: active ? KB_ORANGE : T.ink2,
        fontSize: 13, cursor: 'pointer', fontFamily: 'inherit',
        textAlign: 'left',
        transition: 'background 80ms ease',
      }}
    >
      <span style={{
        fontSize: mono ? 11 : 14, width: 18, textAlign: 'center', flexShrink: 0,
        fontFamily: mono ? T.mono : 'inherit',
        color: active ? KB_ORANGE : T.ink4,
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
  const [activeRunIds, setActiveRunIds] = useState<Record<string, string>>({});
  // Use faster polling when there are active runs (to pick up REVIEW auto-move quickly)
  const hasActiveRuns = Object.keys(activeRunIds).length > 0;
  const issuesQ     = useGetIssues({ workspacePath }, { refetchInterval: hasActiveRuns ? 2000 : 5000 });
  const updateIssue = useUpdateIssue();
  const deleteIssue = useDeleteIssue();
  const createIssue = useCreateIssue();
  const infoQ       = useGetWorkspaceInfo({ workspacePath });
  const statsQ      = useGetStats({ workspacePath });
  const providersQ  = useGetProviders();

  const [dialog, setDialog]         = useState<{ issue?: Issue; status: ColId } | null>(null);
  const [showAutopilot, setShowAutopilot] = useState(false);
  const [showWsMenu, setShowWsMenu] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQ, setSearchQ]       = useState('');
  const [dragActiveId, setDragActiveId] = useState<string | null>(null);
  const [showTweaks, setShowTweaks] = useState(false);
  const [showArchive, setShowArchive] = useState(false);
  const [archivedPreview, setArchivedPreview] = useState<ArchivedIssue | null>(null);

  // ── Archive hooks ─────────────────────────────────────────────────────────
  const archiveIssueHook = useArchiveIssue();

  // ── Tweaks state ─────────────────────────────────────────────────────────
  const DEFAULT_TWEAKS: TweaksState = {
    theme: 'sync', accentHue: 65,
    sidebarVisible: true, decisionTrayVisible: true,
    perRun: '', perSession: '', notifyAgentFinish: true,
  };
  const [tweaks, setTweaks] = useState<TweaksState>(DEFAULT_TWEAKS);
  const tweaksQ    = useGetTweaks({ workspacePath });
  const saveTweaks = useSaveTweaks();

  // ── Agent dispatch state ──────────────────────────────────────────────────
  // activeRunIds is declared above next to issuesQ so refetchInterval reacts to it
  const dispatchAgentHook = useDispatchAgent();
  // usePollAgentRun is used inside AgentRunPanel directly; we keep the hook here
  // only to prevent TS complaining about unused import
  const _unusedPollHook = usePollAgentRun; // eslint-disable-line @typescript-eslint/no-unused-vars

  // ── Toast system ─────────────────────────────────────────────────────────
  const [toasts, setToasts] = useState<{ id: string; msg: string; type: 'success' | 'error' | 'info' }[]>([]);
  const showToast = useCallback((msg: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Math.random().toString(36).slice(2);
    setToasts(t => [...t, { id, msg, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 4000);
  }, []);

  // Load persisted tweaks on mount
  useEffect(() => {
    if (tweaksQ.loading || !tweaksQ.data) return;
    const d = tweaksQ.data;
    setTweaks({
      theme:               (['dark','light','paper','sync'].includes(d.theme as string)
                             ? d.theme as TweaksState['theme']
                             : 'sync'),
      accentHue:           d.accentHue ?? 65,
      sidebarVisible:      d.sidebarVisible ?? true,
      decisionTrayVisible: d.decisionTrayVisible ?? true,
      perRun:              d.perRun  ?? '',
      perSession:          d.perSession ?? '',
      notifyAgentFinish:   d.notifyAgentFinish ?? true,
    });
  }, [tweaksQ.loading]);

  // Apply accent hue CSS var whenever it changes
  useEffect(() => {
    const root = document.getElementById('kb-root');
    if (root) root.style.setProperty('--kb-accent-hue', String(tweaks.accentHue));
    document.documentElement.style.setProperty('--kb-accent-hue', String(tweaks.accentHue));
  }, [tweaks.accentHue]);

  // Apply theme override from Tweaks panel (Rule 3 + Rule 4 reset)
  useEffect(() => {
    if (tweaks.theme === 'sync') {
      // Rule 4 reset: user returned to auto-sync → clear override, re-apply Majk theme
      try { sessionStorage.removeItem(KB_OVERRIDE_KEY); } catch { /* ignore */ }
      applyKbTheme(readMajkTheme());
    } else {
      // Rule 3: user chose a manual theme → write override for this session only
      try { sessionStorage.setItem(KB_OVERRIDE_KEY, tweaks.theme); } catch { /* ignore */ }
      applyKbTheme(tweaks.theme);
    }
  }, [tweaks.theme]);

  const handleTweaksChange = useCallback((patch: Partial<TweaksState>) => {
    setTweaks(prev => {
      const next = { ...prev, ...patch };
      // Debounce-free save — each change immediately persists
      saveTweaks.mutate({
        workspacePath,
        theme:               next.theme,
        accentHue:           next.accentHue,
        sidebarVisible:      next.sidebarVisible,
        decisionTrayVisible: next.decisionTrayVisible,
        perRun:              next.perRun,
        perSession:          next.perSession,
        notifyAgentFinish:   next.notifyAgentFinish,
      }).catch(() => { /* non-fatal */ });
      return next;
    });
  }, [workspacePath, saveTweaks]);

  const handleTweaksReset = useCallback(() => {
    setTweaks(DEFAULT_TWEAKS);
    saveTweaks.mutate({ workspacePath, ...DEFAULT_TWEAKS }).catch(() => { /* non-fatal */ });
  }, [workspacePath, saveTweaks]);

  const handleSaveBudgets = useCallback((perRun: string, perSession: string) => {
    setTweaks(prev => ({ ...prev, perRun, perSession }));
    saveTweaks.mutate({ workspacePath, perRun, perSession }).catch(() => { /* non-fatal */ });
  }, [workspacePath, saveTweaks]);

  // Live provider/cost data for top bar
  const activeProvider  = providersQ.data?.defaultProvider ?? '';
  const activeModel     = providersQ.data?.defaultModel ?? '';
  const runsToday       = (statsQ.data as any)?.runsToday ?? 0;

  const rawIssues: Issue[]  = (issuesQ.data?.issues ?? []) as Issue[];
  const projectName         = workspacePath.split('/').pop() ?? workspacePath;
  const branch              = (infoQ.data as any)?.branch ?? 'main';
  const dbFound: boolean    = (issuesQ.data as any)?.dbFound ?? true;
  const totalIssues         = rawIssues.length;

  const filtered = rawIssues.filter(i => !searchQ || i.title.toLowerCase().includes(searchQ.toLowerCase()));

  const selectedIssue = useMemo(
    () => filtered.find(i => i.id === selectedId) ?? (archivedPreview as Issue | null),
    [filtered, selectedId, archivedPreview]
  );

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

  const handleArchive = useCallback(async (id: string) => {
    await archiveIssueHook.mutate({ workspacePath, number: parseInt(id) });
    if (selectedId === id) setSelectedId(null);
    issuesQ.refetch();
    showToast('Task archived', 'success');
  }, [workspacePath, selectedId, archiveIssueHook, issuesQ, showToast]);

  const handleDispatch = useCallback(async (id: string) => {
    // Move to inProgress on dispatch (simulates dispatching an agent)
    await updateIssue.mutate({ workspacePath, number: parseInt(id), status: 'inProgress' });
    issuesQ.refetch();
  }, [workspacePath]);

  const handleAgentApprove = useCallback(async (issueId: string) => {
    // Move to done when agent finishes and user approves
    await updateIssue.mutate({ workspacePath, number: parseInt(issueId), status: 'done' });
    setActiveRunIds(prev => { const next = { ...prev }; delete next[issueId]; return next; });
    issuesQ.refetch();
    showToast('Task moved to Done ✓', 'success');
  }, [workspacePath, showToast]);

  const handleAgentRetry = useCallback(async (issueId: string) => {
    // Clear old run and re-dispatch
    const issue = rawIssues.find(i => i.id === issueId);
    if (!issue) return;
    try {
      const result = await dispatchAgentHook.mutate({
        workspacePath,
        issueNumber: parseInt(issueId),
        title: issue.title,
        body: issue.body || '',
      });
      if (result?.runId) {
        setActiveRunIds(prev => ({ ...prev, [issueId]: result.runId }));
        showToast('Agent re-dispatched', 'info');
      }
    } catch (err) {
      showToast(`Retry failed: ${String(err)}`, 'error');
    }
  }, [workspacePath, rawIssues, dispatchAgentHook, showToast]);

  const handleSave = useCallback(async (data: Partial<Issue> & { title: string; startMode?: 'spec' | 'dispatch' | 'queue' }) => {
    console.log('[KanBots] handleSave:', { startMode: data.startMode, status: data.status, title: data.title });
    if (dialog?.issue) {
      await updateIssue.mutate({
        workspacePath, number: parseInt(dialog.issue.id),
        title: data.title, body: data.body || '',
        status: data.status || dialog.issue.status,
        priority: data.priority || dialog.issue.priority || 'p2',
        type: data.issueType || dialog.issue.issueType || 'feature',
      });
    } else {
      const created = await createIssue.mutate({
        workspacePath, title: data.title, body: data.body || '',
        status: data.status || 'todo', priority: data.priority || 'p2',
        type: data.issueType || 'feature',
      });
      console.log('[KanBots] createIssue result:', created);

      // Auto-dispatch if user chose "Create & dispatch"
      if (data.startMode === 'dispatch' && created?.issue?.id) {
        const issueId = created.issue.id;
        try {
          const result = await dispatchAgentHook.mutate({
            workspacePath,
            issueNumber: parseInt(issueId),
            title: data.title,
            body: data.body || '',
          });
          if (result?.runId) {
            setActiveRunIds(prev => ({ ...prev, [issueId]: result.runId }));
            showToast(`Agent dispatched for: ${data.title}`, 'success');
            // Fast refetch: backend already set status=inProgress in DB before returning
            issuesQ.refetch();
            // Second refetch after a short delay to catch any race conditions
            setTimeout(() => issuesQ.refetch(), 1200);
          }
        } catch (err) {
          showToast(`Failed to dispatch agent: ${String(err)}`, 'error');
        }
      }
    }
    issuesQ.refetch();
  }, [dialog, workspacePath, dispatchAgentHook, issuesQ, showToast]);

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
        {/* Sidebar — hidden when tweaks.sidebarVisible is false */}
        {tweaks.sidebarVisible && (
          <Sidebar workspacePath={workspacePath} onSwitchWorkspace={onBack} totalIssues={totalIssues} onArchiveOpen={() => setShowArchive(true)} />
        )}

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
            {/* Active provider + runs today */}
            <div style={{
              height: 28, padding: '0 11px', background: T.bgInput, border: `1px solid ${T.hair}`,
              borderRadius: 7, display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, flexShrink: 0,
            }}>
              <span style={{ color: T.accent }}>⚡</span>
              {activeProvider ? (
                <>
                  <span style={{ color: T.ink1, fontWeight: 600, maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {activeProvider}
                  </span>
                  {activeModel && (
                    <span style={{ fontFamily: T.mono, fontSize: 10.5, color: T.ink3, background: T.bgBadge, padding: '1px 5px', borderRadius: 3 }}>
                      {activeModel.length > 20 ? activeModel.slice(0, 18) + '…' : activeModel}
                    </span>
                  )}
                </>
              ) : (
                <span style={{ color: T.ink3 }}>No provider</span>
              )}
              {runsToday > 0 && (
                <>
                  <span style={{ color: T.hair }}>·</span>
                  <span style={{ fontFamily: T.mono, color: T.ink2, fontWeight: 600 }}>{runsToday}</span>
                  <span style={{ color: T.ink3 }}>runs today</span>
                </>
              )}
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

            {/* Tweaks */}
            <button
              onClick={() => setShowTweaks(o => !o)}
              title="Tweaks (⌃T)"
              style={{
                height: 28, padding: '0 10px',
                display: 'inline-flex', alignItems: 'center', gap: 5,
                background: showTweaks ? T.accentSoft : T.bgInput,
                border: `1px solid ${showTweaks ? T.accentLine : T.hair}`,
                borderRadius: 7, fontSize: 12, color: showTweaks ? T.accent : T.ink2,
                cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0,
                transition: 'border-color 120ms, color 120ms, background 120ms',
              }}
              onMouseEnter={e => { if (!showTweaks) { (e.currentTarget as HTMLButtonElement).style.borderColor = KB_ORANGE; (e.currentTarget as HTMLButtonElement).style.color = T.ink1; } }}
              onMouseLeave={e => { if (!showTweaks) { (e.currentTarget as HTMLButtonElement).style.borderColor = T.hair; (e.currentTarget as HTMLButtonElement).style.color = T.ink2; } }}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="3"/><path d="M19.07 4.93l-1.41 1.41M4.93 4.93l1.41 1.41M4.93 19.07l1.41-1.41M19.07 19.07l-1.41-1.41M12 2v2M12 20v2M2 12h2M20 12h2"/>
              </svg>
              Tweaks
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
                    onArchive={handleArchive}
                    onEdit={issue => setDialog({ issue, status: STATUS_TO_COL[issue.status] ?? col.id })}
                    onAdd={() => setDialog({ status: col.id })}
                    dragActiveId={dragActiveId}
                    activeRunIds={activeRunIds}
                  />
                ))
              )}
            </div>

            {/* Detail panel */}
            {selectedIssue && (
              <DetailPanel
                issue={selectedIssue}
                workspacePath={workspacePath}
                onClose={() => { setSelectedId(null); setArchivedPreview(null); }}
                onEdit={issue => { setSelectedId(null); setArchivedPreview(null); setDialog({ issue, status: STATUS_TO_COL[issue.status] ?? 'todo' }); }}
                onDispatch={handleDispatch}
                activeRunId={activeRunIds[selectedIssue.id]}
                onAgentApprove={handleAgentApprove}
                onAgentRetry={handleAgentRetry}
                onAgentDone={(_issueId, _success) => { issuesQ.refetch(); }}
              />
            )}
          </div>
        </div>

        {/* Tweaks panel — slides in from right, sibling of main area */}
        {showTweaks && (
          <TweaksPanel
            tweaks={tweaks}
            onClose={() => setShowTweaks(false)}
            onReset={handleTweaksReset}
            onChange={handleTweaksChange}
            onSaveBudgets={handleSaveBudgets}
          />
        )}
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

      {/* Archive modal */}
      {showArchive && (
        <ArchiveModal
          workspacePath={workspacePath}
          onClose={() => setShowArchive(false)}
          onUnarchived={() => { issuesQ.refetch(); showToast('Task moved back to board', 'success'); }}
          onOpenIssue={issue => {
            setArchivedPreview(issue);
            setSelectedId(null);
            setShowArchive(false);
          }}
        />
      )}

      {/* Toast notifications — bottom-right, auto-dismiss 4s */}
      {toasts.length > 0 && ReactDOM.createPortal(
        <div style={{
          position: 'fixed', bottom: 24, right: 24,
          display: 'flex', flexDirection: 'column', gap: 8,
          zIndex: 10000, pointerEvents: 'none',
        }}>
          {toasts.map(t => (
            <div key={t.id} style={{
              padding: '10px 16px', borderRadius: 8,
              fontSize: 13, fontWeight: 500,
              background: t.type === 'success' ? '#1e3a22' : t.type === 'error' ? '#3a1e1e' : '#1e2a3a',
              border: `1px solid ${t.type === 'success' ? '#4caf50' : t.type === 'error' ? '#f44336' : '#3a7bd5'}`,
              color: t.type === 'success' ? '#81c784' : t.type === 'error' ? '#ef9a9a' : '#90caf9',
              boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
              animation: 'kb-slide-in 200ms ease',
              maxWidth: 320,
            }}>
              {t.type === 'success' ? '✓ ' : t.type === 'error' ? '✖ ' : 'ℹ '}{t.msg}
            </div>
          ))}
        </div>,
        document.body
      )}
    </DndContext>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// THEME SYSTEM
//
// Rule 1 — Always sync with Majk on load:
//   Read ?majk_theme= URL param (injected by Majk) → apply. Clear any old
//   session override first so every fresh load starts from Majk's state.
//
// Rule 2 — Live sync while open:
//   Watch prefers-color-scheme (Majk mirrors the OS/user choice in real-time).
//   Also listen for postMessage from the Majk parent frame if it sends one.
//   Only apply if there is NO session override active.
//
// Rule 3 — User manual override (current session only):
//   When the user picks Dark / Light / Paper in the Tweaks panel we write
//   sessionStorage 'kb-override' = 'dark' | 'light' | 'paper'.
//   Live-sync events check for this key and skip updating.
//
// Rule 4 — On next load, always reset:
//   The very first thing the module does (below) is clear 'kb-override' so the
//   next page-load always starts fresh from Majk's theme.
// ─────────────────────────────────────────────────────────────────────────────

const KB_OVERRIDE_KEY = 'kb-override';

// ── Rule 4: clear any override from the previous session immediately ──────────
try { sessionStorage.removeItem(KB_OVERRIDE_KEY); } catch { /* ssr guard */ }

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Read Majk's current theme from the URL param it injects into the iframe. */
function readMajkTheme(): 'dark' | 'light' {
  try {
    const id = new URLSearchParams(window.location.search).get('majk_theme') ?? '';
    if (id.startsWith('dark')) return 'dark';
    if (id === 'light')        return 'light';
  } catch { /* ignore */ }
  // Fallback: match the OS colour scheme (Majk inherits this by default)
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch { /* ignore */ }
  return 'dark'; // safe default — matches Majk's own default
}

/** Apply a theme value to #kb-root and <html> so portals also get vars. */
function applyKbTheme(theme: 'dark' | 'light' | 'paper') {
  const isDark  = theme === 'dark';
  const isPaper = theme === 'paper';
  const add     = isDark ? 'kb-dark' : 'kb-light';
  const remove  = isDark ? ['kb-light', 'kb-paper'] : isPaper ? ['kb-dark'] : ['kb-dark', 'kb-paper'];

  for (const el of [document.getElementById('kb-root'), document.documentElement]) {
    if (!el) continue;
    el.classList.remove(...remove);
    el.classList.add(add);
    if (isPaper) el.classList.add('kb-paper');
    else         el.classList.remove('kb-paper');
  }
}

// ── Rule 1: apply Majk theme synchronously at module-eval (zero flash) ────────
const _majkThemeOnLoad = readMajkTheme();
applyKbTheme(_majkThemeOnLoad);
const INITIAL_KB_CLASS = _majkThemeOnLoad === 'dark' ? 'kb-dark' : 'kb-light';

// ── React hook: Rules 1 + 2 (live sync) ──────────────────────────────────────
function useKbTheme() {
  // Rule 1 — confirm on mount (PluginThemeProvider may have a more accurate read)
  const { isDark: pluginIsDark, isReady } = usePluginTheme();
  useLayoutEffect(() => {
    // Only apply if no manual override is active in this session
    if (sessionStorage.getItem(KB_OVERRIDE_KEY)) return;
    if (isReady) applyKbTheme(pluginIsDark ? 'dark' : 'light');
  }, [pluginIsDark, isReady]);

  // Rule 2 — live sync via OS prefers-color-scheme changes
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    function onChange(e: MediaQueryListEvent) {
      if (sessionStorage.getItem(KB_OVERRIDE_KEY)) return; // Rule 3 guard
      applyKbTheme(e.matches ? 'dark' : 'light');
    }
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Rule 2 — live sync via postMessage from Majk parent frame (future-proof)
  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (sessionStorage.getItem(KB_OVERRIDE_KEY)) return; // Rule 3 guard
      try {
        const d = e.data as Record<string, unknown>;
        if (d?.type === 'majk:theme-change') {
          const id   = d.themeId as string | undefined;
          const dark = d.isDark  as boolean | undefined;
          if (typeof dark === 'boolean')   { applyKbTheme(dark ? 'dark' : 'light'); return; }
          if (typeof id   === 'string')    { applyKbTheme(id.startsWith('dark') ? 'dark' : 'light'); return; }
        }
        if (d?.theme === 'dark')  { applyKbTheme('dark');  return; }
        if (d?.theme === 'light') { applyKbTheme('light'); return; }
      } catch { /* ignore */ }
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);
}

// ─────────────────────────────────────────────────────────────────────────────
// ROOT
// ─────────────────────────────────────────────────────────────────────────────

function AppInner() {
  // Sync with Majk's active theme (dark / light)
  useKbTheme();
  // Start with the localStorage value as an optimistic initial state,
  // but immediately verify/override with the backend-persisted value.
  const [workspace, setWorkspace] = useState<string | null>(null);
  const [recents, setRecents] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const setWsMutation      = useSetWorkspace();
  const saveWsMutation     = useSaveWorkspace();
  const savedWorkspaceQ    = useGetSavedWorkspace({});

  // On mount: load the backend-persisted workspace (survives iframe reloads)
  useEffect(() => {
    if (savedWorkspaceQ.loading) return;
    const data = savedWorkspaceQ.data;
    const last = data?.lastWorkspace ?? '';
    const savedRecents = (data?.recents ?? []) as string[];
    setRecents(savedRecents);
    if (last) {
      setWorkspace(last);
      // Silently call setWorkspace on the backend to re-activate the path
      setWsMutation.mutate({ path: last }).catch(() => { /* non-fatal */ });
    }
    setHydrated(true);
  }, [savedWorkspaceQ.loading]);

  const handleSelect = useCallback(async (p: string) => {
    const newRecents = [p, ...recents.filter(r => r !== p)].slice(0, 8);
    setRecents(newRecents);
    // Persist to backend file (survives restarts, not tied to localStorage/origin)
    try { await saveWsMutation.mutate({ path: p, recents: newRecents }); } catch { /* non-fatal */ }
    // Also tell the backend the active workspace
    try { await setWsMutation.mutate({ path: p }); } catch { /* non-fatal */ }
    setWorkspace(p);
  }, [recents, saveWsMutation, setWsMutation]);

  // Show a minimal loading state while we read the backend state
  if (!hydrated) {
    return (
      <div id="kb-root" className={INITIAL_KB_CLASS} style={{
        width: '100%', height: '100vh',
        background: KB_BG,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontFamily: T.sans,
      }}>
        <span style={{
          width: 20, height: 20,
          border: `2px solid ${T.accentSoft}`,
          borderTopColor: KB_ORANGE,
          borderRadius: '50%',
          display: 'inline-block',
          animation: 'kb-spin 0.7s linear infinite',
        }} />
      </div>
    );
  }

  if (!workspace) return <div id="kb-root" className={INITIAL_KB_CLASS}><WorkspacePicker onSelect={handleSelect} recents={recents} /></div>;
  return <div id="kb-root" className={INITIAL_KB_CLASS}><Board workspacePath={workspace} onBack={() => setWorkspace(null)} /></div>;
}

export default function App() {
  return (
    <PluginThemeProvider>
      <AppInner />
    </PluginThemeProvider>
  );
}
