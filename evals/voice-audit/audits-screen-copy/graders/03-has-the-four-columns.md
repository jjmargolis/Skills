---
type: regex
pattern: '\|\s*Current text\s*\|\s*Why\s*\|\s*Proposed\s*\|\s*Your version\s*\|'
target: { source: file, path: audit.md }
flags: i
---
