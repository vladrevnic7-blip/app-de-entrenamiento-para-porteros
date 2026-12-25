# Compara los resultados con las clasificaciones oficiales
import json; from pathlib import Path; R=Path(__file__).resolve().parent.parent
from collections import Counter
d=json.load(open(R/'rffm.json')); F=[json.load(open(f))['g'] for f in sorted((R/'cal').glob('*.json'))]
rows=ok=badpts=rest=0; dif=[]; miss=Counter(); wrong=0; hr=set()
for c in d['comps']:
    for g in c['groups']:
        k=F[c['cal']].get(g['id'])
        if not k: miss[c['cat']]+=1; continue
        res={}
        for r in k['r']:
            rest+=len(r)>3
            for m in r[2]:
                a,b,x,y=k['t'][m[0]],k['t'][m[1]],m[2],m[3]; hr.add(len(m[5]) if m[5] else 0)
                if x is None: miss['sin '+c['cat']]+= (m[4] or r[1])<'261225'; continue
                for t,u,v in((a,x,y),(b,y,x)): q=res.setdefault(t,[0,0,0]); q[0]+=1;q[1]+=u;q[2]+=v
        for t in g.get('table') or []:
            rows+=1; q=res.get(t[0],[0,0,0]); same=q==[t[2],t[6],t[7]]; ok+=same
            if not same: dif.append((c['name'],g['name'],t[0],q,[t[2],t[6],t[7]]))
print('filas de clasificación',rows,'cuadran con los resultados',ok,round(ok/rows*100,1),'%'); print(dif[:6]); print('jornadas con descanso',rest,'largos de hora',hr); print(miss.most_common(14))
