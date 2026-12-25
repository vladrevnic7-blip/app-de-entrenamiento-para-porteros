// Versión web (fuera de claude.ai): guarda el cuaderno en el propio navegador con IndexedDB, sin enviar nada a ningún servidor.
// Ofrece a app.js las mismas cuatro piezas que claude.ai: db, user, downloads y assets. Dentro de claude.ai no hace nada.
(() => {
  if (window.claude?.use || !/^https?:$/.test(location.protocol)) return;
  const done = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const fail = e => Object.assign(new Error(e?.message || 'local'), { code: e?.name === 'QuotaExceededError' ? 'quota_exceeded' : 'local' });
  const files = new Map(), urls = new Map(), subs = new Map(), id = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
  const chan = 'BroadcastChannel' in window ? new BroadcastChannel('app-para-edp') : null;
  // El nombre interno «app-para-edp» no se cambia: es donde los entrenadores ya tienen guardado su cuaderno
  let idb, asked;
  const read = store => idb.transaction(store).objectStore(store);
  const write = (store, fn, tell) => new Promise((ok, no) => {
    const t = idb.transaction(store, 'readwrite'); fn(t.objectStore(store));
    t.oncomplete = () => { chan?.postMessage(tell); ok(); }; t.onerror = t.onabort = () => no(fail(t.error));
  }).catch(e => { throw e.code === 'quota_exceeded' ? e : fail(e); });
  // Pide al navegador que no borre estos datos por falta de espacio. Solo tras el primer guardado
  const keep = () => { if (!asked) { asked = 1; navigator.storage?.persist?.().catch(() => { }); } };
  const under = p => IDBKeyRange.bound(p + '/', p + '/\uffff');
  const loadFiles = async () => { for (const f of await done(read('files').getAll())) files.set(f.id, f); };

  const ready = (async () => {
    const r = indexedDB.open('app-para-edp', 1); r.onupgradeneeded = () => { r.result.createObjectStore('docs'); r.result.createObjectStore('files', { keyPath: 'id' }); };
    idb = await done(r); idb.onversionchange = () => idb.close(); await loadFiles();
    const used = new Set((await done(read('docs').getAll())).flatMap(d => Array.isArray(d.files) ? d.files.map(f => f.id) : []));      // archivos que ya no están en ninguna sesión
    const old = [...files.values()].filter(f => !used.has(f.id) && Date.now() - f.t > 864e5); if (old.length) await write('files', s => old.forEach(f => { s.delete(f.id); files.delete(f.id); }), 'files');
  })();
  ready.catch(() => { });
  chan?.addEventListener('message', e => e.data === 'files' ? loadFiles() : subs.get(e.data)?.());

  const db = {
    doc: p => { const list = p.slice(0, p.lastIndexOf('/')); return { set: d => write('docs', s => s.put(d, p), list).then(keep), delete: () => write('docs', s => s.delete(p), list) }; },
    collection: p => ({
      onSnapshot(f, err) {
        const go = async () => { try { const s = read('docs'), [k, v] = await Promise.all([done(s.getAllKeys(under(p))), done(s.getAll(under(p)))]); f({ docs: k.map((x, i) => ({ id: x.slice(p.length + 1), data: () => v[i] })), metadata: { fromCache: false } }); } catch (e) { err?.(fail(e)); } };
        subs.set(p, go); go(); return () => subs.delete(p);
      }
    })
  };
  const assets = {
    async upload(b) {
      if (!/^(image\/(jpeg|png|webp|gif)|application\/pdf|video\/(mp4|webm))$/.test(b.type)) throw Object.assign(new Error('Ese tipo de archivo no se puede adjuntar. Prueba con PDF, fotos o vídeos MP4.'), { code: 'unsupported_type' });
      const f = { id: id(), blob: new Blob([b], { type: b.type }), t: Date.now() }; await write('files', s => s.put(f), 'files'); files.set(f.id, f); keep(); return { id: f.id, contentType: b.type };
    }
  };
  const downloads = { async save({ filename, data }) { const u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])), a = Object.assign(document.createElement('a'), { href: u, download: filename }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4); } };
  const parts = { db, assets, downloads, user: { id: async () => 'local' } };

  window.claude = { use: async n => { if (n !== 'downloads') await ready; return parts[n] || null; } };
  window.EDP_WEB = {
    url: i => { if (!urls.has(i) && files.has(i)) urls.set(i, URL.createObjectURL(files.get(i).blob)); return urls.get(i) || ''; },
    ios: (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) && !navigator.standalone
  };
})();
