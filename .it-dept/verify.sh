#!/usr/bin/env bash
set -euo pipefail

NODE_BIN="/opt/homebrew/bin/node"
if [ ! -x "$NODE_BIN" ]; then
  NODE_BIN="$(command -v node)"
fi

"$NODE_BIN" --check server.js
"$NODE_BIN" --check public/app.js
"$NODE_BIN" --test test/*.test.js
