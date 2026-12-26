// Infantil A. Los partidos y la clasificación de la liga con «rffm» salen de datos/grupo9.json, que se renueva solo
// (sync.py + .github/workflows/infantil-rffm.yml). El resto sale de base.json más los cambios hechos en este dispositivo.
{
const RAW = 'https://raw.githubusercontent.com/gklab27/app-de-entrenamiento-para-porteros/main/infantil/datos/grupo9.json';
const $ = s => document.querySelector(s), main = $('#main'), dlg = $('#dlg');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(7)), b => (b % 36).toString(36)).join('');
const empty = () => ({ logo: '', leagues: {}, teams: {}, matches: {}, del: [] });
const S = { base: null, rf: null, patch: empty(), lg: '', tab: 'mio', jor: 0, checked: 0 };
let M = null;

const ICON = {
  inicio: '<path d="M3 11 12 4l9 7v9h-6v-6H9v6H3z"/>', partidos: '<rect x="3" y="5" width="18" height="16"/><path d="M3 10h18M8 2v5M16 2v5"/>',
  clasificacion: '<path d="M4 21V12h5v9M9.500 21V4h5v17M15 21v-6h5v6M2 21h20"/>', equipos: '<path d="M8 3 2 7l2 5 3-1v10h10V11l3 1 2-5-6-4c-1 3-7 3-8 0z"/>',
  ajustes: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2.500"/><circle cx="8" cy="17" r="2.500"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', izq: '<path d="m15 5-7 7 7 7"/>', der: '<path d="m9 5 7 7-7 7"/>'
};
const ico = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
const NAV = [['inicio', 'Inicio'], ['partidos', 'Partidos'], ['clasificacion', 'Clasificación'], ['equipos', 'Equipos'], ['ajustes', 'Ajustes']];

/* Fechas: siempre en hora local, nunca con toISOString */
const p2 = n => String(n).padStart(2, '0'), iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const fmt = (s, o) => s ? day(s).toLocaleDateString('es-ES', o) : 'Sin fecha';
const long = s => { const t = fmt(s, { weekday: 'long', day: 'numeric', month: 'long' }); return t[0].toUpperCase() + t.slice(1); };
const days = s => Math.round((day(s) - day(iso(new Date()))) / 864e5);
const stamp = s => new Date(s).toLocaleString('es-ES', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

/* Imágenes: rutas propias o data URI de imagen; estas pasan a blob: para no repetir cientos de KB en la página */
const DATA = /^data:(image\/(?:png|jpeg|webp|gif));base64,([\w+/=\s]+)$/, blobs = new Map();
const src = u => {
  if (/^img\/[\w.-]+$/.test(u || '')) return u;
  if (!blobs.has(u)) { const m = DATA.exec(u || ''); blobs.set(u, m ? URL.createObjectURL(new Blob([Uint8Array.from(atob(m[2]), c => c.charCodeAt(0))], { type: m[1] })) : ''); }
  return blobs.get(u);
};
const crest = t => { const u = src(t?.logo); return u ? `<img class="cr" src="${u}" alt="" loading="lazy">` : `<span class="cr" aria-hidden="true">${esc((t?.name || '?').slice(0, 2))}</span>`; };

/* Guardado en el dispositivo (IndexedDB: las copias con imágenes no caben en localStorage) */
const idb = new Promise(ok => { try { const r = indexedDB.open('infantil-a', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch { ok(null); } });
const get = async k => { const d = await idb; return d && new Promise(ok => { const r = d.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); }); };
const put = async (k, v) => { const d = await idb; if (!d) throw Error('sin almacén'); return new Promise((ok, no) => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); }); };
let tt; const toast = s => { $('#toast').textContent = s; clearTimeout(tt); tt = setTimeout(() => $('#toast').textContent = '', 3600); };
async function save(msg) {
  build(); draw(true);
  try { await put('patch', S.patch); navigator.storage?.persist?.().catch(() => { }); if (msg) toast(msg); } catch { toast('No se ha podido guardar en este dispositivo'); }
}

