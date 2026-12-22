---
type: regex
pattern: '#[0-9a-fA-F]{6}\b'
target: { source: file, path: windmill.js }
match: not_contains
---
