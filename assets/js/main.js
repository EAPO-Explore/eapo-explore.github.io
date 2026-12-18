(function(){
'use strict';
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => Array.from(r.querySelectorAll(s));
let TABLES, FIGS;
const METHODS = ['Initial','GRPO','EntropyAdv','HAPO','80/20','RLRT','EAPO'];
const MV = {Initial:'--m-init', GRPO:'--m-grpo', EntropyAdv:'--m-eadv', HAPO:'--m-hapo', '80/20':'--m-8020', RLRT:'--m-rlrt', EAPO:'--m-eapo'};
const col = m => 'var(' + MV[m] + ')';
const NS = 'http://www.w3.org/2000/svg';
const MINUS = '−';
const num = (v, d) => (v < 0 ? MINUS : '') + Math.abs(v).toFixed(d);
const sgn = (v, d) => (v > 0 ? '+' : v < 0 ? MINUS : '') + Math.abs(v).toFixed(d);
const mlabel = m => m === 'EAPO' ? 'EAPO (ours)' : m;
const uminus = s => String(s).replace(/-/g, MINUS);

function S(tag, attrs, parent){ const e = document.createElementNS(NS, tag); if (attrs) for (const k in attrs){ const v = attrs[k]; if (v == null) continue; if (k === 'text') e.textContent = v; else e.setAttribute(k, v); } if (parent) parent.appendChild(e); return e; }
function E(tag, attrs, parent){ const e = document.createElement(tag); if (attrs) for (const k in attrs){ const v = attrs[k]; if (v == null) continue; if (k === 'text') e.textContent = v; else if (k === 'html') e.innerHTML = v; else if (k === 'class') e.className = v; else e.setAttribute(k, v); } if (parent) parent.appendChild(e); return e; }
function responsive(host, draw){
  let last = -1;
  const run = () => { const w = Math.floor(host.clientWidth); if (!w || w === last) return; last = w; draw(w); };
  run();
  if ('ResizeObserver' in window) new ResizeObserver(() => requestAnimationFrame(run)).observe(host);
  else window.addEventListener('resize', run);
}
function legend(host, methods, opts){
  opts = opts || {};
  const ul = E('ul', {class:'legend', 'aria-label':'Legend'}, host);
  methods.forEach(m => {
    const li = E('li', {class: m === 'EAPO' ? 'is-ours' : null}, ul);
    const sw = S('svg', {width: 18, height: 10, 'aria-hidden':'true'}, li);
    if (opts.dot) S('circle', {cx: 9, cy: 5, r: m === 'EAPO' ? 5 : 4, style: 'fill:' + col(m)}, sw);
    else S('line', {x1: 1, x2: 17, y1: 5, y2: 5, style: 'stroke:' + col(m) + ';stroke-width:' + (m === 'EAPO' ? 3 : 2) + ';stroke-linecap:round'}, sw);
    E('span', {text: m}, li);
  });
}

/* -------------------- Static line chart -------------------- */
function lineChart(host, cfg){
  const holder = E('div', {class:'chart-svg'}, host);
  responsive(holder, W => {
    holder.innerHTML = '';
    const H = cfg.height(W);
    const m = Object.assign({t: 26, r: 18, b: 40, l: 44}, cfg.margin ? cfg.margin(W) : {});
    const svg = S('svg', {width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, class:'plot', role:'img', 'aria-label': cfg.aria}, holder);
    const tx = cfg.xLog ? (v => Math.log2(v)) : (v => v);
    const [x0, x1] = cfg.xDomain, [y0, y1] = cfg.yDomain;
    const X = v => m.l + (tx(v) - tx(x0)) / (tx(x1) - tx(x0)) * (W - m.l - m.r);
    const Y = v => m.t + (1 - (v - y0) / (y1 - y0)) * (H - m.t - m.b);
    const g = S('g', {class:'grid'}, svg);
    cfg.yTicks.forEach(v => { S('line', {x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v)}, g); S('text', {x: m.l - 8, y: Y(v), dy: '0.32em', 'text-anchor':'end', text: cfg.yFmt(v)}, svg); });
    S('line', {x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, class:'axis'}, svg);
    const xt = typeof cfg.xTicks === 'function' ? cfg.xTicks(W) : cfg.xTicks;
    xt.forEach(v => { S('line', {x1: X(v), x2: X(v), y1: H - m.b, y2: H - m.b + 4, class:'axis'}, svg); S('text', {x: X(v), y: H - m.b + 18, 'text-anchor':'middle', text: cfg.xFmt(v)}, svg); });
    if (cfg.xLabel) S('text', {x: m.l + (W - m.l - m.r) / 2, y: H - 3, 'text-anchor':'middle', class:'axis-label', text: cfg.xLabel}, svg);
    if (cfg.yLabel) S('text', {x: m.l - 8, y: 12, 'text-anchor':'start', class:'axis-label', text: cfg.yLabel}, svg);
    const order = cfg.series.slice().sort((a, b) => (a.key === 'EAPO') - (b.key === 'EAPO'));
    order.forEach(sr => {
      const d = sr.pts.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join('');
      S('path', {d, class: 'ln' + (sr.key === 'EAPO' ? ' ours' : ''), style: 'stroke:' + col(sr.key)}, svg);
      if (cfg.markers && sr.key === 'EAPO') sr.pts.forEach(p => S('circle', {cx: X(p[0]), cy: Y(p[1]), r: 4, class:'mk', style:'fill:' + col(sr.key)}, svg));
    });
  });
}

/* -------------------- Figure 2: resampling dumbbells -------------------- */
function resampleChart(){
  const host = $('#resample-chart'); if (!host) return;
  const rows = TABLES.regen_entropy.rows;
  const models = [...new Set(rows.map(r => r.model))];
  const sp = {title:'Final-answer accuracy', lo:'reward_low', hi:'reward_high', dom:[0, 0.7], ticks:[0, 0.2, 0.4, 0.6], tfmt: v => v === 0 ? '0' : v.toFixed(1), vfmt: v => v.toFixed(3), delta: r => sgn(r.delta_pp, 1) + ' pp'};
  const panel = E('div', {class:'chart-svg'}, host);
  responsive(panel, W => {
    panel.innerHTML = '';
    const m = {l: 6, r: 10};
    const rowH = 50, grpH = 30;
    let y = 6;
    const layout = [];
    models.forEach(md => { layout.push({type:'g', y: y + 14, text: md}); y += grpH; rows.filter(r => r.model === md).forEach(r => { layout.push({type:'r', y: y + 30, r}); y += rowH; }); y += 4; });
    const axisY = y + 4, H = axisY + 26;
    const svg = S('svg', {width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, class:'plot', role:'img',
      'aria-label': sp.title + ' when resampling from low- versus high-entropy windows: ' + rows.map(r => r.model + ' ' + r.source.toLowerCase() + ' ' + sp.vfmt(r[sp.lo]) + ' to ' + sp.vfmt(r[sp.hi])).join('; ')}, panel);
    const X = v => m.l + (v - sp.dom[0]) / (sp.dom[1] - sp.dom[0]) * (W - m.l - m.r);
    const g = S('g', {class:'grid'}, svg);
    sp.ticks.forEach(v => { S('line', {x1: X(v), x2: X(v), y1: 0, y2: axisY}, g); S('text', {x: X(v), y: axisY + 17, 'text-anchor': v === sp.dom[0] ? 'start' : 'middle', text: sp.tfmt(v)}, svg); });
    S('line', {x1: m.l, x2: W - m.r, y1: axisY, y2: axisY, class:'axis'}, svg);
    layout.forEach(it => {
      if (it.type === 'g'){ S('text', {x: 0, y: it.y, class:'grp-label', text: it.text}, svg); return; }
      const r = it.r, c = r.source === 'Correct' ? 'var(--teal)' : 'var(--red)';
      const lo = r[sp.lo], hi = r[sp.hi], xl = X(lo), xh = X(hi), dir = Math.sign(xh - xl) || 1;
      S('text', {x: 0, y: it.y - 15, class:'row-label', text: r.source === 'Correct' ? 'Originally correct' : 'Originally incorrect'}, svg);
      const ann = S('text', {x: W - m.r, y: it.y - 15, 'text-anchor':'end', class:'note'}, svg);
      S('tspan', {text: sp.vfmt(lo) + ' → ' + sp.vfmt(hi)}, ann);
      if (sp.delta){ S('tspan', {dx: 8, class:'val', style:'fill:' + c, text: uminus(sp.delta(r))}, ann); }
      S('line', {x1: xl + dir * 5, x2: xh - dir * 9, y1: it.y, y2: it.y, style:'stroke:' + c + ';stroke-width:2'}, svg);
      S('path', {d: 'M' + (xh - dir * 12) + ',' + (it.y - 4) + ' L' + (xh - dir * 5.5) + ',' + it.y + ' L' + (xh - dir * 12) + ',' + (it.y + 4) + ' Z', style:'fill:' + c}, svg);
      S('circle', {cx: xl, cy: it.y, r: 4.5, style:'fill:var(--paper);stroke:' + c + ';stroke-width:2'}, svg);
      S('circle', {cx: xh, cy: it.y, r: 5.5, class:'dot', style:'fill:' + c}, svg);
    });
  });
}

/* -------------------- Interactive playground -------------------- */
function explore(){
  const el = S;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const sgn=(v,d=2)=>(v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(d);
var EPS=1e-6, K0=Math.log(4);
// Percentile with linear interpolation between closest ranks (NumPy "linear"): pos=(n-1)p.
function quantile(xs,p){var s=xs.slice().sort(function(a,b){return a-b});var pos=(s.length-1)*p,lo=Math.floor(pos),hi=Math.min(lo+1,s.length-1);return s[lo]+(s[hi]-s[lo])*(pos-lo);}
var TOY={
  S:{A:1, toks:['Hmm',',',' let’s',' try',' Lagrange',':',' the',' answer',' is',' 16'], H:[2.10,0.45,1.35,2.60,1.80,0.50,0.30,0.20,0.12,0.65]},
  F:{A:-1,toks:['Wait',',',' let’s',' add',':',' so',' 2',' +',' 2',' =',' 5'],      H:[2.35,0.40,1.20,1.60,0.55,0.85,1.35,1.20,1.30,1.10,0.03]}
};
// Batch normalization uses all tokens of both illustrative responses.
function computeBatch(HS,HF,kappa){
  var all=HS.concat(HF),qlo=quantile(all,.1),qhi=quantile(all,.9);
  function one(H,A){
    var s=Math.sign(A);
    var raw=H.map(function(x){return (x-qlo)/(qhi-qlo+EPS)});
    var h=raw.map(function(v){return clamp(v,0,1)});
    var ex=h.map(function(v){return Math.exp(kappa*s*v)});
    var m=ex.reduce(function(a,b){return a+b},0)/ex.length;
    var w=ex.map(function(v){return v/m});
    return {H:H,raw:raw,h:h,sh:h.map(function(v){return Math.sign(A)*v}),w:w,adv:w.map(function(v){return A*v}),A:A};
  }
  return {qlo:qlo,qhi:qhi,S:one(HS,TOY.S.A),F:one(HF,TOY.F.A)};
}
(function(){
  var root=$('#pg');if(!root)return;
  var S={r:'S',kappa:K0,H:{S:TOY.S.H.slice(),F:TOY.F.H.slice()}},HMAX=3;
  var host=$('#pg-svg'),svg,items,geo,oneL,oneT,wLab;
  function calc(){return computeBatch(S.H.S,S.H.F,S.kappa);}
  function build(){
    host.innerHTML='';var Wpx=Math.max(520,Math.round(host.clientWidth||600));
    var toks=TOY[S.r].toks,padL=Wpx<480?28:40,padR=Wpx<480?34:74;
    var base=toks.map(function(t){return Math.max(2,t.trim().length)*0.6+0.9});var tot=base.reduce(function(a,b){return a+b},0);
    var avail=Wpx-padL-padR,fs=clamp(avail/tot,10.5,15);var unit=avail/tot;
    var Rh=Wpx<480?110:130,Rw=Wpx<480?100:118,strip=Math.round(fs*1.9),top=26;
    var yH=top+Rh,sTop=yH,sBot=yH+strip,wTop=sBot+26,wBot=wTop+Rw,H=wBot+24;
    geo={padL:padL,padR:padR,W:Wpx,yH:yH,Rh:Rh,sTop:sTop,sBot:sBot,wTop:wTop,wBot:wBot,Rw:Rw,fs:fs};
    svg=el('svg',{viewBox:'0 0 '+Wpx+' '+H,width:Wpx,height:H,'class':'tc',role:'group','aria-label':'Editable entropy bars and resulting EAPO weights'},host);
    el('text',{x:0,y:13,'class':'tc-reflab','font-size':12.5,text:'Token entropy (nats)'},svg);
    [0,1,2,3].forEach(function(v){var yy=yH-v/HMAX*Rh;el('line',{x1:padL-4,x2:Wpx-padR,y1:yy,y2:yy,stroke:'var(--c-rule)'},svg);el('text',{x:padL-8,y:yy+4,'text-anchor':'end','class':'tick','font-size':11,text:v},svg);});
    el('rect',{x:padL-2,y:sTop,width:avail+4,height:strip,rx:3,'class':'tc-strip'},svg);

    wLab=el('text',{x:0,y:wTop-9,'class':'tc-reflab','font-size':12.5},svg);
    oneL=el('line',{x1:padL,x2:Wpx-padR,'class':'tc-ref'},svg);oneT=el('text',{x:Wpx-padR+6,'class':'tc-reflab','font-size':11.5,text:'GRPO'},svg);
    var x=padL;items=toks.map(function(t,j){
      var sw=base[j]*unit,cx=x+sw/2,bw=Math.max(6,Math.min(sw-6,fs*2.2));
      var hb=el('rect',{x:cx-bw/2,width:bw,rx:1.5,'class':'pg-h'},svg);
      var hd=el('rect',{x:cx-bw/2,width:bw,height:3,rx:1.5,'class':'pg-handle'},svg);
      var hv=el('text',{x:cx,'text-anchor':'middle','class':'tc-val','font-size':Math.max(9.5,fs*0.74)},svg);
      el('text',{x:cx,y:sTop+strip/2+fs*0.36,'text-anchor':'middle','class':'tc-tok','font-size':fs,text:t.trim()},svg);
      var wb=el('rect',{x:cx-bw/2,width:bw,rx:1.5},svg);
      var wv=el('text',{x:cx,'text-anchor':'middle','class':'tc-val','font-size':Math.max(9.5,fs*0.74)},svg);
      var hit=el('rect',{x:x,y:top-6,width:sw,height:Rh+10,'class':'tc-hit',tabindex:'0',role:'slider','aria-valuemin':'0','aria-valuemax':String(HMAX),'aria-label':'Entropy of token '+t.trim()},svg);
      hit.style.touchAction='none';
      function setFromEvt(ev){var pt=svg.createSVGPoint();pt.x=ev.clientX;pt.y=ev.clientY;var loc=pt.matrixTransform(svg.getScreenCTM().inverse());S.H[S.r][j]=Math.round(clamp((yH-loc.y)/Rh*HMAX,0,HMAX)*100)/100;update();}
      hit.addEventListener('pointerdown',function(ev){ev.preventDefault();hit.setPointerCapture(ev.pointerId);hb.classList.add('active');setFromEvt(ev);});
      hit.addEventListener('pointermove',function(ev){if(hit.hasPointerCapture&&hit.hasPointerCapture(ev.pointerId))setFromEvt(ev);});
      hit.addEventListener('lostpointercapture',function(){hb.classList.remove('active');});
      hit.addEventListener('keydown',function(ev){var st={ArrowUp:.05,ArrowRight:.05,ArrowDown:-.05,ArrowLeft:-.05,PageUp:.25,PageDown:-.25}[ev.key];var v=S.H[S.r][j];if(st!=null)v+=st;else if(ev.key==='Home')v=0;else if(ev.key==='End')v=HMAX;else return;ev.preventDefault();S.H[S.r][j]=Math.round(clamp(v,0,HMAX)*100)/100;update();});
      x+=sw;return {hb:hb,hd:hd,hv:hv,wb:wb,wv:wv,hit:hit};
    });
    update();
  }
  function update(){
    var B=calc(),d=B[S.r],A=TOY[S.r].A,g=geo;
    var yq=function(v){return g.yH-clamp(v,0,HMAX)/HMAX*g.Rh};
    var maxW=Math.max.apply(null,d.w),scale=Math.max(2,Math.ceil(maxW*1.15*2)/2);
    var wy=function(w){return A>0?g.wBot-w/scale*g.Rw:g.wTop+w/scale*g.Rw};
    wLab.textContent=(A>0?'Token advantage (response advantage +1)':'Token advantage (response advantage −1)');
    oneL.setAttribute('y1',wy(1));oneL.setAttribute('y2',wy(1));oneT.setAttribute('y',wy(1)+(A>0?-5:13));
    var col=A>0?'var(--c-teal)':'var(--c-red)';
    items.forEach(function(it,j){
      var Hv=S.H[S.r][j],yy=yq(Hv);it.hb.setAttribute('y',yy);it.hb.setAttribute('height',g.yH-yy);it.hd.setAttribute('y',yy-1.5);
      it.hv.setAttribute('y',yy-6);it.hv.textContent=g.W<480?Hv.toFixed(1):Hv.toFixed(2);
      it.hit.setAttribute('aria-valuenow',Hv.toFixed(2));it.hit.setAttribute('aria-valuetext',Hv.toFixed(2)+' nats, weight '+d.w[j].toFixed(2));
      var w=d.w[j],y1=wy(w);it.wb.style.fill=col;
      if(A>0){it.wb.setAttribute('y',y1);it.wb.setAttribute('height',g.wBot-y1);it.wv.setAttribute('y',y1-5);}
      else{it.wb.setAttribute('y',g.wTop);it.wb.setAttribute('height',y1-g.wTop);it.wv.setAttribute('y',y1+12);}
      it.wv.textContent=sgn(A*w);
    });
    var mx=Math.max.apply(null,d.w),mn=Math.min.apply(null,d.w);
    var toks=TOY[S.r].toks,say;function who(v){var n=[];d.w.forEach(function(x,i){if(Math.abs(x-v)<1e-6&&n.indexOf(toks[i].trim())<0)n.push(toks[i].trim())});return n.map(function(t){return '<code>'+t+'</code>'}).join(' ');}
    if(S.kappa<1e-3)say='κ = 0: all weights are 1, as in GRPO.';
    else if(mx/mn<1.0005)say='Equal entropies give equal weights.';
    else if(A>0)say='Most credit goes to '+who(mx)+' ('+mx.toFixed(2)+'×), least to '+who(mn)+' ('+mn.toFixed(2)+'×).';
    else say='Largest penalty on '+who(mx)+' ('+mx.toFixed(2)+'×), smallest on '+who(mn)+' ('+mn.toFixed(2)+'×).';
    $('#pg-say').innerHTML=say;
    var ko=$('#pg-kout'),names={'0':'0','0.6931':'log 2','1.3863':'log 4','2.0794':'log 8','2.7726':'log 16'},nm=null;
    Object.keys(names).forEach(function(k){if(Math.abs(+k-S.kappa)<0.004)nm=names[k]});
    ko.textContent=nm?nm:S.kappa.toFixed(3);
  }
  $$('[data-r]',root).forEach(function(b){b.addEventListener('click',function(){S.r=b.dataset.r;$$('[data-r]',root).forEach(function(x){x.setAttribute('aria-pressed',x===b?'true':'false')});build();});});
  var rng=$('#pg-k');rng.addEventListener('input',function(){S.kappa=+rng.value;update();});
  $('[data-act="reset"]',root).addEventListener('click',function(){
    S.H.S=TOY.S.H.slice();S.H.F=TOY.F.H.slice();S.kappa=K0;rng.value=K0;update();
  });
  build();
  var lw=host.clientWidth;
  if('ResizeObserver' in window){var t;new ResizeObserver(function(){if(Math.abs(host.clientWidth-lw)<2)return;lw=host.clientWidth;clearTimeout(t);t=setTimeout(build,90);}).observe(host);}
})();
}

/* -------------------- Tables -------------------- */
function mainTables(){
  const groups=TABLES.main_results.groups, benches=TABLES.main_results.benchmarks;
  const tabs=$('#bench-tabs'), panel=$('#main-table');
  const methodRefs={GRPO:7,EntropyAdv:4,HAPO:5,'80/20':6,RLRT:3};
  let selected=0, metric=0;
  function render(){
    const g=groups[selected];
    $$('button',tabs).forEach((b,i)=>{b.setAttribute('aria-selected',i===selected);b.tabIndex=i===selected?0:-1;});
    $$('#metric-seg button').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.m===metric));
    panel.setAttribute('aria-labelledby','backbone-'+selected);
    const means=g.rows.map(r=>benches.reduce((sum,_,i)=>sum+r.values[2*i+metric],0)/benches.length);
    const best=Math.max(...means);
    let h='<table class="bt main-results"><caption class="vh">'+g.backbone+' '+(metric?'pass@32':'avg@32')+' (%)</caption><thead><tr><th scope="col">Method</th>';
    benches.forEach(b=>{h+='<th scope="col">'+b+'</th>';});
    h+='<th scope="col" class="mean">Macro Avg.</th></tr></thead><tbody>';
    g.rows.forEach((r,ri)=>{
      const ref=methodRefs[r.method];
      const cite=ref?' <a class="cite" href="#ref-'+ref+'" aria-label="Reference '+ref+' for '+r.method+'">['+ref+']</a>':'';
      h+='<tr'+(r.method==='EAPO'?' class="ours"':'')+'><th scope="row">'+(r.method==='Initial'?'Initial model':mlabel(r.method))+cite+'</th>';
      benches.forEach((_,bi)=>{const k=2*bi+metric;h+='<td'+(r.best[k]?' class="best"':'')+'>'+r.values[k].toFixed(1)+'</td>';});
      h+='<td class="mean'+(Math.abs(means[ri]-best)<1e-9?' best':'')+'">'+means[ri].toFixed(1)+'</td></tr>';
    });
    panel.innerHTML=h+'</tbody></table>';
  }
  groups.forEach((g,i)=>{
    const b=E('button',{type:'button',role:'tab',id:'backbone-'+i,'aria-controls':'main-table',text:g.backbone},tabs);
    E('small',{text:i<2?'base':'reasoning'},b);
    b.addEventListener('click',()=>{selected=i;render();});
    b.addEventListener('keydown',e=>{
      const step={ArrowRight:1,ArrowLeft:-1}[e.key];
      if(step==null&&e.key!=='Home'&&e.key!=='End')return;
      e.preventDefault();selected=e.key==='Home'?0:e.key==='End'?groups.length-1:(i+step+groups.length)%groups.length;
      render();tabs.children[selected].focus();
    });
  });
  $$('#metric-seg button').forEach(b=>b.addEventListener('click',()=>{metric=+b.dataset.m;render();}));
  render();
}
function summaryBars(host,rows,config){
  responsive(host,W=>{
    host.replaceChildren();
    const rowH=30,top=6,left=96,right=48,bottom=43,H=top+rows.length*rowH+bottom;
    const plotW=Math.max(1,W-left-right),X=v=>left+v/config.max*plotW;
    const svg=S('svg',{viewBox:'0 0 '+W+' '+H,width:W,height:H,class:'plot',role:'img','aria-label':config.label+': '+rows.map(r=>r.method+' '+r.value.toFixed(2)).join(', ')},host);
    const base=top+rows.length*rowH;
    const grid=S('g',{class:'grid'},svg);
    config.ticks.forEach(v=>{
      S('line',{x1:X(v),x2:X(v),y1:top,y2:base},grid);
      S('text',{x:X(v),y:base+17,'text-anchor':'middle',text:v},svg);
    });
    rows.forEach((r,i)=>{
      const y=top+i*rowH,ours=r.method==='EAPO';
      S('text',{x:0,y:y+19,class:'row-label',style:ours?'font-weight:600':'',text:r.method},svg);
      S('rect',{x:left,y:y+7,width:X(r.value)-left,height:16,rx:2,style:'fill:'+col(r.method)+';opacity:'+(ours?1:.75)},svg);
      S('text',{x:X(r.value)+7,y:y+19,class:ours?'val':'',text:r.value.toFixed(2)},svg);
    });
    S('text',{x:left+plotW/2,y:H-2,'text-anchor':'middle',class:'axis-label',text:config.axis},svg);
  });
}
function oodCharts(){
  const o=TABLES.ood_results,last=o.tasks.length-1;
  const tabs=$('#ood-tabs'),host=$('#ood-panels');
  let selected=0;
  function render(){
    $$('button',tabs).forEach((b,i)=>{b.setAttribute('aria-selected',i===selected);b.tabIndex=i===selected?0:-1;});
    panels.forEach((panel,i)=>{panel.hidden=i!==selected;});
  }
  const panels=o.groups.map((g,i)=>{
    const panel=E('div',{id:'ood-panel-'+i,role:'tabpanel',tabindex:'0','aria-labelledby':'ood-backbone-'+i},host);
    panel.hidden=i!==selected;
    summaryBars(panel,g.rows.map(r=>({method:r.method,value:r.values[last]})),{
      max:50,ticks:[0,10,20,30,40,50],axis:'Macro avg@16 (%)',label:g.backbone+' on eight Reasoning Gym tasks'
    });
    const b=E('button',{type:'button',role:'tab',id:'ood-backbone-'+i,'aria-controls':panel.id,text:g.backbone},tabs);
    b.addEventListener('click',()=>{selected=i;render();});
    b.addEventListener('keydown',e=>{
      const step={ArrowRight:1,ArrowLeft:-1}[e.key];
      if(step==null&&e.key!=='Home'&&e.key!=='End')return;
      e.preventDefault();selected=e.key==='Home'?0:e.key==='End'?o.groups.length-1:(i+step+o.groups.length)%o.groups.length;
      render();tabs.children[selected].focus();
    });
    return panel;
  });
  render();
}
function couplingTable(){
  const groups=[
    {model:'Qwen3-4B-Base',data:TABLES.sign_entropy_coupling},
    {model:'Qwen3-8B-Base',data:TABLES.sign_entropy_coupling_8b}
  ];
  const tabs=$('#coupling-tabs'),panel=$('#coupling-table');
  const rows=[['High entropy','b₊ = +1'],['Uniform','b₊ = 0'],['Low entropy','b₊ = −1']];
  const cols=[['Low entropy','b₋ = −1'],['Uniform','b₋ = 0'],['High entropy','b₋ = +1']];
  let selected=0;
  $('#coupling-min').textContent='Low';
  $('#coupling-max').textContent='High';
  function render(){
    const {model,data:d}=groups[selected];
    const values=d.avg.flat(),lo=Math.min(...values),hi=Math.max(...values);
    $('#coupling-scale').setAttribute('aria-label','Cell shading: low to high avg@32 within '+model);
    $$('button',tabs).forEach((b,i)=>{b.setAttribute('aria-selected',i===selected);b.tabIndex=i===selected?0:-1;});
    panel.setAttribute('aria-labelledby','coupling-backbone-'+selected);
    let t='<table class="coupling-matrix"><caption class="vh">Sign-entropy coupling on '+model+': macro avg@32 and pass@32 over six benchmarks</caption><colgroup><col class="success-col"><col class="preference-col"></colgroup><colgroup span="3"></colgroup><thead><tr><td colspan="2" aria-hidden="true" style="border:0;padding:0"></td><th class="failure-axis" scope="colgroup" colspan="3" id="coupling-failure">Failure<span>penalize</span></th></tr><tr><td colspan="2" aria-hidden="true" style="border:0;padding:0"></td>';
    cols.forEach(([name,b],j)=>{t+='<th class="column-label" scope="col" id="coupling-col-'+j+'">'+name+'<span class="preference">'+b+'</span></th>';});
    t+='</tr></thead><tbody>';
    rows.forEach(([name,b],i)=>{
      t+='<tr>';
      if(i===0)t+='<th class="success-axis" scope="rowgroup" rowspan="3" id="coupling-success">Success<span>reinforce</span></th>';
      t+='<th class="row-label" scope="row" id="coupling-row-'+i+'">'+name+'<span class="preference">'+b+'</span></th>';
      cols.forEach((_,j)=>{
        const avg=d.avg[i][j],pass=d.pass[i][j],eapo=i===0&&j===0;
        const heat=(3+19*(hi>lo?(avg-lo)/(hi-lo):0)).toFixed(2);
        t+='<td'+(eapo?' class="eapo"':'')+' style="--heat:'+heat+'%" headers="coupling-success coupling-row-'+i+' coupling-failure coupling-col-'+j+'"><span class="cell-values"><strong class="avg"><span class="vh">avg@32 </span>'+avg.toFixed(2)+'</strong><span class="cell-divider" aria-hidden="true"> / </span><span class="pass"><span class="vh">pass@32 </span>'+pass.toFixed(2)+'</span></span>'+(eapo?'<span class="cell-tag">EAPO</span>':'')+'</td>';
      });
      t+='</tr>';
    });
    panel.innerHTML=t+'</tbody></table>';
  }
  groups.forEach((g,i)=>{
    const b=E('button',{type:'button',role:'tab',id:'coupling-backbone-'+i,'aria-controls':'coupling-table',text:g.model},tabs);
    b.addEventListener('click',()=>{selected=i;render();});
    b.addEventListener('keydown',e=>{
      const step={ArrowRight:1,ArrowLeft:-1}[e.key];
      if(step==null&&e.key!=='Home'&&e.key!=='End')return;
      e.preventDefault();selected=e.key==='Home'?0:e.key==='End'?groups.length-1:(i+step+groups.length)%groups.length;
      render();tabs.children[selected].focus();
    });
  });
  render();
}

