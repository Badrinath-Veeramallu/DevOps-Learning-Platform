// node build-mobile.js  ->  ../linux-animations.mobile.json  (360 px wide portrait canvas, same steps / captions / terminal lines)
// Steps come from the desktop JSON. Mobile files only say WHERE things go (and a few text tweaks):
//   h      canvas height (canvas is 360 x h)
//   def    first-appearance override per actor id: [x,y,w,h] or {x,y,w,h,k,text,sub,...}
//   ov     per-step patch override { stepIndex: { actorId: {...} } }   (moves, text changes)
//   drop   actor ids that only exist on desktop
//   edges  per-step replacement edge list { stepIndex: [[from,to,label,style],...] }
//   lab    'drop' = remove all edge labels for this subtopic
const fs = require('fs'), path = require('path');
const desktop = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'linux-animations.json'), 'utf8'));
const MOBILE = Object.assign({}, ...['m1', 'm2', 'm3', 'm4', 'm5', 'm6'].map((f) => require('./mobile/' + f)));
const GEO = ['x', 'y', 'w', 'h'];
const norm = (d) => (Array.isArray(d) ? Object.fromEntries(GEO.map((k, i) => [k, d[i]]).filter(([, v]) => v !== undefined && v !== 0 && v !== null)) : d);
const MAX_LABEL = 14;
let warnings = 0;
const warn = (...a) => { warnings++; console.warn('WARN', ...a); };

const out = { course: desktop.course, version: 1, device: 'mobile', modules: [] };
for (const m of desktop.modules) {
  const mm = { id: m.id, title: m.title, subtopics: [] };
  for (const s of m.subtopics) {
    const o = MOBILE[s.id];
    if (!o) throw new Error('no mobile layout for ' + s.id);
    const drop = new Set(o.drop || []);
    const seen = new Set();
    const steps = JSON.parse(JSON.stringify(s.steps)).map((st, i) => {
      for (const [id, patch] of Object.entries(st.actors || {})) {
        if (drop.has(id)) { delete st.actors[id]; continue; }
        if (patch === null) continue;
        const hadMove = 'x' in patch || 'y' in patch || 'w' in patch;
        const isDef = !seen.has(id); seen.add(id);
        GEO.forEach((k) => delete patch[k]);
        if (isDef) {
          const d = o.def && o.def[id];
          if (!d) throw new Error(`${s.id}: no mobile def for actor "${id}"`);
          Object.assign(patch, norm(d));
          if (patch.x === undefined || patch.y === undefined) throw new Error(`${s.id}: def "${id}" needs x,y`);
        }
        const v = o.ov && o.ov[i] && o.ov[i][id];
        if (v) Object.assign(patch, norm(v));
        if (hadMove && !isDef && !(v && ('x' in v || 'y' in v))) throw new Error(`${s.id} step ${i}: actor "${id}" moves on desktop but has no mobile ov`);
      }
      // overrides for actors the desktop step does not touch (e.g. phone-only text changes)
      for (const [id, v] of Object.entries((o.ov && o.ov[i]) || {})) {
        if (id in st.actors || drop.has(id)) continue;
        if (!seen.has(id)) throw new Error(`${s.id} step ${i}: ov for unknown actor "${id}"`);
        st.actors[id] = norm(v);
      }
      // edges
      let edges = o.edges && o.edges[i] !== undefined ? o.edges[i] : st.edges;
      if (edges) {
        edges = edges.filter(([a, b]) => !drop.has(a) && !drop.has(b)).map((e) => {
          const [a, b, label, style] = e;
          let l = label || '';
          if (o.lab === 'drop') l = '';
          else if (l.length > MAX_LABEL) { warn(`${s.id} step ${i}: edge label too long for phone (${l}) -> dropped`); l = ''; }
          return style ? [a, b, l, style] : l ? [a, b, l] : [a, b];
        });
        st.edges = edges;
      }
      return st;
    });
    for (const id of seen) if (!(o.def && o.def[id])) throw new Error(`${s.id}: unused def ${id}`);
    mm.subtopics.push({ id: s.id, title: s.title, stage: { w: 360, h: o.h || 640 }, steps });
  }
  out.modules.push(mm);
}
fs.writeFileSync(path.join(__dirname, '..', 'linux-animations.mobile.json'), JSON.stringify(out, null, 1));
const subs = out.modules.flatMap((m) => m.subtopics);
console.log(`mobile: ${subs.length} subtopics, ${subs.reduce((a, s) => a + s.steps.length, 0)} steps, ${warnings} warnings`);
