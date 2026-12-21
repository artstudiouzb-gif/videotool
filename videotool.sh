#!/usr/bin/env bash
# VideoTool on macOS / Linux: double-click VideoTool.command (macOS) or run ./videotool.sh.
cd "$(dirname "$0")" || exit 1
if [ -x node/bin/node ]; then export PATH="$PWD/node/bin:$PATH"; fi
pause() { if [ -t 0 ]; then read -r -p "Нажмите Enter, чтобы закрыть…" _; fi; }

if ! command -v node >/dev/null 2>&1; then
  echo "Не найден Node.js. Установите LTS-версию с https://nodejs.org и запустите снова."
  pause; exit 1
fi
if [ ! -d node_modules/express ]; then
  echo "Устанавливаю зависимости, это один раз…"
  npm install --omit=dev --no-audit --no-fund || { echo "Не удалось установить зависимости."; pause; exit 1; }
fi
if [ ! -f .env ]; then
  node src/setup.js || { pause; exit 1; }
fi
echo "VideoTool запускается. Не закрывайте это окно, пока работаете в студии."
node src/main.js
pause
