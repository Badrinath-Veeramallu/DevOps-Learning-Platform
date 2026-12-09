import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..', '..');

const stepEnginePath = path.join(repoRoot, 'web', 'src', 'components', 'animations', 'stepEngine.js');
const { buildFrames, edgeGeometry, DEFAULT_W, DEFAULT_W_MOBILE } = await import(pathToFileURL(stepEnginePath).href);

const desktop = JSON.parse(fs.readFileSync(path.join(repoRoot, 'web', 'src', 'components', 'animations', 'terraform-animations.json'), 'utf8'));
const mobile = JSON.parse(fs.readFileSync(path.join(repoRoot, 'web', 'src', 'components', 'animations', 'terraform-animations.mobile.json'), 'utf8'));
const curriculum = JSON.parse(fs.readFileSync(path.join(repoRoot, 'mobile', 'assets', 'data', 'terraform_curriculum.json'), 'utf8'));

const VALID_KINDS = new Set(['box', 'file', 'pill', 'commit', 'zone', 'code', 'note', 'vol', 'layer']);
const VALID_TONES = new Set(['plain', 'soft', 'brand', 'warn', 'ok', 'bad', 'dim']);
const VALID_EDGE_STYLES = new Set(['base', 'dash', 'ok', 'warn']);

let errors = 0;
function err(...args) {
  errors++;
  console.error('ERROR:', ...args);
}

// 1. Check curriculum mapping 1-to-1
const dSubs = new Map();
const mSubs = new Map();
for (const m of desktop.modules) for (const s of m.subtopics) dSubs.set(s.id, s);
for (const m of mobile.modules) for (const s of m.subtopics) mSubs.set(s.id, s);

if (dSubs.size !== mSubs.size) {
  err(`Desktop subtopic count (${dSubs.size}) != Mobile (${mSubs.size})`);
}

let currSectionCount = 0;
for (const mod of curriculum) {
  for (const sec of mod.sections) {
    currSectionCount++;
    const key = `${mod.number}.${sec.number}`;
    const d = dSubs.get(key);
    const mob = mSubs.get(key);
    if (!d) err(`Missing desktop animation for curriculum section ${key} (${sec.title})`);
    if (!mob) err(`Missing mobile animation for curriculum section ${key} (${sec.title})`);
    if (d && mob) {
      if (d.title !== mob.title) err(`${key}: title mismatch "${d.title}" vs "${mob.title}"`);
      if (d.steps.length !== mob.steps.length) err(`${key}: step count mismatch ${d.steps.length} vs ${mob.steps.length}`);
      for (let i = 0; i < d.steps.length; i++) {
        if (d.steps[i].say !== mob.steps[i].say) err(`${key} step ${i + 1}: say mismatch`);
        const dt = JSON.stringify(d.steps[i].term || []);
        const mt = JSON.stringify(mob.steps[i].term || []);
        if (dt !== mt) err(`${key} step ${i + 1}: terminal mismatch ${dt} vs ${mt}`);
      }
    }
  }
}

console.log(`Curriculum sections: ${currSectionCount}, Desktop animations: ${dSubs.size}, Mobile animations: ${mSubs.size}`);

// 2. Geometry & schema check helper
function approxRect(a, stage) {
  const isMob = stage.w < 600;
  const sx = stage.w / 100;
  const sy = stage.h / 100;
  const cx = a.x * sx;
  const cy = a.y * sy;
  let hw, hh;
  if (a.k === 'zone') {
    hw = ((a.w || 30) * sx) / 2;
    hh = ((a.h || 40) * sy) / 2;
  } else if (isMob) {
    const wp = ((a.w ?? DEFAULT_W_MOBILE[a.k] ?? 36) * stage.w) / 100;
    if (a.k === 'pill' || a.k === 'note') {
      const full = String(a.text || '').length * 6.5 + 24;
      const w = a.w ? wp : Math.min(full, stage.w * 0.9);
      hw = w / 2;
      hh = 14;
    } else if (a.k === 'code') {
      hw = wp / 2;
      hh = ((a.lines || []).length * 14 + 34) / 2;
    } else if (a.k === 'commit') {
      hw = wp / 2;
      hh = wp / 2;
    } else {
      hw = wp / 2;
      hh = a.k === 'file' ? 24 : a.k === 'vol' ? 28 : 26;
    }
  } else {
    const w = a.w ?? DEFAULT_W[a.k] ?? 16;
    if (a.k === 'pill' || a.k === 'note') {
      hw = (String(a.text || '').length * 7.2 + 30) / 2;
      hh = 13;
    } else if (a.k === 'code') {
      hw = w * 5;
      hh = ((a.lines || []).length * 10 + 26);
    } else {
      hw = w * 5;
      hh = a.k === 'vol' ? 32 : 26;
    }
  }
  return { l: cx - hw, t: cy - hh, r: cx + hw, b: cy + hh };
}

