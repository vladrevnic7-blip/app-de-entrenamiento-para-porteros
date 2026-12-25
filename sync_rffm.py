#!/usr/bin/env python3
"""Descarga las ligas, grupos, clasificaciones, resultados y calendarios de la temporada en curso de rffm.es.
Escribe raw.json y, junto a él, cal/NN.json con todos los partidos. Después, escudos.py convierte raw.json en rffm.json.

Uso:  python3 sync_rffm.py carpeta/raw.json
      python3 escudos.py carpeta/raw.json carpeta_originales carpeta_salida
Lee solo páginas permitidas por el robots.txt de rffm.es. No descarga datos de jugadores ni de árbitros.
"""
import json, re, sys, time, datetime, urllib.request, urllib.parse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

BASE = "https://www.rffm.es"
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).with_name("rffm.json")
TYPES = {"1": "Fútbol 11", "2": "Fútbol 7", "3": "Fútbol sala", "4": "Fútbol 5"}
fails = []

def api(path, **q):
    url = f"{BASE}/api/{path}?{urllib.parse.urlencode(q)}"
    for n in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=30) as r:
                return json.load(r)
        except Exception as e:
            err = e; time.sleep(1.5 * (n + 1))
    fails.append(f"{url}: {err}")
    return None

FIX = {"division": "división", "autonomica": "autonómica", "alevin": "alevín", "benjamin": "benjamín", "prebenjamin": "prebenjamín", "futbol": "fútbol", "federacion": "federación", "iniciacion": "iniciación"}
KEEP = {"rfef", "rffm", "fs", "f11", "f7", "f-7", "f-11"}
def nice(s):
    out = []
    for i, w in enumerate(re.sub(r"\s+", " ", s).strip().split(" ")):
        l = FIX.get(w.lower(), w.lower())
        out.append(l.upper() if l in KEEP else l if i and l in ("de", "del", "la", "y", "fase", "a") else l[:1].upper() + l[1:])
    s = " ".join(out)
    return re.sub(r"\s*-?\s*\b(F-?7|F-?11|FS)\b(?=\s|$)", "", s).strip()

def cat(c):
    t = f"{c['nombre']} {c['NombreCategoria']} {c['nombre_grupo_categoria']}".upper().replace("É", "E").replace("Í", "I")
    for k, v in (("PREBENJAMIN", "Prebenjamín"), ("BENJAMIN", "Benjamín"), ("ALEVIN", "Alevín"), ("INFANTIL", "Infantil"), ("CADETE", "Cadete"), ("JUVENIL", "Juvenil"), ("DEBUTANTE", "Debutante"), ("VETERANO", "Veteranos"), ("UNIVERSITARI", "Universitario"), ("INCLUSIVO", "Otras"), ("ANDANDO", "Otras")):
        if k in t: base = v; break
    else: base = "Aficionados"
    return base + " femenino" if "FEMENIN" in t and base != "Otras" else base

num = lambda v: int(v) if str(v or "").lstrip("-").isdigit() else 0
clean = lambda s: re.sub(r"\s+", " ", s or "").strip()

def group(job):
    season, ty, comp, g = job
    out = {"id": g["codigo"], "name": re.sub(r"\b[UÚ]nico\b", "único", re.sub(r"\bgrupo\b", "Grupo", clean(g["nombre"]), flags=re.I), flags=re.I)}
    st = api("standings", idGroup=g["codigo"], round=g["total_jornadas"] or 1) if g["ver_clasificacion"] == "1" else None
    rows = (st or {}).get("clasificacion") or []
    crest = lambda p: (p or "").split("?")[0].rsplit("/pimg/", 1)[-1] if "/pimg/" in (p or "") else ""
    if rows:
        out["day"], out["date"] = num(st.get("jornada")), "-".join(reversed((st.get("fecha_jornada") or "").split("-")))
        zones = [(clean(z["nombre_promocion"]).capitalize(), z["color_promocion"].upper()) for z in st.get("promociones") or [] if z.get("color_promocion")]
        if zones: out["zones"] = [z[0] for z in zones]
        cols = [z[1] for z in zones]
        out["table"] = [[clean(r["nombre"]), crest(r["url_img"]), num(r["jugados"]), num(r["ganados"]), num(r["empatados"]), num(r["perdidos"]), num(r["goles_a_favor"]), num(r["goles_en_contra"]), num(r["puntos"]),
                         "".join(x["tipo"][:1] for x in r.get("racha_partidos") or []), cols.index(r["color"].upper()) if (r.get("color") or "").upper() in cols else -1] for r in rows]
    else:
        out["teams"] = sorted([clean(t["nombre_equipo"]), crest(t["escudo_equipo"])] for t in api("group-teams", codgrupo=g["codigo"], codcompeticion=comp) or [] if t.get("retirado") != "1")
    return out

SMALL = {"de", "del", "la", "las", "los", "el", "y", "e"}
def place(s):
    s = re.sub(r"\s*\((?:HA|HN|H\.?A\.?|T|TIERRA|HIERBA[^)]*)\)", "", clean(s), flags=re.I).strip(" -")
    out = re.sub(r"[^\W\d_]+", lambda m: m[0].lower() if m[0].lower() in SMALL else m[0][:1].upper() + m[0][1:].lower(), s)
    return out[:1].upper() + out[1:]

