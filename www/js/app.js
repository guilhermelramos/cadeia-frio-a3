/* Apresentação: navegação, interações de cada tela, demo ao vivo, demo guiada, modo vitrine, ajustes. */
(function(){
'use strict';
const F = window.Frio;
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => Array.from(r.querySelectorAll(s));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const H = h => h*3600;
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const icon = (id, cls='') => `<svg class="ic ${cls}"><use href="#i-${id}"/></svg>`;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* animação de 0→1 em `dur` ms; devolve função para cancelar */
function animate(dur, fn, done){
  if(reduced){ fn(1); done && done(); return () => {}; }
  let raf, t0 = performance.now(), stopped = false;
  const f = now => { if(stopped) return; const k = Math.min(1, (now - t0)/dur); fn(k); if(k < 1) raf = requestAnimationFrame(f); else done && done(); };
  raf = requestAnimationFrame(f);
  return () => { stopped = true; cancelAnimationFrame(raf); };
}
function countUps(root){
  $$('.num[data-count]', root).forEach(el => {
    const to = +el.dataset.count;
    animate(900, k => { el.textContent = Math.round(to*(1 - Math.pow(1-k, 3))); });
  });
}

/* ================= ajustes ================= */
const DEF = {theme:'auto', sound:true, vibe:true, wake:true, notes:false, kiosk:false};
const S = Object.assign({}, DEF);
try{ Object.assign(S, JSON.parse(localStorage.getItem('frio.settings') || '{}')); }catch(e){}
S.kiosk = false;                                  // vitrine sempre começa desligada
const save = () => { try{ localStorage.setItem('frio.settings', JSON.stringify(S)); }catch(e){} };

/* ================= navegação ================= */
const SOLO = document.documentElement.classList.contains('solo');   // ?demo: só a demonstração
const app = $('#app'), deck = $('#deck'), slides = $$('.slide').filter(s => !SOLO || s.id === 'demo'), N = slides.length;
const hooks = {};
let cur = -1;

slides.forEach((sl, i) => {
  const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', (i+1) + '. ' + sl.dataset.title);
  b.addEventListener('click', () => go(i)); $('#progress').append(b);
  const li = document.createElement('li'), ib = document.createElement('button'); ib.type = 'button';
  ib.innerHTML = '<i>' + (i+1) + '</i>'; ib.append(sl.dataset.title);
  ib.addEventListener('click', () => { $('#indexSheet').close(); go(i); });
  li.append(ib); $('#idxList').append(li);
});
const progBtns = $$('#progress button'), idxBtns = $$('#idxList button');

function idxOf(x){
  if(typeof x === 'number') return clamp(x, 0, N-1);
  if(x === 'next') return Math.min(N-1, cur+1);
  if(x === 'prev') return Math.max(0, cur-1);
  const i = slides.findIndex(s => s.id === x); return i < 0 ? 0 : i;
}
function go(x, instant){
  const i = idxOf(x);
  deck.scrollTo({left: i*deck.clientWidth, behavior: (instant || reduced) ? 'auto' : 'smooth'});
  if(instant || reduced) setActive(i);
}
let ticking = false;
deck.addEventListener('scroll', () => {
  if(ticking) return; ticking = true;
  requestAnimationFrame(() => { ticking = false; const i = Math.round(deck.scrollLeft / Math.max(1, deck.clientWidth)); if(i !== cur) setActive(i); });
}, {passive:true});

function setActive(i){
  if(i === cur || i < 0 || i >= N) return;
  const prev = cur; cur = i;
  if(prev >= 0){
    const ps = slides[prev]; ps.classList.remove('is-active');
    const h = hooks[ps.id]; h && h.leave && h.leave();
    if(ps.id !== 'demo') setTimeout(() => { if(slides[cur] !== ps) ps.scrollTop = 0; }, 700);
  }
  const sl = slides[i];
  sl.classList.add('is-active');
  if(!sl.dataset.seen){ sl.dataset.seen = '1'; setTimeout(() => sl.classList.add('seen'), 1500); }
  progBtns.forEach((b, k) => { b.classList.toggle('done', k < i); if(k === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
  idxBtns.forEach((b, k) => b.setAttribute('aria-current', k === i));
  $('#navTitle').textContent = sl.dataset.title; $('#navCount').textContent = (i+1) + '/' + N;
  $('#prev').disabled = i === 0;
  $('#next').setAttribute('aria-label', i === N-1 ? 'Voltar ao início' : 'Próxima tela');
  $('#next use').setAttribute('href', i === N-1 ? '#i-reset' : '#i-right');
  app.classList.toggle('on-dark', sl.classList.contains('dark'));
  app.classList.toggle('on-demo', sl.id === 'demo');
  if(!SOLO) try{ history.replaceState(null, '', '#' + sl.id); }catch(e){}
  kiosk.enter();
  const h = hooks[sl.id]; h && h.enter && h.enter();
}

$('#prev').addEventListener('click', () => go('prev'));
$('#next').addEventListener('click', () => go(cur === N-1 ? 0 : 'next'));
$('#goDemo').addEventListener('click', () => go('demo'));
$$('[data-go]').forEach(b => b.addEventListener('click', () => { const v = b.dataset.go; go(/^\d+$/.test(v) ? +v : v); }));
document.addEventListener('keydown', ev => {
  if(document.querySelector('dialog[open]') || /INPUT|TEXTAREA|SELECT/.test(ev.target.tagName)) return;
  if(ev.key === 'ArrowRight' || ev.key === 'PageDown'){ ev.preventDefault(); go(cur === N-1 ? 0 : 'next'); }
  if(ev.key === 'ArrowLeft' || ev.key === 'PageUp'){ ev.preventDefault(); go('prev'); }
});
let resizeT;
addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => { deck.scrollTo({left: cur*deck.clientWidth, behavior:'auto'}); }, 80); });

/* folhas (dialog) */
$$('dialog.sheet').forEach(d => d.addEventListener('click', ev => {
  if(ev.target.closest('[data-close]')) return d.close();
  const r = d.getBoundingClientRect();
  if(ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) d.close();
}));
$('#openIndex').addEventListener('click', () => $('#indexSheet').showModal());
$('#openSettings').addEventListener('click', () => { syncSettings(); $('#settingsSheet').showModal(); });

/* redesenho de gráficos quando o tamanho muda */
const redraw = new Map();
const ro = new ResizeObserver(es => es.forEach(e => { const f = redraw.get(e.target); f && f(); }));
const watch = (svg, fn) => { redraw.set(svg, fn); ro.observe(svg); };

/* ================= retorno: aviso, som, vibração, tela ligada ================= */
let toastT;
function toast(msg, lvl='info'){
  const el = $('#toast');
  el.innerHTML = icon({pred:'trend', crit:'alert', off:'off'}[lvl] || 'bell') + '<span></span>';
  el.lastChild.textContent = msg;
  el.className = 'toast show ' + lvl;
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 3800);
}
let actx = null;
const unlockAudio = () => {
  if(!actx){ try{ actx = new (window.AudioContext || window.webkitAudioContext)(); }catch(e){} }
  if(actx && actx.state === 'suspended') actx.resume().catch(() => {});
  wake();
};
['pointerdown','touchend','click'].forEach(t => document.addEventListener(t, unlockAudio, {capture:true, passive:true}));
function tone(freq, at, len){
  const o = actx.createOscillator(), g = actx.createGain(), c = actx.currentTime + at;
  o.frequency.value = freq; g.gain.setValueAtTime(.0001, c); g.gain.exponentialRampToValueAtTime(.2, c + .02); g.gain.exponentialRampToValueAtTime(.0001, c + len);
  o.connect(g).connect(actx.destination); o.start(c); o.stop(c + len + .05);
}
function beep(lvl){
  if(!S.sound || !actx || actx.state !== 'running') return;
  try{ if(lvl === 'crit'){ tone(880, 0, .35); tone(880, .45, .35); } else if(lvl === 'pred'){ tone(620, 0, .3); tone(780, .32, .3); } else tone(520, 0, .3); }catch(e){}
}
function buzz(lvl){
  if(!S.vibe || !navigator.vibrate || (navigator.userActivation && !navigator.userActivation.hasBeenActive)) return;
  try{ navigator.vibrate(lvl === 'crit' ? [90,60,90,60,90] : lvl === 'pred' ? [70,50,70] : 60); }catch(e){}
}
let wl = null;
async function wake(){
  if(!S.wake || wl || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
  try{ wl = await navigator.wakeLock.request('screen'); wl.addEventListener('release', () => { wl = null; }); }catch(e){ wl = null; }
}
function unwake(){ if(wl){ wl.release().catch(() => {}); wl = null; } }
document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'visible') wake(); });

