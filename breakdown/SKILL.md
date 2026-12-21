---
name: "breakdown"
description: "Break a dense document (regulation, contract, policy, standard, paper, report, or chosen chapters of one) into a published HTML page: a click-to-expand tree of its points with one-line headlines, graded by weight, plus a table of its key figures, all opening to the verbatim text. Use when asked to break down, digest or outline a long document, or to make one navigable with its exact wording a click away."
---

# Breakdown

One HTML artifact that lets a reader get the substance of a long document in a minute and then check any point against its exact wording. With every node closed, it reads as one-line headlines and a table of figures. Opened up, it shows the verbatim text, graded by weight and cited to the source page.

## 1. Extract
- Use `pdftotext -layout` for a PDF, or the matching extractor for other formats. Find the line ranges for the requested part from the table of contents, cut those lines out, and strip running headers and footers. Read the whole range. Do not skim it, and do not stop at boxed or highlighted summaries.
- Note the source page for every section from the TOC, using the document's own numbering.

## 2. Grade every point
Use three grades, chosen from the document's own voice so the reader can tell what carries weight. Each item gets one grade, shown as a small-caps tag. Pick the set that fits:

| Document | Grades |
|---|---|
| Guidance quoting a law or regulation | **rule** (the quoted authority, with its §) · issuer's binding reading (e.g. `fta`) · **advice** |
| Law, policy, standard, contract | **must** · **may** · **should** (for a contract: **obligation** · **right** · **condition**) |
| Paper, study, report | **finding** · **evidence** · **caveat** |
| Plan, proposal, decision memo | **decision** · **reason** · **open** |

For any other document, take the three distinctions a careful reader would make, and name them in the key. Drop low-weight items (examples, background, optional practice) unless they set a number or the reader would act on them, and say in the footnote what was left out.

## 3. Write it
- **Verbatim first.** Top-grade text goes in curly quotes, exactly as written. Mark a cut with `…` and an edit with `[ ]`. Other grades may mix a quote with a close paraphrase, but the quote marks must show which words are verbatim.
- **Tree.** Keep the document's numbering. Each section node is `{n, t, h, p, k}`, where `h` is a one-line headline of the section's main point in plain words. Someone reading only the closed tree gets the gist. Put children in grade order. Long runs of examples go in a sub-node, closed by default.
- **Figures table.** List every fixed figure (thresholds, deadlines, amounts, rates, results), each with a ≤12-word plain reading, its citation, its grade, and the verbatim source. Each row opens to the verbatim text. Keep the plain reading short, because the detail sits behind the click. A row that can't be understood without the click needs rewording.
- Open with a two- or three-sentence lead, starting in small caps, giving the document's substance. Under it put the key to the three grades, then the figures, then *expand all · collapse all*, then the tree. End with a one-line footnote on the quoting conventions and what was left out.

## 4. Style: Carovision in HTML
Use the carovision skill's spec, applied by hand: Tinos (Times metrics) for body text, Libre Bodoni 700 for the title and chapter heads only, black on white and ivory on `#141312` at night, hairline rules, small-caps labels, old-style figures, and a centred measure of about 44rem. Never use colour, bold, boxes or sans-serif. The tree marker is a `+`/`−` in the text face, and nested levels hang from a 0.5px left hairline.

The data model and renderer (keep the text in data, not in markup):
```js
const tag={A:'rule',B:'fta',C:'advice'};                 // the three grades chosen in step 2
const A_=(x,c)=>['A',x,c],B_=x=>['B',x],C_=x=>['C',x];
const CH=[{ch:'Chapter 8',title:'…',sub:'…',k:[{n:'8.2',t:'…',h:'…',p:'8-1',k:[A_('“…”','§ 37.121(a)'),B_('…'),{t:'…',h:'…',k:[…]}]}]}];
const N=[['¾ mile','plain reading','§ 37.131(a)','rule','“verbatim …”']];
const item=i=>Array.isArray(i)?`<div class="it ${i[0]}"><span class="tag">${tag[i[0]]}</span><span class="x">${i[1]}${i[2]?` <span class="cite">${i[2]}</span>`:''}</span></div>`:node(i);
const node=n=>`<details><summary><span class="no">${n.n||''}</span><span class="t">${n.t}<span class="h">${n.h||''}</span></span><span class="pg">${n.p||''}</span></summary><div class="kids">${n.k.map(item).join('')}</div></details>`;
```
The summary is a grid: marker | number | small-caps title with an italic headline under it | italic page number. Each item is a grid: a right-aligned tag column about 3.6em wide | the text with its citation in italics. The top grade is in ink, and the lowest grade's text and tag are in the muted tone. A figures row is a `<details>` whose summary reads value (Bodoni, right-aligned, nowrap) | plain reading | citation, and whose body is a `<blockquote>` holding the grade tag and the verbatim text. Under 600px, narrow the tag and value columns, cut the nesting indent to 0.7em, and reduce the blockquote's left margin to 1.5em.

## 5. Check, then publish
- Use Playwright at 1100px and 390px: no page errors, `scrollWidth` equal to the viewport width, and one row and one deep node opened in a screenshot that you look at.
- Spot-check five quotes against the extracted text, character for character.
- Publish as an artifact. In the reply, say which grade set you chose and why, what you left out, and which grade carries most of the practical weight.