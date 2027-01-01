# STRATA 層析 — 軟體文件

> 個人化投資理財 App（看盤 / 模擬交易 / 策略報告 / AI 介面助理）
> 版本 0.1.0 · Expo SDK 52 / React Native 0.76 / TypeScript 5.3
> 文件日期：2026-07-06（依 commit `f1ab13e` 審查）

---

## 1. 專案概述

STRATA（層析）是一個 **agent-customizable** 的個人理財手機 App：使用者除了直接操作 UI，也能透過自然語言指令（介面助理）即時重塑整個介面——切換主題、增減看盤欄位、調整主色與字級、切換頁面。

專案源自 Claude Design 交接包（`project/Strata-手機版.dc.html` HTML 原型），以 Expo / React Native 重新實作為真正的原生 App。設計理念（見 `chats/chat1.md`）是探索「第三層 MVP」：**以對話驅動的 Generative UI**，而非讓 agent 執行任意程式碼。

### 儲存庫結構

```
strata-mobile/
├── README.md            # Claude Design 交接說明（給 coding agent）
├── chats/               # 設計對話逐字稿（產品意圖來源）
├── project/             # HTML 原型、截圖（設計基準）
├── docs/                # 本文件
├── server/              # 行情後端（Go），見 server/README.md
└── app/                 # ★ Expo App 本體
```

---

## 2. 技術棧

| 類別 | 選型 | 版本 |
|---|---|---|
| 框架 | Expo（managed workflow，newArchEnabled） | ~52.0.0 |
| Runtime | React Native / React | 0.76.9 / 18.3.1 |
| 語言 | TypeScript（strict via tsc --noEmit） | ~5.3.3 |
| 繪圖 | react-native-svg | 15.8.0 |
| UI 輔助 | expo-blur（底部導覽毛玻璃）、react-native-safe-area-context | — |
| 字型 | expo-font + vendored TTF（Noto Sans/Serif SC、IBM Plex Mono） | — |
| 狀態管理 | 單一 `useState<AppState>`（無外部套件） | — |
| 測試 | Jest（preset `jest-expo`）單元測試 + `npm run typecheck` | ^29.7.0 |

支援平台：iOS（直式、不支援平板）、Android、Web（metro bundler）。

---

## 3. 架構

### 3.1 整體資料流（單向）

```
                    ┌────────────────────────────┐
                    │  App.tsx（單一狀態根）        │
                    │  useState<AppState>          │
                    │  buildTheme() → Theme tokens │
                    └──────┬──────────────┬───────┘
             props（state + Theme）   callbacks（setters）
                    ┌──────▼──────────────▼───────┐
   Header · WatchView · TradeView · ReportView · AiSheet · BottomNav
                    └──────────────▲──────────────┘
                                   │ 自然語言指令
                    ┌──────────────┴──────────────┐
                    │ runCommand(state, text)      │  純函式
                    │ → { patch, reply }           │
                    └─────────────────────────────┘
```

- **狀態**：全部集中在 `App.tsx` 的一個 `useState<AppState>`，以 setter 閉包下傳。無 Context、無 Redux——對此規模是合理的極簡選擇。
- **主題**：`buildTheme()` 將 `{theme, accent, fontScale}` 轉成扁平 token 物件（取代原型的 CSS variables），由 `useMemo` 快取。
- **指令**：`runCommand` 是**純 reducer**（`(state, text) → {patch, reply} | null`），與 UI 完全解耦，可獨立單元測試。這是為未來接真 LLM 預留的 tool contract。

### 3.2 檔案職責