/* ================= 1 · capa ================= */
{
  const rnd = Math.random, u = F.makeUnit(0, 0, H(1), rnd); let t = H(1), timer = null;
  const ring = $('#capaRing'), out = $('#capaTemp');
  const tick = () => {
    t += 15; F.stepUnit(u, t, 15, rnd); if(u.hist.length > 60) u.hist.splice(0, 30);
    out.textContent = F.fmt(u.T);
    const frac = clamp((u.T - (u.e.sp - 3))/((u.e.lim + 1) - (u.e.sp - 3)), 0, 1);
    ring.style.strokeDashoffset = (327*(1 - frac)).toFixed(1);
  };
  hooks.capa = { enter(){ tick(); if(!timer) timer = setInterval(tick, 1500); }, leave(){ clearInterval(timer); timer = null; } };
}

/* ================= 2 · uma noite na loja ================= */
const NIGHT = (() => {
  const tFail = H(26) + 600;                              // 02:10
  const r = F.runScenario({from:H(22), to:H(30), events:[{t:tFail, ev:'compressor'}]});
  r.tFail = tFail; r.tRonda = Math.ceil(tFail/F.RULES.ronda)*F.RULES.ronda;   // 04:00
  r.yr = F.yRange(r.hist.map(p => p.T), r.u.e.sp, r.u.e.lim);
  return r;
})();
{
  const svg = $('#nightChart'), R = NIGHT, lim = R.u.e.lim;
  let mode = 'ronda', c = R.from, geom = null, stop = () => {}, played = false;
  const rondas = []; for(let x = R.from; x <= R.to; x += F.RULES.ronda) rondas.push(x);

  $('#nsRonda').textContent = F.hhmm(R.tRonda);
  $('#nsRondaS').textContent = F.dur((R.tRonda - R.tFail)/60) + ' após a falha';
  $('#nsSys').textContent = F.hhmm(R.tPred);
  $('#nsSysS').textContent = F.dur((R.tPred - R.tFail)/60) + ' após a falha';

  function msg(){
    const T = R.at(c), sys = mode === 'sys';
    if(c < R.tFail) return ['ok', 'check', 'Tudo normal. Loja fechada, câmara entre 2 e 5 °C.'];
    if(!sys){
      if(c < R.tCrit) return ['warn', 'trend', F.hhmm(R.tFail) + ': o compressor parou. A temperatura sobe e ninguém percebe.'];
      if(c < R.tRonda) return ['bad', 'alert', 'Acima de ' + F.fmt(lim,0) + ' °C há ' + F.dur((c - R.tCrit)/60) + '. A próxima ronda é só às ' + F.hhmm(R.tRonda) + '.'];
      return ['bad', 'user', 'Ronda das ' + F.hhmm(R.tRonda) + ': problema descoberto ' + F.dur((R.tRonda - R.tCrit)/60) + ' depois de passar o limite, com a câmara a ' + F.fmt(R.at(R.tRonda)) + ' °C.'];
    }
    if(c < R.tPred) return ['warn', 'trend', 'O compressor parou. O sistema percebe a temperatura subindo rápido demais.'];
    if(c < R.tCrit) return ['warn', 'bell', 'Alerta preditivo às ' + F.hhmm(R.tPred) + ': o gerente é avisado ' + F.dur((R.tPred - R.tFail)/60) + ' após a falha, antes de passar ' + F.fmt(lim,0) + ' °C.'];
    return ['ok', 'bell', 'A equipe foi avisada às ' + F.hhmm(R.tPred) + ', ' + F.dur((R.tRonda - R.tPred)/60) + ' antes da ronda das ' + F.hhmm(R.tRonda) + '.'];
  }
  function draw(){
    const sys = mode === 'sys';
    const marks = [{t:R.tFail, k:'evt', T:R.at(R.tFail)}];
    const shades = [];
    if(sys){
      marks.push({t:R.tPred, k:'pred', T:R.at(R.tPred), label:'Alerta', lane:0});
      marks.push({t:R.tCrit, k:'crit', T:R.at(R.tCrit)});
      shades.push({a:R.tPred, b:Math.min(c, R.tRonda), cls:'warn', label:'tempo ganho'});
    } else {
      marks.push({t:R.tCrit, k:'crit', T:R.at(R.tCrit)});
      marks.push({t:R.tRonda, k:'find', T:R.at(R.tRonda), label:'Ronda descobre', lane:0});
      shades.push({a:R.tCrit, b:Math.min(c, R.tRonda), cls:'bad', label:'ninguém vê'});
    }
    geom = F.drawChart(svg, {
      x0:R.from, x1:R.to, pts:R.hist.filter(p => p.t <= c), sp:R.u.e.sp, lim, yr:R.yr, xStep:7200, lanes:1,
      rondas, rondaLabels:false, shades, marks:marks.filter(m => m.t <= c), now:true,
      cursor: c > R.from ? {t:c, T:R.at(c)} : null
    });
    $('#nrTime').textContent = F.hhmm(c);
    $('#nrTemp').textContent = F.fmt(R.at(c)) + ' °C';
    const [cls, ic, text] = msg(), ro = $('#nightReadout');
    ro.className = 'readout ' + cls;
    const m = $('#nrMsg'); m.innerHTML = icon(ic) + '<span></span>'; m.lastChild.textContent = text;
    $('.cmp.ronda').classList.toggle('on', !sys); $('.cmp.sys').classList.toggle('on', sys);
  }
  function play(){
    stop(); played = true;
    const a = R.from, b = R.tRonda + 1800;
    stop = animate(6500, k => { c = a + (b - a)*k; draw(); });
  }
  watch(svg, draw);
  F.attachCursor(svg, () => geom, t => { if(t == null) return; stop(); c = clamp(t, R.from, R.to); draw(); }, true);
  $$('#nightMode button').forEach(b => b.addEventListener('click', () => {
    mode = b.dataset.m; $$('#nightMode button').forEach(x => x.setAttribute('aria-pressed', x === b)); draw();
  }));
  $('#nightPlay').addEventListener('click', play);
  hooks.contexto = {
    enter(){ countUps($('#contexto')); draw(); if(!played) setTimeout(() => { if(slides[cur].id === 'contexto') play(); }, 900); },
    leave(){ stop(); }
  };
}

