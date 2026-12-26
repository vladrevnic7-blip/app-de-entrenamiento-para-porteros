#!/usr/bin/env python3
"""Descarga de rffm.es la clasificación y los 30 partidos por equipo de Primera Infantil, Grupo 9, y escribe datos/grupo9.json.

  python3 infantil/sync.py

Lo ejecuta solo .github/workflows/infantil-rffm.yml. Hace 2 peticiones y no descarga datos de jugadores ni de árbitros.
Si la descarga llega incompleta sale con error y deja el archivo como estaba."""
import datetime, json, re, sys, time, urllib.parse, urllib.request
from pathlib import Path

API, COMP, GRUPO, EQUIPOS, JORNADAS = "https://www.rffm.es/api", "26737828", "26737837", 16, 30
OUT = Path(__file__).resolve().parent / "datos" / "grupo9.json"
LATIDO = 20 * 3600                       # sin cambios, el archivo se vuelve a escribir como mucho una vez al día

def api(path, **q):
    url = f"{API}/{path}?{urllib.parse.urlencode(q)}"
    for n in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=30) as r: return json.load(r)
        except Exception as e: err = e; time.sleep(3 * (n + 1))
    sys.exit(f"rffm.es no responde: {url}: {err}")

num = lambda v: int(v) if re.fullmatch(r"-?\d+", str(v or "")) else 0
gol = lambda v: int(v) if re.fullmatch(r"\d+", str(v or "")) else None
txt = lambda s: re.sub(r"\s+", " ", s or "").strip()
iso = lambda d: "-".join(reversed(d.split("-"))) if re.fullmatch(r"\d\d-\d\d-\d{4}", d or "") else ""
hora = lambda h: h if re.fullmatch(r"\d\d:\d\d", h or "") and h != "00:00" else ""

def campo(s):
    s = re.sub(r"\s*\((?:HA|HN|T)\)", "", txt(s), flags=re.I).strip(" -")
    menor = {"de", "del", "la", "las", "los", "el", "y"}
    s = re.sub(r"[^\W\d_]+", lambda m: m[0].lower() if m[0].lower() in menor else m[0][:1].upper() + m[0][1:].lower(), s)
    for a, b in ((r"\bPvo\.", "Polideportivo"), (r"\bDptva\.", "Deportiva"), (r"\bFund\.", "Fundación"), (r"\bNtra\. Sra\.", "Nuestra Señora"), (r"^Ntra\.", "Nuestra"), ("Antigüo", "Antiguo")): s = re.sub(a, b, s)
    return s[:1].upper() + s[1:]

def descarga():
    hoy = datetime.date.today().isoformat()
    temp = next((s["cod_temporada"] for s in api("seasons") if s["fecha_inicio"] <= hoy <= s["fecha_fin"]), None) or sys.exit("No hay temporada en curso")
    cal = api("calendar", groupId=GRUPO, competitionId=COMP, seasonId=temp); cla = api("standings", idGroup=GRUPO, round=JORNADAS)
    zonas = [{"n": txt(z["nombre_promocion"]).capitalize(), "c": z["color_promocion"].upper()} for z in cla.get("promociones") or [] if z.get("color_promocion")]
    color = [z["c"] for z in zonas]
    tabla = [{"e": r["codequipo"], "pos": num(r["posicion"]), "pts": num(r["puntos"]), "pj": num(r["jugados"]), "g": num(r["ganados"]), "x": num(r["empatados"]), "p": num(r["perdidos"]), "gf": num(r["goles_a_favor"]), "gc": num(r["goles_en_contra"]),
              "san": num(r.get("puntos_sancion")), "ra": "".join(x["tipo"][:1] for x in r.get("racha_partidos") or []), "z": color.index(r["color"].upper()) if (r.get("color") or "").upper() in color else -1} for r in cla.get("clasificacion") or []]
    partidos, equipos = [], {}
    for i, r in enumerate(cal.get("rounds") or [], 1):
        for m in r["equipos"] or []:
            h, a, x, y = m["codigo_equipo_local"], m["codigo_equipo_visitante"], gol(m["goles_casa"]), gol(m["goles_visitante"])
            equipos[h], equipos[a] = txt(m["equipo_local"]), txt(m["equipo_visitante"])
            partidos.append({"r": num(r["codjornada"]) or i, "h": h, "a": a, "d": iso(m["fecha"]), "t": hora(m["hora"]), "hs": x if y is not None else None, "as": y if x is not None else None, "w": campo(m["campo"])})
    return {"fuente": f"https://www.rffm.es/competicion/clasificaciones?temporada={temp}&tipojuego=1&competicion={COMP}&grupo={GRUPO}", "temporada": cal.get("temporada", ""), "jornada": num(cla.get("jornada")), "zonas": zonas, "equipos": equipos, "tabla": tabla, "partidos": partidos}

def fallos(d, viejo):
    n = lambda x: sum(p["hs"] is not None for p in x.get("partidos", []))
    f = []
    if len(d["tabla"]) != EQUIPOS: f.append(f"la clasificación trae {len(d['tabla'])} equipos y no {EQUIPOS}")
    if len(d["partidos"]) != EQUIPOS * JORNADAS // 2: f.append(f"el calendario trae {len(d['partidos'])} partidos y no {EQUIPOS * JORNADAS // 2}")
    if {t["e"] for t in d["tabla"]} != set(d["equipos"]): f.append("los equipos de la clasificación y del calendario no coinciden")
    if viejo.get("temporada") == d["temporada"] and n(d) < n(viejo) - 3: f.append(f"los resultados bajan de {n(viejo)} a {n(d)}")
    return f

def main():
    ahora = datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0)
    viejo = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {}
    d = descarga(); f = fallos(d, viejo)
    if f: sys.exit("No se ha tocado nada:\n- " + "\n- ".join(f))
    igual = all(viejo.get(k) == v for k, v in d.items())
    if igual and (ahora - datetime.datetime.fromisoformat(viejo["comprobado"])).total_seconds() < LATIDO: return print("Sin cambios en la RFFM")
    cab = {"cambiado": viejo["cambiado"] if igual else ahora.isoformat(), "comprobado": ahora.isoformat()}
    fila = lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":"))
    lista = lambda k: f'"{k}":[\n' + ",\n".join(map(fila, d[k])) + "\n]"
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(fila({**cab, **{k: d[k] for k in ("fuente", "temporada", "jornada", "zonas", "equipos")}})[:-1] + ",\n" + lista("tabla") + ",\n" + lista("partidos") + "}\n", encoding="utf-8")
    print("Sin cambios; se anota la comprobación" if igual else f"Actualizado: jornada {d['jornada']}, {sum(p['hs'] is not None for p in d['partidos'])} resultados")

if __name__ == "__main__": main()
