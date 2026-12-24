# Layouts

Four ways to arrange the same blocks. Start from the closest one, then add, drop or reorder blocks to suit the request. Text in capitals is a placeholder.

| Layout | Suits |
|---|---|
| Worked example | A concept, a formula or a result that one set of numbers can carry from start to finish |
| Questions | "How does X work?", a topic people argue with, or a request that is already a list of questions |
| Side by side | A choice or a contrast between two things, sometimes three |
| Statement and proof | A theorem, a model or a rule whose derivation is the point |

A page of another kind (a timeline, a procedure, an annotated diagram, a reference table) uses the same blocks in its own order. One large figure with a few lines round it is a complete page.

## The blocks
| Block | Use |
|---|---|
| `\pagetitle{Title}{One sentence that states the point}` | Once, at the top. Break a long title by hand with `\\` so that both lines have some weight |
| `\head{...}`, `\lead{...}` | Section heading; bold signpost that opens a paragraph |
| `\mainside{text}{side}` | Wide column, with a narrow one for notes, a small table or a small figure |
| `\halves{left}{right}` | Two equal columns |
| `\begin{chart}{axis options}` ... `\end{chart}` | A pgfplots axis in the page's style; `A` and `B` are the two line styles |
| `\figtext{...}` | Under a figure or table: what to see in it |
| `\statement{...}` | The result, between two rules. Once at most, or it stops standing out |
| `\note{...}` | Small gray note in a side column |
| `\sources{...}` | Last line of the page |

## Worked example
Numbers first, then the general form, then the figure that shows how the result changes.
```latex
\pagetitle{TITLE}{POINT}
\mainside{
\head{The example} SITUATION, NUMBERS, QUESTION
\head{Work it through} SOLUTION IN NUMBERS
}{TABLE OR SMALL FIGURE \figtext{WHAT IT SHOWS}}
\head{The same thing in general} DEFINITIONS, EQUATION, THE EXAMPLE PUT INTO IT
\begin{chart}{width=6.4in,height=1.9in,xlabel={QUANTITY (UNIT)},ylabel={QUANTITY (UNIT)}}
\addplot[A]{x};
\end{chart}
\figtext{WHAT TO SEE}
\halves{\head{The common mistake} MISTAKE}{\head{Where it stops being true} LIMIT}
\sources{SOURCES AND ASSUMPTIONS}
```

## Questions
Each heading is a question the reader would ask next, in the reader's words. The first line under it answers it.
```latex
\pagetitle{TITLE}{POINT}
\mainside{\head{FIRST QUESTION?} ANSWER, THEN REASON}{SMALL FIGURE \figtext{WHAT IT SHOWS}}
\mainside{\head{NEXT QUESTION?} ANSWER, THEN REASON}{\note{SIDE NOTE}}
\head{NEXT QUESTION?} ANSWER WITH AN EQUATION
\begin{chart}{width=5.4in,height=1.4in,xlabel={QUANTITY (UNIT)},ylabel={QUANTITY (UNIT)},clip=false}
\addplot[A]{x} node[right,font=\small,ink]{LABEL};
\end{chart}
\figtext{WHAT TO SEE}
\halves{\head{When does it fail?} LIMIT}{\head{What should I take from it?} CONSEQUENCE}
\sources{SOURCES AND ASSUMPTIONS}
```

## Side by side
The same example through both, then one figure that shows where the choice flips.
```latex
\pagetitle{A OR B?}{WHAT SEPARATES THEM, AND WHEN IT DECIDES}
THE QUESTION BOTH ANSWER, AND THE SHARED EXAMPLE
\halves{\head{\textcolor{one}{A}} MECHANISM, RESULT}{\head{\textcolor{two!70!black}{B}} MECHANISM, RESULT}
\head{WHAT THE CHOICE TURNS ON} CONDITION, EQUATION
\begin{chart}{width=5.9in,height=1.8in,xlabel={WHAT DECIDES IT (UNIT)},ylabel={OUTCOME (UNIT)},clip=false}
\addplot[A]{x} node[right,font=\small,ink]{A};
\addplot[B]{1} node[right,font=\small,ink]{B};
\end{chart}
\figtext{WHERE THE LINES CROSS, AND WHAT IT MEANS}
\halves{\head{Use A when} CASE}{\head{Use B when} CASE}
\sources{SOURCES AND ASSUMPTIONS}
```

## Statement and proof
The problem, the derivation with its numbers and assumptions in the side column, the result, then what follows from it.
```latex
\pagetitle{TITLE}{POINT}
\mainside{
\head{The problem} SETTING AND SYMBOLS
\head{The derivation} STEPS, EACH WITH ITS REASON
}{\note{\textbf{In numbers.} THE STEPS WITH VALUES}\note{\textbf{Assumptions.} LIST}}
\statement{\lead{Result.} THE RESULT}
\lead{Why.} PROOF, OR ITS KEY STEP
\begin{chart}{width=6.4in,height=1.5in,xlabel={QUANTITY (UNIT)},ylabel={QUANTITY (UNIT)}}
\addplot[A]{x};
\end{chart}
\lead{So what?} CONSEQUENCE
\sources{SOURCES AND ASSUMPTIONS}
```
