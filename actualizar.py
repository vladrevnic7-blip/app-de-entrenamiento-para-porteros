#!/usr/bin/env python3
"""Actualiza los datos de la RFFM que usa la app: rffm.json, cal/ y las láminas de escudos de clubes nuevos.
Descarga en una carpeta temporal, comprueba y solo entonces copia aquí. Si algo no cuadra, sale con error y no toca nada.

  python3 actualizar.py            descarga, comprueba y actualiza (unos 3 minutos)
  python3 actualizar.py --ver      lo mismo sin copiar nada

Los escudos que ya hay no se rehacen: ni los restaurados ni los aportados a mano (propios/).
Necesita: pip install scipy pillow numpy ncnn"""
import json, shutil, subprocess, sys, tempfile
from pathlib import Path

R = Path(__file__).resolve().parent

def count(rf, cal):
    res = sum(m[2] is not None for f in sorted(cal.glob("*.json")) for g in json.loads(f.read_text(encoding="utf-8"))["g"].values() for r in g["r"] for m in r[2])
    gs = [g for c in rf["comps"] for g in c["groups"]]
    return {"ligas": len(rf["comps"]), "grupos": len(gs), "equipos": sum(len(g.get("table") or g["teams"]) for g in gs), "resultados": res}

def main(tmp):
    run = lambda *a: subprocess.run([sys.executable, *map(str, a)], check=True)
    run(R / "sync_rffm.py", tmp / "raw.json"); run(R / "escudos.py", tmp / "raw.json", tmp / "src", tmp / "out", R / "rffm.json")
    old, new, out = json.loads((R / "rffm.json").read_text(encoding="utf-8")), json.loads((tmp / "out/rffm.json").read_text(encoding="utf-8")), tmp / "out"
    a, b, bad = count(old, R / "cal"), count(new, out / "cal"), []
    if old["season"] != new["season"]: bad.append(f"ha cambiado la temporada ({old['season']} → {new['season']}): revisar a mano")
    bad += [f"{k}: baja de {a[k]} a {b[k]}" for k in a if b[k] < a[k] * (.995 if k == "resultados" else .9)]
    bad += [f"las láminas {k} que ya había no se conservan" for k in ("sheets", "hd") if new[k][:len(old[k])] != old[k]]
    bad += [f"falta la lámina {n}" for n in new["sheets"] + new["hd"] if n and not (R / "escudos" / n).exists() and not (out / "escudos" / n).exists()]
    if set(old["own"]) - set(new["own"]): bad.append("se ha perdido algún escudo aportado a mano")
    if len(list((out / "cal").glob("*.json"))) != new["cals"]: bad.append("no coinciden los archivos de calendario")
    print("antes ", a, old["updated"]); print("ahora ", b, new["updated"], f"({b['resultados'] - a['resultados']:+d} resultados)")
    if bad: sys.exit("NO SE HA TOCADO NADA:\n- " + "\n- ".join(bad))
    sheets = sorted(f.name for f in (out / "escudos").glob("*.webp")); gone = sorted({f.name for f in (R / "cal").glob("*.json")} - {f.name for f in (out / "cal").glob("*.json")})
    print("láminas de escudos nuevas:", ", ".join(sheets) or "ninguna"); print("calendarios que sobran:", ", ".join(gone) or "ninguno")
    if "--ver" in sys.argv: return print("Solo comprobación: no se ha copiado nada.")
    for n in sheets: shutil.copy(out / "escudos" / n, R / "escudos" / n)
    shutil.copy(out / "rffm.json", R / "rffm.json")
    for f in (R / "cal").glob("*.json"): f.unlink()
    for f in (out / "cal").glob("*.json"): shutil.copy(f, R / "cal" / f.name)
    print("Actualizado.")

if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as t: main(Path(t))
