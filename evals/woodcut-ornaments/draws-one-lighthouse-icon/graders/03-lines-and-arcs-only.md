---
type: regex
pattern: '\sd="[^"]*[CcSsQqTt]'
target: { source: file, path: lighthouse.svg }
match: not_contains
---