/* Modelo: base + cambios del dispositivo + datos de la RFFM */
const far = (a, b) => { // distancia de color Lab
  const lab = c => { const [r, g, b] = c.map(x => (x /= 255) <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4), f = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; const x = f((.4124 * r + .3576 * g + .1805 * b) / .9505), y = f(.2126 * r + .7152 * g + .0722 * b), z = f((.0193 * r + .1192 * g + .9505 * b) / 1.089); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
  const p = lab(a), q = lab(b); return Math.hypot(...p.map((v, i) => v - q[i]));
};
const okRf = d => d && Array.isArray(d.tabla) && Array.isArray(d.partidos) && d.partidos.length && d.equipos;
function build() {
  const P = S.patch, del = new Set(P.del);
  const mix = k => { const b = S.base[k], ids = new Set(b.map(x => x.id)); return [...b.map(x => ({ ...x, ...P[k][x.id] })), ...Object.entries(P[k]).filter(([i]) => !ids.has(i)).map(([id, x]) => ({ id, ...x }))].filter(x => !del.has(x.id)); };
  const leagues = mix('leagues'), teams = mix('teams'), kits = Object.fromEntries(mix('matches').map(m => [m.id, m]));
  const matches = Object.values(kits).filter(m => m.h && !leagues.find(l => l.id === m.lg)?.rffm);
  const rl = leagues.find(l => l.rffm), rf = okRf(S.rf) ? S.rf : null, tables = {};
  if (rl && rf) {
    const by = {}; teams.filter(t => t.lg === rl.id && t.rf).forEach(t => by[t.rf] = t);
    for (const [c, n] of Object.entries(rf.equipos)) { if (by[c]) by[c].oficial = n; else teams.push(by[c] = { id: 'rf' + c, lg: rl.id, rf: c, name: n, oficial: n, logo: '', kit: '', kit2: '' }); }
    for (const p of rf.partidos) { const h = by[p.h].id, a = by[p.a].id, id = `r-${h}-${a}`; matches.push({ id, lg: rl.id, h, a, d: p.d, t: p.t, r: p.r, w: p.w, pl: p.hs == null ? 0 : 1, hs: p.hs, as: p.as, kh: kits[id]?.kh, ka: kits[id]?.ka, auto: 1 }); }
    tables[rl.id] = rf.tabla.map(r => ({ ...r, id: by[r.e]?.id })).filter(r => r.id);
  }
  const T = new Map(teams.map(t => [t.id, t]));
  const ms = matches.filter(m => T.has(m.h) && T.has(m.a)).sort((a, b) => (a.d || '9').localeCompare(b.d || '9') || (a.t || '99').localeCompare(b.t || '99'));
  for (const m of ms) { // equipación por defecto: visitante nuestro, la segunda; rival, la primera salvo que se confunda con la del local
    const h = T.get(m.h), a = T.get(m.a), hc = m.kh === 'v' ? h.kit2c : h.kitc;
    m.kh = m.kh === 'v' ? 'v' : 'l'; m.ka = m.ka || (a.mine || (hc && a.kitc && far(hc, a.kitc) < 20) ? 'v' : 'l');
  }
  for (const l of leagues) if (!tables[l.id]) tables[l.id] = l.rffm ? [] : count(teams.filter(t => t.lg === l.id), ms.filter(m => m.lg === l.id && m.pl));
  M = { leagues, teams, T, ms, tables, logo: P.logo || S.base.logo };
  if (!leagues.some(l => l.id === S.lg)) S.lg = leagues[0]?.id || '';
}
function count(ts, ms) {
  const R = new Map(ts.map(t => [t.id, { id: t.id, pts: 0, pj: 0, g: 0, x: 0, p: 0, gf: 0, gc: 0, ra: '', z: -1 }]));
  for (const m of ms) for (const [id, f, c] of [[m.h, m.hs, m.as], [m.a, m.as, m.hs]]) { const r = R.get(id); if (!r) continue; const k = f > c ? 'G' : f < c ? 'P' : 'E'; r.pj++; r.gf += f; r.gc += c; r.ra = (r.ra + k).slice(-5); r[{ G: 'g', E: 'x', P: 'p' }[k]]++; r.pts += { G: 3, E: 1, P: 0 }[k]; }
  return [...R.values()].sort((a, b) => b.pts - a.pts || (b.gf - b.gc) - (a.gf - a.gc) || b.gf - a.gf).map((r, i) => ({ ...r, pos: i + 1 }));
}
const lig = () => M.leagues.find(l => l.id === S.lg), team = id => M.T.get(id), teamsOf = lg => M.teams.filter(t => t.lg === lg), yo = () => teamsOf(S.lg).find(t => t.mine);
const list = f => M.ms.filter(m => m.lg === S.lg && (!f || f(m))), mine = m => team(m.h).mine || team(m.a).mine, has = id => m => m.h === id || m.a === id;
const late = m => !m.pl && m.d && days(m.d) < 0;
const res = (m, id) => { if (!m.pl) return ''; const d = m.h === id ? m.hs - m.as : m.as - m.hs; return d > 0 ? 'G' : d < 0 ? 'P' : 'E'; };
const WORD = { G: 'Ganado', E: 'Empatado', P: 'Perdido' }, chip = k => k ? `<span class="r ${k}" title="${WORD[k]}">${k}</span>` : '<span></span>';

/* Piezas */
const kitImg = (t, k) => { const u = src((k === 'v' && t.kit2) || t.kit); return u ? `<img class="kit" src="${u}" alt="${k === 'v' && t.kit2 ? 'Segunda' : 'Primera'} equipación de ${esc(t.name)}">` : `<div class="kit nokit">${crest(t)}</div>`; };
const side = (m, k) => { const t = team(m[k]); return `<figure>${kitImg(t, m['k' + k])}<figcaption>${crest(t)}${esc(t.name)}</figcaption></figure>`; };
const mid = m => m.pl ? `<div class="mid">${m.hs}–${m.as}</div>` : `<div class="mid">${m.t && !late(m) ? esc(m.t) : 'VS'}<small>${late(m) ? (m.auto ? 'Sin resultado en la RFFM' : 'Falta el resultado') : m.t ? '' : 'Hora por confirmar'}</small></div>`;
const duel = m => `<div class="duel">${side(m, 'h')}${mid(m)}${side(m, 'a')}</div>`;
function row(m, id) {
  const line = k => { const t = team(m[k]); return `<span class="${t.mine ? 'yo' : ''}">${crest(t)}${esc(t.name)}</span>`; };
  const lo = k => m.pl && (k === 'h' ? m.hs < m.as : m.as < m.hs) ? 'lo' : '';
  return `<button class="m" type="button" data-a="match" data-id="${esc(m.id)}"><span class="d">${m.d ? `<b>${day(m.d).getDate()}</b>${fmt(m.d, { month: 'short' })}` : '—'}</span><span class="ts">${line('h')}${line('a')}</span>${m.pl ? `<span class="gs"><span class="${lo('h')}">${m.hs}</span><span class="${lo('a')}">${m.as}</span></span>` : `<span class="h">${late(m) ? 'Sin resultado' : esc(m.t) || 'Sin hora'}</span>`}${id ? chip(res(m, id)) : '<span></span>'}</button>`;
}
const rows = (ms, id, dos) => ms.length ? `<div class="ms ${dos ? 'dos' : ''}">${ms.map(m => row(m, id)).join('')}</div>` : '<p class="nada">No hay partidos.</p>';
function table(rs, mini) {
  const dg = r => { const d = r.gf - r.gc; return d > 0 ? '+' + d : d; }, H = [['Pts', 'Puntos'], ['PJ', 'Jugados'], ['DG', 'Diferencia de goles'], ...(mini ? [] : [['G', 'Ganados'], ['E', 'Empatados'], ['P', 'Perdidos'], ['GF', 'Goles a favor'], ['GC', 'Goles en contra'], ['Racha', 'Últimos cinco partidos, el más reciente a la derecha']])];
  return `<div class="scroll"><table><thead><tr><th scope="col">Pos.</th><th scope="col" class="name">Equipo</th>${H.map(([a, b]) => `<th scope="col"><abbr title="${b}" style="text-decoration:none">${a}</abbr></th>`).join('')}</tr></thead><tbody>${rs.map(r => { const t = team(r.id); return `<tr class="${t.mine ? 'yo' : ''}"><td class="pos ${r.z >= 0 ? 'z' : ''}">${r.pos}</td><th scope="row" class="name"><button type="button" data-a="team" data-id="${esc(t.id)}">${crest(t)}<span>${esc(t.name)}${r.san ? `<small class="mut"> (sanción: ${r.san} pts)</small>` : ''}</span></button></th><td class="pts">${r.pts}</td><td>${r.pj}</td><td>${dg(r)}</td>${mini ? '' : `<td>${r.g}</td><td>${r.x}</td><td>${r.p}</td><td>${r.gf}</td><td>${r.gc}</td><td><span class="ra">${[...r.ra].map(chip).join('')}</span></td>`}</tr>`; }).join('')}</tbody></table></div>`;
}
const fresh = () => lig()?.rffm && S.rf ? `Datos de rffm.es, último cambio el ${stamp(S.rf.cambiado)}` : 'Se calcula con los resultados que apuntes';
const stale = () => { if (!lig()?.rffm) return ''; if (!okRf(S.rf)) return '<p class="note">No se han podido cargar los datos de la RFFM. Comprueba la conexión y vuelve a abrir la app.</p>'; const h = (Date.now() - new Date(S.rf.comprobado)) / 36e5; return h > 48 ? `<p class="note">Los datos de la RFFM no se renuevan desde el ${stamp(S.rf.comprobado)}. Puede haber resultados más recientes en rffm.es.</p>` : ''; };

/* Pantallas */
const V = {
  inicio() {
    const l = lig(), me = yo(); if (!l) return `<div class="wrap"><h1>Sin ligas</h1><p>Añade una liga en <a href="#ajustes">Ajustes</a>.</p></div>`;
    const own = me ? list(has(me.id)) : [], next = own.find(m => !m.pl && m.d && days(m.d) >= 0), pend = own.filter(late), last = own.filter(m => m.pl).reverse(), m = next || pend[0] || last[0], rs = M.tables[l.id], i = rs.findIndex(r => r.id === me?.id), from = Math.max(0, Math.min(i - 2, rs.length - 5));
    const n = m && m.d ? days(m.d) : 0, title = !m ? '' : m === next ? 'Próximo partido' : m.pl ? 'Último partido' : 'Partido sin resultado';
    const hero = m ? `<section class="hero"><svg class="sw" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 96C42 97 84 74 100 10V58C88 84 62 101 30 101H0z" fill="#ec1370"/><path d="M0 101C46 99 82 84 100 58V101z" fill="#7d0a3a"/></svg>
      <header><h1>${title}</h1><p>${m.r ? `Jornada ${m.r}. ` : ''}${long(m.d)}${m === next ? `, ${n === 0 ? 'hoy' : n === 1 ? 'mañana' : `faltan ${n} días`}` : ''}</p>${m.w ? `<p>${esc(m.w)}</p>` : ''}</header>${duel(m)}
      <div class="acts"><button class="b p" type="button" data-a="match" data-id="${esc(m.id)}">${late(m) && !m.auto ? 'Apuntar resultado' : 'Ver partido'}</button><a class="b" href="#partidos">Todos los partidos</a></div></section>` : '';
    return hero + `<div class="wrap">${stale()}<div class="cols"><section class="sec"><div class="hd"><h2>${last.length ? 'Últimos resultados' : 'Partidos'}</h2></div>${rows(last.length ? last.slice(0, 5) : own, me?.id)}${last.length && pend.length ? `<h3>Sin resultado</h3>${rows(pend, me?.id)}` : ''}</section>
      <section class="sec"><div class="hd"><h2>${i >= 0 && rs[i].pj ? `${rs[i].pos}.º con ${rs[i].pts} puntos` : 'Clasificación'}</h2><a href="#clasificacion">Ver completa</a></div>${table(i < 0 ? rs.slice(0, 5) : rs.slice(from, from + 5), true)}${src(l.photo) ? `<figure class="foto"><img src="${src(l.photo)}" alt="Foto del equipo"></figure>` : ''}</section></div></div>`;
  },
  partidos() {
    const l = lig(), me = yo(), all = S.tab === 'todos' || !me, ms = all ? list() : list(has(me.id)), js = [...new Set(ms.map(m => m.r))].filter(Boolean).sort((a, b) => a - b);
    let body;
    if (all && l?.rffm && js.length) {
      if (!js.includes(S.jor)) S.jor = near(js); const k = js.indexOf(S.jor), r = ms.filter(m => m.r === S.jor);
      body = `<div class="jor"><button class="b" type="button" data-a="jor" data-v="${js[k - 1] || ''}" aria-label="Jornada anterior" ${k ? '' : 'disabled'}>${ico('izq')}</button><select id="jor" aria-label="Jornada">${js.map(j => `<option value="${j}" ${j === S.jor ? 'selected' : ''}>Jornada ${j}</option>`).join('')}</select><button class="b" type="button" data-a="jor" data-v="${js[k + 1] || ''}" aria-label="Jornada siguiente" ${js[k + 1] ? '' : 'disabled'}>${ico('der')}</button></div>${rows(r, '', true)}`;
    } else {
      const part = (t, x) => { if (!x.length) return ''; let mes = ''; const g = []; for (const m of x) { const k = m.d ? fmt(m.d, { month: 'long', year: 'numeric' }) : 'Sin fecha'; if (k !== mes) g.push([mes = k, []]); g.at(-1)[1].push(m); } return `<section class="sec"><h2>${t}</h2>${g.map(([k, y]) => `<div><p class="mes">${k}</p>${rows(y, me?.id, true)}</div>`).join('')}</section>`; };
      body = part('Próximos', ms.filter(m => !m.pl && !late(m))) + part('Sin resultado', ms.filter(late)) + part('Jugados', ms.filter(m => m.pl).reverse()) || '<p class="nada">Todavía no hay partidos en esta liga.</p>';
    }
    return `<div class="wrap">${stale()}<div class="hd"><h1>Partidos</h1><div class="row">${me && l.rffm ? `<div class="seg" role="group" aria-label="Qué partidos">${[['mio', 'Mi equipo'], ['todos', 'Todo el grupo']].map(([v, t]) => `<button type="button" data-a="tab" data-v="${v}" aria-pressed="${all === (v === 'todos')}">${t}</button>`).join('')}</div>` : ''}${l && !l.rffm ? '<button class="b p" type="button" data-a="new-match">Añadir partido</button>' : ''}</div></div>${body}</div>`;
  },
  clasificacion() {
    const l = lig(), rs = M.tables[S.lg] || [], z = l?.rffm && S.rf?.zonas || [];
    return `<div class="wrap">${stale()}<div class="hd"><div><h1>Clasificación</h1><p>${l?.rffm && S.rf ? `Primera Infantil, Grupo 9. Jornada ${S.rf.jornada}. ` : ''}${fresh()}</p></div>${l?.rffm && /^https:\/\/www\.rffm\.es\//.test(S.rf?.fuente) ? `<a href="${esc(S.rf.fuente)}" target="_blank" rel="noopener">Ver en rffm.es</a>` : ''}</div>${rs.length ? table(rs) : '<p class="nada">Añade equipos a esta liga para ver la tabla.</p>'}${z.map(x => `<p class="key"><i></i>${esc(x.n)}</p>`).join('')}</div>`;
  },
  equipos() {
    const l = lig(), ts = teamsOf(S.lg).sort((a, b) => !!b.mine - !!a.mine || a.name.localeCompare(b.name, 'es'));
    return `<div class="wrap"><div class="hd"><h1>Equipos</h1>${l && !l.rffm ? '<button class="b p" type="button" data-a="edit-team">Añadir equipo</button>' : ''}</div><div class="eqs">${ts.map(t => `<button type="button" class="eq ${t.mine ? 'yo' : ''}" data-a="team" data-id="${esc(t.id)}"><span class="n">${crest(t)}<span>${esc(t.name)}</span></span><span class="ks">${[t.kit, t.kit2].map(k => src(k) ? `<img src="${src(k)}" alt="" loading="lazy">` : '<span></span>').join('')}</span></button>`).join('') || '<p class="nada">Todavía no hay equipos.</p>'}</div></div>`;
  },
  equipo(id) {
    const t = team(id); if (!t) return V.equipos(); if (t.lg !== S.lg) S.lg = t.lg;
    const r = M.tables[t.lg].find(x => x.id === id), ms = list(has(id)), vs = t.mine ? [] : ms.filter(mine), rest = ms.filter(m => !vs.includes(m)), kit = (k, n) => `<figure>${src(k) ? `<img src="${src(k)}" alt="">` : '<p>Sin imagen</p>'}${n}</figure>`;
    return `<div class="wrap"><div class="ficha">${crest(t)}<div><h1>${esc(t.name)}</h1>${t.oficial ? `<p class="mut">En la RFFM: ${esc(t.oficial)}</p>` : ''}</div><button class="b" type="button" data-a="edit-team" data-id="${esc(id)}">Editar equipo</button></div>
      ${r ? `<div class="nums">${[[r.pos + '.º', 'posición'], [r.pts, 'puntos'], [r.pj, 'jugados'], [r.g, 'ganados'], [r.x, 'empatados'], [r.p, 'perdidos'], [r.gf, 'goles a favor'], [r.gc, 'goles en contra']].map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('')}</div>` : ''}
      <div class="cols"><section class="sec"><h2>Equipaciones</h2><div class="kits">${kit(t.kit, 'Primera')}${kit(t.kit2, 'Segunda')}</div></section>${vs.length ? `<section class="sec"><h2>Contra nosotros</h2>${rows(vs, yo()?.id)}</section>` : ''}</div>
      <section class="sec"><h2>${vs.length ? 'Resto de partidos' : 'Partidos'}</h2>${rows([...rest.filter(m => m.pl).reverse(), ...rest.filter(m => !m.pl)], id, true)}</section></div>`;
  },
  ajustes() {
    return `<div class="wrap"><h1>Ajustes</h1><section class="sec"><div class="hd"><h2>Ligas</h2><button class="b p" type="button" data-a="edit-league">Añadir liga</button></div><div class="lst">${M.leagues.map(l => `<div>${crest(l)}<p><b>${esc(l.name)}</b><span class="mut">${l.rffm ? 'Se actualiza sola con la RFFM' : 'Resultados a mano'}</span></p><button class="b" type="button" data-a="edit-league" data-id="${esc(l.id)}">Editar</button></div>`).join('')}</div></section>
      <section class="sec"><h2>Datos de la RFFM</h2>${okRf(S.rf) ? `<p>Primera Infantil, Grupo 9, temporada ${esc(S.rf.temporada)}. Último cambio el ${stamp(S.rf.cambiado)}. La app busca datos nuevos al abrirla y cada cinco minutos.</p>` : '<p class="note">No se han podido cargar.</p>'}<div class="row"><button class="b" type="button" data-a="refresh">Buscar datos nuevos</button></div></section>
      <section class="sec"><h2>Copia de seguridad</h2><p>Los escudos, equipaciones, ligas y partidos que cambies se guardan solo en este dispositivo. Con una copia puedes pasarlos a otro.</p><div class="row"><button class="b" type="button" data-a="export">Guardar copia</button><label class="b" for="imp">Recuperar copia</label><input id="imp" type="file" accept=".json,application/json" hidden></div></section>
      <section class="sec"><h2>Escudo de la app</h2><div class="row"><img src="${src(M.logo)}" alt="" style="height:72px"><button class="b" type="button" data-a="edit-club">Cambiar</button></div></section>
      ${JSON.stringify(S.patch) !== JSON.stringify(empty()) ? '<section class="sec"><h2>Volver al principio</h2><p>Borra de este dispositivo todos tus cambios. Los datos de la RFFM se mantienen.</p><div class="row"><button class="b no" type="button" data-a="reset">Borrar mis cambios</button></div></section>' : ''}</div>`;
  }
};
const near = js => { const d = j => M.ms.filter(m => m.lg === S.lg && m.r === j && m.d).map(m => m.d).sort()[0] || '9', next = js.find(j => d(j) !== '9' && days(d(j)) >= 0); return next && (days(d(next)) <= 5 || next === js[0]) ? next : S.rf?.jornada && js.includes(S.rf.jornada) ? S.rf.jornada : js.at(-1); };

function draw(keep) {
  try { localStorage.setItem('infantil-lg', S.lg); } catch { }
  const h = location.hash.slice(1) || 'inicio', v = h.startsWith('equipo-') ? 'equipo' : V[h] && h !== 'equipo' ? h : 'inicio', y = scrollY;
  main.innerHTML = V[v](h.slice(7));
  $('#club').src = src(M.logo) || 'img/club.webp';
  $('#nav').innerHTML = NAV.map(([k, n]) => `<a href="#${k}" ${k === v || (v === 'equipo' && k === 'equipos') ? 'aria-current="page"' : ''}>${ico(k)}${n}</a>`).join('');
  $('#ligas').innerHTML = M.leagues.map(l => `<button type="button" data-a="lg" data-id="${esc(l.id)}" aria-pressed="${l.id === S.lg}">${crest(l)}${esc(l.name)}</button>`).join('');
  scrollTo(0, keep ? y : 0);
}

/* Ventanas */
const open = (title, body) => { dlg.innerHTML = `<header><h2 id="dlg-t">${title}</h2><button class="x" type="button" data-a="close" aria-label="Cerrar">${ico('x')}</button></header><div class="dlg">${body}</div>`; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; };
function showMatch(id) {
  const m = M.ms.find(x => x.id === id); if (!m) return; const back = M.ms.find(x => x.lg === m.lg && x !== m && x.h === m.a && x.a === m.h);
  const pick = k => { const t = team(m[k]); return t.kit2 ? `<div><p class="mut" style="margin-bottom:6px">${esc(t.name)}</p><div class="seg" role="group" aria-label="Equipación de ${esc(t.name)}">${[['l', 'Primera'], ['v', 'Segunda']].map(([v, n]) => `<button type="button" data-a="kit" data-id="${esc(id)}" data-k="k${k}" data-v="${v}" aria-pressed="${m['k' + k] === v}">${n}</button>`).join('')}</div></div>` : ''; };
  open(m.r ? `Jornada ${m.r}` : 'Partido', `${duel(m)}<dl><dt>Fecha</dt><dd>${long(m.d)}</dd><dt>Hora</dt><dd>${esc(m.t) || 'Por confirmar'}</dd>${m.w ? `<dt>Campo</dt><dd>${esc(m.w)}<br><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('Campo de fútbol ' + m.w + ', Madrid')}" target="_blank" rel="noopener">Buscar en el mapa</a></dd>` : ''}${back ? `<dt>${back.r < m.r ? 'Ida' : 'Vuelta'}</dt><dd>${back.pl ? `${esc(team(back.h).name)} ${back.hs}–${back.as} ${esc(team(back.a).name)}` : `${long(back.d)}, en campo de ${esc(team(back.h).name)}`}</dd>` : ''}</dl><div class="f2">${pick('h')}${pick('a')}</div>${m.auto ? '<p class="mut sm">La fecha, el campo y el resultado los pone la RFFM. La equipación la eliges tú.</p>' : `<div class="row"><button class="b p" type="button" data-a="edit-match" data-id="${esc(id)}">${late(m) ? 'Apuntar resultado' : 'Editar partido'}</button></div>`}`);
}
let form = null; // {kind, id, imgs, colors}
const inp = (id, label, v = '', x = '') => `<label for="${id}">${label}<input id="${id}" name="${id}" value="${esc(v)}" ${x}></label>`;
const sel = (id, label, os, v) => `<label for="${id}">${label}<select id="${id}" name="${id}">${os.map(([a, b]) => `<option value="${esc(a)}" ${a === v ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></label>`;
const pic = (id, label, u) => `<div class="im"><span id="${id}-v">${src(u) ? `<img src="${src(u)}" alt="">` : ''}</span><div><p style="margin-bottom:6px;font-weight:600">${label}</p><input id="f-${id}" type="file" accept="image/png,image/jpeg,image/webp" data-img="${id}"><label class="b" for="f-${id}">Elegir imagen</label></div></div>`;
const foot = del => `<p class="err" role="alert"></p><div class="row"><button class="b p">Guardar</button>${del ? '<button class="b no" type="button" data-a="del">Borrar</button>' : ''}</div>`;
const F = {
  league(id) { const l = M.leagues.find(x => x.id === id) || {}; form = { kind: 'league', id, imgs: {} }; open(id ? 'Editar liga' : 'Nueva liga', `<form>${inp('name', 'Nombre', l.name, 'required maxlength="60"')}${pic('logo', 'Logotipo', l.logo)}${pic('photo', 'Foto del equipo para la portada', l.photo)}${foot(id && !l.rffm)}</form>`); },
  team(id) { const t = team(id) || {}; form = { kind: 'team', id, imgs: {} }; open(id ? 'Editar equipo' : 'Nuevo equipo', `<form>${inp('name', 'Nombre', t.name, 'required maxlength="60"')}${pic('logo', 'Escudo', t.logo)}${pic('kit', 'Primera equipación', t.kit)}${pic('kit2', 'Segunda equipación', t.kit2)}${foot(id && !t.rf && !t.mine)}</form>`); },
  match(id) {
    const m = M.ms.find(x => x.id === id) || { kh: 'l', ka: 'v' }, ts = teamsOf(S.lg).map(t => [t.id, t.name]), n = k => m.pl ? m[k] : ''; form = { kind: 'match', id, imgs: {} };
    if (ts.length < 2) return toast('Añade antes los equipos de esta liga');
    open(id ? 'Editar partido' : 'Nuevo partido', `<form><div class="f2">${sel('h', 'Local', ts, m.h || ts[0][0])}${sel('a', 'Visitante', ts, m.a || ts[1][0])}${inp('hs', 'Goles local', n('hs'), 'type="number" min="0" max="99" inputmode="numeric"')}${inp('as', 'Goles visitante', n('as'), 'type="number" min="0" max="99" inputmode="numeric"')}${inp('d', 'Fecha', m.d, 'type="date" required')}${inp('t', 'Hora', m.t, 'type="time"')}${inp('r', 'Jornada', m.r || '', 'type="number" min="1" max="99" inputmode="numeric"')}${inp('w', 'Campo', m.w, 'maxlength="80"')}${sel('kh', 'Equipación local', [['l', 'Primera'], ['v', 'Segunda']], m.kh)}${sel('ka', 'Equipación visitante', [['l', 'Primera'], ['v', 'Segunda']], m.ka)}</div><p class="mut sm">Deja los goles vacíos si aún no se ha jugado.</p>${foot(id)}</form>`);
  },
  club() { form = { kind: 'club', imgs: {} }; open('Escudo de la app', `<form>${pic('logo', 'Escudo', M.logo)}${foot()}</form>`); }
};
const store = (k, id, x) => { S.patch[k][id] = { ...S.patch[k][id], ...x }; };
function submit(e) {
  e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)), err = t => { $('.err').textContent = t; }, id = form.id || uid(), name = (f.name || '').trim(); let msg = 'Guardado';
  if ('name' in f && !name) return err('Escribe un nombre.');
  if (form.kind === 'club') { if (form.imgs.logo) S.patch.logo = form.imgs.logo; }
  else if (form.kind === 'league') {
    store('leagues', id, { name, ...form.imgs });
    if (!form.id) { const me = M.teams.find(t => t.mine); if (me) { const { id: _, rf, oficial, ...x } = me; store('teams', uid(), { ...x, lg: id }); } S.lg = id; msg = 'Liga creada con tu equipo dentro'; }
  }
  else if (form.kind === 'team') store('teams', id, { name, ...(form.id ? {} : { lg: S.lg, logo: '', kit: '', kit2: '' }), ...form.imgs });
  else {
    if (f.h === f.a) return err('El local y el visitante tienen que ser distintos.');
    if ((f.hs === '') !== (f.as === '')) return err('Pon los goles de los dos equipos, o deja los dos vacíos.');
    const pl = f.hs !== '' ? 1 : 0; store('matches', id, { lg: S.lg, h: f.h, a: f.a, d: f.d, t: f.t, r: +f.r || 0, w: f.w.trim(), pl, hs: pl ? +f.hs : 0, as: pl ? +f.as : 0, v: 'c', kh: f.kh, ka: f.ka });
  }
  dlg.close(); save(msg);
}
function remove(b) {
  if (!b.dataset.ok) { b.dataset.ok = 1; b.textContent = form.kind === 'match' ? 'Pulsa otra vez para borrar' : 'Se borran también sus partidos. Pulsa otra vez'; return; }
  const k = { league: 'leagues', team: 'teams', match: 'matches' }[form.kind], gone = [form.id];
  if (form.kind === 'league') gone.push(...teamsOf(form.id).map(t => t.id), ...M.ms.filter(m => m.lg === form.id).map(m => m.id));
  if (form.kind === 'team') gone.push(...M.ms.filter(has(form.id)).map(m => m.id));
  for (const id of gone) for (const x of ['leagues', 'teams', 'matches']) delete S.patch[x][id];
  const base = new Set(['leagues', 'teams', 'matches'].flatMap(x => S.base[x].map(y => y.id))); S.patch.del = [...new Set([...S.patch.del, ...gone.filter(i => base.has(i))])];
  dlg.close(); if (location.hash.startsWith('#equipo-')) history.replaceState(null, '', '#equipos'); save('Borrado');
}

/* Imágenes que elige el usuario: se reducen y se guarda el color del pecho, para saber si dos equipaciones se confunden */
const load = async u => { const i = new Image(); i.src = u; await i.decode(); return i; };
async function shrink(blob, max, photo) {
  const u = URL.createObjectURL(blob);
  try { const i = await load(u), k = Math.min(1, max / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); const x = c.getContext('2d'); if (photo) { x.fillStyle = '#0d0d0f'; x.fillRect(0, 0, c.width, c.height); } x.drawImage(i, 0, 0, c.width, c.height); return { url: photo ? c.toDataURL('image/jpeg', .85) : c.toDataURL('image/webp', .9), color: chest(x, c) }; }
  finally { URL.revokeObjectURL(u); }
}
function chest(x, c) {
  const w = Math.round(c.width * .36), h = Math.round(c.height * .65), d = x.getImageData(Math.round(c.width * .32), Math.round(c.height * .25), w || 1, h || 1).data, ch = [[], [], []];
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) for (const k of [0, 1, 2]) ch[k].push(d[i + k]);
  return ch[0].length ? ch.map(a => a.sort((p, q) => p - q)[a.length >> 1]) : null;
}
async function picked(e) {
  const k = e.dataset.img, f = e.files[0]; if (!f) return;
  try { const r = await shrink(f, k === 'photo' ? 1400 : 512, k === 'photo'); form.imgs[k] = r.url; if (k.startsWith('kit')) form.imgs[k + 'c'] = r.color; $(`#${k}-v`).innerHTML = `<img src="${src(r.url)}" alt="">`; } catch { toast('Esa imagen no se puede abrir'); }
}

/* Copia de seguridad, en el mismo formato que App_Infantil_Claude.json */
const inline = async u => { if (!/^img\//.test(u || '')) return u || ''; const b = await (await fetch(u)).blob(); return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); }); };
async function backup() {
  const leagues = await Promise.all(M.leagues.map(async l => ({ id: l.id, name: l.name, logo: await inline(l.logo), photo: await inline(l.photo) })));
  const teams = await Promise.all(M.teams.map(async t => { const r = M.tables[t.lg]?.find(x => x.id === t.id) || {}; return { id: t.id, lg: t.lg, name: t.name, logo: await inline(t.logo), pos: r.pos || 0, pts: r.pts || 0, pj: r.pj || 0, gf: r.gf || 0, gc: r.gc || 0, dg: (r.gf || 0) - (r.gc || 0), kit: await inline(t.kit), kit2: await inline(t.kit2), ...(t.mine ? { mine: 1 } : {}) }; }));
  const matches = M.ms.filter(m => !m.auto || mine(m)).map(m => ({ id: m.id, lg: m.lg, h: m.h, a: m.a, d: m.d, t: m.t || '', r: m.r || 0, pl: m.pl, hs: m.hs || 0, as: m.as || 0, v: m.v || 'c', kh: m.kh, ka: m.ka, ...(m.w ? { w: m.w } : {}) }));
  const u = URL.createObjectURL(new Blob([JSON.stringify({ logo: await inline(M.logo), leagues, teams, matches })], { type: 'application/json' })), a = Object.assign(document.createElement('a'), { href: u, download: `infantil-a-${iso(new Date())}.json` });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4);
}
async function restore(file) {
  let d; try { d = JSON.parse(await file.text()); } catch { return toast('Ese archivo no es una copia de la app'); }
  if (![d?.leagues, d?.teams, d?.matches].every(Array.isArray)) return toast('Ese archivo no es una copia de la app');
  toast('Recuperando la copia…');
  const P = empty(), str = (v, n = 80) => String(v ?? '').slice(0, n), key = s => str(s).normalize('NFKD').replace(/[^\w]/g, '').toUpperCase(), ids = new Map(), ID = v => { v = str(v); if (!ids.has(v)) ids.set(v, /^[\w-]+$/.test(v) ? v : uid()); return ids.get(v); };
  let bad = 0; const pics = new Map(), img = async (u, photo) => { if (!u) return null; if (!pics.has(u)) pics.set(u, (async () => { const m = DATA.exec(u); if (!m) return null; try { return await shrink(new Blob([Uint8Array.from(atob(m[2]), c => c.charCodeAt(0))], { type: m[1] }), photo ? 1400 : 512, photo); } catch { bad++; return null; } })()); return pics.get(u); };
  const rl = S.base.leagues.find(l => l.rffm), me = S.base.teams.find(t => t.mine);
  for (const l of d.leagues) { if (ID(l.id) !== rl.id && key(l.name) === key(rl.name)) ids.set(str(l.id), rl.id); const [a, b] = [await img(l.logo), await img(l.photo, true)]; P.leagues[ID(l.id)] = { name: str(l.name), ...(a ? { logo: a.url } : {}), ...(b ? { photo: b.url } : {}) }; }
  for (const t of d.teams) {
    const lg = ID(t.lg), same = S.base.teams.find(x => x.lg === lg && (x.id === t.id || key(x.name) === key(t.name))); if (same) ids.set(str(t.id), same.id);
    const [a, b, c] = [await img(t.logo), await img(t.kit), await img(t.kit2)];
    P.teams[ID(t.id)] = { lg, name: str(t.name), ...(same ? {} : { logo: '', kit: '', kit2: '' }), ...(a ? { logo: a.url } : {}), ...(b ? { kit: b.url, kitc: b.color } : {}), ...(c ? { kit2: c.url, kit2c: c.color } : {}), ...(t.mine || key(t.name) === key(me.name) ? { mine: 1 } : {}) };
  }
  const k = v => v === 'v' ? 'v' : 'l', n = v => Math.max(0, Math.min(99, parseInt(v) || 0));
  for (const m of d.matches) { const lg = ID(m.lg), h = ID(m.h), a = ID(m.a); if (lg === rl.id) P.matches[`r-${h}-${a}`] = { kh: k(m.kh), ka: k(m.ka) }; else P.matches[ID(m.id)] = { lg, h, a, d: /^\d{4}-\d\d-\d\d$/.test(m.d) ? m.d : '', t: /^\d\d:\d\d$/.test(m.t) ? m.t : '', r: n(m.r), w: str(m.w), pl: m.pl ? 1 : 0, hs: n(m.hs), as: n(m.as), v: 'c', kh: k(m.kh), ka: k(m.ka) }; }
  const inFile = new Set(ids.values()); P.del = [...S.base.leagues, ...S.base.teams, ...S.base.matches].filter(x => !x.rffm && !x.rf && !x.id.startsWith('r-') && !inFile.has(x.id)).map(x => x.id);
  const lo = await img(d.logo); if (lo) P.logo = lo.url;
  S.patch = P; await save(`Copia recuperada: ${d.leagues.length} ligas, ${d.teams.length} equipos y ${d.matches.length} partidos${bad ? `. ${bad === 1 ? 'Una imagen estaba dañada' : bad + ' imágenes estaban dañadas'} y no se ha usado` : ''}`);
}

/* Datos de la RFFM: el archivo publicado con la app y, en la web, el de GitHub, que se renueva antes. Se queda el más reciente */
async function refresh(say) {
  S.checked = Date.now();
  const urls = ['datos/grupo9.json', ...(location.hostname.endsWith('.github.io') ? [RAW] : [])];
  const got = (await Promise.allSettled(urls.map(u => fetch(u, { cache: 'no-cache' }).then(r => r.ok ? r.json() : Promise.reject(r.status))))).map(r => r.value).filter(okRf);
  const old = S.rf, best = [old, ...got].filter(okRf).sort((a, b) => a.comprobado < b.comprobado ? 1 : -1)[0];
  if (!best) return; S.rf = best; const news = old?.cambiado !== best.cambiado;
  if (news || old.comprobado !== best.comprobado) put('rf', best).catch(() => { });
  if (M && news) { build(); draw(true); }
  if (say || (M && news && old)) toast(!got.length ? 'No hay conexión con los datos' : news ? 'Resultados actualizados' : 'No hay cambios en la RFFM');
}

/* Acciones */
const A = {
  lg: b => { S.lg = b.dataset.id; S.jor = 0; if (location.hash.startsWith('#equipo-')) location.hash = 'equipos'; else draw(); },
  tab: b => { S.tab = b.dataset.v; draw(true); }, jor: b => { S.jor = +b.dataset.v; draw(true); },
  match: b => showMatch(b.dataset.id), team: b => { location.hash = 'equipo-' + b.dataset.id; }, close: () => dlg.close(),
  kit: b => { const { id, k, v } = b.dataset, m = M.ms.find(x => x.id === id); if (m.auto) store('matches', id, { kh: m.kh, ka: m.ka, [k]: v }); else store('matches', id, { [k]: v }); save(); showMatch(id); dlg.querySelector(`[data-k="${k}"][data-v="${v}"]`)?.focus(); },
  'new-match': () => F.match(), 'edit-match': b => F.match(b.dataset.id), 'edit-team': b => F.team(b.dataset.id), 'edit-league': b => F.league(b.dataset.id), 'edit-club': () => F.club(), del: remove,
  refresh: () => refresh(true), export: () => backup().catch(() => toast('No se ha podido preparar la copia')),
  reset: b => { if (!b.dataset.ok) { b.dataset.ok = 1; b.textContent = 'Pulsa otra vez para borrarlos'; return; } S.patch = empty(); save('Cambios borrados'); }
};
document.addEventListener('click', e => { if (e.target === dlg) return dlg.close(); const b = e.target.closest('[data-a]'); if (b && !b.disabled) A[b.dataset.a]?.(b); });
document.addEventListener('change', e => { const t = e.target; if (t.id === 'jor') { S.jor = +t.value; draw(true); } else if (t.id === 'imp') { if (t.files[0]) restore(t.files[0]); t.value = ''; } else if (t.dataset.img) picked(t); });
dlg.addEventListener('submit', submit);
addEventListener('hashchange', () => { if (M) { draw(); main.focus({ preventScroll: true }); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - S.checked > 12e4) refresh(); });
setInterval(() => { if (!document.hidden) refresh(); }, 3e5);

(async () => {
  try { S.lg = localStorage.getItem('infantil-lg') || ''; } catch { }
  try {
    const [b, p, r] = await Promise.all([fetch('base.json').then(r => r.json()), get('patch').catch(() => null), get('rf').catch(() => null)]);
    S.base = b; if (p) S.patch = { ...empty(), ...p }; if (okRf(r)) S.rf = r; await refresh(); build(); draw();
  } catch (e) { console.error(e); main.innerHTML = '<div class="wrap"><h1>No se ha podido abrir</h1><p>Comprueba la conexión y vuelve a cargar la página.</p></div>'; }
})();
}