/* -------------------- Charts -------------------- */
function passkChart(){
  const d = FIGS.pass_at_k, keys = METHODS.filter(m => d.series[m]);
  legend($('#passk-legend'), keys);
  const series = keys.map(k => ({key: k, pts: d.series[k]}));
  lineChart($('#passk-chart'), {
    series, xLog: true, xDomain: [1, 256], yDomain: [0, 80], yTicks: [0, 20, 40, 60, 80], yFmt: v => String(v),
    xTicks: W => W < 520 ? [1, 4, 16, 64, 256] : [1, 2, 4, 8, 16, 32, 64, 128, 256], xFmt: v => String(v),
    xLabel: 'Sampling budget k', yLabel: 'pass@k (%)', markers: true,
    height: W => W < 520 ? 260 : 310, margin: () => ({l: 34}),
    aria: 'Line chart of pass@k on AIME26 for Qwen3-4B-Base. EAPO is highest at every budget, rising from 20.31% at k = 1 to 70.0% at k = 256; the next best at k = 256 are EntropyAdv and RLRT at 66.67%.'
  });
}
function coverageChart(){
  const d = FIGS.strategy_coverage, keys = METHODS.filter(m => d.series[m]);
  legend($('#coverage-legend'), keys);
  const series = keys.map(k => ({key: k, pts: d.series[k]}));
  lineChart($('#coverage-chart'), {
    series, xLog: true, xDomain: [1, 32], yDomain: [0, 70], yTicks: [0, 20, 40, 60], yFmt: v => String(v),
    xTicks: [1, 2, 4, 8, 16, 32], xFmt: v => String(v),
    xLabel: 'Sampling budget k', yLabel: 'coverage@k (%)', markers: true,
    height: W => W < 520 ? 260 : 310, margin: () => ({l: 34}),
    aria: 'Line chart of strategy coverage@k for Qwen3-4B-Base on AIME24 to AIME26 and HMMT26. EAPO recovers the largest fraction of successful strategies at every budget, reaching 62.2% at k = 32, versus 58.9% for RLRT and 51.6% for GRPO.'
  });
}
function recurrenceTable(){
  const rows=TABLES.strategy_recurrence.rows;
  const bestS=Math.max(...rows.map(r=>r.success)),bestF=Math.min(...rows.map(r=>r.failure));
  $('#recur-table').innerHTML='<table class="bt diversity"><caption class="vh">Strategy recurrence of initial high-entropy successes and low-entropy failures (%)</caption><thead><tr><th scope="col">Method</th><th scope="col">Success ↑</th><th scope="col">Failure ↓</th></tr></thead><tbody>'+rows.map(r=>'<tr'+(r.method==='EAPO'?' class="ours"':'')+'><th scope="row">'+mlabel(r.method)+'</th><td class="'+(r.success===bestS?'best':'')+'">'+r.success.toFixed(1)+'</td><td class="'+(r.failure===bestF?'best':'')+'">'+r.failure.toFixed(1)+'</td></tr>').join('')+'</tbody></table>';
}
function dynCharts(){
  const td = FIGS.training_dynamics, keys = ['GRPO', 'EntropyAdv', 'HAPO', 'EAPO'];
  legend($('#dyn-legend'), keys);
  const base = (spec) => Object.assign({xDomain: [0, 200], xTicks: [0, 100, 200], xFmt: v => String(v), xLabel: 'Step', height: W => 210, margin: () => ({l: 40, r: 10, t: 12})}, spec);
  const mk = (id, part, spec) => lineChart($(id), base(Object.assign({series: keys.map(k => ({key: k, pts: td[part].series[k]}))}, spec)));
  mk('#dyn-reward', 'reward', {yDomain: [0.08, 0.44], yTicks: [0.1, 0.2, 0.3, 0.4], yFmt: v => v.toFixed(1), aria: 'Training reward on Qwen3-4B-Base over 200 steps; EAPO ends highest at about 0.40.'});
  mk('#dyn-length', 'response_length', {yDomain: [1800, 4700], yTicks: [2000, 3000, 4000], yFmt: v => (v / 1000) + 'k', aria: 'Mean response length on Qwen3-4B; entropy-based methods, including EAPO, grow longer than GRPO.'});
  mk('#dyn-entropy', 'entropy', {yDomain: [0.275, 0.395], yTicks: [0.28, 0.32, 0.36], yFmt: v => v.toFixed(2), aria: 'Average entropy on Qwen3-4B; EAPO ends above GRPO but below EntropyAdv and HAPO.'});
}
function markersChart(){
  const d=FIGS.epistemic_markers;
  const rows=METHODS.map(method=>({method,value:d.benchmarks.reduce((sum,b)=>sum+d.series[method][b in d.series[method]?b:b.replace(/-H$/,'')],0)/d.benchmarks.length}));
  summaryBars($('#markers-chart'),rows,{max:5,ticks:[0,1,2,3,4,5],axis:'Markers / 1,000 tokens',label:'Epistemic markers, equal-weight mean over AIME24, AIME25, AIME26 and HMMT26'});
}