| 檔案 | 職責 |
|---|---|
| `App.tsx` | 根組件：字型載入、AppState、theme 衍生、頁面組合、SafeArea |
| `src/state.ts` | `AppState` 型別 + `INITIAL_STATE` |
| `src/data.ts` | 資產宇宙（9 檔：台股/ETF/美股/加密）、欄位目錄（9 欄）、格式化 helpers |
| `src/theme.ts` | `buildTheme()`、accent/漲跌色票（**紅漲綠跌**台灣慣例）、`dirColor`、`cardShadow` |
| `src/fonts.ts` | 字型註冊 + 字重→family 對映（RN 不合成字重） |
| `src/chart.ts` | 確定性（seeded PRNG）K 線 / 20MA / 量能 / 權益曲線幾何運算 |
| `src/command.ts` | 自然語言指令解析器（關鍵字比對） |
| `src/order.ts` | 下單引擎（純 reducer）：`validateOrder`（資金/庫存檢查）+ `applyOrder`（持倉/現金/紀錄更新）；美股以 `USD_TWD` 換算台幣，成交匯率記於委託的 `fx` |
| `src/report.ts` | 報告引擎（純函式）：重播委託紀錄，算出損益、勝率、曲線、平倉明細 |
| `src/time.ts` | `formatRelative(ts, now)` — 委託紀錄相對時間顯示 |
| `src/persist.ts` | 狀態持久化：存取 AsyncStorage（示範帳戶 `strata:state:v2`、即時帳戶 `strata:live:v1`、行情快取 `strata:quotes:v1`；讀到 v1 時自動升級，曾交易美股的 v1 帳戶因未換匯而重置，設定保留）、讀回時驗證。帳戶三欄（持倉/現金/紀錄）整組還原，損壞則整組回預設；讀取失敗時該次不寫入 |
| `src/market.ts` | 行情模型：示範行情或伺服器行情；沒有報價的資產價格為 0、禁止下單，不會退回示範價 |
| `src/useLiveMarket.ts` | 前景時每 60 秒向後端取行情；失敗時沿用最後價格並標示離線 |
| `components/MarketNote` | 行情狀態列與資料來源標示 |
| `components/Header` | STRATA 字標 + 留白/密集主題切換 |
| `components/WatchView` | **看盤**：hero 卡（K 線圖 + 徽章）、欄位 chips、自選清單卡片 |
| `components/TradeView` | **交易**：買賣 ticket、持倉、模擬委託紀錄 |
| `components/ReportView` | **報告**：損益統計格、累計已實現損益曲線、平倉明細 |
| `components/AiSheet` | **介面助理** bottom sheet：訊息、快速 chips、輸入列 |
| `components/BottomNav` | 毛玻璃固定底部導覽（看盤/交易/報告/助理） |
| `components/CandleChart` / `EquityChart` | SVG 呈現層（viewBox 拉伸，與原型一致） |

### 3.3 狀態模型（`AppState`）

```ts
{
  view: 'watch' | 'trade' | 'report'   // 目前頁面
  theme: 'light' | 'dark'              // 留白 / 密集
  accent: 'teal'|'blue'|'amber'|'violet'|'rose'
  fontScale: number                    // 0.9 / 1 / 1.15
  cols: ColKey[]                       // 看盤顯示欄位（agent 可增減）
  selected: string                     // 選中資產 symbol
  side: 'buy'|'sell';  qty: number     // 交易 ticket
  orderLog: OrderLogEntry[]            // 最近 6 筆模擬委託（含 ts 時間戳）
  positions: Record<string, Position>  // 持倉 {qty, avgPrice}；下單即時更新
  cash: number                         // 模擬可用資金（起始 100 萬）
  aiOpen: boolean;  draft: string      // 助理 sheet
  messages: ChatMessage[]              // 對話紀錄
}
```

---

## 4. 功能規格

### 4.1 看盤（Watch）— 核心功能

