#!/usr/bin/env bash
# A vault folder with settings and a stray text file, and no notes.
set -euo pipefail
mkdir -p archive/.obsidian
echo '{}' > archive/.obsidian/app.json
echo 'old export log' > archive/log.txt
