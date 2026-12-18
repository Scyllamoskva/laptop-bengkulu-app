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
  function potong(cv, mw, mh) {
    const ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
    let d; try { d = ctx.getImageData(0, 0, W, H).data; } catch (e) { return null; }
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (d[(y * W + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 < 0) return null;
    const p = 6; x0 = Math.max(0, x0 - p); y0 = Math.max(0, y0 - p); x1 = Math.min(W - 1, x1 + p); y1 = Math.min(H - 1, y1 + p);
    const w = x1 - x0 + 1, h = y1 - y0 + 1, k = Math.min(1, (mw || 600) / w, (mh || 240) / h);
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

  /** kanvas jadi tempat coret pakai jari/stylus; balikin { ulang, ada } */
  function pasangPad(cv, tinta) {
    const ctx = cv.getContext('2d');
    let coret = false, ada = false, lx = 0, ly = 0;
    const titik = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * (cv.width / (r.width || cv.width)), (e.clientY - r.top) * (cv.height / (r.height || cv.height))]; };
    const pena = () => { ctx.strokeStyle = tinta; ctx.fillStyle = tinta; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; };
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
    return { ulang() { ctx.clearRect(0, 0, cv.width, cv.height); ada = false; }, ada: () => ada };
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
      const pd = pasangPad(cv, TINTA);
      let ada = false;
      cv.addEventListener('pointerdown', () => { ada = true; });
      root.querySelector('#ttdUlang').addEventListener('click', () => { pd.ulang(); ada = false; });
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

  App.Ttd = { html, buka, aktif, KEY, dariFoto, potong, pasangPad };

  // ---------- Tanda tangan pembeli / pelanggan: per nota, digambar langsung di HP toko ----------
  // Disimpan di nota itu sendiri (n.ttdPembeli), bukan di pengaturan. Tidak pernah ikut ke katalog/link status.
  const TINTA_PB = '#1F2937';
  const PNG_OK = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/;
  const pbValid = (s) => typeof s === 'string' && s.length < 400000 && PNG_OK.test(s);
  /** <img> tanda tangan pembeli buat kolom kiri nota, atau '' */
  const pbHtml = (s) => (pbValid(s) ? `<img class="ttd ttd-pb" src="${s}" alt="Tanda tangan">` : '');
  /** buka kotak tanda tangan. siapa: 'Pembeli' | 'Pelanggan'. cb(dataURL | '') dipanggil saat Simpan/Hapus */
  function mintaPembeli(siapa, sekarang, cb) {
    const ada0 = pbValid(sekarang);
    App.sheet(`Tanda tangan ${siapa.toLowerCase()}`, `
      <p class="hint">Kasih HP-nya ke ${siapa.toLowerCase()}, minta tanda tangan di kotak pakai jari. Tanda tangan ini cuma buat nota ini.</p>
      ${ada0 ? `<div class="ttd-skrg"><span class="muted">Sekarang:</span><img src="${sekarang}" alt="Tanda tangan sekarang"></div>` : ''}
      <div class="ttd-pad no-tarik"><canvas id="pbCv" class="no-tarik" width="900" height="360"></canvas><span class="ttd-garis"></span></div>
      <div class="action-row" style="margin-top:8px">
        <button type="button" class="btn ghost small" id="pbUlang">↺ Ulang</button>
        ${ada0 ? '<button type="button" class="btn ghost small" id="pbHapus" style="color:var(--red)">Hapus</button>' : ''}
      </div>
      <div class="action-row" style="margin-top:10px">
        <button type="button" class="btn navy" id="pbOk">Simpan</button>
      </div>`, (root, close) => {
      const cv = root.querySelector('#pbCv');
      const pd = pasangPad(cv, TINTA_PB);
      root.querySelector('#pbUlang').addEventListener('click', () => pd.ulang());
      const hapus = root.querySelector('#pbHapus');
      if (hapus) hapus.addEventListener('click', () => {
        if (!confirm(`Hapus tanda tangan ${siapa.toLowerCase()} dari nota ini?`)) return;
        cb(''); close(); App.toast('Tanda tangan dihapus');
      });
      root.querySelector('#pbOk').addEventListener('click', () => {
        if (!pd.ada()) { if (ada0) { close(); return; } App.toast('Kotaknya masih kosong'); return; }
        const p = potong(cv, 480, 190);
        if (!p) { App.toast('Kotaknya masih kosong'); return; }
        cb(p); close(); App.toast(`Tanda tangan ${siapa.toLowerCase()} masuk nota`);
      });
    });
  }
  App.TtdPembeli = { html: pbHtml, valid: pbValid, minta: mintaPembeli };

  // ---------- Cap toko: logo LB dibuat seperti bekas stempel tinta (bukan logo ditempel) ----------
  // Digambar sekali ke kanvas: lingkaran ganda + tulisan melingkar + logo LB, semua pakai warna logo (biru & pink),
  // lalu diberi tekstur (tinta tidak rata, bintik kosong) dan dimiringkan. Hasilnya PNG transparan,
  // jadi ikut sama persis di Gambar Nota & PDF. Teksturnya pakai angka acak bertetap (seed),
  // jadi bentuk cap selalu sama di setiap nota.
  const CAP_KEY = 'lb_cap';
  const CAP_BIRU = 'rgb(36,140,180)', CAP_PINK = 'rgb(218,81,103)'; // warna logo LB
  let capUrl = '', capJanji = null;
  const capAktif = () => { const c = Store.LS.get(CAP_KEY, null); return !c || c.on !== false; };
  const capSet = (on) => { Store.LS.set(CAP_KEY, { on: !!on }); kabari(); };
  function acak(seed) {
    return () => { seed = (seed + 0x6D2B79F5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  }
  /** noise halus: kisi nilai acak ukuran sel `sel` px, diinterpolasi */
  function noise(W, H, sel, rnd) {
    const gw = Math.ceil(W / sel) + 2, gh = Math.ceil(H / sel) + 2, g = new Float32Array(gw * gh);
    for (let i = 0; i < g.length; i++) g[i] = rnd();
    const sm = (v) => v * v * (3 - 2 * v);
    return (x, y) => {
      const fx = x / sel, fy = y / sel, ix = fx | 0, iy = fy | 0, tx = sm(fx - ix), ty = sm(fy - iy);
      const a = g[iy * gw + ix], b = g[iy * gw + ix + 1], c = g[(iy + 1) * gw + ix], d = g[(iy + 1) * gw + ix + 1];
      return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
    };
  }
  function tulisMelingkar(g, teks, cx, cy, r, tengah, atas) {
    const lebar = [...teks].map((ch) => g.measureText(ch).width + 2);
    const total = lebar.reduce((s, w) => s + w, 0);
    let sudut = tengah - (atas ? 1 : -1) * (total / r) / 2;
    [...teks].forEach((ch, i) => {
      const w = lebar[i], a = sudut + (atas ? 1 : -1) * (w / r) / 2;
      g.save(); g.translate(cx + r * Math.cos(a), cy + r * Math.sin(a));
      g.rotate(a + (atas ? Math.PI / 2 : -Math.PI / 2));
      g.fillText(ch, 0, 0); g.restore();
      sudut += (atas ? 1 : -1) * (w / r);
    });
  }
  function bikinCap(logo) {
    const S = 440, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'), cx = S / 2, cy = S / 2, R = S / 2 - 16;
    const warna = (w) => { g.strokeStyle = w; g.fillStyle = w; };
    warna(CAP_BIRU); g.lineWidth = 10; g.beginPath(); g.arc(cx, cy, R - 5, 0, Math.PI * 2); g.stroke();
    warna(CAP_PINK); g.lineWidth = 3.5; g.beginPath(); g.arc(cx, cy, R - 20, 0, Math.PI * 2); g.stroke();
    warna(CAP_BIRU); g.lineWidth = 3.5; g.beginPath(); g.arc(cx, cy, R - 82, 0, Math.PI * 2); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = "800 37px 'Barlow', Arial, sans-serif";
    tulisMelingkar(g, 'LAPTOP BENGKULU', cx, cy, R - 51, -Math.PI / 2, true);
    warna(CAP_PINK); g.font = "700 27px 'Barlow', Arial, sans-serif";
    tulisMelingkar(g, 'JUAL • SERVIS • CCTV', cx, cy, R - 51, Math.PI / 2, false);
    g.font = "700 30px Arial, sans-serif";
    [Math.PI, 0].forEach((a) => g.fillText('★', cx + (R - 51) * Math.cos(a), cy + (R - 51) * Math.sin(a) + 2));
    if (logo) {
      const ri = R - 96, lw = ri * 1.52, lh = lw * (logo.height / logo.width);
      g.drawImage(logo, cx - lw / 2, cy - lh / 2 + 2, lw, lh); // warna asli logo
    }
    // tekstur tinta: tekanan tidak rata, bercak tipis, bintik kosong
    const rnd = acak(215), tekan = noise(S, S, 120, rnd), bercak = noise(S, S, 16, rnd), pasir = noise(S, S, 3, rnd);
    const id = g.getImageData(0, 0, S, S), d = id.data;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4; if (!d[i + 3]) continue;
      let k = 0.76 + 0.24 * tekan(x, y);            // tekanan cap
      k *= 0.86 + 0.14 * (1 - (x + y) / (2 * S));    // sisi kanan bawah lebih tipis
      const b = bercak(x, y); if (b < 0.3) k *= 0.35 + b * 1.6;
      const p = pasir(x, y); if (p < 0.17) k *= p * 2.6;
      d[i + 3] = Math.round(d[i + 3] * Math.max(0, Math.min(1, k)) * 0.94);
    }
    g.putImageData(id, 0, 0);
    // miring sedikit seperti dicap tangan
    const o = document.createElement('canvas'); o.width = o.height = S;
    const og = o.getContext('2d'); og.translate(S / 2, S / 2); og.rotate(-11 * Math.PI / 180); og.drawImage(c, -S / 2, -S / 2);
    return o.toDataURL('image/png');
  }
  function capSiap() {
    if (capUrl) return Promise.resolve(capUrl);
    if (!capJanji) {
      capJanji = new Promise((ok) => {
        const img = new Image();
        const jadi = (lg) => {
          const go = () => { try { capUrl = bikinCap(lg); } catch (e) { capUrl = ''; } ok(capUrl); if (capUrl) kabari(); };
          // tunggu font Barlow supaya tulisan melingkar rapi
          if (document.fonts && document.fonts.load) document.fonts.load("800 37px 'Barlow'").then(go, go); else go();
        };
        img.onload = () => jadi(img); img.onerror = () => jadi(null);
        img.src = 'img/logo-lb.png';
      });
    }
    return capJanji;
  }
  const capHtml = () => (capAktif() && capUrl ? `<img class="cap-lb" src="${capUrl}" alt="Cap Laptop Bengkulu">` : '');
  App.Cap = { html: capHtml, aktif: capAktif, set: capSet, siap: capSiap, KEY: CAP_KEY };
  capSiap();
})();
