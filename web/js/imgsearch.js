/* Cari Foto Produk (foto referensi laptop dari internet).
 *  - Hanya jalan saat tombol "Cari Foto Produk" diklik (tidak pernah otomatis).
 *  - Konfigurasi API disimpan lokal per perangkat dengan awalan "sec_" → tidak ikut Export Backup maupun .lbupdate.json.
 *  - Kandidat dipilih sendiri oleh pengguna; foto terpilih diunduh lalu dikompres ke WebP dan disimpan ke laptop_photos
 *    (URL eksternal mentah tidak pernah disimpan, agar offline & html2canvas aman).
 *  - API kosong / gagal / diblokir CORS → cadangan: buka pencarian gambar di browser lalu unggah dari galeri. */
(function () {
  const { esc, toast } = App;
  const K = { provider: 'sec_img_provider', key: 'sec_img_key', url: 'sec_img_url' };
  const PROVIDERS = {
    brave: 'Brave Search API (Image Search)',
    serpapi: 'SerpApi (Google Images)',
    custom: 'URL kustom (JSON)',
  };
  const Config = {
    get() {
      return { provider: Store.LS.get(K.provider, '') || '', key: (Store.LS.get(K.key, '') || '').trim(), url: (Store.LS.get(K.url, '') || '').trim() };
    },
    set(c) {
      [['provider', c.provider], ['key', c.key], ['url', c.url]].forEach(([k, v]) => { if (v) Store.LS.set(K[k], String(v).trim()); else Store.LS.del(K[k]); });
    },
    ready() {
      const c = this.get();
      if (c.provider === 'custom') return /^https:\/\/.+\{q\}/.test(c.url);
      return !!(c.provider && c.key);
    },
  };

  /** Bersihkan nama stok jadi kata kunci pencarian */
  function cleanQuery(nama) {
    return String(nama || '')
      .replace(/\(\s*2\s*nd[^)]*\)/gi, ' ')
      .replace(/\b2\s*nd\b/gi, ' ')
      .replace(/\b(seken|second|bekas|garansi(\s+\d+\s*(bulan|bln|hari))?|mulus|like\s*new)\b/gi, ' ')
      .replace(/\(\s*\)/g, ' ')
      .replace(/[|•]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // ---------- ambil kandidat ----------
  const looksImg = (u) => typeof u === 'string' && /^https?:\/\//i.test(u) && /\.(jpe?g|png|webp|avif)(\?|#|$)/i.test(u);
  const isUrl = (u) => typeof u === 'string' && /^https?:\/\//i.test(u);
  /** Ambil daftar gambar dari JSON hasil API apa pun (Brave, SerpApi, Google, Bing, atau URL kustom) */
  function extract(json) {
    const out = [], seen = new Set();
    const push = (full, thumb, title) => {
      if (!isUrl(full) || seen.has(full)) return;
      seen.add(full); out.push({ url: full, thumb: isUrl(thumb) ? thumb : full, title: String(title || '').slice(0, 90) });
    };
    (function walk(o, depth) {
      if (!o || depth > 7 || out.length >= 12) return;
      if (Array.isArray(o)) { o.forEach((x) => walk(x, depth + 1)); return; }
      if (typeof o !== 'object') return;
      const thumb = (o.thumbnail && (o.thumbnail.src || o.thumbnail.url)) || (typeof o.thumbnail === 'string' && o.thumbnail) || o.thumbnailUrl
        || (o.image && o.image.thumbnailLink) || o.thumb;
      const full = o.original || (o.properties && o.properties.url) || o.contentUrl || (typeof o.image === 'string' && o.image)
        || (o.mime && String(o.mime).startsWith('image') && o.link) || (looksImg(o.link) && o.link) || (looksImg(o.url) && o.url) || (looksImg(o.src) && o.src);
      if (full) push(full, thumb, o.title || o.name || o.alt);
      Object.keys(o).forEach((k) => { if (o[k] && typeof o[k] === 'object' && !/^(thumbnail|thumbnailUrl|thumb|properties|image|meta_url)$/.test(k)) walk(o[k], depth + 1); });
    })(json, 0);
    return out;
  }
  async function search(q) {
    const c = Config.get();
    let url, headers = {};
    if (c.provider === 'brave') {
      url = `https://api.search.brave.com/res/v1/images/search?q=${encodeURIComponent(q)}&count=10&safesearch=strict`;
      headers = { Accept: 'application/json', 'X-Subscription-Token': c.key };
    } else if (c.provider === 'serpapi') {
      url = `https://serpapi.com/search.json?engine=google_images&q=${encodeURIComponent(q)}&hl=id&gl=id&api_key=${encodeURIComponent(c.key)}`;
    } else if (c.provider === 'custom') {
      url = c.url.replace(/\{q\}/g, encodeURIComponent(q)).replace(/\{key\}/g, encodeURIComponent(c.key || ''));
    } else throw new Error('API pencarian gambar belum diatur');
    const r = await App.fetchExternal(url, headers);
    if (r.status === 401 || r.status === 403) throw new Error('API key pencarian gambar ditolak (' + r.status + ')');
    if (r.status === 429) throw new Error('kuota API pencarian gambar habis (429)');
    if (r.status < 200 || r.status >= 300) throw new Error('API pencarian gambar gagal (HTTP ' + r.status + ')');
    let json;
    try { json = JSON.parse(await r.blob.text()); } catch (e) { throw new Error('hasil API bukan JSON'); }
    return extract(json).slice(0, 5);
  }
  /** unduh gambar kandidat → WebP terkompres (dataURL) */
  async function download(cand) {
    let lastErr;
    for (const u of [cand.url, cand.thumb].filter((x, i, a) => x && a.indexOf(x) === i)) {
      try {
        const r = await App.fetchExternal(u, { Accept: 'image/*' });
        if (r.status < 200 || r.status >= 300) throw new Error('HTTP ' + r.status);
        let blob = r.blob;
        if (!/^image\//.test(blob.type)) blob = new Blob([blob], { type: 'image/jpeg' });
        if (blob.size < 1500) throw new Error('gambar terlalu kecil');
        return await Store.compressImage(blob, 1280, 0.82);
      } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error('gagal mengunduh gambar');
  }

  // ---------- tampilan (overlay sendiri, agar form Stok yang sedang terbuka tidak tertutup) ----------
  let wrap = null;
  function close() { if (!wrap) return false; wrap.remove(); wrap = null; if (!document.querySelector('.sheet-wrap')) document.body.classList.remove('noscroll'); return true; }
  App.onBack(close);

  /** opts: { nama, onPick(dataUrl) } */
  function open(opts) {
    close();
    const q0 = cleanQuery(opts.nama);
    if (!q0) { toast('Isi nama laptop dulu'); return; }
    const ready = Config.ready();
    wrap = document.createElement('div');
    wrap.className = 'sheet-wrap isr-wrap';
    wrap.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="Cari Foto Produk"><div class="sheet-head"><b>🔎 Cari Foto Produk</b><button type="button" class="sheet-x" aria-label="Tutup">✕</button></div>
      <div class="sheet-body form">
        <label>Kata kunci</label>
        <div class="isr-q"><input id="isrQ" type="text" value="${esc(q0)}"><button type="button" class="btn navy small" id="isrGo">Cari</button></div>
        <p class="hint">Pilih 1 foto yang paling mirip. Foto disimpan sebagai <b>foto referensi</b> (dikompres WebP, tersimpan offline). Ganti dengan foto unit asli bila sudah ada.</p>
        <div id="isrMsg" class="isr-msg"></div>
        <div id="isrList" class="isr-list"></div>
        <div id="isrFb" class="isr-fb" ${ready ? 'hidden' : ''}>
          <p class="hint">${ready ? '' : 'API pencarian gambar belum diatur di tab <b>Opsi</b>. '}Cari gambar di browser, simpan ke galeri, lalu unggah di sini.</p>
          <div class="action-row">
            <button type="button" class="btn ghost" id="isrWeb">🌐 Buka Pencarian Gambar</button>
            <label class="btn navy file-btn">🖼 Unggah dari Galeri<input type="file" accept="image/*" id="isrFile" hidden></label>
          </div>
        </div>
      </div></div>`;
    document.body.appendChild(wrap);
    document.body.classList.add('noscroll');
    const $ = (s) => wrap.querySelector(s);
    $('.sheet-x').addEventListener('click', close);
    wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
    if (App.tarikTutup) App.tarikTutup(wrap, close);
    const msg = (t, bad) => { $('#isrMsg').textContent = t || ''; $('#isrMsg').classList.toggle('bad', !!bad); };
    const showFb = () => { $('#isrFb').hidden = false; };
    const pick = async (dataUrl) => { close(); await opts.onPick(dataUrl); };

    $('#isrWeb').addEventListener('click', () => {
      const url = 'https://www.google.com/search?tbm=isch&q=' + encodeURIComponent($('#isrQ').value.trim() || q0);
      if (App.isApp) window.AndroidBridge.openUrl(url); else window.open(url, '_blank', 'noopener');
    });
    $('#isrFile').addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0]; e.target.value = '';
      if (!f) return;
      try { App.loading(true, 'Mengompres foto...'); const d = await Store.compressImage(f, 1280, 0.82); App.loading(false); await pick(d); }
      catch (err) { App.loading(false); msg('Gagal membaca foto: ' + err.message, true); }
    });
    async function run() {
      const q = $('#isrQ').value.trim();
      if (!q) return;
      if (!Config.ready()) { showFb(); return; }
      msg('Mencari foto...'); $('#isrList').innerHTML = '';
      let list;
      try { list = await search(q); }
      catch (e) { msg('Gagal mencari: ' + e.message + (e.cors ? '. Gunakan cadangan di bawah.' : ''), true); showFb(); return; }
      if (!wrap) return;
      if (list.length < 1) { msg('Tidak ada foto ditemukan. Ubah kata kunci atau gunakan cadangan.', true); showFb(); return; }
      msg(`${list.length} kandidat • ketuk untuk memilih`);
      $('#isrList').innerHTML = list.map((c, i) => `<button type="button" class="isr-c" data-i="${i}"><img src="${esc(c.thumb)}" alt="" loading="lazy" referrerpolicy="no-referrer"><span>${esc(c.title || 'Kandidat ' + (i + 1))}</span></button>`).join('');
      $('#isrList').querySelectorAll('img').forEach((im) => im.addEventListener('error', () => { im.closest('.isr-c').classList.add('noimg'); }));
      $('#isrList').onclick = async (e) => {
        const b = e.target.closest('.isr-c'); if (!b) return;
        App.loading(true, 'Mengunduh & mengompres foto...');
        try { const d = await download(list[+b.dataset.i]); App.loading(false); await pick(d); }
        catch (err) {
          App.loading(false);
          msg('Foto ini tidak bisa diunduh (' + err.message + (App.isApp ? '' : ', kemungkinan diblokir CORS') + '). Pilih kandidat lain atau pakai cadangan.', true);
          showFb();
        }
      };
    }
    $('#isrGo').addEventListener('click', run);
    $('#isrQ').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
    if (ready) run();
  }

  App.ImgSearch = { open, cleanQuery, Config, PROVIDERS, extract };
})();
