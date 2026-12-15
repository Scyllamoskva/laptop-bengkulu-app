/* Stok titipan di toko bos: label lokasi stok, tanggal terakhir dicek, pengingat sebelum posting / kirim penawaran,
 * dan "Cek ke Bos" (kirim daftar unit lewat WA, lalu tandai yang sudah laku sekaligus).
 *  - it.lokasi = 'bos' → barang ada di toko bos; kosong = stok sendiri
 *  - it.cekAt  = waktu terakhir dipastikan masih ada (data lama: memakai waktu barang dibuat) */
(function () {
  const { esc, toast } = App;
  const DAY = 864e5;
  const K = { hari: 'dev_cek_hari', wa: 'dev_bos_wa', lokBaru: 'dev_lokasi_baru', last: 'dev_cek_terakhir' };
  const HARI_OPT = [1, 2, 3, 5, 7];

  const diBos = (it) => !!it && it.lokasi === 'bos';
  const batasHari = () => { const n = Number(Store.LS.get(K.hari, 3)); return HARI_OPT.includes(n) ? n : 3; };
  const cekAt = (it) => it.cekAt || it.created || Date.now();
  /** jumlah hari kalender sejak terakhir dicek (0 = hari ini) */
  const hariCek = (it) => { const a = new Date(cekAt(it)), b = new Date(); a.setHours(0, 0, 0, 0); b.setHours(0, 0, 0, 0); return Math.max(0, Math.round((b - a) / DAY)); };
  const labelCek = (it) => { const n = hariCek(it); return n === 0 ? 'hari ini' : n === 1 ? 'kemarin' : `${n} hari lalu`; };
  /** barang toko bos yang masih tersedia tapi sudah lama tidak dicek */
  const perluCek = (it) => diBos(it) && App.tersedia(it) && hariCek(it) >= batasHari();
  const nama = (it) => [it.nama, it.kondisi].filter(Boolean).join(' ');

  /** keterangan kecil di kartu stok ('' untuk stok sendiri / sudah laku) */
  function tag(it) {
    if (!diBos(it) || !App.tersedia(it)) return '';
    const atas = Number(it.hargaBos) > 0 && Number(it.harga) > Number(it.hargaBos);
    return `<span class="lok ${perluCek(it) ? 'basi' : ''}">🏪 Toko Bos • dicek ${labelCek(it)}${perluCek(it) ? ' • perlu cek' : ''}</span>${atas ? '<span class="lok atas owner-only">Harga lu di atas toko bos</span>' : ''}`;
  }

  function tandaiDicek(ids) {
    const now = Date.now(); let n = 0;
    ids.forEach((id) => { const it = App.Stok.get(id); if (!it) return; it.cekAt = now; App.Stok.upsert(it); n++; });
    if (n) document.dispatchEvent(new CustomEvent('stokchange'));
    return n;
  }

  const bosTersedia = () => App.Stok.all().filter((it) => diBos(it) && App.tersedia(it))
    .sort((a, b) => App.kat(a).localeCompare(App.kat(b)) || String(a.nama).localeCompare(String(b.nama), 'id'));

  function pesanWA(items) {
    const L = ['Bos, mau cek stok ya 🙏 Unit ini masih ada atau udah laku?', ''];
    items.forEach((it, i) => {
      const k = App.kat(it);
      L.push(`${i + 1}. ${nama(it)}${k !== 'laptop' ? ` • stok ${Number(it.qty) || 0}` : ''}`);
      // spek & harga dari bos di baris kedua, supaya unit setipe yang beda spek bisa dibedakan
      const det = [App.spekPendek(it), Number(it.hargaModal) > 0 ? App.rp(it.hargaModal) : '', it.sn ? 'SN ' + it.sn : ''].filter(Boolean).join(' • ');
      if (det) L.push(`    ${det}`);
    });
    L.push('', 'Cukup balas nomor yang udah laku. Makasih Bos!');
    return L.join('\n');
  }

  // ---------- lembar Cek ke Bos ----------
  function sheet(ids) {
    const semua = bosTersedia();
    const perlu = semua.filter(perluCek);
    const last = Store.LS.get(K.last, null);
    const lastIds = last && Date.now() - last.at < 3 * DAY ? last.ids.filter((id) => { const it = App.Stok.get(id); return it && App.tersedia(it); }) : [];
    let pilih = ids && ids.length ? 'custom' : lastIds.length ? 'last' : perlu.length ? 'perlu' : 'semua';
    const listOf = () => (pilih === 'custom' ? ids : pilih === 'last' ? lastIds : (pilih === 'perlu' ? perlu : semua).map((x) => x.id))
      .map((id) => App.Stok.get(id)).filter(Boolean);
    const jam = last ? new Date(last.at).toLocaleString('id-ID', { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : '';

    App.sheet('Cek Stok ke Toko Bos', `${App.Brosur && !App.modePosting() ? '<div class="br-entry"><span>Bos kirim brosur terbaru?</span><button type="button" class="btn green small" id="cbBrosur">📑 Cocokkan Brosur</button></div>' : ''}` + (semua.length ? `
      <p class="hint"><b>${semua.length}</b> barang tersedia di toko bos${perlu.length ? ` • <b>${perlu.length}</b> belum dicek lebih dari ${batasHari()} hari` : ' • semua masih baru dicek'}.</p>
      <div class="chips" id="cbPilih">
        ${ids && ids.length ? `<button type="button" class="chip-btn" data-p="custom">Yang mau dikirim (${ids.length})</button>` : ''}
        ${lastIds.length ? `<button type="button" class="chip-btn" data-p="last">Daftar terakhir (${lastIds.length})</button>` : ''}
        <button type="button" class="chip-btn" data-p="perlu">Perlu dicek (${perlu.length})</button>
        <button type="button" class="chip-btn" data-p="semua">Semua di toko bos (${semua.length})</button>
      </div>
      <div class="grid2 mt">
        <div><label>No. WA Bos</label><input id="cbWa" type="tel" placeholder="08xx (opsional)" value="${esc(Store.LS.get(K.wa, ''))}"></div>
        <div><label>Ingatkan cek setelah</label><select id="cbHari">${HARI_OPT.map((n) => `<option value="${n}">${n} hari</option>`).join('')}</select></div>
      </div>
      <div class="action-row mt"><button type="button" class="btn green" id="cbKirim">📤 Kirim Daftar ke Bos (WA)</button></div>
      <h3 class="mt">Hasil cek</h3>
      <p class="hint" id="cbInfo"></p>
      <label>Nomor yang udah laku <small class="muted">(dari balasan bos, mis. 2, 5)</small></label>
      <input id="cbNo" type="text" inputmode="numeric" placeholder="kosongkan kalau semua masih ada">
      <div class="cb-list" id="cbList"></div>
      <div class="action-row mt"><button type="button" class="btn navy" id="cbSimpan">💾 Simpan Hasil Cek</button></div>`
      : `<p class="hint">Belum ada barang yang ditandai <b>Toko Bos</b>.</p>
      <p class="hint">Tandai lewat <b>Edit</b> barang (Lokasi Stok), atau sekaligus lewat <b>Pilih</b> → <b>Ubah</b> di tab Stok.</p>`),
    (root, close) => {
      const bb = root.querySelector('#cbBrosur'); if (bb) bb.addEventListener('click', () => App.Brosur.buka());
      if (!semua.length) return;
      const q = (s) => root.querySelector(s);
      q('#cbHari').value = String(batasHari());
      q('#cbHari').addEventListener('change', (e) => { Store.LS.set(K.hari, Number(e.target.value)); document.dispatchEvent(new CustomEvent('stokchange')); });
      q('#cbWa').addEventListener('change', (e) => Store.LS.set(K.wa, e.target.value.trim()));
      let items = [];
      const laku = new Set();
      const draw = () => {
        items = listOf();
        root.querySelectorAll('#cbPilih .chip-btn').forEach((b) => b.classList.toggle('active', b.dataset.p === pilih));
        q('#cbInfo').textContent = pilih === 'last' ? `Daftar yang dikirim ${jam}. Centang yang udah laku, sisanya dicatat masih ada.` : 'Centang yang udah laku, sisanya dicatat masih ada hari ini.';
        q('#cbList').innerHTML = items.length ? items.map((it, i) => {
          const k = App.kat(it);
          return `<div class="cb-row ${laku.has(it.id) ? 'on' : ''}" data-id="${it.id}"><span class="cb-n">${i + 1}.</span>
            <span class="cb-nm">${esc(nama(it))}<small>${[App.spekPendek(it), it.sn ? 'SN ' + it.sn : ''].filter(Boolean).map(esc).join(' • ')}${App.spekPendek(it) || it.sn ? ' • ' : ''}dicek ${labelCek(it)}</small></span>
            ${k === 'laptop' ? `<label class="check"><input type="checkbox" data-laku ${laku.has(it.id) ? 'checked' : ''}> Laku</label>`
              : `<label class="cb-qty">Sisa <input type="number" min="0" data-sisa value="${Number(it.qty) || 0}"></label>`}</div>`;
        }).join('') : '<p class="hint">Tidak ada barang di daftar ini.</p>';
        q('#cbKirim').disabled = q('#cbSimpan').disabled = !items.length;
      };
      root.querySelector('#cbPilih').addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (!b) return; pilih = b.dataset.p; laku.clear(); q('#cbNo').value = ''; draw(); });
      q('#cbList').addEventListener('change', (e) => {
        if (!e.target.matches('[data-laku]')) return;
        const id = e.target.closest('[data-id]').dataset.id;
        if (e.target.checked) laku.add(id); else laku.delete(id);
        e.target.closest('.cb-row').classList.toggle('on', e.target.checked);
      });
      q('#cbNo').addEventListener('input', (e) => {
        const nos = (e.target.value.match(/\d+/g) || []).map(Number);
        laku.clear();
        nos.forEach((n) => { const it = items[n - 1]; if (it && App.kat(it) === 'laptop') laku.add(it.id); });
        draw();
      });
      q('#cbKirim').addEventListener('click', () => {
        if (!items.length) return;
        Store.LS.set(K.wa, q('#cbWa').value.trim());
        Store.LS.set(K.last, { at: Date.now(), ids: items.map((x) => x.id) });
        App.openWA(pesanWA(items), q('#cbWa').value.trim());
        toast('Setelah bos bales, buka lagi Cek ke Bos buat simpan hasilnya');
      });
      q('#cbSimpan').addEventListener('click', () => {
        const now = Date.now(); let nLaku = 0, nAda = 0;
        items.forEach((it0) => {
          const it = App.Stok.get(it0.id); if (!it) return;
          if (App.kat(it) === 'laptop') {
            if (laku.has(it.id)) { it.status = 'terjual'; it.lakuDi = 'bos'; nLaku++; } else nAda++; // laku di toko bos: bukan penjualan sendiri
          } else {
            const inp = q(`.cb-row[data-id="${it.id}"] [data-sisa]`);
            const sisa = Math.max(0, parseInt(inp && inp.value, 10) || 0);
            if (sisa < (Number(it.qty) || 0)) nLaku++; else nAda++;
            it.qty = sisa;
          }
          it.cekAt = now;
          App.Stok.upsert(it);
        });
        if (pilih === 'last') Store.LS.set(K.last, null);
        close();
        document.dispatchEvent(new CustomEvent('stokchange'));
        toast(`${nLaku ? nLaku + ' ditandai laku • ' : ''}${nAda} dicatat masih ada hari ini`);
      });
      draw();
    });
  }

  /** dipanggil sebelum posting / kirim penawaran: true = lanjut. Mengingatkan bila ada barang toko bos yang lama tidak dicek. */
  function pastikan(ids) {
    const basi = (ids || []).map((id) => App.Stok.get(id)).filter((it) => it && perluCek(it));
    if (!basi.length) return Promise.resolve(true);
    return new Promise((resolve) => {
      let done = false;
      const fin = (v) => { if (done) return; done = true; obs.disconnect(); resolve(v); };
      App.sheet('Cek ke Bos dulu?', `
        <p class="hint">${basi.length === 1 ? 'Barang ini ada di toko bos dan' : `${basi.length} barang ini ada di toko bos dan`} belum dicek lebih dari ${batasHari()} hari. Bisa jadi udah laku.</p>
        <div class="cb-list">${basi.map((it) => `<div class="cb-row"><span class="cb-nm">${esc(nama(it))}<small>dicek ${labelCek(it)}</small></span></div>`).join('')}</div>
        <div class="action-row mt">
          <button type="button" class="btn navy" id="pkAda">✓ Masih ada, lanjut</button>
          <button type="button" class="btn green" id="pkTanya">Tanya Bos dulu</button>
        </div>
        <div class="action-row"><button type="button" class="btn ghost small" id="pkLanjut">Lanjut tanpa cek</button></div>`, (root) => {
        root.querySelector('#pkAda').addEventListener('click', () => { fin(true); tandaiDicek(basi.map((x) => x.id)); App.closeSheet(); });
        root.querySelector('#pkLanjut').addEventListener('click', () => { fin(true); App.closeSheet(); });
        root.querySelector('#pkTanya').addEventListener('click', () => { fin(false); sheet(basi.map((x) => x.id)); });
      });
      const wrap = document.querySelector('.sheet-wrap');
      const obs = new MutationObserver(() => { if (!wrap.isConnected) fin(false); });
      obs.observe(document.body, { childList: true });
    });
  }

  App.StokBos = {
    diBos, perluCek, hariCek, labelCek, tag, tandaiDicek, sheet, pastikan, batasHari,
    /** pilihan lokasi terakhir di form tambah barang (per perangkat) */
    get lokasiBaru() { return Store.LS.get(K.lokBaru, 'bos') === 'bos' ? 'bos' : ''; },
    set lokasiBaru(v) { Store.LS.set(K.lokBaru, v === 'bos' ? 'bos' : 'sendiri'); },
  };
})();
