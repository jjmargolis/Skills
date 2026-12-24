# Layouts

Four ways to arrange the same blocks. Start from the closest one, then add, drop or reorder blocks to suit the request. Text in capitals is a placeholder.

| Layout | Suits |
|---|---|
| Worked example | A concept, a formula or a result that one set of numbers can carry from start to finish |
| Questions | "How does X work?", a topic people argue with, or a request that is already a list of questions |
| Side by side | A choice or a contrast between two things, sometimes three |
| Statement and proof | A theorem, a model or a rule whose derivation is the point |

Boxes hold what a reader comes back to look up. Two to four suit most pages, and the explanation between them stays in plain text. Start a box with a sentence; an equation on its own line comes after it. Code goes in a `lstlisting` inside a box, and never inside `\mainside` or `\halves`, which cannot hold it.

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
| `\begin{definition}{Title}` ... `\end{definition}` | Gray box: terms and symbols, limits, a conclusion |
| `\begin{example}{Title}` ... `\end{example}` | Framed box: a case with numbers, or code |
| `\begin{result}{Title}` ... `\end{result}` | Tinted box between two rules: the formula or rule to remember. Once a page |
| `\begin{caution}{Title}` ... `\end{caution}` | Yellow box: the common mistake, or a limit that is easy to miss |
| `\begin{boxpair}` two boxes `\end{boxpair}` | Two boxes side by side, equal heights |
| `\note{...}` | Small gray note in a side column |
| `\sources{...}` | Last line of the page |

## Worked example
Numbers first, then the general form, then the figure that shows how the result changes.
```latex
\pagetitle{TITLE}{POINT}
\mainside{
\begin{example}{Example}
SITUATION, NUMBERS, QUESTION, THEN THE SOLUTION IN NUMBERS
\end{example}
}{TABLE OR SMALL FIGURE \figtext{WHAT IT SHOWS}}
\begin{definition}{Definitions}
TERMS AND SYMBOLS
\end{definition}
\begin{result}{NAME OF THE RULE}
WHAT IT GIVES, THE EQUATION, THE EXAMPLE PUT INTO IT
\end{result}
\begin{chart}{width=6.4in,height=1.9in,xlabel={QUANTITY (UNIT)},ylabel={QUANTITY (UNIT)}}
\addplot[A]{x};
\end{chart}
\figtext{WHAT TO SEE}
\begin{boxpair}
\begin{caution}{Common mistake} MISTAKE \end{caution}
\begin{definition}{Limits} LIMIT \end{definition}
\end{boxpair}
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
\begin{boxpair}
\begin{caution}{When does it work poorly?} LIMIT \end{caution}
\begin{definition}{So what?} CONSEQUENCE \end{definition}
\end{boxpair}
\sources{SOURCES AND ASSUMPTIONS}
```

## Side by side
The same example through both, then one figure that shows where the choice flips.
```latex
\pagetitle{A OR B?}{WHAT SEPARATES THEM, AND WHEN IT DECIDES}
THE QUESTION BOTH ANSWER, AND THE SHARED EXAMPLE
\halves{\head{\textcolor{one}{A}} MECHANISM, RESULT}{\head{\textcolor{two!70!black}{B}} MECHANISM, RESULT}
\begin{result}{WHAT THE CHOICE TURNS ON}
CONDITION, EQUATION
\end{result}
\begin{chart}{width=5.9in,height=1.8in,xlabel={WHAT DECIDES IT (UNIT)},ylabel={OUTCOME (UNIT)},clip=false}
\addplot[A]{x} node[right,font=\small,ink]{A};
\addplot[B]{1} node[right,font=\small,ink]{B};
\end{chart}
\figtext{WHERE THE LINES CROSS, AND WHAT IT MEANS}
\halves{\head{Use A when} CASE}{\head{Use B when} CASE}
\begin{caution}{Common mistake} MISTAKE \end{caution}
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
\begin{result}{NAME OF THE RESULT}
THE RESULT
\end{result}
\lead{Why.} PROOF, OR ITS KEY STEP
\begin{chart}{width=6.4in,height=1.5in,xlabel={QUANTITY (UNIT)},ylabel={QUANTITY (UNIT)}}
\addplot[A]{x};
\end{chart}
\lead{So what?} CONSEQUENCE
\sources{SOURCES AND ASSUMPTIONS}
```
