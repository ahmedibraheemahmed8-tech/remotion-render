#!/bin/bash
cd "$(dirname "$0")/.."
pkill -f "web/server.mjs" 2>/dev/null || true
pkill -f "remotion studio" 2>/dev/null || true
# start every session with no leftover videos or renders
rm -rf out projects public/projects
# make the whisper venv the python3 the pipeline calls
export PATH="/opt/whisper/bin:$PATH"
nohup node web/server.mjs > /tmp/montage-web.log 2>&1 &
nohup npx remotion studio src/index.ts --port 3000 --no-open > /tmp/montage-studio.log 2>&1 &
sleep 2
echo "web on 7860, studio on 3000"
