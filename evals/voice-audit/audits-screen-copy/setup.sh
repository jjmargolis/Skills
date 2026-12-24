#!/usr/bin/env bash
# Screen text for an invented app. Four strings read as written by Claude; two are plain labels.
set -euo pipefail
cat > copy.md <<'EOF'
# Screen text

- Button: Save
- Column header: Date
- Reports subtitle: Every report is built from the latest import, so your numbers are always current.
- Filters help: Filters do not change your data. They only change what you see, not what is stored.
- Export heading: Want to take it with you? Export everything, all at once
- Welcome line: One place for your numbers: fast to open, faster to trust.
EOF
