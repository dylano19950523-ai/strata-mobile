// Saves the durable slice of AppState on the device and restores it at launch.
// Chat, drafts and the current tab are deliberately session-only.

import AsyncStorage from '@react-native-async-storage/async-storage'
import { ASSETS, assetBySymbol, isUsd, MASTER_COLS } from './data'
import { INITIAL_STATE, type AppState, type OrderLogEntry, type Position } from './state'
import type { AccentName, ThemeName } from './theme'

// Bump the version when the stored shape changes incompatibly.
export const STORAGE_KEY = 'strata:state:v2'
export const V1_KEY = 'strata:state:v1'

const PERSISTED_KEYS = [
  'theme', 'accent', 'fontScale', 'cols', 'selected', 'positions', 'cash', 'orderLog',
] as const satisfies readonly (keyof AppState)[]

const THEMES: readonly ThemeName[] = ['light', 'dark']
const ACCENTS: readonly AccentName[] = ['teal', 'blue', 'amber', 'violet', 'rose']

export function serialize(s: AppState): string {
  return JSON.stringify(Object.fromEntries(PERSISTED_KEYS.map((k) => [k, s[k]])))
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const isFiniteNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isQty = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) > 0
const isSymbol = (v: unknown): v is string => ASSETS.some((a) => a.symbol === v)

const isPosition = (v: unknown): v is Position =>
  isObject(v) && isQty(v.qty) && isFiniteNum(v.avgPrice) && v.avgPrice > 0

const isOrder = (v: unknown): v is OrderLogEntry =>
  isObject(v) &&
  (v.side === 'buy' || v.side === 'sell') &&
  typeof v.name === 'string' &&
  isSymbol(v.symbol) &&
  isQty(v.qty) &&
  isFiniteNum(v.price) &&
  isFiniteNum(v.fx) &&
  v.fx > 0 &&
  isFiniteNum(v.ts)

// Stored data is untrusted (older builds, hand-edited web storage). Each UI
// preference falls back on its own; positions, cash and orders must agree with
// one another, so they are restored together or not at all.
export function deserialize(raw: string | null): AppState {
  const out: AppState = { ...INITIAL_STATE }
  if (raw === null) return out
  let d: unknown
  try {
    d = JSON.parse(raw)
  } catch {
    return out
  }
  if (!isObject(d)) return out

  if (THEMES.includes(d.theme as ThemeName)) out.theme = d.theme as ThemeName
  if (ACCENTS.includes(d.accent as AccentName)) out.accent = d.accent as AccentName
  if (isFiniteNum(d.fontScale) && d.fontScale >= 0.5 && d.fontScale <= 2) out.fontScale = d.fontScale
  if (isSymbol(d.selected)) out.selected = d.selected
  if (Array.isArray(d.cols)) {
    const stored = new Set<unknown>(d.cols)
    // the Set keeps the user's column order and drops duplicates
    out.cols = [...stored].flatMap((k) => MASTER_COLS.filter((c) => c.key === k).map((c) => c.key))
  }

  const { positions, cash, orderLog } = d
  if (
    isObject(positions) &&
    Object.entries(positions).every(([sym, p]) => isSymbol(sym) && isPosition(p)) &&
    isFiniteNum(cash) &&
    cash >= 0 &&
    Array.isArray(orderLog) &&
    orderLog.every(isOrder)
  ) {
    out.positions = positions as Record<string, Position>
    out.cash = cash
    out.orderLog = orderLog
  }
  return out
}

// v1 settled US stocks as if USD were TWD. Accounts that never traded one are
// still correct; the rest can't be reconciled, so only their preferences survive.
export function upgradeV1(raw: string | null): string | null {
  if (raw === null) return null
  try {
    const d = JSON.parse(raw)
    const log: { symbol: string }[] = d.orderLog
    if (log.some((o) => isUsd(assetBySymbol(o.symbol)))) delete d.orderLog
    else d.orderLog = log.map((o) => ({ ...o, fx: 1 }))
    return JSON.stringify(d)
  } catch {
    return raw // malformed: deserialize falls back field by field
  }
}

export interface LoadResult {
  state: AppState
  // false when storage could not be read: saving then would overwrite data
  // that may still be intact
  canSave: boolean
}

export async function loadState(): Promise<LoadResult> {
  try {
    const raw =
      (await AsyncStorage.getItem(STORAGE_KEY)) ?? upgradeV1(await AsyncStorage.getItem(V1_KEY))
    return { state: deserialize(raw), canSave: true }
  } catch (e) {
    console.warn('[persist] load failed; changes will not be saved this session', e)
    return { state: INITIAL_STATE, canSave: false }
  }
}

export async function saveState(json: string): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, json)
  } catch (e) {
    console.warn('[persist] save failed', e)
  }
}
