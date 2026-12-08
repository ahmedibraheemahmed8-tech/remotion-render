#!/bin/bash
set -e
sudo apt-get update -y
sudo apt-get install -y --no-install-recommends \
  ffmpeg python3 python3-pip python3-venv \
  libnss3 libdbus-1-3 libatk1.0-0 libgbm-dev libasound2 libxrandr2 \
  libxkbcommon-dev libxfixes3 libxcomposite1 libxdamage1 libatk-bridge2.0-0 \
  libpango-1.0-0 libcairo2 libcups2 fonts-liberation fonts-noto-core
# faster-whisper for the offline Arabic transcription
sudo python3 -m venv /opt/whisper
sudo chown -R "$(id -u):$(id -g)" /opt/whisper
/opt/whisper/bin/pip install --quiet --upgrade pip
/opt/whisper/bin/pip install --quiet faster-whisper
sudo ln -sf /opt/whisper/bin/python3 /usr/local/bin/python3-whisper
# the transcriber writes its model cache to /downloads/models
sudo mkdir -p /downloads/models && sudo chown -R "$(id -u):$(id -g)" /downloads
npm install --no-audit --no-fund
npx remotion browser ensure
echo "setup done"
