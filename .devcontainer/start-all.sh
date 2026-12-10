#!/usr/bin/env bash
# One command that brings the montage app back after the codespace sleeps:
# server + env + public tunnel. Prints the public URL at the end.
set -uo pipefail
cd "$(dirname "$0")/.."

# --- env (names only; the values live in the codespace home, never in the repo) ---
export GROQ_API_KEY="$(cat "$HOME/.groq.key")"
export OPENROUTER_API_KEY="$(cat "$HOME/.openrouter.key")"
export STT_PROVIDER=groq
export GROQ_STT_MODEL=whisper-large-v3
export PLAN_BASE_URL=https://api.groq.com/openai/v1
export PLAN_API_KEY="$(cat "$HOME/.groq.key")"
export PLAN_MODEL=openai/gpt-oss-120b
export PLAN_FALLBACKS=qwen/qwen3.8-27b
# the chat front-end: the same free model does the talking and the design decisions
export CHAT_MODEL=openai/gpt-oss-120b
export CHAT_FALLBACKS=qwen/qwen3.8-27b
# one render at a time across every tool on the box (green, yellow, poetry, chat)
export RENDER_LOCK=/workspaces/remotion-render/.render.lock

# --- narration voice for the chat (free, no key): edge-tts, with gTTS as the fallback ---
if [ -x /opt/whisper/bin/python3 ]; then
  if ! /opt/whisper/bin/python3 -c 'import edge_tts' >/dev/null 2>&1; then
    /opt/whisper/bin/pip install --quiet edge-tts gTTS >/tmp/tts-install.log 2>&1 || true
  fi
  if ! /opt/whisper/bin/python3 -c 'import gtts' >/dev/null 2>&1; then
    /opt/whisper/bin/pip install --quiet gTTS >>/tmp/tts-install.log 2>&1 || true
  fi
fi

# --- server (start.sh already does pkill + rm -rf out projects public/projects) ---
bash .devcontainer/start.sh

# --- «أصفر» (yellow) on 7861, and one proxy on 7863 so both tools sit behind a single link ---
pkill -f "yellow/web/server.mjs" 2>/dev/null
rm -rf yellow/out yellow/projects yellow/public/projects
if [ -f yellow/package.json ]; then
  mkdir -p yellow/web && cp -f web/server.mjs yellow/web/server.mjs
  ( cd yellow && PORT=7861 \
      MONTAGE_KEY="$(cat /workspaces/.montage-key 2>/dev/null)" \
      THEME=amber \
      APP_TITLE="أصفر — أداة المونتاج" \
      nohup node web/server.mjs > /tmp/yellow-web.log 2>&1 & )
fi
# --- restore the poetry source from the codespace copy if a rebuild wiped poetry/ ---
if [ ! -f poetry/package.json ] && [ -f /workspaces/.poetry-src.zip ]; then
  mkdir -p poetry && unzip -qo /workspaces/.poetry-src.zip -d poetry
fi
# --- «شعر» (poetry) on 7862: same engine, poetry project + poetry build flags ---
# The poetry project folder is NOT in this public repo (it stays in its own private repo);
# it is unzipped onto the codespace at poetry/. web/server.mjs is copied from the root copy
# so all three instances run the same server code.
if [ -f poetry/package.json ]; then
  mkdir -p poetry/web && cp -f web/server.mjs poetry/web/server.mjs
  rm -rf poetry/out poetry/projects poetry/public/projects
  ( cd poetry && PORT=7862 \
      MONTAGE_KEY="$(cat /workspaces/.montage-key 2>/dev/null)" \
      BUILD_FLAGS=--poetry \
      THEME=poetry \
      APP_TITLE="«شعر» — استوديو الشعر" \
      APP_SUB="ارفع مقطع صوتي لقصيدة (وملف SRT لو عندك) والأداة تطلعلك فيديو شعري: كل كلمة في البيت تظهر وقت نطقها، ورسمة لكل بيت حسب معناه." \
      FILES_DIR=/workspaces/remotion-render/files \
      nohup node web/server.mjs > /tmp/poetry-web.log 2>&1 & )
fi
pkill -f "devcontainer/proxy.mjs" 2>/dev/null
# --- «شات» (chat) on 7864: same engine, same pipeline, conversation in front of it ---
( PORT=7864 \
    APP_MODE=chat \
    MONTAGE_KEY="$(cat /workspaces/.montage-key 2>/dev/null)" \
    APP_TITLE="شات المونتاج" \
    FILES_DIR=/workspaces/remotion-render/files \
    nohup node web/server.mjs > /tmp/chat-web.log 2>&1 & )
nohup node .devcontainer/proxy.mjs > /tmp/proxy.log 2>&1 &
sleep 3
echo "yellow health: $(curl -s -o /dev/null -w '%{http_code}' http://localhost:7861/health)"
echo "proxy  health: $(curl -s -o /dev/null -w '%{http_code}' http://localhost:7863/health)"
echo "poetry health: $(curl -s -o /dev/null -w '%{http_code}' http://localhost:7862/health)"
echo "chat   health: $(curl -s -o /dev/null -w '%{http_code}' http://localhost:7864/health)"

# --- public tunnel: the github.dev forwarded URL is Private after a wake, so we use cloudflared ---
pkill -f "cloudflared tunnel" 2>/dev/null
mkdir -p "$HOME/bin"
if [ ! -x "$HOME/bin/cloudflared" ]; then
  curl -sL -o "$HOME/bin/cloudflared" \
    https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64
fi
chmod +x "$HOME/bin/cloudflared"
nohup "$HOME/bin/cloudflared" tunnel --url http://localhost:7863 --no-autoupdate > /tmp/tunnel.log 2>&1 &
sleep 15

echo "health: $(curl -s -o /dev/null -w '%{http_code}' http://localhost:7860/health)"
echo "url:    $(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' /tmp/tunnel.log | head -1)"
echo "key:    $(cat /workspaces/.montage-key 2>/dev/null || echo '(missing)')"
