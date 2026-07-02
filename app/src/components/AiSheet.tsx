import { useEffect, useRef } from 'react'
import {
  View,
  Text,
  Pressable,
  TextInput,
  ScrollView,
  Modal,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
} from 'react-native'
import type { Theme } from '../theme'
import type { ChatMessage } from '../state'
import { sans } from '../fonts'

const CHIPS = ['換深色資訊密集風', '加上市值與本益比', '移除 RSI', '看策略報告']

// A softly pulsing accent dot (mirrors the livedot keyframes).
function LiveDot({ color }: { color: string }) {
  const op = useRef(new Animated.Value(1)).current
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(op, { toValue: 0.25, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(op, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [op])
  return <Animated.View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color, opacity: op }} />
}

// 介面助理 — bottom sheet whose text commands live-reshape the whole UI.
export default function AiSheet({
  t,
  visible,
  messages,
  draft,
  onDraft,
  onSend,
  onChip,
  onClose,
}: {
  t: Theme
  visible: boolean
  messages: ChatMessage[]
  draft: string
  onDraft: (v: string) => void
  onSend: () => void
  onChip: (text: string) => void
  onClose: () => void
}) {
  const translateY = useRef(new Animated.Value(1)).current // 0 = shown, 1 = hidden
  const scrollRef = useRef<ScrollView>(null)

  useEffect(() => {
    if (visible) {
      Animated.timing(translateY, {
        toValue: 0,
        duration: 280,
        easing: Easing.bezier(0.2, 0.9, 0.3, 1),
        useNativeDriver: true,
      }).start()
    } else {
      translateY.setValue(1)
    }
  }, [visible, translateY])

  const sheetTransform = {
    transform: [
      {
        translateY: translateY.interpolate({ inputRange: [0, 1], outputRange: [0, 600] }),
      },
    ],
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable style={styles.overlay} onPress={onClose} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Animated.View
            style={[
              styles.sheet,
              { backgroundColor: t.panel, borderTopColor: t.border },
              sheetTransform,
            ]}
          >
            {/* header */}
            <View style={styles.header}>
              <LiveDot color={t.accent} />
              <Text style={{ fontFamily: sans(600), fontSize: 14, color: t.text }}>介面助理</Text>
              <Text style={{ fontSize: 11, color: t.muted, fontFamily: sans(400) }}>用對話重塑畫面</Text>
              <View style={{ flex: 1 }} />
              <Pressable
                onPress={onClose}
                style={[styles.close, { borderColor: t.border, backgroundColor: t.panel2 }]}
              >
                <Text style={{ color: t.text, fontSize: 15 }}>✕</Text>
              </Pressable>
            </View>

            {/* messages */}
            <ScrollView
              ref={scrollRef}
              style={styles.messages}
              contentContainerStyle={{ gap: 9, paddingVertical: 8 }}
              onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
            >
              {messages.map((m, i) => {
                const user = m.role === 'user'
                return (
                  <View key={i} style={{ alignItems: user ? 'flex-end' : 'flex-start' }}>
                    <View
                      style={[
                        styles.bubble,
                        user
                          ? { backgroundColor: t.accent, borderBottomRightRadius: 4 }
                          : {
                              backgroundColor: t.panel2,
                              borderWidth: 1,
                              borderColor: t.border,
                              borderBottomLeftRadius: 4,
                            },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 12.5,
                          lineHeight: 19,
                          color: user ? '#fff' : t.text,
                          fontFamily: sans(400),
                        }}
                      >
                        {m.text}
                      </Text>
                    </View>
                  </View>
                )
              })}
            </ScrollView>

            {/* quick chips */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ flexGrow: 0 }}
              contentContainerStyle={styles.chips}
            >
              {CHIPS.map((c) => (
                <Pressable
                  key={c}
                  onPress={() => onChip(c)}
                  style={[styles.chip, { backgroundColor: t.panel2, borderColor: t.border }]}
                >
                  <Text style={{ fontSize: 12, color: t.text, fontFamily: sans(400) }}>{c}</Text>
                </Pressable>
              ))}
            </ScrollView>

            {/* input */}
            <View style={styles.inputRow}>
              <TextInput
                value={draft}
                onChangeText={onDraft}
                onSubmitEditing={onSend}
                returnKeyType="send"
                placeholder="換深色資訊密集風、加上 RSI…"
                placeholderTextColor={t.muted}
                style={[
                  styles.input,
                  { backgroundColor: t.panel2, borderColor: t.border, color: t.text, fontFamily: sans(400) },
                ]}
              />
              <Pressable onPress={onSend} style={[styles.send, { backgroundColor: t.accent }]}>
                <Text style={{ color: '#fff', fontSize: 18, fontFamily: sans(600) }}>↑</Text>
              </Pressable>
            </View>
          </Animated.View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: {
    borderTopWidth: 1,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: 560,
    paddingBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -20 },
    shadowOpacity: 0.35,
    shadowRadius: 30,
    elevation: 24,
  },
  header: {
    paddingTop: 12,
    paddingHorizontal: 18,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  close: {
    width: 30,
    height: 30,
    borderWidth: 1,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  messages: { paddingHorizontal: 16, minHeight: 80 },
  bubble: { maxWidth: '84%', paddingVertical: 9, paddingHorizontal: 12, borderRadius: 13 },
  chips: { paddingHorizontal: 14, paddingVertical: 6, gap: 6 },
  chip: { paddingVertical: 7, paddingHorizontal: 12, borderWidth: 1, borderRadius: 999 },
  inputRow: { paddingHorizontal: 14, paddingTop: 8, paddingBottom: 12, flexDirection: 'row', gap: 8 },
  input: {
    flex: 1,
    height: 46,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 12,
    fontSize: 14,
  },
  send: {
    width: 50,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
