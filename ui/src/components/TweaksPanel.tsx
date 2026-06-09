/**
 * TweaksPanel — right-side settings panel for KanBots
 *
 * Slides in from the right when the user clicks the "Tweaks" button in the board header.
 * Width: 280px, full-height, dark background.
 *
 * Sections:
 *   1. THEME         — Dark / Light / Sync pills
 *   2. ACCENT HUE    — Rainbow slider + numeric input
 *   3. LAYOUT        — Sidebar toggle + Decision tray toggle
 *   4. COST BUDGETS  — Per run + Per session inputs + Save button
 *   5. NOTIFICATIONS — Notify when agents finish toggle
 *   6. TRY THINGS    — Open command palette button
 */

import { useState, useCallback } from 'react';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface TweaksState {
  theme: 'dark' | 'light' | 'paper' | 'sync';
  accentHue: number;
  sidebarVisible: boolean;
  decisionTrayVisible: boolean;
  perRun: string;
  perSession: string;
  notifyAgentFinish: boolean;
}

export interface TweaksPanelProps {
  tweaks: TweaksState;
  onClose: () => void;
  onReset: () => void;
  onChange: (patch: Partial<TweaksState>) => void;
  onSaveBudgets: (perRun: string, perSession: string) => void;
}

// ─── Design tokens (must match App.tsx T object) ──────────────────────────────
// Panel is always dark (#1a1a1a) regardless of active theme — matches screenshot.
const P = {
  bg:        '#1a1a1a',
  bgSection: '#1a1a1a',
  bgInput:   '#252525',
  bgBtn:     '#252525',
  bgPill:    '#252525',
  bgPillSel: '#ffffff',
  divider:   '#2a2a2a',
  border:    '#333333',
  borderBtn: '#444444',
  ink:       '#ffffff',
  ink2:      '#c8c4c0',
  ink3:      '#888888',
  ink4:      '#555555',
  label:     '#888888',
  orange:    '#e8611a',
  orangeOff: '#444444',
  sans:      "-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif",
} as const;

// ─── Sub-components ───────────────────────────────────────────────────────────

/** Section label — small gray uppercase */
function SectionLabel({ text }: { text: string }) {
  return (
    <div style={{
      fontSize: 11,
      fontWeight: 700,
      color: P.label,
      textTransform: 'uppercase',
      letterSpacing: '0.08em',
      marginBottom: 10,
    }}>
      {text}
    </div>
  );
}

/** Horizontal divider between sections */
function Divider() {
  return <div style={{ height: 1, background: P.divider, margin: '18px 0' }} />;
}

/** Orange toggle switch */
function Toggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      style={{
        width: 36,
        height: 20,
        borderRadius: 10,
        background: on ? P.orange : P.orangeOff,
        border: 'none',
        cursor: 'pointer',
        position: 'relative',
        flexShrink: 0,
        transition: 'background 150ms',
        padding: 0,
      }}
    >
      <div style={{
        position: 'absolute',
        top: 2,
        left: on ? 18 : 2,
        width: 16,
        height: 16,
        borderRadius: '50%',
        background: '#ffffff',
        transition: 'left 150ms',
        boxShadow: '0 1px 3px rgba(0,0,0,0.35)',
      }} />
    </button>
  );
}

