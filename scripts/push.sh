#!/usr/bin/env bash
# Stage everything, commit, and push to main.
# Usage: scripts/push.sh [commit-message]
set -euo pipefail

git add .
msg="Update - $(date '+%d/%m/%Y')"
if [[ -n "${1:-}" ]]; then
    msg=$1
fi
git commit -m "$msg"
git push origin main
