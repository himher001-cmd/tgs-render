#!/usr/bin/env bash
# Saves the rendered JPEGs on the public "media" branch so Instagram can load them, and writes results.json
# (one public link per slide, in order) for n8n to collect. Retries if another render pushed at the same time.
set -euo pipefail
JOB_ID="$1"; OUT="${2:-out}"; FAILED="${3:-}"
[[ "$JOB_ID" =~ ^[A-Za-z0-9_-]{1,80}$ ]] || { echo "Bad job id" >&2; exit 1; }
REPO="${GITHUB_REPOSITORY}"
BASE="https://raw.githubusercontent.com/${REPO}/media/media/${JOB_ID}"
WORK="$(mktemp -d)"
git config --global user.name "tgs-render"
git config --global user.email "tgs-render@users.noreply.github.com"
if git ls-remote --exit-code --heads origin media >/dev/null 2>&1; then
  git clone --quiet --depth 1 --branch media "https://x-access-token:${GITHUB_TOKEN}@github.com/${REPO}.git" "$WORK"
else
  git init --quiet "$WORK"; git -C "$WORK" checkout --quiet -b media
  git -C "$WORK" remote add origin "https://x-access-token:${GITHUB_TOKEN}@github.com/${REPO}.git"
fi
mkdir -p "$WORK/media/$JOB_ID"
if [ -n "$FAILED" ]; then
  # Something broke before the images were saved: write a results file n8n can read, so it stops waiting
  RUN_URL="https://github.com/${REPO}/actions/runs/${GITHUB_RUN_ID:-0}"
  printf '{"jobId":"%s","done":true,"failed":true,"error":"Render failed on GitHub, see %s","results":[]}\n' "$JOB_ID" "$RUN_URL" > "$WORK/media/$JOB_ID/results.json"
else
cp "$OUT"/*.jpg "$WORK/media/$JOB_ID/"
node -e '
  const fs = require("fs"); const [out, base, dest] = process.argv.slice(1);
  const r = JSON.parse(fs.readFileSync(out + "/results.json", "utf8"));
  r.results = r.results.map((x) => ({ name: x.name, url: base + "/" + x.file.split("/").pop(), error: x.error }));
  r.done = true; r.renderedAt = new Date().toISOString();
  fs.writeFileSync(dest, JSON.stringify(r, null, 2));
' "$OUT" "$BASE" "$WORK/media/$JOB_ID/results.json"
fi
# Keep three weeks of images: Instagram only needs them until the post is published
# (job ids start with the date, YYYYMMDD)
CUTOFF="$(date -u -d '21 days ago' +%Y%m%d)"
for d in "$WORK"/media/*/; do
  n="$(basename "$d")"
  if [[ "$n" =~ ^([0-9]{8}) ]] && [[ "${BASH_REMATCH[1]}" < "$CUTOFF" ]]; then git -C "$WORK" rm -rq "media/$n"; fi
done
git -C "$WORK" add media
git -C "$WORK" commit --quiet -m "Render $JOB_ID"
for i in 1 2 3 4 5 6; do
  if git -C "$WORK" push --quiet origin media; then echo "Published $BASE"; exit 0; fi
  sleep $((i * 2)); git -C "$WORK" pull --quiet --rebase origin media || true
done
echo "Could not publish after retries" >&2; exit 1
