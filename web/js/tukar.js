/* Taksiran Tukar Tambah (1.25.0)
 * Pembeli bawa laptop lama → cari unit mirip di stok lu (termasuk yang udah laku), ambil harga jualnya,
 * dikurangi persen (bawaan 20%, Aldi yang milih) → kisaran harga tukar. Harga yang disepakati jadi
 * baris "Tukar tambah" di nota (mengurangi total yang dibayar, bukan diskon), dan laptop lamanya bisa
 * langsung dimasukin ke Stok dengan modal = harga tukar. */
(function () {
  const { esc, num, rp } = App;
  const KEY = 'lb_tukar';
  const cfg = () => Object.assign({ persen: 20 }, Store.LS.get(KEY, {}) || {});
  const B = () => App.Brosur;
  const hargaUnit = (it) => Number(it.harga) || Number(it.hargaBos) || 0;
  const median = (a) => { const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); };
  const bulat = (v) => Math.floor(v / 50000) * 50000;

  /** input { nama, cpu, ram, ssd } → { cocok:[{it, harga, skor}], acuan, nilai, min, max, persen } */
  function taksir(inp, persen) {
    persen = persen == null ? cfg().persen : Number(persen);
    const cK = B() ? B().cpuKey(inp.cpu || inp.nama) : null;
    const ram = B() ? B().gbKey(inp.ram) : null;
    const mK = B() ? B().modelKey(inp.nama) : '';
    const brand = App.detectBrand(inp.nama);
    const pool = App.Stok.all().filter((it) => !it.deletedAt && App.kat(it) === 'laptop' && hargaUnit(it) > 0);
    const cocok = pool.map((it) => {
      let s = 0;
      const mk = B() ? B().modelKey(it.nama) : '';
      if (mK && mk) {
        if (mk === mK) s += 4;
        else { const a = mK.split(' '), b = mk.split(' '); const sama = a.filter((w) => b.includes(w)).length; if (sama >= 2) s += 2; }
      }
      const c = B() ? B().cpuKey(App.specVal(it, 'prosesor') || it.nama) : null;
      if (cK && cK.fam && c && c.fam === cK.fam) {
        s += 3;
        if (cK.gen && c.gen) s += cK.gen === c.gen ? 2 : Math.abs(cK.gen - c.gen) === 1 ? 1 : -1;
        if (cK.no && c.no === cK.no) s += 1;
      } else if (cK && cK.fam && c && c.fam) s -= 2;
      if (ram && B().gbKey(App.specVal(it, 'ram')) === ram) s += 1;
      if (brand !== App.BRAND_LAIN && App.brandOf(it) === brand) s += 0.5;
      return { it, harga: hargaUnit(it), skor: s };
    }).filter((o) => o.skor >= 3).sort((a, b) => b.skor - a.skor || (b.it.terjualAt || b.it.created || 0) - (a.it.terjualAt || a.it.created || 0)).slice(0, 5);
    if (!cocok.length) return { cocok, acuan: 0, nilai: 0, min: 0, max: 0, persen };
    const hs = cocok.map((o) => o.harga), k = 1 - persen / 100;
    const acuan = median(hs);
    return { cocok, acuan, nilai: bulat(acuan * k), min: bulat(Math.min(...hs) * k), max: bulat(Math.max(...hs) * k), persen };
  }

  /** opsi: { awal:{nama,cpu,ram,ssd,nilai}, onPakai(hasil) } */
  function buka(opsi) {
    opsi = opsi || {};
    const a = Object.assign({ nama: '', cpu: '', ram: '', ssd: '', nilai: 0 }, opsi.awal || {});
    App.sheet('Taksiran Tukar Tambah', `
      <p class="hint">Isi laptop lama pembeli. Harganya diambil dari unit mirip di stok lu (termasuk yang udah laku), dikurangi persen di bawah.</p>
      <label>Merek &amp; tipe</label><input id="tkNama" maxlength="60" placeholder="Lenovo ThinkPad X260" value="${esc(a.nama)}">
      <div class="grid2"><div><label>Prosesor</label><input id="tkCpu" maxlength="40" placeholder="i5-6300U" value="${esc(a.cpu)}"></div>
        <div><label>RAM</label><input id="tkRam" maxlength="20" placeholder="8GB" value="${esc(a.ram)}"></div></div>
      <div class="grid2"><div><label>Penyimpanan</label><input id="tkSsd" maxlength="30" placeholder="256GB SSD" value="${esc(a.ssd)}"></div>
        <div><label>Potongan dari harga jual (%)</label><input id="tkPersen" type="number" min="0" max="90" step="1" inputmode="numeric" value="${esc(cfg().persen)}"></div></div>
      <div class="tk-hasil" id="tkHasil"></div>
      <label>Harga tukar yang disepakati (Rp)</label><input id="tkNilai" inputmode="numeric" placeholder="0">
      <p class="hint">Cek dulu fisik, baterai, layar, dan kelengkapannya. Kalau ada minus, turunin harganya.</p>
      <div class="action-row mt">${opsi.onPakai ? '<button type="button" class="btn green" id="tkPakai">Pakai di Nota</button>' : ''}<button type="button" class="btn ghost" id="tkStok">Masukin ke Stok</button></div>`, (root, close) => {
      const $r = (s) => root.querySelector(s);
      const nilai = $r('#tkNilai');
      App.bindRupiahInput(nilai, () => { nilai.dataset.manual = '1'; });
      if (num(a.nilai)) { nilai.value = num(a.nilai).toLocaleString('id-ID').replace(/,/g, '.'); nilai.dataset.manual = '1'; }
      const baca = () => ({ nama: $r('#tkNama').value.trim(), cpu: $r('#tkCpu').value.trim(), ram: $r('#tkRam').value.trim(), ssd: $r('#tkSsd').value.trim() });
      const gambar = () => {
        const inp = baca();
        if (!inp.nama && !inp.cpu) { $r('#tkHasil').innerHTML = '<small class="muted">Isi tipe atau prosesornya dulu.</small>'; return; }
        const p = Math.min(90, Math.max(0, Number($r('#tkPersen').value) || 0));
        const h = taksir(inp, p);
        if (!h.cocok.length) {
          $r('#tkHasil').innerHTML = '<b class="bad">Belum ada unit mirip di stok lu</b><small>Isi harga tukarnya sendiri di bawah.</small>';
          return;
        }
        $r('#tkHasil').innerHTML = `<b>Taksiran ${rp(h.nilai)}</b><small>${h.min !== h.max ? `Kisaran ${rp(h.min)} – ${rp(h.max)} • ` : ''}harga jual unit mirip ${rp(h.acuan)} − ${h.persen}%</small>
          <div class="tk-mirip">${h.cocok.map((o) => `<div><span>${esc(o.it.nama)}${o.it.status === 'terjual' ? ' <em>laku</em>' : ''}<small>${esc(App.spekPendek(o.it) || '')}</small></span><b>${rp(o.harga)}</b></div>`).join('')}</div>`;
        if (!nilai.dataset.manual) nilai.value = h.nilai.toLocaleString('id-ID').replace(/,/g, '.');
      };
      root.querySelectorAll('#tkNama,#tkCpu,#tkRam,#tkSsd').forEach((el) => el.addEventListener('input', gambar));
      $r('#tkPersen').addEventListener('input', () => {
        const v = Number($r('#tkPersen').value);
        if (v >= 0 && v <= 90) Store.LS.set(KEY, Object.assign(cfg(), { persen: v }));
        delete nilai.dataset.manual; gambar();
      });
      const hasil = () => Object.assign(baca(), { nilai: num(nilai.value) });
      if ($r('#tkPakai')) $r('#tkPakai').addEventListener('click', () => {
        const x = hasil();
        if (!x.nama) { App.toast('Isi tipe laptop lamanya dulu'); $r('#tkNama').focus(); return; }
        if (!x.nilai) { App.toast('Isi harga tukarnya dulu'); nilai.focus(); return; }
        close(); opsi.onPakai(x);
      });
      $r('#tkStok').addEventListener('click', () => {
        const x = hasil();
        if (!x.nama) { App.toast('Isi tipe laptop lamanya dulu'); $r('#tkNama').focus(); return; }
        close(); keStok(x);
      });
      gambar();
    });
  }
  /** laptop hasil tukar tambah → form Tambah Barang, modal = harga tukar */
  function keStok(x) {
    if (!App.StokTab || !App.StokTab.tambahDari) return;
    App.show('stok');
    App.StokTab.tambahDari({ nama: x.nama, kondisi: '(2ND)', hargaModal: num(x.nilai), harga: num(x.nilai) ? App.hargaOtomatis(num(x.nilai)) : 0,
      sumber: { jenis: 'konsumen', nama: x.pembeli || 'Tukar tambah', wa: x.wa || '' }, spek: { Prosesor: x.cpu, RAM: x.ram, Penyimpanan: x.ssd } });
  }

  App.Tukar = { taksir, buka, keStok, cfg, KEY };
})();
