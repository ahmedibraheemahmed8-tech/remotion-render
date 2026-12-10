#!/usr/bin/env bash
# Restart ONLY the chat front-end (port 7864) with the current code.
# The other tools on the box (7860 green, 7861 yellow, 7862 poetry) are left running.
set -uo pipefail
cd "$(dirname "$0")/.."

export GROQ_API_KEY="$(cat "$HOME/.groq.key")"
export OPENROUTER_API_KEY="$(cat "$HOME/.openrouter.key")"
export STT_PROVIDER=groq
export GROQ_STT_MODEL=whisper-large-v3
export PLAN_BASE_URL=https://api.groq.com/openai/v1
export PLAN_API_KEY="$(cat "$HOME/.groq.key")"
export PLAN_MODEL=openai/gpt-oss-120b
export PLAN_FALLBACKS=qwen/qwen3.8-27b
export CHAT_MODEL=openai/gpt-oss-120b
export CHAT_FALLBACKS=qwen/qwen3.8-27b
export RENDER_LOCK=/workspaces/remotion-render/.render.lock

# stop only the process whose environment says PORT=7864 (the chat instance)
stopped=0
for p in /proc/[0-9]*; do
  if tr '\0' '\n' < "$p/environ" 2>/dev/null | grep -qx 'PORT=7864'; then
    pid="${p#/proc/}"
    kill "$pid" 2>/dev/null && { echo "stopped chat pid $pid"; stopped=1; }
  fi
done
[ "$stopped" = 0 ] && echo "no chat process found on 7864"
sleep 2

( PORT=7864 \
    APP_MODE=chat \
    MONTAGE_KEY="$(cat /workspaces/.montage-key 2>/dev/null)" \
    APP_TITLE="شات المونتاج" \
    FILES_DIR=/workspaces/remotion-render/files \
    nohup node web/server.mjs > /tmp/chat-web.log 2>&1 & )
sleep 6
echo "chat health: $(curl -s -o /dev/null -w '%{http_code}' http://localhost:7864/health)"
echo "code: $(git log --oneline -1)"
