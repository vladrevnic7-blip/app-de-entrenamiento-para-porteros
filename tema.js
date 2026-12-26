// Paleta de la app a partir de los dos colores del equipo. Todo se calcula en OKLCH y se corrige hasta cumplir contraste AA.
const Tema = (() => {
  const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, gam = v => Math.round(255 * Math.max(0, Math.min(1, v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055)));
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), hex = a => '#' + a.map(v => v.toString(16).padStart(2, '0')).join('');
  function lch(h) {
    const [r, g, b] = rgb(h).map(lin), l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459084 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    const L = .2104542553 * l + .793617785 * m - .0040720468 * s, a = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, B = .0259040371 * l + .7827717662 * m - .808675766 * s;
    return { L, C: Math.hypot(a, B), h: (Math.atan2(B, a) * 180 / Math.PI + 360) % 360 };
  }
  const raw = (L, C, h) => { const a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180), l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3; return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s]; };
  // Baja el croma hasta entrar en sRGB, para no cambiar el tono
  function ok(L, C, h) { let c = C, v = raw(L, c, h); while (c > .002 && v.some(x => x < -.002 || x > 1.002)) v = raw(L, c -= .004, h); return hex(v.map(gam)); }
  const lum = h => { const [r, g, b] = rgb(h).map(lin); return .2126 * r + .7152 * g + .0722 * b; }, contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const gap = (a, b) => Math.abs((a - b + 540) % 360 - 180), DEF = ['#0b7a50', '#e8a413'];
  const valid = c => /^#[0-9a-f]{6}$/i.test(c || '');
  const until = (L, step, C, h, test) => { let v = ok(L, C, h); for (let i = 0; i < 60 && !test(v); i++) v = ok(L = Math.max(.05, Math.min(.98, L + step)), C, h); return v; };

  function build(colors) {
    const c1 = lch(valid(colors?.[0]) ? colors[0] : DEF[0]), c2 = lch(valid(colors?.[1]) ? colors[1] : valid(colors?.[0]) ? '#ffffff' : DEF[1]);
    const grey1 = c1.C < .045, grey2 = c2.C < .045, main = grey1 && !grey2 ? c2 : c1, grey = grey1 && grey2, h = grey ? 255 : main.h, warm = h > 55 && h < 125;
    // Superficies casi neutras, con un matiz mínimo del club: el color se reserva para lo que importa
    const tint = grey ? .003 : warm || gap(h, 28) < 44 ? .006 : Math.min(.012, main.C * .08), t = {};
    t.bg = ok(.158, tint, h); t.s1 = ok(.203, tint, h); t.s2 = ok(.25, tint * 1.1, h); t.line = ok(.325, tint * 1.2, h);
    t.ink = ok(.965, Math.min(.012, tint), h); t.mute = until(.74, .01, Math.min(.03, tint), h, v => contrast(v, t.s2) >= 4.6);
    // Campo: el color del club en profundo. Un amarillo no se oscurece bien: manda el segundo color o el grafito
    const f = grey1 || (warm && !grey2 && !(c2.h > 55 && c2.h < 125)) ? (grey1 ? null : c2) : warm ? null : c1;
    t.field = f ? until(Math.min(.43, Math.max(.33, f.L)), -.01, Math.min(.145, f.C), f.h, v => contrast(v, '#ffffff') >= 7.4) : ok(.3, tint * 1.2, h);
    const fl = lch(t.field); t.field2 = ok(Math.max(.2, fl.L - .11), fl.C * .8, fl.h); t.rail = ok(Math.max(.17, fl.L - .17), fl.C * .62, fl.h);
    // Acento: el color más vivo del club, aclarado solo lo necesario para verse sobre los paneles
    t.act = grey ? ok(.93, .004, h) : until(Math.max(.56, main.L), .01, main.C, h, v => contrast(v, t.s2) >= 3.1);
    if (!grey && main.L < .64) { const d = until(lch(t.act).L, -.005, main.C, h, v => contrast(v, '#ffffff') >= 4.55); if (contrast(d, t.s2) >= 3.05) t.act = d; }   // en tonos medios, texto blanco
    t.onact = contrast(t.act, '#ffffff') >= 4.5 ? '#ffffff' : '#0a0b0d'; if (contrast(t.act, t.onact) < 4.5) t.act = until(lch(t.act).L, .01, main.C, h, v => contrast(v, '#0a0b0d') >= 4.5);
    t.lnk = grey ? ok(.93, .004, h) : until(Math.max(.74, main.L), .01, Math.min(.15, main.C), h, v => contrast(v, t.s2) >= 4.6);
    t.pale = ok(.45, grey ? .006 : Math.min(.07, main.C * .42), h); t.ramp = grey ? ok(.47, .006, h) : until(.54, -.01, Math.min(.15, main.C), h, v => contrast(v, '#ffffff') >= 5);
    t.sec = grey2 ? '#ffffff' : until(Math.max(.72, c2.L), .01, c2.C, c2.h, v => contrast(v, t.field) >= 3 && contrast(v, t.rail) >= 3);
    // Aviso: naranja, ámbar o rosa, el que más se separe del color del club
    const w = grey ? 38 : gap(h, 38) > 42 ? 38 : gap(h, 88) > 42 ? 88 : 355;
    t.hot = ok(w === 88 ? .8 : .69, .19, w); t.hotink = until(w === 88 ? .84 : .78, .01, .14, w, v => contrast(v, t.s2) >= 4.6 && contrast(v, t.bg) >= 4.6); t.hotbg = ok(.31, .07, w);
    const k = !grey2 && gap(c2.h, c1.h) > 30 ? lch(t.sec) : lch(t.act); t.jer = ok(Math.min(.76, k.L), k.C, k.h); t.jer2 = ok(Math.min(.76, k.L) - .12, k.C * .92, k.h); t.onjer = contrast(t.jer, '#ffffff') >= 2.6 ? '#ffffff' : '#0a0b0d';
    return t;
  }
  function apply(colors) { const t = build(colors), r = document.documentElement.style; for (const k in t) r.setProperty('--' + k, t[k]); return t; }
  return { build, apply, contrast, valid, DEF };
})();
if (typeof module !== 'undefined') module.exports = Tema;
