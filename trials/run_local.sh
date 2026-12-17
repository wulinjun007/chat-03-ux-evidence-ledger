#!/bin/sh
# 本地起服务并跑 t1 + t5（Playwright 包在 flock /tmp/sidebiz-browser.lock 内）。用法：sh run_local.sh 8735
cd "$(dirname "$0")"
PORT=$1
(cd .. && exec python3 -m http.server $PORT >/dev/null 2>&1) & SRV=$!
sleep 1
export CHROME=$(ls -d ~/.cache/ms-playwright/chromium-1259/chrome-linux*/chrome | head -1)
BASE=http://127.0.0.1:$PORT/ OUT=t1_result.json flock /tmp/sidebiz-browser.lock node t1_app.mjs
BASE=http://127.0.0.1:$PORT/ OUT=t5_result.json flock /tmp/sidebiz-browser.lock node t5_page.mjs
kill $SRV
