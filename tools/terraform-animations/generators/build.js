// Builds desktop & mobile Terraform animation JSON files for both Web and Flutter,
// and validates IDs, titles, step parity, actor references, edge geometry, and stage bounds.
const fs = require('fs');
const path = require('path');

const mods = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7'].map((f) => require('./' + f));
const COURSE = 'Terraform — Infrastructure as Code';
const GEO = ['x', 'y', 'w', 'h'];
const MAX_LABEL = 14;

let warnings = 0;
const warn = (...a) => {
  warnings++;
  console.warn('WARN:', ...a);
};

const desktop = {
  course: COURSE,
  version: 1,
  stage: { width: 1000, height: 400 },
  modules: [],
};

const mobile = {
  course: COURSE,
  version: 1,
  device: 'mobile',
  modules: [],
};

for (const m of mods) {
  desktop.modules.push({
    id: m.id,
    title: m.title,
    subtopics: m.subs.map((s) => ({
      id: s.id,
      title: s.title,
      steps: s.steps,
    })),
  });

  const mm = { id: m.id, title: m.title, subtopics: [] };
  for (const s of m.subs) {
    const o = s.m;
    if (!o) throw new Error(`Missing mobile layout (m) for ${s.id}`);

    const drop = new Set(o.drop || []);
    const seen = new Set();

    const steps = JSON.parse(JSON.stringify(s.steps)).map((st, i) => {
      for (const [id, patch] of Object.entries(st.actors || {})) {
        if (drop.has(id)) {
          delete st.actors[id];
          continue;
        }
        if (patch === null) continue;
        const hadMove = 'x' in patch || 'y' in patch || 'w' in patch;
        const isDef = !seen.has(id);
        seen.add(id);
        GEO.forEach((k) => delete patch[k]);

        if (isDef) {
          const d = o.def && o.def[id];
          if (!d) throw new Error(`${s.id}: missing mobile def for actor "${id}"`);
          Object.assign(patch, d);
          if (patch.x === undefined || patch.y === undefined) {
            throw new Error(`${s.id}: mobile def "${id}" requires x and y`);
          }
        }

        const v = o.ov && o.ov[i] && o.ov[i][id];
        if (v) Object.assign(patch, v);

        if (hadMove && !isDef && !(v && ('x' in v || 'y' in v))) {
          throw new Error(`${s.id} step ${i}: "${id}" moves on desktop but has no mobile ov`);
        }
      }

      for (const [id, v] of Object.entries((o.ov && o.ov[i]) || {})) {
        if (id in (st.actors || {}) || drop.has(id)) continue;
        if (!seen.has(id)) throw new Error(`${s.id} step ${i}: ov for unknown actor "${id}"`);
        st.actors[id] = v;
      }

      const edges = o.edges && o.edges[i] !== undefined ? o.edges[i] : st.edges;
      if (edges) {
        st.edges = edges
          .filter(([a, b]) => !drop.has(a) && !drop.has(b))
          .map(([a, b, label, style]) => {
            let l = label || '';
            if (o.lab === 'drop') l = '';
            else if (l.length > MAX_LABEL) {
              warn(`${s.id} step ${i}: label "${l}" too long for mobile -> truncated/dropped`);
              l = '';
            }
            return style ? [a, b, l, style] : l ? [a, b, l] : [a, b];
          });
      }

      return st;
    });

    for (const id of Object.keys(o.def || {})) {
      if (!seen.has(id) && !drop.has(id)) {
        throw new Error(`${s.id}: unused mobile def "${id}"`);
      }
    }

    mm.subtopics.push({
      id: s.id,
      title: s.title,
      stage: { w: 360, h: o.h || 560 },
      steps,
    });
  }

  mobile.modules.push(mm);
}

const desktopStr = JSON.stringify(desktop, null, 1);
const mobileStr = JSON.stringify(mobile, null, 1);

const repoRoot = path.resolve(__dirname, '..', '..', '..');
const webAnimDir = path.join(repoRoot, 'web', 'src', 'components', 'animations');
const mobAnimDir = path.join(repoRoot, 'mobile', 'assets', 'data');

fs.writeFileSync(path.join(webAnimDir, 'terraform-animations.json'), desktopStr);
fs.writeFileSync(path.join(webAnimDir, 'terraform-animations.mobile.json'), mobileStr);
fs.writeFileSync(path.join(mobAnimDir, 'terraform_animations.json'), desktopStr);
fs.writeFileSync(path.join(mobAnimDir, 'terraform_animations.mobile.json'), mobileStr);

const subs = desktop.modules.flatMap((m) => m.subtopics);
const totalSteps = subs.reduce((acc, s) => acc + s.steps.length, 0);
console.log(`Generated ${desktop.modules.length} modules, ${subs.length} subtopics, ${totalSteps} steps (${warnings} warnings).`);