- **Hero 卡**：選中資產的名稱/代號/市場、現價、漲跌，44 根 K 線 + 20 期均線 + 量能直方圖（`react-native-svg`），下方 RSI / MACD / 本益比徽章。
- **顯示欄位 chips**：9 個欄位（現價、漲跌、漲跌幅、成交量、成交額、市值、RSI、MACD、本益比）可點擊開關；也可由助理指令增減。
- **自選清單**：每檔資產一張卡；額外啟用的欄位以 tag 列呈現在卡片下方。點卡片切換選中資產。
- **圖表確定性**：K 線由 symbol 做 FNV-1a seed 的 mulberry32 PRNG 生成，同一資產每次渲染完全相同——展示資料穩定、可截圖回歸比對。

### 4.2 交易（Trade）— 模擬

- 買/賣切換（買=紅、賣=綠，台灣慣例）、數量 stepper + 數字輸入（可清空編輯、失焦提交、下限 1）、預估金額、送出（模擬）。
- **下單規則**（`order.ts`，禁止賣空、現金不可為負）：買進檢查可用資金、以加權平均更新持倉成本；賣出檢查持有股數、減倉（歸零移除）。不合法時送出鈕置灰並顯示原因（可用資金不足／持有股數不足）。
- 送出後：更新持倉、增減現金、寫入委託紀錄（保留完整歷史，畫面顯示最近 6 筆；含時間戳，顯示「剛剛／N 分前／HH:MM」，跨日加上日期）。
- 持倉區：由 `AppState.positions` 即時渲染（初始種子 2330/AAPL/NVDA），以現價計算未實現損益；空倉顯示「目前無持倉」。

### 4.3 報告（Report）— 依模擬委託計算

- `buildReport()`（`report.ts`，純函式）從初始帳戶重播委託紀錄，取得每筆賣出當時的平均成本；金額一律為台幣。
- 統計格：總損益、總報酬、勝率、已實現、未實現、委託次數。總報酬的分母是起始資產（初始現金＋種子持倉成本）。尚未賣出時勝率顯示「—」。
- 曲線為**累計已實現損益**，不是每日權益；平倉明細顯示最近 20 筆。
- **不提供年化、最大回撤、夏普值**：需要每日價格序列，待接上行情後再做。
- 起始帳戶取自 `openingAccount()`（即時模式為 100 萬現金、無持股）；損益含匯率變動，持倉以 `avgFx` 記錄買進匯率；日後若更改種子持倉，需一併處理已存的委託紀錄。

### 4.4 介面助理（AI Sheet）

指令解析器 `runCommand` 支援的意圖（關鍵字/正則比對，中英混合）：

| 意圖 | 範例觸發詞 | 效果 |
|---|---|---|
| 風格預設 | 資訊密集/專業/bloomberg ↔ 留白/極簡/minimal | theme dark ↔ light |
| 明暗 | 深色/夜間/dark ↔ 淺色/日間/light | theme |
| 主色 | 「主色換藍」「玫瑰色系」 | accent（藍/紫/琥珀/青/玫瑰） |
| 字級 | 字大一點 / 字小一點 | fontScale 1.15 / 0.9 |
| 導頁 | 模擬交易/下單 · 報告/績效 · 看盤/行情 | view |
| 欄位增減 | 「加上市值與本益比」「移除 RSI」 | cols（9 欄同義詞表） |
| 重置 | 重置/還原/預設/reset | 回到預設 UI（不動帳戶） |
| 重置帳戶 | 「重置帳戶」「清空持倉」 | 持倉、現金、委託紀錄回到初始值（不動 UI） |

單句可複合多個意圖（例：「換深色並加上市值」一次完成兩件事）。無法辨識時回覆使用提示。

---

## 5. 設計系統

- **雙主題**：留白（light：米白底、白卡、18px 圓角、微陰影）↔ 密集（dark：近黑底、13px 基準字、14px 圓角、無陰影）。
- **色彩**：漲跌遵循台灣慣例**紅漲綠跌**，且 dark/light 各有對比調校後的色值。
- **字型策略**（`fonts.ts` + vendored TTF）：
  - Noto Sans SC 400/500/700 — 全量（需渲染使用者任意輸入的中文）；
  - Noto Serif SC 600/700 — **pyftsubset 預先子集化**（僅標題字，11 MB → ~120 KB）；
  - IBM Plex Mono 400/500/600 — 所有表格數字。
  - RN 不合成字重，故以 `sans(500)` 等 helper 對映到正確 family。