/* -------------------- Sidenotes, TOC, progress, copy -------------------- */
function sidenotes(){
  $$('.sn-ref').forEach(btn => btn.addEventListener('click', () => {
    const note = document.getElementById(btn.getAttribute('aria-controls'));
    const open = !note.classList.contains('open');
    note.classList.toggle('open', open); btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }));
}
function navigation(){
  const secs = $$('main section[data-toc]');
  const tocList = $('#toc-list'), tbList = $('#tb-menu ol');
  const items = secs.map(sec => {
    const a = E('li', null, tocList); E('a', {href: '#' + sec.id, text: sec.dataset.toc}, a);
    const b = E('li', null, tbList); E('a', {href: '#' + sec.id, text: sec.dataset.toc}, b);
    return {sec, a, b};
  });
  const bar = $('#topbar'), btn = $('#tb-btn'), menu = $('#tb-menu'), secLabel = $('#tb-sec'), toTop = $('#back-to-top');
  btn.addEventListener('click', () => { const open = menu.hidden; menu.hidden = !open; btn.setAttribute('aria-expanded', open ? 'true' : 'false'); bar.classList.toggle('open', open); });
  tbList.addEventListener('click', e => { if (e.target.closest('a')){ menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); bar.classList.remove('open'); } });
  const heroEnd = () => $('.byline').getBoundingClientRect().bottom + scrollY;
  let ticking = false;
  function onScroll(){
    ticking = false;
    const y = scrollY + Math.min(innerHeight * 0.35, 320);
    let active = 0;
    items.forEach((it, i) => {
      const r = it.sec.getBoundingClientRect(), top = r.top + scrollY, hgt = Math.max(1, r.height);
      const p = Math.max(0, Math.min(1, (y - top) / hgt));
      it.a.style.setProperty('--p', p.toFixed(3));
      it.a.classList.toggle('done', p >= 1);
      if (y >= top) active = i;
    });
    items.forEach((it, i) => { it.a.classList.toggle('active', i === active); it.b.classList.toggle('active', i === active); });
    secLabel.textContent = items[active].sec.dataset.toc;
    const docH = document.documentElement.scrollHeight - innerHeight;
    bar.style.setProperty('--gp', docH > 0 ? Math.max(0, Math.min(1, scrollY / docH)).toFixed(4) : '0');
    bar.classList.toggle('show', scrollY > heroEnd() - 40);
    toTop.hidden = scrollY < 400;
  }
  window.addEventListener('scroll', () => { if (!ticking){ ticking = true; requestAnimationFrame(onScroll); } }, {passive: true});
  window.addEventListener('resize', onScroll);
  onScroll();
}
function copyBib(){
  const b = $('#copy-bib'), text = $('#bibtex').textContent;
  b.addEventListener('click', async () => {
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
      const ta = E('textarea', {style:'position:fixed;opacity:0;top:0;left:0'}, document.body); ta.value = text; ta.select();
      try { ok = document.execCommand('copy'); } catch (e2) {} ta.remove();
    }
    b.textContent = ok ? 'Copied' : 'Select and copy'; setTimeout(() => { b.textContent = 'Copy'; }, 1800);
  });
}
function safe(fn){ try { fn(); } catch (e) { console.error(fn.name, e); } }
[sidenotes, navigation, copyBib].forEach(safe);

async function loadData(path){
  const response = await fetch(path);
  if (!response.ok) throw new Error('Could not load ' + path + ': ' + response.status);
  return response.json();
}
async function renderResults(){
  [TABLES, FIGS] = await Promise.all([
    loadData('assets/data/tables.json'),
    loadData('assets/data/figures.json')
  ]);
  [resampleChart, explore, mainTables, oodCharts, couplingTable, passkChart, coverageChart, recurrenceTable, dynCharts, markersChart].forEach(safe);
}
renderResults().catch(error => {
  console.error(error);
  E('p', {role:'alert', class:'load-error', text:'Figures and tables could not load. Please refresh the page.'}, $('#tldr'));
});

window.__renderMath = function(){
  if (!window.renderMathInElement) return;
  renderMathInElement(document.body, {
    delimiters: [{left:'\\[', right:'\\]', display:true}, {left:'\\(', right:'\\)', display:false}],
    trust: ctx => ctx.command === '\\htmlClass',
    strict: 'ignore', throwOnError: false
  });
};
if (window.renderMathInElement) window.__renderMath();
})();
