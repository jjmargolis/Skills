---
name: "voice-audit"
description: "Audit text Claude wrote (app copy, docs, decks, READMEs) for Claude-sounding phrasing and hand the user a table to approve or rewrite before anything changes. Use when asked for a voice pass, to find Claude-isms, or when copy sounds like Claude."
---

# Voice audit (Claude-isms)

This skill finds the strings in a body of text that read as written by Claude, proposes plain replacements, and gives the user one table to approve or rewrite. Text changes only after the user marks the table.

Claude spots these patterns more reliably than it avoids them. Check every proposal against the patterns a second time before it goes in the table.

## Rules for every rewrite

- **Shortest plain version.** Cut every word the reader does not need. A rewrite longer than the original needs a reason in the Why column.
- **Same facts.** A rewrite keeps every fact of the original. Flag a row "(drops a fact)" when a shorter version loses one, and let the user decide.
- **The user's words win.** Keep every term the user has approved, and leave out every term they have dropped.

## Patterns

Tag each finding with one or more of these. Patterns marked *(screen copy)* apply to app text, titles and labels only. In READMEs and docs, a causal sentence or a two-part heading is often the plainest form.

- **So-chain** *(screen copy)*: a cause-and-effect sentence ("X, so Y", "which is why", "so that"). Example: "This clause sets no number, so a draft of it has no price." becomes "This clause sets no price."
- **Explains the system**: a subtitle or help line that explains how the model works instead of labelling what is on screen. Example: "Every asset at every stage is a design. A design based on another stores only what differs." becomes "Designs by asset and stage."
- **Says what it isn't**: "not X", "never", "none", "nothing until", "apart from" where a plain statement of what it is would work. Example: "The highlight is the stored span of the clause, not a search of the page." becomes "Highlight shows the stored clause span."
- **Coined**: an invented phrase where a plain word exists. Examples: "See it in the whole" becomes "Network view"; "quoted exactly" becomes "verbatim"; "what the clause is worth"; "the dollars that hang on it".
- **Long title** *(screen copy)*: a heading with more than one clause, or a title phrased as a question. Titles are one line. Examples: "Context the formulas read" becomes "Context"; "Impact on this design" becomes "Design impact".
- **Colon punchline**: a setup followed by a reveal after a colon or semicolon. Example: "work used all 1,200 hours: an equation".
- **Personifies**: text where the system or a document acts like a person ("holds", "the views follow", "feeds nothing").
- **Wordplay, chiasmus, rule of three**: "replacement records replace each", "a date is when life ends; when it is funded is the owner's decision", "read it, see what it reaches, and draft a change".
- **Cites the proof**: spec section or proposition numbers in screen copy. Those belong in the docs.
- **Odd verb**: a stilted instruction ("Say who is reviewing" becomes "Enter your name").

Leave plain labels, column headers and plain error messages as they are. List them once, in a closing "Left as they are" line.

## Steps

1. **Collect every string.** For an app, take the visible text from its templates and components (strip tags, script, style and comments; keep title, aria-label, placeholder and alt attributes) plus the user-facing string literals in its code (skip docstrings and log messages). For docs, decks and READMEs, go section by section. Record the screen or section for each string. Merge repeated strings into one row.
2. **Flag and propose.** Read the project's voice guide first: `VOICE.md` in the repo, or the voice note in project memory. Tag each Claude-sounding string with its patterns and write a proposal that follows the rules above.
3. **Build the table as a Claude Doc.** Use a `.md` file when Claude Docs is unavailable. Create the doc first with pending sections. Open it with a short "How to use this" note: a blank last column accepts the proposal, "keep" keeps the current text, and anything else is the user's own wording. Add the pattern list with its examples. Then add one table per screen or section, headed by its name, with four columns that fit a phone: Current text, Why (two to four words), Proposed, Your version. Fill the doc one section per call. Mark rows already in the user's words "(yours)". Past about 60 rows, put the worst screens first and offer the rest as a second round.
4. **Coordinate.** When another thread is editing the same files, tell it the doc exists and that the changes go in after its PR merges. Ask it for any new copy, and audit that copy the same way.
5. **Read the marks.** A blank last column accepts the proposal. "keep" or "use original" keeps the current text. Anything else in that column is the user's wording. A direct edit to the Current or Proposed cell is the version to use.
6. **Apply in one PR.** Branch from the latest main and change only the marked strings. Run the screen and template tests, and update any test that asserts old copy. Name each changed string in the PR body.
7. **Update the voice guide.** Add the approved wording and any new pattern to `VOICE.md`, creating it if it is missing, in the same PR.
8. **Save to memory** the doc's location, the round's status, and any new pattern the user named.

## So what

Each audit adds worked examples. Propose every new pattern, and every approved rewrite that teaches one, as an edit to this skill's Patterns list with `propose_skills`.
