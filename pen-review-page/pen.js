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
