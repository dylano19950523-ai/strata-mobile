#!/bin/bash
# Installs strata-server as a macOS LaunchAgent: it starts at login and is
# restarted if it exits. Run again after changing the code or .env.
#
#   ./install-mac.sh             install or update
#   ./install-mac.sh uninstall   stop and remove; price history is kept
set -euo pipefail

LABEL=com.strata.quotes-server
DIR="$HOME/Library/Application Support/strata-server" # also holds state.json
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
LOG="$HOME/Library/Logs/strata-server.log"
DOMAIN="gui/$(id -u)"
URL=http://127.0.0.1:8787/v1/quotes

[ "$(uname)" = Darwin ] || { echo "這支腳本只能在 macOS 上執行" >&2; exit 1; }
[ "$(id -u)" != 0 ] || { echo "請勿使用 sudo" >&2; exit 1; }
cd "$(dirname "$0")"

loaded() { launchctl print "$DOMAIN/$LABEL" >/dev/null 2>&1; }
responding() { curl -fs --noproxy '*' --max-time 2 -o /dev/null "$URL"; }

stop() {
  loaded || return 0
  launchctl bootout "$DOMAIN/$LABEL" || true
  # bootout returns early; loading again before it finishes fails
  for _ in $(seq 20); do loaded || return 0; sleep 0.5; done
  echo "無法停止舊的服務" >&2
  exit 1
}

case "${1:-install}" in
uninstall)
  stop
  rm -f "$PLIST" "$DIR/strata-server" "$DIR/start-strata-server" "$DIR/.env"
  echo "已移除自動啟動。歷史價格保留在：$DIR/state.json"
  exit 0
  ;;
install) ;;
*)
  echo "用法：$0 [uninstall]" >&2
  exit 2
  ;;
esac

mkdir -p "$DIR" "$(dirname "$PLIST")" "$(dirname "$LOG")"
chmod 700 "$DIR"
go build -o "$DIR/strata-server.new" . # before stopping anything

stop
if responding; then
  rm -f "$DIR/strata-server.new"
  echo "已有手動啟動的 strata-server 在執行，請先按 Ctrl+C 停止，再重跑一次" >&2
  exit 1
fi
mv -f "$DIR/strata-server.new" "$DIR/strata-server"

# Copied rather than referenced: background programs may not read folders such
# as Documents or Desktop, where the repo could be.
if [ -f .env ]; then
  install -m 600 .env "$DIR/.env"
elif [ ! -f "$DIR/.env" ]; then
  echo "注意：找不到 server/.env，將沒有美股行情。補上後重跑一次即可。"
fi

cat > "$DIR/start-strata-server" <<'SH'
#!/bin/bash
cd "$(dirname "$0")" || exit 1
if [ -f .env ]; then set -a; . ./.env; set +a; fi
exec ./strata-server
SH
chmod 700 "$DIR/start-strata-server"

cat > "$PLIST" <<XML
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key><array><string>$DIR/start-strata-server</string></array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>30</integer>
  <key>StandardOutPath</key><string>$LOG</string>
  <key>StandardErrorPath</key><string>$LOG</string>
</dict>
</plist>
XML
plutil -lint -s "$PLIST"
launchctl bootstrap "$DOMAIN" "$PLIST"

for _ in $(seq 20); do
  if responding; then
    echo "已啟動，之後登入 Mac 就會自動執行。紀錄檔：$LOG"
    exit 0
  fi
  sleep 0.5
done
echo "服務沒有回應，最近的紀錄：" >&2
tail -n 20 "$LOG" >&2 || true
exit 1
