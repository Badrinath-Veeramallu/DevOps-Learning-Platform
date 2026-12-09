// DSL helpers for Terraform animations matching the DevOps Learning Platform schema.
const opt = (o, extra) => {
  for (const k in extra) {
    if (extra[k] !== undefined && extra[k] !== null && extra[k] !== '') {
      o[k] = extra[k];
    }
  }
  return o;
};

exports.Z = (text, x, y, w, h, tone) => opt({ k: 'zone', text, x, y, w, h }, { tone });
exports.F = (text, x, y, tone, sub, w) => opt({ k: 'file', text, x, y }, { tone, sub, w });
exports.B = (text, x, y, tone, sub, w) => opt({ k: 'box', text, x, y }, { tone, sub, w });
exports.P = (text, x, y, tone, ic) => opt({ k: 'pill', text, x, y }, { tone, ic });
exports.C = (text, x, y, tone, sub, w) => opt({ k: 'commit', text, x, y }, { tone, sub, w });
exports.V = (text, x, y, tone, sub, w) => opt({ k: 'vol', text, x, y }, { tone, sub, w });
exports.L = (text, x, y, tone, sub, w) => opt({ k: 'layer', text, x, y }, { tone, sub, w });
exports.N = (text, x, y, tone, w) => opt({ k: 'note', text, x, y }, { tone, w });
exports.K = (title, lines, x, y, w) => opt({ k: 'code', title, lines, x, y }, { w });

exports.S = (say, actors, extra = {}) => ({ say, actors, ...extra });

exports.chain = (ids, st, label) =>
  ids.slice(1).map((b, i) => (st ? [ids[i], b, label || '', st] : [ids[i], b]));

exports.g = (x, y, w, h, extra) => ({
  x,
  y,
  ...(w ? { w } : {}),
  ...(h ? { h } : {}),
  ...(extra || {}),
});
