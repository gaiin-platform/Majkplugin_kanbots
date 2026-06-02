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

## Status: ✅ COMPLETE

### What was changed
- `ui/src/App.tsx` — **BEFORE**: 1,834 lines of custom React reimplementation with kanban board, sidebar, dialogs, etc.
- `ui/src/App.tsx` — **AFTER**: 201 lines — a single full-screen `<iframe>` wrapper. Zero custom UI code.
- Built successfully: `dist/assets/index-Df1bum_J.js` (148 KB, was 1000+ KB)
- Plugin reloaded in MAJK: 17/17 entities started successfully
