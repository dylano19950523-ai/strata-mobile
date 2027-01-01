// Polls our quotes server while the app is in the foreground. Does nothing
// when no server is configured (demo mode).

import { useEffect, useRef } from 'react'
import { AppState as RNAppState } from 'react-native'
import { liveMarket, mergeQuotes, parseQuotes, type Market, type Quotes } from './market'
import { saveQuotes } from './persist'

const POLL_MS = 60_000
const TIMEOUT_MS = 10_000

// Set in app/.env.local, which is not committed.
export const QUOTES_URL = (process.env.EXPO_PUBLIC_QUOTES_URL ?? '').replace(/\/+$/, '')

async function fetchQuotes(url: string): Promise<Quotes> {
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(url + '/v1/quotes', { signal: ctl.signal })
    if (!res.ok) throw new Error('HTTP ' + res.status)
    const q = parseQuotes(await res.json(), Date.now())
    if (!q) throw new Error('unexpected response')
    return q
  } finally {
    clearTimeout(timer)
  }
}

export function useLiveMarket(
  url: string,
  initial: Quotes,
  onMarket: (m: Market) => void,
): void {
  const known = useRef(initial)
  const notify = useRef(onMarket)
  notify.current = onMarket

  useEffect(() => {
    if (!url) return
    let stopped = false
    let busy = false
    const refresh = async () => {
      if (busy || RNAppState.currentState === 'background') return
      busy = true
      let offline = false
      try {
        known.current = mergeQuotes(known.current, await fetchQuotes(url))
        void saveQuotes(known.current)
      } catch (e) {
        offline = true
        console.warn('[quotes] refresh failed', e)
      } finally {
        busy = false
      }
      if (!stopped) notify.current(liveMarket(known.current, offline))
    }
    void refresh()
    const timer = setInterval(refresh, POLL_MS)
    const sub = RNAppState.addEventListener('change', (s) => {
      if (s === 'active') void refresh()
    })
    return () => {
      stopped = true
      clearInterval(timer)
      sub.remove()
    }
  }, [url])
}
