#!/bin/bash
cd "$(dirname "$0")/.."
pkill -f "web/server.mjs" 2>/dev/null || true
pkill -f "remotion studio" 2>/dev/null || true
# every session starts with no leftover videos or renders
rm -rf out projects public/projects
# whisper venv becomes the python3 the pipeline calls
export PATH="/opt/whisper/bin:$PATH"
# one shared key for the link, kept across restarts
KEYFILE=/workspaces/.montage-key
[ -f "$KEYFILE" ] || openssl rand -hex 8 > "$KEYFILE"
export MONTAGE_KEY="$(cat "$KEYFILE")"
# the look of this instance (emerald) and the name on the page
export THEME=emerald
export APP_TITLE="أخضر — أداة المونتاج"
nohup node web/server.mjs > /tmp/montage-web.log 2>&1 &
sleep 2
echo "web on 7860 — key: $MONTAGE_KEY"
echo "link: https://$CODESPACE_NAME-7860.app.github.dev/?k=$MONTAGE_KEY"
