import { View, Text, Pressable, StyleSheet } from 'react-native'
import { BlurView } from 'expo-blur'
import type { Theme } from '../theme'
import type { ViewName } from '../state'
import { sans } from '../fonts'

type NavKey = ViewName | 'ai'
const NAV: [NavKey, string, string][] = [
  ['watch', '看盤', '◧'],
  ['trade', '交易', '⇅'],
  ['report', '報告', '▤'],
  ['ai', '助理', '✦'],
]

// Fixed bottom navigation. 看盤/交易/報告 switch the view; 助理 opens the AI
// sheet. A tab is active when its view is current (and the sheet is closed);
// 助理 is active while the sheet is open. The bar is a frosted BlurView
// (mirrors the design's backdrop-filter: blur) over a theme tint so scrolling
// content reads softly behind it rather than bleeding through.
export default function BottomNav({
  t,
  view,
  aiOpen,
  onSelectView,
  onOpenAi,
  bottomInset,
}: {
  t: Theme
  view: ViewName
  aiOpen: boolean
  onSelectView: (v: ViewName) => void
  onOpenAi: () => void
  bottomInset: number
}) {
  return (
    <BlurView
      intensity={28}
      tint={t.name === 'dark' ? 'dark' : 'light'}
      experimentalBlurMethod="dimezisBlurView"
      style={[styles.bar, { borderTopColor: t.border, paddingBottom: bottomInset }]}
    >
      <View style={[StyleSheet.absoluteFill, { backgroundColor: t.navbg }]} />
      {NAV.map(([k, label, icon]) => {
        const active = k === 'ai' ? aiOpen : view === k && !aiOpen
        const color = active ? t.accent : t.muted
        return (
          <Pressable
            key={k}
            onPress={() => (k === 'ai' ? onOpenAi() : onSelectView(k as ViewName))}
            style={styles.item}
          >
            <Text style={{ fontSize: 19, lineHeight: 20, color }}>{icon}</Text>
            <Text style={{ fontSize: 10.5, color, fontFamily: sans(active ? 600 : 400) }}>
              {label}
            </Text>
          </Pressable>
        )
      })}
    </BlurView>
  )
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingTop: 9,
    paddingHorizontal: 6,
    overflow: 'hidden',
  },
  item: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
  },
})
