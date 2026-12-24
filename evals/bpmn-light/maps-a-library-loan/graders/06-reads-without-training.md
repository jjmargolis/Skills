---
type: llm
focus: { source: file, path: loan.png }
---

PASS if the picture has one lane for the librarian and one for the stock clerk, asks the question at the split, labels both answers, and runs left to right with straight lines.
FAIL if a step sits in the wrong lane, a branch has no label, or lines cross where moving a shape would fix it.