/* ================= 3 · objetivo ================= */
{
  const p = NIGHT.pred, n = $('#notif'), b = $('#notifAck');
  $('#notifMsg').textContent = 'Aquecimento fora do padrão: +' + F.fmt(p.sl, 2) + ' °C/min. Previsão de passar ' + F.fmt(NIGHT.u.e.lim, 0) + ' °C em ~' + F.fmt(p.eta, 0) + ' min.';
  const reset = () => { n.classList.remove('acked'); b.textContent = 'Reconhecer alerta'; };
  b.addEventListener('click', () => {
    if(n.classList.contains('acked')) return reset();
    n.classList.add('acked'); b.innerHTML = icon('check') + 'Reconhecido · equipe a caminho'; buzz('info');
  });
  hooks.objetivo = { enter: reset };
}

/* ================= 4 · empresa e processo ================= */
{
  const FLOW = {
    cd:      {t:'Centro de distribuição', tag:['Fora do piloto', true], p:'Mais de 70 mil m². Abastece as lojas diariamente.'},
    transp:  {t:'Transporte', tag:['Fora do piloto', true], p:'Leva os produtos refrigerados do centro de distribuição até as lojas.'},
    camara:  {t:'Câmara fria da loja', tag:['Monitorado pelo projeto'], p:'Estoque refrigerado da loja. Hoje é conferido nas rondas manuais.', ranges:[['2 a 5 °C','Carnes'],['−18 a −15 °C','Congelados']]},
    balcao:  {t:'Balcão de exposição', tag:['Monitorado pelo projeto'], p:'Onde o cliente pega o produto. Porta aberta e reposição mexem na temperatura.', ranges:[['3 a 7 °C','Frios e fiambreria'],['4 a 7 °C','Laticínios']]},
    cliente: {t:'Cliente', tag:['Resultado'], p:'Leva para casa um alimento que ficou dentro da faixa segura.'}
  };
  const det = $('#flowDetail');
  const show = k => {
    const f = FLOW[k];
    $$('#flow button').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === k));
    det.innerHTML = `<span class="tag ${f.tag[1] ? 'muted' : ''}">${esc(f.tag[0])}</span><b>${esc(f.t)}</b><p>${esc(f.p)}</p>` +
      (f.ranges ? '<div class="ranges">' + f.ranges.map(r => `<div><b>${r[0]}</b><span>${r[1]}</span></div>`).join('') + '</div><p class="src">Faixas usadas na simulação.</p>' : '');
  };
  $$('#flow button').forEach(b => b.addEventListener('click', () => show(b.dataset.f)));
  show('camara');
}

