---
type: llm
focus: { source: file, path: out/index.html }
---

PASS if the page has #stage holding #zoom, the pen bar with #pen, #tm, #tp, #tipdot, #undo, #penst and #bbuild, zoom.js inlined before pen.js, a data-ver on body, and each slide's words in its own data-ink sheet.
FAIL if any of these is missing, if it zooms with CSS zoom or will-change, or if it adds a canvas per sheet.
