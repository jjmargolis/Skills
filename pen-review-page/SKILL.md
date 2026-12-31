---
name: pen-review-page
description: Build a phone review page where the user writes on content with an S Pen or stylus, types comments with a finger tap, pinch-zooms and pans, and the marks save for Claude to read back. Use when the user will review a script, deck, design, photo or document on a phone or tablet.
---

# Pen review page

A web page (an artifact) that the user reviews on a phone or tablet with a pen. The pen writes on any part of the page marked as a sheet. A finger pans and pinch-zooms, and a finger tap with the pen on opens a comment box right there, for typing or the keyboard's voice input. Every stroke and comment saves to the artifact's database, and Claude reads them back as pictures and text.

Copy these files from this skill's folder unchanged and write only the layout. There is no need to read the scripts first.

- `page.html`: the shell, with the CSS the two scripts need.
- `zoom.js`: pan, pinch, double tap and palm rejection.
- `pen.js`: ink, comments, the pen bar, saving and loading.
- `marks.mjs`: turns the saved marks into pictures and text.

A layout is whatever goes inside the sheets: a two-column A/V script, slides, a photo beside a render, a drawing set. Keep each layout separate from the base. It changes nothing in `zoom.js` or `pen.js`.

## Build the page

1. In a copy of `page.html`, fill `{{TITLE}}` and `{{SEARCH}}` (the artifact's claude:search sentences). Set `{{VER}}` to a short version name such as `v1`; marks are filed under it. Put the content in `{{CONTENT}}` and inline `zoom.js` then `pen.js` where marked, with a small build script so that a newer base is a rebuild. `{{LAYOUT_CSS}}` and `{{LAYOUT_JS}}` hold the layout's own code; leave them empty if there is none.
2. Mark each unit the user will write on with `data-ink`, for example one `<section data-ink>` per slide or screen. Sheets are numbered in page order. Optional attributes on a sheet:
   - `data-title` names it in the saved record ("Slide 4").
   - `data-mark="name"` plus `data-ver` gives it a stable record id, `name-ver`, which survives reordering. Without them the id is `<data-ver>-s<n>`.
   - `data-fit` marks an element that a finger double tap fits to the screen width. `.pic`, `.txt`, `header` and `section` fit too.
3. Number every text box and note the user may dictate about with one running number, as the user's other review formats do.
4. Publish from files: `index.html` plus any images beside it (JPEG at about 960 px wide is enough; a 6x zoom then shows each pixel). Then declare the database with `declare_capabilities`: `{"db": {"rules": [{"path": "marks", "read": "admin", "write": "admin"}]}}`. Without it, marks stay on the device and the status line says so.
5. Before the user sees it, run it in a phone emulator (Playwright, a Galaxy device, `--touch-events=enabled`). Test one-finger pan, a pinch that stays anchored under the fingers, a pen stroke at zoom, an erase, a comment by tap, and a reload that brings the marks back. Fire touches with CDP `Input.dispatchTouchEvent` and the pen with `Input.dispatchMouseEvent` and `pointerType: 'pen'`.

## What the user can do

| Action | Result |
| --- | --- |
| S Pen on a sheet | Draws, and turns the pen on by itself |
| S Pen with its side button held | Erases the strokes it crosses |
| One finger | Pans, with a glide |
| Two fingers | Zoom, 1x to 6x, around the point between them. The pen bar stays put |
| Finger double tap | Fits the picture or column to the screen; again goes back out |
| Finger tap, pen on | Opens a comment box there. Tap outside to save. Tap a comment to edit; empty it to delete |
| − and + | Pen tip, one round tip in eight sizes |
| Undo | Removes the last stroke |
| Ctrl + wheel, or a trackpad pinch | Zoom on a computer. A mouse draws while Pen is on |

Ink and comments are sized for the screen at the moment they are made, so writing zoomed in sits small on the page. Tell the user to zoom in to write small.

A palm on the screen is ignored while the pen is down, for 300 ms after it lifts, when the contact is wider than 40 px, or when it landed within 300 ms before the pen. These values are assumed. Change them in `zoom.js` if the user finds a tap for a comment slow or a palm still moves the page.

The bar label shows the build, the zoom, and how the last contact was reported, such as `b15 2.4x · pen 1 · drew · palm 3`. Ask the user to read it out, or to screenshot it, when something misbehaves.

## Read the marks back

1. `db_list` the artifact's collection `marks` with `as_file: true`.
2. Run `node marks.mjs <page dir> <that file> <out dir>`. It saves a picture of each marked sheet with its ink, and prints every comment. Look at each picture, since handwriting has to be read by eye. Crop and zoom on small writing.
3. Say what each mark asks for, and state any reading you're unsure of as a question.

Record format 2, one document per sheet, `marks/<id>`:

```
{v: 2, id, title, ver, screen: sheet number, vw: window width, at: ISO time,
 strokes: [JSON {w: line width, p: [x, y, x, y, ...]}], notes: [JSON {n, x, y, s: font size, t: text}]}
```

Every length is in thousandths of the sheet's width, y included, so a mark lands on the same spot of the sheet on a phone and a laptop. Format 1 (no `v`) held CSS px of a sheet `w` px wide. It still loads, scaled by that width, and is rewritten as format 2 the next time that sheet is marked. A record with no width is refused and named on the status line. Other documents in the collection, such as a layout's own, are never read or rewritten.

## For a layout

`pen.js` exposes `window.pen`:

- `pen.addButton(label, {toggle, pressed, onClick})` adds a button to the bar. A toggle shows pressed, and `onClick` gets its new state.
- `pen.say(text)` writes the status line.
- `pen.on` says whether the pen is on, and `pen.zoom()` gives the zoom.
- `pen.redraw()` repaints the ink. Call it after the layout moves what's inside a sheet.
- `pen.sheets` and `pen.ids` are the sheets and their record ids, in order.

An element that calls `e.stopPropagation()` on `pointerdown` owns that pointer, and neither the ink nor the pan sees it. Use that for a before/after slider or a draggable point. To keep a layer of its own in step with the page, a layout redraws on the `pageview` event, which fires in the same frame as every pan and zoom. `pagezoom` fires once the zoom settles, and `window.__z` is the zoom. Everything inside `#zoom` scales with the page by itself.

A layout keeps its own data in its own documents (not `marks/...`) and may add fields to strokes and notes. Fields the base doesn't know ride along unchanged.

## Rules

- Try a new build of the base on a separate test page, never on a page the user is reviewing, and keep the marks they have saved. A new record format must load every older one.
- The emulator doesn't show GPU problems: blank frames, flashing, a jump when the fingers lift. Only the device shows them, so ask the user to try it, or to send a screen recording and read its frames.
- Don't zoom with CSS `zoom` or put the zoomed page on its own layer (`will-change`). Don't give each sheet a canvas. Each of these caused blank frames or late ink on a phone. The base zooms with a plain transform and draws all ink on one screen-sized canvas, redrawn in the same frame as the page moves.
- The Claude Android app shows a page in a frame that can't see the phone's own pinch zoom. That is why the page zooms itself and turns off browser zoom.
- A version of the page for a computer can use the same base. Make a separate layout for it if the user asks for one.