/* ================= 5 · do sensor ao alerta ================= */
{
  const items = $$('#pipe li'); let lit = 0, litT = null;
  items.forEach(li => li.querySelector('button').addEventListener('click', () => {
    const open = !li.classList.contains('open');
    li.classList.toggle('open', open); li.querySelector('button').setAttribute('aria-expanded', open);
  }));
  const cycle = () => { items.forEach((li, k) => li.classList.toggle('lit', k === lit)); lit = (lit + 1) % items.length; };

  const net = $('#net');
  $('#netToggle').addEventListener('change', e => net.classList.toggle('show', e.target.checked));

  const A = F.runScenario({from:H(2), to:H(3), events:[{t:H(2) + 300, ev:'ataque'}]});
  const ctrl = $('#atkCtrl'), sens = $('#atkSens'), sensS = $('#atkSensS'), msgEl = $('#atkMsg'), btn = $('#atkBtn');
  let stopAtk = () => {}, state = 'idle';
  ctrl.textContent = F.fmt(A.u.e.sp) + ' °C';
  const setMsg = (cls, ic, text) => { msgEl.hidden = false; msgEl.className = 'atk-msg ' + cls; msgEl.innerHTML = icon(ic) + '<span></span>'; msgEl.lastChild.textContent = text; };
  const resetAtk = () => {
    stopAtk(); state = 'idle'; sens.textContent = F.fmt(A.at(A.from)) + ' °C'; sensS.textContent = 'mede a câmara de verdade';
    sens.parentElement.classList.remove('hot'); msgEl.hidden = true; btn.disabled = false;
    btn.innerHTML = icon('shield') + 'Simular ataque';
  };
  btn.addEventListener('click', () => {
    if(state === 'done') return resetAtk();
    state = 'run'; btn.disabled = true;
    const a = A.from + 240, b = A.to;
    stopAtk = animate(7000, k => {
      const t = a + (b - a)*k, T = A.at(t);
      sens.textContent = F.fmt(T) + ' °C';
      sensS.textContent = F.hhmm(t) + (t >= A.from + 300 ? ' · subindo' : ' · normal');
      sens.parentElement.classList.toggle('hot', T >= A.u.e.lim);
      if(t >= A.tCrit) setMsg('bad', 'alert', 'Limite de ' + F.fmt(A.u.e.lim,0) + ' °C ultrapassado. A equipe já tinha sido avisada pelo sensor independente.');
      else if(t >= A.tPred) setMsg('', 'bell', 'Alerta preditivo: o controlador informa ' + F.fmt(A.u.e.sp) + ' °C, mas o sensor independente mede ' + F.fmt(A.at(A.tPred)) + ' °C e subindo.');
    }, () => { state = 'done'; btn.disabled = false; btn.innerHTML = icon('reset') + 'Repetir'; });
  });
  resetAtk();
  hooks.sensor = {
    enter(){ if(!reduced && !litT){ cycle(); litT = setInterval(cycle, 1100); } },
    leave(){ clearInterval(litT); litT = null; items.forEach(li => li.classList.remove('lit')); }
  };
}

/* ================= 6 · como o sistema prevê ================= */
{
  const SC = {
    degelo: {desc:'Quatro vezes por dia a câmara faz um degelo programado: a temperatura sobe um pouco e volta. É normal.',
             run:F.runScenario({from:H(8) + 2400, to:H(9) + 3000})},
    porta: {desc:'Depois da reposição, a porta da câmara fica aberta. O ar quente entra e a temperatura sobe rápido. A equipe fecha a porta às 10:30.',
            run:F.runScenario({from:H(10), to:H(11) + 300, events:[{t:H(10) + 600, ev:'porta'}, {t:H(10) + 1800, ev:'normal'}]}), evT:H(10) + 600, evL:'Porta aberta'},
    compressor: {desc:'O compressor para. Sem refrigeração, a temperatura sobe e não volta sozinha.',
                 run:F.runScenario({from:H(10), to:H(11), events:[{t:H(10) + 600, ev:'compressor'}]}), evT:H(10) + 600, evL:'Compressor para'}
  };
  for(const k in SC){ const r = SC[k].run; r.yr = F.yRange(r.hist.map(p => p.T), r.u.e.sp, r.u.e.lim); }
  const svg = $('#predChart'), res = $('#predResult');
  let sc = 'degelo', cut = 0, cursor = null, geom = null, stop = () => {};

  function draw(){
    const s = SC[sc], r = s.run, tc = r.from + (r.to - r.from)*cut;
    const marks = [];
    if(s.evT) marks.push({t:s.evT, k:'evt', T:r.at(s.evT), label:s.evL, lane:1});
    if(r.tPred) marks.push({t:r.tPred, k:'pred', T:r.pred.T, label:'Alerta', lane:0});
    if(r.tCrit) marks.push({t:r.tCrit, k:'crit', T:r.at(r.tCrit)});
    if(r.tRes) marks.push({t:r.tRes, k:'res', T:r.at(r.tRes)});
    const shades = F.defrostList(r.u, r.from, r.to).map(w => ({a:w.st, b:Math.min(w.en, tc), cls:'def', label:'degelo programado'}));
    const pts = r.hist.filter(p => p.t <= tc);
    geom = F.drawChart(svg, {
      x0:r.from, x1:r.to, pts, sp:r.u.e.sp, lim:r.u.e.lim, yr:r.yr, xStep:600, lanes:s.evT ? 2 : 0,
      shades, marks:marks.filter(m => m.t <= tc), now:cut < 1,
      proj: r.tPred && tc >= r.tPred ? {t:r.tPred, T:r.pred.T, sl:r.pred.sl} : null,
      cursor: cursor != null && cursor <= tc ? {t:cursor, T:r.at(cursor)} : null, bubble:true
    });
  }
  function result(){
    const r = SC[sc].run;
    if(!r.tPred){ res.className = 'result ok'; res.innerHTML = icon('check') + '<span>Sem alarme falso: o degelo é reconhecido como parte do padrão.</span>'; return; }
    let t = 'Alerta preditivo às ' + F.hhmm(r.tPred) + ', ' + F.fmt(r.lead, 0) + ' min antes de passar o limite.';
    if(r.tRes) t += ' Com a porta fechada, a temperatura voltou ao normal às ' + F.hhmm(r.tRes) + '.';
    res.className = 'result warn'; res.innerHTML = icon('bell') + '<span></span>'; res.lastChild.textContent = t;
  }
  function legend(){
    const r = SC[sc].run;
    $('#predLegend').innerHTML = '<span><i class="lk line"></i>Temperatura</span><span><i class="lk lim"></i>Limite</span>' +
      (r.u.e.defrost && F.defrostList(r.u, r.from, r.to).length ? '<span><i class="lk def"></i>Degelo programado</span>' : '') +
      (r.tPred ? '<span><i class="lk proj"></i>Tendência no alerta</span><span><i class="lk dot"></i>Alerta preditivo</span><span><i class="lk dot bad"></i>Passou do limite</span>' : '');
  }
  function play(){
    stop(); cursor = null; res.innerHTML = ''; res.className = 'result';
    stop = animate(4500, k => { cut = k; draw(); }, result);
  }
  function select(k){
    sc = k; $$('#predSc button').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === k));
    $('#predDesc').textContent = SC[k].desc; legend(); play();
  }
  watch(svg, draw);
  F.attachCursor(svg, () => geom, t => { cursor = t; draw(); });
  $$('#predSc button').forEach(b => b.addEventListener('click', () => select(b.dataset.s)));
  $('#predPlay').addEventListener('click', play);
  $('#predDesc').textContent = SC[sc].desc; legend(); cut = 1; result();
  hooks.previsao = { enter(){ play(); }, leave(){ stop(); cut = 1; } };
}

