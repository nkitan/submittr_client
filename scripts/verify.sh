#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ERRORS=0
fail() { printf 'ERROR: %s\n' "$1" >&2; ERRORS=$((ERRORS + 1)); }

for entry in "$ROOT_DIR"/*; do
  name="$(basename "$entry")"
  case "$name" in
    AGENTS.md|README.md|LICENSE|index.html|package.json|bun.lock|bun.lockb|tsconfig.json|vite.config.ts|src|tests|docs|scripts|node_modules|dist) ;;
    *) fail "Unexpected root entry: $name" ;;
  esac
done

for script in "$ROOT_DIR"/scripts/*.sh; do
  [ -x "$script" ] || fail "${script#"$ROOT_DIR"/} is not executable"
  bash -n "$script" || fail "${script#"$ROOT_DIR"/} failed bash -n"
done

REQUIRED_KEYS=(title description status owner updated tags source_of_truth_for)
for doc in "$ROOT_DIR"/docs/*.md; do
  rel="${doc#"$ROOT_DIR"/}"
  [ "$(head -n 1 "$doc")" = "---" ] || { fail "$rel missing YAML frontmatter"; continue; }
  fm="$(awk 'NR==1{next} /^---$/{exit} {print}' "$doc")"
  for key in "${REQUIRED_KEYS[@]}"; do
    printf '%s\n' "$fm" | grep -qE "^${key}:[[:space:]]*.+" || fail "$rel missing key: $key"
  done
done

[ "$ERRORS" -eq 0 ] || exit 1
printf 'OK: verified submittr_client layout, docs, and scripts.\n'
