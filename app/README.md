# STRATA 層析 — 手機版 (Expo / React Native)

A real React Native app (Expo SDK 52) implementing the **Strata-手機版** design from
the Claude Design handoff bundle: an agent-customizable personal-finance app whose
UI is reshaped by natural-language commands.

This is a native mobile app — not a browser prototype. The OS provides the status
bar and safe areas (`react-native-safe-area-context`); there is no simulated phone
bezel.

## Features

- **看盤 (Watch)** — hero card with a candlestick + 20-period MA + volume chart
  (`react-native-svg`), a selectable watchlist, and toggleable display-field chips
  (現價 / 漲跌幅 / 成交量 / 市值 / RSI / MACD / 本益比 …). Extra fields render as tag
  rows under each card.
- **交易 (Trade)** — simulated buy/sell ticket (side toggle, quantity stepper,
  estimated cost, submit), live cash balance, holdings with P&L, and an order log.
  Orders update holdings (weighted-average cost); no shorting, no negative cash —
  invalid orders disable the submit button with a reason.
- **報告 (Report)** — computed from your own simulated orders: total / realized /
  unrealized P&L, win rate, a cumulative realized P&L curve, and closed trades. US stocks
  convert to TWD at a fixed demo rate (`USD_TWD` in `src/data.ts`).
- **介面助理 (AI assistant)** — a bottom sheet where typed commands live-reshape the
  whole UI. Try: 「換深色資訊密集風」「加上市值與本益比」「移除 RSI」「切換到策略報告」,
  or tap a quick chip. (Keyword parser — see [Roadmap](#roadmap) for wiring a real LLM.)
- **Two themes** toggled top-right: **留白** (light, airy) ↔ **密集** (dark, dense).
  Accent color and font scale are also agent-adjustable. Colors follow the Taiwan
  convention: **紅漲 綠跌** (up = red, down = green).

- **Saved on device** — theme, accent, font scale, columns, selected asset, holdings,
  cash and the full order history survive a restart. Chat and drafts do not. Say
  「重置帳戶」 to the assistant to restore the simulated account.

- **Live quotes (optional)** — set `EXPO_PUBLIC_QUOTES_URL` in `.env.local` to use real
  prices from [`../server`](../server/README.md). Without it the app runs on fixed demo
  prices. Each mode keeps its own simulated account. Candles, RSI, MACD, market cap and
  P/E are still illustrative and labelled so.

## Run it

```bash
cd app
npm install
npm start          # Expo dev server — press i (iOS), a (Android), or w (web)
# or target a platform directly:
npm run ios
npm run android
npm run web
```

`npm run typecheck` runs `tsc --noEmit`. `npm test` runs the Jest unit tests
(`src/__tests__/` — command parser, formatting helpers, chart geometry).

## Architecture

```
app/
├── App.tsx                 # root: fonts, app state, theme, composition, SafeArea
├── index.js                # registerRootComponent
├── assets/fonts/           # vendored fonts (see "Fonts" below)
└── src/
    ├── state.ts            # AppState shape + INITIAL_STATE
    ├── data.ts             # asset universe, column catalog, formatting helpers
    ├── theme.ts            # buildTheme() → typed token object; dirColor, cardShadow
    ├── fonts.ts            # font registration + weight→family helpers
    ├── chart.ts            # deterministic candle / MA / volume / equity geometry
    ├── command.ts          # runCommand(): pure NL-command → state patch + reply
    ├── order.ts            # validateOrder()/applyOrder(): pure order engine
    ├── market.ts           # demo / live prices: parse, merge, lay over the asset list
    ├── useLiveMarket.ts    # polls the quotes server while in the foreground
    ├── report.ts           # buildReport(): replays orders into P&L, win rate, curve
    ├── time.ts             # formatRelative(): order-log timestamps
    ├── persist.ts          # save/restore the durable state slice (AsyncStorage)
    └── components/
        ├── Header.tsx      CandleChart.tsx  EquityChart.tsx
        ├── WatchView.tsx   TradeView.tsx    ReportView.tsx
        ├── AiSheet.tsx     BottomNav.tsx
```

State lives in one `useState<AppState>` at the root; `buildTheme()` derives a flat
token object (hex/px) from `theme/accent/fontScale`, replacing the prototype's CSS
variables. `runCommand` is a pure reducer, so the command parser is trivially
testable in isolation.

### Fonts

Fonts are **vendored** under `assets/fonts/` so the bundle contains exactly the eight
files used — importing from the `@expo-google-fonts` package index would drag in every
weight and italic (~100 MB of CJK fonts).

- **Noto Sans SC** (400/500/700) — full; body text and the assistant echoes arbitrary
  user-typed Chinese, so it cannot be subset.
- **Noto Serif SC** (600/700) — **pre-subset** to the glyphs the UI renders
  (headings + STRATA wordmark), dropping each weight from ~11 MB to ~120 KB.
- **IBM Plex Mono** (400/500/600) — full; small, Latin, used for all tabular numerals.

To re-subset the serif fonts after adding new heading glyphs, use `pyftsubset`
(`pip install fonttools brotli`) against the union of CJK characters in `src/`.

## Roadmap

- Wire 介面助理 to a real LLM so free-form sentences (not just keywords) drive the UI.
  Keep the existing `runCommand` output shape (`{ patch, reply }`) as the tool contract.
- Use the server's daily price history for real candles and indicators, an equity curve,
  annualised return, drawdown and Sharpe.
- **Future (not started):** integrate InvestAgent as a read-only data source — real
  holdings on 看盤 and real reports on 報告, via a JSON API. 交易 stays simulated.
  See `docs/software-documentation.md` §8.
