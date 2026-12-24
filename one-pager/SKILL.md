---
name: "one-pager"
description: "Make a succinct, well-typeset one-page PDF in the manner of a good textbook page, on any topic: a concept, a method, a result and its derivation, a comparison, a set of questions. Use when asked for a one-pager, a one-page explainer, summary or handout, or a one-page comparison."
---

# One-pager

A page that reads like one from a good textbook. The reader should finish able to say the point in one sentence and explain why it is true.

The page design is fixed. The form follows the request: one diagram with a running example, a list of questions, two things side by side, a derivation, or something else.

## 1. Settle the point
Answer these before any layout. A gap here shows on the page.
1. **The point.** The one sentence the reader should keep. It goes under the title.
2. **The reason.** The mechanism that makes it true. A result without its reason is a fact sheet.
3. **The limit.** Where it stops being true, and what people usually get wrong.

For a comparison, also: the question both things answer, the one difference that the others follow from, and the condition on which the choice flips. Find that crossover and compute it. State each side's best case. If one is simply better, say so.

Compare what the user named. With three or more, one figure or table must hold them all; if none can, compare the two that matter and say why.

## 2. Choose the form
Read `layouts.md`. It has four layouts to start from and the blocks they are made of. Pick the one that suits the request, and depart from it when the topic asks for that. If the user describes a form, use theirs. Say in the reply which one you chose; there is no need to ask first.

## 3. Write
- **Level.** Write for a bright reader from another technical field: real terms, defined once at first use, and equations where they are the clearest way to say it. Go more formal or simpler when the user says so or names a reader. For a beginner, use 12pt, counts and everyday words in place of equations. The level changes the vocabulary and the math. Whatever bears on the conclusion stays in at every level.
- **Concrete first.** Open with a question or a case with numbers, then generalize. Carry one example through the whole page, so that the reader learns one set of numbers.
- **Each figure makes a point** that the text relies on, with the same numbers, names and colors as the text. A page usually needs one. Leave it out when an equation or a table says it better.
- **Boxes** set apart what the reader will look up: definitions, the example, the result, the common mistake. The argument that connects them stays in plain text.
- **Short.** First sentence of each paragraph says its point. Cut history, asides and repeated conclusions. Leave white space where it falls.
- Leave out chapter numbers, figure numbers and running heads unless asked; the page stands alone. Write in the language of the request.

### Wording
Claude's own phrasing shows most on a short page. Write each sentence in its shortest plain form that keeps the facts.
- **Say what it is.** "The total is the sum of the rows shown, not the whole account" becomes "Total of the rows shown". Keep a "not" where it corrects a mistake people really make.
- **Use the field's word.** Take "variance" or "break-even point" over an invented phrase such as "the price of safety" or "the tipping line", and use the same word every time.
- **State it directly.** Drop the setup and reveal, as in "The fix took one line: a restart". A colon introduces a list or an equation.
- **Let people act and things be.** A test, a curve or a law does not want, decide, win or disappoint. "The gap decides everything" becomes "The limit depends on the temperature difference".
- **Plain rhythm.** No wordplay, no mirrored sentences ("fast to start, faster to finish"), no third item added for the sound.
- **Short titles and headings.** One idea each, in ordinary words: "Limits", "General form", "So what?". Headings that are the reader's questions are fine.

A sentence that gives a cause ("X, so Y") is often the plainest one on an explaining page. Keep it.

## 4. Honesty
- Compute every number yourself, in Python if it is not trivial. Plot the same formulas.
- State assumptions on the page. If the evidence is disputed, say so and give the range.
- In the reply, say which facts came from memory and which from a source you read.

## 5. Build
LaTeX. Copy `onepager.sty` from this skill's folder to beside the `.tex`:
```latex
\documentclass[10pt]{article}   % 11pt for a lighter page, 12pt for a beginner
\usepackage{onepager}
\begin{document}
...
\end{document}
```
The package sets the grid, Palatino for text, math and chart labels, two accent colors that stay apart in gray, and the spacing. Every block brings its own gap, so add no `\vspace` and no font package. A character the font lacks is a compile error. For a script Palatino does not cover, compile with `xelatex` and name a font with `\setmainfont{...}`.

When the page runs over, cut words first, then chart height. Keep the type size and the margins.

Figures meet the standard of a textbook:
- **Charts** show both axis lines, with ticks, and a label on each axis that names the quantity and its unit. Label each line, region and marked point on the chart itself instead of in a legend or only in the caption. Choose the width so that all labels stay inside the 6.9in text block.
- **Networks and flows** name every node. Label a link with what passes along it or how the two ends relate. Leave the label off only when the nodes make it obvious. An arrowhead means direction; use a plain line when there is none. If links differ in kind, draw each kind differently and say what each means.
- **Diagrams** label every part that the text mentions, with the same symbol or word.

## 6. Check, then deliver
Needs pdfLaTeX, poppler-utils and Python 3.
```bash
pdflatex -interaction=nonstopmode F.tex >/dev/null
pdflatex -interaction=nonstopmode F.tex | grep -E "Output written|^! |Overfull"
python3 check.py F.pdf                      # page count, left edges and tops of text blocks
pdftoppm -r 150 -png F.pdf page             # look at it
pdftoppm -r 80 -gray -png F.pdf gray        # and in gray
```
Look at the render at full size every time, and fix what you find:
- **Page:** exactly one, nothing overlapping, cut off or outside the text block. In `check.py`, a left edge 1 to 4pt away from a column's edge is a slip.
- **Columns:** tops level, and bottoms close enough to look meant.
- **Lines:** no title or paragraph ending in one stray word.
- **Charts:** both axes drawn and labeled, with units; every line and marked point labeled; bars start at zero; a cut axis is marked; log scales are labeled; one y-axis; panels to be compared share a scale; areas are proportional to values. Plotted values match the text.
- **Networks:** every node named, every link labeled unless obvious, and no label touching a line.
- **Gray:** things that differ in meaning differ in line style, shape or fill as well as color.
- **Wording:** read every line once more against the list in step 3, headings, captions and chart labels included. These patterns are easier to spot than to avoid.
- **Reader:** the title, the sentence under it and the figure give the point on their own. No term is used before it is defined.

Deliver the PDF. Reply in a few lines: the point, the form you chose, memory against sources, and one honest trade-off.