/** Toggle row: label on left, toggle on right */
function ToggleRow({ label, on, onToggle }: { label: string; on: boolean; onToggle: () => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 0' }}>
      <span style={{ fontSize: 13, color: P.ink2 }}>{label}</span>
      <Toggle on={on} onToggle={onToggle} />
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function TweaksPanel({ tweaks, onClose, onReset, onChange, onSaveBudgets }: TweaksPanelProps) {
  // Local budget state so "Save budgets" only commits on click
  const [localPerRun,     setLocalPerRun]     = useState(tweaks.perRun);
  const [localPerSession, setLocalPerSession] = useState(tweaks.perSession);
  const [budgetSaved,     setBudgetSaved]     = useState(false);

  // Hue input — allow typing without auto-clamping mid-entry
  const [hueInput, setHueInput] = useState(String(tweaks.accentHue));

  const handleHueInputChange = useCallback((val: string) => {
    setHueInput(val);
    const n = parseInt(val, 10);
    if (!isNaN(n)) {
      const clamped = Math.max(0, Math.min(360, n));
      onChange({ accentHue: clamped });
    }
  }, [onChange]);

  const handleHueSliderChange = useCallback((val: number) => {
    setHueInput(String(val));
    onChange({ accentHue: val });
  }, [onChange]);

  const handleSaveBudgets = () => {
    onSaveBudgets(localPerRun, localPerSession);
    setBudgetSaved(true);
    setTimeout(() => setBudgetSaved(false), 2000);
  };

  return (
    <div style={{
      width: 280,
      flexShrink: 0,
      height: '100%',
      background: P.bg,
      borderLeft: `1px solid ${P.border}`,
      display: 'flex',
      flexDirection: 'column',
      fontFamily: P.sans,
      WebkitFontSmoothing: 'antialiased' as const,
      overflowY: 'auto',
      overflowX: 'hidden',
    }}>
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div style={{
        height: 46,
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        padding: '0 16px',
        borderBottom: `1px solid ${P.divider}`,
        gap: 8,
      }}>
        <span style={{ fontSize: 14, fontWeight: 600, color: P.ink, flex: 1 }}>Tweaks</span>

        {/* Reset icon ↺ */}
        <button
          title="Reset all tweaks to defaults"
          onClick={onReset}
          style={{
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            color: P.ink3,
            fontSize: 16,
            lineHeight: 1,
            padding: '3px 5px',
            borderRadius: 5,
            display: 'flex',
            alignItems: 'center',
            transition: 'color 120ms',
          }}
          onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = P.ink2; }}
          onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = P.ink3; }}
        >
          ↺
        </button>

        {/* X close */}
        <button
          title="Close"
          onClick={onClose}
          style={{
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            color: P.ink3,
            fontSize: 16,
            lineHeight: 1,
            padding: '3px 5px',
            borderRadius: 5,
            display: 'flex',
            alignItems: 'center',
            transition: 'color 120ms',
          }}
          onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = P.ink2; }}
          onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = P.ink3; }}
        >
          ✕
        </button>
      </div>

      {/* ── Body ───────────────────────────────────────────────────────────── */}
      <div style={{ flex: 1, padding: '18px 16px', display: 'flex', flexDirection: 'column' }}>

        {/* 1. THEME ──────────────────────────────────────────────────────── */}
        <SectionLabel text="Theme" />
        <div style={{ display: 'flex', gap: 6 }}>
          {([
            { value: 'dark',  label: 'Dark'  },
            { value: 'light', label: 'Light' },
            { value: 'sync',  label: '⟳ Auto' },
          ] as const).map(({ value, label }) => {
            const isSelected = tweaks.theme === value;
            return (
              <button
                key={value}
                onClick={() => onChange({ theme: value })}
                title={value === 'sync' ? 'Follow Majk theme automatically' : undefined}
                style={{
                  flex: 1,
                  height: 30,
                  borderRadius: 20,
                  background: isSelected ? P.bgPillSel : P.bgPill,
                  border: `1px solid ${isSelected ? 'transparent' : P.borderBtn}`,
                  color: isSelected ? '#1a1a1a' : P.ink3,
                  fontSize: 12,
                  fontWeight: isSelected ? 600 : 400,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  transition: 'background 150ms, color 150ms',
                }}
              >
                {label}
              </button>
            );
          })}
        </div>

        <Divider />

        {/* 2. ACCENT HUE ─────────────────────────────────────────────────── */}
        <SectionLabel text="Accent Hue" />
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {/* Rainbow gradient slider */}
          <div style={{ flex: 1, position: 'relative' }}>
            <input
              type="range"
              min={0}
              max={360}
              value={tweaks.accentHue}
              onChange={e => handleHueSliderChange(Number(e.target.value))}
              style={{
                width: '100%',
                height: 10,
                WebkitAppearance: 'none',
                appearance: 'none',
                borderRadius: 5,
                background: 'linear-gradient(to right, hsl(0,80%,55%), hsl(30,80%,55%), hsl(60,80%,55%), hsl(90,80%,55%), hsl(120,80%,55%), hsl(150,80%,55%), hsl(180,80%,55%), hsl(210,80%,55%), hsl(240,80%,55%), hsl(270,80%,55%), hsl(300,80%,55%), hsl(330,80%,55%), hsl(360,80%,55%))',
                cursor: 'pointer',
                outline: 'none',
                border: 'none',
              }}
            />
          </div>
          {/* Numeric input */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0 }}>
            <input
              type="number"
              min={0}
              max={360}
              value={hueInput}
              onChange={e => handleHueInputChange(e.target.value)}
              onBlur={() => {
                // On blur, normalise
                const n = parseInt(hueInput, 10);
                const clamped = isNaN(n) ? tweaks.accentHue : Math.max(0, Math.min(360, n));
                setHueInput(String(clamped));
              }}
              style={{
                width: 44,
                height: 26,
                background: P.bgInput,
                border: `1px solid ${P.border}`,
                borderRadius: 6,
                color: P.ink2,
                fontSize: 12,
                textAlign: 'center',
                fontFamily: 'inherit',
                outline: 'none',
              }}
            />
            <span style={{ fontSize: 12, color: P.ink3 }}>°</span>
          </div>
        </div>

        <Divider />

        {/* 3. LAYOUT ─────────────────────────────────────────────────────── */}
        <SectionLabel text="Layout" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <ToggleRow
            label="Sidebar"
            on={tweaks.sidebarVisible}
            onToggle={() => onChange({ sidebarVisible: !tweaks.sidebarVisible })}
          />
          <ToggleRow
            label="Decision tray"
            on={tweaks.decisionTrayVisible}
            onToggle={() => onChange({ decisionTrayVisible: !tweaks.decisionTrayVisible })}
          />
        </div>

        <Divider />

        {/* 4. COST BUDGETS ───────────────────────────────────────────────── */}
        <SectionLabel text="Cost Budgets (USD)" />
        <p style={{ fontSize: 11.5, color: P.ink3, margin: '0 0 12px', lineHeight: 1.5 }}>
          Auto-stops a run or autopilot session when its spend hits the cap. Leave blank to disable.
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div>
            <label style={{ fontSize: 12, color: P.ink3, display: 'block', marginBottom: 4 }}>Per run</label>
            <input
              type="text"
              value={localPerRun}
              onChange={e => setLocalPerRun(e.target.value)}
              placeholder="unbounded"
              style={{
                width: '100%',
                height: 30,
                background: P.bgInput,
                border: `1px solid ${P.border}`,
                borderRadius: 6,
                color: P.ink2,
                fontSize: 12.5,
                padding: '0 9px',
                fontFamily: 'inherit',
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />
          </div>
          <div>
            <label style={{ fontSize: 12, color: P.ink3, display: 'block', marginBottom: 4 }}>Per autopilot session</label>
            <input
              type="text"
              value={localPerSession}
              onChange={e => setLocalPerSession(e.target.value)}
              placeholder="unbounded"
              style={{
                width: '100%',
                height: 30,
                background: P.bgInput,
                border: `1px solid ${P.border}`,
                borderRadius: 6,
                color: P.ink2,
                fontSize: 12.5,
                padding: '0 9px',
                fontFamily: 'inherit',
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />
          </div>
          <button
            onClick={handleSaveBudgets}
            style={{
              width: '100%',
              height: 30,
              marginTop: 2,
              background: budgetSaved ? 'rgba(58,196,122,0.12)' : P.bgBtn,
              border: `1px solid ${budgetSaved ? 'rgba(58,196,122,0.4)' : P.borderBtn}`,
              borderRadius: 8,
              color: budgetSaved ? '#3ac47a' : P.ink2,
              fontSize: 12.5,
              fontWeight: 600,
              cursor: 'pointer',
              fontFamily: 'inherit',
              transition: 'background 150ms, border-color 150ms, color 150ms',
            }}
          >
            {budgetSaved ? '✓ Saved' : 'Save budgets'}
          </button>
        </div>

        <Divider />

        {/* 5. NOTIFICATIONS ──────────────────────────────────────────────── */}
        <SectionLabel text="Notifications" />
        <ToggleRow
          label="Notify me when agents finish"
          on={tweaks.notifyAgentFinish}
          onToggle={() => onChange({ notifyAgentFinish: !tweaks.notifyAgentFinish })}
        />

        <Divider />

        {/* 6. TRY THINGS ─────────────────────────────────────────────────── */}
        <SectionLabel text="Try Things" />
        <button
          onClick={() => {
            // Dispatch a custom event that the board can intercept
            window.dispatchEvent(new CustomEvent('kbOpenCommandPalette'));
          }}
          style={{
            width: '100%',
            height: 30,
            background: P.bgBtn,
            border: `1px solid ${P.borderBtn}`,
            borderRadius: 8,
            color: P.ink2,
            fontSize: 12.5,
            cursor: 'pointer',
            fontFamily: 'inherit',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            transition: 'border-color 120ms, color 120ms',
          }}
          onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = P.orange; (e.currentTarget as HTMLButtonElement).style.color = P.ink; }}
          onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = P.borderBtn; (e.currentTarget as HTMLButtonElement).style.color = P.ink2; }}
        >
          Open command palette
          <span style={{ fontSize: 10.5, fontFamily: "'JetBrains Mono', 'SF Mono', ui-monospace, Menlo, monospace", background: '#333', padding: '1px 5px', borderRadius: 3 }}>⌘K</span>
        </button>

      </div>
    </div>
  );
}

export default TweaksPanel;
