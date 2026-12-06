// node build.js -> ../aws-animations.json (desktop) + ../aws-animations.mobile.json (phone, 360 x h canvas)
// Each subtopic: { id, title, steps, m } where m = phone layout:
//   h    canvas height          def   first-appearance geometry/text per actor id
//   ov   per-step overrides { stepIndex: { actorId: {...} } } (moves, text changes, phone-only patches)
//   drop actor ids only for desktop     edges  per-step replacement edges     lab 'drop' = no edge labels
const fs = require('fs'), path = require('path');
const mods = ['l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7'].map((f) => require('./' + f));
const COURSE = 'AWS Essentials for Docker';
const GEO = ['x', 'y', 'w', 'h'];
const MAX_LABEL = 14;
let warnings = 0; const warn = (...a) => { warnings++; console.warn('WARN', ...a); };

const desktop = { course: COURSE, version: 1, stage: { width: 1000, height: 400 }, modules: [] };
const mobile = { course: COURSE, version: 1, device: 'mobile', modules: [] };
for (const m of mods) {
  desktop.modules.push({ id: m.id, title: m.title, subtopics: m.subs.map((s) => ({ id: s.id, title: s.title, steps: s.steps })) });
  const mm = { id: m.id, title: m.title, subtopics: [] };
  for (const s of m.subs) {
    const o = s.m; if (!o) throw new Error('no phone layout for ' + s.id);
    const drop = new Set(o.drop || []); const seen = new Set();
    const steps = JSON.parse(JSON.stringify(s.steps)).map((st, i) => {
      for (const [id, patch] of Object.entries(st.actors || {})) {
        if (drop.has(id)) { delete st.actors[id]; continue; }
        if (patch === null) continue;
        const hadMove = 'x' in patch || 'y' in patch || 'w' in patch;
        const isDef = !seen.has(id); seen.add(id);
        GEO.forEach((k) => delete patch[k]);
        if (isDef) {
          const d = o.def && o.def[id];
          if (!d) throw new Error(`${s.id}: no phone def for actor "${id}"`);
          Object.assign(patch, d);
          if (patch.x === undefined || patch.y === undefined) throw new Error(`${s.id}: def "${id}" needs x,y`);
        }
        const v = o.ov && o.ov[i] && o.ov[i][id];
        if (v) Object.assign(patch, v);
        if (hadMove && !isDef && !(v && ('x' in v || 'y' in v))) throw new Error(`${s.id} step ${i}: "${id}" moves on desktop but has no phone ov`);
      }
      for (const [id, v] of Object.entries((o.ov && o.ov[i]) || {})) {
        if (id in st.actors || drop.has(id)) continue;
        if (!seen.has(id)) throw new Error(`${s.id} step ${i}: ov for unknown actor "${id}"`);
        st.actors[id] = v;
      }
      let edges = o.edges && o.edges[i] !== undefined ? o.edges[i] : st.edges;
      if (edges) {
        st.edges = edges.filter(([a, b]) => !drop.has(a) && !drop.has(b)).map(([a, b, label, style]) => {
          let l = label || '';
          if (o.lab === 'drop') l = '';
          else if (l.length > MAX_LABEL) { warn(`${s.id} step ${i}: label "${l}" too long for phone -> dropped`); l = ''; }
          return style ? [a, b, l, style] : l ? [a, b, l] : [a, b];
        });
      }
      return st;
    });
    for (const id of Object.keys(o.def || {})) if (!seen.has(id) && !drop.has(id)) throw new Error(`${s.id}: unused phone def ${id}`);
    mm.subtopics.push({ id: s.id, title: s.title, stage: { w: 360, h: o.h || 640 }, steps });
  }
  mobile.modules.push(mm);
}
fs.writeFileSync(path.join(__dirname, '..', 'aws-animations.json'), JSON.stringify(desktop, null, 1));
fs.writeFileSync(path.join(__dirname, '..', 'aws-animations.mobile.json'), JSON.stringify(mobile, null, 1));
const n = desktop.modules.flatMap((m) => m.subtopics);
console.log(`${desktop.modules.length} lessons, ${n.length} subtopics, ${n.reduce((a, s) => a + s.steps.length, 0)} steps, ${warnings} warnings`);