---

## 6. 實作完整度評估

**建置健康度**：`npm ci` 乾淨安裝成功；`tsc --noEmit` **0 錯誤**。程式碼品質整體優良：型別完整、模組邊界清楚、註解說明「為什麼」、無死碼。

| 模組 | UI 還原度 | 功能完整度 | 缺口 |
|---|---|---|---|
| 看盤 | ✅ 高 | 🟡 展示級 | 可接真實行情；K 線與指標仍為示意 |
| 交易 | ✅ 高 | ✅ 模擬完整 | 下單↔持倉↔現金已打通（`order.ts`），含資金/庫存驗證 |
| 報告 | ✅ 高 | 🟡 依模擬委託計算 | 後端已開始記錄每日價格，權益曲線與風險指標待做 |
| 介面助理 | ✅ 高 | 🟡 MVP | 關鍵字解析，未接 LLM（roadmap 已明列） |
| 基礎設施 | — | 🟡 部分 | 已有測試（App 126 案例，另有 Go 測試）、本機持久化與行情後端、無 CI、app.json 無 icon/splash |

**整體評價：這是一個高品質的「互動原型 / 展示級 App」（~原型 100%、產品 40%）**——UI 與互動骨架完整、可跑，但所有資料皆為 illustrative，尚無真實產品後端。此定位與 README roadmap 的自我描述一致。

### 已發現缺陷（審查發現）

| 編號 | 嚴重度 | 位置 | 描述 |
|---|---|---|---|
| C1 | ✅ 已修復 | `command.ts` | 「**不要** RSI」原本無法移除欄位（`不要` 的 `要` 誤觸加入意圖）。修法：判斷 add 前先剔除 `不要`。回歸測試：`command.test.ts`。 |
| T1 | ✅ 已修復 | `order.ts`（新） | 原本委託不更新持倉、無資金/庫存檢查。修法：持倉搬入 `AppState.positions`（保留 3 檔種子），新增純 reducer `validateOrder`/`applyOrder`（禁止賣空、現金不可為負、加權平均成本），送出鈕依驗證結果置灰＋顯示原因。回歸測試：`order.test.ts`、`TradeView.test.tsx`。 |
| T2 | ✅ 已修復 | `time.ts`（新） | 原本委託時間寫死「剛剛」。修法：`OrderLogEntry` 改存 `ts` 時間戳，渲染時以 `formatRelative` 換算（剛剛／N 分前／HH:MM）。回歸測試：`time.test.ts`。 |
| D1 | ✅ 已修復 | `data.ts` | 原本 `fmt(0)` 回傳 `—`。修法：移除零特判（無資料語意本就由 `cellText` 三元判斷負責），漲跌為 0 顯示 `0.00`、現金歸零顯示 `0`。回歸測試：`data.test.ts`。 |
| T3 | ✅ 已修復 | `TradeView.tsx` | 原本數量輸入框清空立即被彈回 1。修法：本地 `qtyText` 草稿允許編輯中暫時為空，失焦時提交並夾住下限 1。回歸測試：`TradeView.test.tsx`。 |
| A1 | ✅ 已修復 | `App.tsx` | 鍵盤可能遮擋交易輸入框。修法：主 ScrollView 加 `automaticallyAdjustKeyboardInsets` + `keyboardShouldPersistTaps="handled"`（宣告式 prop，無專屬測試）。 |

---

## 7. 測試現況評估

### 現況：**單元測試＋組件測試已建置（jest-expo + @testing-library/react-native）**

