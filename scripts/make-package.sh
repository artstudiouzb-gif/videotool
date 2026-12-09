#!/usr/bin/env bash
# Собирает архив для установки на других компьютерах: dist/VideoTool-<версия>.zip
# Внутри: программа с зависимостями и установщики (install-windows.bat, install.sh).
# Node.js в архив не входит: установщик сам скачивает нужную версию для системы.
set -euo pipefail
cd "$(dirname "$0")/.."

VERSION="$(node -p "require('./package.json').version")"
NAME="VideoTool-$VERSION"
OUT="$PWD/dist"
STAGE="$OUT/$NAME"

rm -rf "$STAGE" "$OUT/$NAME.zip"
mkdir -p "$STAGE/scripts"
cp -R src public package.json package-lock.json install.sh install-windows.bat CHANGELOG.md "$STAGE/"
cp scripts/install-windows.ps1 scripts/uninstall-windows.ps1 scripts/videotool.ico scripts/videotool.png "$STAGE/scripts/"
cp scripts/INSTALL.txt "$STAGE/INSTALL.txt"
# Только зависимости для работы (express — чистый JS, одинаковый для всех систем).
(cd "$STAGE" && npm ci --omit=dev --no-audit --no-fund --silent)

# Windows ждёт в .bat и .ps1 переводы строк CRLF.
for f in "$STAGE/install-windows.bat" "$STAGE/scripts/"*.ps1 "$STAGE/INSTALL.txt"; do
  sed -i.bak 's/\r$//; s/$/\r/' "$f" && rm -f "$f.bak"
done
chmod +x "$STAGE/install.sh"

(cd "$OUT" && zip -qr -X "$NAME.zip" "$NAME")
rm -rf "$STAGE"
echo "Готово: dist/$NAME.zip ($(du -h "$OUT/$NAME.zip" | cut -f1))"
