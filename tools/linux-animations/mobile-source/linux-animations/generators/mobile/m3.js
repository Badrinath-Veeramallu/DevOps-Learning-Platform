const g = (x, y, w, h, extra) => Object.assign({ x, y, ...(w ? { w } : {}), ...(h ? { h } : {}) }, extra || {});
module.exports = {
'03.1': { h: 560, def: { c1: g(18, 12, 28, 0, { k: 'box' }), c2: g(50, 12, 28, 0, { k: 'box' }), c3: g(82, 12, 28, 0, { k: 'box' }), pd: g(50, 30), p: g(50, 64, 94) } },
'03.2': { h: 520, def: { you: g(50, 12, 30), app: g(50, 48, 62), ig: g(50, 78) },
  edges: { 1: [['you', 'app', 'kill 2450', 'ok']], 2: [['you', 'app', 'kill 2450', 'dash']], 3: [['you', 'app', 'kill -9 2450', 'warn']] } },
'03.3': { h: 640, def: { sd: g(22, 50, 34), s1: g(72, 18, 50), s2: g(72, 50, 50), s3: g(72, 82, 50), tip: g(50, 95) } },
'03.4': { h: 440, def: { n: g(50, 16, 52), a: g(28, 44), b: g(72, 44), c: g(28, 58), d: g(72, 58) } },
'03.5': { h: 480, def: { n: g(50, 16, 56), b: g(50, 46, 56), ok: g(50, 76) }, edges: { 2: [['b', 'n', 'at boot', 'dash']], 3: [['b', 'n', 'at boot', 'ok']] } },
'03.6': { h: 560, def: { ng: g(50, 10, 48), jr: g(50, 30, 56), p: g(50, 70, 94) } },
'03.7': { h: 640, def: { s1: g(50, 9, 64), s2: g(50, 22, 64), s3: g(50, 35, 64), p: g(50, 72, 94) },
  ov: { 1: { p: { lines: ['nginx[903]: starting up', ['nginx[903]: bind() to 0.0.0.0:80', 'hl'], ['  failed (98: Address in use)', 'hl'], 'nginx[903]: exiting'] } } } },
};
