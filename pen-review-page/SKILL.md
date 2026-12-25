---
name: pen-review-page
description: Build a phone review page where the user writes on content with an S Pen or stylus, types comments with a finger tap, pinch-zooms and pans, and the marks save for Claude to read back. Use when the user will review a script, deck, design, photo or document on a phone or tablet.
---

# Pen review page

A web page (an artifact) that the user reviews on a phone or tablet with a pen. The pen writes on any part of the page marked as a sheet. A finger pans and pinch-zooms, and a finger tap with the pen on opens a comment box right there, for typing or the keyboard's voice input. Every stroke and comment saves to the artifact's database, and Claude reads them back as pictures and text.

The page has three parts. Write them out exactly as given below, then fill in only the layout:

- `zoom.js` pans and zooms the page itself. It handles a one-finger pan that glides on, a two-finger pinch around the point between the fingers, a double tap that fits a column to the screen, and ignoring the palm.
- `pen.js` handles ink, comments, the pen bar, saving and loading.
- `page.html` is the shell with the CSS the two scripts need.

A layout is whatever goes inside the sheets: a two-column A/V script, slides, a photo beside a render, a drawing set. Keep each layout separate from the base. It changes nothing in `zoom.js` or `pen.js`.

## Build the page

1. Copy `page.html` below. Fill `{{TITLE}}` and `{{SEARCH}}` (the artifact's claude:search sentences). Set `{{VER}}` to a short version name such as `v1`; marks are filed under it. Put the content in `{{CONTENT}}` and inline `zoom.js` then `pen.js` where marked. Inline them with a build script, not by hand, so a newer base is a rebuild. `{{LAYOUT_CSS}}` and `{{LAYOUT_JS}}` hold the layout's own code; leave them empty if there is none.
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

## page.html

```html
<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,interactive-widget=overlays-content">
<title>{{TITLE}}</title>
<meta name="claude:search" content="{{SEARCH}}">
<style>
:root{color-scheme:light dark;--bg:light-dark(#F3EEE4,#1F1B16);--ink:light-dark(#1F1B16,#F3EEE4);--rule:light-dark(#cfc5b3,#4a4238);--pen:light-dark(#C0392B,#FF7A66)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
html,body{height:100%;overflow:hidden;overscroll-behavior:none}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.45 Georgia,'Times New Roman',serif}
#stage{position:fixed;inset:0;overflow:auto;touch-action:none;overscroll-behavior:contain}
[data-ink]{position:relative}
body.pen [data-ink]{-webkit-user-select:none;user-select:none}
.cmt{position:absolute;z-index:2;color:var(--pen);line-height:1.3;white-space:pre-wrap;overflow-wrap:anywhere;pointer-events:auto}
textarea.cmt{background:var(--bg);border:1px dashed var(--pen);padding:2px;margin:0;resize:none;outline:none;max-width:none;font-family:inherit}
#penbar{position:fixed;left:8px;bottom:8px;background:var(--bg);border:1px solid var(--ink);padding:6px 8px;z-index:5}
#penbar .row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}#penbar .st{font-size:13px;opacity:.75;margin-top:4px}
#penbar button{font:15px Georgia,serif;min-height:44px;min-width:44px;padding:0 12px;background:var(--bg);color:var(--ink);border:1px solid var(--rule)}
#pen[aria-pressed=true]{background:var(--ink);color:var(--bg)}#penbar button:disabled{opacity:.35}
.tip{width:20px;display:flex;justify-content:center}#tipdot{display:block;border-radius:50%;background:var(--pen)}
main{padding-bottom:96px}
@media print{html,body{height:auto;overflow:visible}#stage{position:static;overflow:visible}#zoom{width:auto!important}#penbar{display:none}}
/* the layout's own CSS goes here */
{{LAYOUT_CSS}}
</style></head><body data-ver="{{VER}}">
<div id="stage"><div id="zoom"><main>
{{CONTENT}}
</main></div></div>
<div id="penbar"><div class="row"><button id="pen" aria-pressed="false">Pen off</button><button id="tm" aria-label="Thinner pen">&minus;</button><span class="tip"><span id="tipdot"></span></span><button id="tp" aria-label="Thicker pen">+</button><button id="undo">Undo</button></div><div class="st"><span id="penst"></span> <span id="bbuild"></span></div></div>
<script>{{ZOOM_JS}}</script>
<script>{{PEN_JS}}</script>
{{LAYOUT_JS}}
</body></html>
```

## zoom.js

```js
// The page pans and zooms itself. Android's own pinch zoom moves everything, the pen bar included, and inside
// the Claude app the page can't see that zoom; the browser's own scrolling can also claim an S Pen drag and
// cancel the stroke. So the frame (#stage) takes no browser gestures at all (touch-action: none), and this
// code does them: one finger pans with a glide, two fingers pinch around the point between them, a finger
// double tap fits the picture or text column under it and a second goes back out. Only fingers move the page;
// a pen or a mouse is left to pen.js.
//
// Zoom is a plain CSS transform, scale(Z), on #zoom, and the page is laid out once at the screen's width.
// The transform is never put on its own GPU layer (no will-change), so the browser draws it into the frame at
// the screen's resolution: text stays sharp at any zoom, nothing is re-laid out, and each frame shown is fully
// drawn. CSS zoom re-lays out the whole page on every change, and a pinch previewed on a GPU layer shows blank
// frames on a phone while that layer is drawn.
//
// Every change to the view goes through one state, V = {z, l, t} (zoom, scroll left, scroll top in screen px),
// written to the page once per display frame. 'pageview' fires right after each write, so pen.js redraws its
// ink in the same frame; 'pagezoom' fires once the zoom settles. window.__z holds the zoom.
{
  const stage = document.getElementById('stage'), content = document.getElementById('zoom');
  const ZMIN = 1, ZMAX = 6;                // 6x: a 960 px still then shows at about its own pixels
  const FRICTION_MS = 325;                 // glide decay time constant, the value iOS scroll views use (assumed)
  const V = { z: 1, l: 0, t: 0 };
  window.__z = 1;
  content.style.transformOrigin = '0 0';
  const css = document.createElement('style');
  css.textContent = '@media print{#zoom{transform:none!important}}';
  document.head.appendChild(css);
  const fitWidth = () => { content.style.width = stage.clientWidth + 'px'; };   // layout width never changes with zoom
  fitWidth();

  const maxL = z => Math.max(0, content.offsetWidth * z - stage.clientWidth);
  const maxT = z => Math.max(0, content.offsetHeight * z - stage.clientHeight);
  const clamp = (v, lo, hi) => Math.min(Math.max(lo, v), hi);
  const at = (sx, sy) => [(V.l + sx) / V.z, (V.t + sy) / V.z];   // stage point -> content point, unzoomed
  // Aim the view so the content point (px, py) sits at stage point (sx, sy) at zoom z.
  function aim(z, px, py, sx, sy) {
    V.z = z = clamp(z, ZMIN, ZMAX);
    V.l = clamp(px * z - sx, 0, maxL(z)); V.t = clamp(py * z - sy, 0, maxT(z));
  }
  const settled = (() => { let t = 0; return () => { clearTimeout(t); t = setTimeout(() => dispatchEvent(new Event('pagezoom')), 120); }; })();
  let shownZ = 1, frame = 0;
  // Write V to the page now. The transform first, so the frame's scroll range is already the new one.
  function write() {
    if (V.z !== shownZ) { content.style.transform = V.z === 1 ? '' : `scale(${V.z})`; shownZ = window.__z = V.z; settled(); }
    stage.scrollLeft = V.l; stage.scrollTop = V.t;
    V.l = stage.scrollLeft; V.t = stage.scrollTop;   // the browser may round to device pixels
    dispatchEvent(new Event('pageview'));
  }
  const soon = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; write(); }); };
  addEventListener('resize', () => { fitWidth(); aim(V.z, ...at(0, 0), 0, 0); soon(); });

  const local = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const fingers = new Map();               // pointerId -> [x, y] on the stage
  let pinch = null, pan = null, tap = null, lastTap = null, anim = 0;
  const stop = () => { cancelAnimationFrame(anim); anim = 0; };

  // Palm rejection. A hand that writes rests on the screen, and Android reports the palm as a finger. A touch is
  // taken as the palm, and ignored, when it lands while the pen is down, within PALM_AFTER_MS of the pen lifting,
  // or is wider than PALM_PX; and a lone finger that landed within PALM_BEFORE_MS before the pen did is dropped.
  // A finger tap for a comment still works once the pen has been off the glass for PALM_AFTER_MS.
  const PALM_AFTER_MS = 300, PALM_BEFORE_MS = 300;   // assumed; tune from use on the device
  const PALM_PX = 40;                      // contact wider than this, CSS px, is a palm (a fingertip reads about 10 to 25); assumed
  let penDown = 0, penUpAt = -1e9, palms = 0;
  window.__palms = () => palms;            // how many touches were dropped as the palm, for the build label
  addEventListener('pointerdown', e => {
    if (e.pointerType !== 'pen') return;
    penDown++;
    if (fingers.size === 1 && !pinch) {
      const [id] = fingers.keys(), t0 = tap?.t ?? pan?.trail[0][2];
      if (t0 !== undefined && e.timeStamp - t0 < PALM_BEFORE_MS) { fingers.delete(id); pan = null; tap = null; palms++; try { stage.releasePointerCapture(id); } catch {} }
    }
  }, true);
  const penUp = e => { if (e.pointerType === 'pen') { penDown = Math.max(0, penDown - 1); penUpAt = e.timeStamp; } };
  addEventListener('pointerup', penUp, true); addEventListener('pointercancel', penUp, true);
  const palm = e => penDown > 0 || e.timeStamp - penUpAt < PALM_AFTER_MS || Math.max(e.width || 0, e.height || 0) > PALM_PX;

  stage.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') { stop(); return; }   // the pen lands: a glide stops, so the page holds still under it
    if (e.target.closest?.('textarea')) return;          // a finger in a comment box places the caret
    if (palm(e)) { palms++; return; }
    stop(); fingers.set(e.pointerId, local(e)); stage.setPointerCapture(e.pointerId);
    if (fingers.size === 2) {
      const [a, b] = [...fingers.values()], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      pinch = { d0: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, z0: V.z, p: at(...m) }; pan = null; tap = null;
    } else if (fingers.size === 1) {
      const [x, y] = local(e);
      pan = { x, y, trail: [[x, y, e.timeStamp]] }; tap = { x, y, t: e.timeStamp, target: e.target };
    }
  });
  stage.addEventListener('pointermove', e => {
    if (!fingers.has(e.pointerId)) return;
    const [x, y] = local(e); fingers.set(e.pointerId, [x, y]);
    if (pinch && fingers.size >= 2) {
      const [a, b] = [...fingers.values()], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      aim(pinch.z0 * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d0, ...pinch.p, ...m); soon();
    } else if (pan) {
      V.l = clamp(V.l - (x - pan.x), 0, maxL(V.z)); V.t = clamp(V.t - (y - pan.y), 0, maxT(V.z)); soon();
      pan.x = x; pan.y = y;
      pan.trail.push([x, y, e.timeStamp]); while (pan.trail.length > 2 && e.timeStamp - pan.trail[0][2] > 100) pan.trail.shift();
      if (tap && Math.hypot(x - tap.x, y - tap.y) > 10) tap = null;
    }
  });
  const up = e => {
    if (!fingers.has(e.pointerId)) return;
    fingers.delete(e.pointerId);
    if (pinch) {
      if (fingers.size < 2) pinch = null;
      if (fingers.size === 1) { const [[x, y]] = fingers.values(); pan = { x, y, trail: [[x, y, e.timeStamp]] }; }
      return;
    }
    if (!pan || fingers.size) return;
    const tr = pan.trail, [x0, y0, t0] = tr[0], [x1, y1, t1] = tr[tr.length - 1]; pan = null;
    if (e.type === 'pointerup' && tap && e.timeStamp - tap.t < 250) { doubleTapCheck(tap); tap = null; return; }
    tap = null;
    const dt = Math.max(1, t1 - t0); let vx = (x1 - x0) / dt, vy = (y1 - y0) / dt;   // px per ms
    if (Math.hypot(vx, vy) < 0.1 || e.timeStamp - t1 > 80) return;
    let last = performance.now();
    const step = now => {
      const d = now - last; last = now; const f = Math.exp(-d / FRICTION_MS);
      V.l = clamp(V.l - vx * d, 0, maxL(V.z)); V.t = clamp(V.t - vy * d, 0, maxT(V.z)); write();
      vx *= f; vy *= f;
      anim = Math.hypot(vx, vy) > 0.02 ? requestAnimationFrame(step) : 0;
    };
    anim = requestAnimationFrame(step);
  };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);

  // A tap waits DOUBLE_MS for a second one. Two make a double tap; one alone fires 'pagetap' (pen.js opens a comment).
  const DOUBLE_MS = 300;                   // Android's own double-tap window (ViewConfiguration, 300 ms)
  let single = 0;
  function doubleTapCheck(t) {
    clearTimeout(single);
    if (lastTap && t.t - lastTap.t < DOUBLE_MS + 50 && Math.hypot(t.x - lastTap.x, t.y - lastTap.y) < 40) { lastTap = null; doubleTap(t.x, t.y); return; }
    lastTap = t;
    const r0 = stage.getBoundingClientRect(), detail = { x: t.x + r0.left, y: t.y + r0.top, target: t.target };
    single = setTimeout(() => dispatchEvent(new CustomEvent('pagetap', { detail })), DOUBLE_MS);
  }
  // Double tap: fit the column under the finger to the screen width, or go back to the whole page.
  function doubleTap(sx, sy) {
    const r0 = stage.getBoundingClientRect(), x = sx + r0.left, y = sy + r0.top, p = at(sx, sy);
    if (V.z > 1.05) return glide(1, p, [sx, sy]);
    let el = document.elementFromPoint(x, y)?.closest('.pic, .txt, header, section, [data-fit]'); if (!el) return;
    if (el.tagName === 'SECTION') { const t = el.querySelector('.txt'); if (t) el = x < t.getBoundingClientRect().left ? el.querySelector('.pic') : t; }
    const r = el.getBoundingClientRect(), PAD = 8;
    const z = Math.min(ZMAX, (stage.clientWidth - 2 * PAD) / (r.width / V.z));
    glide(z, [(V.l + r.left - r0.left) / V.z, p[1]], [PAD, sy]);
  }
  function glide(z1, p, s) {
    const z0 = V.z, a0 = at(...s), t0 = performance.now(), T = 200;
    stop();
    const step = now => {
      const k = Math.min(1, (now - t0) / T), e = 1 - (1 - k) ** 3;
      aim(z0 + (z1 - z0) * e, a0[0] + (p[0] - a0[0]) * e, a0[1] + (p[1] - a0[1]) * e, ...s); write();
      anim = k < 1 ? requestAnimationFrame(step) : 0;
    };
    anim = requestAnimationFrame(step);
  }
  // Ctrl + wheel or a trackpad pinch on a computer; a plain wheel scrolls the frame natively.
  stage.addEventListener('wheel', e => {
    if (!e.ctrlKey) return; e.preventDefault();
    const s = local(e); aim(V.z * Math.exp(-e.deltaY / 200), ...at(...s), ...s); soon();
  }, { passive: false });
  // Belt and braces: no browser pinch or scroll from touches, even if a setting forces zoom on.
  stage.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  // Scrolling this code didn't do (a wheel, the keyboard, a focused field): take it into V.
  stage.addEventListener('scroll', () => {
    if (frame || anim || fingers.size) return;
    if (stage.scrollLeft !== V.l || stage.scrollTop !== V.t) { V.l = stage.scrollLeft; V.t = stage.scrollTop; dispatchEvent(new Event('pageview')); }
  }, { passive: true });
}
```

## pen.js

```js
// Ink and typed comments on any page element marked data-ink (a "sheet"), for review on a phone with an S Pen.
// The pen (or a mouse with the pen on) draws; a finger moves the page (zoom.js). A finger tap with the pen on
// opens a comment box at that spot for typing or the keyboard's voice input; tapping outside closes and saves it.
// Ink and comments are sized for the screen at the moment they're made, so work done zoomed in sits small on the page.
// Each sheet saves one document to the artifact db, marks/<id>, where id is data-mark plus "-" data-ver when the
// sheet has them (a layout's own names), else <page version>-s<sheet number>. Record format 2:
//   {v: 2, id, title, ver, screen, strokes: [JSON string], notes: [JSON string], vw, at: ISO time}
//   stroke {w: line width, p: [x, y, x, y, ...]}, note {n: number, x, y, s: font size, t: text}
// Every length is in thousandths of the sheet's width, y included, so a mark lands on the same spot of the
// sheet on a phone and a laptop. Format 1 (no v) held unzoomed CSS px with the sheet's width in w; those
// records load by scaling with that width, and are rewritten in format 2 the next time that sheet is marked.
// Inside the page, marks are held in unzoomed CSS px of the sheet as it is laid out now.
// Needs: #pen, #tm, #tp, #tipdot, #undo, #penst, #bbuild in the page, and zoom.js loaded first.
{
  const BUILD = 'b15';
  const VER = document.body.dataset.ver;
  const $ = id => document.getElementById(id);
  const btn = $('pen'), undo = $('undo'), st = $('penst'), label = $('bbuild'), dot = $('tipdot');
  const secs = [...document.querySelectorAll('[data-ink]')];
  const marks = new Map();                 // sheet number -> {strokes: [{w, p}], notes: [{n, x, y, s, t}], W: width they are in}
  const idOf = (sec, n) => sec.dataset.mark ? sec.dataset.mark + (sec.dataset.ver ? '-' + sec.dataset.ver : '') : `${VER}-s${n}`;
  const ids = secs.map((sec, i) => idOf(sec, i + 1));
  const TIPS = [0.6, 0.8, 1, 1.5, 2, 3, 4.5, 7]; // pen tip widths on screen, px 
  const NOTE_PX = 15;                      // comment text size on screen, px
  let tip = +(localStorage.getItem('pen-tip13') ?? 2); if (!(tip in TIPS)) tip = 2;
  let db = null, last = null, on = false, diag = null;
  const bad = [];                         // records that couldn't be read; named on the status line until reload
  const say = t => { st.textContent = (bad.length ? `can't read marks ${bad.join(', ')} (no sheet width). ` : '') + t; };
  const zoom = () => window.__z || 1;
  const dark = () => matchMedia('(prefers-color-scheme: dark)').matches && document.documentElement.dataset.theme !== 'light';
  const ink = () => dark() ? '#FF7A66' : '#C0392B';
  const parse = x => { const v = typeof x === 'string' ? JSON.parse(x) : x; return Array.isArray(v) ? { w: 2, p: v } : v; };
  const rec = n => { let m = marks.get(n); if (!m) marks.set(n, m = { strokes: [], notes: [], W: width(n) }); return m; };
  const width = n => secs[n - 1].offsetWidth || 1;        // the sheet's unzoomed laid-out width, CSS px
  // Scale a stroke or note by k (px <-> thousandths of the width).
  const r1 = v => +v.toFixed(1), r2 = v => +v.toFixed(2);
  const scaleStroke = (st, k) => ({ ...st, w: r2(st.w * k), p: st.p.map(v => r1(v * k)) });   // other fields (a layout's c) ride along
  const scaleNote = (nt, k) => ({ ...nt, x: r1(nt.x * k), y: r1(nt.y * k), s: r2(nt.s * k) });

  // ---- drawing -------------------------------------------------------------------------------------------
  // All ink is drawn on one canvas the size of the screen, over the page, redrawn whenever the view moves
  // (zoom.js fires 'pageview' in the same frame it moves the page). Its memory stays one screen at any zoom,
  // and the ink is always sharp and always where its page is. (A canvas per sheet, sized up with the zoom,
  // costs a screen's worth of memory per sheet and repaints late after each zoom.)
  const view = document.createElement('canvas'); view.id = 'inkview';
  view.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;z-index:4';
  document.body.appendChild(view);
  const g = view.getContext('2d');
  let curSheet = 0, cur = null, drawQueued = 0;
  function draw() {
    drawQueued = 0;
    const k = devicePixelRatio || 1, W = Math.round(innerWidth * k), H = Math.round(innerHeight * k), z = zoom();
    if (view.width !== W || view.height !== H) { view.width = W; view.height = H; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
    g.strokeStyle = ink(); g.lineCap = 'round'; g.lineJoin = 'round';
    secs.forEach((sec, i) => {
      const n = i + 1, list = marks.get(n)?.strokes || [];
      if (!list.length && curSheet !== n) return;
      const r = sec.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return;
      g.save(); g.setTransform(k, 0, 0, k, 0, 0); g.beginPath(); g.rect(r.left, r.top, r.width, r.height); g.clip();
      g.setTransform(k * z, 0, 0, k * z, k * r.left, k * r.top);
      for (const s of curSheet === n && cur ? [...list, cur] : list) {
        g.lineWidth = s.w; g.beginPath();
        for (let j = 0; j < s.p.length; j += 2) j ? g.lineTo(s.p[j], s.p[j + 1]) : g.moveTo(s.p[j], s.p[j + 1]);
        if (s.p.length === 2) g.lineTo(s.p[0] + 0.01, s.p[1]);   // a dot
        g.stroke();
      }
      g.restore();
    });
  }
  const paint = () => { if (!drawQueued) drawQueued = requestAnimationFrame(draw); };   // at most once a frame
  const paintAll = paint;
  addEventListener('pageview', () => { cancelAnimationFrame(drawQueued); draw(); });
  addEventListener('resize', paint);
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', paint);
  const size = sec => { const r = sec.getBoundingClientRect(), z = zoom(); return { width: r.width / z, height: r.height / z }; };
  const local = (sec, e) => { const r = sec.getBoundingClientRect(), z = zoom(); return [+((e.clientX - r.left) / z).toFixed(1), +((e.clientY - r.top) / z).toFixed(1)]; };

  async function save(n) {
    const sec = secs[n - 1], m = rec(n), k = 1000 / m.W, id = ids[n - 1];
    const doc = { v: 2, id, title: sec.dataset.title || `Screen ${n}`, ver: sec.dataset.ver || VER, screen: n, vw: innerWidth,
      strokes: m.strokes.map(st => JSON.stringify(scaleStroke(st, k))), notes: m.notes.map(nt => JSON.stringify(scaleNote(nt, k))),
      at: new Date().toISOString() };
    try { localStorage.setItem(`marks-${id}`, JSON.stringify(doc)); } catch {}
    if (!db) { say('saved on this device only'); return; }
    say('saving…');
    try { await db.doc(`marks/${id}`).set(doc); say('saved'); } catch (e) { say('not saved: ' + (e.message || e)); }
  }

  // Erase every stroke of sheet n that passes within a few screen pixels of (x, y).
  let erasing = false, rubbed = false;
  function rub(n, x, y) {
    const m = marks.get(n); if (!m) return;
    const R = 10 / zoom(), before = m.strokes.length;
    m.strokes = m.strokes.filter(s => { for (let i = 0; i < s.p.length; i += 2) if (Math.hypot(s.p[i] - x, s.p[i + 1] - y) < R) return false; return true; });
    if (m.strokes.length !== before) { rubbed = true; paint(n); }
  }

  secs.forEach((sec, i) => {
    const n = i + 1;
    // Belt and braces: a pen touch never scrolls, whatever the browser calls it.
    sec.addEventListener('touchstart', e => { if ([...e.touches].some(t => t.touchType === 'stylus')) e.preventDefault(); }, { passive: false });
    sec.addEventListener('pointerdown', e => {
      diag = { type: e.pointerType, size: Math.round(Math.max(e.width || 0, e.height || 0)), end: 'down' }; showLabel();
      if (e.pointerType === 'pen' && !on) setOn(true);           // the S Pen turns the pen on by itself
      if (!on || e.pointerType === 'touch') return;
      sec.setPointerCapture(e.pointerId); e.preventDefault();
      // S Pen side button held (reported as the barrel button 2, or the eraser 32): erase.
      if (e.pointerType === 'pen' && (e.buttons & 34)) { erasing = true; rub(n, ...local(sec, e)); return; }
      cur = { w: +(TIPS[tip] / zoom()).toFixed(2), p: local(sec, e) }; curSheet = n;
      paint();
    });
    sec.addEventListener('pointermove', e => {
      if (erasing) { rub(n, ...local(sec, e)); return; }
      if (!cur || curSheet !== n) return;
      for (const ev of e.getCoalescedEvents?.() || [e]) cur.p.push(...local(sec, ev));
      paint();
    });
    const end = e => {
      if (diag && (cur || erasing)) { diag.end = e.type === 'pointercancel' ? 'CANCELLED' : 'drew'; showLabel(); }
      if (erasing) { erasing = false; if (rubbed) { rubbed = false; save(n); } return; }
      if (!cur || curSheet !== n) return;
      rec(n).strokes.push(cur); last = n; save(n);
      cur = null; curSheet = 0; paint();
    };
    sec.addEventListener('pointerup', end); sec.addEventListener('pointercancel', end);
  });

  // ---- typed comments ------------------------------------------------------------------------------------
  // A note shows as text on its sheet; tapping it (pen on) opens it for editing. Empty text deletes it.
  let editing = null, closedAt = -1e9, saved = null;
  function noteEl(n, note) {
    const d = document.createElement('div'); d.className = 'cmt';
    d.style.left = note.x + 'px'; d.style.top = note.y + 'px'; d.style.fontSize = note.s + 'px';
    d.style.maxWidth = Math.max(60 / zoom(), size(secs[n - 1]).width - note.x - 4) + 'px';   // stays on its sheet
    d.textContent = note.t; d._note = note; d._sheet = n;
    secs[n - 1].appendChild(d); return d;
  }
  function showNotes(n) {
    secs[n - 1].querySelectorAll(':scope > .cmt').forEach(d => d.remove());
    for (const note of marks.get(n)?.notes || []) noteEl(n, note);
  }
  function openNote(n, note, el) {
    const sec = secs[n - 1], z = zoom();
    const ta = document.createElement('textarea'); ta.className = 'cmt edit';
    ta.style.left = note.x + 'px'; ta.style.top = note.y + 'px'; ta.style.fontSize = note.s + 'px';
    ta.style.width = Math.max(120 / z, Math.min(260 / z, size(sec).width - note.x - 4 / z)) + 'px';
    ta.value = note.t; ta.rows = 2; ta.setAttribute('enterkeyhint', 'done');
    if (el) el.remove();
    sec.appendChild(ta);
    const stage = $('stage'); saved = [stage.scrollLeft, stage.scrollTop];
    editing = { n, note, ta };
    ta.addEventListener('blur', closeNote);
    ta.focus({ preventScroll: true });
  }
  function closeNote() {
    if (!editing) return;
    const { n, note, ta } = editing; editing = null; closedAt = performance.now();
    note.t = ta.value.trim(); ta.remove();
    const m = rec(n);
    if (!note.t) m.notes = m.notes.filter(x => x !== note);
    else if (!m.notes.includes(note)) { note.n = Math.max(0, ...m.notes.map(x => x.n || 0)) + 1; m.notes.push(note); }
    showNotes(n); save(n);
  }
  // The keyboard opening must not move the page: hold the scroll where it was while a note is open.
  addEventListener('resize', () => { if (editing && saved) { const s = $('stage'); s.scrollLeft = saved[0]; s.scrollTop = saved[1]; } });
  addEventListener('pagetap', e => {
    if (!on) return;
    if (editing) { if (!e.detail.target?.closest?.('textarea')) closeNote(); return; }   // a tap outside closes the open note
    if (performance.now() - closedAt < 400) return;                // this tap only closed a note (by blur)
    const { x, y } = e.detail, hit = document.elementFromPoint(x, y);
    const old = hit?.closest('.cmt');
    if (old && old._note) return openNote(old._sheet, old._note, old);
    const sec = hit?.closest('[data-ink]'); if (!sec) return;
    const n = secs.indexOf(sec) + 1, [px, py] = local(sec, { clientX: x, clientY: y });
    openNote(n, { x: px, y: py, s: +(NOTE_PX / zoom()).toFixed(2), t: '' });
  });

  // ---- controls --------------------------------------------------------------------------------------------
  function setOn(v) {
    on = v; document.body.classList.toggle('pen', on); btn.textContent = on ? 'Pen on' : 'Pen off';
    btn.setAttribute('aria-pressed', on); paintAll();
  }
  btn.addEventListener('click', () => setOn(!on));
  function showTip() {
    const w = TIPS[tip]; dot.style.width = dot.style.height = (3 + 2 * w) + 'px';   // the dot grows with the tip, readable at the finest
    $('tm').disabled = tip === 0; $('tp').disabled = tip === TIPS.length - 1;
    try { localStorage.setItem('pen-tip13', tip); } catch {}
  }
  $('tm').addEventListener('click', () => { tip = Math.max(0, tip - 1); showTip(); });
  $('tp').addEventListener('click', () => { tip = Math.min(TIPS.length - 1, tip + 1); showTip(); });
  showTip();
  // The label tells a screenshot the build, the zoom, and how the last contact was reported (pen, touch or
  // mouse, its contact size in px) and whether its stroke drew or the browser cancelled it.
  function showLabel() { label.textContent = `${BUILD} ${zoom().toFixed(1)}x` + (diag ? ` · ${diag.type} ${diag.size} · ${diag.end}` : '') + (window.__palms?.() ? ` · palm ${window.__palms()}` : ''); }
  addEventListener('pagezoom', showLabel); showLabel();
  undo.addEventListener('click', () => {
    const m = last && marks.get(last); if (!m?.strokes.length) return;
    m.strokes.pop(); paint(last); save(last);
  });

  // ---- for layouts ---------------------------------------------------------------------------------------
  // A layout adds what it needs without editing this file:
  //   pen.addButton(label, {toggle, pressed, onClick})  a button at the end of the bar; a toggle shows pressed or not
  //                                                     and onClick gets its new state. Returns the button.
  //   pen.say(text)                     the status line
  //   pen.on, pen.zoom()                whether the pen is on, the zoom
  //   pen.redraw()                      repaint the ink (after the layout moves a sheet's contents)
  //   pen.sheets, pen.ids               the sheets and their record ids, in order
  // To own a pointer (a slider, a draggable point, a button inside a sheet), call e.stopPropagation() on its
  // pointerdown: then neither the ink nor zoom.js sees it. To draw its own layer in step with the page, redraw
  // on 'pageview', which fires in the same frame as every pan and zoom.
  const row = btn.parentElement;
  const look = document.createElement('style');
  look.textContent = '#penbar button[aria-pressed=true]{background:var(--ink);color:var(--bg)}';
  document.head.appendChild(look);
  window.pen = {
    addButton(text, { toggle = false, pressed = false, onClick } = {}) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = text;
      if (toggle) b.setAttribute('aria-pressed', pressed);
      b.addEventListener('click', () => {
        if (toggle) pressed = !pressed, b.setAttribute('aria-pressed', pressed);
        onClick?.(toggle ? pressed : undefined);
      });
      row.appendChild(b); return b;
    },
    say, redraw: paint, zoom, sheets: secs, ids,
    get on() { return on; },
  };

  // ---- loading -------------------------------------------------------------------------------------------
  // A record in thousandths (v 2) or in CSS px of a sheet r.w wide (up to b13) becomes px of the sheet as laid out now.
  // A record of neither kind is refused and named on the status line, never guessed at.
  function load(n, r) {
    const W = width(n), k = r.v === 2 ? W / 1000 : r.w > 0 ? W / r.w : NaN;
    if (!(k > 0)) { bad.push(r.id || `${r.ver}-s${r.screen}`); say(''); return; }
    const notes = (r.notes || []).map(x => typeof x === 'string' ? JSON.parse(x) : x)
      .map((nt, i) => scaleNote({ n: nt.n ?? i + 1, ...nt, s: nt.s ?? NOTE_PX * (r.v === 2 ? 1000 / W : 1) }, k));
    marks.set(n, { strokes: (r.strokes || []).map(parse).map(st => scaleStroke(st, k)), notes, W });
    paint(n); showNotes(n);
  }
  for (let n = 1; n <= secs.length; n++) {
    try {
      const r = JSON.parse(localStorage.getItem(`marks-${ids[n - 1]}`) || localStorage.getItem(`marks-${VER}-${n}`) || 'null');
      if (r) load(n, r);
    } catch {}
  }
  // The sheet's width changes (the phone turns, a window resizes): marks scale with it.
  addEventListener('resize', () => {
    for (const [n, m] of marks) {
      const W = width(n); if (Math.abs(W - m.W) < 0.5) continue;
      const k = W / m.W; m.strokes = m.strokes.map(st => scaleStroke(st, k));
      m.notes = m.notes.map(nt => Object.assign(nt, scaleNote(nt, k))); m.W = W; showNotes(n);
    }
    paint();
  });
  paintAll();
  say('loading marks…');
  const t = setTimeout(() => say(db ? 'ready' : 'marks stay on this device'), 10000);
  window.claude?.use?.('db').then(d => {
    db = d; if (!d) { clearTimeout(t); say('marks stay on this device'); return; }
    d.collection('marks').get().then(q => {
      clearTimeout(t);
      let got = 0; q.docs.forEach(s => { const n = ids.indexOf(s.id) + 1; if (n) { load(n, s.data()); got++; } });
      say(got ? `${got} screens marked` : 'ready');
    }).catch(() => { clearTimeout(t); say('could not load marks'); });
  }).catch(() => { clearTimeout(t); say('marks stay on this device'); });
}
```

## marks.mjs

```js
// Show the user's saved marks: shoots each marked sheet with its ink and prints every typed comment.
//   node marks.mjs PAGE_DIR MARKS_FILE OUT_DIR
// MARKS_FILE is the db_list output for collection "marks" (one {id, data} per line, or an array). Documents that
// aren't pen records (a layout's own, such as lines-*) are skipped. The page loads marks from localStorage when it
// has no database, so the records are seeded there and each sheet is shot at the window width it was marked at.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');   // playwright is installed as a CommonJS package
const [dir, file, out] = process.argv.slice(2);
const txt = fs.readFileSync(file, 'utf8').trim();
const docs = txt.startsWith('[') ? JSON.parse(txt) : txt.split('\n').filter(l => l.startsWith('{')).map(l => JSON.parse(l));
const recs = docs.map(d => ({ id: d.id, ...(d.data || d) })).filter(r => r.screen && Array.isArray(r.strokes));
const key = r => r.v === 2 ? `marks-${r.id}` : `marks-${r.ver}-${r.screen}`;
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch();
for (const r of recs) {
  const p = await b.newPage({ viewport: { width: r.vw || 412, height: 900 }, deviceScaleFactor: 2 });
  await p.addInitScript(rs => { for (const [k, x] of rs) localStorage.setItem(k, JSON.stringify(x)); }, recs.map(x => [key(x), x]));
  await p.goto(`file://${dir}/index.html`); await p.waitForTimeout(600);
  const sheet = (await p.$$('[data-ink]'))[r.screen - 1];
  if (!sheet) { console.log(`${r.id}: the page has no sheet ${r.screen}`); await p.close(); continue; }
  await sheet.scrollIntoViewIfNeeded(); await p.waitForTimeout(200);
  await sheet.screenshot({ path: `${out}/sheet-${r.screen}.png` });
  for (const x of r.notes || []) { const q = typeof x === 'string' ? JSON.parse(x) : x; console.log(`sheet ${r.screen} (${r.title || r.id}) comment: ${q.t}`); }
  await p.close();
}
await b.close(); console.log(recs.length, 'marked sheets ->', out);
```
