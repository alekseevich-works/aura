const { chromium } = require('playwright');
const OUT = process.argv[2], DSF = +process.argv[3] || 3, EVERY = +process.argv[4] || 1;
const FPS = 30, N = 12*FPS + 16, W = 402, H = 874;
const ease = x => x < .5 ? 4*x*x*x : 1 - Math.pow(-2*x + 2, 3)/2;
(async () => {
  const b = await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const ctx = await b.newContext({viewport:{width:W, height:H}, deviceScaleFactor:DSF});
  const p = await ctx.newPage();
  const errs=[]; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { localStorage.setItem('aura.visited','1'); localStorage.setItem('aura.hints','done'); localStorage.setItem('aura.uitold','1'); });
  await p.clock.install({time: 0});
  await p.goto('http://localhost:8766/zz_rec.html');
  await p.clock.runFor(1500);
  await p.addStyleTag({content:`#fdot{position:fixed;z-index:99;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;pointer-events:none;
    background:rgba(255,255,255,.34);box-shadow:0 0 0 1.5px rgba(255,255,255,.75),0 4px 18px rgba(0,0,0,.25);opacity:0;-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px)}
    #hint,#toast{display:none!important}`});
  await p.evaluate(() => { const d = document.createElement('div'); d.id = 'fdot'; document.body.appendChild(d);
    const t = window.__t; t.state.seed = 7; t.state.loop = 12; t.resync(); window.__start = t.lookSnap();
    window.__sync = () => { const now = performance.now(); for (const a of document.getAnimations()){ if (a.__v == null){ a.__v = now; a.pause(); } try { a.currentTime = now - a.__v; } catch(e){} } }; });
  await p.clock.runFor(2500);   /* settle; t=0 of the film is here */
  const box = async sel => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }, sel);
  const ctr = r => [r[0] + r[2]/2, r[1] + r[3]/2];
  /* events: taps and drags, in seconds */
  const ev = [];
  const tap = (t, sel) => ev.push({t, kind:'tap', sel});
  const drag = (t0, t1, sel, f0, f1) => ev.push({t:t0, t1, kind:'drag', sel, f0, f1});
  tap(0.9, '[data-open=form]');
  tap(2.0, '[data-step=form][data-dir="1"]');
  drag(3.2, 4.8, '#dens', null, 0.85);
  tap(5.7, '[data-open=color]');
  tap(6.8, '[data-step=color][data-dir="1"]');
  drag(7.9, 9.3, '#spread', null, 0.82);
  ev.push({t:10.0, t1:10.7, kind:'swipe'});
  let dot = {x:0, y:0, o:0, s:1};
  const frames = [];
  for (let f = 0; f < N; f++){
    const t = f/FPS;
    for (const e of ev){
      const pre = .35, post = .3;
      if (e.kind === 'tap'){
        if (t >= e.t - pre && t < e.t + post){
          if (!e.pos){ e.pos = ctr(await box(e.sel)); }
          const k = t < e.t ? (t - (e.t - pre))/pre : 1 - (t - e.t)/post;
          dot = {x:e.pos[0], y:e.pos[1], o:Math.min(1, k*1.6), s: t < e.t ? 1.15 - .15*k : 0.86 + .14*(1-k)};
          if (!e.done && t >= e.t){ e.done = true; await p.mouse.move(e.pos[0], e.pos[1]); await p.mouse.down(); await p.mouse.up(); }
        }
      } else if (e.kind === 'drag'){
        if (t >= e.t - pre && t < e.t1 + post){
          if (!e.r){ e.r = await box(e.sel); const v = await p.evaluate(s => { const i = document.querySelector(s); return (i.value - i.min)/(i.max - i.min); }, e.sel);
            const pad = 11; e.x0 = e.r[0] + pad + v*(e.r[2] - 2*pad); e.x1 = e.r[0] + pad + e.f1*(e.r[2] - 2*pad); e.y = e.r[1] + e.r[3]/2; }
          let x = e.x0;
          if (t >= e.t){ const k = Math.min(1, (t - e.t)/(e.t1 - e.t)); x = e.x0 + (e.x1 - e.x0)*ease(k); }
          if (!e.down && t >= e.t){ e.down = true; await p.mouse.move(e.x0, e.y); await p.mouse.down(); }
          if (e.down && !e.up){ await p.mouse.move(x, e.y); }
          if (e.down && !e.up && t >= e.t1){ e.up = true; await p.mouse.up(); }
          const o = t < e.t ? (t - (e.t - pre))/pre : t > e.t1 ? 1 - (t - e.t1)/post : 1;
          dot = {x, y:e.y, o:Math.min(1, o*1.6), s: e.down && !e.up ? .88 : 1};
        }
      } else if (e.kind === 'swipe'){
        const pre = .3, post = .35;
        if (t >= e.t - pre && t < e.t1 + post){
          const k = Math.max(0, Math.min(1, (t - e.t)/(e.t1 - e.t)));
          const y = H*.36 + H*.2*ease(k), x = W*.5;
          const o = t < e.t ? (t - (e.t - pre))/pre : t > e.t1 ? 1 - (t - e.t1)/post : 1;
          dot = {x, y, o:Math.min(1, o*1.6), s: t >= e.t && t <= e.t1 ? .88 : 1};
          if (!e.done && t >= e.t + .35){ e.done = true; await p.evaluate(() => { __t.closePanel(); __t.restoreLook(window.__start); __t.state.loop = 12; }); }
        }
      }
    }
    const active = ev.some(e => t >= e.t - .35 && t < (e.t1 || e.t) + .35);
    if (!active) dot.o = 0;
    await p.evaluate(d => { const el = document.getElementById('fdot'); el.style.transform = `translate(${d.x}px,${d.y}px) scale(${d.s})`; el.style.opacity = d.o; window.__sync(); }, dot);
    if (f % EVERY === 0) await p.screenshot({path: `${OUT}/f${String(f).padStart(4,'0')}.png`});
    await p.clock.runFor(1000/FPS);
    await p.evaluate(() => window.__sync());
  }
  /* one more frame: frame N should equal frame 0 */
  await p.screenshot({path: `${OUT}/end.png`});
  console.log('errs', errs.slice(0,5)); await b.close();
})();
