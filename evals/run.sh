#!/usr/bin/env bash
# Run one skill's evals with and without the skill, and report both scores.
#
#   evals/run.sh <skill> [claude plugin eval options]
#   evals/run.sh one-pager --tag quick --runs 1
#
# These are real model runs on your own Claude account. The list-price ceiling is
# $5 unless MAX_USD says otherwise; runs already started can pass it a little.
# On Linux the CLI sandboxes each run and needs bubblewrap and socat installed.
# A run reaches only the sites named in evals/<skill>/domains.txt, one a line.
set -euo pipefail

root=$(cd "$(dirname "$0")/.." && pwd)
skill=${1:?usage: evals/run.sh <skill> [claude plugin eval options]}
shift
home=$root/$skill
[ -f "$home/SKILL.md" ] || home=$root/bpmn-skills/$skill
[ -f "$home/SKILL.md" ] || { echo "error: no skill called $skill" >&2; exit 2; }
[ -d "$root/evals/$skill" ] || { echo "error: no evals at evals/$skill" >&2; exit 2; }

if [ "$(uname)" = Linux ]; then
  for tool in bwrap socat; do
    command -v "$tool" >/dev/null || { echo "error: $tool not found; install bubblewrap and socat" >&2; exit 2; }
  done
fi

# The CLI wants the cases inside the skill; a scratch copy keeps the skill itself light.
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cp -R "$home" "$work/$skill"
cp -R "$root/evals/$skill" "$work/$skill/evals"

sites=()
if [ -f "$root/evals/$skill/domains.txt" ]; then
  while read -r site; do [ -z "$site" ] || sites+=("WebFetch(domain:$site)"); done < "$root/evals/$skill/domains.txt"
fi

out="$root/evals/results/$skill-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$out"
cd "$work/$skill"
claude plugin eval . --allow-tools Write Edit Bash Agent ${sites[@]+"${sites[@]}"} --scaffold --max-cost-usd "${MAX_USD:-5}" \
  --no-publish --output-dir "$out" --report "$out/report.html" "$@"
