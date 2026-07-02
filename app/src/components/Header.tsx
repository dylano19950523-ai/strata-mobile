import { View, Text, Pressable, StyleSheet } from 'react-native'
import type { Theme, ThemeName } from '../theme'
import { serif, sans } from '../fonts'

const THEME_BTNS: [ThemeName, string][] = [
  ['light', '留白'],
  ['dark', '密集'],
]

// STRATA wordmark + 層析 subtitle + the 留白/密集 (light/dense) segmented toggle.
export default function Header({
  t,
  theme,
  onSetTheme,
}: {
  t: Theme
  theme: ThemeName
  onSetTheme: (t: ThemeName) => void
}) {
  return (
    <View style={styles.row}>
      <Text style={{ fontFamily: serif(700), fontSize: 20, letterSpacing: 0.4, color: t.text }}>
        STRATA
      </Text>
      <Text style={{ fontFamily: sans(400), fontSize: 10.5, color: t.muted, letterSpacing: 1.5 }}>
        層析
      </Text>
      <View style={{ flex: 1 }} />
      <View style={[styles.toggle, { backgroundColor: t.panel2, borderColor: t.border }]}>
        {THEME_BTNS.map(([k, label]) => {
          const active = theme === k
          return (
            <Pressable
              key={k}
              onPress={() => onSetTheme(k)}
              style={[styles.segBtn, { backgroundColor: active ? t.accent : 'transparent' }]}
            >
              <Text
                style={{
                  fontFamily: sans(active ? 500 : 400),
                  fontSize: 11.5,
                  color: active ? '#fff' : t.muted,
                }}
              >
                {label}
              </Text>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    paddingTop: 6,
    paddingHorizontal: 18,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  toggle: {
    flexDirection: 'row',
    gap: 2,
    padding: 3,
    borderWidth: 1,
    borderRadius: 999,
  },
  segBtn: {
    paddingVertical: 5,
    paddingHorizontal: 11,
    borderRadius: 999,
  },
})
