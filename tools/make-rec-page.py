"""Build zz_rec.html (the page tools/record-controls.js loads) from index.html.

  python3 tools/make-rec-page.py index.html zz_rec.html [top bottom side] [--local-fonts]

- Safe areas: every env(safe-area-inset-*) gets a fixed value in pt (CSS px), so the UI clears the
  phone mockup's status bar, home indicator and rounded corners. The canvas still fills the screen.
- Hook: window.__t exposes state and a few app functions to the recorder.
- Phase handover: during a look change the outgoing layers can keep their own phase (window.__outOff),
  so the recorder can move the incoming look's phase forward under the wipe without a visible jump.
  This lets a 12 s film run at the live speed (one lap = state.loop = 15 s) and still loop seamlessly.
- --local-fonts: load Geist / Geist Mono from fonts/Geist.woff2 and fonts/GeistMono.woff2 next to the page
  (variable woff2 files from github.com/vercel/geist-font) for sandboxes that can't reach Google Fonts.
"""
import sys

args = [a for a in sys.argv[1:] if not a.startswith('--')]
src, dst = args[0], args[1]
top, bottom, side = (args[2:5] + ['60', '42', '26'][len(args[2:5]):])
html = open(src, encoding='utf-8').read()

def sub(old, new, count=1):
    global html
    n = html.count(old)
    if n != count:
        sys.exit(f'expected {count}x, found {n}x: {old[:70]}')
    html = html.replace(old, new)

for k, v in (('top', top), ('bottom', bottom), ('left', side), ('right', side)):
    html = html.replace(f'env(safe-area-inset-{k},0px)', f'{v}px')
if 'safe-area-inset' in html:
    sys.exit('unhandled safe-area-inset left in the page')

sub('this.draw(layers[i].s, t); }',
    'this.draw(layers[i].s, layers[i].t != null ? layers[i].t : t); }')
sub('  epStep(Math.min(0.05, dt/1000));\n',
    '  epStep(Math.min(0.05, dt/1000));\n  if (!EP.stack.length) window.__outOff = 0;\n')
sub('k:i ? handK(L.t0) : 1, dir:L.dir}));',
    'k:i ? handK(L.t0) : 1, dir:L.dir, t:(ph + (window.__outOff || 0) + 1) % 1}));')

if '--local-fonts' in sys.argv:
    i = html.index('<link rel="stylesheet" href="https://fonts.googleapis.com'); j = html.index('>', i) + 1
    html = html[:i] + """<style>
@font-face{font-family:"Geist";src:url(fonts/Geist.woff2) format("woff2");font-weight:100 900;font-display:block}
@font-face{font-family:"Geist Mono";src:url(fonts/GeistMono.woff2) format("woff2");font-weight:100 900;font-display:block}
</style>""" + html[j:]

hook = """window.__t = {state, resync, lookSnap, restoreLook, closePanel, setGrid, setPalette, setRange, GRIDS, PALETTES,      /* recorder hook (inside the app's IIFE) */
  phase: () => phase,
  jump: d => { phase = (phase + d) % 1; window.__outOff = -d; }};
})();
</script>"""
sub('})();\n</script>', hook)
open(dst, 'w', encoding='utf-8').write(html)
print('ok', dst, 'insets top/bottom/side =', top, bottom, side)
