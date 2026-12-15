/* Cari Semua: satu kolom cari untuk Stok, Riwayat Nota/Servis, Database CCTV & Riwayat RAB. Tombol kaca pembesar di bar atas. */
(function () {
  const { $, esc, rp, num } = App;
  const MAKS = 6; // hasil per kelompok

  const tb = $('.topbar');
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'tb-cari'; btn.id = 'tbCari'; btn.setAttribute('aria-label', 'Cari di semua data');
  btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
  tb.insertBefore(btn, $('#themeSwitch'));

  const kata = (q) => q.toLowerCase().split(/\s+/).filter(Boolean);
  const cocok = (teks, ks) => { const t = teks.toLowerCase(); return ks.every((k) => t.includes(k) || (/^\d{6,}$/.test(k) && t.includes(App.waNumber(k)))); };
  const tgl = (t) => (t ? new Date(t).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

  function kumpulkan(q) {
    const ks = kata(q); if (!ks.length) return [];
    const out = [];
    // Stok
    const stok = App.Stok.all().filter((it) => cocok([it.nama, it.sn, it.kode, it.deskripsi, it.catatan, it.sumber, it.status,
      ...(it.specs || []).map((s) => `${s.label || ''} ${s.value || ''}`)].join(' '), ks));
    out.push({ judul: 'Stok', jenis: 'stok', n: stok.length, rows: stok.slice(0, MAKS).map((it) => ({ id: it.id,
      t: it.nama || '(tanpa nama)', s: [App.KATEGORI[App.kat(it)], it.status === 'terjual' ? 'Terjual' : 'Ready', it.sn ? 'SN ' + it.sn : '', num(it.harga) ? rp(it.harga) : ''].filter(Boolean).join(' • ') })) });
    if (App.modePosting && App.modePosting()) return out.filter((g) => g.n); // Mode Posting: hanya Stok
    // Nota & Servis
    const hist = Store.LS.get('lb_nota_riwayat', []);
    const teksNota = App.NotaTab && App.NotaTab.teksCari;
    const nota = hist.filter((x) => cocok(teksNota ? teksNota(x) : JSON.stringify(x), ks));
    out.push({ judul: 'Nota & Servis', jenis: 'nota', n: nota.length, rows: nota.slice(0, MAKS).map((x) => ({ id: x.id,
      t: `${x.no || ''} • ${x.nama || 'tanpa nama'}`, s: [x.jenis === 'servis' ? 'Servis' + (x.unit ? ' ' + x.unit : '') : (x.items || []).map((i) => i.nama).join(', '), x.voidedAt ? 'VOID' : '', x.tanggal || tgl(x.saved)].filter(Boolean).join(' • ') })) });
    // Database CCTV
    const db = App.CctvDB ? App.CctvDB.all().filter((p) => cocok([p.merek, p.kode, p.tipe, p.nama].join(' '), ks)) : [];
    out.push({ judul: 'Database CCTV', jenis: 'cctv', n: db.length, rows: db.slice(0, MAKS).map((p) => ({ id: p.id,
      t: p.nama, s: [p.merek, p.tipe, num(p.jual) ? rp(p.jual) : ''].filter(Boolean).join(' • ') })) });
    // Riwayat RAB
    const rab = App.CctvTab ? App.CctvTab.riwayat().filter((x) => cocok(`${x.nama} ${x.wa} ${x.lokasi}`, ks)) : [];
    out.push({ judul: 'Riwayat RAB CCTV', jenis: 'rab', n: rab.length, rows: rab.slice(0, MAKS).map((x) => ({ id: x.rid,
      t: x.nama || 'Tanpa nama', s: [x.lokasi, rp(x.total), tgl(x.at)].filter(Boolean).join(' • ') })) });
    return out.filter((g) => g.n);
  }

  function buka(jenis, id) {
    if (jenis === 'stok') { App.show('stok'); App.StokTab && App.StokTab.buka(id); }
    else if (jenis === 'nota') App.NotaTab && App.NotaTab.bukaId(id);
    else if (jenis === 'cctv') App.CctvTab && App.CctvTab.produk(id);
    else if (jenis === 'rab') App.CctvTab && App.CctvTab.rab(id);
  }

  function sheet() {
    App.sheet('Cari Semua', '<div id="csHasil" class="cs-hasil"><p class="hint">Ketik nama barang, SN, nama atau nomor WA pembeli, no. nota, merek CCTV...</p></div>', (root, close) => {
      const inp = root.querySelector('#csQ');
      const hasil = root.querySelector('#csHasil');
      let t;
      const draw = () => {
        const q = inp.value.trim();
        if (q.length < 2) { hasil.innerHTML = '<p class="hint">Ketik nama barang, SN, nama atau nomor WA pembeli, no. nota, merek CCTV...</p>'; return; }
        const gs = kumpulkan(q);
        hasil.innerHTML = gs.length ? gs.map((g) => `<div class="cs-grup"><div class="cs-judul">${g.judul} <small>${g.n}${g.n > MAKS ? ` • ${MAKS} teratas` : ''}</small></div>
          ${g.rows.map((r) => `<button type="button" class="cs-it" data-j="${g.jenis}" data-id="${esc(r.id)}"><b>${esc(r.t)}</b><small>${esc(r.s)}</small></button>`).join('')}</div>`).join('')
          : `<p class="hint">Tidak ada yang cocok dengan "${esc(q)}".</p>`;
      };
      inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(draw, 120); });
      hasil.addEventListener('click', (e) => {
        const b = e.target.closest('.cs-it'); if (!b) return;
        close(); buka(b.dataset.j, b.dataset.id);
      });
      setTimeout(() => inp.focus(), 50);
    }, { cls: 'cs-sheet', top: '<div class="cari-in"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="csQ" type="search" placeholder="Cari di Stok, Nota, CCTV..." aria-label="Cari di semua data" autocomplete="off"></div>' });
  }
  btn.addEventListener('click', sheet);
  App.CariSemua = { buka: sheet, kumpulkan };

  // ---------- pintasan ikon aplikasi (tekan lama ikon: Nota Baru / Poster Baru / Scan Stok) ----------
  let tungguKunci = false;
  function pintasan() {
    const br = window.AndroidBridge;
    if (!br || typeof br.takeShortcut !== 'function') return;
    if (App.Auth && !App.Auth.unlocked) {
      if (!tungguKunci) { tungguKunci = true; document.addEventListener('unlocked', () => { tungguKunci = false; pintasan(); }, { once: true }); }
      return;
    }
    let ke = '';
    try { ke = br.takeShortcut() || ''; } catch (e) { ke = ''; }
    if (ke === 'nota' && App.modePosting && App.modePosting()) App.show('nota'); // ditolak dengan pesan
    else if (ke === 'nota' && App.NotaTab) App.NotaTab.baru();
    else if (ke === 'poster' && App.PosterTab) App.PosterTab.baru();
    else if (ke === 'stok' && App.StokTab) App.StokTab.scan();
  }
  window.__lbPintasan = pintasan;
  setTimeout(pintasan, 0);
})();
