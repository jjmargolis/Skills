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