- `npm test`：**12 個測試套件、126 個案例，全數通過**。
  - `command.test.ts`（28）— 指令解析器：各意圖正反例、複合指令、「不要」歧義（C1 回歸）、重置、fallback、純函式性。
  - `order.test.ts`（17）— 下單引擎：資金/庫存驗證、加權平均成本、開倉/減倉/平倉、紀錄完整保留、錯誤回傳、純函式性。
  - `data.test.ts`（14）— 格式化邊界（0、正負號、千分位）、資產查找 fallback。
  - `chart.test.ts`（8）— 圖表幾何確定性、K 線/量能/MA(20)、紅漲綠跌色值、viewBox 邊界。
  - `time.test.ts`（4）— 相對時間換算（剛剛／N 分前／HH:MM／跨日日期）。
  - `persist.test.ts` — 存取往返、損壞資料 fallback、讀取失敗。
  - `report.test.ts`（5）、`ReportView.test.tsx`（2）— 損益計算、成本基礎、與帳戶實際價值一致、空狀態與虧損顯示。
  - `market.test.ts`、`App.live.test.tsx` — 行情解析與合併、無報價、匯率損益、離線、帳戶隔離。
  - `App.test.tsx`（3，整合測試）— 下單後重啟仍保留、啟動與切頁不寫入、讀取失敗不覆寫。
  - `TradeView.test.tsx`（9，組件測試）— 數量輸入草稿行為、持倉由 props 渲染、空倉狀態、驗證失敗時送出鈕停用＋原因顯示。
- 其他關卡：`npm run typecheck`（通過）。
- 尚無 E2E、CI。

### 後續測試策略（依投資報酬率排序）

1. ~~單元測試~~ ✅ 已完成（見上）
2. **組件整合測試**——已起步（TradeView）；可再補 AiSheet 輸入指令 → 斷言 WatchView chips / 主題實際改變（走完 App.tsx 的 applyCommand 迴路）。
3. **E2E（產品化之後）**——Maestro（YAML flow，對 Expo 友好）或 Detox：看盤→交易→送單→報告的關鍵路徑，加上深色/淺色截圖回歸（K 線確定性生成正適合 screenshot diff）。
4. **CI**——GitHub Actions：`typecheck` + `npm test` 每次 push 執行。

---

## 8. 路線圖（README 既列 + 審查補充)

1. 介面助理接真 LLM（保留 `{patch, reply}` tool contract）— README 已列
2. ~~狀態持久化~~ ✅ 已完成（AsyncStorage，`persist.ts`）
3. ~~即時行情資料源~~ ✅ 已完成（`server/`；台股為每日收盤）。後續：以每日歷史價格計算真實 K 線、指標、權益曲線、年化、回撤、夏普
4. ~~補上單元測試~~ ✅ 已完成（126 案例，見第 7 節） — 審查補充
5. ~~修復第 6 節缺陷~~ ✅ 全部修復（C1、T1、T2、D1、T3、A1） — 審查補充
6. 交易↔持倉已打通（`order.ts`）；報告頁已改由實際模擬交易計算 ✅（`report.ts`）
7. app.json 補 icon / splash；無障礙標籤（`accessibilityRole` 等目前全缺） — 審查補充

### 未來計劃：整合 InvestAgent（尚未開始）

待上述既有項目之後再評估，目前不影響開發順序。

- **定位**：Strata 作為 InvestAgent 的唯讀手機介面；帳本、計算與投資規則留在 InvestAgent。
- **方式**：由 InvestAgent 提供唯讀 JSON API，App 可切換「示範／InvestAgent」資料來源。
- **範圍**：看盤顯示真實持股與現價；報告顯示真實報表與回測結果；交易頁維持模擬，不寫入真實帳本。
- **前提**：InvestAgent 端同意新增此介面，並完成唯讀 API。
- **隱私**：本 repo 為公開，真實持股、金額、API 位址與 token 一律不得 commit，範例只用假資料。
