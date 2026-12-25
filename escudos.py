#!/usr/bin/env python3
"""Escudos de los clubes: descarga los que falten, los restaura en alta definición, los recorta (fondo transparente), pone
contorno blanco a los predominantemente negros, extrae los colores del club y los reparte en láminas WebP:
escudos/NN-hash.webp (36 por lámina, 112 px, para tablas) y escudos/hd-NN-hash.webp (9 por lámina, 512 px, para verlos en grande).

  python3 escudos.py raw.json carpeta_originales salida [rffm.json_actual]

Con el cuarto argumento (el rffm.json que ya está en la app) conserva las láminas existentes y solo trabaja los escudos nuevos,
que van en láminas añadidas al final. Sin él lo rehace todo (unos 10 minutos).
La carpeta propios/ junto a este archivo guarda escudos aportados a mano (clave-nombre.webp, con transparencia): mandan sobre los de la
federación y no se restauran. La clave son los 8 primeros caracteres del sha1 del nombre de archivo que usa la federación.
Necesita: pip install scipy pillow numpy ncnn, y los modelos realesr-animevideov3-x4 y realesrgan-x4plus-anime (.param y .bin) en la
carpeta modelos/ junto a este archivo; si faltan, los baja de github.com/xinntao/Real-ESRGAN (versión v0.2.5.0, licencia BSD)."""
import hashlib, io, json, shutil, sys, zipfile, time, urllib.parse, urllib.request, numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
from scipy import ndimage as nd
from multiprocessing import Pool
from pathlib import Path

CELL, COLS, HD, HC = 112, 6, 512, 3
MODELS, OWN = Path(__file__).resolve().parent / "modelos", Path(__file__).resolve().parent / "propios"
MODEL_URL = "https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/realesrgan-ncnn-vulkan-20220424-ubuntu.zip"
RFFM = "escudo_rffm"          # comodín de la federación para clubes sin escudo

