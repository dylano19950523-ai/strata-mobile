# strata-server

給 STRATA App 用的行情後端（Go，只用標準函式庫）。保管 API 金鑰、暫存行情、每天記錄價格。

| 市場 | 來源 | 更新頻率 |
|---|---|---|
| 台股、ETF | 證交所 OpenAPI（每日收盤） | 30 分鐘 |
| 美股 | Finnhub（需金鑰） | 1 分鐘 |
| BTC、ETH | CoinGecko（建議用 Demo 金鑰，否則常被限流） | 5 分鐘 |
| 美元匯率 | ExchangeRate-API（來源每日更新） | 1 小時 |

**僅供個人使用**：Finnhub 免費方案限個人、非商業用途；公開發布前須重新確認各來源授權。

## 在 Mac 上啟動

1. 到 finnhub.io 與 coingecko.com 申請免費金鑰，在 `server/.env` 寫入（此檔不會被 commit）：

   ```
   FINNHUB_API_KEY=...
   COINGECKO_API_KEY=...
   ```

2. 安裝並啟動（需 Go 1.22 以上）。之後每次登入 Mac 都會自動執行，當掉也會重啟：

   ```bash
   cd server
   ./install-mac.sh
   ```

3. 透過 Tailscale 提供 HTTPS 給自己的裝置。指令會印出網址，首次可能要求先在 Tailscale 後台啟用 HTTPS：

   ```bash
   tailscale serve --bg 8787
   ```

4. 在 `app/.env.local`（不會被 commit）填入該網址，並清快取重啟 App：

   ```
   EXPO_PUBLIC_QUOTES_URL=https://<你的 Mac>.<tailnet>.ts.net
   ```

   ```bash
   cd app && npm start -- --clear
   ```

刪掉 `EXPO_PUBLIC_QUOTES_URL` 就回到示範模式；兩種模式的模擬帳戶分開保存。

### 自動啟動的管理

- 更新程式或修改 `.env` 後，重跑 `./install-mac.sh` 才會生效（程式與 `.env` 會複製到資料夾 `~/Library/Application Support/strata-server/`）。
- 看紀錄：`tail -f ~/Library/Logs/strata-server.log`
- 移除：`./install-mac.sh uninstall`，歷史價格會保留。
- 是「登入後」啟動：重開機後需先登入 Mac。Tailscale 也要設為登入時開啟，手機才連得到。
- 只想暫時執行：`set -a; source .env; set +a; go run .`（不能與自動啟動的版本同時執行）。

Mac 睡眠或關機時不會更新，也不會記錄當天價格；App 會沿用最後取得的價格。

## 介面與資料

- `GET /v1/quotes`：最新行情與匯率。某來源失敗時保留上次的價格，以 `asOf` 判斷新舊。
- 資料檔預設在 `~/Library/Application Support/strata-server/state.json`（`-data` 可改），含每日歷史價格。**歷史無法事後補齊，請勿刪除。** 檔案損壞時程式會拒絕啟動，以免覆寫。
- 只監聽 `127.0.0.1:8787`（`-addr` 可改），沒有登入機制，請勿直接開放到網際網路。

測試：`go test -race ./...`
