# KanBots Board Plugin — Design

## Goal

Show the **exact** KanBots app inside MAJK — pixel-identical to opening the KanBots desktop app directly. No custom wrapper, no padding, no borders, no re-implementation.

## Problem with Previous Approach

The previous `App.tsx` was a **hand-built React reimplementation** of the KanBots UI. This is:
- Never going to be 100% identical
- Hard to maintain as KanBots updates
- Unnecessary when the real KanBots app is running locally

## Correct Approach: Full-Screen Iframe

`App.tsx` becomes a single full-screen `<iframe>` that points to the live KanBots web UI.

### How It Works

1. On mount, the UI calls `useGetStatus()` to detect which port KanBots is running on (5173, 3737, or 8474)
2. If KanBots is found, show a full-screen `<iframe src={url}>`
3. If not found, show a helpful "KanBots not running" splash with instructions
4. The iframe fills the entire plugin viewport — `position: fixed; inset: 0; border: none; margin: 0; padding: 0`

### Integration Points

- **`src/index.ts`** — unchanged; already has `getStatus()` that detects KanBots URL and `bridgeActive` status
- **`ui/src/App.tsx`** — REPLACED with iframe-only component (no custom kanban UI)
- **`dist/`** — rebuild required after App.tsx change

### What Gets Removed

- All custom React components (BoardCard, WorktreesSection, ActivitySection, etc.)
- All backend hook calls except `useGetStatus`
- All custom styling that approximates KanBots

### What Gets Added

- Single `<iframe>` tag, `border: none`, `width: 100%`, `height: 100%`
- Fallback "not running" screen with clear instructions to start KanBots

### Key CSS Rules

```css
/* The iframe must have NO border, NO margin, NO padding */
iframe {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  border: none;
  margin: 0;
  padding: 0;
  display: block;
}
```

The root div also must be `position: fixed; inset: 0; overflow: hidden` so MAJK's plugin frame is fully covered.

## Status: ✅ COMPLETE (iframe approach)

### What was changed
- `ui/src/App.tsx` — **BEFORE**: 1,834 lines of custom React reimplementation with kanban board, sidebar, dialogs, etc.
- `ui/src/App.tsx` — **AFTER**: 201 lines — a single full-screen `<iframe>` wrapper. Zero custom UI code.
- Built successfully: `dist/assets/index-Df1bum_J.js` (148 KB, was 1000+ KB)
- Plugin reloaded in MAJK: 17/17 entities started successfully

---

## Note: WORKING ON THIS — KanBots Cloud Modal

### Feature Request
Build a **"Kanbots Cloud" modal** that opens when the user clicks "Cloud" from the workspace dropdown menu (accessible via the "You" card → Cloud menu item).

### Integration Point
In `ui/src/App.tsx`, the `Sidebar` component handles `activeAction` state. Currently, only `'stats'` and `'providers'` have rich modal implementations — all other actions (including `'cloud'`) fall through to the generic `WsActionModal` placeholder.

**Change required:** Add a `CloudModal` component and wire it to `activeAction === 'cloud'` in the `Sidebar` component (line ~1901).

