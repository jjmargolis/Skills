// The stack: sheets in space, one per layer, a mark per part, and a line per link.
// Everything shown comes from the JSON in #data; SKILL.md describes its fields and build.py checks it.
{
  const D = JSON.parse(document.getElementById('data').textContent);
  const $ = id => document.getElementById(id);
  const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter(k => k != null)); return e; };
  const button = (cls, onclick, ...kids) => { const b = el('button', cls, ...kids); b.type = 'button'; b.onclick = onclick; return b; };
  const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const INK = Object.fromEntries(['bg', 'plate', 'line', 'ink', 'dim', 'hot', 'sans', 'mono', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8'].map(n => [n, css('--' + n)]));
  const show = v => typeof v === 'number' ? v.toLocaleString('en-US') : String(v);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  // ---- parts, links and where each part sits on its sheet ----
  const top = D.layers.length - 1;
  const layerAt = new Map(D.layers.map((l, i) => [l.id, i]));
  const systems = new Map((D.systems || []).map((s, i) => [s.id, { ...s, order: i, parts: [] }]));
  const parts = new Map(), into = new Map(), out = new Map();
  for (const n of D.nodes) {
    parts.set(n.id, { ...n, z: layerAt.get(n.layer), look: D.kinds[n.kind], systems: n.systems || [] });
    into.set(n.id, []); out.set(n.id, []);
  }
  for (const n of parts.values()) for (const s of n.systems) systems.get(s).parts.push(n);
  const links = D.edges.map(([a, b, type, how]) => ({ a: parts.get(a), b: parts.get(b), type, how }));
  for (const l of links) { out.get(l.a.id).push(l); into.get(l.b.id).push(l); }
  for (const n of parts.values()) n.r = Math.min(11, 3 + .9 * Math.sqrt(into.get(n.id).length + out.get(n.id).length));
  const amount = (v, unit) => !unit ? show(v) : /^\p{Sc}$/u.test(unit) ? unit + show(v) : unit === '%' ? show(v) + unit : `${show(v)} ${unit}`;
  const heading = n => n.value != null ? amount(n.value, n.unit) : n.label;

  const W = 3;                              // a sheet is 3 wide and 1 deep
  const captions = D.layers.map(() => []);  // [text, x] along the back edge
  const map = D.map && { ...D.map, z: layerAt.get(D.map.layer) };
  let place;                                // map coordinates -> sheet, proportions kept, y up is away from the viewer
  if (map) {
    const [x0, y0, x1, y1] = map.bounds, k = Math.min(W / (x1 - x0), 1 / (y1 - y0));
    place = (x, y) => [W / 2 + (x - (x0 + x1) / 2) * k, .5 - (y - (y0 + y1) / 2) * k];
  }
  D.layers.forEach((_, z) => {
    const here = [...parts.values()].filter(n => n.z === z);
    const loose = here.filter(n => { if (map?.z === z && n.at) { [n.x, n.y] = place(...n.at); return false; } return true; });
    // Columns, filled top to bottom, with a gap between groups: a system's group, or the kind for parts of no system.
    const groupOf = n => n.systems.length ? systems.get(n.systems[0]).group || '' : n.look.name;
    const rank = n => n.systems.length ? systems.get(n.systems[0]).order : 1e6 + Object.keys(D.kinds).indexOf(n.kind);
    const groups = new Map();
    for (const n of loose.sort((a, b) => rank(a) - rank(b))) groups.set(groupOf(n), [...(groups.get(groupOf(n)) || []), n]);
    const rows = Math.max(2, Math.ceil(Math.sqrt(loose.length / 4)));
    let col = 0;
    for (const list of groups.values()) { list.forEach((n, i) => { n.x = col + Math.floor(i / rows) + .5; n.y = (i % rows + .5) / rows; }); col += Math.ceil(list.length / rows) + .7; }
    const cols = Math.max(1, col - .7);
    for (const n of loose) n.x *= W / cols;
    for (const [name, list] of groups) captions[z].push([name, (list[0].x + list.at(-1).x) / 2]);
  });

  // ---- what is picked, and what that lights ----
  // A system lights its parts and whatever they link to directly. A part lights its whole chain, down to its roots and up to its results.
  let pick = null, lit = null, hover = null;   // pick: {system} | {part} | null
  const chain = (start, side, end) => { const seen = new Set([start]), todo = [start]; while (todo.length) for (const l of side.get(todo.pop().id)) if (!seen.has(l[end])) { seen.add(l[end]); todo.push(l[end]); } return seen; };
  function select(p) {
    pick = p; lit = null;
    if (p?.part) lit = new Set([...chain(p.part, into, 'a'), ...chain(p.part, out, 'b')]);
    if (p?.system) { lit = new Set(p.system.parts); for (const n of p.system.parts) { into.get(n.id).forEach(l => lit.add(l.a)); out.get(n.id).forEach(l => lit.add(l.b)); } }
    draw(); markRail(); inspect();
  }

  // ---- drawing ----
  const canvas = $('stack'), g = canvas.getContext('2d'), tip = $('tip');
  const GAP = .7, VIEWS = { stack: [-.25, .38], top: [0, 1.4], side: [0, .14] };
  let [yaw, tilt] = VIEWS.stack, zoom = 1, pan = [0, 0], cam = { s: 1, x: 0, y: 0 }, wide = true, size = [0, 0], spots = [];
  const P = (x, y, z) => {
    const X = x - W / 2, Y = y - .5, c = Math.cos(yaw), s = Math.sin(yaw);
    return [cam.x + cam.s * (X * c - Y * s), cam.y + cam.s * ((X * s + Y * c) * Math.sin(tilt) - (z - top / 2) * GAP * Math.cos(tilt))];
  };
  const CORNERS = [[0, 0], [W, 0], [W, 1], [0, 1]];
  function fit() {
    const r = canvas.getBoundingClientRect(), k = devicePixelRatio || 1;
    if (canvas.width !== Math.round(r.width * k) || canvas.height !== Math.round(r.height * k)) { canvas.width = Math.round(r.width * k); canvas.height = Math.round(r.height * k); }
    g.setTransform(k, 0, 0, k, 0, 0); size = [r.width, r.height]; wide = r.width > 700;
    cam = { s: 1, x: 0, y: 0 };
    const c = [0, top].flatMap(z => CORNERS.map(([x, y]) => P(x, y, z))), xs = c.map(p => p[0]), ys = c.map(p => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const left = wide ? 190 : 10, w = r.width - left - 24, h = r.height - 64;
    const s = Math.min(w / (x1 - x0), h / (y1 - y0)) * zoom;
    cam = { s, x: left + w / 2 - (x0 + x1) / 2 * s + pan[0], y: 34 + h / 2 - (y0 + y1) / 2 * s + pan[1] };
  }
  const SHAPES = {
    circle: (c, x, y, r) => c.arc(x, y, r, 0, 7),
    ring: (c, x, y, r) => c.arc(x, y, r, 0, 7),
    square: (c, x, y, r) => c.rect(x - r, y - r, 2 * r, 2 * r),
    tile: (c, x, y, r) => c.rect(x - r, y - .7 * r, 2 * r, 1.4 * r),
    diamond: (c, x, y, r) => { c.moveTo(x, y - 1.2 * r); c.lineTo(x + 1.2 * r, y); c.lineTo(x, y + 1.2 * r); c.lineTo(x - 1.2 * r, y); c.closePath(); },
  };
  function mark(c, n, x, y, r) {
    c.beginPath(); SHAPES[n.look.shape](c, x, y, r);
    if (n.look.shape === 'ring') { c.strokeStyle = INK[n.look.color]; c.lineWidth = 2; c.stroke(); } else { c.fillStyle = INK[n.look.color]; c.fill(); }
    if (n.checked) { c.beginPath(); c.rect(x - r - 2.5, y - r - 2.5, 2 * r + 5, 2 * r + 5); c.strokeStyle = INK.ink; c.lineWidth = 1.2; c.stroke(); }
  }
  const trace = pts => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); };
  const text = (s, x, y, font, color, align = 'left') => { g.font = font; g.fillStyle = color; g.textAlign = align; g.fillText(s, x, y); };

  function draw() {
    fit(); g.clearRect(0, 0, ...size); spots = [];
    const onTop = tilt > 1.3, at = new Map([...parts.values()].map(n => [n, P(n.x, n.y, n.z)]));
    const scale = clamp(cam.s / 240, .6, 1.6);
    for (let z = onTop ? top : 0; z <= top; z++) {
      trace(CORNERS.map(([x, y]) => P(x, y, z))); g.closePath();
      g.globalAlpha = .84; g.fillStyle = INK.plate; g.fill(); g.globalAlpha = 1; g.strokeStyle = INK.line; g.lineWidth = 1; g.stroke();
      if (map?.z === z) drawMap();
      if (wide) { let edge = -1e9; for (const [name, x] of captions[z]) { const p = P(x, 1.1, z); g.font = `10px ${INK.mono}`; const w = g.measureText(name.toUpperCase()).width; if (p[0] - w / 2 < edge + 10) continue; edge = p[0] + w / 2; text(name.toUpperCase(), p[0], p[1] + 3, g.font, name && name === pick?.system?.group ? INK.hot : INK.dim, 'center'); } }
      for (const n of parts.values()) if (n.z === z) {
        const [x, y] = at.get(n), on = !lit || lit.has(n), r = n.r * scale * (lit && on ? 1.2 : 1);
        g.globalAlpha = on ? 1 : .2; mark(g, n, x, y, r); g.globalAlpha = 1;
        if (n === hover || n === pick?.part) { g.beginPath(); g.arc(x, y, r + 6, 0, 7); g.strokeStyle = INK.hot; g.lineWidth = 2; g.stroke(); }
        spots.push({ x, y, r: r + 5, n });
      }
      const a = P(0, 0, z), b = P(0, 1, z), l = D.layers[z];
      if (wide) {
        const y = (a[1] + b[1]) / 2 - 10; text(l.name, 14, y, `600 13px ${INK.sans}`, INK.ink);
        wrap(l.says || '', 160, `12px ${INK.sans}`).forEach((s, i) => text(s, 14, y + 16 + i * 15, `12px ${INK.sans}`, INK.dim));
      } else text(l.name, b[0] + 2, b[1] + 14, `600 12px ${INK.sans}`, INK.ink);
      // Links leave from the lower sheet, so the sheets above cover them. Unpicked, every link shows faintly.
      if (!onTop) for (const k of links) if (Math.min(k.a.z, k.b.z) === z) {
        const on = lit && lit.has(k.a) && lit.has(k.b); if (lit && !on) continue;
        const p = at.get(k.a), q = at.get(k.b), m = (p[1] + q[1]) / 2, look = D.links[k.type];
        g.globalAlpha = on ? .9 : .16; g.strokeStyle = INK[look.color]; g.lineWidth = on ? 1.6 : .8; g.setLineDash(look.dash ? [5, 4] : []);
        g.beginPath(); g.moveTo(...p); g.bezierCurveTo(p[0], m, q[0], m, ...q); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
      }
    }
    if (lit) names([...lit].filter(n => !onTop || n.z === top), at, scale);
  }
  function drawMap() {
    for (const l of map.lines || []) {
      const on = pick?.system && (l.systems || []).includes(pick.system.id);
      const pts = []; for (let i = 0; i < l.points.length; i += 2) pts.push(P(...place(l.points[i], l.points[i + 1]), map.z));
      trace(pts); g.strokeStyle = on ? INK.hot : l.color ? INK[l.color] : INK.line; g.lineWidth = on ? 2.5 : l.width || 1; g.stroke();
    }
    for (const [s, x, y] of map.labels || []) text(s, ...P(...place(x, y), map.z), `10px ${INK.mono}`, INK.dim, 'center');
  }
  function wrap(s, w, font) { g.font = font; const rows = ['']; for (const word of s.split(' ')) { const t = (rows.at(-1) + ' ' + word).trim(); if (g.measureText(t).width > w && rows.at(-1)) rows.push(word); else rows[rows.length - 1] = t; } return rows.slice(0, 3); }
  // Name the lit parts where there is room, the picked one first, then the most linked.
  function names(list, at, scale) {
    const taken = []; g.font = `11.5px ${INK.sans}`;
    for (const n of list.sort((a, b) => (b === pick.part) - (a === pick.part) || b.r - a.r)) {
      const full = heading(n), s = full.length > 34 ? full.slice(0, 32) + '…' : full, [x, y] = at.get(n), w = g.measureText(s).width, d = n.r * scale * 1.2 + 6;
      let bx = x + d; if (bx + w > size[0] - 4) bx = x - d - w;
      if (bx < 4 || taken.some(t => bx < t[0] + t[2] && t[0] < bx + w && Math.abs(t[1] - y) < 15)) continue;
      taken.push([bx, y, w]); g.globalAlpha = .8; g.fillStyle = INK.bg; g.fillRect(bx - 2, y - 8, w + 4, 16); g.globalAlpha = 1; text(s, bx, y + 4, g.font, INK.ink);
    }
  }

  // ---- hand and mouse: one finger turns, two zoom and move, a press picks ----
  const held = new Map(); let travel = 0, grip = null;
  const local = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const under = ([x, y], reach) => { let best = null, d = 1e9; for (const s of spots) { const q = Math.hypot(s.x - x, s.y - y); if (q < Math.max(reach, s.r) && q < d) { d = q; best = s.n; } } return best; };
  const gripOf = () => { const [a, b] = [...held.values()]; return b && { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; };
  canvas.addEventListener('pointerdown', e => { if (!held.size) travel = 0; held.set(e.pointerId, local(e)); grip = gripOf(); if (grip) travel = 99; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    const p = local(e), was = held.get(e.pointerId);
    if (was) {
      held.set(e.pointerId, p); const dx = p[0] - was[0], dy = p[1] - was[1]; travel += Math.abs(dx) + Math.abs(dy); tip.hidden = true;
      if (held.size > 1) { const now = gripOf(); zoom = clamp(zoom * now.d / grip.d, .6, 6); pan[0] += now.x - grip.x; pan[1] += now.y - grip.y; grip = now; }
      else if (travel < 5) return;
      else if (e.shiftKey) { pan[0] += dx; pan[1] += dy; }
      else { yaw = clamp(yaw + dx * .006, -1.3, 1.3); tilt = clamp(tilt + dy * .005, .12, 1.45); }
      return draw();
    }
    const n = under(p, 9); canvas.style.cursor = n ? 'pointer' : 'grab';
    if (n !== hover) { hover = n; draw(); }
    tip.hidden = !n; if (!n) return;
    tip.replaceChildren(el('b', null, heading(n)), el('span', null, n.value != null ? `${n.label} · ${n.look.name}` : n.look.name));
    tip.style.left = clamp(p[0] + 14, 0, Math.max(0, size[0] - 250)) + 'px'; tip.style.top = Math.min(p[1] + 14, size[1] - 60) + 'px';
  });
  const lift = e => { const was = held.delete(e.pointerId); grip = gripOf(); if (was && e.type === 'pointerup' && !held.size && travel < 5) { const n = under(local(e), e.pointerType === 'touch' ? 22 : 9); if (n) select({ part: n }); } };
  canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('pointerleave', () => { tip.hidden = true; if (hover) { hover = null; draw(); } });
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoom = clamp(zoom * Math.exp(-e.deltaY / 800), .6, 6); draw(); }, { passive: false });
  $('turns').onclick = e => {
    const { view, zoom: z } = e.target.dataset;
    if (view) { [yaw, tilt] = VIEWS[view]; zoom = 1; pan = [0, 0]; }
    if (z) zoom = clamp(zoom * (z === 'in' ? 1.25 : .8), .6, 6);
    draw();
  };
  new ResizeObserver(draw).observe(canvas);

  // ---- left: the systems ----
  const rail = $('rail'), rows = new Map(), STAGE = ['not started', 'part done', 'done'];
  const row = (key, name, onclick, count, stages) => { const b = button('system', onclick, el('span', 'name', name), stages && el('span', 'meter', ...stages.map((v, i) => { const m = el('i', 's' + v); m.title = `${D.stages[i]}: ${STAGE[v]}`; return m; })), el('span', 'count', show(count))); rows.set(key, b); return b; };
  rail.append(row(null, 'Everything', () => select(null), parts.size));
  for (const group of new Set([...systems.values()].map(s => s.group || ''))) {
    if (group) rail.append(el('h3', null, group));
    for (const s of systems.values()) if ((s.group || '') === group) rail.append(row(s.id, s.name, () => select({ system: s }), s.parts.length, s.progress));
  }
  function markRail() {
    const key = !pick ? null : pick.system?.id;
    for (const [k, b] of rows) { b.classList.toggle('on', k === key); b.classList.toggle('touched', !!pick?.part?.systems.includes(k)); }
    const b = rows.get(key); if (!b) return;   // scroll the list alone, never the page
    if (b.offsetTop < rail.scrollTop) rail.scrollTop = b.offsetTop; else if (b.offsetTop + b.offsetHeight > rail.scrollTop + rail.clientHeight) rail.scrollTop = b.offsetTop + b.offsetHeight - rail.clientHeight;
  }

  // ---- right: the pick, in words and numbers ----
  const box = $('inspect');
  const chip = n => { const c = el('span', 'chip', n.look.name); c.style.setProperty('--c', `var(--${n.look.color})`); return c; };
  const partRow = (n, how) => button('part', () => select({ part: n }), chip(n), el('b', null, heading(n)), n.value != null ? el('span', 'cap', n.label) : null, how ? el('span', 'how', how) : null);
  const section = (title, ...kids) => box.append(el('section', null, el('h4', null, title), ...kids));
  const head = (eyebrow, title, says) => box.append(el('p', 'eyebrow', eyebrow), el('h2', null, title), ...(says ? [el('p', null, says)] : []));
  const notes = list => { for (const f of list || []) section(f.title, el('p', 'cap', f.text)); };
  const split = list => {
    const tally = Object.entries(D.kinds).map(([k, look]) => [look, list.filter(n => n.kind === k).length]).filter(t => t[1]);
    const bar = el('div', 'split', ...tally.map(([look, n]) => { const i = el('i'); i.style.cssText = `flex:${n};--c:var(--${look.color})`; return i; }));
    return [bar, el('p', 'cap', tally.map(([look, n]) => `${show(n)} ${look.name}`).join(', '))];
  };
  function bars(b) {
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), hi = Math.max(...b.values, 0) || 1, w = 240 / b.values.length, every = Math.ceil(b.values.length / 6);
    svg.setAttribute('viewBox', '0 0 240 66'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', b.values.map((v, i) => `${b.labels[i]}: ${v}`).join(', '));
    const add = (tag, attrs, s) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (s != null) e.textContent = s; svg.append(e); };
    b.values.forEach((v, i) => { const h = Math.max(.6, v / hi * 46); add('rect', { x: i * w + .5, y: 50 - h, width: w - 1, height: h, fill: 'var(--c5)' }); if (i % every === 0) add('text', { x: i * w + .5, y: 62, 'font-size': 9, fill: 'var(--dim)' }, b.labels[i]); });
    return el('div', 'bars', svg, el('p', 'cap', `Highest: ${amount(hi, b.unit)}`));
  }
  function inspect() {
    box.replaceChildren(); box.scrollTop = 0;
    if (!pick) {
      head('Everything', D.title, D.intro);
      for (const l of [...D.layers].reverse()) section(l.name, ...split(D.nodes.filter(n => n.layer === l.id)));
      const alone = [...parts.values()].filter(n => !into.get(n.id).length && !out.get(n.id).length);
      if (alone.length) section(`${alone.length} with no link`, ...alone.map(n => partRow(n)));
      if (D.note) box.append(el('section', null, el('p', 'note', D.note)));
    } else if (pick.system) {
      const s = pick.system; head(s.group || 'System', s.name, s.summary);
      if (s.progress) section('How far it has got', el('div', 'stages', ...s.progress.map((v, i) => { const e = el('span', 's' + v, D.stages[i]); e.title = STAGE[v]; return e; })));
      for (const l of [...D.layers].reverse()) { const list = s.parts.filter(n => n.layer === l.id); if (list.length) section(`${l.name} · ${list.length}`, ...list.map(n => partRow(n))); }
      notes(s.notes);
    } else {
      const n = pick.part; head(D.layers[n.z].name, heading(n), n.value != null ? n.label : null);
      box.append(el('p', 'chips', chip(n), n.checked ? el('span', 'chip', D.checked) : null));
      if (n.detail) box.append(el('p', 'cap', n.detail));
      if (n.bars) section(n.bars.title, bars(n.bars));
      const how = l => l.how ? `${D.links[l.type].name}: ${l.how}` : D.links[l.type].name;
      if (into.get(n.id).length) section('Comes from', ...into.get(n.id).map(l => partRow(l.a, how(l))));
      if (out.get(n.id).length) section('Feeds', ...out.get(n.id).map(l => partRow(l.b, how(l))));
      notes(n.notes);
      if (n.systems.length) section('Belongs to', ...n.systems.map(s => button('part', () => select({ system: systems.get(s) }), el('b', null, systems.get(s).name))));
    }
  }

  // ---- title, totals and legend ----
  $('title').append(D.title, ...(D.subtitle ? [' ', el('span', null, D.subtitle)] : []));
  canvas.setAttribute('aria-label', `Sheets stacked in space, bottom to top: ${D.layers.map(l => l.name).join(', ')}. The lists beside it hold the same parts and links.`);
  const total = (n, s) => el('span', null, el('b', null, show(n)), ' ' + s);
  $('totals').append(...(systems.size ? [total(systems.size, 'systems')] : []), total(parts.size, 'parts'), total(links.length, 'links'));
  const swatch = paint => { const c = document.createElement('canvas'), k = devicePixelRatio || 1; c.width = 24 * k; c.height = 16 * k; c.style.cssText = 'width:24px;height:16px'; const x = c.getContext('2d'); x.scale(k, k); paint(x); return c; };
  const legend = (title, ...kids) => $('legend').append(el('div', null, el('h4', null, title), ...kids));
  for (const l of D.layers) {
    const used = Object.entries(D.kinds).filter(([k]) => D.nodes.some(n => n.layer === l.id && n.kind === k));
    if (used.length) legend(l.name, ...used.map(([, look]) => el('span', null, swatch(c => mark(c, { look }, 12, 8, 4.5)), look.name)));
  }
  if (D.edges.length) legend('Links', ...Object.values(D.links).map(look => el('span', null, swatch(c => { c.strokeStyle = INK[look.color]; c.lineWidth = 2; c.setLineDash(look.dash ? [5, 4] : []); c.beginPath(); c.moveTo(0, 8); c.lineTo(24, 8); c.stroke(); }), look.name)));
  legend('Reading it', ...(D.checked ? [el('span', null, swatch(c => { c.strokeStyle = INK.ink; c.strokeRect(6, 2, 12, 12); }), D.checked)] : []), el('span', null, 'Larger: more links'));
  $('legend').append(el('p', null, 'Press a mark or a system to follow its links. Drag turns the stack, the wheel or a pinch zooms, Shift or two fingers moves it.'));

  addEventListener('keydown', e => {
    if ($('stackview').hidden) return;
    if (e.key === 'Escape') return select(null);
    if (!['ArrowDown', 'ArrowUp'].includes(e.key) || !systems.size) return;
    const list = [...systems.values()], i = pick?.system ? pick.system.order : -1;
    select({ system: list[clamp(i + (e.key === 'ArrowDown' ? 1 : -1), 0, list.length - 1)] }); e.preventDefault();
  });
  select(D.start ? { system: systems.get(D.start) } : null);
}
