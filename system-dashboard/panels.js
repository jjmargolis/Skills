// The second page: SVG panels that open to the full window, where the wheel zooms and a drag moves.
{
  const D = JSON.parse(document.getElementById('data').textContent), root = document.getElementById('panelview'), views = document.getElementById('views');
  if (D.panels?.length) {
    views.hidden = false;
    views.onclick = e => {
      const page = e.target.dataset.page; if (!page) return;
      for (const b of views.children) b.setAttribute('aria-pressed', b.dataset.page === page);
      for (const m of document.querySelectorAll('main')) m.hidden = m.id !== page;
      document.getElementById('turns').hidden = page !== 'stackview';
    };
    let shut = null;                       // closes the open panel
    for (const p of D.panels) {
      const box = document.createElement('section'), bar = document.createElement('div'), h = document.createElement('h2'), keys = document.createElement('div');
      box.className = 'panel'; keys.className = 'keys'; h.textContent = p.title; bar.append(h, keys); box.append(bar);
      box.insertAdjacentHTML('beforeend', p.svg); root.append(box);
      const svg = box.querySelector('svg'), home = svg.getAttribute('viewBox');
      const key = (name, onclick) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.onclick = onclick; keys.append(b); return b; };
      const reset = key('Reset', () => svg.setAttribute('viewBox', home)); reset.hidden = true;
      const toggle = key('Expand', () => {
        const opening = !box.classList.contains('big'); shut?.(); if (!opening) return;
        box.classList.add('big'); toggle.textContent = 'Close'; reset.hidden = false;
        shut = () => { box.classList.remove('big'); toggle.textContent = 'Expand'; reset.hidden = true; svg.setAttribute('viewBox', home); shut = null; };
      });
      const at = e => new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()), view = () => svg.getAttribute('viewBox').split(/[\s,]+/).map(Number);
      const open = () => box.classList.contains('big');
      svg.addEventListener('wheel', e => {
        if (!open()) return; e.preventDefault();
        const [x, y, w, hh] = view(), c = at(e), full = +home.split(/[\s,]+/)[2], f = Math.min(Math.max(w * Math.exp(e.deltaY / 800), full / 8), full * 1.5) / w;
        svg.setAttribute('viewBox', [c.x - (c.x - x) * f, c.y - (c.y - y) * f, w * f, hh * f].join(' '));
      }, { passive: false });
      let from = null;
      svg.addEventListener('pointerdown', e => { if (open()) { from = at(e); svg.setPointerCapture(e.pointerId); } });
      svg.addEventListener('pointermove', e => { if (!from) return; const c = at(e), [x, y, w, hh] = view(); svg.setAttribute('viewBox', [x - c.x + from.x, y - c.y + from.y, w, hh].join(' ')); });
      svg.addEventListener('pointerup', () => { from = null; }); svg.addEventListener('pointercancel', () => { from = null; });
    }
    addEventListener('keydown', e => { if (e.key === 'Escape') shut?.(); });
  }
}
