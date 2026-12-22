---
type: regex
pattern: 'android:pathData="[^"]*[CcSsQqTt]'
target: { source: file, path: leaf.xml }
match: not_contains
---
