---
type: regex
pattern: '<image|base64'
target: { source: file, path: lighthouse.svg }
match: not_contains
---
