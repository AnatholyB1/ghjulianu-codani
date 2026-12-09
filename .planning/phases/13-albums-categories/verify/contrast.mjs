// Title contrast on a pure white photo under the card scrim (gradient only, no text-shadow credit).
// node contrast.mjs  -> prints before/after for desktop (294px card) and mobile (239px card).
const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const L = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const TEXT = L(0xE8, 0xE4, 0xDC);
const cr = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const alphaAt = (g, frac) => Math.max(0, g.a * (1 - frac / g.stop));   // frac = distance from bottom / card height
const worst = (g, h, lines) => {
  // title box: bottom 12px, line-height 1.15 * 18px = 20.7px per line; worst point = top of the topmost line
  const top = 12 + 20.7 * lines;
  const a = alphaAt(g, top / h);
  const bg = 255 * (1 - a) + 8 * a;
  return { a: +a.toFixed(3), bg: Math.round(bg), ratio: +cr(TEXT, L(bg, bg, bg)).toFixed(2) };
};
const BEFORE = { a: 0.82, stop: 0.58 }, AFTER = JSON.parse(process.env.AFTER ?? '{"a":0.9,"stop":0.76}');
for (const [name, g] of [['before', BEFORE], ['after', AFTER]])
  for (const [dev, h] of [['desktop 294', 294], ['mobile 239', 239]])
    for (const lines of [1, 2]) console.log(name.padEnd(7), dev.padEnd(12), `${lines} line(s)`, JSON.stringify(worst(g, h, lines)));
