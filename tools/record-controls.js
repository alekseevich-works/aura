/* Promo recording of the controls: 12 s, 30 fps, 1206×2622 at DSF 3. Not a loop.
   node tools/record-controls.js OUT_DIR [DSF=3] [EVERY=1] [f1,f2,... = capture only these frames, then stop]
   Page: zz_rec.html built by tools/make-rec-page.py, served on localhost:8766.

   Choreography: one feature per shot of the phone-mockup comp (cuts at 3.67 s and 7.33 s), finger dot on every touch.
     Shot A (bottom close-up)  0.5 tap Form; 1.3-3.0 drag Amount Fewer -> middle (Petal 3 -> 6)
     cut 3.67                  the panel closes under the cut (no touch)
     Shot B (top half)         4.5 and 5.6 swipe left on the gradient -> Fold, Lumen (next colour)
     Shot C (whole phone)      8.3, 9.4 swipe down -> Bloom, Morphing (previous form); hold Morphing to 12 s
   Time: the page clock is paused and moved only by whole-ms steps (exactly 1000 ms per 30 frames), so every
   animation, including the forms' motion (state.loop = 15 s per lap), runs at the live app's speed. */
const { chromium } = require('playwright');
const OUT = process.argv[2], DSF = +process.argv[3] || 3, EVERY = +process.argv[4] || 1;
const ONLY = process.argv[5] ? process.argv[5].split(',').map(Number) : null;
const FPS = 30, N = 12*FPS, W = 402, H = 874;
const ease = x => x < .5 ? 4*x*x*x : 1 - Math.pow(-2*x + 2, 3)/2;
const clamp01 = x => Math.max(0, Math.min(1, x));
(async () => {
  const b = await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const ctx = await b.newContext({viewport:{width:W, height:H}, deviceScaleFactor:DSF});
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { localStorage.setItem('aura.visited','1'); localStorage.setItem('aura.hints','done'); localStorage.setItem('aura.uitold','1'); });
  await p.clock.install({time: 0});
  await p.clock.pauseAt(1000);   /* install() alone keeps time flowing in real time too, which sped films up */
  await p.goto('http://localhost:8766/zz_rec.html');
  await p.clock.runFor(1500);
  await p.addStyleTag({content:`#fdot{position:fixed;z-index:99;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;pointer-events:none;
    background:rgba(255,255,255,.34);box-shadow:0 0 0 1.5px rgba(255,255,255,.75),0 4px 18px rgba(0,0,0,.25);opacity:0;-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px)}
    #hint,#toast{display:none!important}`});
  await p.evaluate(() => { const d = document.createElement('div'); d.id = 'fdot'; document.body.appendChild(d);
    const t = window.__t; t.state.seed = 7; t.resync();
    t.setGrid(t.GRIDS.findIndex(g => g.n === 'Petal'), 1, 0); t.setPalette(t.PALETTES.findIndex(c => c.n === 'Violet'), 1, 0);
    window.__sync = () => { const now = performance.now(); for (const a of document.getAnimations()){ if (a.__v == null){ a.__v = now; a.pause(); } try { a.currentTime = now - a.__v; } catch(e){} } }; });
  await p.clock.runFor(1500);
  await p.evaluate(() => { const t = window.__t; t.state.dens = 3; t.setRange('dens', 3); t.resync(); });   /* Amount at Fewer */
  await p.clock.runFor(2000);   /* settle; t=0 of the film is here */
  const info = await p.evaluate(() => ({grid: __t.state.grid, dens: __t.state.dens, pal: __t.state.palName}));
  console.log('start', JSON.stringify(info));
  const box = async sel => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }, sel);
  const ctr = r => [r[0] + r[2]/2, r[1] + r[3]/2];

  const ev = [];
  const tap = (t, sel) => ev.push({t, kind:'tap', sel});
  const drag = (t0, t1, sel, f1) => ev.push({t:t0, t1, kind:'drag', sel, f1});
  const swipe = (t0, t1, dir) => ev.push({t:t0, t1, kind:'swipe', dir});
  tap(0.5, '[data-open=form]');
  drag(1.3, 3.0, '#dens', 0.6);                                          /* 3 -> 6 petals: the middle of the range */
  ev.push({t:110/FPS, kind:'call', fn:'closePanel'});                    /* under the cut to shot B: no finger */
  swipe(4.5, 4.8, 'left'); swipe(5.6, 5.9, 'left');                      /* left = next colour: Violet -> Fold -> Lumen */
  swipe(8.3, 8.65, 'down'); swipe(9.4, 9.75, 'down');                  /* down = previous form: Bloom, Morphing */

  let dot = {x:0, y:0, o:0, s:1};
  for (let f = 0; f < N; f++){
    const t = f/FPS;
    let scroll = null;
    for (const e of ev){
      const pre = .35, post = .3;
      if (e.kind === 'tap'){
        if (t >= e.t - pre && t < e.t + post){
          if (!e.pos) e.pos = Array.isArray(e.sel) ? e.sel : ctr(await box(e.sel));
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
          if (e.down && !e.up) await p.mouse.move(x, e.y);
          if (e.down && !e.up && t >= e.t1){ e.up = true; await p.mouse.up(); }
          const o = t < e.t ? (t - (e.t - pre))/pre : t > e.t1 ? 1 - (t - e.t1)/post : 1;
          dot = {x, y:e.y, o:Math.min(1, o*1.6), s: e.down && !e.up ? .88 : 1};
        }
      } else if (e.kind === 'flick'){
        /* The strip is a native scroller that a mouse can't scroll, so it is moved here the way a finger would move it:
           content follows the finger, then coasts on after release and settles with the target swatch in view. */
        if (t >= e.t - pre && t < e.t1 + e.coast + .05){
          if (!e.g){ e.g = await p.evaluate(([s, ts]) => { const el = document.querySelector(s), r = el.getBoundingClientRect(), c = document.querySelector(ts);
              return {l:r.left, w:r.width, y:r.top + 19 + 2, s0:el.scrollLeft, max:el.scrollWidth - el.clientWidth, tc:c.offsetLeft - el.offsetLeft + c.offsetWidth/2}; }, [e.sel, e.target]);
            e.xa = e.g.l + e.g.w*.86; e.xb = e.g.l + e.g.w*.30;
            e.sT = Math.max(0, Math.min(e.g.max, e.g.tc - e.g.w*.55)); }
          const g = e.g, k = clamp01((t - e.t)/(e.t1 - e.t)), x = e.xa + (e.xb - e.xa)*Math.pow(k, 1.6);
          const sRel = g.s0 + (e.xa - e.xb), tau = e.tau || .26;
          if (t < e.t1) scroll = g.s0 + (e.xa - x);
          else { const u = Math.min(1, (t - e.t1)/e.coast); scroll = sRel + (e.sT - sRel)*(1 - Math.exp(-u*e.coast/tau))/(1 - Math.exp(-e.coast/tau)); }
          scroll = [e.sel, scroll];
          const o = t < e.t ? (t - (e.t - pre))/pre : t > e.t1 ? 1 - (t - e.t1)/.22 : 1;
          dot = {x, y:g.y, o:Math.min(1, Math.max(0, o)*1.6), s: t >= e.t && t <= e.t1 ? .88 : 1};
        }
      } else if (e.kind === 'call'){
        if (!e.done && t >= e.t){ e.done = true; await p.evaluate(fn => __t[fn](), e.fn); }
      } else if (e.kind === 'swipe'){
        /* a real pointer drag on the gradient: the app's own gesture code bends the artwork and commits the change */
        const pre = .3, post = .3;
        if (t >= e.t - pre && t < e.t1 + post){
          const k = clamp01((t - e.t)/(e.t1 - e.t)), v = e.dir === 'down';
          const a = v ? [W*.5, H*.28] : [W*.74, H*.32], z = v ? [W*.5, H*.50] : [W*.26, H*.32];
          const x = a[0] + (z[0] - a[0])*ease(k), y = a[1] + (z[1] - a[1])*ease(k);
          if (!e.down && t >= e.t){ e.down = true; await p.mouse.move(a[0], a[1]); await p.mouse.down(); }
          if (e.down && !e.up) await p.mouse.move(x, y);
          if (e.down && !e.up && t >= e.t1){ e.up = true; await p.mouse.up(); }
          const o = t < e.t ? (t - (e.t - pre))/pre : t > e.t1 ? 1 - (t - e.t1)/post : 1;
          dot = {x, y, o:Math.min(1, o*1.6), s: e.down && !e.up ? .88 : 1};
        }
      }
    }
    const active = ev.some(e => e.kind !== 'call' && t >= e.t - .35 && t < (e.t1 || e.t) + .35);
    if (!active) dot.o = 0;
    await p.evaluate(([d, sc]) => { const el = document.getElementById('fdot'); el.style.transform = `translate(${d.x}px,${d.y}px) scale(${d.s})`; el.style.opacity = d.o;
      if (sc) document.querySelector(sc[0]).scrollLeft = sc[1]; window.__sync(); }, [dot, scroll]);
    if (process.env.LOG && f % 30 === 0) console.log('t', t, JSON.stringify(await p.evaluate(() => ({g:__t.state.grid, d:__t.state.dens, p:__t.state.palName, ph:+__t.phase().toFixed(4)}))));
    if (ONLY ? ONLY.includes(f) : f % EVERY === 0) await p.screenshot({path: `${OUT}/f${String(f).padStart(4,'0')}.png`});
    if (ONLY && f >= Math.max(...ONLY)) break;
    await p.clock.runFor(Math.round((f + 1)*1000/FPS) - Math.round(f*1000/FPS));   /* whole ms, exactly 1000 per 30 frames */
    await p.evaluate(() => window.__sync());
  }
  console.log('end', JSON.stringify(await p.evaluate(() => ({grid: __t.state.grid, dens: __t.state.dens, pal: __t.state.palName}))));
  console.log('errs', errs.slice(0, 5)); await b.close();
})();
