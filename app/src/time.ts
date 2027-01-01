// Relative-time display for the order log. Pure: `now` is a parameter so
// tests need no fake clock.

export function formatRelative(ts: number, now: number): string {
  const sec = Math.max(0, Math.floor((now - ts) / 1000))
  if (sec < 60) return '剛剛'
  if (sec < 3600) return Math.floor(sec / 60) + ' 分前'
  const d = new Date(ts)
  const pad = (n: number) => String(n).padStart(2, '0')
  const time = pad(d.getHours()) + ':' + pad(d.getMinutes())
  const today = new Date(now)
  if (d.toDateString() === today.toDateString()) return time
  const date = d.getMonth() + 1 + '/' + d.getDate() + ' ' + time
  return d.getFullYear() === today.getFullYear() ? date : d.getFullYear() + '/' + date
}
