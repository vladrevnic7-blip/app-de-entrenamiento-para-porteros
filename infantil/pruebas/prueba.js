// node infantil/pruebas/prueba.js [copia.json] [carpeta de capturas]   Abre la app en un navegador y recorre lo principal.
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..'), copy = process.argv[2], shots = process.argv[3];
const TY = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', webp: 'image/webp', png: 'image/png', webmanifest: 'application/json' };
const real = JSON.parse(fs.readFileSync(ROOT + '/datos/grupo9.json')); let data = real, fail = 0, down = false;
const srv = http.createServer((q, r) => { const p = q.url.split('?')[0].replace(/\/$/, '/index.html'); if (p === '/datos/grupo9.json') { r.writeHead(down ? 503 : 200, { 'content-type': TY.json }); return r.end(down ? '' : JSON.stringify(data)); } fs.readFile(ROOT + p, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TY[p.split('.').pop()] || '' }); r.end(b); }); });
const ok = (n, c, x = '') => { if (!c) fail++; console.log(c ? 'bien ' : 'FALLO', n, c ? '' : x); };
const team = n => Object.entries(real.equipos).find(([, v]) => v.includes(n))[0];
(async () => {
  await new Promise(r => srv.listen(0, r)); const url = `http://localhost:${srv.address().port}/`, br = await chromium.launch();
  const page = async (w, h) => { const c = await br.newContext({ viewport: { width: w, height: h }, locale: 'es-ES', timezoneId: 'Europe/Madrid', acceptDownloads: true }), p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/fonts\.g|ERR_|503/.test(m.text()) && p.errs.push(m.text())); await p.clock.setFixedTime(new Date('2026-12-26T17:30:00+01:00')); await p.goto(url); await p.waitForSelector('.hero'); return p; };
  const views = async (n, w, h) => { const p = await page(w, h); for (const v of ['inicio', 'partidos', 'clasificacion', 'equipos', 'equipo-orb56ja', 'equipo-cjkcce2', 'ajustes']) { await p.evaluate(x => { location.hash = x; }, v); await p.waitForTimeout(150); const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(`${n} ${v} sin desborde`, over <= 0, over); if (shots) await p.screenshot({ path: `${shots}/${n}-${v}.png`, fullPage: true }); } ok(`${n} sin errores`, !p.errs.length, p.errs.join('; ')); await p.context().close(); };
  const rffm = async () => {
    const p = await page(390, 844), me = team('FEMENINO'), t = real.tabla.find(x => x.e === me), txt = s => p.locator(s).innerText();
    ok('portada: próximo partido de la RFFM', /Jornada 13/.test(await txt('.hero')) && /PARQUE SURESTE/.test(await txt('.hero')), await txt('.hero'));
    await p.goto(url + '#clasificacion'); const rows = await p.locator('tbody tr').evaluateAll(a => a.map(r => [...r.cells].slice(0, 10).map(c => c.innerText.trim())));
    ok('clasificación: 16 equipos con los números de la RFFM', rows.length === 16 && rows.every((r, i) => { const x = real.tabla[i]; return [r[0], r[2], r[3], r[5], r[6], r[7], r[8], r[9]].map(Number).join() === [x.pos, x.pts, x.pj, x.g, x.x, x.p, x.gf, x.gc].join(); }), JSON.stringify(rows.slice(0, 2)));
    ok('clasificación: nuestra fila marcada', (await txt('tr.yo')).includes(String(t.pts)));
    await p.goto(url + '#partidos'); ok('partidos: los 30 nuestros', await p.locator('.m').count() === 30, await p.locator('.m').count());
    await p.click('[data-v=todos]'); ok('todo el grupo: 8 partidos por jornada', await p.locator('.m').count() === 8); await p.selectOption('#jor', '3'); ok('cambia de jornada', (await txt('.ms')).includes('VALLECAS CF'));
    if (shots) await p.screenshot({ path: `${shots}/movil-jornada.png` });
    await p.locator('.m').first().click(); if (shots) await p.screenshot({ path: `${shots}/movil-partido.png` }); await p.click('.x');
    // Llega un resultado nuevo sin recargar la página
    data = structuredClone(real); const m = data.partidos.find(x => x.r === 11 && x.h === me); m.hs = 5; m.as = 2; data.tabla.find(x => x.e === me).pts = 25; data.cambiado = data.comprobado = '2026-12-26T16:29:00+00:00';
    const y = structuredClone(data); await p.goto(url + '#clasificacion'); await p.waitForSelector('tr.yo'); data = y; y.comprobado = y.cambiado = '2026-12-26T16:29:30+00:00'; y.tabla.find(x => x.e === me).pts = 26;
    await p.click('a[href="#ajustes"]'); await p.click('[data-a=refresh]'); await p.waitForFunction(() => /actualizados/.test(document.querySelector('#toast').textContent)); await p.click('a[href="#clasificacion"]'); ok('entra un resultado nuevo sin recargar', (await txt('tr.yo')).includes('26'), await txt('tr.yo'));
    down = true; await p.reload(); await p.waitForSelector('tr.yo'); ok('sin conexión usa lo último guardado', (await txt('tr.yo')).includes('26')); down = false; data = real;
    ok('rffm sin errores', !p.errs.length, p.errs.join('; ')); await p.context().close();
  };
  const manual = async () => {
    const p = await page(1200, 900), txt = s => p.locator(s).innerText();
    await p.click('[data-a=lg]:nth-child(2)'); ok('torneo: pide el resultado', /Apuntar resultado/i.test(await txt('.hero')), await txt('.hero')); if (shots) await p.screenshot({ path: `${shots}/pc-torneo.png` });
    await p.click('.hero .p'); await p.click('dialog [data-a=edit-match]'); await p.fill('#hs', '1'); await p.click('dialog .p'); ok('avisa si falta un marcador', /dos equipos/.test(await txt('.err'))); if (shots) await p.screenshot({ path: `${shots}/pc-editar.png` });
    await p.fill('#as', '3'); await p.click('dialog .p'); await p.goto(url + '#clasificacion'); await p.waitForSelector('tbody tr'); ok('la tabla del torneo se calcula', /INFANTIL 'A'\s+3\s+1/.test(await p.locator('tbody tr').first().innerText()), await p.locator('tbody tr').first().innerText());
    await p.goto(url + '#ajustes'); await p.click('[data-a=edit-league]:not([data-id])'); await p.fill('#name', 'Copa <b>X</b>'); await p.click('dialog .p'); await p.waitForSelector('#ligas button:nth-child(3)'); ok('liga nueva, con el nombre como texto', (await txt('#ligas button:nth-child(3)')).toUpperCase().includes('<B>X</B>'));
    await p.goto(url + '#equipos'); ok('la liga nueva trae nuestro equipo', await p.locator('.eq').count() === 1); await p.click('[data-a=edit-team]'); await p.fill('#name', 'Rival'); await p.setInputFiles('#f-kit', ROOT + '/img/cd-vallecas-1.webp'); await p.waitForSelector('#kit-v img'); await p.click('dialog .p'); ok('equipo nuevo con imagen', await p.locator('.eq').count() === 2);
    await p.goto(url + '#partidos'); await p.click('[data-a=new-match]'); await p.fill('#d', '2027-01-09'); await p.click('dialog .p'); ok('partido nuevo', await p.locator('.m').count() === 1); await p.reload(); await p.waitForSelector('.m'); ok('se conserva al recargar', await p.locator('.m').count() === 1);
    await p.goto(url + '#ajustes'); const [d] = await Promise.all([p.waitForEvent('download'), p.click('[data-a=export]')]), j = JSON.parse(fs.readFileSync(await d.path())); ok('la copia lleva todo, con imágenes', j.leagues.length === 3 && j.teams.length === 21 && j.teams.every(t => !t.kit || t.kit.startsWith('data:image/')) && j.matches.length === 33, `${j.leagues.length} ${j.teams.length} ${j.matches.length}`);
    const q = await page(1200, 900); await q.goto(url + '#ajustes'); await q.setInputFiles('#imp', await d.path()); await q.waitForFunction(() => /recuperada/.test(document.querySelector('#toast').textContent), null, { timeout: 40000 }); ok('la copia se recupera en otro dispositivo', await q.locator('#ligas button').count() === 3);
    await p.click('.lst [data-a=edit-league] >> nth=2'); await p.click('dialog .no'); await p.click('dialog .no'); await p.waitForTimeout(200); ok('borra la liga', await p.locator('#ligas button').count() === 2); ok('manual sin errores', !p.errs.length && !q.errs.length, [...p.errs, ...q.errs].join('; ')); await p.context().close(); await q.context().close();
  };
  const example = async () => {
    const p = await page(390, 844); await p.goto(url + '#ajustes'); await p.setInputFiles('#imp', copy); await p.waitForFunction(() => /recuperada/.test(document.querySelector('#toast').textContent), null, { timeout: 40000 }); console.log('     ', await p.locator('#toast').innerText());
    await p.goto(url + '#equipos'); ok('ejemplo: 16 equipos sin duplicar', await p.locator('.eq').count() === 16, await p.locator('.eq').count()); await p.goto(url + '#inicio'); await p.waitForSelector('.foto img'); ok('ejemplo: aparece la foto', true); await p.goto(url + '#partidos'); ok('ejemplo: siguen los 30 partidos', await p.locator('.m').count() === 30); ok('ejemplo sin errores', !p.errs.length, p.errs.join('; ')); await p.context().close();
  };
  const run = f => f().catch(e => { fail++; console.log('FALLO', e.message.split('\n').slice(0, 3).join(' ')); });
  await Promise.all([run(() => views('movil', 390, 844)), run(() => views('pc', 1280, 860)), run(() => views('estrecho', 340, 700)), run(manual), ...(copy ? [run(example)] : [])]); await run(rffm);
  await br.close(); srv.close(); console.log(fail ? `${fail} fallos` : 'Todo bien'); process.exit(fail ? 1 : 0);
})();