function checkSet(label, pkg, defaultStage) {
  for (const mod of pkg.modules) {
    for (const sub of mod.subtopics) {
      const stage = sub.stage ? { w: sub.stage.w || sub.stage.width, h: sub.stage.h || sub.stage.height } : defaultStage;
      if (!sub.steps || sub.steps.length < 2) err(`${label} ${sub.id}: fewer than 2 steps`);
      const frames = buildFrames(sub.steps);
      frames.forEach((f, idx) => {
        if (!f.say || !f.say.trim()) err(`${label} ${sub.id} step ${idx + 1}: empty say caption`);
        const vis = [];
        for (const [aid, a] of Object.entries(f.actors)) {
          if (a.hide) continue;
          if (!VALID_KINDS.has(a.k)) err(`${label} ${sub.id} step ${idx + 1}: invalid kind "${a.k}" on ${aid}`);
          if (a.tone && !VALID_TONES.has(a.tone)) err(`${label} ${sub.id} step ${idx + 1}: invalid tone "${a.tone}" on ${aid}`);
          const r = approxRect(a, stage);
          if (r.l < -4 || r.t < -4 || r.r > stage.w + 4 || r.b > stage.h + 4) {
            err(`${label} ${sub.id} step ${idx + 1}: actor "${aid}" (${a.k}) out of stage [${Math.round(r.l)},${Math.round(r.t)},${Math.round(r.r)},${Math.round(r.b)}] on ${stage.w}x${stage.h}`);
          }
          if (a.k !== 'zone') vis.push({ aid, a, r });
        }
        // Check overlaps among non-zone visible actors
        for (let i = 0; i < vis.length; i++) {
          for (let j = i + 1; j < vis.length; j++) {
            const A = vis[i], B = vis[j];
            const ox = Math.min(A.r.r, B.r.r) - Math.max(A.r.l, B.r.l);
            const oy = Math.min(A.r.b, B.r.b) - Math.max(A.r.t, B.r.t);
            if (ox > 4 && oy > 4) {
              err(`${label} ${sub.id} step ${idx + 1}: overlap between "${A.aid}" and "${B.aid}" (${Math.round(ox)}x${Math.round(oy)}px)`);
            }
          }
        }
        // Check edges
        for (const edge of f.edges) {
          const [from, to, lbl, st] = edge;
          if (st && !VALID_EDGE_STYLES.has(st)) err(`${label} ${sub.id} step ${idx + 1}: invalid edge style "${st}"`);
          const A = f.actors[from], B = f.actors[to];
          if (!A || !B) {
            err(`${label} ${sub.id} step ${idx + 1}: edge refers to unknown actor ${from} -> ${to}`);
            continue;
          }
          if (A.hide || B.hide) continue;
          const g = edgeGeometry(A, B, stage);
          if (!g) {
            err(`${label} ${sub.id} step ${idx + 1}: edgeGeometry null (too close) ${from} -> ${to}`);
          } else {
            const len = Math.hypot(g.x2 - g.x1, g.y2 - g.y1);
            if (len < 12) {
              err(`${label} ${sub.id} step ${idx + 1}: edge too short (${Math.round(len)}px) ${from} -> ${to}`);
            }
          }
        }
      });
    }
  }
}

checkSet('DESKTOP', desktop, { w: 1000, h: 400 });
checkSet('MOBILE', mobile, { w: 360, h: 560 });

console.log(`Validation finished with ${errors} errors.`);
if (errors > 0) process.exit(1);
