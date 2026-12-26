{
  // ───────── Utilidades
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const nf = (v, d = 0) => v == null || !isFinite(v) ? '—' : v.toLocaleString('es-ES', { maximumFractionDigits: d, minimumFractionDigits: d, useGrouping: 'always' });
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => iso(new Date());
  const dt = s => new Date(s + 'T12:00');
  const add = (s, n) => { const d = dt(s); d.setDate(d.getDate() + n); return iso(d); };
  const diff = (a, b) => Math.round((dt(a) - dt(b)) / 864e5);
  const monday = s => add(s, -((dt(s).getDay() + 6) % 7));
  const fmt = (s, o) => /^\d{4}-\d\d-\d\d$/.test(s || '') ? dt(s).toLocaleDateString('es-ES', o) : '—';
  const dShort = s => fmt(s, { day: 'numeric', month: 'short' });
  const dLong = s => fmt(s, { weekday: 'long', day: 'numeric', month: 'long' });
  const range = (a, b) => a.slice(0, 7) === b.slice(0, 7) ? `${+a.slice(8)} al ${fmt(b, { day: 'numeric', month: 'long' })}` : `${dShort(a)} al ${dShort(b)}`;
  const age = b => { if (!/^\d{4}-/.test(b || '')) return null; const t = today(); return t.slice(0, 4) - b.slice(0, 4) - (t.slice(5) < b.slice(5) ? 1 : 0); };
  const plu = (n, a, b) => `${n} ${n === 1 ? a : b || a + 's'}`;
  const season = () => { const d = new Date(), y = d.getFullYear() - (d.getMonth() < 6 ? 1 : 0); return `${y}-${y + 1}`; };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const get = (o, p) => p.split('.').reduce((a, k) => a?.[k], o);
  const put = (o, p, v) => { const k = p.split('.'), l = k.pop(); k.reduce((a, x) => a[x] ??= {}, o)[l] = v; };
  const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  const byDate = (a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || ''));
  const P = { home: 'M3 11l9-7 9 7v9H3zM9 20v-6h6v6', gk: 'M12 11a4 4 0 100-8 4 4 0 000 8zM4 21c0-4.4 3.6-7 8-7s8 2.6 8 7', clip: 'M7 4h10v17H7zM10 2h4v4h-4zM10 11h4M10 15h4', load: 'M3 20h18M6 20v-6M11 20V9M16 20V4', star: 'M4 6h9M4 12h13M4 18h6M17 6h3M20 12h0M14 18h6', cal: 'M4 6h16v14H4zM4 11h16M8 3v5M16 3v5', shield: 'M12 3l8 3v6c0 5-3.5 8-8 9.500-4.500-1.500-8-4.500-8-9.500V6z', plus: 'M12 5v14M5 12h14', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', x: 'M6 6l12 12M18 6L6 18', up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6', warn: 'M12 3l10 18H2zM12 10v5M12 18v.2', file: 'M6 3h8l4 4v14H6zM14 3v4h4', cam: 'M3 8h4l2-3h6l2 3h4v11H3zM12 17a3.500 3.500 0 100-7 3.500 3.500 0 000 7z' };
  const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
  const opt = (list, val, empty) => (empty != null ? `<option value="">${esc(empty)}</option>` : '') + list.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(val ?? '') ? ' selected' : ''}>${esc(l)}</option>`).join('');

  // ───────── Estado
  const LISTS = ['teams', 'keepers', 'photos', 'sessions', 'evals', 'prefs'];
  const empty = () => Object.fromEntries(LISTS.map(l => [l, {}]));
  const WEB = window.EDP_WEB;      // versión web: el cuaderno vive en este navegador (web.js)
  const S = { db: empty(), mode: 'load', slow: false, team: '', week: 0, asof: '', type: '', q: '', D: null, parked: null, cat: null, dl: null, assets: null, busy: 0 };
  let base = null, db = null, loadIx = {}, charts = {};
  const L = l => Object.entries(S.db[l]).map(([id, d]) => ({ id, ...d }));
  const teams = () => L('teams').sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  const keepers = t => L('keepers').filter(k => !(t ?? S.team) || k.teamId === (t ?? S.team)).sort((a, b) => (a.teamId || '').localeCompare(b.teamId || '') || (a.num || 99) - (b.num || 99));
  const sessions = () => L('sessions').filter(s => !S.team || s.teamId === S.team).sort(byDate);
  const evalsOf = k => L('evals').filter(e => e.keeperId === k).sort(byDate);
  const teamName = id => S.db.teams[id]?.name || 'Sin equipo';

  // ───────── Equipo activo, escudo y colores
  const groupRow = (t, name) => { const g = t && catGroup(t); return g && name ? (g.table || g.teams).find(r => r[0] === name) : null; };
  const crestOf = t => groupRow(t, t?.rffm)?.[1] ?? -1, rivalIx = s => groupRow(S.db.teams[s.teamId], s.rival)?.[1] ?? -1;
  const crestColors = ix => S.cat?.crests?.[ix]?.filter(Tema.valid);
  const colorsOf = t => [t?.colors, crestColors(crestOf(t)), t?.tint].find(c => Tema.valid(c?.[0]))?.slice(0, 2).map(c => Tema.valid(c) ? c : '#ffffff') || null;
  const SH = 'M12 1.800l8.600 3v6.400c0 5.500-3.700 9-8.600 11-4.900-2-8.600-5.500-8.600-11V4.800z';
  // Las láminas llevan 6 × 6 escudos ya recortados. En grande se usa la versión HD (3 × 3 por lámina), que sustituye a la normal en cuanto carga
  const webp = /^[\w-]+\.webp$/, hd = {}, sprite = (f, j, n) => `background-image:url(escudos/${f});background-size:${n * 100}% ${n * 100}%;background-position:${j % n * 100 / (n - 1)}% ${Math.floor(j / n) * 100 / (n - 1)}%`;
  function wantHd(ix, s) {
    const f = s * Math.max(1, window.devicePixelRatio || 1) > 112 ? S.cat?.hd?.[Math.floor(ix / 9)] : ''; if (!webp.test(f || '')) return '';
    if (!hd[f]) { const im = hd[f] = new Image(); im.onload = () => { im.ok = true; document.querySelectorAll(`.cr[data-hd="${f}"]`).forEach(e => { e.style.cssText = `--s:${e.style.getPropertyValue('--s')};${sprite(f, +e.dataset.j, 3)}`; }); }; im.onerror = () => delete hd[f]; im.src = 'escudos/' + f; }
    return f;
  }
  function crest(ix, s = 32, c) {
    const f = ix >= 0 ? S.cat?.sheets?.[Math.floor(ix / 36)] : '', j = ix % 36;
    if (webp.test(f || '')) { const h = wantHd(ix, s); return `<span class="cr" aria-hidden="true"${h ? ` data-hd="${h}" data-j="${ix % 9}"` : ''} style="--s:${s}px;${h && hd[h].ok ? sprite(h, ix % 9, 3) : sprite(f, j, 6)}"></span>`; }
    return `<span class="cr" aria-hidden="true" style="--s:${s}px"><svg viewBox="0 0 24 24"><path d="${SH}" fill="${c ? c[0] : 'var(--line)'}"/><path d="M12 1.800l8.600 3v6.400c0 5.500-3.700 9-8.600 11z" fill="${c ? c[1] || '#ffffff' : 'var(--s2)'}"/><path d="${SH}" fill="none" stroke="#fff" stroke-opacity="${c ? .8 : .3}" stroke-width="1.100"/></svg></span>`;
  }
  const teamCrest = (t, s) => crest(crestOf(t), s, colorsOf(t));
  const active = () => S.db.teams[S.team] ? { id: S.team, ...S.db.teams[S.team] } : teams().length === 1 ? teams()[0] : null;
  function palette() {
    if (S.D?.k === 'team') return colorsOf(S.D.d);
    const t = active(), all = t ? [colorsOf(t)] : teams().map(colorsOf);
    return all.length && all.every(c => String(c) === String(all[0])) ? all[0] : null;
  }
  let painted;
  function paint() {
    if (S.mode === 'load') return; const c = palette(), k = String(c); if (k === painted) return; painted = k; Tema.apply(c);
    if (S.mode === 'cloud' && !S.D) try { c ? localStorage.setItem('bp-colores', JSON.stringify(c)) : localStorage.removeItem('bp-colores'); } catch { }
  }
  const pref = () => { S.chosen = true; if (S.mode !== 'load') save('prefs', 'ui', { team: S.team }); };
  function paintSwitch() {
    const el = $('sw'), ts = S.mode === 'load' ? [] : teams(), t = active(); el.hidden = !ts.length; $('app').classList.toggle('has', ts.length > 0); if (!ts.length) return;
    const line = x => [x.comp?.name, x.group?.name].filter(Boolean).join(', ') || x.club || 'Sin liga';
    const h = `<summary aria-label="Cambiar de equipo. Ahora: ${esc(t ? t.name : 'todos los equipos')}">${t ? teamCrest(t, 44) : crest(-1, 44)}<span><b>${esc(t ? t.name : 'Todos los equipos')}</b><small>${esc(t ? line(t) : `${ts.length} equipos`)}</small></span>${ic('right')}</summary><div>${ts.map(x => `<button type="button" data-a="team" data-v="${esc(x.id)}" aria-pressed="${x.id === t?.id}">${teamCrest(x, 36)}<span><b>${esc(x.name)}</b><small>${esc(line(x))}</small></span></button>`).join('')}${ts.length > 1 ? `<button type="button" data-a="team" data-v="" aria-pressed="${!t}">${crest(-1, 36)}<span><b>Todos los equipos</b><small>Ver el cuaderno completo</small></span></button>` : ''}<button type="button" data-a="new-team"><span style="display:grid;place-items:center">${ic('plus')}</span><b>Añadir equipo</b></button><a href="#equipos"><span style="display:grid;place-items:center">${ic('shield')}</span><b>Equipos y datos</b></a></div>`;
    if (el._h !== h) { el._h = h; el.innerHTML = h; }
  }

  function toast(msg, label = '', fn) {
    const t = $('toast'); t.firstElementChild.textContent = msg; t.lastElementChild.textContent = label; t.hidden = false;
    t.lastElementChild.onclick = () => { t.hidden = true; fn?.(); };
    clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, label ? 8000 : 3800);
  }
  const ERR = { quota_exceeded: 'El almacén está lleno. Borra fotos o sesiones antiguas para seguir guardando.', invalid_argument: 'No tienes permiso para guardar aquí. Pide al propietario acceso de edición.', revoked: 'Se ha perdido el acceso al almacén. Vuelve a abrir la página.', not_granted: 'Esta vista no puede guardar datos.', local: 'El navegador no ha podido guardar. Recarga la página y vuelve a intentarlo.' };
  const chain = {};
  async function save(list, id, data) {
    const clean = JSON.parse(JSON.stringify(data)); delete clean.id;
    const prev = S.db[list][id]; S.db[list][id] = clean; reindex();
    if (S.mode !== 'cloud') return true;
    const key = list + id, run = (chain[key] || Promise.resolve()).then(() => db.doc(`${base}/${list}/${id}`).set(clean));
    chain[key] = run.catch(() => { });
    try { await run; return true; } catch (e) { if (prev) S.db[list][id] = prev; else delete S.db[list][id]; reindex(); toast(ERR[e.code] || 'No se ha podido guardar. Revisa la conexión y vuelve a intentarlo.'); return false; }
  }
  async function removeKeeper(id) {
    const all = [['keepers', id], ['photos', id], ...evalsOf(id).map(e => ['evals', e.id])].filter(([l, i]) => S.db[l][i]).map(([l, i]) => [l, i, S.db[l][i]]);
    for (const [l, i] of all) await remove(l, i);
    toast('Portero borrado, con su foto y evaluaciones', 'Deshacer', async () => { for (const [l, i, d] of all) await save(l, i, d); render(); });
  }
  async function remove(list, id, msg) {
    const old = S.db[list][id]; if (!old) return;
    delete S.db[list][id]; reindex(); render();
    if (S.mode === 'cloud') try { await db.doc(`${base}/${list}/${id}`).delete(); } catch (e) { S.db[list][id] = old; reindex(); render(); return toast(ERR[e.code] || 'No se ha podido borrar.'); }
    if (msg) toast(msg, 'Deshacer', async () => { await save(list, id, old); render(); });
  }

  // ───────── Carga: RPE × minutos (Foster), ventana de 7 y 28 días
  const ua = p => p && p.st === 'p' && p.rpe != null && p.rpe !== '' && p.min ? p.rpe * p.min : null;
  function reindex() {
    loadIx = {};
    for (const s of Object.values(S.db.sessions)) for (const [k, p] of Object.entries(s.players || {})) { const v = ua(p); if (v != null) (loadIx[k] ??= {})[s.date] = (loadIx[k][s.date] || 0) + v; }
  }
  const sum = (k, end, n) => { let t = 0; for (let i = 0; i < n; i++) t += loadIx[k]?.[add(end, -i)] || 0; return t; };
  function metrics(k, end) {
    const days = Object.keys(loadIx[k] || {}).filter(d => d <= end).sort(), week = [...Array(7)].map((_, i) => loadIx[k]?.[add(end, -i)] || 0);
    const acute = week.reduce((a, b) => a + b, 0), chronic = sum(k, end, 28) / 4, enough = days.length && diff(end, days[0]) >= 20;
    const m = acute / 7, sd = Math.sqrt(avg(week.map(v => (v - m) ** 2))), ratio = enough && chronic ? acute / chronic : null, mono = acute && sd ? m / sd : null;
    const band = ratio == null ? 'na' : ratio < .8 ? 'lo' : ratio <= 1.3 ? 'ok' : ratio <= 1.5 ? 'hi' : 'vh';
    return { acute, chronic, ratio, mono, strain: mono ? acute * mono : null, band };
  }
  const BAND = { na: 'Faltan datos', lo: 'Por debajo de lo habitual', ok: 'Habitual', hi: 'Alta', vh: 'Muy alta' };
  const bandTag = b => b === 'hi' || b === 'vh' ? `<span class="tag warn">${ic('warn')}${BAND[b]}</span>` : `<span class="tag">${BAND[b]}</span>`;
  const weeks = (k, end, n) => [...Array(n)].map((_, i) => { const e = add(end, -7 * (n - 1 - i)); return { end: e, v: sum(k, e, 7) }; });
  const present = s => Object.entries(s.players || {}).filter(([, p]) => p.st === 'p');
  const sLoad = s => avg(present(s).map(([, p]) => ua(p)).filter(v => v != null));
  const pending = s => s.date <= today() && !Object.values(s.players || {}).some(p => ua(p) != null) && present(s).length > 0;
  const blockAvg = (e, b) => avg(b.items.map(([c]) => e?.scores?.[c]).filter(v => v != null));
  const total = e => avg(BLOCKS.map(b => blockAvg(e, b)).filter(v => v != null));

  // ───────── Piezas
  function jersey(id, num) {
    return `<svg viewBox="0 0 200 250" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="200" height="250" fill="var(--s2)"/><path d="M66 62L30 82 2 168l36 14 14-34v102h96V148l14 34 36-14-28-86-36-20c-6 16-62 16-68 0z" fill="var(--jer)"/><path d="M134 62l36 20 28 86-36 14-14-34v102h-26c14-60 12-130-14-177 12-1 23-4 26-11z" fill="var(--jer2)"/><path d="M66 62c6 16 62 16 68 0l-8-5c-9 9-43 9-52 0z" fill="#fff" opacity=".85"/><text x="100" y="188" text-anchor="middle" font-family="'Instrument Sans',Arial,sans-serif" font-size="84" font-weight="800" fill="var(--onjer)" style="font-stretch:70%">${esc(num || '')}</text></svg>`;
  }
  const photoOf = id => { const d = S.db.photos[id]?.d; return typeof d === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(d) ? d : null; };
  const pic = (k, cls = '', badge = '') => { const p = photoOf(k.id); return `<span class="ph ${cls}">${p ? `<img src="${p}" alt="">${cls ? '' : `<span class="n">${esc(k.num || '')}</span>`}` : jersey(k.id, k.num)}${badge}</span>`; };
  const head = (h, p, right = '') => `<div class="head"><div><h1>${h}</h1>${p ? `<p>${p}</p>` : ''}</div><div class="row">${right}</div></div>`;
  const btn = (a, l, c = '', x = '') => `<button type="button" class="b ${c}" data-a="${a}" ${x}>${l}</button>`;
  const sRow = s => {
    const v = sLoad(s), pl = (s.rpeT || 0) * (s.dur || 0), n = present(s).length;
    return `<li><a class="li" href="#sesion-${esc(s.id)}"><span class="day"><b>${+s.date.slice(8) || ''}</b><small>${esc(fmt(s.date, { weekday: 'short' }))}</small></span><span class="riv">${s.type === 'm' ? crest(rivalIx(s), 38) : ''}<span><b>${esc(s.type === 'm' && s.rival ? `${s.title || 'Partido'}: ${s.rival}` : s.title || TYPES[s.type])}</b><small class="mute">${esc([TYPES[s.type], active() ? '' : teamName(s.teamId), s.time, n ? `${n} ${n === 1 ? 'portero' : 'porteros'}` : ''].filter(Boolean).join(' · '))}</small></span></span><span>${v != null ? `<b class="tn">${nf(v)} UA</b><small class="mute">de media</small>` : pending(s) ? `<span class="tag warn">${ic('warn')}Falta la carga</span>` : `<span class="tn mute">${pl ? nf(pl) + ' UA previstas' : 'Planificada'}</span>`}</span></a></li>`;
  };

  function score(s, size) {
    const t = S.db.teams[s.teamId], us = `<div>${teamCrest(t, size)}<span>${esc(t?.name || 'Tu equipo')}</span></div>`, them = `<div>${crest(rivalIx(s), size)}<span>${esc(s.rival || 'Rival sin indicar')}</span></div>`, out = s.venue === 'Visitante', done = s.gf != null && s.gc != null, a = out ? s.gc : s.gf, b = out ? s.gf : s.gc;
    return `<div class="score">${out ? them : us}<span class="num ${done ? '' : 'v'}" style="height:${size}px;display:grid;place-items:center">${done ? `${esc(a)} : ${esc(b)}` : esc(s.time || 'contra')}</span>${out ? us : them}</div>`;
  }
  // ───────── Resultados y calendario de la RFFM. Cada archivo cal/NN.json trae varias ligas y se pide solo cuando hace falta
  const cal = {}, memo = new WeakMap(), compOf = id => S.cat?.comps.find(c => c.id === id);
  function fixtures(c, gid) {
    if (!c || !Number.isInteger(c.cal)) return S.cat ? 'none' : 'load';
    const k = c.cal;
    if (!cal[k]) { cal[k] = 'load'; fetch(`cal/${pad(k)}.json`, { cache: 'no-cache' }).then(x => x.ok ? x.json() : Promise.reject()).then(d => cal[k] = d.g, () => cal[k] = 'err').then(() => { if (!S.D) render(); }); }
    return typeof cal[k] === 'string' ? cal[k] : cal[k][gid] || 'none';
  }
  function matches(k) {
    if (typeof k === 'string') return []; if (memo.has(k)) return memo.get(k);
    const day = d => d ? `20${d.slice(0, 2)}-${d.slice(2, 4)}-${d.slice(4, 6)}` : '';
    const l = k.r.flatMap(([n, d0, ms], ri) => ms.map(([a, b, x, y, d, h, f], i) => ({ ri, i, n, a: k.t[a], b: k.t[b], x, y, date: day(d || d0), moved: !!d && Math.abs(diff(day(d), day(d0) || day(d))) > 4, time: h ? `${h.slice(0, 2)}:${h.slice(2)}` : '', field: k.f[f] || '', done: x != null })));
    memo.set(k, l); return l;
  }
  const when = (a, b) => (a.date + (a.time || '99')).localeCompare(b.date + (b.time || '99'));
  const teamGames = t => t?.rffm ? matches(fixtures(compOf(t.comp?.id), t.group?.id)).filter(m => m.a === t.rffm || m.b === t.rffm).sort(when) : [];
  const other = (t, m) => m.a === t.rffm ? m.b : m.a, coming = m => !m.done && m.date >= today();
  // El partido oficial visto desde nuestro equipo, con la misma forma que una sesión
  const asSession = (t, m) => { const home = m.a === t.rffm; return { type: 'm', teamId: t.id, title: `Jornada ${m.n}`, date: m.date, time: m.time, rival: other(t, m), venue: home ? 'Local' : 'Visitante', gf: home ? m.x : m.y, gc: home ? m.y : m.x }; };
  const sessionOf = (t, m) => L('sessions').find(s => s.type === 'm' && s.teamId === t.id && s.rival === other(t, m) && s.date && Math.abs(diff(s.date, m.date)) < 5);
  const official = s => { const t = { id: s.teamId, ...S.db.teams[s.teamId] }, m = s.type === 'm' && s.gf == null && s.gc == null && s.rival && s.date ? teamGames(t).find(m => m.done && other(t, m) === s.rival && Math.abs(diff(s.date, m.date)) < 5) : null; return m ? asSession(t, m) : null; };
  function card(g, m, mine, t) {
    const ix = n => (g?.table || g?.teams || []).find(r => r[0] === n)?.[1] ?? -1, win = m.done && m.x !== m.y ? m.x > m.y ? 'a' : 'b' : '', own = t?.rffm && (m.a === t.rffm || m.b === t.rffm), ses = own && sessionOf(t, m);
    const row = (n, k) => `<span class="eq ${win && win !== k ? 'lo' : ''}">${crest(ix(n), 30)}<span>${esc(n)}</span></span>`, d = fmt(m.date, { weekday: 'short', day: 'numeric', month: 'short' });
    const state = m.done ? '' : coming(m) ? m.moved ? `Aplazado de la jornada ${m.n}` : '' : 'Sin resultado publicado';
    return `<li class="mc ${mine && (m.a === mine || m.b === mine) ? 'me' : ''}"><div>${row(m.a, 'a')}${row(m.b, 'b')}</div>${m.done ? `<div class="sc num"><span class="${win === 'b' ? 'lo' : ''}">${esc(m.x)}</span><span class="${win === 'a' ? 'lo' : ''}">${esc(m.y)}</span></div>` : `<div class="wh"><span>${esc(m.time ? d : fmt(m.date, { weekday: 'long' }))}</span><b class="num">${esc(m.time || dShort(m.date))}</b></div>`}
      <p><span>${esc([m.done ? [d, m.time].filter(Boolean).join(', ') : m.time || !coming(m) ? '' : 'Hora por confirmar', m.field, state].filter(Boolean).join(' · '))}</span>${own ? ses ? `<a class="link" href="#sesion-${esc(ses.id)}">Abrir sesión</a>` : `<button type="button" class="link" data-a="fx" data-v="${m.ri}" data-i="${m.i}">${m.done ? 'Anotar carga' : 'Preparar'}</button>` : ''}</p></li>`;
  }
  const calNote = k => k === 'load' ? '<p class="note">Cargando partidos…</p>' : k === 'err' ? '<p class="note">No se han podido cargar los partidos. <button type="button" class="link" data-a="cal-retry">Reintentar</button></p>' : '<p class="note">La RFFM aún no ha publicado partidos de este grupo.</p>';

  // Clasificación con escudos. Las columnas secundarias se pliegan cuando el panel es estrecho
  const zone = n => /descen/i.test(n) ? 'd' : /ascen/i.test(n) ? '' : 'o', run = f => `<span class="run" role="img" aria-label="Últimos partidos, del más antiguo al más reciente: ${[...f].map(c => ({ G: 'ganado', E: 'empatado', P: 'perdido' })[c]).join(', ')}">${[...f].slice(-5).map(c => `<i class="${c}">${c}</i>`).join('')}</span>`;
  const COLS = [['PJ', 'Partidos jugados', r => r[2], ''], ['G', 'Ganados', r => r[3], 'o'], ['E', 'Empatados', r => r[4], 'o'], ['P', 'Perdidos', r => r[5], 'o'], ['GF', 'Goles a favor', r => r[6], 'o'], ['GC', 'Goles en contra', r => r[7], ''], ['DG', 'Diferencia de goles', r => (r[6] - r[7] > 0 ? '+' : '') + String(r[6] - r[7]).replace('-', '−'), 'o3']];
  function table(st, from = 0, to = 99, short) {
    const cs = short ? COLS.filter(c => c[0] === 'PJ' || c[0] === 'GC') : COLS, g = st.g;
    return `<table class="std"><thead><tr><th><span class="sr">Posición</span></th><th>Equipo</th>${cs.map(c => `<th class="${c[3]}"><abbr title="${c[1]}">${c[0]}</abbr></th>`).join('')}${short ? '' : '<th class="o2" style="text-align:center">Últimos 5</th>'}<th><abbr title="Puntos">Pts</abbr></th></tr></thead><tbody>${g.table.slice(from, to).map((r, k) => { const i = from + k, z = g.zones?.[r[10]]; return `<tr class="${i === st.i ? 'me' : ''}"><td class="${z ? 'z ' + zone(z) : ''}"${z ? ` title="${esc(z)}"` : ''}>${i + 1}</td><td><span class="eq">${crest(r[1], short ? 30 : 34)}<span>${esc(r[0])}</span></span></td>${cs.map(c => `<td class="${c[3]}">${esc(c[2](r))}</td>`).join('')}${short ? '' : `<td class="o2" style="text-align:center">${run(String(r[9] || '').replace(/[^GEP]/g, ''))}</td>`}<td class="pt">${esc(r[8])}</td></tr>`; }).join('')}</tbody></table>`;
  }

  // ───────── Gráficos (SVG al ancho real)
  const ro = new ResizeObserver(es => es.forEach(e => draw(e.target)));
  function draw(el) {
    const c = charts[el.id], W = Math.round(el.clientWidth); if (!c || !W || el._w === W) return; el._w = W;
    el.innerHTML = c.kind === 'goal' ? goalChart(c, W) : c.kind === 'line' ? lineChart(c, W) : barChart(c, W);
  }
  const chart = (id, c, label) => { charts[id] = c; return `<div class="goal" id="${id}" role="img" aria-label="${esc(label)}" data-chart></div>`; };
  const nice = m => { if (m <= 0) return 400; const p = 10 ** Math.floor(Math.log10(m)); return [1, 2, 2.5, 4, 5, 8, 10].map(x => x * p).find(x => x >= m * 1.04) || 10 * p * 1.25; };
  const top = (x, y, w, h, r = 4) => h <= 0 ? '' : `M${x} ${y + h}V${y + Math.min(r, h)}q0-${Math.min(r, h)} ${r}-${Math.min(r, h)}h${w - 2 * r}q${r} 0 ${r} ${Math.min(r, h)}V${y + h}z`;
  function goalChart({ days }, W) {
    const post = W < 520 ? 6 : 7, H = Math.max(210, Math.min(330, W * .43)), gy = H - 1, x0 = post, x1 = W - post, band = (x1 - x0) / 7, max = nice(Math.max(...days.flatMap(d => [d.plan, d.real || 0]))), y = v => gy - v / max * (H - post - 40), t = today();
    let net = ''; for (let i = 1; i < Math.round((x1 - x0) / 26); i++) net += `M${(x0 + i * (x1 - x0) / Math.round((x1 - x0) / 26)).toFixed(1)} ${post}V${gy}`; for (let v = post + 26; v < gy - 6; v += 26) net += `M${x0} ${v}H${x1}`;
    const bw = Math.min(24, band * .3), bars = days.map((d, i) => {
      const cx = x0 + band * (i + .5), lab = d.real != null ? d.real : null;
      return `<path d="${top(cx - bw - 1, y(d.plan), bw, gy - y(d.plan))}" fill="var(--pale)"/>${d.real ? `<path d="${top(cx + 1, y(d.real), bw, gy - y(d.real))}" fill="var(--acc)"/>` : ''}${lab ? `<text x="${cx + 1 + bw / 2}" y="${y(lab) - 8}" text-anchor="middle" style="fill:var(--ink);font-weight:650;stroke:var(--halo);stroke-width:5;paint-order:stroke">${nf(lab)}</text>` : ''}
      <text x="${cx}" y="${H + 27}" text-anchor="middle" style="${d.date === t ? 'fill:var(--ink);font-weight:700' : ''}">${esc(fmt(d.date, { weekday: 'short' }).replace('.', ''))} ${+d.date.slice(8)}</text><rect class="hit" tabindex="0" x="${x0 + band * i}" y="${post}" width="${band}" height="${gy - post}" data-t="${esc(d.real != null ? nf(d.real) + ' UA' : d.plan ? 'Sin registrar' : 'Descanso')}" data-s="${esc(d.plan ? `Previstas ${nf(d.plan)} UA. ${d.names}` : dLong(d.date))}"/>`;
    }).join('');
    return `<svg height="${H + 36}" viewBox="0 0 ${W} ${H + 36}"><path d="${net}" stroke="var(--line)" fill="none"/>${bars}<path d="M${post / 2} ${gy + 1}V${post / 2}H${W - post / 2}V${gy + 1}" fill="none" stroke="var(--ink)" stroke-width="${post}" stroke-linejoin="round"/><rect y="${gy + 1}" width="${W}" height="5" fill="var(--acc)"/></svg>`;
  }
  function barChart({ rows, ref, refName }, W) {
    const H = 190, l = 46, max = nice(Math.max(ref || 0, ...rows.map(r => r.v))), y = v => H - v / max * (H - 24), band = (W - l) / rows.length, bw = Math.min(24, band * .62), every = Math.ceil(rows.length / Math.max(3, Math.floor((W - l) / 62)));
    return `<svg height="${H + 30}" viewBox="0 0 ${W} ${H + 30}">${[0, .5, 1].map(f => `<path d="M${l} ${y(max * f) + .5}H${W}" stroke="var(--line)"/><text x="${l - 8}" y="${y(max * f) + 5}" text-anchor="end">${nf(max * f)}</text>`).join('')}${rows.map((r, i) => { const x = l + band * i, last = i === rows.length - 1; return `<path d="${top(x + (band - bw) / 2, y(r.v), bw, H - y(r.v))}" fill="var(--${last ? 'acc' : 'pale'})"/>${last && r.v ? `<text x="${x + band / 2}" y="${y(r.v) - 7}" text-anchor="middle" style="fill:var(--ink);font-weight:650;stroke:var(--halo);stroke-width:5;paint-order:stroke">${nf(r.v)}</text>` : ''}${(rows.length - 1 - i) % every ? '' : `<text x="${x + band / 2}" y="${H + 23}" text-anchor="${last ? 'end' : 'middle'}" ${last ? `dx="${band / 2}"` : ''}>${esc(r.l)}</text>`}<rect class="hit" tabindex="0" x="${x}" y="0" width="${band}" height="${H}" data-t="${nf(r.v)} UA" data-s="${esc(r.t)}"/>`; }).join('')}${ref ? `<path d="M${l} ${y(ref)}H${W}" stroke="var(--mute)" stroke-width="1.5" stroke-dasharray="6 4"/><text x="${l + 6}" y="${y(ref) - 7}" style="stroke:var(--halo);stroke-width:5;paint-order:stroke">${esc(refName)} ${nf(ref)}</text>` : ''}</svg>`;
  }
  function lineChart({ pts }, W) {
    const H = 120, l = 26, r = 34, x = i => l + 8 + (pts.length < 2 ? 0 : i * (W - l - r - 8) / (pts.length - 1)), y = v => 10 + (10 - v) / 9 * (H - 20);
    return `<svg height="${H + 28}" viewBox="0 0 ${W} ${H + 28}">${[1, 5.5, 10].map(v => `<path d="M${l} ${y(v)}H${W}" stroke="var(--line)"/>`).join('')}<text x="${l - 8}" y="${y(10) + 5}" text-anchor="end">10</text><text x="${l - 8}" y="${y(1) + 5}" text-anchor="end">1</text><path d="M${pts.map((p, i) => `${x(i)} ${y(p.v)}`).join('L')}V${H}H${x(0)}z" fill="var(--acc)" opacity=".12"/><path d="M${pts.map((p, i) => `${x(i)} ${y(p.v)}`).join('L')}" fill="none" stroke="var(--acc)" stroke-width="2" stroke-linejoin="round"/>${pts.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.v)}" r="5" fill="var(--acc)" stroke="var(--halo)" stroke-width="2"/>${i === pts.length - 1 ? `<text x="${x(i) + 10}" y="${y(p.v) + 5}" style="fill:var(--ink);font-weight:650">${nf(p.v, 1)}</text>` : ''}${i === 0 || i === pts.length - 1 ? `<text x="${x(i)}" y="${H + 24}" text-anchor="${i ? 'end' : 'start'}">${esc(dShort(p.date))}</text>` : ''}<rect class="hit" tabindex="0" x="${x(i) - 14}" y="0" width="28" height="${H}" data-t="${nf(p.v, 1)} de 10" data-s="${esc(dLong(p.date))}"/>`).join('')}</svg>`;
  }

  // ───────── Vistas
  const goalArt = `<svg viewBox="0 0 1100 300" aria-hidden="true"><path d="M170 300V40h760v260" fill="#0003"/><path d="${[...Array(29)].map((_, i) => `M${196 + i * 25} 40v260`).join('')}${[...Array(10)].map((_, i) => `M170 ${65 + i * 25}h760`).join('')}" stroke="#fff" opacity=".22"/><path d="M470 300c4-52 10-92 26-112-30-14-62-44-84-84l-20-22c-8-10 6-22 16-12l22 20c28 26 62 42 96 44h48c34-2 68-18 96-44l22-20c10-10 24 2 16 12l-20 22c-22 40-54 70-84 84 16 20 22 60 26 112z" fill="var(--jer)"/><path d="M550 134h24c34-2 68-18 96-44l22-20c10-10 24 2 16 12l-20 22c-22 40-54 70-84 84 16 20 22 60 26 112h-54c10-60 4-120-26-166z" fill="var(--jer2)"/><path d="M526 128h48v18c-10 12-38 12-48 0z" fill="#c98d68"/><circle cx="550" cy="96" r="33" fill="#dca57f"/><path d="M517 92c0-52 66-52 66 0-10-14-20-19-33-19s-24 5-33 19z" fill="#2a1d15"/><path d="M408 106c-22 2-40-20-34-42 4-14 26-18 38-6 14 14 14 36-4 48zM692 106c22 2 40-20 34-42-4-14-26-18-38-6-14 14-14 36 4 48z" fill="#fff"/><text x="550" y="252" text-anchor="middle" font-size="84" font-weight="800" fill="var(--onjer)" style="font-stretch:70%">1</text><path d="M170 300V40h760v260" fill="none" stroke="#fff" stroke-width="15" stroke-linejoin="round"/></svg>`;
  const iosNote = () => WEB?.ios ? '<p class="note">En iPhone o iPad, añade antes la app a la pantalla de inicio (Compartir, Añadir a pantalla de inicio) y úsala desde ahí. Safari puede borrar lo guardado si pasas una semana sin abrir la página.</p>' : '';
  function vStart() {
    const t = teams().length, k = L('keepers').length;
    return `<div class="band start"><div><h1>${t ? 'Ya tienes equipo. Ahora, tus porteros' : 'Crea tu cuaderno de porteros'}</h1><p>Fichas con foto, sesiones, carga de cada entrenamiento y evaluaciones. Solo tú ves lo que guardas.</p></div>${goalArt}</div>
    <div class="go"><div><span class="ti">${ic('shield')}</span><h2>Tu equipo y su liga</h2><p>Busca tu club en la RFFM. La app toma su escudo, sus colores, su clasificación y sus partidos.</p>${btn('new-team', t ? 'Añadir otro equipo' : 'Crear equipo', t ? '' : 'pri')}</div><div><span class="ti">${ic('gk')}</span><h2>Tus porteros</h2><p>Nombre completo, foto, dorsal y datos físicos de cada uno.</p>${btn('new-keeper', 'Añadir portero', t && !k ? 'pri' : '')}</div><div><span class="ti">${ic('clip')}</span><h2>Tu primera sesión</h2><p>Parte de una plantilla, adjunta tus archivos y anota la carga al terminar.</p>${btn('new-session', 'Nueva sesión', k ? 'pri' : '')}</div></div>
    ${S.mode === 'demo' ? '' : `<p class="note">¿Prefieres verlo funcionando antes? <button type="button" class="link" data-a="demo">Explorar con datos de ejemplo</button></p>`}${WEB && S.mode !== 'demo' ? `<p class="note">Lo que guardes se queda en este navegador. ¿Ya tienes una copia de seguridad? <button type="button" class="link" data-a="restore">Restaurarla aquí</button></p>${iosNote()}` : ''}`;
  }
  function vHome() {
    if (!L('keepers').length && !L('sessions').length) return vStart();
    const mon = add(monday(today()), S.week * 7), sun = add(mon, 6), wk = sessions().filter(s => s.date >= mon && s.date <= sun), ks = keepers();
    const days = [...Array(7)].map((_, i) => { const date = add(mon, i), ss = wk.filter(s => s.date === date), byTeam = {}; ss.forEach(s => byTeam[s.teamId] = (byTeam[s.teamId] || 0) + (s.rpeT || 0) * (s.dur || 0)); const re = ks.map(k => ss.some(s => ua(s.players?.[k.id]) != null) ? loadIx[k.id]?.[date] : null).filter(v => v != null); return { date, plan: avg(Object.values(byTeam)) || 0, real: re.length ? avg(re) : null, names: ss.map(s => s.title).join(', ') }; });
    const end = S.week < 0 ? sun : today(), done = wk.filter(s => sLoad(s) != null).length, marks = wk.filter(s => s.date <= today()).flatMap(s => Object.values(s.players || {})).filter(p => p.st !== 's'), att = marks.length ? marks.filter(p => p.st === 'p').length / marks.length * 100 : null;
    const wkLoad = avg(ks.map(k => days.reduce((a, d) => a + (loadIx[k.id]?.[d.date] || 0), 0)).filter(Boolean));
    const al = [];
    sessions().filter(pending).slice(0, 3).forEach(s => al.push([`#sesion-${s.id}`, s.title || TYPES[s.type], `Falta registrar la carga del ${dShort(s.date)}`]));
    ks.forEach(k => { const m = metrics(k.id, end); if (m.band === 'hi' || m.band === 'vh') al.push([`#portero-${k.id}`, k.name, `Carga ${m.band === 'vh' ? 'muy alta' : 'alta'}: ${nf(m.ratio, 2)} veces su media`]); if (k.avail && k.avail !== 'ok') al.push([`#portero-${k.id}`, k.name, AVAIL[k.avail]]); const e = evalsOf(k.id)[0]; if (!e) al.push([`#portero-${k.id}`, k.name, 'Aún sin evaluar']); else if (diff(today(), e.date) > 42) al.push([`#portero-${k.id}`, k.name, `Última evaluación hace ${Math.round(diff(today(), e.date) / 7)} semanas`]); });
    const t = active(), st = t && standing(t), from = st ? Math.max(0, Math.min(st.i - 2, st.g.table.length - 5)) : 0, next = sessions().filter(s => s.type === 'm' && s.date >= today() && s.gf == null).pop(), gs = t ? teamGames(t) : [], fx = gs.find(coming), prev = gs.filter(m => m.done).at(-1), nx = fx && (!next || fx.date < next.date) && !sessionOf(t, fx) ? asSession(t, fx) : next;
    return `${head(`Semana del ${esc(range(mon, sun))}`, 'Carga media por portero y día, en unidades arbitrarias (RPE por minutos).', btn('wk', ic('left'), 'ico', 'data-v="-1" aria-label="Semana anterior"') + (S.week ? btn('wk', 'Hoy', '', 'data-v="0"') : '') + btn('wk', ic('right'), 'ico', 'data-v="1" aria-label="Semana siguiente"') + btn('new-session', ic('plus') + 'Nueva sesión', 'pri'))}
      <div class="band wk"><div class="stage"><div class="sec">${chart('c-week', { kind: 'goal', days }, 'Carga prevista y real de cada día de la semana')}<div class="key"><span><i class="p"></i>Prevista</span><span><i></i>Real</span></div></div>
      <div class="figs"><div><span>Carga por portero</span><b>${nf(wkLoad)}<small>UA</small></b></div><div><span>Sesiones con carga registrada</span><b>${done}<small>de ${wk.length}</small></b></div><div><span>Asistencia</span><b>${att == null ? '—' : nf(att) + '<small>%</small>'}</b></div></div></div></div>
      <div class="cols"><section class="sec"><div class="row"><h2>Sesiones de la semana</h2><a class="link" href="#sesiones">Ver todas</a></div>${wk.length ? `<ul class="list">${wk.reverse().map(sRow).join('')}</ul>` : `<p class="note">No hay sesiones esta semana. <button class="link" type="button" data-a="new-session">Planificar una</button></p>`}</section>
      <section class="sec"><div class="row"><h2>Requiere tu atención</h2></div>${al.length ? `<ul class="list">${al.slice(0, 6).map(([h, a, b]) => `<li><a class="li" style="grid-template-columns:minmax(0,1fr) auto" href="${esc(h)}"><span><b>${esc(a)}</b><small class="mute">${esc(b)}</small></span><span class="k mute">${ic('right')}</span></a></li>`).join('')}</ul>` : '<p class="note">Todo al día: cargas registradas y evaluaciones recientes.</p>'}</section></div>
      ${st || nx ? `<div class="${st && nx ? 'cols' : 'sec plain'}">${st ? `<section class="sec"><div class="row"><h2>Clasificación</h2><a class="link" href="#equipos">Ver completa</a></div>${table(st, from, from + 5, true)}</section>` : ''}${nx ? `<section class="sec next"><div class="row"><h2>Próximo partido</h2>${nx === next ? `<a class="link" href="#sesion-${esc(next.id)}">Abrir</a>` : `<button type="button" class="link" data-a="fx" data-v="${fx.ri}" data-i="${fx.i}">Preparar</button>`}</div><div>${score(nx, 76)}<p class="mute">${esc([dLong(nx.date), nx.time ? '' : 'hora por confirmar', nx.venue].filter(Boolean).join(' · '))}</p></div>${prev ? `<div><h3>Último resultado</h3><ul class="ms">${card(catGroup(t), prev, '', t)}</ul></div>` : ''}</section>` : ''}</div>` : ''}
      <section class="sec"><div class="row"><h2>Porteros</h2><a class="link" href="#porteros">Ver fichas</a></div><div class="squad">${ks.slice(0, 6).map(gkCard).join('')}</div></section>`;
  }
  const gkCard = k => { const e = total(evalsOf(k.id)[0]); return `<a class="gk" href="#portero-${esc(k.id)}">${pic(k, '', active() ? '' : teamCrest(S.db.teams[k.teamId], 38))}<span><b>${esc(k.name)}</b><small class="mute">${[active() ? '' : esc(teamName(k.teamId)), e != null ? `Nota media ${nf(e, 1)}` : 'Sin evaluar'].filter(Boolean).join(' · ')}</small>${k.avail && k.avail !== 'ok' ? `<br><span class="tag warn">${ic('warn')}${AVAIL[k.avail] || ''}</span>` : ''}</span></a>`; };
  function vKeepers() {
    const q = S.q.toLowerCase(), ks = keepers().filter(k => (k.name || '').toLowerCase().includes(q));
    return head('Porteros', `${ks.length} ${ks.length === 1 ? 'ficha' : 'fichas'}`, `<input id="fq" type="search" placeholder="Buscar por nombre" aria-label="Buscar portero" value="${esc(S.q)}" style="width:200px">` + btn('new-keeper', ic('plus') + 'Añadir portero', 'pri')) + `<div class="squad">${ks.map(gkCard).join('')}<button type="button" class="add" data-a="new-keeper">${ic('cam')}Añadir portero</button></div>`;
  }
  const shotsOf = k => { const z = [...Array(9)].map(() => ({ g: 0, p: 0 })); let m = 0, min = 0, cs = 0; for (const s of Object.values(S.db.sessions)) { const p = s.players?.[k]; if (s.type !== 'm' || p?.st !== 'p' || !p.min) continue; m++; min += +p.min; if (s.gc === 0) cs++; (p.shots || []).forEach(x => z[x.z]?.[x.r] != null && z[x.z][x.r]++); } const g = z.reduce((a, x) => a + x.g, 0), p = z.reduce((a, x) => a + x.p, 0); return { z, m, min, cs, g, p }; };
  function vKeeper(id) {
    const d = S.db.keepers[id]; if (!d) return missing('Este portero ya no está en tu cuaderno.', '#porteros', 'Ver porteros');
    const k = { id, ...d }, ev = evalsOf(id), e = ev[0], prev = ev[1], m = metrics(id, today()), sh = shotsOf(id), hist = L('sessions').filter(s => s.players?.[id] && s.date <= today()).sort(byDate), t = S.db.teams[k.teamId], rows = weeks(id, today(), 12).map(r => ({ v: r.v, l: dShort(r.end), t: `Del ${dShort(add(r.end, -6))} al ${dShort(r.end)}` }));
    const att = hist.length ? hist.filter(s => s.players[id].st === 'p').length / hist.length * 100 : null;
    const facts = [['Edad', age(k.birth) != null ? age(k.birth) + ' años' : ''], ['Altura', k.height ? k.height + ' cm' : ''], ['Envergadura', k.span ? k.span + ' cm' : ''], ['Peso', k.weight ? k.weight + ' kg' : ''], ['Pie', k.foot], ['Asistencia', att != null ? nf(att) + ' %' : ''], ['Estado', AVAIL[k.avail] || AVAIL.ok]].filter(x => x[1]);
    return `<div class="band id"><div class="hero">${pic(k)}<div><div class="t"><h1>${esc(k.name)}</h1><p class="mute tl">${t ? teamCrest(t, 30) : ''}<span>${esc([t?.name, t?.comp?.name, t?.group?.name].filter(Boolean).join(' · ') || 'Sin equipo')}</span></p></div><dl>${facts.map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl></div></div>
      <div class="row">${btn('new-eval', ic('plus') + 'Nueva evaluación', 'pri', `data-id="${esc(id)}"`)}${btn('edit-keeper', 'Editar ficha', '', `data-id="${esc(id)}"`)}${btn('report', 'Copiar informe', '', `data-id="${esc(id)}"`)}</div></div>
      ${k.notes ? `<p class="note">${esc(k.notes)}</p>` : ''}
      <div class="cols"><section class="sec"><div class="row"><h2>Carga semanal</h2>${bandTag(m.band)}</div>${chart('c-load', { kind: 'bars', rows, ref: m.chronic, refName: 'Media 4 semanas' }, 'Carga de las últimas 12 semanas')}</section>
      <div class="figs"><div><span>Últimos 7 días</span><b>${nf(m.acute)}<small>UA</small></b></div><div><span>Relación con su media de 4 semanas</span><b>${nf(m.ratio, 2)}</b></div><div><span>Monotonía</span><b>${nf(m.mono, 1)}</b></div></div></div>
      <section class="sec"><div class="row"><h2>Evaluación${e ? ` del ${esc(dShort(e.date))}` : ''}</h2>${e ? `<span class="row"><b class="num" style="font-size:30px">${nf(total(e), 1)}</b><button type="button" class="link" data-a="edit-eval" data-id="${esc(e.id)}">Editar</button></span>` : ''}</div>
      ${e ? `${prev ? `<div class="key"><span><i></i>Actual</span><span><i style="width:2px;height:16px;border-radius:0;background:var(--ink)"></i>Anterior, ${esc(dShort(prev.date))}</span></div>` : ''}<div class="blocks">${BLOCKS.map(b => `<div><h3><span>${b.n}</span><span>${nf(blockAvg(e, b), 1)}</span></h3><div class="crit">${b.items.map(([c, n]) => { const v = e.scores?.[c], p = prev?.scores?.[c], df = v != null && p != null ? v - p : 0; return `<div><span>${n}</span><span class="track">${v != null ? `<i style="width:${v * 10}%"></i>` : ''}${p != null ? `<u style="left:calc(${p * 10}% - 1px)"></u>` : ''}</span><span class="tn"><b>${esc(v ?? '—')}</b>${df ? ` <small class="mute">${df > 0 ? '+' : '−'}${Math.abs(df)}</small>` : ''}</span></div>`; }).join('')}</div></div>`).join('')}
      <div><h3>Conclusiones</h3>${[['Puntos fuertes', e.strong], ['A mejorar', e.improve], ['Objetivo', e.goal]].filter(x => x[1]).map(([a, b]) => `<p style="margin-bottom:12px"><small class="mute">${a}</small><br>${esc(b)}</p>`).join('') || '<p class="mute">Sin comentarios.</p>'}</div></div>` : `<p class="note">Aún no has evaluado a este portero. Son 22 criterios en cinco bloques, del 1 al 10, y puedes dejar en blanco los que no hayas observado.</p>`}
      ${ev.length > 1 ? `<div class="cols"><div>${chart('c-ev', { kind: 'line', pts: ev.slice().reverse().filter(x => total(x) != null).map(x => ({ v: total(x), date: x.date })) }, 'Evolución de la nota media')}</div><ul class="list">${ev.slice(0, 5).map(x => `<li><button type="button" class="li" data-a="edit-eval" data-id="${esc(x.id)}" style="grid-template-columns:minmax(0,1fr) auto;min-height:48px"><span>${esc(dShort(x.date))} <span class="mute">${esc(x.context || '')}</span></span><b class="k tn">${nf(total(x), 1)}</b></button></li>`).join('')}</ul></div>` : ''}</section>
      ${sh.m ? `<section class="sec"><div class="row"><h2>En partido</h2></div><div class="cols"><div><div class="net">${sh.z.map((z, i) => `<div data-t="${z.g} ${z.g === 1 ? 'gol' : 'goles'}, ${z.p} ${z.p === 1 ? 'parada' : 'paradas'}" data-s="${ZONES[i]}" style="${z.g ? `background:color-mix(in srgb,var(--hot) ${Math.min(46, 12 + z.g * 8)}%,var(--s1))` : ''}"><b>${z.g || z.p ? `${z.p}/${z.g + z.p}` : ''}</b></div>`).join('')}</div><div class="turf"></div><p class="small mute" style="margin-top:10px">Paradas sobre tiros recibidos en cada zona, vista desde el campo. Cuanto más color, más goles.</p></div>
      <div class="figs"><div><span>Paradas</span><b>${sh.g + sh.p ? nf(sh.p / (sh.g + sh.p) * 100) + '<small>%</small>' : '—'}</b></div><div><span>Goles encajados</span><b>${sh.g}<small>en ${sh.m} ${sh.m === 1 ? 'partido' : 'partidos'}</small></b></div><div><span>Porterías a cero</span><b>${sh.cs}</b></div></div></div></section>` : ''}
      <section class="sec"><div class="row"><h2>Últimas sesiones</h2></div>${hist.length ? `<ul class="list">${hist.slice(0, 8).map(s => { const p = s.players[id]; return `<li><a class="li" href="#sesion-${esc(s.id)}"><span class="day"><b>${+s.date.slice(8)}</b><small>${esc(fmt(s.date, { month: 'short' }))}</small></span><span><b>${esc(s.title || TYPES[s.type])}</b><small class="mute">${esc([STATUS[p.st], p.st === 'p' && p.rpe != null ? `RPE ${p.rpe}, ${p.min} min` : '', p.dive ? p.dive + ' caídas' : '', p.note].filter(Boolean).join(' · '))}</small></span><span class="tn"><b>${ua(p) != null ? nf(ua(p)) + ' UA' : ''}</b></span></a></li>`; }).join('')}</ul>` : '<p class="note">Todavía no ha participado en ninguna sesión.</p>'}</section>`;
  }
  const missing = (m, h, l) => `<div class="sec"><h1>No está aquí</h1><p class="mute">${m}</p><div><a class="b" href="${h}">${l}</a></div></div>`;
  // Figuras de las sesiones de ejemplo. Solo se cargan nombres con la forma N-T
  const FIG = /^[1-9]\d?-[1-9]$/, figure = (f, n) => FIG.test(f || '') ? `<img class="figu" src="sesiones/${f}.webp" width="960" height="456" loading="lazy" alt="Figura de ${esc(n || 'la tarea')}">` : '';
  const examples = q => { const l = SESSIONS.map((s, i) => [s, i + 1]).filter(([s]) => !q || `${s.n} ${s.tags.join(' ')} ${s.ex.map(e => e.d).join(' ')}`.toLowerCase().includes(q)); return l.length ? `<section class="exs"><h2>Sesiones de ejemplo</h2><div>${l.map(([s, i]) => `<a href="#ejemplo-${i}">${figure(s.ex[0].fig, s.n)}<span><b>${esc(s.n)}</b><small class="mute">${s.ex.length} tareas</small></span></a>`).join('')}</div></section>` : ''; };
  function vExample(i) {
    const s = SESSIONS[i - 1]; if (!s) return missing('Este ejemplo ya no está disponible.', '#sesiones', 'Ver sesiones');
    return head(esc(s.n), `Sesión de ejemplo, ${s.ex.length} tareas`, btn('use-ex', 'Usar esta sesión', 'pri', `data-i="${+i}"`) + '<a class="b" href="#sesiones">Todas las sesiones</a>')
      + `<div class="tasks">${s.ex.map(e => `<section class="sec">${figure(e.fig, e.n)}<div><h2>${esc(e.n)}</h2><p>${esc(e.d)}</p><p class="mute">Material: ${esc(e.mat)}</p></div></section>`).join('')}</div>`;
  }
  function vSessions() {
    const q = S.q.toLowerCase(), all = sessions().filter(s => (!S.type || s.type === S.type) && `${s.title} ${s.rival || ''} ${(s.tags || []).join(' ')}`.toLowerCase().includes(q)), g = {};
    all.slice(0, S.more || 40).forEach(s => (g[monday(s.date)] ??= []).push(s));
    return head('Sesiones', `${all.length} en tu cuaderno`, `<input id="fq" type="search" placeholder="Buscar título, rival o contenido" aria-label="Buscar sesión" value="${esc(S.q)}" style="width:250px">` + btn('new-session', ic('plus') + 'Nueva sesión', 'pri'))
      + `<div><div class="seg" role="group" aria-label="Tipo de sesión">${[['', 'Todas'], ['t', 'Campo'], ['m', 'Partidos'], ['g', 'Gimnasio']].map(([v, l]) => `<button type="button" data-a="type" data-v="${v}" aria-pressed="${S.type === v}">${l}</button>`).join('')}</div></div>` + (!S.type || S.type === 't' ? examples(q) : '')
      + (all.length ? Object.entries(g).map(([m, ss]) => `<section class="sec"><div class="row"><h3>Semana del ${esc(range(m, add(m, 6)))}</h3></div><ul class="list">${ss.map(sRow).join('')}</ul></section>`).join('') + (all.length > (S.more || 40) ? `<div>${btn('more', 'Ver más sesiones')}</div>` : '') : `<p class="note">${S.q || S.type ? 'Ninguna sesión coincide con el filtro.' : 'Aún no hay sesiones. Crea la primera y anota la carga al terminar.'}</p>`);
  }
  const fileCard = (f, i, edit) => { const ok = /^[\w.\-]+$/.test(f.id || ''), u = !ok ? '#' : WEB ? WEB.url(f.id) : '/_blob/' + f.id, c = f.ct || ''; if (!u) return `<div class="file"><div><span>${ic('file')} ${esc(f.name)}</span>${edit ? btn('file-del', ic('x'), 'ico', `data-i="${i}" aria-label="Quitar ${esc(f.name)}" style="border:0"`) : ''}</div><small class="mute">Este archivo se quedó en otro dispositivo.</small></div>`; return `<div class="file">${c.startsWith('image/') ? `<a href="${u}"${WEB ? ' target="_blank" rel="noopener"' : ''}><img src="${u}" alt="${esc(f.name)}" loading="lazy"></a>` : c.startsWith('video/') ? `<video src="${u}" controls preload="metadata"></video>` : ''}<div><a href="${u}"${WEB ? ' target="_blank" rel="noopener"' : ''}>${ic('file')} ${esc(f.name)}</a>${edit ? btn('file-del', ic('x'), 'ico', `data-i="${i}" aria-label="Quitar ${esc(f.name)}" style="border:0"`) : ''}</div></div>`; };
  function vSession(id) {
    const s = S.db.sessions[id]; if (!s) return missing('Esta sesión ya no está en tu cuaderno.', '#sesiones', 'Ver sesiones');
    const pl = (s.rpeT || 0) * (s.dur || 0), v = sLoad(s), ps = Object.entries(s.players || {}).filter(([k]) => S.db.keepers[k]);
    const m = s.type === 'm', top = head(esc(s.title || TYPES[s.type]), esc([dLong(s.date), s.time, m ? '' : teamName(s.teamId), s.venue, s.md].filter(Boolean).join(' · ')), btn('edit-session', pending({ ...s }) ? 'Registrar carga' : 'Editar', 'pri', `data-id="${esc(id)}"`) + btn('dup-session', 'Duplicar', '', `data-id="${esc(id)}"`));
    const of = official(s); return top + (m ? `<div class="band">${score(of ? { ...s, gf: of.gf, gc: of.gc, venue: s.venue || of.venue } : s, 104)}${of ? '<p class="mute" style="text-align:center;max-width:none">Resultado publicado en rffm.es</p>' : ''}</div>` : '')
      + `<div class="cols"><section class="sec">${(s.tags || []).length ? `<div class="row" style="justify-content:flex-start">${s.tags.map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>` : ''}
      ${(s.ex || []).length ? `<div class="row"><h2>Ejercicios</h2>${s.ex.some(e => +e.min) ? `<span class="mute">${s.ex.reduce((a, e) => a + (+e.min || 0), 0)} min</span>` : ''}</div><ul class="list">${s.ex.map(e => `<li><div class="li" style="display:grid;grid-template-columns:${s.ex.some(e => +e.min) ? '52px ' : ''}minmax(0,1fr) auto;gap:14px;padding:13px 0;align-items:baseline">${s.ex.some(e => +e.min) ? `<b class="num" style="font-size:22px">${+e.min ? esc(e.min) + '’' : '–'}</b>` : ''}<span><b style="font-weight:620">${esc(e.n)}</b>${e.d ? `<span class="mute">${esc(e.d)}</span>` : ''}</span><small class="mute" style="text-align:end">${esc([e.s && e.r ? `${e.s} × ${e.r}` : '', e.i].filter(Boolean).join(' · '))}</small></div>${figure(e.fig, e.n)}</li>`).join('')}</ul>` : m ? (s.notes || (s.files || []).length ? '' : '<div class="row"><h2>Notas</h2></div><p class="note">Sin notas ni archivos de este partido.</p>') : '<p class="note">Esta sesión no tiene ejercicios anotados.</p>'}
      ${s.notes ? `<h3>Notas</h3><p style="white-space:pre-wrap">${esc(s.notes)}</p>` : ''}${(s.files || []).length ? `<h3>Archivos</h3><div class="files">${s.files.map((f, i) => fileCard(f, i)).join('')}</div>` : ''}</section>
      <div class="figs"><div><span>Carga media</span><b>${nf(v)}<small>UA</small></b></div><div><span>Carga prevista</span><b>${pl ? nf(pl) : '—'}<small>UA</small></b></div><div><span>Duración</span><b>${esc(s.dur || '—')}<small>min</small></b></div></div></div>
      <section class="sec"><div class="row"><h2>Porteros</h2></div><ul class="list">${ps.map(([k, p]) => { const g = (p.shots || []).filter(x => x.r === 'g').length, a = (p.shots || []).length - g; return `<li><a class="li" href="#portero-${esc(k)}">${pic({ id: k, ...S.db.keepers[k] }, 'av')}<span><b>${esc(S.db.keepers[k].name)}</b><small class="mute">${esc([STATUS[p.st], p.st === 'p' && p.rpe != null ? `RPE ${p.rpe} (${(RPE[p.rpe] || '').toLowerCase()})` : '', p.st === 'p' && p.min ? p.min + ' min' : '', p.dive ? p.dive + ' caídas' : '', p.jump ? p.jump + ' saltos' : '', p.kick ? p.kick + ' golpeos' : '', (p.shots || []).length ? `${plu(a, 'parada')}, ${plu(g, 'gol', 'goles')}` : '', p.note].filter(Boolean).join(' · '))}</small></span><span class="tn"><b>${ua(p) != null ? nf(ua(p)) + ' UA' : ''}</b></span></a></li>`; }).join('') || '<li><p class="mute" style="padding:14px 6px">Sin porteros asignados.</p></li>'}</ul></section>`;
  }
  function vLoads() {
    const end = S.asof || today(), ks = keepers().map(k => ({ k, m: metrics(k.id, end), w: weeks(k.id, end, 8) })).sort((a, b) => (b.m.ratio || 0) - (a.m.ratio || 0));
    return head('Cargas', 'RPE de la sesión por minutos. Los últimos 7 días frente a la media semanal de los últimos 28.', `<label style="display:flex;align-items:center;gap:9px">Hasta <input type="date" id="fasof" value="${end}" style="width:165px"></label>` + (S.dl ? btn('csv', 'Descargar CSV') : ''))
      + (ks.length ? `<div class="loads"><div class="lh"><span>Portero</span><span>8 semanas</span><span class="c">7 días (UA)</span><span class="c">Media 4 sem.</span><span class="c">Relación</span><span class="c">Monotonía</span><span>Situación</span></div>${ks.map(({ k, m, w }) => { const mx = Math.max(1, ...w.map(x => x.v)); return `<a href="#portero-${esc(k.id)}"><span class="who">${pic(k, 'av')}<span><b>${esc(k.name)}</b>${active() ? '' : `<small class="mute">${esc(teamName(k.teamId))}</small>`}</span></span><span class="mini">${w.map(x => `<i style="height:${x.v / mx * 100}%" data-t="${nf(x.v)} UA" data-s="Semana hasta el ${esc(dShort(x.end))}"></i>`).join('')}</span>${[['7 días', nf(m.acute)], ['Media 4 sem.', nf(m.chronic)], ['Relación', nf(m.ratio, 2)], ['Monotonía', nf(m.mono, 1)]].map(([l, v]) => `<span class="c"><span>${l}</span><b>${v}</b></span>`).join('')}<span class="st">${bandTag(m.band)}</span></a>`; }).join('')}</div>
      <section class="sec"><h2>Cómo leer la relación</h2><div class="bands"><div><b>Menos de 0,80</b>Por debajo de lo habitual</div><div class="ok"><b>0,80 a 1,30</b>Habitual</div><div class="hi"><b>1,30 a 1,50</b>Alta</div><div class="vh"><b>Más de 1,50</b>Muy alta</div></div><p class="mute">Umbrales orientativos de Gabbett (2016), con evidencia discutida y estudiados en adultos: úsalos como aviso, no como diagnóstico. La relación aparece a partir de 21 días de registros. Una monotonía por encima de 2 indica días demasiado parecidos entre sí (Foster, 1998). Pregunta el RPE unos 30 minutos después de terminar.</p></section>` : '<p class="note">Añade porteros y registra una sesión para ver aquí sus cargas.</p>');
  }
  function vEvals() {
    const ks = keepers(), heat = v => v == null ? '' : `background:color-mix(in srgb,var(--ramp) ${Math.round(Math.max(0, v - 1) / 9 * 100)}%,var(--s2));color:#fff`;
    return head('Evaluación', 'Nota media de cada bloque en la última evaluación, del 1 al 10.', btn('new-eval', ic('plus') + 'Nueva evaluación', 'pri', ks.length ? '' : 'disabled'))
      + (ks.length ? `<div class="sec"><table class="heat"><thead><tr><th>Portero</th>${BLOCKS.map(b => `<th>${b.s}</th>`).join('')}<th>Media</th><th class="opt">Fecha</th><th class="opt"></th></tr></thead><tbody>${ks.map(k => { const e = evalsOf(k.id)[0]; return `<tr><th><a href="#portero-${esc(k.id)}">${pic(k, 'av')}${esc(k.name)}</a></th>${BLOCKS.map(b => { const v = blockAvg(e, b); return `<td style="${heat(v)}">${nf(v, 1)}</td>`; }).join('')}<td style="background:none;font-size:18px">${nf(total(e), 1)}</td><td class="opt" style="background:none;font-weight:400;font-size:15px">${e ? esc(dShort(e.date)) : 'Pendiente'}</td><td class="opt" style="background:none">${btn('new-eval', 'Evaluar', '', `data-id="${esc(k.id)}"`)}</td></tr>`; }).join('')}</tbody></table></div>
      <section class="sec"><div class="row"><h2>Historial</h2></div><ul class="list">${L('evals').filter(e => ks.some(k => k.id === e.keeperId)).sort(byDate).slice(0, 20).map(e => `<li><button type="button" class="li" data-a="edit-eval" data-id="${esc(e.id)}"><span class="day"><b>${+e.date.slice(8)}</b><small>${esc(fmt(e.date, { month: 'short' }))}</small></span><span><b>${esc(S.db.keepers[e.keeperId]?.name)}</b><small class="mute">${esc([e.context, e.goal ? 'Objetivo: ' + e.goal : ''].filter(Boolean).join(' · '))}</small></span><b class="k tn">${nf(total(e), 1)}</b></button></li>`).join('') || '<li><p class="mute" style="padding:14px 6px">Todavía no hay evaluaciones.</p></li>'}</ul></section>` : '<p class="note">Añade primero a tus porteros para poder evaluarlos.</p>');
  }
  const catGroup = t => { const c = S.cat?.comps.find(c => c.id === t.comp?.id); return c?.groups.find(g => g.id === t.group?.id); };
  const TY = { 'Fútbol 11': 1, 'Fútbol 7': 2, 'Fútbol sala': 3, 'Fútbol 5': 4 }, fold = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[.'"]/g, '').replace(/\s+/g, ' ');
  const inGroup = g => (g?.table || g?.teams || []).map(r => r[0]);
  const link = t => { const g = catGroup(t); return 'https://www.rffm.es/competicion/clasificaciones' + (g && S.cat.live ? '?' + new URLSearchParams({ temporada: S.cat.sid, tipojuego: TY[t.comp.type] || 1, competicion: t.comp.id, grupo: g.id }) : ''); };
  // Búsqueda por club o equipo en todos los grupos
  let teamIx = null;
  function findTeams(q) {
    teamIx ||= S.cat.comps.flatMap(c => c.groups.flatMap(g => (g.table || g.teams).map(([n, x]) => ({ c, g, n, x, k: fold(n) + ' ' + fold(c.name + ' ' + c.cat + ' ' + c.type) }))));
    const w = fold(q).split(' ').filter(Boolean); return teamIx.filter(x => w.every(p => x.k.includes(p)));
  }
  function standing(t) {
    const g = catGroup(t); if (!g?.table) return null; const i = g.table.findIndex(r => r[0] === t.rffm), me = g.table[i];
    if (!me || !me[2]) return { g, i };
    const pace = r => r[2] ? r[7] / r[2] : Infinity; return { g, i, me, gc: pace(me), rank: g.table.filter(r => pace(r) < pace(me) - 1e-9).length + 1 };
  }
  const standPanel = st => `<section class="sec"><div class="row"><h2>Clasificación</h2><span class="mute">${st.g.day ? `Jornada ${esc(st.g.day)}, d` : 'D'}atos de rffm.es del ${esc(dataDay())}</span></div>${table(st)}${st.g.zones ? `<div class="key">${[...new Set(st.g.zones)].filter(Boolean).map(z => `<span><i style="width:4px;height:18px;background:var(--${{ d: 'hot', o: 'mute' }[zone(z)] || 'lnk'})"></i>${esc(z)}</span>`).join('')}</div>` : ''}</section>`;
  function vTeams() {
    const ts = teams(), t = active(), st = t && standing(t), me = st?.me, ks = t ? keepers(t.id) : [], gs = t ? teamGames(t) : [], gk = t ? fixtures(compOf(t.comp?.id), t.group?.id) : '';
    const cards = ts.length > 1 ? `<div class="tcs">${ts.map(x => { const q = standing(x); return `<button type="button" data-a="team" data-v="${esc(x.id)}" aria-pressed="${x.id === t?.id}">${teamCrest(x, 48)}<span><b>${esc(x.name)}</b><small>${esc([x.comp?.name, x.group?.name].filter(Boolean).join(', ') || 'Sin liga')}</small></span><span class="num">${q?.me ? q.i + 1 + '.º' : ''}</span></button>`; }).join('')}</div>` : '';
    return (t ? `<div class="band id"><div class="club">${teamCrest(t, 128)}<div><h1>${esc(t.name)}</h1><p class="mute" style="margin-top:7px">${esc(t.rffm || t.club || '')}</p><p>${esc([t.comp?.name, t.group?.name, t.comp?.type, t.season].filter(Boolean).join(' · ') || 'Sin competición asignada')}</p></div><div class="row">${btn('edit-team', 'Editar equipo', 'pri', `data-id="${esc(t.id)}"`)}${t.comp?.name ? `<a class="b" href="${esc(link(t))}" target="_blank" rel="noopener">Abrir en rffm.es</a>` : ''}${btn('new-team', ic('plus') + 'Añadir equipo')}</div></div>
        ${me ? `<div class="kpis"><div>Posición<b>${st.i + 1}.º<small>de ${st.g.table.length}</small></b></div><div>Puntos<b>${esc(me[8])}<small>en ${plu(me[2], 'partido')}</small></b></div><div>Goles encajados por partido<b>${nf(st.gc, 2)}<small>${st.rank}.º menos goleado</small></b></div><div>Últimos partidos<b>${run(String(me[9] || '').replace(/[^GEP]/g, ''))}</b></div></div>` : ''}</div>`
      : head('Equipos y liga', S.cat ? `Competiciones de la RFFM, temporada ${esc(S.cat.season)}. Datos del ${esc(dataDay())}.` : '', btn('new-team', ic('plus') + 'Añadir equipo', 'pri')))
      + cards + (ts.length ? '' : '<p class="note">Crea tu primer equipo y asígnale su categoría, división y grupo.</p>')
      + (t?.rffm && t.comp?.id ? (gs.length ? `<div class="cols two">${[['Últimos resultados', gs.filter(m => m.done).slice(-3).reverse(), 'Todavía no hay resultados.'], ['Próximos partidos', gs.filter(coming).slice(0, 3), 'No quedan partidos por jugar.']].map(([h, a, no]) => `<section class="sec"><div class="row"><h2>${h}</h2><a class="link" href="#liga">Ver el grupo</a></div>${a.length ? `<ul class="ms">${a.map(m => card(catGroup(t), m, '', t)).join('')}</ul>` : `<p class="note">${no}</p>`}</section>`).join('')}</div>` : gk === 'load' ? calNote(gk) : '') : '')
      + (st ? standPanel(st)
        : t?.comp?.name ? `<p class="note">${S.cat ? 'Este grupo todavía no tiene clasificación en rffm.es.' : 'No se ha podido cargar la clasificación. Vuelve a abrir la página para reintentarlo.'}</p>` : '')
      + (t ? `<section class="sec"><div class="row"><h2>Porteros del equipo</h2><button type="button" class="link" data-a="new-keeper">Añadir portero</button></div>${ks.length ? `<div class="row" style="gap:12px 26px">${ks.map(k => `<a class="who" style="text-decoration:none" href="#portero-${esc(k.id)}">${pic(k, 'av')}<b>${esc(k.name)}</b></a>`).join('')}</div>` : '<p class="note">Este equipo aún no tiene porteros.</p>'}</section>` : '')
      + `<section class="sec"><div class="row"><h2>Tus datos</h2></div><p class="mute">${WEB ? `Tu cuaderno se guarda solo en este navegador. Nadie más lo ve y no se envía a ningún sitio, pero se pierde si borras los datos del navegador. Descarga una copia a menudo: también sirve para pasarlo a otro dispositivo. La copia no incluye los archivos adjuntos a las sesiones.</p>${iosNote()}` : 'Cada entrenador ve solo su cuaderno: porteros, fotos, sesiones y evaluaciones son privados de tu cuenta. Los archivos que adjuntas a una sesión sí los pueden abrir quienes tengan permiso para editar esta página.</p>'}<div class="row">${S.dl ? btn('backup', 'Descargar copia de seguridad') : btn('backup', 'Copiar copia de seguridad')}${btn('restore', 'Restaurar una copia')}${S.mode === 'cloud' ? btn('demo', 'Ver el ejemplo') : ''}</div></section>`;
  }

  const dataDay = () => S.cat ? fmt(S.cat.updated, { day: 'numeric', month: 'long' }) : '';
  function pickLeague(comp, group, me) { const c = compOf(comp) || S.cat.comps[0]; S.lg = { comp: c.id, group: c.groups.some(g => g.id === group) ? group : c.groups[0].id, me: me || '', tab: S.lg?.tab || 'res', r: null, more: 3 }; }
  function vLeague() {
    if (!S.cat) return head('Resultados', '') + '<p class="note">Cargando las ligas de la RFFM…</p>';
    const t = active(); if (!S.lg) pickLeague(t?.comp?.id, t?.group?.id, t?.rffm);
    const q = S.lg, C = S.cat.comps, c = compOf(q.comp), g = c.groups.find(x => x.id === q.group), k = fixtures(c, g.id), ms = matches(k), mine = q.me || (t?.group?.id === g.id ? t.rffm : ''), hits = (S.lq || '').trim().length > 2 ? findTeams(S.lq.trim()) : null;
    const sel = (id, l, list, v) => `<label>${l}<select id="${id}">${opt(list, v)}</select></label>`, types = [...new Set(C.map(x => x.type))], cats = [...new Set(C.filter(x => x.type === c.type).map(x => x.cat))];
    const top = `<section class="sec"><div class="fields lgf">${sel('lg-ty', 'Modalidad', types.map(x => [x, x]), c.type)}${sel('lg-cat', 'Categoría', cats.map(x => [x, x]), c.cat)}${sel('lg-comp', 'División', C.filter(x => x.type === c.type && x.cat === c.cat).map(x => [x.id, x.name]), c.id)}${sel('lg-group', 'Grupo', c.groups.map(x => [x.id, x.name]), g.id)}</div>
      <div class="row"><input id="lq" type="search" placeholder="O busca un club" aria-label="Buscar un club en todas las ligas" value="${esc(S.lq || '')}" style="flex:1 1 220px;width:auto">${t?.group?.id && t.group.id !== g.id && compOf(t.comp?.id) ? btn('lg-mine', teamCrest(t, 24) + 'Volver a mi grupo') : ''}</div>
      ${hits ? `<div class="hits"><h3 style="padding-inline:0">${hits.length ? plu(hits.length, 'equipo') + (hits.length > 40 ? '. Escribe algo más para acotar' : '') : 'Ningún equipo coincide.'}</h3><div class="opts">${hits.slice(0, 40).map(x => `<button type="button" data-a="lhit" data-i="${teamIx.indexOf(x)}">${crest(x.x, 36)}<span>${esc(x.n)}<br><small>${esc([x.c.name, x.g.name, x.c.type].join(' · '))}</small></span></button>`).join('')}</div></div>` : ''}</section>`;
    const tabs = `<div class="row" style="justify-content:space-between"><div class="seg" role="group" aria-label="Qué ver">${[['res', 'Resultados'], ['prox', 'Próximas jornadas'], ['tab', 'Clasificación']].map(([v, l]) => `<button type="button" data-a="lg-tab" data-v="${v}" aria-pressed="${q.tab === v}">${l}</button>`).join('')}</div><a class="link" href="${esc(link({ comp: c, group: g }))}" target="_blank" rel="noopener">Abrir en rffm.es</a></div>`;
    const list = a => `<ul class="ms">${a.slice().sort(when).map(m => card(g, m, mine, t?.group?.id === g.id ? t : null)).join('')}</ul>`, span = a => { const d = a.map(m => m.date).filter(Boolean).sort(); return d.length ? d[0] === d.at(-1) ? dLong(d[0]) : `del ${range(d[0], d.at(-1))}` : ''; };
    const rest = ri => { const x = typeof k === 'string' ? null : k.r[ri]?.[3]; return x?.length ? `<p class="mute small">${x.length === 1 ? 'Descansa' : 'Descansan'}: ${x.map(i => esc(k.t[i])).join(', ')}</p>` : ''; };
    let body;
    if (q.tab === 'tab') { const st = standing({ comp: c, group: g, rffm: mine }); body = st ? standPanel(st) : '<p class="note">La RFFM no publica la clasificación de este grupo.</p>'; }
    else if (!ms.length) body = calNote(k);
    else if (q.tab === 'res') {
      const last = Math.max(0, ...ms.filter(m => m.done).map(m => m.ri)), ri = q.r ?? last, a = ms.filter(m => m.ri === ri), n = k.r.length;
      body = `<section class="sec"><div class="rn">${btn('lg-r', ic('left'), 'ico', `data-v="${ri - 1}" aria-label="Jornada anterior" ${ri ? '' : 'disabled'}`)}<select id="lg-round" aria-label="Jornada">${opt(k.r.map((x, i) => [i, `Jornada ${x[0]}`]), ri)}</select>${btn('lg-r', ic('right'), 'ico', `data-v="${ri + 1}" aria-label="Jornada siguiente" ${ri < n - 1 ? '' : 'disabled'}`)}<span class="mute">${esc(span(a))}</span></div>${list(a)}${rest(ri)}</section>`;
    } else {
      const by = {}, late = ms.filter(m => coming(m) && m.moved); ms.filter(m => coming(m) && !m.moved).forEach(m => (by[m.ri] ??= []).push(m)); const rs = Object.entries(by);
      body = (late.length ? `<section class="sec"><div class="row"><h2>Partidos aplazados</h2><span class="mute">${esc(span(late))}</span></div>${list(late)}</section>` : '') + (rs.length ? rs.slice(0, q.more).map(([ri, a]) => `<section class="sec"><div class="row"><h2>Jornada ${esc(a[0].n)}</h2><span class="mute">${esc(span(a))}</span></div>${list(a)}${rest(ri)}</section>`).join('') + (rs.length > q.more ? `<div>${btn('lg-more', `Ver más jornadas (quedan ${rs.length - q.more})`)}</div>` : '') : late.length ? '' : '<p class="note">No quedan partidos por jugar en este grupo.</p>');
    }
    return head('Resultados', `Todas las categorías de la RFFM, temporada ${esc(S.cat.season)}. Datos del ${esc(dataDay())}.`) + top + tabs + body;
  }

  // ───────── Editores. S.D = { k: tipo, id, d: borrador, dirty }
  const F = (p, l, type = 'text', x = '', hint = '') => { const v = get(S.D.d, p); return `<label>${l}<input id="f-${p.replace(/\./g, '-')}" data-f="${p}" type="${type}" value="${esc(v ?? '')}" ${type === 'number' ? 'data-n inputmode="numeric"' : ''} ${x}>${hint ? `<small>${hint}</small>` : ''}</label>`; };
  const Sel = (p, l, list, em, x = '') => `<label>${l}<select id="f-${p.replace(/\./g, '-')}" data-f="${p}" ${x}>${opt(list, get(S.D.d, p), em)}</select></label>`;
  const Area = (p, l, ph = '') => `<label class="span">${l}<textarea id="f-${p.replace(/\./g, '-')}" data-f="${p}" placeholder="${esc(ph)}">${esc(get(S.D.d, p) ?? '')}</textarea></label>`;
  const SW = ['#c8102e', '#7a1f3d', '#f06a1d', '#ffd400', '#1f8a4c', '#39a9e0', '#1d4fa3', '#14213d', '#5b2a86', '#ffffff', '#17181b'];
  function kit(d) {
    const own = crestColors(crestOf(d)) || [], cur = colorsOf(d) || Tema.DEF, all = [...new Set([...own, ...SW])].slice(0, 11);
    return `<section class="sec"><div class="row"><h2>Colores del equipo</h2>${d.colors && own.length ? '<button type="button" class="link" data-a="tint-auto">Volver a los del escudo</button>' : ''}</div><p class="mute">${own.length ? 'Salen del escudo y pintan toda la app. Cámbialos si tu equipación es otra.' : 'Pintan toda la app mientras trabajas con este equipo.'}</p><div class="kit">${crest(crestOf(d), 112, cur)}<div class="sec">${['Principal', 'Secundario'].map((l, i) => `<div class="sws"><span>${l}</span>${(all.includes(cur[i]) ? all : [cur[i], ...all.slice(0, 10)]).map(c => `<button type="button" data-a="tint" data-i="${i}" data-v="${c}" aria-pressed="${c === cur[i]}" aria-label="${l}: ${c}" style="background:${c}"></button>`).join('')}<input type="color" id="kc-${i}" data-kc="${i}" value="${cur[i]}" aria-label="${l}: elegir otro color"></div>`).join('')}</div></div></section>`;
  }
  const setColor = (i, v) => { const d = S.D.d, c = [...(colorsOf(d) || Tema.DEF)]; c[i] = v.toLowerCase(); d.colors = c; S.D.dirty = true; };
  const foot = (del, what) => `<div class="bar">${btn('save', 'Guardar', 'pri')}${btn('cancel', 'Cancelar')}<span class="sp"></span>${del ? btn('delete', what, 'del') : ''}</div>`;
  const E = {
    keeper() {
      const { id, d } = S.D;
      return head(id ? 'Editar ficha' : 'Nuevo portero', '') + `<div class="sec"><div class="photo"><canvas id="crop" width="400" height="500" aria-label="Vista previa de la foto"></canvas><div class="sec"><div class="row">${btn('pick-photo', ic('cam') + (S.D.photo ? 'Cambiar foto' : 'Subir foto'))}${S.D.photo ? btn('photo-del', 'Quitar') : ''}</div>${crop.img ? `<label>Ampliar<input type="range" id="zoom" min="1" max="3" step=".01" value="${crop.z}"><small>Arrastra la foto para encuadrarla.</small></label>` : '<p class="small mute">Mejor un retrato vertical y con buena luz. Si el portero es menor, asegúrate de tener la autorización de su familia.</p>'}</div></div>
        <div class="fields"><div class="span">${F('name', 'Nombre completo', 'text', 'required autocomplete="off" maxlength="90"')}</div>${Sel('teamId', 'Equipo', teams().map(t => [t.id, t.name]), 'Sin equipo')}${F('num', 'Dorsal', 'number', 'min="0" max="99"')}${F('birth', 'Fecha de nacimiento', 'date')}${Sel('foot', 'Pie dominante', ['Diestro', 'Zurdo', 'Ambidiestro'].map(x => [x, x]), 'Sin indicar')}${F('height', 'Altura (cm)', 'number', 'min="80" max="230"')}${F('span', 'Envergadura (cm)', 'number', 'min="80" max="250"')}${F('weight', 'Peso (kg)', 'number', 'min="15" max="150" step="0.1"')}${Sel('avail', 'Estado', Object.entries(AVAIL))}${Area('notes', 'Notas', 'Historial, lesiones, hábitos, acuerdos…')}</div></div>` + foot(id, 'Borrar portero');
    },
    team() {
      const { id, d } = S.D, C = S.cat?.comps || [], ty = [...new Set(C.map(c => c.type))], cats = [...new Set(C.filter(c => c.type === d.ftype).map(c => c.cat))], q = (S.D.cq || '').trim(), hits = q.length > 2 && C.length ? findTeams(q) : null, list = C.filter(c => c.type === d.ftype && c.cat === d.fcat), sel = C.find(c => c.id === d.comp?.id), g = sel?.groups.find(g => g.id === d.group?.id);
      return head(id ? 'Editar equipo' : 'Nuevo equipo', 'Selecciona la categoría, la división y el grupo en los que compite.')
        + `<div class="rffm"><header>${crest(crestOf(d), 52)}<h2 id="o-ch">${esc(d.comp?.name || 'Competición RFFM')}${d.group?.name ? ', ' + esc(d.group.name.toLowerCase()) : ''}</h2><small>${S.cat ? `Temporada ${esc(S.cat.season)}` : ''}</small></header>
        ${C.length ? `<div style="padding:12px;display:flex;flex-wrap:wrap;gap:10px">${ty.length > 1 ? `<div class="seg">${ty.map(t => `<button type="button" data-a="ftype" data-v="${esc(t)}" aria-pressed="${t === d.ftype}">${esc(t)}</button>`).join('')}</div>` : ''}<input id="cq" type="search" placeholder="Busca tu club" aria-label="Buscar club o equipo en la RFFM" value="${esc(S.D.cq || '')}" style="flex:1 1 240px;width:auto"></div>
        ${hits ? `<div class="hits"><h3>${hits.length ? `${nf(hits.length)} ${hits.length === 1 ? 'equipo' : 'equipos'}${hits.length > 60 ? '. Escribe algo más para acotar' : ''}` : 'Ningún equipo coincide. Prueba con otra palabra o borra la búsqueda y elige por categoría.'}</h3><div class="opts">${hits.slice(0, 60).map(x => `<button type="button" data-a="fhit" data-i="${teamIx.indexOf(x)}" aria-pressed="${d.rffm === x.n && d.group?.id === x.g.id}">${crest(x.x, 40)}<span>${esc(x.n)}<br><small>${esc([x.c.name, x.g.name, x.c.type].join(' · '))}</small></span></button>`).join('')}</div></div>` : `
        <div class="steps"><div><h3>Categoría</h3><div class="opts">${cats.map(c => `<button type="button" data-a="fcat" data-v="${esc(c)}" aria-pressed="${c === d.fcat}">${esc(c)}</button>`).join('')}</div></div><div><h3>División</h3><div class="opts" id="o-comp">${list.map(c => `<button type="button" data-a="fcomp" data-v="${esc(c.id)}" aria-pressed="${c.id === d.comp?.id}">${esc(c.name)}<small>${c.groups.length ? `${c.groups.length} ${c.groups.length === 1 ? 'grupo' : 'grupos'}` : ''}</small></button>`).join('') || '<p>Elige una categoría.</p>'}<button type="button" data-a="fother" aria-pressed="${d.comp?.id === 'otra'}">Otra competición<small>a mano</small></button></div></div><div><h3>Grupo</h3><div class="opts" id="o-group">${sel ? sel.groups.map(g => `<button type="button" data-a="fgroup" data-v="${esc(g.id)}" aria-pressed="${g.id === d.group?.id}">${esc(g.name)}</button>`).join('') || `<p>Esta división aún no tiene grupos en la RFFM. Escribe el tuyo abajo.</p>` : d.comp?.id === 'otra' ? '<p>Escribe la competición y el grupo abajo.</p>' : '<p>Elige una división.</p>'}</div></div></div>`}` : '<p class="note" style="margin:12px">No se ha podido cargar la lista de competiciones. Escribe la tuya a mano.</p>'}</div>
        <div class="sec"><div class="fields">${inGroup(g).length ? `<div class="span">${Sel('rffm', 'Tu equipo en este grupo', inGroup(g).slice().sort((a, b) => a.localeCompare(b)).map(t => [t, t]), 'Elige de la lista')}</div>` : ''}${F('name', 'Nombre del equipo', 'text', 'required maxlength="60" placeholder="Cadete A"')}${F('club', 'Club', 'text', 'maxlength="80"')}${F('season', 'Temporada', 'text', 'maxlength="12"')}${sel?.groups.length || (C.length && !d.comp) ? '' : (sel ? '' : F('comp.name', 'Competición', 'text', 'maxlength="90"')) + F('group.name', 'Grupo', 'text', 'placeholder="Grupo 5"')}</div></div>${kit(d)}` + foot(id, 'Borrar equipo');
    },
    session() {
      const { id, d } = S.D, m = d.type === 'm', ks = keepers(''), inn = Object.keys(d.players).filter(k => S.db.keepers[k]), out = ks.filter(k => !d.players[k.id]);
      return head(id ? 'Editar sesión' : 'Nueva sesión', '') + `<div class="row"><div class="seg" role="group" aria-label="Tipo">${Object.entries(TYPES).map(([v, l]) => `<button type="button" data-a="stype" data-v="${v}" aria-pressed="${d.type === v}">${l}</button>`).join('')}</div></div>
        ${m ? `<datalist id="rivs">${inGroup(catGroup(S.db.teams[d.teamId] || {})).filter(n => n !== S.db.teams[d.teamId]?.rffm).map(n => `<option value="${esc(n)}">`).join('')}</datalist>` : ''}${!id && !m && !S.D.tpl ? `<section class="sec"><h3>Partir de una plantilla</h3><div class="chips">${TEMPLATES.map((t, i) => `<button type="button" class="chip" data-a="tpl" data-i="${i}">${esc(t.n)}</button>`).join('')}</div><h3>O de una sesión con figuras</h3><div class="chips">${SESSIONS.map((s, i) => `<button type="button" class="chip" data-a="tpl-ex" data-i="${i + 1}">${esc(s.n)}</button>`).join('')}</div></section>` : ''}
        <div class="sec"><div class="fields"><div class="span">${F('title', 'Título', 'text', `maxlength="100" placeholder="${m ? 'Jornada 14' : 'Blocaje y juego aéreo'}"`)}</div>${F('date', 'Fecha', 'date', 'required')}${F('time', 'Hora', 'time')}${Sel('teamId', 'Equipo', teams().map(t => [t.id, t.name]), 'Sin equipo')}${Sel('md', 'Día respecto al partido', MDS.map(x => [x, x]), 'Sin indicar')}${m ? F('rival', 'Rival', 'text', 'maxlength="80" list="rivs"') + Sel('venue', 'Campo', ['Local', 'Visitante', 'Neutral'].map(x => [x, x]), 'Sin indicar') + F('gf', 'Goles a favor', 'number', 'min="0"') + F('gc', 'Goles en contra', 'number', 'min="0"') : ''}${F('dur', 'Duración (min)', 'number', 'min="0" max="300"')}${Sel('rpeT', 'Esfuerzo previsto (RPE)', RPE.map((l, i) => [i, `${i} · ${l}`]), 'Sin indicar', 'data-n')}</div>
        <p class="note">Carga prevista por portero: <b id="o-plan" style="color:var(--ink)"></b></p></div>
        ${m ? '' : `<section class="sec"><h2>Contenidos</h2><div class="chips">${TAGS.map(t => `<button type="button" class="chip" data-a="tag" data-v="${t}" aria-pressed="${d.tags.includes(t)}">${t}</button>`).join('')}</div></section>
        <section class="sec"><div class="row"><h2>Ejercicios</h2><span class="mute" id="o-min"></span></div><datalist id="exl">${EXERCISES.map(e => `<option value="${esc(e)}">`).join('')}</datalist><div>${d.ex.map((e, i) => `<div class="exr">${figure(e.fig, e.n)}<div class="g">${F(`ex.${i}.n`, 'Ejercicio', 'text', 'list="exl" maxlength="100"')}${F(`ex.${i}.min`, 'Minutos', 'number', 'min="0"')}${F(`ex.${i}.s`, 'Series', 'number', 'min="0"')}${F(`ex.${i}.r`, 'Rep.', 'number', 'min="0"')}${Sel(`ex.${i}.i`, 'Intensidad', ['Baja', 'Media', 'Alta'].map(x => [x, x]), '—')}</div><div class="row" style="flex-wrap:nowrap">${e.fig ? `<textarea id="f-ex-${i}-d" data-f="ex.${i}.d" aria-label="Consignas del ejercicio ${i + 1}">${esc(e.d)}</textarea>` : `<input id="f-ex-${i}-d" data-f="ex.${i}.d" aria-label="Consignas del ejercicio ${i + 1}" placeholder="Consignas, variantes, material…" value="${esc(e.d)}">`}${btn('ex-up', ic('up'), 'ico', `data-i="${i}" aria-label="Subir ejercicio" ${i ? '' : 'disabled'}`)}${btn('ex-del', ic('x'), 'ico', `data-i="${i}" aria-label="Quitar ejercicio"`)}</div></div>`).join('')}</div><div>${btn('ex-add', ic('plus') + 'Añadir ejercicio')}</div></section>`}
        <section class="sec"><div class="row"><h2>Porteros y carga</h2><span class="mute" id="o-avg"></span></div>${ks.length ? '' : `<p class="note">Aún no tienes porteros en tu cuaderno. Guarda la sesión y añádelos después.</p>`}<div>${inn.map(k => pRow(k, d, m)).join('')}</div>${out.length ? `<div class="chips">${out.map(k => `<button type="button" class="chip" data-a="p-add" data-id="${esc(k.id)}">+ ${esc(k.name)}</button>`).join('')}</div>` : ''}</section>
        ${S.assets ? `<section class="sec"><div class="row"><h2>Archivos</h2>${btn('pick-file', S.busy ? 'Subiendo…' : ic('plus') + 'Adjuntar', '', S.busy ? 'disabled' : '')}</div>${d.files.length ? `<div class="files">${d.files.map((f, i) => fileCard(f, i, true)).join('')}</div>` : `<p class="mute">Fichas en PDF, pizarras, fotos o vídeos de hasta 32 MB. ${WEB ? 'Se quedan en este dispositivo.' : 'Los pueden abrir quienes tengan permiso para editar esta página.'}</p>`}</section>` : ''}
        <div class="sec"><div class="fields">${Area('notes', 'Notas de la sesión', 'Qué funcionó, qué repetir…')}</div></div>` + foot(id, 'Borrar sesión');
    },
    eval() {
      const { id, d } = S.D, prev = evalsOf(d.keeperId).find(e => e.id !== id && e.date <= d.date);
      return head(id ? 'Editar evaluación' : 'Nueva evaluación', 'Del 1 al 10. Deja en blanco lo que no hayas observado.') + `<div class="sec"><div class="fields">${Sel('keeperId', 'Portero', keepers('').map(k => [k.id, k.name]), null)}${F('date', 'Fecha', 'date', 'required')}${Sel('context', 'Momento', ['Inicial', 'Seguimiento', 'Final de temporada', 'Tras lesión', 'Partido', 'Prueba'].map(x => [x, x]), 'Sin indicar')}</div></div>
        ${BLOCKS.map(b => `<section class="sec" style="gap:6px"><div class="row"><h2>${b.n}</h2><b class="num" style="font-size:24px" id="o-${b.id}"></b></div>${b.items.map(([c, n]) => { const v = d.scores[c], p = prev?.scores?.[c]; return `<fieldset class="rate"><legend>${n}${p != null ? `<small>Antes, ${esc(p)}</small>` : ''}</legend><div class="ten" id="r-${c}">${[...Array(10)].map((_, i) => `<label class="${v > i ? 'on' : ''} ${v === i + 1 ? 'top' : ''}"><input type="radio" name="s-${c}" id="s-${c}-${i + 1}" data-c="${c}" value="${i + 1}" ${v === i + 1 ? 'checked' : ''} aria-label="${i + 1}">${i + 1}</label>`).join('')}</div></fieldset>`; }).join('')}</section>`).join('')}
        <div class="sec"><div class="fields">${Area('strong', 'Puntos fuertes')}${Area('improve', 'A mejorar')}${Area('goal', 'Objetivo para las próximas semanas')}</div></div>` + foot(id, 'Borrar evaluación');
    }
  };
  function pRow(k, d, m) {
    const p = d.players[k], kp = S.db.keepers[k], on = p.st === 'p', n = r => (p.shots || []).filter(s => s.r === r).length, mode = S.D.shot || 'p';
    return `<div class="pl"><div class="g"><span class="who">${pic({ id: k, ...kp }, 'av')}<b>${esc(kp.name)}</b></span>${Sel(`players.${k}.st`, 'Asistencia', Object.entries(STATUS), null, 'data-r')}${on ? Sel(`players.${k}.rpe`, 'RPE', RPE.map((l, i) => [i, `${i} · ${l}`]), 'Sin registrar', 'data-n') + F(`players.${k}.min`, 'Minutos', 'number', 'min="0" max="300"') : ''}<span class="ua"><b id="u-${esc(k)}"></b><br><small class="mute">UA</small></span></div>
      ${on ? `<details ${S.D.open?.[k] ? 'open' : ''} data-k="${esc(k)}"><summary>${m ? 'Paradas, goles y acciones' : 'Acciones y observaciones'}</summary><div class="sec" style="padding-top:10px">${m ? `<div class="row"><div class="seg" role="group" aria-label="Qué anotar"><button type="button" data-a="shot-mode" data-v="p" aria-pressed="${mode === 'p'}">Parada</button><button type="button" data-a="shot-mode" data-v="g" aria-pressed="${mode === 'g'}">Gol</button></div><span class="mute">${plu(n('p'), 'parada')}, ${plu(n('g'), 'gol', 'goles')}</span>${(p.shots || []).length ? `<button type="button" class="link" data-a="shot-undo" data-id="${esc(k)}">Deshacer último</button>` : ''}</div><div><div class="net">${ZONES.map((z, i) => { const c = r => (p.shots || []).filter(s => s.z === i && s.r === r).length, g = c('g'), a = c('p'); return `<button type="button" id="z-${esc(k)}-${i}" data-a="shot" data-id="${esc(k)}" data-z="${i}" aria-label="${z}: ${a} paradas, ${g} goles" style="${g ? 'background:var(--hotbg)' : ''}">${a || g ? `<b>${a}/${a + g}</b>` : ''}</button>`; }).join('')}</div><div class="turf"></div></div><p class="small mute">Toca la zona a la que fue el tiro, vista desde el campo. Se muestran paradas sobre tiros.</p>` : ''}<div class="fields">${F(`players.${k}.dive`, 'Caídas', 'number', 'min="0"')}${F(`players.${k}.jump`, 'Saltos', 'number', 'min="0"')}${F(`players.${k}.kick`, 'Golpeos', 'number', 'min="0"')}<div class="span">${F(`players.${k}.note`, 'Observación', 'text', 'maxlength="240"')}</div></div></div></details>` : ''}</div>`;
  }
  // Valores calculados dentro de un editor, sin redibujar los campos
  function calc() {
    const D = S.D; if (!D) return; const d = D.d, set = (i, v) => { const e = $(i); if (e) e.textContent = v; };
    if (D.k === 'session') {
      const pl = (d.rpeT || 0) * (d.dur || 0); set('o-plan', pl ? `${nf(pl)} UA (RPE ${d.rpeT} por ${d.dur} minutos)` : 'indica duración y esfuerzo');
      const mins = d.ex.reduce((a, e) => a + (+e.min || 0), 0); set('o-min', mins ? `${mins} de ${d.dur || 0} min` : '');
      const v = Object.entries(d.players).map(([k, p]) => { const u = ua(p); set('u-' + k, u == null ? '—' : nf(u)); return u; }).filter(x => x != null); set('o-avg', v.length ? `Media ${nf(avg(v))} UA` : '');
    }
    if (D.k === 'eval') BLOCKS.forEach(b => { const v = blockAvg(d, b); set('o-' + b.id, v == null ? '' : nf(v, 1)); });
  }

  // Foto: encuadre 4:5 en un lienzo y guardado como JPEG ligero
  const crop = { img: null, z: 1, x: .5, y: .35 };
  function drawCrop(out) {
    const c = $('crop'); if (!c) return; const g = c.getContext('2d'), W = 400, H = 500;
    if (!crop.img) { const im = new Image(); im.onload = () => g.drawImage(im, 0, 0, W, H); im.src = S.D.photo || 'data:image/svg+xml,' + encodeURIComponent(jersey(S.D.id || 'n', S.D.d.num).replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500"').replace(/var\((--\w+)\)/g, (_, v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim())); return; }
    const { img, z } = crop, s = Math.max(W / img.width, H / img.height) * z, w = img.width * s, h = img.height * s;
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = 'high'; g.drawImage(img, (W - w) * crop.x, (H - h) * crop.y, w, h);
    if (out) S.D.photo = c.toDataURL('image/jpeg', .82), S.D.dirty = S.D.newPhoto = true;
  }
  function loadPhoto(file) {
    const u = URL.createObjectURL(file), im = new Image();
    im.onload = () => { const m = Math.min(1, 1800 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * m; c.height = im.height * m; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); Object.assign(crop, { img: c, z: 1, x: .5, y: .35 }); if (S.D?.k !== 'keeper') return; S.D.photo = 'x'; render(); drawCrop(true); };
    im.onerror = () => { URL.revokeObjectURL(u); toast('No se puede leer esta foto. Prueba con un JPG o PNG.'); }; im.src = u;
  }

  function open(k, id, d) { S.back = location.hash || '#inicio'; S.D = { k, id: id || null, d, dirty: false }; S.parked = null; Object.assign(crop, { img: null, z: 1 }); if (k === 'keeper') S.D.photo = id ? photoOf(id) : null; render(true); }
  function close(to) { S.D = null; crop.img = null; if (to && location.hash !== to) location.hash = to; else render(true); }
  const copy = o => JSON.parse(JSON.stringify(o));
  const roster = t => Object.fromEntries(keepers(t || '').filter(k => k.avail !== 'les' && k.avail !== 'baja').map(k => [k.id, { st: 'p' }]));
  const newSession = (o = {}) => { const teamId = S.team || (teams().length === 1 ? teams()[0].id : ''); return { type: 't', title: '', date: today(), time: '', dur: 60, teamId, md: '', rpeT: 5, tags: [], ex: [], files: [], notes: '', players: roster(teamId), ...o }; };
  // Minutos, series e intensidad de cada tarea quedan vacíos: las fichas originales no los indican
  const fromExample = i => { const s = SESSIONS[i - 1]; return { title: s.n, dur: s.dur, rpeT: null, tags: s.tags.slice(), ex: s.ex.map(x => ({ n: x.n, min: null, s: null, r: null, i: '', d: `${x.d} Material: ${x.mat}.`, fig: x.fig })) }; };
  const fillMin = d => { for (const p of Object.values(d.players)) if (p.st === 'p' && p.min == null && d.type !== 'm') p.min = d.dur || null; };

  async function commit() {
    const { k, d, photo, newPhoto, dropPhoto } = S.D, id = S.D.id || uid();
    for (const i of $('view').querySelectorAll('input,select')) if (!i.checkValidity()) { i.reportValidity(); return i.focus(); }
    let to;
    if (k === 'keeper') { if (!d.name?.trim()) return bad('name', 'Escribe el nombre del portero.'); d.name = d.name.trim(); if (!await save('keepers', id, d)) return; if (newPhoto && !await save('photos', id, { d: photo })) return; if (dropPhoto && !newPhoto) remove('photos', id); to = '#portero-' + id; }
    if (k === 'team') { if (!d.name?.trim()) return bad('name', 'Pon un nombre al equipo.'); const { ftype, fcat, auto, ...t } = d; t.tint = colorsOf(d); if (!await save('teams', id, t)) return; S.team = id; S.lg = null; pref(); to = '#equipos'; }
    if (k === 'session') { d.ex = d.ex.filter(e => e.n?.trim()); d.title = d.title?.trim() || (d.type === 'm' ? 'Partido' : d.tags.slice(0, 2).join(' y ') || TYPES[d.type]); for (const p of Object.values(d.players)) if (p.st !== 'p') { delete p.rpe; delete p.min; } if (!await save('sessions', id, d)) return; to = '#sesion-' + id; }
    if (k === 'eval') { if (!Object.keys(d.scores).length) return toast('Puntúa al menos un criterio antes de guardar.'); if (!await save('evals', id, d)) return; to = '#portero-' + d.keeperId; }
    close(to); toast(S.mode === 'demo' ? 'Guardado en el ejemplo. No se conserva.' : 'Guardado');
  }
  const bad = (f, m) => { toast(m); $('f-' + f)?.focus(); };

  // ───────── Acciones
  function demo() { const o = demoData(today(), add); for (const t of Object.values(o.teams)) { const c = S.cat?.comps.find(c => c.name === t.comp.name && c.type === t.comp.type), g = c?.groups.find(g => g.name === t.group.name); if (g) { t.comp.id = c.id; t.group.id = g.id; t.season = S.cat.season; } } o.prefs = {}; return o; }
  // Del nombre federativo «C.D. EJEMPLO 'B'» propone club y nombre corto, sin pisar lo ya escrito
  const named = d => { const m = d.rffm.match(/^(.*?)\s*['"]([^'"]+)['"]\s*$/), club = m ? m[1] : d.rffm; if (!d.club || d.auto?.club === d.club) d.club = club; const n = [d.comp.cat, m?.[2]].filter(Boolean).join(' '); if (!d.name || d.auto?.name === d.name) d.name = n; d.auto = { club, name: n }; };
  const pick = (accept, fn) => { const p = $('pick'); p.accept = accept; p.value = ''; p.onchange = () => p.files[0] && fn(p.files[0]); p.click(); };
  const touch = () => { S.D.dirty = true; render(); };
  const A = {
    team: e => { S.team = e.v; S.lg = null; pref(); render(); },
    fx: e => { const t = active(), m = matches(fixtures(compOf(t?.comp?.id), t?.group?.id)).find(m => m.ri === +e.v && m.i === +e.i); if (!m) return; open('session', null, newSession({ ...asSession(t, m), md: 'MD', dur: compOf(t.comp.id).min || 90, rpeT: 7 })); S.D.tpl = S.D.dirty = true; render(true); },
    'lg-tab': e => { S.lg.tab = e.v; S.lg.r = null; render(); }, 'lg-r': e => { S.lg.r = +e.v; render(); }, 'lg-more': () => { S.lg.more += 5; render(); }, 'lg-mine': () => { S.lg = { tab: S.lg.tab }; const t = active(); pickLeague(t.comp.id, t.group.id, t.rffm); render(); },
    lhit: e => { const x = teamIx[e.i]; S.lq = ''; pickLeague(x.c.id, x.g.id, x.n); render(); },
    'cal-retry': () => { for (const k in cal) if (cal[k] === 'err') delete cal[k]; render(); },
    tint: e => { setColor(+e.i, e.v); render(); }, 'tint-auto': () => { delete S.D.d.colors; touch(); },
    'new-team': () => open('team', null, { name: '', club: '', season: season(), comp: null, group: null, ftype: S.cat?.comps[0]?.type, fcat: '' }),
    'edit-team': e => { const t = copy(S.db.teams[e.id]), c = S.cat?.comps.find(c => c.id === t.comp?.id); open('team', e.id, { ...t, ftype: c?.type || S.cat?.comps[0]?.type, fcat: c?.cat || '' }); },
    ftype: e => { S.D.d.ftype = e.v; S.D.d.fcat = ''; render(); },
    fcat: e => { S.D.d.fcat = e.v; S.D.cq = ''; render(); },
    fcomp: e => { const c = S.cat.comps.find(c => c.id === e.v), d = S.D.d; d.comp = { id: c.id, name: c.name, type: c.type, cat: c.cat }; d.fcat = c.cat; d.rffm = ''; delete d.colors; d.group = c.groups.length === 1 ? { id: c.groups[0].id, name: c.groups[0].name } : null; d.season ||= season(); touch(); },
    fhit: e => { const x = teamIx[e.i], d = S.D.d; d.ftype = x.c.type; d.fcat = x.c.cat; d.comp = { id: x.c.id, name: x.c.name, type: x.c.type, cat: x.c.cat }; d.group = { id: x.g.id, name: x.g.name }; d.rffm = x.n; delete d.colors; named(d); S.D.cq = ''; touch(); },
    fother: () => { const d = S.D.d; d.comp = { id: 'otra', name: '', type: '', cat: '' }; d.group = { name: '' }; d.rffm = ''; touch(); $('f-comp-name')?.focus(); },
    fgroup: e => { const g = S.cat.comps.find(c => c.id === S.D.d.comp.id).groups.find(g => g.id === e.v); S.D.d.group = { id: g.id, name: g.name }; S.D.d.rffm = ''; delete S.D.d.colors; touch(); },
    'new-keeper': () => open('keeper', null, { name: '', teamId: S.team || (teams().length === 1 ? teams()[0].id : ''), avail: 'ok' }),
    'edit-keeper': e => open('keeper', e.id, copy(S.db.keepers[e.id])),
    'pick-photo': () => pick('image/*', loadPhoto),
    'photo-del': () => { crop.img = null; S.D.photo = null; S.D.newPhoto = false; S.D.dropPhoto = true; touch(); },
    'new-session': () => open('session', null, newSession()),
    'use-ex': e => { open('session', null, newSession(fromExample(e.i))); S.D.tpl = true; S.D.dirty = true; render(true); toast('Sesión copiada. Pon la fecha, ajusta lo que quieras y guarda.'); },
    'edit-session': e => { const d = copy(S.db.sessions[e.id]); d.tags ||= []; d.ex ||= []; d.files ||= []; d.players ||= {}; if (d.date <= today()) fillMin(d); const of = official(d); if (of) { d.gf = of.gf; d.gc = of.gc; d.venue ||= of.venue; } open('session', e.id, d); },
    'dup-session': e => { const s = copy(S.db.sessions[e.id]); open('session', null, newSession({ ...s, date: today(), players: roster(s.teamId), gf: null, gc: null })); S.D.tpl = true; S.D.dirty = true; render(); toast('Copia lista. Ajusta la fecha y guarda.'); },
    stype: e => { const d = S.D.d; d.type = e.v; if (e.v === 'm') { d.md = 'MD'; if (d.dur === 60) d.dur = 90; } touch(); },
    'tpl-ex': e => { Object.assign(S.D.d, fromExample(e.i)); S.D.tpl = true; touch(); },
    tpl: e => { const { n, ...t } = copy(TEMPLATES[e.i]); Object.assign(S.D.d, t, { title: n }); S.D.tpl = true; touch(); },
    tag: e => { const t = S.D.d.tags, i = t.indexOf(e.v); i < 0 ? t.push(e.v) : t.splice(i, 1); touch(); },
    'ex-add': () => { S.D.d.ex.push({ n: '', min: 10, s: null, r: null, i: 'Media', d: '' }); touch(); $(`f-ex-${S.D.d.ex.length - 1}-n`)?.focus(); },
    'ex-del': e => { S.D.d.ex.splice(e.i, 1); touch(); },
    'ex-up': e => { const x = S.D.d.ex, i = +e.i;[x[i - 1], x[i]] = [x[i], x[i - 1]]; touch(); },
    'p-add': e => { S.D.d.players[e.id] = { st: 'p', min: S.D.d.type === 'm' ? null : S.D.d.dur }; touch(); },
    'shot-mode': e => { S.D.shot = e.v; render(); },
    shot: e => { (S.D.d.players[e.id].shots ??= []).push({ z: +e.z, r: S.D.shot || 'p' }); touch(); },
    'shot-undo': e => { S.D.d.players[e.id].shots.pop(); touch(); },
    'pick-file': () => pick('image/jpeg,image/png,image/webp,image/gif,application/pdf,video/mp4,video/webm', async f => {
      if (f.size > 32 * 1048576) return toast('El archivo supera los 32 MB.');
      const D = S.D; S.busy = 1; render();
      try { const a = await S.assets.upload(f); D.d.files.push({ id: a.id, name: f.name, ct: a.contentType || f.type }); D.dirty = true; } catch (e) { toast(e.code === 'unsupported_type' && e.message ? e.message : 'No se ha podido subir el archivo. Inténtalo de nuevo.'); }
      S.busy = 0; if (S.D === D) render();
    }),
    'file-del': e => { S.D.d.files.splice(e.i, 1); touch(); },
    'new-eval': e => { const k = e.id || keepers()[0]?.id; if (k) open('eval', null, { keeperId: k, date: today(), context: evalsOf(k).length ? 'Seguimiento' : 'Inicial', scores: {}, strong: '', improve: '', goal: '' }); },
    'edit-eval': e => { const d = copy(S.db.evals[e.id]); d.scores ||= {}; open('eval', e.id, d); },
    save: () => { if (S.saving) return; S.saving = true; commit().finally(() => S.saving = false); },
    cancel: () => { const D = S.D, img = { ...crop }; close(); if (D.dirty) toast('Cambios descartados', 'Recuperar', () => { S.D = D; Object.assign(crop, img); render(true); }); },
    delete: () => {
      const { k, id } = S.D, l = { keeper: 'keepers', team: 'teams', session: 'sessions', eval: 'evals' }[k], to = { keeper: '#porteros', team: '#equipos', session: '#sesiones', eval: S.back }[k];
      S.D = null; if (location.hash !== to) location.hash = to;
      if (k === 'keeper') return removeKeeper(id);
      remove(l, id, { team: 'Equipo borrado', session: 'Sesión borrada', eval: 'Evaluación borrada' }[k]);
    },
    wk: e => { S.week = +e.v ? S.week + +e.v : 0; render(); },
    type: e => { S.type = e.v; render(); }, more: () => { S.more = (S.more || 40) + 40; render(); },
    demo: () => { S.real = { db: S.db, mode: S.mode }; S.db = demo(); S.mode = 'demo'; S.team = 'e1'; S.week = 0; S.lg = null; reindex(); location.hash = '#inicio'; render(true); },
    'demo-end': () => { S.D = null; S.db = S.real?.db || empty(); S.mode = S.real?.mode || 'none'; S.real = null; S.team = S.db.prefs?.ui?.team || ''; S.week = 0; S.lg = null; reindex(); location.hash = '#inicio'; render(true); },
    report: e => {
      const k = { id: e.id, ...S.db.keepers[e.id] }, m = metrics(k.id, today()), [ev] = evalsOf(k.id), sh = shotsOf(k.id), t = S.db.teams[k.teamId];
      const txt = [`Informe de ${k.name}`, dLong(today()), '', [t?.name, t?.comp?.name, t?.group?.name].filter(Boolean).join(' · '), '', `Carga de los últimos 7 días: ${nf(m.acute)} UA`, `Media semanal de 4 semanas: ${nf(m.chronic)} UA`, m.ratio != null ? `Relación: ${nf(m.ratio, 2)} (${BAND[m.band].toLowerCase()})` : '', '', ...(ev ? [`Evaluación del ${dShort(ev.date)}: ${nf(total(ev), 1)} de 10`, ...BLOCKS.map(b => `  ${b.n}: ${nf(blockAvg(ev, b), 1)}`), ev.strong && `Puntos fuertes: ${ev.strong}`, ev.improve && `A mejorar: ${ev.improve}`, ev.goal && `Objetivo: ${ev.goal}`] : ['Sin evaluaciones.']), sh.m ? `\nEn partido: ${sh.m} partidos, ${sh.p} paradas, ${sh.g} goles encajados` : ''].filter(x => x != null && x !== false).join('\n').replace(/\n{3,}/g, '\n\n');
      navigator.clipboard.writeText(txt).then(() => toast('Informe copiado. Pégalo donde quieras.'), () => toast('El navegador no permite copiar aquí.'));
    },
    csv: () => { const q = v => { let s = String(v ?? '').replace('.', ','); if (/^[=+\-@]/.test(s)) s = "'" + s; return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }, rows = [['Fecha', 'Sesión', 'Tipo', 'Equipo', 'Portero', 'Asistencia', 'RPE', 'Minutos', 'Carga UA', 'Caídas', 'Saltos', 'Golpeos']]; sessions().forEach(s => Object.entries(s.players || {}).forEach(([k, p]) => S.db.keepers[k] && rows.push([s.date, s.title, TYPES[s.type], teamName(s.teamId), S.db.keepers[k].name, STATUS[p.st], p.rpe, p.min, ua(p), p.dive, p.jump, p.kick]))); dl('cargas-porteros.csv', '\ufeff' + rows.map(r => r.map(q).join(';')).join('\r\n')); },
    backup: () => { const t = JSON.stringify({ app: 'bajo-palos', v: 1, date: today(), db: S.db }); S.dl ? dl(`gk-lab-${today()}.json`, t) : navigator.clipboard.writeText(t).then(() => toast('Copia en el portapapeles. Pégala en un archivo .json.'), () => toast('El navegador no permite copiar aquí.')); },
    restore: () => pick('application/json,.json', async f => {
      let b; try { b = JSON.parse(await f.text()); if (b.app !== 'bajo-palos') throw 0; } catch { return toast('Este archivo no es una copia de GK LAB.'); }
      let n = 0; for (const l of LISTS.slice(0, 5)) for (const [id, d] of Object.entries(b.db?.[l] || {})) if (/^[\w-]{1,60}$/.test(id) && !S.db[l][id] && d && typeof d === 'object' && (!['sessions', 'evals'].includes(l) || /^\d{4}-\d\d-\d\d$/.test(d.date))) { if (!await save(l, id, d)) return render(); n++; }
      render(); toast(n ? `${n} registros restaurados.` : 'No había nada nuevo que restaurar.');
    })
  };
  const dl = (filename, data) => S.dl.save({ filename, data }).then(() => { }, () => toast('Descarga cancelada.'));

  // ───────── Render y rutas
  const NAV = [['inicio', 'Inicio', 'home'], ['porteros', 'Porteros', 'gk'], ['sesiones', 'Sesiones', 'clip'], ['cargas', 'Cargas', 'load'], ['evaluacion', 'Evaluación', 'star'], ['liga', 'Resultados', 'cal'], ['equipos', 'Equipos', 'shield']];
  $('nav').innerHTML = NAV.map(([h, l, i]) => `<a href="#${h}">${ic(i)}<span>${l}</span></a>`).join('');
  function route() {
    const h = location.hash.slice(1) || 'inicio', id = h.slice(h.indexOf('-') + 1);
    if (h.startsWith('portero-')) return ['porteros', () => vKeeper(id)];
    if (h.startsWith('ejemplo-')) return ['sesiones', () => vExample(id)];
    if (h.startsWith('sesion-')) return ['sesiones', () => vSession(id)];
    return { porteros: ['porteros', vKeepers], sesiones: ['sesiones', vSessions], cargas: ['cargas', vLoads], evaluacion: ['evaluacion', vEvals], liga: ['liga', vLeague], equipos: ['equipos', vTeams] }[h] || ['inicio', vHome];
  }
  function render(toTop) {
    const v = $('view'), a = document.activeElement, fid = v.contains(a) ? a.id || null : null, key = v.contains(a) && !fid && a.dataset.a ? [a.dataset.a, a.dataset.v, a.dataset.i, a.dataset.id] : null; let s0, s1; try { s0 = a.selectionStart; s1 = a.selectionEnd; } catch { }
    if (S.team && !S.db.teams[S.team] && S.mode !== 'load') S.team = ''; paint(); paintSwitch();
    const scr = $('main').scrollTop, inner = [...v.querySelectorAll('.opts')].map(o => o.scrollTop);
    const [sec, view] = route(); charts = {}; ro.disconnect();
    const cur = S.D ? { keeper: 'porteros', team: 'equipos', session: 'sesiones', eval: 'evaluacion' }[S.D.k] : sec;
    document.querySelectorAll('#nav a').forEach(x => x.getAttribute('href') === '#' + cur ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current'));
    const bar = S.mode === 'demo' ? `<div class="demo"><span>Datos de ejemplo inventados. Nada de lo que cambies aquí se guarda.</span>${btn('demo-end', 'Volver a mi cuaderno')}</div>` : S.mode === 'none' ? `<div class="demo"><span>${WEB ? 'Este navegador no deja guardar datos. Prueba fuera de la ventana privada o con otro navegador.' : 'Esta vista no puede guardar datos. Inicia sesión en Claude para usar tu cuaderno.'}</span>${btn('demo', 'Ver el ejemplo')}</div>` : S.slow ? '<p class="demo">El almacén tarda en responder. Lo que ves puede no estar al día.</p>' : '';
    $('bar').innerHTML = bar; v.innerHTML = (S.mode === 'load' ? '<p class="mute">Cargando tu cuaderno…</p>' : S.D ? E[S.D.k]() : view());
    v.classList.toggle('ed', !!S.D); if (S.D) { calc(); drawCrop(); }
    v.querySelectorAll('[data-chart]').forEach(e => { draw(e); ro.observe(e); });
    if (toTop === true) { $('main').scrollTop = 0; $('main').focus({ preventScroll: true }); } else {
      $('main').scrollTop = scr; v.querySelectorAll('.opts').forEach((o, i) => o.scrollTop = inner[i] || 0);
      const f = fid ? $(fid) : key ? [...v.querySelectorAll('[data-a]')].find(x => [x.dataset.a, x.dataset.v, x.dataset.i, x.dataset.id].join() === key.join()) : null;
      if (f) { f.focus({ preventScroll: true }); try { if (s0 != null) f.setSelectionRange(s0, s1); } catch { } }
    }
    $('tip').hidden = true;
  }
  addEventListener('hashchange', () => {
    if (S.D?.dirty) { const D = S.D, img = { ...crop }; toast('Has salido sin guardar', 'Recuperar', () => { S.D = D; Object.assign(crop, img); render(true); }); }
    S.D = null; S.q = ''; S.lq = ''; S.more = 0; render(true);
  });
  document.addEventListener('click', e => {
    if (!e.target.closest('#sw > summary')) $('sw').open = false;
    const t = e.target.closest('[data-a]'); if (t && !t.disabled) { e.preventDefault(); return A[t.dataset.a]?.(t.dataset.id != null || t.dataset.v != null || t.dataset.i != null ? { ...t.dataset } : {}); }
    const n = e.target.closest('#nav a'); if (n && S.D && n.getAttribute('href') === (location.hash || '#inicio')) { const D = S.D, img = { ...crop }; close(); if (D.dirty) toast('Has salido sin guardar', 'Recuperar', () => { S.D = D; Object.assign(crop, img); render(true); }); }
  });
  document.addEventListener('toggle', e => { if (e.target.dataset?.k && S.D) (S.D.open ??= {})[e.target.dataset.k] = e.target.open; }, true);
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'fq') { S.q = t.value; return render(); }
    if (t.id === 'lq') { S.lq = t.value; return render(); }
    if (t.id === 'cq') { S.D.cq = t.value; return render(); }
    if (t.id === 'zoom') { crop.z = +t.value; return drawCrop(true); }
    if (!S.D) return;
    if (t.dataset.kc) { setColor(+t.dataset.kc, t.value); return paint(); }
    if (t.dataset.c) { S.D.d.scores[t.dataset.c] = +t.value; S.D.dirty = true; $('r-' + t.dataset.c).querySelectorAll('label').forEach((l, i) => { l.classList.toggle('on', i < t.value); l.classList.toggle('top', i === t.value - 1); }); return calc(); }
    if (t.dataset.f) {
      const f = t.dataset.f, d = S.D.d, old = d.dur; put(d, f, 'n' in t.dataset ? (t.value === '' ? null : +t.value) : t.value); S.D.dirty = true;
      if (f === 'dur' && d.type !== 'm') for (const [k, p] of Object.entries(d.players)) if (p.st === 'p' && (p.min == null || p.min === old)) { p.min = d.dur; const i = $(`f-players-${k}-min`); if (i) i.value = d.dur ?? ''; }
      if (/^players\..+\.rpe$/.test(f)) { const k = f.split('.')[1]; if (d.players[k].min == null && d.dur && d.type !== 'm') { d.players[k].min = d.dur; const i = $(`f-players-${k}-min`); if (i) i.value = d.dur; } }
      if (f === 'num' && !crop.img && !S.D.photo) drawCrop();
      calc();
    }
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.kc && S.D) return render();
    if (t.id === 'lg-round') { S.lg.r = +t.value; return render(); }
    if (/^lg-(ty|cat|comp|group)$/.test(t.id)) {
      const C = S.cat.comps, c = compOf(S.lg.comp);
      if (t.id === 'lg-group') pickLeague(c.id, t.value); else if (t.id === 'lg-comp') pickLeague(t.value);
      else { const l = C.filter(x => t.id === 'lg-ty' ? x.type === t.value : x.type === c.type && x.cat === t.value); pickLeague((l.find(x => x.cat === c.cat) || l[0]).id); }
      return render();
    }
    if (t.id === 'fasof') { S.asof = t.value > today() ? '' : t.value; return render(); }
    if (!S.D) return;
    if ('r' in t.dataset) return render();
    if (S.D.k === 'session' && t.dataset.f === 'teamId') { const used = Object.values(S.D.d.players).some(p => p.rpe != null || p.shots?.length); if (!used) { S.D.d.players = roster(t.value); if (S.D.d.date <= today()) fillMin(S.D.d); } return render(); }
    if (S.D.k === 'eval' && (t.dataset.f === 'keeperId' || t.dataset.f === 'date')) return render();
    if (t.dataset.f === 'rffm') { delete S.D.d.colors; if (t.value) named(S.D.d); render(); }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('sw').open) { $('sw').open = false; $('sw').firstElementChild.focus(); } if ((e.metaKey || e.ctrlKey) && e.key === 's' && S.D) { e.preventDefault(); A.save(); } });
  let drag = null;
  document.addEventListener('pointerdown', e => { if (e.target.id === 'crop' && crop.img) { drag = { x: e.clientX, y: e.clientY, cx: crop.x, cy: crop.y }; e.target.setPointerCapture(e.pointerId); } });
  document.addEventListener('pointermove', e => {
    if (drag) { const c = $('crop'), k = 400 / c.clientWidth, s = Math.max(400 / crop.img.width, 500 / crop.img.height) * crop.z, rx = 400 - crop.img.width * s, ry = 500 - crop.img.height * s, cl = v => Math.max(0, Math.min(1, v)); if (rx < -1) crop.x = cl(drag.cx + (e.clientX - drag.x) * k / rx); if (ry < -1) crop.y = cl(drag.cy + (e.clientY - drag.y) * k / ry); return drawCrop(); }
    tip(e.target.closest?.('[data-t]'), e.clientX, e.clientY);
  });
  document.addEventListener('pointerup', () => { if (drag) { drag = null; drawCrop(true); } });
  document.addEventListener('focusin', e => { const t = e.target.closest('[data-t]'); if (t) { const r = t.getBoundingClientRect(); tip(t, r.x + r.width / 2, r.y + 20); } else $('tip').hidden = true; });
  function tip(t, x, y) { const el = $('tip'); if (!t) return el.hidden = true; el.firstChild.textContent = t.dataset.t; el.lastChild.textContent = t.dataset.s || ''; el.hidden = false; const w = el.offsetWidth, h = el.offsetHeight; el.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + 'px'; el.style.top = (y - h - 14 < 8 ? y + 20 : y - h - 14) + 'px'; }

  // ───────── Arranque
  async function connect() {
    const use = n => window.claude?.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null);
    use('downloads').then(d => { S.dl = d; d && !S.D && render(); }); use('assets').then(a => { S.assets = a; a && render(); });
    const [d, user] = await Promise.all([use('db'), use('user')]), me = d && user ? await user.id() : null;
    const real = (mode, o) => { if (S.real) { S.real.mode = mode; if (o) S.real.db = o; } else { S.mode = mode; if (o) S.db = o; } };
    if (!d || !me) { real('none'); return render(); }
    db = d; base = `data/users/${me}/lists`;
    const store = empty(), got = new Set(), timer = setTimeout(() => { S.slow = true; if (S.mode === 'load') S.mode = 'cloud', S.db = store; if (!S.D) render(); }, 10000);
    let q = 0;
    const later = () => { cancelAnimationFrame(q); q = requestAnimationFrame(() => { reindex(); if (!S.D) render(); }); };
    LISTS.forEach(l => db.collection(`${base}/${l}`).onSnapshot(sn => {
      const o = Object.fromEntries(sn.docs.map(x => [x.id, x.data()])); store[l] = o; if (l === 'prefs' && !S.chosen && S.mode !== 'demo' && o.ui) S.team = String(o.ui.team || ''); if (!sn.metadata.fromCache) got.add(l);
      if (got.size === LISTS.length) { clearTimeout(timer); S.slow = false; }
      if (S.mode === 'demo') { S.real.db = { ...S.real.db, [l]: o }; if (got.size === LISTS.length) S.real.mode = 'cloud'; return; }
      S.db = { ...S.db, [l]: o }; if (S.mode === 'load' && (got.size === LISTS.length)) S.mode = 'cloud'; later();
    }, e => { clearTimeout(timer); real('none'); toast(ERR[e.code] || 'No se puede leer tu cuaderno ahora mismo.'); render(); }));
  }
  function start(h) {
    h = h || {}; let c = null; try { c = JSON.parse(localStorage.getItem('bp-colores')); } catch { } Tema.apply(Array.isArray(c) ? c : null);
    if (h.team) S.team = h.team, S.chosen = true;
    if (h.demo) { S.real = { db: empty(), mode: 'load' }; S.db = demo(); S.mode = 'demo'; reindex(); }
    if (h.D) S.D = h.D;
    window.claude?.hot?.snapshot(() => ({ D: S.D, team: S.team, demo: S.mode === 'demo' }));
    render();
    fetch('rffm.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : Promise.reject()).then(c => { S.cat = c; if (S.D?.k === 'team') S.D.d.ftype ||= c.comps[0]?.type; if (S.mode !== 'load') render(); }).catch(() => { });
    connect();
  }
  window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
}
