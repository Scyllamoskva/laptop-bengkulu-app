/* Penyimpanan lokal 100% offline di perangkat, semuanya di IndexedDB (kapasitas jauh di atas batas 5MB localStorage):
 *  - store "kv"            : data aplikasi (akun lokal, database CCTV, RAB, nota, pengaturan, status sinkronisasi)
 *  - store "laptops"       : stok laptop, 1 record per unit (hapus = soft delete lewat deletedAt)
 *  - store "laptop_photos" : foto stok (WebP), key unik per foto = hash isi foto; "draft" = foto draf poster
 *  - store "photos"        : (lama) hanya dipakai untuk migrasi
 * Store.LS tetap sinkron (get/set) karena isinya dimuat ke memori saat aplikasi dibuka (Store.init),
 * lalu setiap perubahan langsung ditulis ke IndexedDB di latar belakang. */
(function () {
  const DB_NAME = 'laptop-bengkulu';
  const DB_VER = 3;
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
          if (!d.objectStoreNames.contains('laptops')) d.createObjectStore('laptops', { keyPath: 'id' });
          if (!d.objectStoreNames.contains('laptop_photos')) d.createObjectStore('laptop_photos');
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
      if (!k || !k.startsWith('lb_') || k === 'lb_theme' || k === 'lb_fz') continue;
      if (!cache.has(k)) { const v = localStorage.getItem(k); cache.set(k, v); persist(k, v); }
      moved.push(k);
    }
    if (moved.length) { await writeChain; moved.forEach((k) => localStorage.removeItem(k)); }
    // muat stok laptop
    await tx('laptops', 'readonly', (st) => {
      const r = st.openCursor();
      r.onsuccess = () => { const c = r.result; if (c) { laptops.set(c.key, c.value); c.continue(); } };
      return null;
    });
    await migrateLaptops();
  }

  // ---------- stok laptop (store "laptops") ----------
  const laptops = new Map();
  const Laptops = {
    get(id) { const v = laptops.get(id); return v ? JSON.parse(JSON.stringify(v)) : undefined; },
    all() { return [...laptops.values()].map((v) => JSON.parse(JSON.stringify(v))); },
    put(item) {
      const v = JSON.parse(JSON.stringify(item)); laptops.set(v.id, v);
      writeChain = writeChain.then(() => tx('laptops', 'readwrite', (st) => st.put(v))).catch((e) => console.error('Gagal simpan laptop', e));
      return writeChain;
    },
    clear() { laptops.clear(); writeChain = writeChain.then(() => tx('laptops', 'readwrite', (st) => st.clear())); return writeChain; },
  };

  // ---------- foto stok (store "laptop_photos") ----------
  async function sha256(str) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  const LaptopPhotos = {
    async get(id) { if (!id) return null; try { return (await tx('laptop_photos', 'readonly', (st) => st.get(id))) || null; } catch (e) { return null; } },
    async put(id, dataUrl) { await writeChain; return tx('laptop_photos', 'readwrite', (st) => (dataUrl ? st.put(dataUrl, id) : st.delete(id))); },
    async del(id) { return this.put(id, null); },
    /** simpan foto baru → id unik (hash isi foto) */
    async add(dataUrl) { const id = 'ph_' + (await sha256(dataUrl)).slice(0, 24); await this.put(id, dataUrl); return id; },
    async keys() { return (await tx('laptop_photos', 'readonly', (st) => st.getAllKeys())) || []; },
    async all() {
      const out = {};
      await tx('laptop_photos', 'readonly', (st) => {
        const r = st.openCursor();
        r.onsuccess = () => { const c = r.result; if (c) { out[c.key] = c.value; c.continue(); } };
        return null;
      });
      return out;
    },
    /** hapus foto yang tidak dipakai unit aktif, draf poster, atau paket update yang sedang ditinjau */
    async gc() {
      const keep = new Set(['draft', 'testi']);
      // foto unit aktif + unit di Tempat Sampah (belum lewat 30 hari & belum dihapus permanen) tetap disimpan
      const TRASH_MS = 30 * 864e5, now = Date.now();
      laptops.forEach((v) => {
        const ids = [v.photoId].concat(Array.isArray(v.photoIds) ? v.photoIds : []).filter(Boolean);
        if (!ids.length) return;
        if (!v.deletedAt || (!v.purgedAt && now - Date.parse(v.deletedAt) < TRASH_MS)) ids.forEach((k) => keep.add(k));
      });
      (LS.get('dev_pending_photos', []) || []).forEach((k) => keep.add(k));
      const del = (await this.keys()).filter((k) => !keep.has(k));
      for (const k of del) await this.del(k);
      return del.length;
    },
  };

  /** pindahkan data versi lama (lb_stok_v1 di kv + foto per id unit) ke store baru */
  async function migrateLaptops() {
    const old = LS.get('lb_stok_v1', null);
    const legacy = await tx('photos', 'readonly', (st) => st.getAllKeys()).catch(() => []);
    if (!old && !(legacy && legacy.length)) return;
    if (Array.isArray(old)) {
      const n = old.length;
      for (let i = 0; i < n; i++) {
        const it = old[i];
        if (!it || !it.id) continue;
        if (it.created == null) it.created = Date.now() - i;
        const ph = await tx('photos', 'readonly', (st) => st.get(it.id)).catch(() => null);
        if (ph) { it.photoId = await LaptopPhotos.add(ph); it.photoHash = it.photoId; }
        if (!laptops.has(it.id)) Laptops.put(it);
      }
    }
    const draft = await tx('photos', 'readonly', (st) => st.get('draft')).catch(() => null);
    if (draft) await LaptopPhotos.put('draft', draft);
    await writeChain;
    await tx('photos', 'readwrite', (st) => st.clear()).catch(() => {});
    if (old) LS.del('lb_stok_v1');
    await writeChain;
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
    await tx('laptop_photos', 'readonly', (st) => {
      const r = st.openCursor();
      r.onsuccess = () => { const c = r.result; if (c) { if (c.key !== 'draft') photoCount++; photoBytes += String(c.value || '').length; c.continue(); } };
      return null;
    });
    laptops.forEach((v) => { dataBytes += JSON.stringify(v).length * 2; });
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
          // WebP (lebih kecil & tetap mendukung latar transparan); cadangan JPEG/PNG bila WebP tidak didukung
          const webp = c.toDataURL('image/webp', /png|webp|gif/i.test(file.type) ? 0.9 : quality);
          if (webp.startsWith('data:image/webp')) resolve(webp);
          else resolve(/png|gif/i.test(file.type) ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const fmtBytes = (b) => (b >= 1073741824 ? (b / 1073741824).toFixed(2) + ' GB' : b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');

  window.Store = { LS, Photos, Laptops, LaptopPhotos, sha256, compressImage, uid, init, usage, fmtBytes };
})();
