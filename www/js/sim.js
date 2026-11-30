/* Motor de simulação da cadeia de frio.
   Uma única fonte de verdade: a história ("uma noite na loja"), a explicação da
   previsão, o ataque e a demo ao vivo usam as mesmas funções, então os números batem. */
(function(){
'use strict';
const F = window.Frio = window.Frio || {};

F.STORES = [
  {name:'São José dos Pinhais', short:'S. J. dos Pinhais'},
  {name:'Curitiba · Loja A', short:'Curitiba A'},
  {name:'Curitiba · Loja B', short:'Curitiba B'}
];
F.EQ = [
  {k:'carnes', name:'Câmara fria · Carnes',         short:'Carnes',     type:'Câmara fria', sp:2,   lim:5,   defrost:true},
  {k:'cong',   name:'Câmara · Congelados',          short:'Congelados', type:'Câmara',      sp:-18, lim:-15, defrost:false},
  {k:'frios',  name:'Balcão · Frios e fiambreria',  short:'Frios',      type:'Balcão',      sp:3,   lim:7,   defrost:true},
  {k:'lat',    name:'Balcão · Laticínios',          short:'Laticínios', type:'Balcão',      sp:4,   lim:7,   defrost:false}
];
F.EVENTS = [
  {k:'porta',      label:'Porta aberta após reposição', desc:'A porta fica aberta e o ar quente entra.', icon:'door'},
  {k:'degelo',     label:'Degelo desregulado',          desc:'O degelo dura demais e esquenta o equipamento.', icon:'drop'},
  {k:'compressor', label:'Compressor parou',            desc:'A refrigeração para por completo.', icon:'power'},
  {k:'ataque',     label:'Ataque ao controlador',       desc:'O controlador mostra um valor falso; o sensor independente mede o real.', icon:'shield'},
  {k:'offline',    label:'Sensor sem sinal',            desc:'O sensor para de enviar dados.', icon:'off'},
  {k:'normal',     label:'Equipe corrigiu',             desc:'O equipamento volta a operar normalmente.', icon:'check', fix:true}
];
F.KIND = {pred:'Alerta preditivo', crit:'Crítico', res:'Resolvido', off:'Sem sinal', info:'Registro', ronda:'Ronda manual'};
/* parâmetros da regra (mostrados na tela "Como o sistema prevê") */
F.RULES = {dt:15, window:300, slope:0.06, dev:0.8, ronda:7200, offline:180, defrostLen:1200, defrostHold:900};
F.START = 2*3600 + 40*60;               // demo começa às 02:40

/* ---------- formatação ---------- */
F.fmt = (v, d=1) => { const r = Math.abs(v) < 0.5*Math.pow(10,-d) ? 0 : v; return r.toFixed(d).replace('.',',').replace('-','−'); };
F.hhmm = x => { const m = Math.floor((((x%86400)+86400)%86400)/60); return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0'); };
F.dur = min => { const r = Math.max(0, Math.round(min)); if(r < 60) return r + ' min'; return Math.floor(r/60) + 'h' + String(r%60).padStart(2,'0'); };
F.mulberry32 = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* ---------- física e regra ---------- */
F.makeUnit = (si, ei, t, rnd) => {
  const e = F.EQ[ei];
  return {si, ei, s:F.STORES[si], e, T:e.sp + (rnd()-.5)*.4, hist:[], marks:[], ev:'normal', alert:null, lastData:t, hum:82 + rnd()*6, sl:0};
};

/* janela de degelo programado (padrão aprendido): 4 por dia, 20 min */
F.defrostWin = (u, x) => {
  if(!u.e.defrost) return null;
  const off = u.si*25 + (u.e.k==='frios' ? 10 : 0);
  for(const d of [-1,0]){
    const day = (Math.floor(x/86400)+d)*86400;
    for(const h of [3,9,15,21]){ const st = day + h*3600 + off*60; if(x >= st && x < st + F.RULES.defrostLen) return {st, en:st + F.RULES.defrostLen}; }
  }
  return null;
};
/* lista de janelas de degelo dentro de [a,b] (para sombrear o gráfico) */
F.defrostList = (u, a, b) => {
  const out = []; if(!u.e.defrost) return out;
  const off = u.si*25 + (u.e.k==='frios' ? 10 : 0);
  for(let d = Math.floor(a/86400)-1; d <= Math.floor(b/86400); d++){
    for(const h of [3,9,15,21]){ const st = d*86400 + h*3600 + off*60, en = st + F.RULES.defrostLen; if(en > a && st < b) out.push({st, en}); }
  }
  return out;
};

/* para onde a temperatura tende e com que constante de tempo (min) */
function target(u, t){
  const e = u.e;
  switch(u.ev){
    case 'porta':      return [e.sp + (e.k==='cong' ? 14 : 10), 14];
    case 'degelo':     return [e.sp + 12, 35];
    case 'compressor': return [22, e.k==='cong' ? 110 : 60];
    case 'ataque':     return [50, 40];
    default:           return F.defrostWin(u, t) ? [e.sp + 3, 7] : [e.sp, 10];
  }
}
/* inclinação (°C/min) por mínimos quadrados nos últimos 5 min */
function slope(u, t){
  const h = u.hist, from = t - F.RULES.window; let n=0, sx=0, sy=0, sxx=0, sxy=0;
  for(let i = h.length-1; i >= 0 && h[i].t >= from; i--){ const x = (h[i].t - t)/60, y = h[i].T; n++; sx+=x; sy+=y; sxx+=x*x; sxy+=x*y; }
  if(n < 3) return 0; const d = n*sxx - sx*sx; return d ? (n*sxy - sx*sy)/d : 0;
}
F.stepUnit = (u, t, dt, rnd) => {
  const [tg, tau] = target(u, t);
  u.T = tg + (u.T - tg)*Math.exp(-dt/60/tau) + (rnd()-.5)*0.08*Math.sqrt(dt/15);
  u.hum = Math.min(98, Math.max(60, u.hum + (rnd()-.5)*.6 + (85-u.hum)*.05 + (u.ev==='porta' ? 0.8 : 0)));
  if(u.ev !== 'offline'){ u.hist.push({t, T:u.T}); u.lastData = t; }
  u.sl = slope(u, t);
};

const atk = u => u.ev==='ataque' ? ' Controlador informa '+F.fmt(u.e.sp)+' °C, mas o sensor independente mede '+F.fmt(u.T)+' °C.' : '';

/* detecção: ctx recebe count(), lead(min), log(kind,u,msg), notify(u,título,nível) */
F.detect = (u, t, ctx) => {
  const e = u.e, a = u.alert, R = F.RULES;
  if(u.ev === 'offline'){
    if(!a && t - u.lastData >= R.offline){
      u.alert = {lvl:'off', t0:t, ack:false, tPred:null}; ctx.count();
      ctx.log('off', u, 'Sensor sem comunicação há 3 min. Verificar alimentação e rede do sensor.');
      ctx.notify(u, 'Sensor sem sinal', 'off');
    }
    return;
  }
  if(a && a.lvl === 'off'){ ctx.log('res', u, 'Sensor voltou a enviar dados.'); u.alert = null; return; }
  const dev = u.T - e.sp, sl = u.sl, supp = F.defrostWin(u, t) || F.defrostWin(u, t - R.defrostHold);
  if(u.T >= e.lim){
    if(!a || a.lvl !== 'crit'){
      const na = a || {t0:t, ack:false, tPred:null}; na.lvl = 'crit'; na.tCrit = t; u.alert = na; if(!a) ctx.count();
      u.marks.push({t, k:'crit', T:u.T});
      let m = 'Limite de '+F.fmt(e.lim,0)+' °C ultrapassado ('+F.fmt(u.T)+' °C).';
      if(na.tPred != null){ const L = (t - na.tPred)/60; ctx.lead(L, u); m += ' O alerta preditivo saiu '+F.fmt(L,0)+' min antes.'; }
      ctx.log('crit', u, m + atk(u));
      ctx.notify(u, 'Temperatura acima do limite', 'crit');
    }
    return;
  }
  if(!a && !supp && sl > R.slope && dev > R.dev){
    const eta = Math.max(1, (e.lim - u.T)/sl);
    u.alert = {lvl:'pred', t0:t, tPred:t, ack:false, eta}; ctx.count();
    u.marks.push({t, k:'pred', T:u.T, sl, eta});
    ctx.log('pred', u, 'Aquecimento fora do padrão: +'+F.fmt(sl,2)+' °C/min. Previsão de passar '+F.fmt(e.lim,0)+' °C em ~'+F.fmt(eta,0)+' min.' + atk(u));
    ctx.notify(u, 'Alerta preditivo', 'pred');
    return;
  }
  if(a && u.ev === 'normal' && dev <= 1 && sl < 0.03){
    ctx.log('res', u, 'Temperatura normalizada ('+F.fmt(u.T)+' °C). Ocorrência encerrada.'); u.alert = null;
  }
};

F.status = (u, t) => {
  if(u.alert){
    if(u.alert.lvl === 'crit') return ['bad', 'Acima do limite', 'alert'];
    if(u.alert.lvl === 'pred') return ['warn', 'Tendência de alta', 'trend'];
    return ['off', 'Sem sinal', 'off'];
  }
  if(u.ev === 'offline') return ['off', 'Sem sinal', 'off'];
  if(F.defrostWin(u, t)) return ['def', 'Degelo programado', 'snow'];
  return ['ok', 'Normal', 'check'];
};

/* ---------- cenário determinístico (história e explicações) ---------- */
F.runScenario = ({si=0, ei=0, from, to, events=[], seed=7, dt=F.RULES.dt, warm=3600}) => {
  const rnd = F.mulberry32(seed);
  let t = from - warm;
  const u = F.makeUnit(si, ei, t, rnd);
  const logs = [], res = {u, from, to, logs, lead:null};
  const ctx = { count(){}, lead(L){ res.lead = L; }, log(kind, uu, msg){ logs.push({t, kind, msg}); }, notify(){} };
  const evs = events.slice().sort((a,b)=>a.t-b.t); let k = 0;
  while(t < to){
    while(k < evs.length && evs[k].t <= t){ u.ev = evs[k].ev; k++; }
    t += dt;
    F.stepUnit(u, t, dt, rnd);
    if(t > from) F.detect(u, t, ctx);
  }
  res.hist = u.hist.filter(p => p.t >= from);
  res.marks = u.marks.slice();
  const p = res.marks.find(m => m.k==='pred'), c = res.marks.find(m => m.k==='crit');
  res.pred = p || null; res.tPred = p ? p.t : null; res.tCrit = c ? c.t : null;
  const r = logs.find(l => l.kind==='res'); res.tRes = r ? r.t : null;
  res.at = x => { const h = res.hist; if(!h.length) return NaN; if(x <= h[0].t) return h[0].T; for(let i=1;i<h.length;i++){ if(h[i].t >= x){ const a=h[i-1], b=h[i], f=(x-a.t)/(b.t-a.t); return a.T + (b.T-a.T)*f; } } return h[h.length-1].T; };
  return res;
};

/* ---------- mundo ao vivo (demo) ---------- */
class World {
  constructor(){ this.ls = {}; this.rnd = Math.random; this.init(); }
  on(type, fn){ (this.ls[type] = this.ls[type] || []).push(fn); }
  emit(type, ...a){ (this.ls[type] || []).forEach(f => f(...a)); }
  init(){
    this.t = F.START - 3600; this.feed = []; this.leads = []; this.total = 0; this.feedDirty = true;
    this.units = [];
    F.STORES.forEach((s,si) => F.EQ.forEach((e,ei) => this.units.push(F.makeUnit(si, ei, this.t, this.rnd))));
    for(let i=0; i<240; i++) this.step(15, true);
    this.emit('reset');
  }
  unit(si, ei){ return this.units[si*F.EQ.length + ei]; }
  /* interface de detecção */
  count(){ this.total++; }
  lead(L){ this.leads.push(L); }
  log(kind, u, msg){
    const f = {t:this.t, kind, u, where: u ? u.s.name+' · '+u.e.name : 'Todas as lojas', msg};
    this.feed.unshift(f); if(this.feed.length > 60) this.feed.pop(); this.feedDirty = true;
    this.emit('log', f);
  }
  notify(u, title, lvl){ this.emit('notify', u, title, lvl); }
  step(dt, silent){
    const prev = this.t; this.t += dt;
    for(const u of this.units){
      F.stepUnit(u, this.t, dt, this.rnd);
      while(u.hist.length && u.hist[0].t < this.t - 3*3600) u.hist.shift();
      while(u.marks.length && u.marks[0].t < this.t - 3*3600) u.marks.shift();
      if(!silent) F.detect(u, this.t, this);
    }
    if(!silent && Math.floor(prev/F.RULES.ronda) !== Math.floor(this.t/F.RULES.ronda)) this.ronda();
  }
  ronda(){
    const act = this.units.filter(u => u.alert && u.alert.tPred != null);
    if(!act.length){ this.log('ronda', null, 'Ronda manual das '+F.hhmm(this.t)+': nada fora do normal.'); return; }
    for(const u of act) this.log('ronda', u, 'Sem o sistema, este problema só seria visto agora, na ronda das '+F.hhmm(this.t)+': '+F.dur((this.t - u.alert.tPred)/60)+' depois do alerta preditivo.');
  }
  setEvent(u, k){
    if(u.ev === k) return false;
    u.ev = k;
    const ev = F.EVENTS.find(x => x.k === k);
    this.log('info', u, k === 'normal' ? 'Equipe corrigiu o problema. Equipamento volta a operar normalmente.' : 'Evento simulado: '+ev.label.toLowerCase()+'.');
    return true;
  }
  ack(u){
    if(!u.alert || u.alert.ack) return false;
    u.alert.ack = true; this.log('info', u, 'Alerta reconhecido pelo gerente de plantão. Equipe a caminho do equipamento.');
    return true;
  }
}
F.World = World;
})();
