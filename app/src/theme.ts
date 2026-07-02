// Theme tokens — ported from the prototype's accentHex/upHex/downHex/buildVars.
// In RN there are no CSS variables, so buildTheme() returns a flat object of
// resolved hex/px values that components read directly.
// Two themes: 留白 (light, airy) ↔ 密集 (dark, dense). Accent + font scale are
// agent-adjustable. TW convention: 紅漲 (up = red) 綠跌 (down = green).

export type ThemeName = 'light' | 'dark'
export type AccentName = 'teal' | 'blue' | 'amber' | 'violet' | 'rose'

export interface UiState {
  theme: ThemeName
  accent: AccentName
  fontScale: number
}

export function accentHex(theme: ThemeName, accent: AccentName): string {
  const dark = theme === 'dark'
  const map: Record<AccentName, string> = {
    teal: dark ? '#2dd4bf' : '#0f9b8e',
    blue: dark ? '#5b8cff' : '#2f6fed',
    amber: dark ? '#e7b94d' : '#c9842a',
    violet: dark ? '#9d86ff' : '#7c5cff',
    rose: dark ? '#ff7d92' : '#d6456a',
  }
  return map[accent] || map.teal
}

export function upHex(theme: ThemeName): string {
  return theme === 'dark' ? '#ff5d54' : '#c0392b'
}
export function downHex(theme: ThemeName): string {
  return theme === 'dark' ? '#2fcf8b' : '#1f9d57'
}

export interface Theme {
  name: ThemeName
  bg: string
  panel: string
  panel2: string
  text: string
  muted: string
  border: string
  accent: string
  up: string
  down: string
  navbg: string
  fs: number // base body font size (px)
  radius: number
  shadowOpacity: number // 0 in dark, small in light
}

export function buildTheme(s: UiState): Theme {
  const dark = s.theme === 'dark'
  const base = dark
    ? {
        bg: '#0c0e13',
        panel: '#14171e',
        panel2: '#1b1f28',
        text: '#e9ebef',
        muted: '#7e8593',
        border: '#242a36',
        navbg: 'rgba(16,18,24,0.85)',
        fs: 12.5,
        radius: 14,
        shadowOpacity: 0,
      }
    : {
        bg: '#f3f1ea',
        panel: '#ffffff',
        panel2: '#f7f5ef',
        text: '#1a1712',
        muted: '#8b8576',
        border: '#e7e2d6',
        navbg: 'rgba(255,255,255,0.82)',
        fs: 13.5,
        radius: 18,
        shadowOpacity: 0.05,
      }
  return {
    name: s.theme,
    ...base,
    accent: accentHex(s.theme, s.accent),
    up: upHex(s.theme),
    down: downHex(s.theme),
    fs: base.fs * s.fontScale,
  }
}

// Direction → color. Positive = up (red), negative = down (green), 0 = muted.
export function dirColor(t: Theme, n: number): string {
  return n > 0 ? t.up : n < 0 ? t.down : t.muted
}

// Panel/card shadow. The light theme has a faint drop shadow; the dark theme
// has none (matches --shadow:none / '0 1px 3px rgba(40,30,10,0.05)').
export function cardShadow(t: Theme) {
  if (t.shadowOpacity <= 0) return {}
  return {
    shadowColor: '#281e0a',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: t.shadowOpacity,
    shadowRadius: 3,
    elevation: 1,
  } as const
}
