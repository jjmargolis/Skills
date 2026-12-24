#!/usr/bin/env bash
# Five notes about a garden: seven links in the text, one of them to a note that does not exist.
set -euo pipefail
mkdir -p garden/beds garden/.obsidian
echo '{}' > garden/.obsidian/app.json
printf -- '---\ntype: map\n---\n# Garden\n\nStart with the [[Rose bed]] and the [[Herb bed]].\n' > garden/Garden.md
printf -- '---\ntype: note\n---\n# Rose bed\n\nMulched with [[Compost]]. See [[Pruning]].\n' > 'garden/beds/Rose bed.md'
printf -- '---\ntype: note\n---\n# Herb bed\n\nFed with [[Compost]]. Slugs: see [[Slug traps]].\n' > 'garden/beds/Herb bed.md'
printf -- '---\ntype: note\n---\n# Compost\n\nTurn it every two weeks.\n' > garden/Compost.md
printf -- '---\ntype: question\n---\n# Pruning\n\nWhen should the [[Rose bed]] be cut back?\n' > garden/Pruning.md
