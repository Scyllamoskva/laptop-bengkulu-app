/* Penyimpanan lokal 100% offline di HP, semuanya di IndexedDB (kapasitas jauh di atas batas 5MB localStorage):
 *  - store "kv"     : data aplikasi (akun lokal, stok, database CCTV, RAB, nota, API key, pengaturan)
 *  - store "photos" : foto stok laptop (sudah dikompres)
 * Store.LS tetap sinkron (get/set) karena isinya dimuat ke memori saat aplikasi dibuka (Store.init),
 * lalu setiap perubahan langsung ditulis ke IndexedDB di latar belakang. */
(function () {
  const DB_NAME = 'laptop-bengkulu';
  const DB_VER = 2;
  const cache = new Map(); // key -> string JSON
  let dbPromise = null;

  function db() {
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VER);
        req.onupgradeneeded = () => {
          const d = req.result;
          if (!d.objectStoreNames.contains('photos')) d.createObjectStore('photos');
          if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
        req.onblocked = () => reject(new Error('Database sedang dipakai'));
      });
    }
    return dbPromise;
  }
  function tx(store, mode, fn) {
    return db().then((d) => new Promise((res, rej) => {
      const t = d.transaction(store, mode);
      const out = fn(t.objectStore(store));
      t.oncomplete = () => res(out && 'result' in out ? out.result : undefined);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error || new Error('Transaksi dibatalkan'));
    }));
  }

  // antrean tulis agar urutan simpan tetap terjaga
  let writeChain = Promise.resolve();
  function persist(key, str) {
    writeChain = writeChain.then(() => tx('kv', 'readwrite', (st) => (str == null ? st.delete(key) : st.put(str, key))))
      .catch((e) => console.error('Gagal menyimpan', key, e));
    return writeChain;
  }

  const LS = {
    get(key, def) {
      const v = cache.get(key);
      if (v == null) return def;
      try { return JSON.parse(v); } catch (e) { return def; }
    },
    set(key, val) {
      try { const s = JSON.stringify(val); cache.set(key, s); persist(key, s); return true; } catch (e) { console.error(e); return false; }
    },
    del(key) { cache.delete(key); persist(key, null); },
    keys() { return [...cache.keys()]; },
    flush() { return writeChain; },
  };

  /** Muat semua data ke memori + pindahkan data lama dari localStorage (sekali saja). */
  async function init() {
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* abaikan */ }
    await tx('kv', 'readonly', (st) => {
      const r = st.openCursor();
      r.onsuccess = () => { const c = r.result; if (c) { cache.set(c.key, c.value); c.continue(); } };
      return null;
    });
    // migrasi dari localStorage (versi aplikasi sebelumnya)
    const moved = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith('lb_') || k === 'lb_theme') continue;
      if (!cache.has(k)) { const v = localStorage.getItem(k); cache.set(k, v); persist(k, v); }
      moved.push(k);
    }
    if (moved.length) { await writeChain; moved.forEach((k) => localStorage.removeItem(k)); }
  }

  const Photos = {
    async get(id) {
      if (!id) return null;
      try { return (await tx('photos', 'readonly', (st) => st.get(id))) || null; } catch (e) { return null; }
    },
    async set(id, dataUrl) {
      return tx('photos', 'readwrite', (st) => (dataUrl ? st.put(dataUrl, id) : st.delete(id)));
    },
    async del(id) { return this.set(id, null); },
    async all() {
      const out = {};
      await tx('photos', 'readonly', (st) => {
        const r = st.openCursor();
        r.onsuccess = () => { const c = r.result; if (c) { out[c.key] = c.value; c.continue(); } };
        return null;
      });
      return out;
    },
  };

  /** Info kapasitas penyimpanan untuk menu Pengaturan */
  async function usage() {
    let dataBytes = 0; cache.forEach((v, k) => { dataBytes += (v.length + k.length) * 2; });
    let photoBytes = 0, photoCount = 0;
    await tx('photos', 'readonly', (st) => {
      const r = st.openCursor();
      r.onsuccess = () => { const c = r.result; if (c) { if (c.key !== 'draft') photoCount++; photoBytes += String(c.value || '').length; c.continue(); } };
      return null;
    });
    let used = dataBytes + photoBytes, quota = 0;
    try { if (navigator.storage && navigator.storage.estimate) { const e = await navigator.storage.estimate(); used = e.usage || used; quota = e.quota || 0; } } catch (e) { /* abaikan */ }
    let persisted = false;
    try { persisted = !!(navigator.storage && navigator.storage.persisted && await navigator.storage.persisted()); } catch (e) { /* abaikan */ }
    return { used, quota, dataBytes, photoBytes, photoCount, persisted };
  }

  /** Membaca file gambar lalu memperkecil & mengompres otomatis.
   *  Foto biasa → JPEG; gambar transparan (PNG/WebP) → WebP agar latar transparan tetap ada tapi jauh lebih kecil. */
  function compressImage(file, max = 1280, quality = 0.82) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(reader.error);
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Gambar tidak bisa dibaca'));
        img.onload = () => {
          let w = img.naturalWidth, h = img.naturalHeight;
          const k = Math.min(1, max / Math.max(w, h));
          w = Math.round(w * k); h = Math.round(h * k);
          const c = document.createElement('canvas'); c.width = w; c.height = h;
          const ctx = c.getContext('2d');
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, w, h);
          if (/png|webp|gif/i.test(file.type)) {
            const webp = c.toDataURL('image/webp', 0.9);
            resolve(webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/png'));
          } else resolve(c.toDataURL('image/jpeg', quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const fmtBytes = (b) => (b >= 1073741824 ? (b / 1073741824).toFixed(2) + ' GB' : b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');

  window.Store = { LS, Photos, compressImage, uid, init, usage, fmtBytes };
})();
