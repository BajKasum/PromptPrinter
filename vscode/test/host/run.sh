#!/usr/bin/env bash
# Runs the built package inside a real VS Code (Linux, no screen needed), in the oldest version package.json allows. Usage, after
# `npm run build`: bash test/host/run.sh <folder of VS Code>
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
editor="$1"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

# The packed file is what a marketplace gets: the editor has to accept it.
"$editor/bin/code" --no-sandbox --user-data-dir "$work/user" --extensions-dir "$work/extensions" --install-extension "$here"/../../dist/*.vsix
"$editor/bin/code" --no-sandbox --user-data-dir "$work/user" --extensions-dir "$work/extensions" --list-extensions | grep -qx promptprinter.promptprinter

# The tests run on the installed copy, which has lost the sight of cli/ beside it.
export PROMPTPRINTER_CONFIG_DIR="$work/config"
mkdir -p "$work/config" "$work/project"
installed=("$work"/extensions/promptprinter.promptprinter-*)
xvfb-run -a "$editor/code" --no-sandbox --disable-gpu --disable-workspace-trust --skip-welcome --skip-release-notes --disable-updates \
  --user-data-dir "$work/user" --extensions-dir "$work/none" \
  --extensionDevelopmentPath="${installed[0]}" --extensionTestsPath="$here/index.cjs" "$work/project"
