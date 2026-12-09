#!/usr/bin/env bash
# Установка VideoTool на macOS и Linux:  bash install.sh
# Удаление:                              bash install.sh --uninstall
#
# Всё ставится в папку пользователя (sudo не нужен):
#   macOS: ~/Library/Application Support/VideoTool
#   Linux: ~/.local/share/videotool
# Внутри: node/ (свой Node.js), app/ (программа, заменяется при обновлении), data/ (ваши данные).
set -euo pipefail

NODE_VERSION=22.24.0
SRC="$(cd "$(dirname "$0")" && pwd)"

case "$(uname -s)" in
  Darwin) OS=darwin; VT_HOME="$HOME/Library/Application Support/VideoTool" ;;
  Linux) OS=linux; VT_HOME="${XDG_DATA_HOME:-$HOME/.local/share}/videotool" ;;
  *) echo "Эта система не поддерживается. На Windows запустите install-windows.bat." >&2; exit 1 ;;
esac
case "$(uname -m)" in
  x86_64 | amd64) ARCH=x64 ;;
  arm64 | aarch64) ARCH=arm64 ;;
  *) echo "Процессор $(uname -m) не поддерживается." >&2; exit 1 ;;
esac

APP="$VT_HOME/app"
NODE_DIR="$VT_HOME/node"
LAUNCHER="$VT_HOME/videotool"
BIN_LINK="$HOME/.local/bin/videotool"
DESKTOP_ENTRY="${XDG_DATA_HOME:-$HOME/.local/share}/applications/videotool.desktop"
MAC_COMMAND="$HOME/Desktop/VideoTool.command"

step() { printf '\n\033[36m==> %s\033[0m\n' "$1"; }

stop_running() {
  pkill -f "$APP/src/desktop.js" 2>/dev/null && sleep 1 || true
}

if [ "${1:-}" = "--uninstall" ]; then
  stop_running
  rm -f "$BIN_LINK" "$DESKTOP_ENTRY" "$MAC_COMMAND"
  rm -rf "$APP" "$NODE_DIR" "$LAUNCHER"
  echo "VideoTool удалён. Ваши данные остались в: $VT_HOME/data"
  echo "Чтобы удалить и их:  rm -rf \"$VT_HOME\""
  exit 0
fi

if [ ! -f "$SRC/src/desktop.js" ]; then
  echo "Не найдены файлы программы. Распакуйте архив целиком и запустите install.sh из распакованной папки." >&2
  exit 1
fi
VERSION="$(sed -n 's/^  "version": "\(.*\)",$/\1/p' "$SRC/package.json")"
printf '\n  Установка VideoTool %s\n  Папка: %s\n' "$VERSION" "$VT_HOME"

stop_running
mkdir -p "$VT_HOME"

# 1. Node.js (своя копия, на системный Node не влияет).
if [ ! -x "$NODE_DIR/bin/node" ] || [ "$("$NODE_DIR/bin/node" -v 2>/dev/null)" != "v$NODE_VERSION" ]; then
  NAME="node-v$NODE_VERSION-$OS-$ARCH"
  BASE="https://nodejs.org/dist/v$NODE_VERSION"
  TMP="$(mktemp -d)"
  trap 'rm -rf "$TMP"' EXIT
  step "Скачиваю Node.js $NODE_VERSION ($OS-$ARCH)"
  curl -fL --progress-bar -o "$TMP/$NAME.tar.gz" "$BASE/$NAME.tar.gz"
  EXPECTED="$(curl -fsSL "$BASE/SHASUMS256.txt" | awk -v f="$NAME.tar.gz" '$2 == f { print $1 }')"
  if command -v sha256sum >/dev/null; then ACTUAL="$(sha256sum "$TMP/$NAME.tar.gz" | awk '{ print $1 }')"
  else ACTUAL="$(shasum -a 256 "$TMP/$NAME.tar.gz" | awk '{ print $1 }')"; fi
  if [ -z "$EXPECTED" ] || [ "$EXPECTED" != "$ACTUAL" ]; then
    echo "Контрольная сумма Node.js не совпала. Попробуйте ещё раз." >&2
    exit 1
  fi
  tar -xzf "$TMP/$NAME.tar.gz" -C "$TMP"
  rm -rf "$NODE_DIR"
  mv "$TMP/$NAME" "$NODE_DIR"
fi

# 2. Файлы программы.
step "Копирую программу"
rm -rf "$APP"
mkdir -p "$APP"
for item in src public scripts node_modules package.json package-lock.json; do
  [ -e "$SRC/$item" ] && cp -R "$SRC/$item" "$APP/"
done
if [ ! -d "$APP/node_modules/express" ]; then
  step "Устанавливаю зависимости (npm)"
  (cd "$APP" && PATH="$NODE_DIR/bin:$PATH" npm ci --omit=dev --no-audit --no-fund)
fi

# 3. Команда запуска и ярлыки.
step "Создаю ярлыки"
cat > "$LAUNCHER" <<EOF
#!/bin/sh
exec "$NODE_DIR/bin/node" --disable-warning=ExperimentalWarning "$APP/src/desktop.js" "\$@"
EOF
chmod +x "$LAUNCHER"
mkdir -p "$(dirname "$BIN_LINK")"
ln -sf "$LAUNCHER" "$BIN_LINK"

if [ "$OS" = darwin ]; then
  mkdir -p "$(dirname "$MAC_COMMAND")"
  cat > "$MAC_COMMAND" <<EOF
#!/bin/sh
# VideoTool: закройте это окно Терминала, чтобы остановить программу.
exec "$LAUNCHER"
EOF
  chmod +x "$MAC_COMMAND"
  WHERE="ярлык «VideoTool» на рабочем столе"
else
  mkdir -p "$(dirname "$DESKTOP_ENTRY")"
  cat > "$DESKTOP_ENTRY" <<EOF
[Desktop Entry]
Type=Application
Name=VideoTool
Comment=AI-видео
Exec="$LAUNCHER"
Icon=$APP/scripts/videotool.png
Terminal=true
Categories=AudioVideo;Video;
EOF
  WHERE="«VideoTool» в меню приложений или команда videotool"
fi

printf '\n  \033[32mГотово! VideoTool установлен.\033[0m\n'
echo "  Запуск: $WHERE."
echo "  При первом запуске придумайте логин и пароль, затем вставьте API-ключ в «Настройки → API-ключи»."
echo "  Удалить: bash \"$APP/install.sh\" --uninstall"
cp "$SRC/install.sh" "$APP/install.sh"
echo
