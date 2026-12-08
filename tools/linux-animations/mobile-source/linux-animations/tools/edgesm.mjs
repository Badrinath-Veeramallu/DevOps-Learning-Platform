import fs from 'fs';
import { buildFrames, edgeGeometry } from './stepEngine.mjs';
const d = JSON.parse(fs.readFileSync('linux-animations.mobile.json'));
let bad = 0, total = 0;
for (const m of d.modules) for (const s of m.subtopics) {
  const frames = buildFrames(s.steps);
  frames.forEach((f, i) => f.edges.forEach(([a, b]) => {
    const A = f.actors[a], B = f.actors[b];
    if (!A || !B) { console.log(s.id, i + 1, 'unknown actor', a, b); bad++; return; }
    if (A.hide || B.hide) return; total++;
    if (!edgeGeometry(A, B, s.stage)) { console.log(s.id, 'step', i + 1, 'edge not drawn', a, '->', b); bad++; }
  }));
}
console.log('phone edges checked', total, 'problems', bad);
