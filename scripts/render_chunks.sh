#!/bin/bash
# resumable chunked render: 240 frames per chunk, stops before the bash limit
set -u
SLUG="${1:-warraq}"
TOTAL="${2:-4301}"
CHUNK=240
OUT="out/${SLUG}4"
mkdir -p "$OUT"
START=$(date +%s)
for ((s=0; s<TOTAL; s+=CHUNK)); do
  e=$((s+CHUNK-1)); [ $e -ge $TOTAL ] && e=$((TOTAL-1))
  f=$(printf "%s/g%03d.mp4" "$OUT" $((s/CHUNK)))
  [ -s "$f" ] && continue
  now=$(date +%s); [ $((now-START)) -gt 95 ] && { echo "time budget reached at chunk $f"; break; }
  npx remotion render src/index.ts MainVideo "${f%.mp4}.tmp.mp4" --props="projects/${SLUG}/props.json" \
    --frames=${s}-${e} --muted --codec=h264 --crf=20 --concurrency=1 >/tmp/$(basename $f .mp4).log 2>&1 \
    || { echo "FAILED $f"; tail -3 /tmp/$(basename $f .mp4).log; break; }
  mv "${f%.mp4}.tmp.mp4" "$f"
  echo "done $f"
done
ls "$OUT" | wc -l