/* ================= 7 · demo ao vivo ================= */
const W = new F.World();
let speed = 15, spanSpeed = 15, selStore = 0, selEq = 0, demoTimer = null, demoCursor = null, demoGeom = null, lastTop = null;
const U = (si, ei) => W.unit(si, ei);
const ICONS = {ok:'check', warn:'trend', bad:'alert', off:'off', def:'snow'};

W.on('notify', (u, title, lvl) => { toast(title + ' · ' + u.s.short + ' · ' + u.e.short, lvl); beep(lvl); buzz(lvl); });

const storeBtns = F.STORES.map((s, i) => {
  const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<span></span><i class="dot"></i>';
  b.firstChild.textContent = s.short; b.title = s.name;
  b.addEventListener('click', () => { selStore = i; demoCursor = null; renderDemo(true); });
  $('#stores').append(b); return b;
});
const tileRefs = F.EQ.map((e, ei) => {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'tile';
  b.innerHTML = '<div class="tile-n"><b></b><small></small></div><div class="tile-v"><span></span><small> °C</small></div><span class="status"></span><svg class="spark" viewBox="0 0 100 30" preserveAspectRatio="none"><path/></svg>';
  b.querySelector('.tile-n b').textContent = e.short; b.querySelector('.tile-n small').textContent = e.type;
  b.addEventListener('click', () => { selEq = ei; demoCursor = null; renderDemo(true); });
  $('#tiles').append(b);
  return {b, v:b.querySelector('.tile-v span'), st:b.querySelector('.status'), path:b.querySelector('path')};
});
function statusHTML(cls, lab){ return icon(ICONS[cls]) + esc(lab); }

