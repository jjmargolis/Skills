#!/usr/bin/env bash
# Run one skill's evals with and without the skill, and report both scores.
#
#   evals/run.sh <skill> [claude plugin eval options]
#   evals/run.sh one-pager --tag quick --runs 1
#
# These are real model runs on your own Claude account. The list-price ceiling is
# $5 unless MAX_USD says otherwise; runs already started can pass it a little.
# On Linux the CLI sandboxes each run and needs bubblewrap and socat installed.
set -euo pipefail

root=$(cd "$(dirname "$0")/.." && pwd)
skill=${1:?usage: evals/run.sh <skill> [claude plugin eval options]}
shift
[ -f "$root/$skill/SKILL.md" ] || { echo "error: no skill at $skill" >&2; exit 2; }
[ -d "$root/evals/$skill" ] || { echo "error: no evals at evals/$skill" >&2; exit 2; }

if [ "$(uname)" = Linux ]; then
  for tool in bwrap socat; do
    command -v "$tool" >/dev/null || { echo "error: $tool not found; install bubblewrap and socat" >&2; exit 2; }
  done
fi

# The CLI wants the cases inside the skill; a scratch copy keeps the skill itself light.
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cp -R "$root/$skill" "$work/$skill"
cp -R "$root/evals/$skill" "$work/$skill/evals"

out="$root/evals/results/$skill-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$out"
cd "$work/$skill"
claude plugin eval . --allow-tools Write Edit Bash Agent --max-cost-usd "${MAX_USD:-5}" \
  --no-publish --output-dir "$out" --report "$out/report.html" "$@"