def calendar(job):
    """Todas las jornadas de un grupo: [nombre, AAMMDD, [[local, visitante, goles, goles, fecha si cambia, hora, campo], ...], [descansan]]"""
    season, ty, comp, g = job
    c = api("calendar", groupId=g["codigo"], competitionId=comp, seasonId=season) or {}
    t, f, rounds = {}, {}, []
    ymd = lambda d: "".join(reversed([p[-2:] for p in d.split("-")])) if re.fullmatch(r"\d\d-\d\d-\d{4}", d or "") else ""
    goal = lambda v: int(v) if str(v or "").isdigit() else None
    for r in c.get("rounds") or []:
        name, day = re.fullmatch(r"(.*?)\s*(?:\((\d\d-\d\d-\d{4})\))?\s*", clean(r["jornada"])).groups(); day = ymd(day); ms, rest = [], []
        for m in r["equipos"] or []:
            a, b = clean(m["equipo_local"]), clean(m["equipo_visitante"])
            no = lambda n: not n or "NO ASIGNADO" in n.upper()
            if no(a) or no(b):
                rest += [t.setdefault(n, len(t)) for n in (a, b) if not no(n)]; continue
            x, y = goal(m["goles_casa"]), goal(m["goles_visitante"]); d = ymd(m["fecha"]); h = re.sub(r"\D", "", m["hora"] or "")[:4]; w = place(m["campo"])
            row = [t.setdefault(a, len(t)), t.setdefault(b, len(t)), x if y is not None else None, y if x is not None else None, 0 if d in ("", day) else d, h.zfill(4) if h.strip("0") else 0, f.setdefault(w, len(f)) if w else -1]
            ms.append(row)
        if ms: rounds.append([name or r["codjornada"], day, ms] + ([rest] if rest else []))
    return {"t": list(t), "f": list(f), "r": rounds}

def main():
    today = datetime.date.today().isoformat()
    seasons = api("seasons") or sys.exit("rffm.es no responde")
    s = next((x for x in seasons if x["fecha_inicio"] <= today <= x["fecha_fin"]), seasons[0])
    comps = []
    for ty, name in TYPES.items():
        for c in sorted(api("competitions", temporada=s["cod_temporada"], tipojuego=ty) or [], key=lambda c: num(c["Orden"])):
            if c["tipo_competicion"] == "2" and not re.search(r"COPA|FIESTA|JORNADA INICIAL|TROFEO", c["nombre"].upper()):
                comps.append({"id": c["codigo"], "name": nice(c["nombre"]), "type": name, "ty": ty, "cat": cat(c), "min": num(c["minutos_juego"])})
    with ThreadPoolExecutor(8) as ex:
        gs = list(ex.map(lambda c: api("groups", competicion=c["id"]) or [], comps))
        jobs = [(s["cod_temporada"], c["ty"], c["id"], g) for c, l in zip(comps, gs) for g in sorted(l, key=lambda g: num(g["orden"]))]
        done = iter(list(ex.map(group, jobs))); cals = dict(zip((j[3]["codigo"] for j in jobs), ex.map(calendar, jobs)))
    for c, l in zip(comps, gs): c["groups"] = [next(done) for _ in l]
    comps = [c for c in comps if c["groups"]]
    n = sum(len(c["groups"]) for c in comps)
    if n < 100 or len(fails) > n * .05: sys.exit(f"Descarga incompleta ({n} grupos, {len(fails)} fallos); no se toca {OUT.name}\n" + "\n".join(fails[:5]))
    ix = {}
    for c in comps:
        for g in c["groups"]:
            for row in g.get("table") or g["teams"]:
                row[1] = ix.setdefault(row[1], len(ix)) if row[1] else -1
    for c in comps:                                          # el calendario corta los nombres muy largos: usar el de la clasificación
        for g in c["groups"]:
            full = [row[0] for row in g.get("table") or g["teams"]]; cal = cals[g["id"]]
            cal["t"] = [next((f for f in full if len(n) > 60 and f.startswith(n)), n) for n in cal["t"]]
    out, size, k, played, left = [{}], 0, 0, 0, 0
    for c in comps:                                          # ligas repartidas en archivos de unos 250 KB
        part = {g["id"]: cals[g["id"]] for g in c["groups"] if cals[g["id"]]["r"]}; b = len(json.dumps(part, ensure_ascii=False, separators=(",", ":")).encode())
        if size and size + b > 260_000: out.append({}); size, k = 0, k + 1
        out[k].update(part); size += b; c["cal"] = k
        for g in part.values():
            for r in g["r"]: ms = r[2]; done_ = sum(m[2] is not None for m in ms); played += done_; left += len(ms) - done_
    (OUT.parent / "cal").mkdir(exist_ok=True)
    for old in (OUT.parent / "cal").glob("*.json"): old.unlink()
    for i, part in enumerate(out): (OUT.parent / "cal" / f"{i:02d}.json").write_text(json.dumps({"updated": today, "g": part}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    head = json.dumps({"season": s["nombre"], "sid": s["cod_temporada"], "updated": today, "live": True, "source": BASE, "cals": len(out), "crests": list(ix)}, ensure_ascii=False)
    lines = ",\n".join(json.dumps(c, ensure_ascii=False, separators=(",", ":")) for c in comps)
    OUT.write_text(head[:-1] + ',"comps":[\n' + lines + "\n]}\n", encoding="utf-8")
    print(f"{len(comps)} ligas, {n} grupos, {sum(len(g.get('table') or g.get('teams') or []) for c in comps for g in c['groups'])} equipos, {played} resultados, {left} partidos por jugar en {len(out)} archivos, {len(ix)} escudos, {OUT.stat().st_size // 1024} KB, {len(fails)} fallos")

main()
