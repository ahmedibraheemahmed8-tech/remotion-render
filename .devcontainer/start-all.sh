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

# --- server (start.sh already does pkill + rm -rf out projects public/projects) ---
bash .devcontainer/start.sh

# --- public tunnel: the github.dev forwarded URL is Private after a wake, so we use cloudflared ---
pkill -f "cloudflared tunnel" 2>/dev/null
mkdir -p "$HOME/bin"
if [ ! -x "$HOME/bin/cloudflared" ]; then
  curl -sL -o "$HOME/bin/cloudflared" \
    https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64
fi
chmod +x "$HOME/bin/cloudflared"
nohup "$HOME/bin/cloudflared" tunnel --url http://localhost:7860 --no-autoupdate > /tmp/tunnel.log 2>&1 &
sleep 15

echo "health: $(curl -s -o /dev/null -w '%{http_code}' http://localhost:7860/health)"
echo "url:    $(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' /tmp/tunnel.log | head -1)"
echo "key:    $(cat /workspaces/.montage-key 2>/dev/null || echo '(missing)')"
