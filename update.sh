#!/usr/bin/env bash
# ArtStudio update on macOS / Linux: double-click update.command or run ./update.sh [archive.zip].
# One block on purpose: bash reads a script as it runs, and this file is replaced by the update.
{
  cd "$(dirname "$0")" || exit 1
  if [ -x node/bin/node ]; then export PATH="$PWD/node/bin:$PATH"; fi
  node src/update.js "$@"; rc=$?
  if [ -t 0 ]; then read -r -p "Нажмите Enter, чтобы закрыть…" _; fi
  exit $rc
}
