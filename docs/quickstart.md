# STRATA 層析 — 快速上手指南

> 目標讀者：一般軟體工程師（不需要 React Native 經驗）。
> 照本文件由上往下操作，即可在本機跑起來、裝到手機、部署，並上手使用。

本專案是 **Expo（React Native）** App，原始碼在 `app/` 目錄。所有指令都在 `app/` 下執行。

---

## 1. 環境需求

| 工具 | 版本 | 說明 |
|---|---|---|
| Node.js | 18 LTS 以上（建議 20） | `node -v` 確認 |
| npm | 隨 Node 附帶 | — |
| 手機 App「**Expo Go**」 | 最新版 | App Store / Google Play 免費下載（在實機上跑最簡單的方式） |
| Xcode（選用） | 15+ | 只有要跑 **iOS 模擬器**才需要，macOS 限定 |
| Android Studio（選用） | 最新版 | 只有要跑 **Android 模擬器**才需要 |

> 不想裝 Xcode / Android Studio 也完全可以：用手機上的 Expo Go 掃 QR code，或直接用瀏覽器（web 模式）。

## 2. 安裝與啟動（開發模式）

```bash
git clone <repo-url>
cd strata-mobile/app
npm install        # 安裝依賴（約 1 分鐘）
npm start          # 啟動 Expo dev server
```

`npm start` 之後終端機會顯示 QR code 與選單：

| 你想在哪裡跑 | 操作 |
|---|---|
| **自己的手機**（最推薦） | 打開 Expo Go：iPhone 用相機掃 QR code；Android 在 Expo Go 內掃。手機和電腦需在同一個 Wi-Fi。 |
| iOS 模擬器 | 按 `i`（需要 Xcode） |
| Android 模擬器 | 按 `a`（需要 Android Studio，且模擬器已啟動） |
| 瀏覽器 | 按 `w`，或直接 `npm run web` |

改動程式碼會自動熱更新，不需重啟。

## 3. 驗證（編譯檢查與測試）

```bash
npm run typecheck   # TypeScript 編譯檢查（tsc --noEmit）
npm test            # Jest 測試（12 套件、126 個案例）
```

兩者都應該零錯誤通過。改完程式碼後，交付前請跑這兩個指令。

## 4. 部署

### 4a. 部署為網頁（最簡單）

```bash
npx expo export --platform web
```

產物在 `dist/`，是純靜態網站——丟到任何靜態主機即可（Netlify、Vercel、GitHub Pages、`python3 -m http.server` 都行）。

### 4b. 打包成手機安裝檔（EAS Build，雲端編譯）

Expo 官方的雲端建置服務，**不需要本機裝 Xcode/Android Studio**。需要免費的 [expo.dev](https://expo.dev) 帳號。

```bash
npm install -g eas-cli
eas login                                # 登入 expo 帳號
eas build:configure                      # 首次執行：產生 eas.json 並綁定專案
eas build --platform android --profile preview   # 產出可直接安裝的 .apk
eas build --platform ios                 # 產出 iOS 建置（需 Apple 開發者帳號 US$99/年）
```

建置完成後，終端機會給一個下載連結：Android 直接下載 `.apk` 安裝；iOS 需透過 TestFlight 或 Ad Hoc 發佈。

> 注意：本專案尚未設定 `eas.json`、app icon 與 splash 畫面（`app.json` 中未定義）。
> `eas build:configure` 會引導你補齊；上架商店前需要準備 icon 圖檔。

### 4c. 本機原生編譯（進階，通常不需要）

```bash
npx expo run:ios       # 需要 Xcode
npx expo run:android   # 需要 Android Studio + JDK
```

只有在需要偵錯原生層時才用這條路；日常開發用第 2 節的方式即可。

## 5. 使用說明

App 是一個**可用自然語言指令重塑介面**的模擬看盤／交易 App。資料為展示用假資料，交易為模擬（不涉真錢）。

### 5.1 四個分頁（底部導覽）

| 分頁 | 功能 |
|---|---|
| **看盤** | 上方大卡是選中資產的 K 線圖（K 線＋20 日均線＋量能）。中間一排 chips 可開關顯示欄位（現價/漲跌幅/RSI/市值…）。下方是自選清單，點任一張卡切換選中資產。 |
| **交易** | 模擬下單：選買/賣 → 調數量 → 送出。起始資金 NT$1,000,000。買進會檢查資金、賣出會檢查持股，不足時按鈕變灰並顯示原因。美股以固定示範匯率（1 美元 = NT$32）換算台幣。持倉與委託紀錄即時更新。 |
| **報告** | 依你的模擬委託計算：總損益、已實現／未實現、勝率、累計已實現損益曲線、平倉明細。 |
| **助理** | 本 App 的特色功能，見下。 |

### 5.2 介面助理（自然語言改介面）

點底部「助理」開啟對話框，輸入中文指令，畫面立即改變。可以試：

```
換深色資訊密集風        → 切成深色密集主題
加上市值和本益比        → 看盤卡片多顯示兩個欄位
移除 RSI               → 拿掉 RSI 欄位
主色換紫               → 全 App 強調色變紫
字大一點               → 全域字級放大
切換到策略報告          → 跳到報告頁
重置                   → 還原預設介面（不影響帳戶）
重置帳戶               → 持倉、資金、委託紀錄回到初始值
```

一句可以複合多個指令（例：「換深色並加上市值」）。也可直接點對話框內的快速按鈕。

### 5.3 真實行情（選用）

預設使用固定的示範價格。要用真實行情，請依 `server/README.md` 在 Mac 上啟動後端。真實行情使用另一個模擬帳戶（100 萬現金、無持股），示範帳戶不受影響。

### 5.4 其他

- 右上角「留白／密集」可手動切換淺色/深色主題。
- 漲跌顏色採台灣慣例：**紅漲、綠跌**。
- 介面設定、持倉、資金與委託紀錄會存在裝置上，重啟後保留；對話內容不保存。

## 6. 常見問題

| 症狀 | 解法 |
|---|---|
| Expo Go 掃碼後連不上 | 確認手機與電腦在同一 Wi-Fi；公司網路擋 LAN 時改用 `npm start -- --tunnel` |
| `npm start` 報 port 被占用 | 按提示改用其他 port，或關掉舊的 dev server |
| 模擬器按 `i`/`a` 沒反應 | 確認 Xcode／Android Studio 已安裝且模擬器可獨立啟動 |
| 畫面字型怪異 | 首次載入需等字型（畫面會先顯示 loading 圈）；熱更新偶爾失效時按 `r` 重載 |
| 測試或 typecheck 失敗 | 先 `rm -rf node_modules && npm install` 排除依賴問題 |

## 7. 延伸閱讀

- `docs/software-documentation.md` — 完整軟體文件（架構、模組規格、測試策略）
- `app/README.md` — 開發者導向的專案說明（字型子集化、架構圖）
