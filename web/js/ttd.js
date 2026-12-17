/* Tanda tangan pemilik toko di kolom "Hormat Kami" nota.
 * Digambar sendiri pakai jari di layar, atau dari foto tanda tangan di kertas
 * (latar terang dibuang otomatis). Disimpan sekali di lb_ttd (ikut backup). */
(function () {
  'use strict';
  const KEY = 'lb_ttd';
  const TINTA = '#13235E';
  const get = () => Store.LS.get(KEY, null);
  const aktif = () => { const t = get(); return t && t.img && t.on !== false ? t.img : ''; };
  const kabari = () => document.dispatchEvent(new CustomEvent('lb-ttd'));

  /** <img> buat ditaruh di ruang tanda tangan nota, atau '' */
  const html = () => { const s = aktif(); return s ? `<img class="ttd" src="${s}" alt="Tanda tangan">` : ''; };

  /** potong ke area bertinta + sedikit jarak; null kalau kosong */
  function potong(cv) {
    const ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
    let d; try { d = ctx.getImageData(0, 0, W, H).data; } catch (e) { return null; }
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (d[(y * W + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 < 0) return null;
    const p = 6; x0 = Math.max(0, x0 - p); y0 = Math.max(0, y0 - p); x1 = Math.min(W - 1, x1 + p); y1 = Math.min(H - 1, y1 + p);
    const w = x1 - x0 + 1, h = y1 - y0 + 1, k = Math.min(1, 600 / w, 240 / h);
    const out = document.createElement('canvas');
    out.width = Math.max(1, Math.round(w * k)); out.height = Math.max(1, Math.round(h * k));
    out.getContext('2d').drawImage(cv, x0, y0, w, h, 0, 0, out.width, out.height);
    return out.toDataURL('image/png');
  }

  /** foto tanda tangan di kertas → tinta saja, latar transparan */
  function dariFoto(img, cv) {
    const ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
    const k = Math.min(W / img.width, H / img.height);
    const w = img.width * k, h = img.height * k;
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
    const id = ctx.getImageData(0, 0, W, H), d = id.data;
    // ambang terang: rata-rata kecerahan dikurangi sedikit (kertas = mayoritas piksel)
    let sum = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3]) { sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; n++; }
    const batas = n ? Math.min(200, (sum / n) * 0.72) : 140;
    for (let i = 0; i < d.length; i += 4) {
      const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      if (!d[i + 3] || l > batas) { d[i + 3] = 0; continue; }
      d[i] = 0x13; d[i + 1] = 0x23; d[i + 2] = 0x5E; d[i + 3] = Math.round(255 * Math.min(1, (batas - l) / 40 + 0.35));
    }
    ctx.putImageData(id, 0, 0);
  }

  function buka() {
    const t = get();
    App.sheet('Tanda tangan di nota', `
      <p class="hint">Tanda tangan lu muncul di kolom <b>Hormat Kami</b> di nota (gambar &amp; PDF). Cukup sekali, nanti ikut tersimpan di backup.</p>
      ${t && t.img ? `<div class="ttd-skrg"><span class="muted">Sekarang:</span><img src="${t.img}" alt="Tanda tangan sekarang"></div>` : ''}
      <label>Tanda tangan di kotak ini pakai jari</label>
      <div class="ttd-pad no-tarik"><canvas id="ttdCv" class="no-tarik" width="900" height="360"></canvas><span class="ttd-garis"></span></div>
      <div class="action-row" style="margin-top:8px">
        <button type="button" class="btn ghost small" id="ttdUlang">↺ Ulang</button>
        <label class="btn ghost small file-btn" style="text-align:center">📷 Pakai foto<input type="file" id="ttdFoto" accept="image/*" hidden></label>
      </div>
      <label class="check"><input type="checkbox" id="ttdOn" ${!t || t.on !== false ? 'checked' : ''}> Tampilkan di nota</label>
      <div class="action-row" style="margin-top:10px">
        ${t && t.img ? '<button type="button" class="btn ghost" id="ttdHapus" style="color:var(--red)">Hapus</button>' : ''}
        <button type="button" class="btn navy" id="ttdOk">Simpan</button>
      </div>`, (root, close) => {
      const cv = root.querySelector('#ttdCv'), ctx = cv.getContext('2d');
      let ada = false, coret = false, lx = 0, ly = 0;
      const titik = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * (cv.width / (r.width || cv.width)), (e.clientY - r.top) * (cv.height / (r.height || cv.height))]; };
      const pena = () => { ctx.strokeStyle = TINTA; ctx.fillStyle = TINTA; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; };
      cv.addEventListener('pointerdown', (e) => {
        e.preventDefault(); coret = true; ada = true;
        try { cv.setPointerCapture(e.pointerId); } catch (x) { /* abaikan */ }
        [lx, ly] = titik(e); pena(); ctx.beginPath(); ctx.arc(lx, ly, 3.5, 0, Math.PI * 2); ctx.fill();
      });
      cv.addEventListener('pointermove', (e) => {
        if (!coret) return; e.preventDefault();
        const [x, y] = titik(e); pena();
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(x, y); ctx.stroke(); lx = x; ly = y;
      });
      const stop = () => { coret = false; };
      cv.addEventListener('pointerup', stop); cv.addEventListener('pointercancel', stop); cv.addEventListener('pointerleave', stop);
      root.querySelector('#ttdUlang').addEventListener('click', () => { ctx.clearRect(0, 0, cv.width, cv.height); ada = false; });
      root.querySelector('#ttdFoto').addEventListener('change', (e) => {
        const f = e.target.files && e.target.files[0]; if (!f) return;
        const url = URL.createObjectURL(f), img = new Image();
        img.onload = () => { try { dariFoto(img, cv); ada = true; App.toast('Latar foto dibuang. Cek dulu, lalu Simpan'); } catch (x) { App.toast('Foto gak bisa dibaca'); } URL.revokeObjectURL(url); };
        img.onerror = () => { App.toast('Foto gak bisa dibaca'); URL.revokeObjectURL(url); };
        img.src = url; e.target.value = '';
      });
      const hapus = root.querySelector('#ttdHapus');
      if (hapus) hapus.addEventListener('click', () => {
        if (!confirm('Hapus tanda tangan dari nota?')) return;
        Store.LS.del(KEY);
        kabari(); close(); App.toast('Tanda tangan dihapus');
      });
      root.querySelector('#ttdOk').addEventListener('click', () => {
        const on = root.querySelector('#ttdOn').checked;
        let img = t && t.img ? t.img : '';
        if (ada) { const p = potong(cv); if (!p) { App.toast('Kotaknya masih kosong'); return; } img = p; }
        if (!img) { App.toast('Tanda tangan dulu di kotak, atau pakai foto'); return; }
        Store.LS.set(KEY, { img, on, at: new Date().toISOString() });
        kabari(); close();
        App.toast(on ? 'Tanda tangan dipasang di nota' : 'Tanda tangan disimpan, tapi gak ditampilkan');
      });
    });
  }

  App.Ttd = { html, buka, aktif, KEY, dariFoto, potong };
})();
