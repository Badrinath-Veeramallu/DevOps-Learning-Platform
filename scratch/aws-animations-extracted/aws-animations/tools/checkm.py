import json, sys, os
from playwright.sync_api import sync_playwright
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH','/opt/pw-browsers')
widths = [int(x) for x in sys.argv[1].split(',')] if len(sys.argv)>1 else [360]
only = sys.argv[2] if len(sys.argv)>2 else None
JS = """
() => {
  const root = document.querySelector('.sa');
  if (!root.classList.contains('is-compact')) return [['NOT-COMPACT']];
  const stage = document.querySelector('.sa-stage').getBoundingClientRect();
  const rel = (r) => ({l:r.left-stage.left,t:r.top-stage.top,r:r.right-stage.left,b:r.bottom-stage.top});
  const out = [];
  const els = [...document.querySelectorAll('.sa-a')].filter(e => !e.classList.contains('is-hidden'));
  const info = els.map(e => { const t = e.querySelector('.sa-text'); return { id:(t?t.textContent:e.textContent).slice(0,22), k:([...e.classList].find(c=>/^sa-(file|box|pill|commit|zone|code|vol|layer)$/.test(c))||'sa-box').slice(3), r:rel(e.getBoundingClientRect()), el:e }; });
  const hit = (a,b,m=3) => Math.min(a.r,b.r)-Math.max(a.l,b.l)>m && Math.min(a.b,b.b)-Math.max(a.t,b.t)>m;
  for (const a of info) {
    if (a.r.l < -1 || a.r.t < -1 || a.r.r > stage.width+1 || a.r.b > stage.height+1) out.push(['OUT-OF-STAGE', a.k+':'+a.id]);
    const cs = getComputedStyle(a.el);
    const fs = parseFloat(cs.fontSize);
    for (const n of a.el.querySelectorAll('.sa-text,.sa-sub')) {
      if (n.scrollWidth > n.clientWidth + 2 && getComputedStyle(n).display!=='inline') out.push(['TEXT-CLIP', a.k+':'+a.id]);
      const f = parseFloat(getComputedStyle(n).fontSize); if (f < 8.4) out.push(['TINY-TEXT '+f.toFixed(1)+'px', a.k+':'+a.id]);
    }
    if (a.k==='pill') { const h=a.r.b-a.r.t; if (h > fs*2.05*1.3) out.push(['PILL-WRAPS', a.id, Math.round(h)+'px']); }
    // words forced to break mid-word
    for (const n of a.el.querySelectorAll('.sa-text,.sa-sub')) {
      const old = n.style.overflowWrap; n.style.overflowWrap='normal';
      if (n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).display!=='inline') out.push(['WORD-BREAK', a.k+':'+a.id]);
      if (getComputedStyle(n).display==='inline' && a.el.scrollWidth > a.el.clientWidth + 1) out.push(['WORD-BREAK', a.k+':'+a.id]);
      n.style.overflowWrap=old;
    }
  }
  for (let i=0;i<info.length;i++) for (let j=i+1;j<info.length;j++) { const a=info[i],b=info[j]; if (a.k==='zone'||b.k==='zone') continue; if (hit(a.r,b.r)) out.push(['OVERLAP', a.k+':'+a.id, b.k+':'+b.id]); }
  const zones = info.filter(a=>a.k==='zone');
  for (const a of info) if (a.k!=='zone') for (const z of zones) {
    const ox=Math.min(a.r.r,z.r.r)-Math.max(a.r.l,z.r.l), oy=Math.min(a.r.b,z.r.b)-Math.max(a.r.t,z.r.t); const area=(a.r.r-a.r.l)*(a.r.b-a.r.t);
    if (ox>0&&oy>0&&ox*oy>0.05*area&&ox*oy<0.97*area) out.push(['STRADDLES-ZONE', a.k+':'+a.id, z.id]);
  }
  // zone label text must not touch other actors
  for (const z of zones) { const lb=z.el.querySelector('.sa-zone-label'); if(!lb) continue; const lr=rel(lb.getBoundingClientRect());
    for (const b of info) if (b!==z && b.k!=='zone' && hit(lr,b.r,1)) out.push(['ZONE-LABEL-HIT', z.id, b.k+':'+b.id]); }
  // edge labels
  document.querySelectorAll('.sa-edge text').forEach(tx => { const tr=rel(tx.getBoundingClientRect());
    for (const b of info) if (b.k!=='zone' && hit(tr,b.r,1)) out.push(['LABEL-OVER-ACTOR', tx.textContent, b.k+':'+b.id]);
    for (const z of zones) { const near=(v,w)=>Math.abs(v-w)<7; const inside=(x,y)=>x>z.r.l&&x<z.r.r&&y>z.r.t&&y<z.r.b;
      const onBorder = [[tr.l,tr.t],[tr.r,tr.t],[tr.l,tr.b],[tr.r,tr.b]].some(([x,y])=>inside(x,y)) && [[tr.l,tr.t],[tr.r,tr.t],[tr.l,tr.b],[tr.r,tr.b]].some(([x,y])=>!inside(x,y));
      if (onBorder) out.push(['LABEL-ON-ZONE-BORDER', tx.textContent, z.id]); }
    if (tr.l<0||tr.r>stage.width||tr.t<0||tr.b>stage.height) out.push(['LABEL-OUT', tx.textContent]); });
  // edge lines through other actors
  const sx=stage.width/360;
  document.querySelectorAll('.sa-edge line').forEach(ln => { const vb=document.querySelector('.sa-edges').viewBox.baseVal; const kx=stage.width/vb.width, ky=stage.height/vb.height;
    const x1=+ln.getAttribute('x1'),y1=+ln.getAttribute('y1'),x2=+ln.getAttribute('x2'),y2=+ln.getAttribute('y2');
    for (const b of info) if (b.k!=='zone') for (let t=0.1;t<=0.9;t+=0.05){ const px=(x1+(x2-x1)*t)*kx, py=(y1+(y2-y1)*t)*ky; if(px>b.r.l+2&&px<b.r.r-2&&py>b.r.t+2&&py<b.r.b-2){ out.push(['EDGE-CROSSES', b.k+':'+b.id]); break; } }
    const len=Math.hypot((x2-x1)*kx,(y2-y1)*ky); if (len<18) out.push(['EDGE-TOO-SHORT', Math.round(len)+'px']); });
  // code lines that wrap
  for (const a of info) if (a.k==='code') for (const ln of a.el.querySelectorAll('.sa-ln')) { if (ln.scrollHeight > parseFloat(getComputedStyle(ln).lineHeight)*1.4) { out.push(['CODE-LINE-WRAPS', ln.textContent.slice(0,30)]); break; } }
  return out;
}
"""
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(viewport={'width': 1100, 'height': 1000})
    pg.goto('file:///home/claude/aws/test/index.html')
    pg.add_style_tag(content='*,*::before,*::after{transition:none!important;animation:none!important}')
    ids = pg.evaluate('window.__subs'); total = 0
    for W in widths:
        pg.evaluate(f'window.__setW({W})'); pg.set_viewport_size({'width': W, 'height': 1000}); pg.wait_for_timeout(100)
        for sid in ids:
            if only and sid != only: continue
            pg.evaluate(f'window.__setId("{sid}")'); pg.wait_for_timeout(60)
            n = len(pg.query_selector_all('.sa-dots button')) or int(pg.evaluate('document.querySelector(".sa-count").textContent.split("/")[1]'))
            pg.click('.sa-ctrl button[aria-label="Restart"]')
            for i in range(n):
                pg.wait_for_timeout(30)
                seen=set()
                for it in pg.evaluate(JS):
                    k=tuple(it)
                    if k in seen: continue
                    seen.add(k); total+=1; print(f'[{W}px] {sid} step {i+1}: {" | ".join(it)}')
                if i<n-1: pg.click('.sa-ctrl button[aria-label="Next step"]')
    print('TOTAL issues', total); br.close()
