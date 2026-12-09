/* Penyimpanan lokal: data di localStorage, foto di IndexedDB (lebih lega daripada localStorage) */
(function () {
  const LS = {
    get(key, def) {
      try { const v = localStorage.getItem(key); return v == null ? def : JSON.parse(v); } catch (e) { return def; }
    },
    set(key, val) {
      try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { console.error(e); return false; }
    },
    del(key) { localStorage.removeItem(key); },
  };

  let dbPromise = null;
  function db() {
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open('laptop-bengkulu', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('photos');
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    return dbPromise;
  }
  const Photos = {
    async get(id) {
      if (!id) return null;
      try {
        const d = await db();
        return await new Promise((res) => {
          const r = d.transaction('photos').objectStore('photos').get(id);
          r.onsuccess = () => res(r.result || null); r.onerror = () => res(null);
        });
      } catch (e) { return null; }
    },
    async set(id, dataUrl) {
      const d = await db();
      return new Promise((res, rej) => {
        const tx = d.transaction('photos', 'readwrite');
        if (dataUrl) tx.objectStore('photos').put(dataUrl, id); else tx.objectStore('photos').delete(id);
        tx.oncomplete = () => res(true); tx.onerror = () => rej(tx.error);
      });
    },
    async del(id) { return this.set(id, null); },
    async all() {
      const d = await db();
      return new Promise((res) => {
        const out = {}; const st = d.transaction('photos').objectStore('photos');
        const r = st.openCursor();
        r.onsuccess = () => { const c = r.result; if (c) { out[c.key] = c.value; c.continue(); } else res(out); };
        r.onerror = () => res(out);
      });
    },
  };

  /** Membaca file gambar lalu memperkecil (maks 1400px). PNG tetap PNG agar latar transparan tidak hilang. */
  function compressImage(file, max = 1400) {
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
          const isPng = /png|webp/i.test(file.type);
          resolve(isPng ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.9));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  window.Store = { LS, Photos, compressImage, uid };
})();
