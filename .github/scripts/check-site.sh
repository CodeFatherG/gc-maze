#!/usr/bin/env bash
# Checks a published copy of the site: it serves the expected commit, makes mazes, downloads the gift box and
# asks nothing of other sites.
#
#   check-site.sh <address> <commit> <minutes to wait for that commit>
#
# A new version takes a while to reach all of Cloudflare's network, so the commit must show several times in a
# row before the browser check starts.
set -euo pipefail
address=${1%/} commit=$2 minutes=$3

deadline=$((SECONDS + minutes * 60)) seen=0
while [ "$seen" -lt 5 ]; do
  served=$(curl -fsS --max-time 10 -H 'Cache-Control: no-cache' "$address/build/release.txt" 2>/dev/null || true)
  if [ "$served" = "$commit" ]; then
    seen=$((seen + 1))
  else
    seen=0
    if [ "$SECONDS" -ge "$deadline" ]; then
      echo "::error::$address didn't serve $commit within $minutes minutes."
      exit 1
    fi
  fi
  sleep 2
done
echo "$address serves $commit"
SITE_URL=$address npx playwright test privacy.spec.ts