def fetch(url_path, f):
    if f.exists() and f.stat().st_size: return True
    for w, q in ((1080, 100), (1080, 100), (256, 100), (256, 90)):
        u = "https://www.rffm.es/_next/image?" + urllib.parse.urlencode({"url": "https://appweb.rffm.es/pnfg/pimg/" + url_path, "w": w, "q": q})
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0", "Accept": "image/png,image/*"}), timeout=25) as r: b = r.read()
            Image.open(io.BytesIO(b)).load(); f.write_bytes(b); return True
        except Exception: time.sleep(.8)
    return False

# ── Restauración: superresolución ×4 y vuelta al original donde el modelo se inventa trazos (letra pequeña, coronas)
def scale(a, wh, f=Image.LANCZOS): return np.dstack([np.asarray(Image.fromarray(a[..., i].astype(np.float32), "F").resize(wh, f)) for i in range(a.shape[2])])

class Net:
    def __init__(s, name): s.name = name; s.load()
    def load(s):
        import ncnn
        s.net = ncnn.Net(); o = s.net.opt; o.num_threads = 1; o.use_vulkan_compute = False
        for k in ("use_fp16_packed", "use_fp16_storage", "use_fp16_arithmetic", "use_bf16_storage"): setattr(o, k, False)
        s.net.load_param(str(MODELS / f"{s.name}.param")); s.net.load_model(str(MODELS / f"{s.name}.bin"))
    def __call__(s, rgb, tile=104, lap=12):      # por trozos solapados: la memoria crece con el tamaño (unos 75 KB por píxel)
        h, w = rgb.shape[:2]; out = np.zeros((4 * h, 4 * w, 3)); cuts = lambda n: [round(i * n / m) for i in range(m + 1)] if (m := -(-n // tile)) else [0, n]; ys, xs = cuts(h), cuts(w)
        for y0, y1 in zip(ys, ys[1:]):
            for x0, x1 in zip(xs, xs[1:]):
                a, b, c, d = max(0, y0 - lap), min(h, y1 + lap), max(0, x0 - lap), min(w, x1 + lap); o = s.run(rgb[a:b, c:d])
                if o is None: return None
                out[4 * y0:4 * y1, 4 * x0:4 * x1] = o[4 * (y0 - a):4 * (y1 - a), 4 * (x0 - c):4 * (x1 - c)]
        return out
    def run(s, rgb, pad=10):
        import ncnn
        a = np.ascontiguousarray(np.pad(np.clip(rgb, 0, 255), ((pad, pad), (pad, pad), (0, 0)), "edge").astype(np.float32).transpose(2, 0, 1) / 255); h, w = rgb.shape[:2]
        for _ in range(4):                      # el resultado reducido debe parecerse al original; si no, se repite
            ex = s.net.create_extractor(); m = ncnn.Mat(a).clone(); ex.input("data", m); _, q = ex.extract("output"); o = np.array(q).transpose(1, 2, 0) * 255; k = 4 * pad; o = o[k:-k, k:-k]
            if o.shape[:2] == (4 * h, 4 * w) and np.isfinite(o).all():
                o = np.clip(o, 0, 255)
                if np.percentile(nd.uniform_filter(np.abs(scale(o, (w, h), Image.BOX) - rgb).max(-1), 7), 99.5) < 75: return o
            s.load()
        return None

nets = {}
def net(n):
    if n not in nets: nets[n] = Net(n)
    return nets[n]

def restore(lr):
    h, w = lr.shape[:2]; W, H = 4 * w, 4 * h; soft = scale(lr, (W, H), Image.BICUBIC); soft = np.clip(soft + 1.1 * (soft - nd.gaussian_filter(soft, (2.6, 2.6, 0))), 0, 255)
    v = net("realesr-animevideov3-x4")(lr); soft = soft if v is None else .72 * soft + .28 * v          # versión prudente: menos nítida, pero sin inventar
    hr = net("realesrgan-x4plus-anime")(lr)
    if hr is None: return soft, False
    d = scale(hr, (w, h), Image.BOX); s = min((float(np.abs(nd.gaussian_filter(d, (s, s, 0)) - lr).mean()), s) for s in (0, .25, .4, .55, .7, .85, 1.))[1]     # desenfoque propio del original
    diff = lambda o: lr - nd.gaussian_filter(scale(o, (w, h), Image.BOX), (s, s, 0)); e = np.abs(diff(hr)); dead = float(np.clip(2.5 * np.median(e), 4, 16)); o = hr     # ruido propio del original
    for _ in range(3):
        c = diff(o); c = nd.gaussian_filter(np.sign(c) * np.maximum(np.abs(c) - dead, 0), (.5, .5, 0)); o = np.clip(o + .85 * scale(c, (W, H), Image.BICUBIC), 0, 255)
    k = np.sqrt(nd.gaussian_filter(np.maximum(e.max(-1) - dead, 0) ** 2, 2.)); k = np.clip(scale(np.clip((k - 11) / 13, 0, 1)[..., None], (W, H), Image.BICUBIC), 0, 1)
    return o * (1 - k) + soft * k, True

def bleed(rgb, al):
    """Prolonga hacia fuera el color del borde, para que al ampliar no se cuele el fondo."""
    i = nd.distance_transform_edt(al < .6, return_distances=False, return_indices=True); b = rgb[i[0], i[1]]; m = nd.gaussian_filter((al < .6).astype(float), .7)[..., None]
    return b * (1 - m) + nd.gaussian_filter(b, (1.3, 1.3, 0)) * m

def fit(rgb, al, size, pad):
    h, w = al.shape; box = size - 2 * pad; k = box / max(h, w); W, H = max(1, round(w * k)), max(1, round(h * k)); q = scale(np.dstack([rgb * al[..., None], al * 255]), (W, H)); A = np.clip(q[..., 3] / 255, 0, 1)
    C = np.clip(q[..., :3] / np.maximum(A, .02)[..., None], 0, 255); F, G = np.zeros((size, size, 3)), np.zeros((size, size)); y, x = (size - H) // 2, (size - W) // 2; F[y:y + H, x:x + W] = C; G[y:y + H, x:x + W] = A; return F, G

def order(comps, n):
    """Agrupa en la misma lámina los escudos que coinciden en las mismas ligas: cada tabla carga menos imágenes."""
    per, co = COLS * COLS, np.zeros((n, n))
    for c in comps:
        for g in c["groups"]:
            i = list({row[1] for row in g.get("table") or g["teams"] if row[1] >= 0}); co[np.ix_(i, i)] += 1
    fr = np.maximum(np.diag(co).copy(), 1); np.fill_diagonal(co, 0); co = co / np.sqrt(fr[:, None] * fr[None]); free = np.ones(n, bool); out = []
    while free.any():
        a = int(np.where(free, fr, -1).argmax()); aff = co[a].copy(); free[a] = False; out.append(a)
        for _ in range(per - 1):
            if not free.any(): break
            b = int(np.where(free, aff + 1e-6 * fr, -1).argmax()); free[b] = False; out.append(b); aff += co[b]
    return out

def oklab(rgb):
    c = np.asarray(rgb, float) / 255; c = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
    l = np.cbrt(c @ [.4122214708, .5363325363, .0514459084]); m = np.cbrt(c @ [.2119034982, .6806995451, .1073969566]); s = np.cbrt(c @ [.0883024619, .2817188376, .6299787005])
    return np.stack([.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s], -1)

def cut(im):
    """Devuelve RGB y alfa sin el fondo exterior. Si tras quitar el blanco queda un rectángulo liso, prueba a quitarlo también."""
    a = np.asarray(im.convert("RGBA")).astype(float); rgb, al = peel(a[..., :3], a[..., 3] / 255)
    on = al > .5
    if on.sum() > 200:
        ys, xs = np.where(on); y0, y1, x0, x1 = ys.min() + 2, ys.max() - 1, xs.min() + 2, xs.max() - 1; box = np.s_[y0:y1, x0:x1]
        if al[box].size > 400 and (al[box] > .9).mean() > .93:
            c, k = peel(rgb[box], al[box], True)
            if (k < .5).mean() > .05: return c, k
    return rgb, al

def peel(rgb, al, solid_only=False):
    edge = np.zeros(al.shape, bool); edge[0] = edge[-1] = True; edge[:, 0] = edge[:, -1] = True
    if (al[edge] < .16).mean() > .3 or (al < .16).mean() > .15: return rgb, al
    b = rgb[edge]; med = np.median(b, 0); white = (b.min(1) > 228).mean()
    if white > .12 and not solid_only: bg, tol = np.array([255., 255, 255]), 42
    elif (np.abs(b - med).max(1) < 34).mean() > .55: bg, tol = med, 40
    else: return rgb, al
    d = np.sqrt(((rgb - bg) ** 2).sum(-1)); like = d < tol
    def flood(m):
        lab, _ = nd.label(m); ids = np.unique(lab[edge & m]); return np.isin(lab, ids[ids > 0])
    out = flood(like)
    # Si el relleno se cuela por un hueco fino del contorno, repetirlo sin pasar por huecos estrechos
    solid = nd.binary_fill_holes(nd.binary_closing(np.pad(~out, 6), iterations=4))[6:-6, 6:-6]
    if (~out).sum() < .72 * solid.sum():
        core = flood(nd.binary_erosion(like, iterations=2, border_value=1)); tight = nd.binary_dilation(core, iterations=3) & like
        if (~tight).sum() > 1.15 * (~out).sum(): out = tight
    left = (~out).mean()
    if left < .08: return rgb, al
    if solid_only or white <= .12:           # fondo de color: solo si lo que queda es un escudo compacto, o si el fondo es negro o gris
        fy, fx = np.where(nd.binary_opening(~out, iterations=2)); grey = np.ptp(bg) < 26 and bg.max() < 110
        shape = nd.binary_fill_holes(~out).sum() / max(1, np.ptp(fy) * np.ptp(fx)) if len(fy) else 0
        if solid_only and not (shape > .7 and left > .2 and (np.ptp(bg) > 60 or bg.max() < 110)): return rgb, al
        if not (left > .42 or (shape > .58 and left > .2) or (grey and left > .1)): return rgb, al
    # Borde: recuperar transparencia y color real de los píxeles mezclados con el fondo
    band = nd.binary_dilation(out, iterations=2) & ~out; al = np.where(out, 0, al)
    k = np.clip(d / 150, 0, 1); inner = nd.binary_dilation(out, iterations=1) & ~out
    k = np.where(inner, k, np.clip(k * 1.6, 0, 1)); al = np.where(band, al * k, al)
    kk = np.where(band, np.maximum(k, .25), 1)[..., None]; rgb = np.clip((rgb - (1 - kk) * bg) / kk, 0, 255)
    on = al > .3                                     # motas sueltas de compresión; en grande, las letras de un mismo rótulo cuentan juntas
    lab, n = nd.label(nd.distance_transform_edt(~on) <= max(on.shape) / 50 if on.size > 60000 else on); lab = lab * on
    if n > 1:
        sz = nd.sum(al > .3, lab, range(1, n + 1)); al = np.where(np.isin(lab, 1 + np.flatnonzero(sz < max(6, .0008 * al.size))), 0, al)
    return rgb, al

def colors(rgb, al):
    px = rgb[al > .8]
    if len(px) < 30: return ["#5b6470"], 0.
    lab = oklab(px); ch = np.hypot(lab[:, 1], lab[:, 2]); L = lab[:, 0]; dark = float(((L < .36) & (ch < .075)).mean())
    hues = np.degrees(np.arctan2(lab[:, 2], lab[:, 1])) % 360; col = ch > .055; w = np.where(col, ch, 0); hist = np.bincount((hues // 10).astype(int) % 36, w, 36)
    sm = hist + .6 * (np.roll(hist, 1) + np.roll(hist, -1)); out = []
    for _ in range(4):
        i = int(sm.argmax()); near = col & (np.abs((hues - (i * 10 + 5) + 180) % 360 - 180) < 20); share = near.mean()
        if share < (.035 if out else .05): break
        q = near & (ch >= np.quantile(ch[near], .45)); rep = np.median(px[q], 0); out.append((share, "#%02x%02x%02x" % tuple(int(x) for x in rep)))
        for j in range(-3, 4): sm[(i + j) % 36] = 0
        if sm.max() <= 0: break
    # El oro de ribetes, coronas y laureles pesa menos que el color del club
    def weight(x):
        l, a_, b_ = oklab(np.array([[int(x[1][i:i + 2], 16) for i in (1, 3, 5)]]))[0]; c, h = np.hypot(a_, b_), np.degrees(np.arctan2(b_, a_)) % 360
        return x[0] * (.4 + 3 * c) * (.4 if 65 < h < 112 and c < .15 else 1)
    out.sort(key=weight, reverse=True)
    cols = [c for _, c in out]; wh = float(((L > .93) & (ch < .03)).mean())
    if dark > .5 and (not out or out[0][0] < .25): cols = ["#17181b"] + cols
    neutral = [("#17181b", dark), ("#ffffff", wh)]
    for c, s in sorted(neutral, key=lambda x: -x[1]):
        if c not in cols and s > .06: cols.append(c)
    return (cols or ["#5b6470"])[:5], dark

def tidy(al):
    """Quita las líneas finas pegadas al borde de la imagen: restos de marcos y capturas de pantalla."""
    h, w = al.shape; lab, n = nd.label(al > .15, np.ones((3, 3))); m = max(h, w)
    for i, b in enumerate(nd.find_objects(lab), 1):
        q = lab[b] == i; area = q.sum(); bh, bw = q.shape; e = .045 * m; k = max(3, round(.045 * m))
        if n < 2 or max(bh / h, bw / w) < .5 or not (b[0].start < e or b[1].start < e or h - b[0].stop < e or w - b[1].stop < e): continue
        run = lambda v: np.convolve(v, np.ones(k), "same").max(); row, col = run(q.sum(1)), run(q.sum(0))       # todo en una sola fila, una sola columna o una esquina
        if row > .93 * area or col > .93 * area or (row + col > .93 * area and area < .02 * m * (bh + bw)): al = np.where(lab == i, 0, al)
    return al

def crop(rgb, al, m=0):
    ys, xs = np.where(al > .15); y0, y1, x0, x1 = max(0, ys.min() - m), ys.max() + 1 + m, max(0, xs.min() - m), xs.max() + 1 + m; return rgb[y0:y1, x0:x1], al[y0:y1, x0:x1]

def seal(F, T):
    """Rellena de blanco las rendijas que deja el contorno entre dos piezas muy próximas."""
    n = 11; on = np.pad(T > .5, n); d = nd.distance_transform_edt(~on) <= n; c = nd.distance_transform_edt(d) > n
    lab, k = nd.label(~(c | on)); sz = nd.sum(~(c | on), lab, range(1, k + 1)); c |= on | np.isin(lab, 1 + np.flatnonzero(sz < .006 * T.size))      # y los huecos pequeños que queden dentro
    A = np.maximum(T, np.clip(nd.distance_transform_edt(c)[n:-n, n:-n] - .5, 0, 1)); return (F * T[..., None] + 255 * (A - T)[..., None]) / np.maximum(A, 1e-3)[..., None], A

def outline(F, G):
    ring = np.clip(4.1 * HD / CELL + .5 - nd.distance_transform_edt(G < .5), 0, 1); T = G + ring * (1 - G)
    return seal((F * G[..., None] + 255 * (ring * (1 - G))[..., None]) / np.maximum(T, 1e-3)[..., None], T)

def lost(rgb, al, L, least=4):
    """Parte del escudo que son letras o piezas oscuras sueltas: sobre el fondo oscuro de la app no se leerían sin contorno."""
    on = al > .4; lab, n = nd.label(on, np.ones((3, 3)))
    if n < 2: return 0.
    sz = nd.sum(on, lab, range(1, n + 1)); dk = nd.sum(on & (L < .42), lab, range(1, n + 1)) / np.maximum(sz, 1); small = (sz < .5 * sz.max()) | (sz < .25 * sz.sum()); return float(sz[(dk > .55) & small & (sz >= least)].sum() / on.sum())

def one(p, own=None):
    try: im = Image.open(own or p); im.load(); im = im.convert("RGBA")
    except Exception: return None
    if own: full = im; k = 260 / max(im.size); im = im.convert("RGBa").resize((round(im.width * k), round(im.height * k)), Image.LANCZOS).convert("RGBA")
    big = im if max(im.size) >= 380 else None
    if im.width > 256: im = im.resize((256, max(1, round(im.height * 256 / im.width))), Image.LANCZOS)
    if max(im.size) > 260: im = im.resize((max(1, round(im.width * 260 / max(im.size))), max(1, round(im.height * 260 / max(im.size)))), Image.LANCZOS)
    if own: a = np.asarray(im).astype(float); rgb, al = a[..., :3], a[..., 3] / 255
    else: rgb, al = cut(im); al = tidy(al)
    if (al > .15).sum() < 40: return None
    rgb, al = crop(rgb, al)
    cols, dark = colors(rgb, al)
    lab = oklab(rgb); rim = (al > .5) & ~nd.binary_erosion(al > .5, iterations=3, border_value=0)
    rimdark = float((lab[..., 0][rim] < .37).mean()); body = float((lab[..., 0][al > .8] < .37).mean()) if (al > .8).any() else 0
    on = al > .5; loose = on.sum() / max(1, nd.binary_fill_holes(nd.binary_closing(np.pad(on, 12), iterations=9)).sum())
    black = dark > .42 or (body > .3 and rimdark > .6) or (loose < .86 and ((lab[..., 0] < .45) & on).sum() > .34 * max(1, ((lab[..., 0] < .92) & on).sum()))      # letras oscuras sueltas
    black = black or lost(rgb, al, lab[..., 0]) > .02
    ready = bool(own) and float(((lab[..., 0] > .9) & (np.hypot(lab[..., 1], lab[..., 2]) < .04))[rim].mean()) > .8      # escudo aportado que ya trae su contorno blanco: no se le pone otro
    black = black and not ready
    pad = 6 if black else 2; R = None
    def recut(x, tol):                # recorta la versión grande y comprueba que la silueta coincide con la del tamaño normal
        c, a = cut(x); a = tidy(a)
        if (a > .15).sum() < 40: return None
        c2, a2 = crop(c, a); b = scale(a2[..., None], (al.shape[1], al.shape[0]), Image.BOX)[..., 0]
        return (c2, a2) if (np.abs(b - al) > .5).mean() < tol else None
    src = np.asarray(im).astype(float); clear = (src[..., 3] < 250).mean() > .01
    if own: a = np.asarray(full).astype(float); R, A = crop(a[..., :3], a[..., 3] / 255); how = "propio"
    elif big is not None:                     # original grande: se usa tal cual
        k = 640 / max(big.size); big = big if k >= 1 else big.resize((round(big.width * k), round(big.height * k)), Image.LANCZOS); q = recut(big, .02); how = "original"
        if q and max(q[1].shape) >= 380: R, A = q
    if R is None and not clear:               # fondo opaco: restaurar la imagen entera y recortar después, con el borde ya limpio
        e = np.concatenate([src[0, :, :3], src[-1, :, :3], src[:, 0, :3], src[:, -1, :3]]); bg = np.array([255.] * 3) if (e.min(1) > 228).mean() > .12 else np.median(e, 0)
        x = np.empty((src.shape[0] + 8, src.shape[1] + 8, 3)); x[:] = bg; x[4:-4, 4:-4] = src[..., :3]              # margen: el escudo puede tocar el borde de la imagen
        x, ok = restore(x); how = "sr" if ok else "suave"; q = recut(Image.fromarray(x.round().astype(np.uint8)), .03)
        if q: R, A = q
    if R is None:                             # con transparencia propia, o si el recorte grande no convence
        rgb, al = np.pad(rgb, ((3, 3), (3, 3), (0, 0)), "edge"), np.pad(al, 3); R, ok = restore(bleed(rgb, al)); how = "sr alfa" if ok else "suave"; a3 = np.repeat(al[..., None] * 255, 3, 2); A = net("realesr-animevideov3-x4")(a3)
        A = (scale(a3, (4 * al.shape[1], 4 * al.shape[0]), Image.BICUBIC) if A is None else A).mean(-1) / 255; A = np.clip((A - .5) * 1.5 + .5, 0, 1); R, A = crop(R, A)
    if max(A.shape) < 330:                    # originales diminutos: segunda ampliación
        R = nd.gaussian_filter(bleed(R, A), (1., 1., 0)); k = min(1, 230 / max(A.shape)); R2 = net("realesrgan-x4plus-anime")(scale(R, (max(1, round(R.shape[1] * k)), max(1, round(R.shape[0] * k))), Image.LANCZOS))
        if R2 is not None: R, A = R2, np.clip((nd.gaussian_filter(scale(A[..., None], (R2.shape[1], R2.shape[0]), Image.BICUBIC)[..., 0], 1.5) - .5) * 2.5 + .5, 0, 1)
    if not black and not ready and lost(R, A, oklab(R)[..., 0], 30 * (max(A.shape) / HD) ** 2) > .01: black, pad = True, 6      # rótulos oscuros que solo se distinguen ya restaurados
    F, G = fit(R, A, HD, round(pad * HD / CELL))
    if black: F, G = outline(F, G)
    f, g = fit(F, G, CELL, 0); img = lambda c, t: np.dstack([c, t * 255]).round().clip(0, 255).astype(np.uint8)
    return img(f, g), cols, bool(black), img(F, G), how

def models():
    need = [f"{n}.{e}" for n in ("realesr-animevideov3-x4", "realesrgan-x4plus-anime") for e in ("param", "bin")]
    if all((MODELS / f).exists() for f in need): return
    with urllib.request.urlopen(MODEL_URL, timeout=120) as r: z = zipfile.ZipFile(io.BytesIO(r.read()))
    MODELS.mkdir(exist_ok=True)
    for f in need: (MODELS / f).write_bytes(z.read("models/" + f))

def sheets(imgs, cell, cols, first, prefix, dst, **q):
    out, per = [], cols * cols
    for k in range(-(-len(imgs) // per)):
        S = Image.new("RGBA", (cols * cell, cols * cell))
        for j, a in enumerate(imgs[k * per:(k + 1) * per]): S.paste(Image.fromarray(a), (j % cols * cell, j // cols * cell))
        b = io.BytesIO(); S.save(b, "WEBP", method=5, **q); b = b.getvalue(); name = f"{prefix}{first + k:02d}-{hashlib.sha1(b).hexdigest()[:8]}.webp"; (dst / "escudos" / name).write_bytes(b); out.append(name)
    return out

if __name__ == "__main__":
    raw, src, dst = json.load(open(sys.argv[1])), Path(sys.argv[2]), Path(sys.argv[3]); (dst / "escudos").mkdir(parents=True, exist_ok=True); src.mkdir(exist_ok=True)
    live = json.load(open(sys.argv[4])) if len(sys.argv) > 4 else {}; per = COLS * COLS
    names = raw["crests"]; key = [hashlib.sha1(n.split("/")[-1].encode()).hexdigest()[:8] for n in names]; had = {k: i for i, k in enumerate(live.get("keys", [])) if k}; none = set(live.get("none", []))
    todo = [i for i in range(len(names)) if key[i] not in had and key[i] not in none and RFFM not in names[i]]; none |= {key[i] for i in range(len(names)) if RFFM in names[i]}
    own = {f.name[:8]: f for f in OWN.glob("*.webp")} if OWN.is_dir() else {}; mark = {k: hashlib.sha1(f.read_bytes()).hexdigest()[:8] for k, f in own.items()}
    for i, k in enumerate(key):               # escudos propios nuevos o cambiados: se rehacen aunque ya estuvieran
        if k in had and k in mark and live.get("own", {}).get(k) != mark[k]: todo.append(i)
    path = lambda n: src / n.split("/")[-1].replace("%", "_"); how = {}; new = []
    if todo:
        models()
        with ThreadPoolExecutor(8) as ex: got = list(ex.map(lambda i: key[i] in own or fetch(names[i], path(names[i])), todo))
        if sum(got) < .95 * len(todo) - 1: sys.exit(f"Solo se han podido descargar {sum(got)} de {len(todo)} escudos. No se toca nada.")
        with Pool() as p: R = p.starmap(one, [(str(path(names[i])), own.get(key[i])) for i in todo], 4)
        for i, r, g in zip(todo, R, got):
            if r: new.append((i, r)); how[r[4]] = how.get(r[4], 0) + 1
            elif g: none.add(key[i])
    # Orden: lo que ya estaba conserva su sitio; lo nuevo va detrás, en láminas propias
    tmp = {i: j for j, (i, _) in enumerate(new)}
    comps = [{"groups": [{"teams": [[0, tmp.get(row[1], -1)] for row in g.get("table") or g["teams"]]} for g in c["groups"]]} for c in raw["comps"]]
    new = [new[o] for o in order(comps, len(new))] if new else []; crests, keys = list(live.get("crests", [])), list(live.get("keys", [])); sh, hd = list(live.get("sheets", [])), list(live.get("hd", []))
    again = {key[i] for i, _ in new}; keys = ["" if k in again else k for k in keys]
    if new and len(crests) % per: gap = per - len(crests) % per; crests += [None] * gap; keys += [""] * gap
    crests += [r[1] + ([1] if r[2] else []) for _, r in new]; keys += [key[i] for i, _ in new]          # colores y, si lleva contorno, un 1 al final
    a = sheets([r[0] for _, r in new], CELL, COLS, len(sh), "", dst, quality=90, alpha_quality=95); b = sheets([r[3] for _, r in new], HD, HC, len(sh) * per // HC ** 2, "hd-", dst, quality=88, alpha_quality=92)
    hd += [""] * (len(sh) * per // HC ** 2 - len(hd) if new else 0) + b; sh += a; pos = {k: i for i, k in enumerate(keys) if k}
    for c in raw["comps"]:
        for g in c["groups"]:
            for row in g.get("table") or g["teams"]: row[1] = pos.get(key[row[1]], -1) if row[1] >= 0 else -1
    raw["crests"] = crests; raw.update(sheets=sh, hd=hd, keys=keys, none=sorted(none), own={k: m for k, m in {**live.get('own', {}), **mark}.items() if k in pos})
    comps = raw.pop("comps"); head = json.dumps(raw, ensure_ascii=False, separators=(",", ":"))
    (dst / "rffm.json").write_text(head[:-1] + ',"comps":[\n' + ",\n".join(json.dumps(c, ensure_ascii=False, separators=(",", ":")) for c in comps) + "\n]}\n", encoding="utf-8")
    cal = Path(sys.argv[1]).with_name("cal")
    if cal.is_dir(): shutil.rmtree(dst / "cal", ignore_errors=True); shutil.copytree(cal, dst / "cal")
    print(f"{len(crests)} escudos ({len(new)} nuevos {how}), {sum(bool(r) and r[-1] == 1 for r in crests)} con contorno, láminas nuevas: {len(a)} normales y {len(b)} HD, {sum((dst / 'escudos' / n).stat().st_size for n in a + b) // 1024} KB; sin escudo útil {len(none)}; json {(dst / 'rffm.json').stat().st_size // 1024} KB")