function drawDemo(){
  const u = U(selStore, selEq), span = spanSpeed >= 75 ? 7200 : 3600, x0 = W.t - span;
  const pts = u.hist.filter(p => p.t >= x0);
  const rondas = []; for(let x = Math.ceil(x0/F.RULES.ronda)*F.RULES.ronda; x <= W.t; x += F.RULES.ronda) rondas.push(x);
  const marks = u.marks.filter(m => m.t >= x0).map(m => m.k === 'pred'
    ? {t:m.t, k:'pred', T:m.T, label:'Alerta preditivo', lane:1}
    : {t:m.t, k:'crit', T:m.T, label:'Limite ultrapassado', lane:0});
  let cu = null;
  if(demoCursor != null && pts.length){ let best = pts[0]; for(const p of pts) if(Math.abs(p.t - demoCursor) < Math.abs(best.t - demoCursor)) best = p; cu = {t:best.t, T:best.T}; }
  demoGeom = F.drawChart($('#demoChart'), {
    x0, x1:W.t, pts, sp:u.e.sp, lim:u.e.lim, xStep:span > 3600 ? 1800 : 600, lanes:2,
    rondas, shades:(u.ev === 'normal' ? F.defrostList(u, x0, W.t) : []).map(w => ({a:w.st, b:Math.min(w.en, W.t), cls:'def'})),
    marks, now:u.ev !== 'offline', offline:u.ev === 'offline', cursor:cu, bubble:true
  });
}
function renderDemo(force){
  $('#clock').textContent = F.hhmm(W.t);
  $('#nextRonda').textContent = F.hhmm(Math.ceil((W.t + 1)/F.RULES.ronda)*F.RULES.ronda);
  storeBtns.forEach((b, i) => {
    b.setAttribute('aria-pressed', i === selStore);
    const lv = F.EQ.map((_, ei) => F.status(U(i, ei), W.t)[0]);
    b.querySelector('.dot').className = 'dot ' + (lv.includes('bad') ? 'bad' : lv.includes('warn') ? 'warn' : lv.includes('off') ? 'off' : '');
  });
  tileRefs.forEach((r, ei) => {
    const u = U(selStore, ei), [cls, lab] = F.status(u, W.t);
    r.b.className = 'tile s-' + cls + (ei === selEq ? ' sel' : '');
    r.b.setAttribute('aria-pressed', ei === selEq);
    r.b.setAttribute('aria-label', u.e.name + ': ' + (u.ev === 'offline' ? 'sem leitura' : F.fmt(u.T) + ' °C') + ', ' + lab);
    r.v.textContent = u.ev === 'offline' ? '—' : F.fmt(u.T);
    if(r.st.dataset.c !== cls){ r.st.dataset.c = cls; r.st.className = 'status st-' + cls; r.st.innerHTML = statusHTML(cls, lab); }
    r.path.setAttribute('d', F.sparkPath(u.hist, W.t, u.e.sp, u.e.lim));
  });
  const act = W.units.filter(x => x.alert).length;
  $('#kAct').textContent = act; $('#kActS').textContent = act ? 'aguardando a equipe' : 'tudo na faixa';
  $('#kLead').textContent = W.leads.length ? F.fmt(W.leads.reduce((a, b) => a + b, 0)/W.leads.length, 0) + ' min' : '—';
  $('#kTot').textContent = W.total;

  const u = U(selStore, selEq), [cls, lab] = F.status(u, W.t);
  $('#selName').textContent = u.e.name;
  $('#selWhere').textContent = u.s.name + ' · faixa ' + F.fmt(u.e.sp,0) + ' a ' + F.fmt(u.e.lim,0) + ' °C' +
    (u.ev === 'ataque' ? ' · controlador mostra ' + F.fmt(u.e.sp) + ' °C (falso)' : '') +
    (u.ev === 'porta' ? ' · porta aberta' : '');
  const st = $('#selStatus'); if(st.dataset.c !== cls + lab){ st.dataset.c = cls + lab; st.className = 'status st-' + cls; st.innerHTML = statusHTML(cls, lab); }
  $('#ackSel').hidden = !(u.alert && !u.alert.ack);
  drawDemo();

  if(W.feedDirty || force){
    W.feedDirty = false;
    const isNew = W.feed[0] && W.feed[0] !== lastTop; lastTop = W.feed[0] || null;
    const KI = {pred:'trend', crit:'alert', res:'check', off:'off', info:'list', ronda:'user'};
    $('#feed').innerHTML = W.feed.length ? W.feed.map((f, k) => {
      const showAck = f.u && f.u.alert && !f.u.alert.ack && ['pred','crit','off'].includes(f.kind);
      return `<li class="f-${f.kind}${k === 0 && isNew && !force ? ' new' : ''}"><time>${F.hhmm(f.t)}</time><div><span class="fk">${icon(KI[f.kind])}${F.KIND[f.kind]}</span><b>${esc(f.where)}</b><p>${esc(f.msg)}</p></div>` +
        (showAck ? `<button class="btn dark sm" type="button" data-u="${W.units.indexOf(f.u)}">${icon('check')}Reconhecer</button>` : '') + '</li>';
    }).join('') : '<li class="empty">Nenhum alerta ainda. Toque em <b>Demo guiada</b> ou escolha um equipamento e toque em <b>Simular evento</b>.</li>';
  }
}
function setSpeed(v){ speed = v; if(v > 0) spanSpeed = v; $$('#speed button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === v)); }
function demoTick(){ if(document.hidden || speed <= 0) return; W.step(speed, false); renderDemo(false); }
function ack(u){ if(W.ack(u)) renderDemo(true); }

$$('#speed button').forEach(b => b.addEventListener('click', () => { setSpeed(+b.dataset.v); demoCursor = null; renderDemo(true); }));
$('#ackSel').addEventListener('click', () => ack(U(selStore, selEq)));
$('#feed').addEventListener('click', ev => { const b = ev.target.closest('button[data-u]'); if(b) ack(W.units[+b.dataset.u]); });
$('#resetSim').addEventListener('click', resetDemo);
function resetDemo(){ tour.stop(); W.init(); setSpeed(15); selStore = 0; selEq = 0; demoCursor = null; lastTop = null; renderDemo(true); }

/* eventos */
const evBtns = F.EVENTS.map(ev => {
  const b = document.createElement('button'); b.type = 'button'; if(ev.fix) b.className = 'fix';
  b.innerHTML = `<span class="ev-ic">${icon(ev.icon)}</span><span><b>${esc(ev.label)}</b><small>${esc(ev.desc)}</small></span>`;
  b.addEventListener('click', () => {
    const u = U(selStore, selEq);
    if(W.setEvent(u, ev.k)) toast(ev.label + ' · ' + u.e.short, 'info');
    $('#eventSheet').close(); renderDemo(true);
  });
  $('#evList').append(b); return {b, k:ev.k};
});
$('#openEvents').addEventListener('click', () => {
  const u = U(selStore, selEq);
  $('#evWhere').textContent = u.s.name + ' · ' + u.e.name;
  evBtns.forEach(o => o.b.setAttribute('aria-pressed', o.k !== 'normal' && u.ev === o.k));
  $('#eventSheet').showModal();
});

watch($('#demoChart'), drawDemo);
F.attachCursor($('#demoChart'), () => demoGeom, t => { demoCursor = t; drawDemo(); });

hooks.demo = {
  enter(){ renderDemo(true); if(!demoTimer) demoTimer = setInterval(demoTick, 250); },
  leave(){ clearInterval(demoTimer); demoTimer = null; tour.stop(); }
};

/* ================= demo guiada ================= */
const tour = (() => {
  const coach = $('#coach'), txt = $('#coachText'), stepEl = $('#coachStep'), nextBtn = $('#coachNext');
  const u = () => U(0, 0);
  let i = -1, running = false, auto = false, autoT = null, last = null;
  const STEPS = [
    {txt:() => 'Madrugada, loja fechada. Os 4 equipamentos de São José dos Pinhais estão dentro da faixa.',
     enter(){ W.init(); lastTop = null; selStore = 0; selEq = 0; demoCursor = null; setSpeed(15); }, wait:'tap'},
    {txt:() => 'Agora o compressor da câmara de carnes para. Observe o gráfico.',
     enter(){ W.setEvent(u(), 'compressor'); setSpeed(15); }, until:f => f.kind === 'pred' && f.u === u()},
    {txt:() => { const m = u().marks.find(x => x.k === 'pred'); return 'Alerta preditivo às ' + F.hhmm(m.t) + '. A câmara ainda está a ' + F.fmt(m.T) + ' °C, abaixo de ' + F.fmt(u().e.lim,0) + ' °C, mas a tendência mostra que vai passar.'; },
     enter(){ setSpeed(0); }, wait:'tap'},
    {txt:() => 'Continuando para ver quando o limite é ultrapassado…',
     enter(){ setSpeed(15); }, until:f => f.kind === 'crit' && f.u === u()},
    {txt:() => { const a = u().alert; return 'Limite ultrapassado às ' + F.hhmm(a.tCrit) + '. O alerta preditivo tinha saído ' + F.fmt((a.tCrit - a.tPred)/60, 0) + ' min antes.'; },
     enter(){ setSpeed(0); }, wait:'tap'},
    {txt:() => 'E sem o sistema? Acelerando até a próxima ronda manual…',
     enter(){ setSpeed(75); }, until:f => f.kind === 'ronda' && f.u === u()},
    {txt:() => 'Ronda das ' + F.hhmm(last.t) + ': só agora alguém veria o problema, ' + F.dur((last.t - u().alert.tPred)/60) + ' depois do alerta preditivo.',
     enter(){ setSpeed(0); }, wait:'tap'},
    {txt:() => 'Com o alerta, o gerente reconhece e a equipe conserta o compressor.',
     enter(){ W.ack(u()); W.setEvent(u(), 'normal'); setSpeed(75); }, until:f => f.kind === 'res' && f.u === u()},
    {txt:() => 'Temperatura de volta ao normal. Fim da demo guiada. Experimente outros eventos em “Simular evento”.',
     enter(){ setSpeed(15); }, wait:'tap', last:true}
  ];
  function show(k){
    i = k; const s = STEPS[k];
    s.enter(); renderDemo(true);
    stepEl.textContent = 'DEMO GUIADA · ' + (k+1) + '/' + STEPS.length;
    txt.textContent = s.txt();
    coach.dataset.wait = s.until ? 'auto' : 'tap';
    nextBtn.textContent = s.last ? 'Concluir' : 'Continuar';
    clearTimeout(autoT);
    if(auto && !s.until) autoT = setTimeout(autoNext, s.last ? 5000 : 6500);
  }
  function autoNext(){
    if(!running) return;
    if(kiosk.paused()){ autoT = setTimeout(autoNext, 2000); return; }
    next();
  }
  function next(){ if(!running) return; if(i >= STEPS.length - 1) return finish(); show(i + 1); }
  function start(isAuto){
    running = true; auto = !!isAuto; coach.hidden = false; tour.finishedAt = 0;
    const panel = $('#panel'); panel.style.scrollMarginTop = 'calc(env(safe-area-inset-top,0px) + 84px)';
    panel.scrollIntoView({block:'start', behavior: reduced ? 'auto' : 'smooth'});
    show(0);
  }
  function finish(){ stop(); tour.finishedAt = Date.now(); }
  function stop(){
    if(!running) return;
    running = false; clearTimeout(autoT); coach.hidden = true;
    if(speed === 0) setSpeed(15);
  }
  W.on('log', f => {
    if(!running) return; const s = STEPS[i];
    if(s && s.until && s.until(f)){ last = f; setTimeout(() => { if(running && STEPS[i] === s) next(); }, 0); }
  });
  nextBtn.addEventListener('click', next);
  $('#coachClose').addEventListener('click', stop);
  return { start, stop, get running(){ return running; }, finishedAt:0 };
})();
$('#tourBtn').addEventListener('click', () => tour.start(false));
$('#soloStart').addEventListener('click', () => tour.start(false));
if(SOLO){ $('#stT').textContent = 'Ajustes'; $('#openSettings').setAttribute('aria-label', 'Ajustes'); }
$('#setReset').addEventListener('click', () => { resetDemo(); $('#settingsSheet').close(); toast('Demonstração reiniciada', 'info'); });

/* ================= 8 · piloto ================= */
{
  const weeks = $('#weeks');
  for(let k = 1; k <= 13; k++){ const i = document.createElement('i'); i.textContent = k; weeks.append(i); }
  const cells = $$('#weeks i'); let wt = [];
  const brl = v => 'R$ ' + Math.round(v).toLocaleString('pt-BR');
  const loss = $('#cLoss'), red = $('#cRed');
  function calc(){
    const L = +loss.value, r = +red.value/100;
    const month = L*r*3, pilot = month*(91/30.4375), pay = 4500/month;
    $('#cLossO').textContent = brl(L); $('#cRedO').textContent = Math.round(r*100) + '%';
    const max = Math.max(4500, pilot), w = v => (v/max*68).toFixed(1) + '%';
    $('#cBars').innerHTML =
      `<div class="bar-row"><span>Custo dos sensores</span><div class="bar-track"><div class="bar-fill cost" style="width:${w(4500)}"></div><span class="bar-val" style="left:${w(4500)}">${brl(4500)}</span></div></div>` +
      `<div class="bar-row"><span>Economia em 13 semanas</span><div class="bar-track"><div class="bar-fill save" style="width:${w(pilot)}"></div><span class="bar-val" style="left:${w(pilot)}">${brl(pilot)}</span></div></div>`;
    const payTxt = pay < 1 ? 'menos de 1 mês' : pay > 24 ? 'mais de 2 anos' : '~' + F.fmt(pay, 1) + ' meses';
    $('#cRes').innerHTML = `Nas 13 semanas, as 3 lojas economizariam <b>${brl(pilot)}</b> (${brl(month)} por mês). Os sensores se pagariam em <b>${payTxt}</b>.`;
  }
  loss.addEventListener('input', calc); red.addEventListener('input', calc); calc();
  hooks.piloto = {
    enter(){
      countUps($('#piloto')); wt.forEach(clearTimeout); wt = [];
      cells.forEach(c => c.classList.toggle('on', reduced));
      if(!reduced) cells.forEach((c, k) => wt.push(setTimeout(() => c.classList.add('on'), 900 + k*110)));
    },
    leave(){ wt.forEach(clearTimeout); }
  };
}

/* ================= modo vitrine ================= */
const kiosk = (() => {
  let enteredAt = Date.now(), idleUntil = 0, bottomSince = 0, timer = null;
  const paused = () => Date.now() < idleUntil || !!document.querySelector('dialog[open]');
  function tick(){
    if(!S.kiosk || paused()) return;
    const sl = slides[cur], now = Date.now();
    if(sl.id === 'demo'){
      if(!tour.running){
        if(tour.finishedAt){ if(now - tour.finishedAt > 5000){ tour.finishedAt = 0; go(cur + 1); } }
        else tour.start(true);
      }
      return;
    }
    const atBottom = sl.scrollTop + sl.clientHeight >= sl.scrollHeight - 4;
    if(now - enteredAt > 3000 && !atBottom){ sl.scrollBy({top:90, behavior: reduced ? 'auto' : 'smooth'}); bottomSince = 0; return; }
    if(atBottom && !bottomSince) bottomSince = now;
    const dwell = sl.id === 'capa' ? 7000 : 9000;
    if(now - enteredAt > dwell && now - bottomSince > 3500) go(cur >= N - 1 ? 0 : cur + 1);
  }
  document.addEventListener('pointerdown', () => { if(S.kiosk) idleUntil = Date.now() + 60000; }, {capture:true, passive:true});
  return {
    paused,
    enter(){ enteredAt = Date.now(); bottomSince = 0; },
    set(on){ clearInterval(timer); timer = null; if(on){ idleUntil = Date.now() + 2500; timer = setInterval(tick, 1000); } else tour.stop(); }
  };
})();

/* ================= ajustes (tela) ================= */
function applyTheme(){ if(S.theme === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = S.theme; }
function applyNotes(){ app.classList.toggle('show-notes', !!S.notes); }
function syncSettings(){
  $$('#setTheme button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === S.theme));
  $('#setSound').checked = S.sound; $('#setVibe').checked = S.vibe; $('#setWake').checked = S.wake;
  $('#setNotes').checked = S.notes; $('#setKiosk').checked = S.kiosk;
  $('#vibNote').textContent = navigator.vibrate ? 'Funciona no Android.' : 'Este aparelho não permite vibração pelo navegador.';
  $('#wakeNote').textContent = 'wakeLock' in navigator ? (wl ? 'Ativo: a tela não vai apagar.' : 'Evita que a tela apague durante a apresentação.') : 'Este navegador não permite; aumente o tempo de bloqueio nos ajustes do celular.';
}
$$('#setTheme button').forEach(b => b.addEventListener('click', () => { S.theme = b.dataset.v; save(); applyTheme(); syncSettings(); }));
$('#setSound').addEventListener('change', e => { S.sound = e.target.checked; save(); if(S.sound){ unlockAudio(); setTimeout(() => beep('pred'), 50); } });
$('#setVibe').addEventListener('change', e => { S.vibe = e.target.checked; save(); buzz('info'); });
$('#setWake').addEventListener('change', e => { S.wake = e.target.checked; save(); if(S.wake) wake().then(syncSettings); else { unwake(); syncSettings(); } });
$('#setNotes').addEventListener('change', e => { S.notes = e.target.checked; save(); applyNotes(); });
$('#setKiosk').addEventListener('change', e => {
  S.kiosk = e.target.checked; kiosk.set(S.kiosk);
  if(S.kiosk){ $('#settingsSheet').close(); toast('Modo vitrine ligado. Um toque pausa por 60 s.', 'info'); }
});

/* instalação (PWA) */
let installEvt = null;
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
if(standalone) $('#installText').textContent = 'App instalado. Funciona sem internet.';
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('#installBtn').hidden = false; });
$('#installBtn').addEventListener('click', async () => {
  if(!installEvt) return; installEvt.prompt();
  try{ await installEvt.userChoice; }catch(e){}
  installEvt = null; $('#installBtn').hidden = true;
});
if('serviceWorker' in navigator && /^https?:$/.test(location.protocol)){
  // versão nova publicada: recarrega uma vez logo ao abrir, para não precisar abrir duas vezes
  const hadCtrl = !!navigator.serviceWorker.controller, t0 = Date.now();
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if(!hadCtrl || Date.now() - t0 > 15000 || sessionStorage.getItem('frio.reloaded')) return;
    sessionStorage.setItem('frio.reloaded', '1'); location.reload();
  });
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

/* ================= início ================= */
applyTheme(); applyNotes();
const startIdx = Math.max(0, slides.findIndex(s => '#' + s.id === location.hash));
requestAnimationFrame(() => { deck.scrollTo({left: startIdx*deck.clientWidth, behavior:'auto'}); setActive(startIdx); });
})();
