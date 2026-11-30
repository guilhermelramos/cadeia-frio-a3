/* Gráfico de temperatura em SVG, compartilhado por todas as telas.
   Linha 2 px, grade em linha fina, zona de risco acima do limite, marcações de alerta
   com texto na cor do texto (a cor fica no marcador), cursor com leitura ao tocar. */
(function(){
'use strict';
const F = window.Frio;
const n1 = v => Math.round(v*10)/10;
const LANE = 21;   // altura de cada faixa de rótulos acima do gráfico

F.yRange = (vals, sp, lim) => {
  let lo = Math.min(sp - 2, ...vals), hi = Math.max(lim + 2, ...vals);
  const pad = (hi - lo)*.08; return [lo - pad, hi + pad];
};

F.drawChart = function(svg, o){
  const W = svg.clientWidth, H = svg.clientHeight; if(!W || !H) return null;
  const x0 = o.x0, x1 = o.x1, span = x1 - x0, pts = o.pts || [];
  const [lo, hi] = o.yr || F.yRange(pts.map(p => p.T), o.sp, o.lim);
  const lanes = o.lanes || 0;
  const L = 34, R = 10, T = 10 + lanes*LANE, B = 22, iw = Math.max(10, W-L-R), ih = Math.max(10, H-T-B);
  const X = x => n1(L + (x - x0)/span*iw), Y = v => n1(T + (hi - v)/(hi - lo)*ih);
  const clampX = x => Math.min(x1, Math.max(x0, x));
  let s = '';

  /* zona de risco acima do limite */
  const yl = Math.max(T, Math.min(T+ih, Y(o.lim)));
  if(yl > T) s += `<rect class="zone" x="${L}" y="${T}" width="${iw}" height="${n1(yl-T)}"/>`;

  /* faixas sombreadas (degelo, janela sem ninguém ver...) */
  for(const sh of o.shades || []){
    const a = clampX(sh.a), b = clampX(sh.b); if(b <= a) continue;
    s += `<rect class="shade ${sh.cls}" x="${X(a)}" y="${T}" width="${n1(X(b)-X(a))}" height="${ih}"/>`;
    if(sh.label && X(b)-X(a) > 46) s += `<text class="shade-t lbl" x="${n1((X(a)+X(b))/2)}" y="${T+ih-8}" text-anchor="middle">${sh.label}</text>`;
  }

  /* grade Y */
  const range = hi - lo, stepY = range > 40 ? 10 : range > 18 ? 5 : range > 8 ? 2 : 1;
  for(let v = Math.ceil(lo/stepY)*stepY; v <= hi; v += stepY){
    s += `<line class="grid" x1="${L}" x2="${L+iw}" y1="${Y(v)}" y2="${Y(v)}"/><text class="ax" x="${L-6}" y="${Y(v)+4}" text-anchor="end">${F.fmt(v,0)}</text>`;
  }
  /* rótulos X (sem colidir) */
  let lastX = -99;
  for(let x = Math.ceil(x0/o.xStep)*o.xStep; x <= x1; x += o.xStep){
    const px = X(x); if(px - lastX < 44 || px < L+14 || px > L+iw-14) continue; lastX = px;
    s += `<text class="ax" x="${px}" y="${H-6}" text-anchor="middle">${F.hhmm(x)}</text>`;
  }
  /* rondas manuais */
  for(const r of o.rondas || []){
    if(r < x0 || r > x1) continue;
    s += `<line class="ronda" x1="${X(r)}" x2="${X(r)}" y1="${T}" y2="${T+ih}"/>`;
    if(o.rondaLabels !== false) s += `<text class="ax" x="${X(r)+4}" y="${T+ih-6}">Ronda</text>`;
  }
  /* limite */
  s += `<line class="lim" x1="${L}" x2="${L+iw}" y1="${Y(o.lim)}" y2="${Y(o.lim)}"/>`;
  s += `<text class="lim-t lbl" x="${L+iw-2}" y="${Y(o.lim)-6}" text-anchor="end">Limite ${F.fmt(o.lim,0)} °C</text>`;

  /* curva (quebra onde faltam dados) */
  if(pts.length > 1){
    let d = '', prev = null;
    for(const p of pts){ d += (prev && p.t - prev.t <= 120 ? 'L' : 'M') + X(p.t) + ' ' + Y(p.T); prev = p; }
    s += `<path class="curve" d="${d}"/>`;
  }

  /* tendência projetada no momento do alerta */
  if(o.proj){
    const p = o.proj, tEnd = p.t + Math.max(0, (o.lim - p.T)/p.sl)*60;
    const te = Math.min(x1, tEnd), Te = p.T + p.sl*(te - p.t)/60;
    s += `<line class="proj" x1="${X(p.t)}" y1="${Y(p.T)}" x2="${X(te)}" y2="${Y(Te)}"/>`;
    if(tEnd <= x1) s += `<circle class="proj-end" cx="${X(tEnd)}" cy="${Y(o.lim)}" r="5"/>`;
  }

  /* marcações (alerta, limite, falha, ronda que descobre) */
  for(const m of o.marks || []){
    if(m.t < x0 || m.t > x1) continue;
    const x = X(m.t), cls = 'mk-' + m.k;
    s += `<line class="mk ${cls}" x1="${x}" x2="${x}" y1="${m.label ? T - LANE*(m.lane||0) - 4 : T}" y2="${T+ih}"/>`;
    if(m.T != null) s += `<circle class="mk-dot ${cls}" cx="${x}" cy="${Y(m.T)}" r="5"/>`;
    if(m.label){
      const ly = T - LANE*(m.lane||0) - 9, right = x > L + iw*.62;
      s += `<circle class="mk-dot ${cls}" cx="${x}" cy="${ly}" r="4.5"/>`;
      s += `<text class="mk-t lbl" x="${right ? x-13 : x+13}" y="${ly+4}" text-anchor="${right ? 'end' : 'start'}">${m.label}</text>`;
    }
  }

  /* ponto atual */
  const last = pts[pts.length-1];
  if(o.now && last) s += `<circle class="now" cx="${X(last.t)}" cy="${Y(last.T)}" r="5.5"/>`;
  if(o.offline) s += `<text class="mk-t lbl" x="${L+iw-2}" y="${T+16}" text-anchor="end">Sem dados do sensor</text>`;

  /* cursor (toque) */
  if(o.cursor && o.cursor.t >= x0 && o.cursor.t <= x1){
    const c = o.cursor, cx = X(c.t);
    s += `<line class="cur" x1="${cx}" x2="${cx}" y1="${T}" y2="${T+ih}"/>`;
    if(Number.isFinite(c.T)){
      s += `<circle class="cur-dot" cx="${cx}" cy="${Y(c.T)}" r="6"/>`;
      if(o.bubble){
        const txt = F.fmt(c.T) + ' °C', sub = F.hhmm(c.t), bw = 78, bx = Math.min(L+iw-bw, Math.max(L, cx - bw/2)), by = T + 4;
        s += `<g class="bub"><rect x="${n1(bx)}" y="${by}" width="${bw}" height="38" rx="8"/><text class="bub-v" x="${n1(bx+bw/2)}" y="${by+17}" text-anchor="middle">${txt}</text><text class="bub-s" x="${n1(bx+bw/2)}" y="${by+31}" text-anchor="middle">${sub}</text></g>`;
      }
    }
  }
  svg.innerHTML = s;

  /* fundo atrás de cada rótulo. É um retângulo, e não um contorno no texto, porque o
     "tema escuro para sites" de alguns celulares inverte as cores à força: o texto
     clareava e o contorno continuava branco, e o rótulo sumia. Cinza escuro com letra
     branca não tem o que inverter, então fica igual em qualquer tema. */
  for(const t of svg.querySelectorAll('text.lbl')){
    let b; try{ b = t.getBBox(); }catch(e){ continue; }
    if(!b || !b.width) continue;
    const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    r.setAttribute('class', 'lbl-bg'); r.setAttribute('rx', 5);
    r.setAttribute('x', n1(b.x - 5)); r.setAttribute('y', n1(b.y - 1.5));
    r.setAttribute('width', n1(b.width + 10)); r.setAttribute('height', n1(b.height + 3));
    t.before(r);
    /* rótulos de faixa e de marcação ficam por cima das linhas (só o cursor fica acima deles) */
    if(!t.classList.contains('lim-t')){ const top = svg.querySelector('.cur'); svg.insertBefore(r, top); svg.insertBefore(t, top); }
  }
  return {X, Y, L, T, iw, ih, inv: px => x0 + (px - L)/iw*span};
};

/* minigráfico dos cartões */
F.sparkPath = (hist, t, sp, lim, win = 1800) => {
  const h = hist.filter(p => p.t >= t - win); if(h.length < 2) return '';
  const lo = Math.min(sp - 2, ...h.map(p => p.T)), hi = Math.max(lim + 1, ...h.map(p => p.T));
  return h.map((p,i) => (i ? 'L' : 'M') + ((p.t - (t - win))/win*100).toFixed(1) + ' ' + (28 - (p.T - lo)/(hi - lo)*26).toFixed(1)).join('');
};

/* liga o cursor de toque a um gráfico. onMove(t | null) */
F.attachCursor = (svg, getGeom, onMove, keepOnUp) => {
  let active = false;
  const at = ev => { const g = getGeom(); if(!g) return null; const r = svg.getBoundingClientRect(); return g.inv(ev.clientX - r.left); };
  svg.addEventListener('pointerdown', ev => { active = true; try{ svg.setPointerCapture(ev.pointerId); }catch(e){} onMove(at(ev)); });
  svg.addEventListener('pointermove', ev => { if(active || ev.pointerType === 'mouse') onMove(at(ev)); });
  const end = () => { active = false; if(!keepOnUp) onMove(null); };
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  svg.addEventListener('pointerleave', ev => { if(ev.pointerType === 'mouse' && !keepOnUp) onMove(null); });
};
})();
