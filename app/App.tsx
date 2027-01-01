import { useEffect, useMemo, useRef, useState } from 'react'
import { View, ScrollView, ActivityIndicator, StyleSheet } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context'
import { useFonts } from 'expo-font'

import { FONT_MAP } from './src/fonts'
import { buildTheme, type ThemeName } from './src/theme'
import { type AppState, type Side, type ViewName } from './src/state'
import { type ColKey } from './src/data'
import { runCommand } from './src/command'
import { applyOrder, validateOrder } from './src/order'
import { useLiveMarket, QUOTES_URL } from './src/useLiveMarket'
import { loadState, saveState, serialize, type LoadResult } from './src/persist'

import Header from './src/components/Header'
import WatchView from './src/components/WatchView'
import TradeView from './src/components/TradeView'
import ReportView from './src/components/ReportView'
import AiSheet from './src/components/AiSheet'
import BottomNav from './src/components/BottomNav'

function Phone({ initial }: { initial: LoadResult }) {
  const { canSave } = initial
  const insets = useSafeAreaInsets()
  const [state, setState] = useState<AppState>(initial.state)
  useLiveMarket(QUOTES_URL, initial.quotes, (market) => setState((s) => ({ ...s, market })))

  // Save whenever the durable slice changes; typing or switching tabs doesn't write.
  const saved = useMemo(() => serialize(state), [state])
  const lastSaved = useRef(saved)
  useEffect(() => {
    if (!canSave || saved === lastSaved.current) return
    lastSaved.current = saved
    void saveState(saved, !!QUOTES_URL)
  }, [saved, canSave])

  const t = useMemo(
    () => buildTheme({ theme: state.theme, accent: state.accent, fontScale: state.fontScale }),
    [state.theme, state.accent, state.fontScale],
  )

  // --- setters (mirror the prototype's methods) ---
  const setView = (v: ViewName) => setState((s) => ({ ...s, view: v, aiOpen: false }))
  const setTheme = (theme: ThemeName) => setState((s) => ({ ...s, theme }))
  const toggleCol = (key: ColKey) =>
    setState((s) => ({
      ...s,
      cols: s.cols.includes(key) ? s.cols.filter((c) => c !== key) : [...s.cols, key],
    }))
  const selectAsset = (sym: string) => setState((s) => ({ ...s, selected: sym }))
  const setSide = (side: Side) => setState((s) => ({ ...s, side }))
  const setQty = (qty: number) => setState((s) => ({ ...s, qty: Math.max(1, qty) }))
  const openAi = () => setState((s) => ({ ...s, aiOpen: true }))
  const closeAi = () => setState((s) => ({ ...s, aiOpen: false }))
  const onDraft = (draft: string) => setState((s) => ({ ...s, draft }))

  const submitOrder = () =>
    setState((s) => {
      const res = applyOrder(s, Date.now())
      if ('error' in res) return s // button is disabled; belt and suspenders
      return { ...s, ...res.patch }
    })

  // Apply a natural-language command: patch the UI + append the exchange.
  const applyCommand = (text: string) =>
    setState((s) => {
      const res = runCommand(s, text)
      if (!res) return s
      return {
        ...s,
        ...res.patch,
        draft: '',
        messages: [...s.messages, { role: 'user', text }, { role: 'assistant', text: res.reply }],
      }
    })

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <StatusBar style={t.name === 'dark' ? 'light' : 'dark'} />
      <View style={{ height: insets.top }} />
      <Header t={t} theme={state.theme} onSetTheme={setTheme} />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 96 + insets.bottom }}
        showsVerticalScrollIndicator={false}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
      >
        {state.view === 'watch' && (
          <WatchView
            t={t}
            market={state.market}
            selected={state.selected}
            cols={state.cols}
            onSelectAsset={selectAsset}
            onToggleCol={toggleCol}
          />
        )}
        {state.view === 'trade' && (
          <TradeView
            t={t}
            market={state.market}
            selected={state.selected}
            side={state.side}
            qty={state.qty}
            orderLog={state.orderLog}
            positions={state.positions}
            orderError={validateOrder(state)}
            cash={state.cash}
            onSetSide={setSide}
            onQty={setQty}
            onSubmit={submitOrder}
          />
        )}
        {state.view === 'report' && (
          <ReportView
            t={t}
            market={state.market}
            positions={state.positions}
            orderLog={state.orderLog}
          />
        )}
      </ScrollView>

      <BottomNav
        t={t}
        view={state.view}
        aiOpen={state.aiOpen}
        onSelectView={setView}
        onOpenAi={openAi}
        bottomInset={insets.bottom}
      />

      <AiSheet
        t={t}
        visible={state.aiOpen}
        messages={state.messages}
        draft={state.draft}
        onDraft={onDraft}
        onSend={() => applyCommand(state.draft)}
        onChip={applyCommand}
        onClose={closeAi}
      />
    </View>
  )
}

export default function App() {
  const [fontsLoaded] = useFonts(FONT_MAP)
  const [loaded, setLoaded] = useState<LoadResult | null>(null)
  useEffect(() => {
    void loadState(!!QUOTES_URL).then(setLoaded)
  }, [])
  return (
    <SafeAreaProvider>
      {fontsLoaded && loaded ? (
        <Phone initial={loaded} />
      ) : (
        <View style={styles.loading}>
          <ActivityIndicator color="#0f9b8e" />
        </View>
      )}
    </SafeAreaProvider>
  )
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f3f1ea' },
})
