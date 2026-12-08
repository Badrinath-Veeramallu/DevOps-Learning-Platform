const g = (x, y, w, h, extra) => Object.assign({ x, y, ...(w ? { w } : {}), ...(h ? { h } : {}) }, extra || {});
const tile = (x, y) => g(x, y, 24, 0, { k: 'file' });
module.exports = {
'02.1': { h: 520, def: { u: g(17, 14, 30), g: g(83, 14, 30), o: g(50, 14, 30), f: g(50, 56, 36) } },
'02.2': { h: 640, drop: ['po', 'pg', 'pt'],
  def: { hd: g(50, 5), c0: g(50, 17, 26, 0, { k: 'file' }), zo: g(50, 40, 92, 22), zg: g(50, 64, 92, 22), zt: g(50, 88, 92, 22),
    c1: tile(22, 40), c2: tile(50, 40), c3: tile(78, 40), c4: tile(22, 64), c5: tile(50, 64), c6: tile(78, 64), c7: tile(22, 88), c8: tile(50, 88), c9: tile(78, 88) },
  ov: { 3: { zo: { text: 'Owner · read, write, run' }, zg: { text: 'Group · read and run' }, zt: { text: 'Others · read only' } } } },
'02.3': { h: 520, def: { r: g(18, 16, 28), w: g(50, 16, 28), x: g(82, 16, 28), s1: g(50, 42), s2: g(50, 54), a: g(50, 16, 56), pa: g(50, 30), b: g(50, 48, 56), pb: g(50, 62) } },
'02.4': { h: 520, def: { f: g(50, 14, 40), st: g(50, 30), n: g(50, 50, 40), lg: g(50, 72) } },
'02.5': { h: 480, def: { f: g(50, 52, 56), o: g(24, 14, 40), g: g(76, 14, 40), pt: g(50, 82) } },
'02.6': { h: 640, def: { u: g(24, 10, 40), rt: g(76, 10, 40), z: g(50, 66, 92, 40), f1: g(22, 72, 28), f2: g(50, 72, 28), f3: g(78, 72, 28), w: g(50, 95, 0, 0, { text: 'Verify commands and paths first' }) } },
};