### CloudModal Spec
- **Width:** 420px, centered overlay, dark backdrop
- **Background:** #1a1a1a, border-radius: 14px
- **Header:** KanBots orange icon + "Kanbots Cloud" title | X close button
- **Body (centered):**
  - Cloud icon: 64px rounded square (#2a1f0e bg, orange cloud SVG)
  - Title: "Connect to Kanbots Cloud" — white bold 22px
  - Description: 3-line gray centered text about sync & local-first
  - Feature list card (#252525, border-radius 10px): 3 rows with orange ✓
  - Two full-width stacked action buttons:
    1. "Sign in to Kanbots Cloud" — orange bg (#e8611a)
    2. "Create an account ↗" — dark bg (#252525), external link icon
- **Footer:** "Local-first. Cloud is optional." (left) | "Close" ghost button (right)

### File modified
`ui/src/App.tsx` — add `CloudModal` component, update `Sidebar` action routing.

### Status: ✅ COMPLETE (modal UI)

---

## Note: Cloud Sign-In Flow (Backend + Multi-Screen Modal)

### Problem
Clicking "Sign in to Kanbots Cloud" opens `https://kanbots.app/login` — 404 page. Need a self-contained sign-in flow inside the plugin.

### Architecture
**Backend (src/index.ts):** Add 4 new functions:
- `cloudSignIn(email, password)` → calls `https://api.kanbots.app/auth/signin`, stores JWT token in `~/.kanbots-cloud-session.json`, returns `{ok, user, error}`
- `cloudSignUp(email, password, name)` → calls `https://api.kanbots.app/auth/signup`, same storage
- `cloudGetSession()` → reads session file, returns `{signedIn, user, token, expiresAt}`
- `cloudSignOut()` → deletes session file, returns `{ok}`

**UI (ui/src/App.tsx):** CloudModal becomes a multi-screen component:
- Screen 1: "connect" — the current landing UI (cloud icon + description + feature list + buttons)
- Screen 2: "signin" — email + password form, "Sign in" button, "Back" link, "Forgot password?" link, "Create account" link
- Screen 3: "signup" — name + email + password form, "Create account" button, "Back to sign in" link
- Screen 4: "signedin" — shows user email/avatar, "Sync active" badge, "Sign out" button

### Session Storage
Token stored at `~/.kanbots-cloud-session.json` (chmod 600):
```json
{ "email": "user@example.com", "name": "User", "token": "...", "expiresAt": "..." }
```

### Files Modified
- `src/index.ts` — 4 new functions
- `ui/src/App.tsx` — CloudModal rewritten as multi-screen
- `ui/src/generated/` — regenerated hooks

### Status: ✅ COMPLETE
- 4 backend functions registered: cloudGetSession, cloudSignIn, cloudSignUp, cloudSignOut
- CloudModal rewritten as 4-screen flow: connect → signin → signup → signedin
- Session persisted at `~/.kanbots-cloud-session.json` (chmod 600)
- Built: `dist/assets/index-DlZNFMcb.js` (291 KB), 24/24 entities started

---

---

## Note: WORKING ON THIS — Migrate to ctx.majk.ai Providers API

### Goal
Remove all external / hardcoded provider support and route every AI call through the **official `ctx.majk.ai` providers API**.

### What is changing

| Area | Before | After |
|------|--------|-------|
| Bridge `/v1/chat` | `(ctx.majk as any).ai.getDefaultLLM()` (unsafe cast) | `ctx.majk.ai.getDefaultLLM()` (typed) |
| Bridge `/health` | same unsafe cast for model/provider info | `ctx.majk.ai.getDefaultLLM()` typed |
| `getStatus` | returns `bridgeActive`, nothing about MAJK providers | adds `provider`/`model` from `ctx.majk.ai.getDefaultLLM()` |
| `getBridgeInfo` | raw port/token/pid | unchanged (bridge is still needed for KanBots ↔ MAJK shim) |
| `cloudSignIn/Up/Out/GetSession` | direct HTTPS calls to `api.kanbots.app` | **REMOVED** — external cloud auth is not a MAJK provider concern |
| New `getProviders` function | did not exist | lists all MAJK providers via `ctx.majk.ai.listProviders()` |

### Files modified
- `src/index.ts` — bridge refactor + remove cloud functions + add `getProviders`
- `ui/src/App.tsx` — remove CloudModal sign-in/sign-up screens (keep connect landing)
- `ui/src/generated/` — regenerated after build

### Status: ✅ COMPLETE (backend)
- Removed `import * as https` — no longer needed (no external provider HTTP calls)
- `probeHttp()` simplified to pure `http` (KanBots is always localhost)
- Bridge `/health` and `/v1/chat`: `(ctx.majk as any).ai.getDefaultLLM()` → `ctx.majk.ai.getDefaultLLM()` (typed)
- `getStatus` extended with `provider`, `model`, `providerCount` fields via `ctx.majk.ai`
- `cloudGetSession` / `cloudSignIn` / `cloudSignUp` / `cloudSignOut` **removed** entirely
- New `getProviders` function: lists all MAJK providers via `ctx.majk.ai.listProviders()`
- Teammate instructions updated to reflect providers-API routing
- Built: `dist/assets/index-B_JvVJqi.js` (307 KB), TypeScript 0 errors

---

## Note: WORKING ON THIS — Tweaks Panel

### Feature
A right-side settings panel (280 px wide, full-height, `#1a1a1a` bg, slides in from right) that opens when the user clicks a **"Tweaks"** button added at the right end of the top bar (board header).

### Panel sections (top → bottom)
1. **THEME** — "Dark" / "Paper" pill toggle; overrides Majk theme; saves to `.kanbots/config.json` under `"theme"`
2. **ACCENT HUE** — full-width rainbow gradient slider + right-side numeric input (`0`–`360`°); updates `--kb-accent-hue` CSS var on `#kb-root`; saves under `"accentHue"`
3. **LAYOUT** — "Sidebar" orange toggle + "Decision tray" orange toggle; toggles visibility of sidebar / decision tray; saves under `"layout.sidebar"` / `"layout.decisionTray"`
4. **COST BUDGETS (USD)** — "Per run" + "Per autopilot session" text inputs + "Save budgets" button; saves under `"budgets":{perRun,perSession}`
5. **NOTIFICATIONS** — "Notify me when agents finish" orange toggle; saves under `"notifications.agentFinish"`
6. **TRY THINGS** — "Open command palette (⌘K)" button; dispatches `kbOpenCommandPalette` custom event

### Architecture

**Backend (`src/index.ts`)** — 2 new functions:
- `getTweaks(workspacePath)` → reads tweaks config block from `.kanbots/config.json`, returns full `TweaksConfig` with defaults
- `saveTweaks(workspacePath, tweaks)` → merges tweaks block into `.kanbots/config.json`, returns `{ok, configPath}`

**Types/Hooks (`ui/src/generated/`)** — 4 new entries (GetTweaks/SaveTweaks input+output) manually appended to `types.ts` and `hooks.ts` (same pattern as `getHouseRules`/`saveHouseRules`).

**UI (`ui/src/components/TweaksPanel.tsx`)** — standalone component, pure inline styles using `T.*` CSS vars, imported from `App.tsx`. No external dependencies.

**Integration in `Board`** (App.tsx):
- Add `showTweaks: boolean` + `setShowTweaks` state
- Add tweaks state: `theme`, `accentHue`, `sidebarVisible`, `decisionTrayVisible`, `perRun`, `perSession`, `notifyAgentFinish`
- Load on mount via `getTweaks`, save on each change via `saveTweaks`
- Add **"Tweaks ⌃T"** button to the top bar (after "+ New task")
- Render `<TweaksPanel>` when `showTweaks === true` — as a sibling to the board, not a modal
- Apply accent hue: `document.getElementById('kb-root')?.style.setProperty('--kb-accent-hue', String(hue))` — theme.css extended with `hsl(var(--kb-accent-hue), …)` based accent vars
- "Paper" theme: force `kb-light` on `#kb-root` + add `kb-paper` class for warm creamy overrides

### Files modified
- `src/index.ts` — +2 functions (getTweaks, saveTweaks)
- `ui/src/generated/types.ts` — +4 interfaces
- `ui/src/generated/hooks.ts` — +2 hooks (useGetTweaks, useSaveTweaks)
- `ui/src/components/TweaksPanel.tsx` — NEW component
- `ui/src/App.tsx` — Board: Tweaks button + panel integration + accent hue CSS var + paper theme class
- `ui/src/theme.css` — accent hue CSS variable + paper theme overrides

### Status: ✅ COMPLETE
- 2 backend functions: `getTweaks`, `saveTweaks` — reads/writes `.kanbots/config.json` under `tweaks.*` key
- 4 generated types + 2 hooks: `useGetTweaks`, `useSaveTweaks` added to `generated/types.ts`, `client.ts`, `hooks.ts`
- `TweaksPanel.tsx` component — 6 sections, pure inline styles, no external deps
- `Board` in `App.tsx` — `showTweaks` state, Tweaks button in top bar, panel rendered as right-side sibling, accent hue CSS var applied in real-time, Paper/Dark theme class switching
- `theme.css` — Paper warm cream theme vars + range input thumb styling
- Built: `dist/assets/index-DtYD-Tiv.js` (310 KB), TypeScript 0 errors

---

## Note: WORKING ON THIS — Majk Theme Sync

### Goal
KanBots plugin must automatically match Majk's active theme (dark/light) at all times — no manual toggle needed. Live-switches instantly when user changes Majk theme.

### Architecture

**CSS Variables approach:**
- All colors moved out of hardcoded `T` constant and into CSS custom properties
- Two theme classes on root element: `.kb-dark` and `.kb-light`
- Switching theme = swapping class on `<div id="kb-root">` — no React re-render of any component

**Theme file:** `ui/src/theme.css`
- Defines all `--kb-*` CSS variables under `.kb-dark` and `.kb-light`
- Dark: board bg `#1a1a1a`, sidebar `#111111`, cards `#252525`, text `#ffffff`, borders `#333333`
- Light: board bg `#f5f5f5`, sidebar `#ffffff`, cards `#ffffff`, text `#1a1a1a`, borders `#dddddd`

**Token references in `App.tsx`:**
- `T` const is now a pure reference object: `T.bg = 'var(--kb-bg)'` etc.
- All scattered constants (`KB_BG`, `KB_CARD`, etc.) likewise point to CSS vars
- Inline `style={}` props continue to use `T.*` — they resolve at render time to the correct `var(--kb-*)` string

**Majk theme API integration (`useKbTheme` hook):**
```typescript
function useKbTheme() {
  useEffect(() => {
    const majk = (window as any).majk;
    const apply = (t: string) => {
      document.getElementById('kb-root')?.classList.toggle('kb-dark',  t !== 'light');
      document.getElementById('kb-root')?.classList.toggle('kb-light', t === 'light');
    };
    // Read current theme
    const theme = majk?.ctx?.ui?.getTheme?.() ?? 'dark';
    apply(theme);
    // Subscribe to live changes
    const unsub = majk?.ctx?.ui?.onThemeChange?.(apply);
    return () => unsub?.();
  }, []);
}
```

**Root wrapper:**
```tsx
<div id="kb-root" className="kb-dark"> ← default; overridden by useKbTheme on mount
  {/* all existing UI */}
</div>
```

### Files modified
- `ui/src/theme.css` — NEW: all CSS variable definitions
- `ui/src/App.tsx` — T/KB_* constants become CSS var references; `useKbTheme` hook added; root wrapped in `#kb-root`
- `ui/src/main.tsx` (if exists) or `index.html` — import theme.css

### Status: WORKING ON THIS

---

## Note: WORKING ON THIS — UI: Replace hardcoded providers with MAJK providers API

### Goal
The "Providers" menu item in the "You" dropdown and sidebar still shows a hardcoded list of external
providers (Claude Code, Codex CLI, Gemini CLI, ACP, etc.). Replace it completely with a
**MAJK Providers modal** that calls `useGetProviders()` (backed by `ctx.majk.ai.listProviders()`)
to display only the providers actually configured in MAJK. Also remove `CloudModal` entirely since
the cloud auth functions were removed from the backend.

### What changes in `ui/src/App.tsx`

| Area | Before | After |
|---|---|---|
| `ProviderDef` interface + `PROVIDER_DEFS` array | 11 hardcoded external providers | **removed** |
| `ProviderCard` component | renders external provider cards | **removed** |
| `ProvidersModal` component | shows hardcoded `PROVIDER_DEFS` | **replaced** with `MajkProvidersModal` using `useGetProviders()` |
| `CloudModal` + all sub-components | 5 screens for kanbots.app auth | **removed** |
| Cloud sign-in link in workspace picker | "Want team sync? Sign in to Kanbots Cloud" | **removed** |
| `WsAction` type | includes `'providers'` and `'cloud'` | `'cloud'` removed; `'providers'` kept (now MAJK) |
| `SIDEBAR_MENU_ITEMS` | `providers` + `cloud` items | `cloud` removed |
| `WS_MENU_ITEMS` | `providers` + `cloud` items | `cloud` removed |
| `WS_ACTION_META` | `providers` + `cloud` meta | `cloud` removed |
| Active-action render block | `activeAction === 'cloud' → CloudModal` | removed |

### Status: ✅ COMPLETE
- `ProviderDef` interface, `PROVIDER_DEFS` array, `ProviderCard`, old `ProvidersModal` — **removed**
- New `MajkProvidersModal` component — calls `useGetProviders()` hook, renders live MAJK provider list
  - Shows "active default" banner with provider id + model badge
  - Lists every registered MAJK provider with capability badges
  - Empty-state card guides user to MAJK Settings → LLM Providers
  - Footer shows provider count + note that no external API keys are needed
- `CloudModal` + `CloudModalShell` + `CloudModalFooter` + `CloudInput` + `CloudPrimaryBtn` + `CloudSecondaryBtn` + `CloudConnectScreen` + `CloudSignInScreen` + `CloudSignUpScreen` + `CloudSignedInScreen` — **all removed**
- `'cloud'` removed from `WsAction` type, `SIDEBAR_MENU_ITEMS`, `WS_ACTION_META`, `WS_MENU_ITEMS`
- Cloud sign-in link removed from workspace picker
- `useGetProviders` added to hooks import
- Built: `dist/assets/index-CioVXj-k.js` (289 KB, was 307 KB), TypeScript 0 errors

---

## House Rules Modal

### Feature
Modal that opens when clicking "House rules" from the workspace dropdown (You → House rules).

### Architecture
**Backend (`src/index.ts`):** 2 new functions:
- `getHouseRules(workspacePath)` → reads `rules` field from `.kanbots/config.json`, returns `{rules, configPath, exists}`
- `saveHouseRules(workspacePath, rules)` → merges `rules` field into `.kanbots/config.json`, returns `{ok, configPath}`

**UI (`ui/src/App.tsx`):** `HouseRulesModal` component:
- 640px wide, `#1a1a1a` bg, `border-radius: 12px`
- Header: KbLogo + "kanbots · House rules" + X close, separated by border
- Description text (gray) below header
- Markdown toolbar (B I `</>` H2 H3 ≡ 1. " 🔗 🖼 | Preview toggle)
- Dark `#111` monospace textarea (min-height 240px) with placeholder
- "No rules set" hint (hidden when content present) + live UTF-8 byte counter
- Footer: truncated config path (monospace) + Close ghost + Save orange button (disabled when clean/over-limit)
- Save button shows spinner + "Saving…" during async save
- "✓ Saved" green feedback for 2 seconds after successful save
- Preview mode: renders raw text in a div, disables toolbar

### Routing
`activeAction === 'houserules'` wired in `Sidebar`, excluded from `WsActionModal` fallback.

### Status: ✅ COMPLETE
- 2 backend functions: `getHouseRules`, `saveHouseRules`
- `HouseRulesModal` component in `ui/src/App.tsx`
- Built: `dist/assets/index-Dd-0Kvho.js` (300 KB)
- Integration tested: save/read round-trip confirmed via RPC

---

## Note: WORKING ON THIS — Full MAJK Providers Integration (UI)

### Goal
Wire all remaining hardcoded provider/model references in the UI to the live `ctx.majk.ai` providers API. `ctx.majk.ai` is the actual API path (NOT `majk.ctx.providers`). There is no `dispatch()` or `getUsage()` on this API — routing through MAJK means using the bridge server (already done).

### What changes in `ui/src/App.tsx`

| Area | Before | After |
|---|---|---|
| **TaskModal "Agent" section** | Hardcoded `<select>` with `claude auto`, `claude opus`, `claude sonnet`; `<select>` with `auto`, `claude-3-7-sonnet`, `claude-opus-4` | Populated from `useGetProviders()`: `assignee` dropdown shows provider names; `model` dropdown shows `auto (MAJK default)` |
| **Top bar "$0.00 today"** | Hardcoded `$0.00` + "today" text | Shows real run count from `useGetStats()` + active MAJK provider name from `useGetProviders()` |
| **Autopilot modal "model" dropdown** | Hardcoded `(no providers configured)`, `claude-3-7-sonnet`, `claude-opus-4` | Populated dynamically from `useGetProviders()` |

### Files modified
- `ui/src/App.tsx` — TaskModal agent section, top bar, Autopilot modal
- `src/index.ts` — `getStats` defensive schema detection (column name varies by KanBots version)

### Status: ✅ COMPLETE
- **TaskModal "Agent" section**: `assignee` dropdown now shows live MAJK providers from `useGetProviders()` with "⚡ MAJK default (providerId)" as first option. `model` dropdown shows `auto (modelId)` from the active default. Helper text: "All agent LLM calls route through the MAJK AI bridge → MAJK Settings → LLM Providers to manage."
- **Top bar**: Replaced hardcoded `$0.00 today` with `⚡ <providerName> <modelBadge>` showing the live active MAJK provider. Shows `· N runs today` if runs > 0. Falls back to "No provider" if none configured.
- **Autopilot modal**: `model` dropdown replaced with `provider` dropdown populated from `useGetProviders()`: "⚡ MAJK default (provider / model)" as first option, then each provider listed.
- **`getStats` schema fix**: `agent_runs` timestamp column is now auto-detected (checks `created_at`, `createdAt`, `startedAt`, `updated_at`). Fixed `SqliteError: no such column: created_at` that occurred with real KanBots DBs using a different schema.
- Built: `dist/assets/index-CMG1yQkR.js` (290 KB), TypeScript 0 errors
- Verified in MAJK: `getProviders` returns `bedrock / us.anthropic.claude-sonnet-4-5-20250929-v1:0`, `getStats` runs without error

---

## Note: WORKING ON THIS — Auto-Dispatch on "Create & dispatch"

### Feature
When a user creates a task with **"Create & dispatch"** selected, the plugin automatically:
1. Creates the issue in the DB (status = `inProgress`)
2. Fires `dispatchAgent` on the backend, which calls `ctx.majk.ai.getDefaultLLM().promptStream()`
3. Streams LLM tool-use events to the UI via SSE (`/api/streamAgentRun`)
4. Shows a live **AgentRunPanel** (replaces the static "Agent Thread" placeholder in DetailPanel)
5. Moves the card INBOX→TODO→IN PROGRESS→REVIEW automatically
6. Shows a toast when the agent finishes

### Rules
- Only "Create & dispatch" triggers auto-dispatch — not "Spec first", "Queue for later", or existing cards
- Existing manual Dispatch button on cards still works (calls the same `dispatchAgent` backend)
- All LLM calls route through `ctx.majk.ai` — no CLI spawning

### Architecture

**Backend (`src/index.ts`)** — 2 new functions:
- `dispatchAgent(workspacePath, issueNumber, title, body)` → starts an async `promptStream` via `ctx.majk.ai`, writes streamed events to an in-memory ring buffer keyed by `runId`, returns `{runId, started}` immediately (non-blocking)
- `pollAgentRun(runId, cursor)` → returns new lines from that run's ring buffer since `cursor`; returns `{lines, cursor, done, error}`

**In-memory run state (plugin module level):**
```ts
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
```

**UI state in Board:**
```ts
// Map from issueId → runId (only for dispatch-mode runs in this session)
const [activeRunIds, setActiveRunIds] = useState<Record<string, string>>({});
```

**Polling in UI:** `useAgentRunPoller(runId)` — custom hook that calls `pollAgentRun` every 800ms when `runId` is set, accumulates lines, detects `done/error`, triggers card move + toast on completion.

**AgentRunPanel** — replaces static placeholder in `DetailPanel`. Shows:
- Scrolling monospace log of streamed lines
- Elapsed time + cost ticking live
- Error state with Retry button
- Approve / Promote button when `status === 'done'`

**TaskCard visual indicators:**
- When `activeRunIds[issue.id]` is set: show spinning loader + RUNNING badge + elapsed timer
- On error: red ✕ badge + "Retry" button
- On done (review): "Approve ✓" button replaces Dispatch

**TaskModal change:** `onSave` callback extended with `startMode` — signature becomes:
```ts
onSave: (d: Partial<Issue> & { title: string; startMode?: 'spec'|'dispatch'|'queue' }) => Promise<void>
```
Board's `handleSave` checks `data.startMode === 'dispatch'` and fires `dispatchAgent` after creating the issue.

### Toast system
Simple in-plugin toast stack: `toasts: {id,msg,type}[]` state in Board, auto-dismiss after 4s, positioned bottom-right.

### Files modified
- `src/index.ts` — +`dispatchAgent`, +`pollAgentRun`, +`activeRuns` map
- `ui/src/generated/types.ts` — +4 interfaces
- `ui/src/generated/client.ts` — +2 methods
- `ui/src/generated/hooks.ts` — +`useDispatchAgent`, +`usePollAgentRun`
- `ui/src/components/AgentRunPanel.tsx` — NEW: live streaming panel
- `ui/src/App.tsx` — Board: `activeRunIds`, `toasts`, `handleSave` auto-dispatch, TaskCard running indicators, DetailPanel wires AgentRunPanel

### Status: ✅ COMPLETE
- `dispatchAgent` backend function: starts async `promptStream` via `ctx.majk.ai`, stores lines in in-memory ring buffer keyed by `runId`, returns immediately
- `pollAgentRun` backend function: returns buffered lines since cursor, `done`/`error` status, `elapsedMs`, `costUsd`
- `AgentLine` / `DispatchAgentInput` / `DispatchAgentOutput` / `PollAgentRunInput` / `PollAgentRunOutput` types added to `generated/types.ts`
- `dispatchAgent` / `pollAgentRun` methods added to `generated/client.ts`
- `useDispatchAgent` / `usePollAgentRun` hooks added to `generated/hooks.ts`
- `AgentRunPanel.tsx` new component: scrolling monospace log, ElapsedTimer, cost counter, status badge (RUNNING/DONE/ERROR), Approve & Promote and Retry buttons
- `TaskModal.onSave` signature extended with `startMode?: 'spec' | 'dispatch' | 'queue'`
- `TaskModal.save()` passes `startMode` through to `handleSave`
- Board `handleSave` auto-dispatches when `startMode === 'dispatch'`, stores `runId` in `activeRunIds`
- Board `handleAgentApprove`: moves issue to review, clears run, shows toast
- Board `handleAgentRetry`: re-dispatches agent for issue
- `BoardColumn` and `TaskCard` updated with `activeRunId` prop — cards show spinning RUNNING badge
- `DetailPanel` updated with `activeRunId` / `onAgentApprove` / `onAgentRetry` props — shows live `AgentRunPanel` when run is active
- Toast system: bottom-right portal, auto-dismiss 4s, success/error/info styles
- Built: `dist/assets/index-Cm6HcWPE.js` (317 KB), TypeScript 0 errors
