/* Tab NOTA: nota penjualan (laptop/printer/part & CCTV) dan nota SERVIS (laptop/HP/printer), siap kirim ke WhatsApp */
(function () {
  const { $, esc, num, rp, toast } = App;
  const DRAFT_KEY = 'lb_nota_draft';
  const HIST_KEY = 'lb_nota_riwayat';
  const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  const isServis = (x) => x && x.jenis === 'servis';
  /** Nomor unik per perangkat per hari: LB-YYMMDD-<KODE>-001 (penjualan) / SV-YYMMDD-<KODE>-001 (servis)
   *  KODE = kode perangkat (mis. HP / PC) sehingga nota dari HP & PC tidak pernah bentrok saat disinkronkan. */
  function nextNo(jenis) {
    const d = new Date(); const p = (x) => String(x).padStart(2, '0');
    const base = `${jenis === 'servis' ? 'SV' : 'LB'}-${String(d.getFullYear()).slice(2)}${p(d.getMonth() + 1)}${p(d.getDate())}-${App.Device.info().code}`;
    const max = Store.LS.get(HIST_KEY, []).reduce((m, x) => {
      const no = String(x.no || '');
      return no.startsWith(base + '-') && /^\d+$/.test(no.slice(base.length + 1)) ? Math.max(m, +no.slice(base.length + 1)) : m;
    }, 0);
    return `${base}-${String(max + 1).padStart(3, '0')}`;
  }
  const noDipakai = (no) => Store.LS.get(HIST_KEY, []).some((x) => x.no === no);
  /** Isi nota yang dibandingkan untuk mendeteksi simpan ganda / perubahan */
  const SIG_KEYS = ['tanggal', 'nama', 'wa', 'alamat', 'items', 'diskon', 'bayar', 'metode', 'garansi', 'catatan',
    'perangkat', 'unit', 'keluhan', 'tindakan', 'jasa', 'garansiServis', 'statusKerja', 'statusBayar'];
  const sig = (x) => JSON.stringify(SIG_KEYS.map((k) => (x[k] == null ? null : x[k])));
  // nota lama belum punya id → beri id tetap (dipakai sinkronisasi)
  (function migrateIds() {
    const h = Store.LS.get(HIST_KEY, []);
    if (h.some((x) => !x.id)) Store.LS.set(HIST_KEY, h.map((x) => (x.id ? x : Object.assign({ id: 'nota-' + x.no + '-' + (x.saved || 0) }, x))));
  })();
  const blank = (jenis) => (jenis === 'servis'
    ? { jenis: 'servis', no: nextNo('servis'), tanggal: today(), nama: '', wa: '', alamat: '', items: [], diskon: 0, bayar: '', metode: 'Tunai', garansi: '', catatan: '', stokIds: [],
      perangkat: 'laptop', unit: '', keluhan: '', tindakan: '', jasa: 0, garansiServis: 0, statusKerja: 'ANTRI', statusBayar: 'BELUM' }
    : { jenis: 'jual', no: nextNo('jual'), tanggal: today(), nama: '', wa: '', alamat: '', items: [], diskon: 0, bayar: '',
      metode: 'Tunai', garansi: 'Garansi 1 Bulan (Mesin & Part)', catatan: '', stokIds: [] });

  const draft = Store.LS.get(DRAFT_KEY, {}) || {};
  let n = Object.assign(blank(draft.jenis), draft);
  if (!n.items.length && !n.id && noDipakai(n.no)) n.no = nextNo(n.jenis);
  const F = {
    no: $('#nNo'), tanggal: $('#nTanggal'), nama: $('#nNama'), wa: $('#nWa'), alamat: $('#nAlamat'),
    diskon: $('#nDiskon'), bayar: $('#nBayar'), metode: $('#nMetode'), garansi: $('#nGaransi'), catatan: $('#nCatatan'),
    perangkat: $('#sPerangkat'), unit: $('#sUnit'), keluhan: $('#sKeluhan'), tindakan: $('#sTindakan'), jasa: $('#sJasa'),
    garansiServis: $('#sGaransi'), statusKerja: $('#sKerja'), statusBayar: $('#sBayarSt'),
  };
  const fmt = (v) => (num(v) ? num(v).toLocaleString('id-ID').replace(/,/g, '.') : '');
  const PERANGKAT = { laptop: 'Laptop', hp: 'HP', printer: 'Printer' };

  function fill() {
    const sv = isServis(n);
    document.querySelectorAll('#nJenis button').forEach((b) => b.classList.toggle('active', b.dataset.j === (sv ? 'servis' : 'jual')));
    $('#nServis').hidden = !sv;
    $('#nGaransiBox').hidden = sv;
    $('#nJudul').textContent = sv ? (n.id ? 'Nota Servis (edit status)' : 'Nota Servis') : 'Nota Penjualan';
    $('#nNamaLbl').textContent = sv ? 'Nama Pelanggan' : 'Nama Pembeli';
    $('#nItemsJudul').textContent = sv ? 'Part yang Dipakai' : 'Barang / Jasa';
    F.bayar.placeholder = sv ? 'jumlah DP / dibayar' : 'kosong = lunas';
    F.no.value = n.no; F.tanggal.value = n.tanggal; F.nama.value = n.nama; F.wa.value = n.wa; F.alamat.value = n.alamat;
    F.diskon.value = fmt(n.diskon) || '0'; F.bayar.value = n.bayar === '' ? '' : fmt(n.bayar) || '0';
    F.metode.value = n.metode; F.garansi.value = n.garansi; F.catatan.value = n.catatan;
    if (sv) {
      F.perangkat.value = n.perangkat || 'laptop'; F.unit.value = n.unit || ''; F.keluhan.value = n.keluhan || ''; F.tindakan.value = n.tindakan || '';
      F.jasa.value = fmt(n.jasa) || '0'; F.garansiServis.value = String(Number(n.garansiServis) || 0);
      F.statusKerja.value = n.statusKerja || 'ANTRI'; F.statusBayar.value = n.statusBayar || 'BELUM';
    }
    renderItems(); render();
  }
  const totals = () => {
    const parts = n.items.reduce((a, x) => a + (Number(x.qty) || 0) * num(x.harga), 0);
    const sub = parts + (isServis(n) ? num(n.jasa) : 0);
    const total = Math.max(0, sub - num(n.diskon));
    let bayar;
    if (isServis(n)) bayar = n.statusBayar === 'LUNAS' ? total : n.statusBayar === 'DP' ? Math.min(total, num(n.bayar)) : 0;
    else bayar = n.bayar === '' ? total : num(n.bayar);
    return { parts, sub, total, bayar, sisa: Math.max(0, total - bayar), kembali: Math.max(0, bayar - total) };
  };
  const tglText = (iso) => { try { return new Date(iso + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return iso; } };
  const stampOf = (x, t) => (isServis(x) ? (x.statusBayar === 'LUNAS' ? ['LUNAS', ''] : x.statusBayar === 'DP' ? ['DP', 'bl'] : ['BELUM BAYAR', 'bl']) : (t.sisa === 0 ? ['LUNAS', ''] : ['BELUM LUNAS', 'bl']));

  function render() {
    const t = totals();
    const sv = isServis(n);
    const [stTxt, stCls] = stampOf(n, t);
    const rows = n.items.map((x) => `<tr><td>${esc(x.nama || '-')}${(x.sn || '').trim() ? `<div class="snl">SN: ${esc(x.sn.trim())}</div>` : ''}<div style="color:#66708F;font-size:12px">${rp(num(x.harga))}</div></td><td class="c">${Number(x.qty) || 0}</td><td class="r">${rp((Number(x.qty) || 0) * num(x.harga))}</td></tr>`);
    if (sv && num(n.jasa)) rows.push(`<tr><td>Biaya Jasa Servis</td><td class="c">1</td><td class="r">${rp(num(n.jasa))}</td></tr>`);
    $('#notaPreview').innerHTML = `
      <div class="nh">
        <div class="lg">${ICONS.LOGO_FULL}</div>
        <div class="ad">Jual Beli Laptop Seken, Printer & Part, Servis Laptop/HP/Printer & Jasa Pemasangan CCTV<br>WA ${App.TOKO.wa} • TikTok/IG @${App.TOKO.tiktok}</div>
      </div>
      <div class="ttl">${sv ? 'NOTA SERVIS' : 'NOTA PENJUALAN'}</div>
      <div class="meta">
        <b>No. Nota</b><span>${esc(n.no)}</span>
        <b>Tanggal</b><span>${esc(tglText(n.tanggal))}</span>
        <b>${sv ? 'Pelanggan' : 'Pembeli'}</b><span>${esc(n.nama || '-')}${n.wa ? ' • ' + esc(n.wa) : ''}</span>
        ${n.alamat ? `<b>Alamat</b><span>${esc(n.alamat)}</span>` : ''}
        ${sv ? `<b>Perangkat</b><span>${esc(PERANGKAT[n.perangkat] || '-')}${n.unit ? ' • ' + esc(n.unit) : ''}</span>
        <b>Status</b><span><b class="sv-st k-${esc(n.statusKerja)}">${esc(n.statusKerja)}</b></span>` : ''}
        <b>Pembayaran</b><span>${esc(n.metode)}</span>
      </div>
      ${sv ? `<div class="sv-box">
        <div><b>Keluhan:</b> ${esc(n.keluhan || '-')}</div>
        ${n.tindakan ? `<div><b>Tindakan / Diagnosa:</b> ${esc(n.tindakan)}</div>` : ''}
      </div>` : ''}
      <table class="tbl">
        <thead><tr><th>${sv ? 'Part / Jasa' : 'Barang / Jasa'}</th><th class="c">Qty</th><th class="r">Jumlah</th></tr></thead>
        <tbody>${rows.length ? rows.join('') : '<tr><td colspan="3" class="c">Belum ada item</td></tr>'}</tbody>
      </table>
      <div class="sum">
        <div><span>Subtotal</span><span>${rp(t.sub)}</span></div>
        ${num(n.diskon) ? `<div><span>Diskon</span><span>- ${rp(num(n.diskon))}</span></div>` : ''}
        <div class="tot"><span>TOTAL</span><span>${rp(t.total)}</span></div>
        <div><span>Dibayar${sv && n.statusBayar === 'DP' ? ' (DP)' : ''}</span><span>${rp(t.bayar)}</span></div>
        ${t.sisa ? `<div style="color:#D90429;font-weight:700"><span>Sisa Pembayaran</span><span>${rp(t.sisa)}</span></div>` : ''}
        ${t.kembali ? `<div><span>Kembalian</span><span>${rp(t.kembali)}</span></div>` : ''}
        <div style="justify-content:center;margin-top:8px"><span class="stamp ${stCls}">${stTxt}</span></div>
      </div>
      ${sv ? (Number(n.garansiServis) ? `<div class="gar">🛡️ Garansi servis ${Number(n.garansiServis)} hari sejak unit diambil (untuk kerusakan yang sama)</div>` : '<div class="gar">Servis tanpa garansi</div>')
    : (n.garansi ? `<div class="gar">🛡️ ${esc(n.garansi)}</div>` : '')}
      ${n.catatan ? `<div class="gar" style="background:#FFF7E6;color:#7A5200">📝 ${esc(n.catatan)}</div>` : ''}
      <div class="sign">
        <div class="sg"><div class="sl">${sv ? 'Pelanggan' : 'Pembeli'}</div><div class="sp"></div><div class="ln"></div><div class="sn">${n.nama ? esc(n.nama) : '(..............................)'}</div></div>
        <div class="sg"><div class="sl">Hormat Kami</div><div class="sp"></div><div class="ln"></div><div class="sn">Laptop Bengkulu</div></div>
      </div>
      <div class="nf">${sv ? 'Terima kasih telah mempercayakan servis di Laptop Bengkulu 🙏<br>Bawa nota ini saat mengambil unit / klaim garansi servis.<br>Unit yang tidak diambil lebih dari 30 hari di luar tanggung jawab toko.'
    : 'Terima kasih telah berbelanja di Laptop Bengkulu 🙏<br>Simpan nota ini sebagai bukti garansi.<br>Barang yang sudah dibeli tidak dapat ditukar/dikembalikan kecuali klaim garansi.'}</div>`;
    Store.LS.set(DRAFT_KEY, n);
  }

  function renderItems() {
    $('#nItems').innerHTML = n.items.map((x, i) => `<div class="item-row" data-i="${i}">
      <input data-k="nama" type="text" placeholder="Nama barang/jasa" value="${esc(x.nama)}">
      <input data-k="sn" type="text" placeholder="Serial Number / SN (opsional)" value="${esc(x.sn || '')}" autocapitalize="characters">
      <input data-k="qty" type="number" min="1" value="${Number(x.qty) || 1}">
      <input data-k="harga" type="text" inputmode="numeric" placeholder="Harga" value="${fmt(x.harga)}">
      <button type="button" data-del>✕</button></div>`).join('') || `<p class="hint">${isServis(n) ? 'Tambah part manual atau ambil dari stok Part (boleh kosong bila hanya jasa).' : 'Tambah item manual atau ambil dari stok.'}</p>`;
    // daftar stok yang tersedia untuk dipilih (servis: part dulu)
    const avail = App.Stok.all().filter(App.tersedia);
    const order = isServis(n) ? ['part', 'printer', 'laptop'] : ['laptop', 'printer', 'part'];
    $('#nPilihStok').innerHTML = '<option value="">+ Ambil dari Stok...</option>' + order.map((k) => {
      const l = avail.filter((x) => App.kat(x) === k);
      return l.length ? `<optgroup label="${App.KATEGORI[k]}">${l.map((x) => `<option value="${x.id}">${esc(x.nama)} ${esc(x.kondisi || '')}${x.sn ? ' • SN ' + esc(x.sn) : ''}${k !== 'laptop' ? ' • qty ' + (Number(x.qty) || 0) : ''} – ${rp(x.harga)}</option>`).join('')}</optgroup>` : '';
    }).join('');
  }
  $('#nItems').addEventListener('input', (e) => {
    const row = e.target.closest('.item-row'); if (!row) return;
    const k = e.target.dataset.k; const it = n.items[+row.dataset.i];
    if (k === 'harga') { it.harga = num(e.target.value); e.target.value = fmt(it.harga); }
    else it[k] = e.target.value;
    render();
  });
  $('#nItems').addEventListener('click', (e) => {
    if (!e.target.closest('[data-del]')) return;
    const i = +e.target.closest('.item-row').dataset.i;
    const removed = n.items.splice(i, 1)[0];
    if (removed && removed.stokId) n.stokIds = n.stokIds.filter((x) => x !== removed.stokId);
    renderItems(); render();
  });
  $('#nAddItem').addEventListener('click', () => { n.items.push({ nama: '', qty: 1, harga: 0, sn: '' }); renderItems(); render(); });
  $('#nPilihStok').addEventListener('change', (e) => {
    const it = App.Stok.get(e.target.value); if (it) addFromStok(it);
    e.target.value = '';
  });

  function stokItemName(it) {
    const sp = (it.specs || []).filter((s) => (s.value || '').trim()).slice(0, 3).map((s) => s.value).join(', ');
    return `${it.nama}${it.kondisi ? ' ' + it.kondisi : ''}${sp ? ' (' + sp + ')' : ''}`;
  }
  function addFromStok(it) {
    if (n.stokIds.includes(it.id)) { toast('Barang ini sudah ada di nota (ubah qty di baris item)'); return; }
    const k = App.kat(it);
    n.items.push({ nama: stokItemName(it), qty: 1, harga: Number(it.harga) || 0, stokId: it.id, sn: it.sn || '', kategori: k,
      modal: Number(it.hargaModal) || 0, div: 'laptop', garansiHari: it.garansi === 'non' ? 0 : it.garansi === '3' ? 90 : 30 });
    n.stokIds.push(it.id);
    if (!isServis(n) && k === 'laptop') n.garansi = it.garansi === 'non' ? 'Non Garansi (Lulus QC & Siap Pakai)' : `Garansi ${it.garansi === '3' ? 3 : 1} Bulan (Mesin & Part)`;
    fill(); toast('Ditambahkan ke nota');
  }
  function fromCCTV(d) {
    n = blank('jual');
    Object.assign(n, { nama: d.nama || '', wa: d.wa || '', alamat: d.alamat || '', items: d.items, diskon: d.diskon || 0,
      garansi: 'Garansi CCTV 1 Tahun (Unit) & 1 Bulan (Instalasi)' });
    fill(); toast('RAB CCTV dipindahkan ke nota');
  }

  const bindTxt = (el, k) => el.addEventListener('input', () => { n[k] = el.value; render(); });
  bindTxt(F.no, 'no'); bindTxt(F.nama, 'nama'); bindTxt(F.wa, 'wa'); bindTxt(F.alamat, 'alamat'); bindTxt(F.catatan, 'catatan');
  bindTxt(F.unit, 'unit'); bindTxt(F.keluhan, 'keluhan'); bindTxt(F.tindakan, 'tindakan');
  F.tanggal.addEventListener('change', () => { n.tanggal = F.tanggal.value; render(); });
  F.metode.addEventListener('change', () => { n.metode = F.metode.value; render(); });
  F.garansi.addEventListener('change', () => { n.garansi = F.garansi.value; render(); });
  F.perangkat.addEventListener('change', () => { n.perangkat = F.perangkat.value; render(); });
  F.garansiServis.addEventListener('change', () => { n.garansiServis = Number(F.garansiServis.value) || 0; render(); });
  F.statusKerja.addEventListener('change', () => { n.statusKerja = F.statusKerja.value; render(); });
  F.statusBayar.addEventListener('change', () => { n.statusBayar = F.statusBayar.value; render(); });
  App.bindRupiahInput(F.diskon, () => { n.diskon = num(F.diskon.value); render(); });
  App.bindRupiahInput(F.jasa, () => { n.jasa = num(F.jasa.value); render(); });
  F.bayar.addEventListener('input', () => {
    if (F.bayar.value.trim() === '') n.bayar = ''; else { n.bayar = num(F.bayar.value); F.bayar.value = fmt(n.bayar) || '0'; }
    render();
  });

  function waText() {
    const t = totals();
    const sv = isServis(n);
    const L = [sv ? '*NOTA SERVIS*' : '*NOTA PENJUALAN*', '*LAPTOP BENGKULU* 🧾', '',
      `No: ${n.no}`, `Tanggal: ${tglText(n.tanggal)}`, `${sv ? 'Pelanggan' : 'Pembeli'}: ${n.nama || '-'}`, ''];
    if (sv) {
      L.push(`🔧 Perangkat: ${PERANGKAT[n.perangkat] || '-'}${n.unit ? ' – ' + n.unit : ''}`, `Keluhan: ${n.keluhan || '-'}`);
      if (n.tindakan) L.push(`Tindakan: ${n.tindakan}`);
      L.push(`Status: *${n.statusKerja}*`, '');
    }
    n.items.forEach((x, i) => L.push(`${i + 1}. ${x.nama}${(x.sn || '').trim() ? `\n    SN: ${x.sn.trim()}` : ''}\n    ${Number(x.qty) || 0} x ${rp(num(x.harga))} = *${rp((Number(x.qty) || 0) * num(x.harga))}*`));
    if (sv && num(n.jasa)) L.push(`${n.items.length + 1}. Biaya Jasa Servis = *${rp(num(n.jasa))}*`);
    L.push('');
    L.push(`Subtotal: ${rp(t.sub)}`);
    if (num(n.diskon)) L.push(`Diskon: - ${rp(num(n.diskon))}`);
    L.push(`*TOTAL: ${rp(t.total)}*`);
    L.push(`Dibayar (${n.metode}): ${rp(t.bayar)}`);
    if (t.sisa) L.push(`*Sisa: ${rp(t.sisa)}*`); else L.push('Status bayar: *LUNAS* ✅');
    if (sv) { if (Number(n.garansiServis)) L.push('', `🛡️ Garansi servis ${Number(n.garansiServis)} hari`); }
    else if (n.garansi) L.push('', `🛡️ ${n.garansi}`);
    if (n.catatan) L.push(`📝 ${n.catatan}`);
    L.push('', sv ? 'Terima kasih telah servis di Laptop Bengkulu 🙏' : 'Terima kasih telah berbelanja di Laptop Bengkulu 🙏', `📞 ${App.TOKO.wa} | TikTok/IG @${App.TOKO.tiktok}`);
    return L.join('\n');
  }
  const adaIsi = () => n.items.length || (isServis(n) && (n.keluhan || num(n.jasa)));

  $('#nKirimWa').addEventListener('click', () => {
    if (!adaIsi()) { toast('Tambahkan item / keluhan dulu'); return; }
    App.openWA(waText(), n.wa);
  });
  $('#nSimpanGambar').addEventListener('click', async () => {
    App.loading(true, 'Membuat gambar nota...');
    try {
      const url = await App.elementToPNG($('#notaPreview'));
      await App.saveImage(url, `Nota_${App.slug(n.no)}.png`);
    } catch (e) { toast('Gagal: ' + e.message); }
    finally { App.loading(false); }
  });

  // ---------- simpan ----------
  $('#nSimpan').addEventListener('click', () => {
    if (!adaIsi()) { toast(isServis(n) ? 'Isi keluhan atau biaya jasa dulu' : 'Tambahkan item dulu'); return; }
    if (isServis(n)) simpanServis(); else simpanJual();
  });
  function simpanJual() {
    const hist = Store.LS.get(HIST_KEY, []);
    const same = hist.find((x) => x.no === n.no);
    if (same && sig(same) === sig(n)) { toast(`Nota ${n.no} sudah tersimpan`); return; }
    // selalu tambah sebagai transaksi baru; jika nomor sudah dipakai, beri nomor berikutnya
    let info = '';
    // nomor otomatis dari kode perangkat lama (kode baru saja diganti) → pakai nomor dengan kode sekarang
    const mt = /^LB-\d{6}-([A-Z0-9]+)-\d{3}$/.exec(n.no.trim());
    const kodeLama = mt && mt[1] !== App.Device.info().code;
    if (same || !n.no.trim() || kodeLama) { n.no = nextNo('jual'); F.no.value = n.no; info = ` sebagai ${n.no}`; render(); }
    const t = totals();
    const rec = JSON.parse(JSON.stringify(Object.assign({}, n, { jenis: 'jual', id: Store.uid(), total: t.total, sub: t.sub, lunas: t.sisa === 0, saved: Date.now() })));
    delete rec.voidedAt; delete rec.voidReason;
    rec.items.forEach((x) => { if (!x.div) x.div = guessDiv(x.nama); });
    // riwayat nota hanya bertambah (append-only); pembatalan memakai VOID, bukan hapus
    hist.unshift(rec);
    Store.LS.set(HIST_KEY, hist);
    App.Changes.log('nota', rec.id, rec.no, null, rec, 'NOTA_BARU');
    renderRiwayat(); renderFin();
    if (t.sisa === 0 && tawarStok(rec)) return;
    toast('Nota disimpan' + info + ' • tekan Nota Baru untuk transaksi berikutnya');
  }
  /** Servis: dibuat sekali (SERVIS_BARU), lalu status/biaya diperbarui di record yang sama (SERVIS_UPDATE). Tidak pernah dihapus. */
  function simpanServis() {
    const hist = Store.LS.get(HIST_KEY, []);
    const i = n.id ? hist.findIndex((x) => x.id === n.id) : -1;
    const before = i >= 0 ? hist[i] : null;
    if (before && sig(before) === sig(n)) { toast(`Servis ${n.no} sudah tersimpan`); return; }
    if (!before) {
      const mt = /^SV-\d{6}-([A-Z0-9]+)-\d{3}$/.exec(n.no.trim());
      if (!n.no.trim() || noDipakai(n.no) || (mt && mt[1] !== App.Device.info().code)) { n.no = nextNo('servis'); F.no.value = n.no; }
    }
    const t = totals();
    if (n.statusKerja === 'DIAMBIL' && !n.tglDiambil) n.tglDiambil = today();
    if (n.statusKerja !== 'DIAMBIL') delete n.tglDiambil;
    const lunas = n.statusBayar === 'LUNAS';
    const adaPart = (n.stokIds || []).some((id) => { const s = App.Stok.get(id); return s && App.kat(s) !== 'laptop'; });
    const tawar = lunas && adaPart && !(before && before.stokDitawarkan);
    const rec = JSON.parse(JSON.stringify(Object.assign({}, before || {}, n, { jenis: 'servis', id: before ? before.id : Store.uid(), total: t.total, sub: t.sub, lunas,
      saved: before ? before.saved : Date.now(), updatedAt: Date.now() })));
    if (tawar) rec.stokDitawarkan = true;
    if (!rec.tglDiambil) delete rec.tglDiambil;
    rec.items.forEach((x) => { x.div = 'servis'; });
    if (before) { hist[i] = rec; App.Changes.log('nota', rec.id, rec.no, before, rec, 'SERVIS_UPDATE'); }
    else { hist.unshift(rec); App.Changes.log('nota', rec.id, rec.no, null, rec, 'SERVIS_BARU'); }
    Store.LS.set(HIST_KEY, hist);
    n = Object.assign({}, rec);
    fill(); renderRiwayat(); renderFin();
    if (tawar && tawarStok(rec)) return;
    toast(before ? `Servis ${rec.no} diperbarui (${rec.statusKerja} • ${rec.statusBayar})` : `Servis ${rec.no} disimpan • status bisa diperbarui kapan saja`);
  }

  /** Tawarkan update stok setelah transaksi LUNAS: laptop → TERJUAL, printer/part → kurangi qty (selalu minta konfirmasi) */
  function tawarStok(rec) {
    const lines = (rec.items || []).filter((x) => x.stokId).map((x) => ({ x, it: App.Stok.get(x.stokId) })).filter((o) => o.it);
    const laptops = lines.filter((o) => App.kat(o.it) === 'laptop' && o.it.status !== 'terjual');
    const qtyItems = lines.filter((o) => App.kat(o.it) !== 'laptop');
    if (!laptops.length && !qtyItems.length) return false;
    App.sheet(`${rec.no} tersimpan • LUNAS ✅`, `
      ${laptops.length ? `<p>Tandai unit laptop berikut <b>TERJUAL (SOLD)</b>?</p>
      <div class="sold-list">${laptops.map((o) => `<label class="check"><input type="checkbox" data-sold="${o.it.id}" checked> ${esc(o.it.nama)} ${esc(o.it.kondisi || '')}${o.it.sn ? ' • SN ' + esc(o.it.sn) : ''}</label>`).join('')}</div>` : ''}
      ${qtyItems.length ? `<p class="${laptops.length ? 'mt' : ''}">Kurangi stok (qty) printer / part berikut?</p>
      <div class="sold-list">${qtyItems.map((o) => {
        const q = Number(o.it.qty) || 0, pakai = Number(o.x.qty) || 1, sisa = q - pakai;
        return `<label class="check"><input type="checkbox" data-qty="${o.it.id}" data-n="${pakai}" checked> ${esc(o.it.nama)}: ${q} → <b>${sisa}</b>${sisa <= 0 ? ` <span class="qty-warn">⚠️ ${sisa < 0 ? 'stok tidak cukup' : 'stok habis'}</span>` : ''}</label>`;
      }).join('')}</div>` : ''}
      <div class="action-row mt"><button class="btn red" id="tjYa" type="button">Ya, perbarui stok</button><button class="btn ghost" id="tjNo" type="button">Nanti saja</button></div>`,
    (root, close) => {
      root.querySelector('#tjNo').addEventListener('click', close);
      root.querySelector('#tjYa').addEventListener('click', () => {
        let c = 0, q = 0;
        root.querySelectorAll('input[data-sold]:checked').forEach((cb) => { const it = App.Stok.get(cb.dataset.sold); if (it) { it.status = 'terjual'; App.Stok.upsert(it); c++; } });
        root.querySelectorAll('input[data-qty]:checked').forEach((cb) => { const it = App.Stok.get(cb.dataset.qty); if (it) { it.qty = Math.max(0, (Number(it.qty) || 0) - (Number(cb.dataset.n) || 1)); App.Stok.upsert(it); q++; } });
        close(); toast([c && `${c} unit ditandai TERJUAL`, q && `${q} stok dikurangi`].filter(Boolean).join(' • ') || 'Stok tidak diubah');
        document.dispatchEvent(new CustomEvent('stokchange'));
      });
    });
    return true;
  }
  const guessDiv = (nama) => (/cctv|kamera|camera|dvr|nvr|hdd|hardisk|kabel|bnc|konektor|adaptor|power supply|instal|pemasangan|setting online|hikvision|dahua|ezviz|imou|spc|transport/i.test(nama || '') ? 'cctv' : 'laptop');

  // ---------- nota baru / ganti jenis ----------
  let nBaruConfirm = false;
  function belumDisimpan() {
    if (!adaIsi()) return false;
    const hist = Store.LS.get(HIST_KEY, []);
    const saved = n.id ? hist.find((x) => x.id === n.id) : hist.find((x) => x.no === n.no);
    return !saved || sig(saved) !== sig(n);
  }
  function notaBaru(jenis) {
    jenis = jenis || n.jenis || 'jual';
    if (belumDisimpan() && !nBaruConfirm) {
      nBaruConfirm = true; setTimeout(() => (nBaruConfirm = false), 3000);
      toast('Nota ini belum disimpan. Tekan sekali lagi untuk tetap membuat nota baru'); return;
    }
    nBaruConfirm = false; n = blank(jenis); fill(); window.scrollTo(0, 0); toast(`${jenis === 'servis' ? 'Servis' : 'Nota'} baru ${n.no}`);
  }
  $('#nBaru').addEventListener('click', () => notaBaru());
  $('#nBaru2').addEventListener('click', () => notaBaru());
  $('#nJenis').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-j]'); if (!b || b.dataset.j === (isServis(n) ? 'servis' : 'jual')) return;
    notaBaru(b.dataset.j);
  });

  async function notaPDF() {
    if (!window.jspdf) throw new Error('Pustaka PDF belum termuat');
    const canvas = await App.elementToPNG($('#notaPreview'), 3, 'canvas');
    const W = 148, M = 6; // lebar kertas A5 (mm) & margin
    const w = W - M * 2, h = (canvas.height / canvas.width) * w;
    const doc = new window.jspdf.jsPDF({ unit: 'mm', format: [W, h + M * 2], orientation: 'portrait', compress: true });
    doc.setProperties({ title: `Nota ${n.no}`, author: 'Laptop Bengkulu', subject: isServis(n) ? 'Nota Servis' : 'Nota Penjualan' });
    doc.addImage(canvas.toDataURL('image/png'), 'PNG', M, M, w, h, undefined, 'FAST');
    return doc.output('datauristring');
  }
  $('#nSimpanPdf').addEventListener('click', async () => {
    if (!adaIsi()) { toast('Tambahkan item dulu'); return; }
    App.loading(true, 'Membuat PDF nota...');
    try { await App.saveFile(await notaPDF(), `Nota_${App.slug(n.no)}.pdf`); }
    catch (e) { toast('Gagal: ' + e.message); }
    finally { App.loading(false); }
  });
  $('#nKirimPdf').addEventListener('click', async () => {
    if (!adaIsi()) { toast('Tambahkan item dulu'); return; }
    App.loading(true, 'Menyiapkan PDF nota...');
    try { await App.shareFile(await notaPDF(), `Nota_${App.slug(n.no)}.pdf`, `${isServis(n) ? 'Nota servis' : 'Nota'} ${n.no} - Laptop Bengkulu`); }
    catch (e) { toast('Gagal: ' + e.message); }
    finally { App.loading(false); }
  });

  // ---------- pelacak garansi ----------
  const DAY = 86400000;
  function hariGaransiNota(g) {
    const t = String(g || '').toLowerCase();
    if (!t || /non|tanpa/.test(t)) return 0;
    const m = /(\d+)\s*(tahun|bulan|hari)/.exec(t);
    if (!m) return 0;
    return +m[1] * (m[2] === 'tahun' ? 365 : m[2] === 'bulan' ? 30 : 1);
  }
  function hitungGaransi(hari, mulai) {
    if (!hari) return { hari: 0 };
    const start = new Date((mulai || today()) + 'T00:00:00').getTime();
    const end = start + hari * DAY;
    const now = new Date(today() + 'T00:00:00').getTime();
    return { hari, end, sisa: Math.round((end - now) / DAY) };
  }
  const garansiItem = (nota, x) => hitungGaransi(x.garansiHari != null ? Number(x.garansiHari) : hariGaransiNota(nota.garansi), nota.tanggal);
  const tglPendek = (ms) => new Date(ms).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  function badgeGaransi(g) {
    if (!g.hari) return '<span class="wb none">Tanpa Garansi</span>';
    if (g.sisa < 0) return '<span class="wb end">GARANSI HABIS</span>';
    return `<span class="wb ok">GARANSI AKTIF (${g.sisa === 0 ? 'Hari Terakhir' : `Sisa ${g.sisa} Hari`})</span>`;
  }
  const notaVoid = (x) => !!x.voidedAt;
  const notaLunas = (x) => (isServis(x) ? x.statusBayar === 'LUNAS'
    : (x.lunas != null ? !!x.lunas : x.bayar === '' || x.bayar == null || num(x.bayar) >= num(x.total)));

  function riwayatHTML(x, i) {
    const vd = notaVoid(x);
    const st = vd ? '<span class="rw-st v">DIBATALKAN (VOID)</span>' : isServis(x)
      ? `<span class="rw-st sv k-${esc(x.statusKerja)}">${esc(x.statusKerja)}</span><span class="rw-st ${x.statusBayar === 'LUNAS' ? 'l' : 'b'}">${esc(x.statusBayar)}</span>`
      : `<span class="rw-st ${notaLunas(x) ? 'l' : 'b'}">${notaLunas(x) ? 'LUNAS' : 'BELUM LUNAS'}</span>`;
    let gl;
    if (isServis(x)) {
      const g = x.statusKerja === 'DIAMBIL' ? hitungGaransi(Number(x.garansiServis) || 0, x.tglDiambil || x.tanggal) : null;
      gl = `<div class="wl">🔧 ${esc(PERANGKAT[x.perangkat] || '')}${x.unit ? ' ' + esc(x.unit) : ''}: ${esc((x.keluhan || '-').slice(0, 70))}</div>
        <div class="wl">${g ? (g.hari ? `garansi servis s/d ${tglPendek(g.end)} ` : '') + badgeGaransi(g) : Number(x.garansiServis) ? `Garansi servis ${Number(x.garansiServis)} hari (mulai saat diambil)` : 'Tanpa garansi servis'}</div>`;
    } else {
      const items = (x.items || []).filter((it) => (it.nama || '').trim());
      const shown = items.slice(0, 4);
      gl = shown.map((it) => {
        const g = garansiItem(x, it);
        return `<div class="wl"><span class="nm">${esc(it.nama.length > 46 ? it.nama.slice(0, 44) + '…' : it.nama)}</span>${it.sn ? ` • SN ${esc(it.sn)}` : ''}<br>
          ${g.hari ? `s/d ${tglPendek(g.end)} ` : ''}${badgeGaransi(g)}</div>`;
      }).join('') + (items.length > shown.length ? `<div class="wl">+${items.length - shown.length} item lainnya</div>` : '');
    }
    return `<div class="riwayat-item ${vd ? 'void' : ''} ${isServis(x) ? 'servis' : ''}" data-i="${i}">
      <div class="i"><b>${esc(x.no)}</b> – ${esc(x.nama || '-')}${st}
        <div>${esc(tglText(x.tanggal))} • ${rp(x.total)}</div>
        ${vd ? `<div class="vr">Dibatalkan ${esc(new Date(x.voidedAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }))}${x.voidReason ? ': ' + esc(x.voidReason) : ''}</div>` : `<div class="gl">${gl}</div>`}</div>
      <button class="btn small ghost" data-a="buka">${isServis(x) && !vd ? 'Buka / Update' : 'Buka'}</button>
      ${vd ? '' : '<button class="btn small danger" data-a="void" title="Batalkan nota (VOID)">VOID</button>'}</div>`;
  }
  function renderRiwayat() {
    const hist = Store.LS.get(HIST_KEY, []);
    const f = $('#nRwFilter').value;
    const list = hist.map((x, i) => [x, i]).filter(([x]) => !f || (f === 'jual' ? !isServis(x) : f === 'servis' ? isServis(x) : isServis(x) && !notaVoid(x) && x.statusKerja !== 'DIAMBIL'));
    $('#nRiwayat').innerHTML = list.length ? list.slice(0, 80).map(([x, i]) => riwayatHTML(x, i)).join('') : `<p class="hint">Belum ada ${f.startsWith('servis') ? 'servis' : 'nota'} tersimpan.</p>`;
  }
  $('#nRwFilter').addEventListener('change', renderRiwayat);

  // ---------- ringkasan keuangan bulanan (hanya transaksi aktif & LUNAS) ----------
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  function finInit() {
    const hist = Store.LS.get(HIST_KEY, []);
    const d = new Date();
    const years = new Set([d.getFullYear()]);
    hist.forEach((x) => { const y = parseInt(String(x.tanggal || '').slice(0, 4)); if (y) years.add(y); });
    const curY = $('#finTahun').value || d.getFullYear(), curM = $('#finBulan').value || d.getMonth();
    $('#finBulan').innerHTML = BULAN.map((b, i) => `<option value="${i}">${b}</option>`).join('');
    $('#finTahun').innerHTML = [...years].sort((a, b) => b - a).map((y) => `<option>${y}</option>`).join('');
    $('#finBulan').value = curM; $('#finTahun').value = curY;
  }
  function modalItem(x) {
    if (Number(x.modal)) return Number(x.modal);
    if (x.stokId) { const it = App.Stok.get(x.stokId); if (it && Number(it.hargaModal)) return Number(it.hargaModal); }
    if (App.CctvDB) { const p = App.CctvDB.all().find((d) => d.nama && x.nama && d.nama.toLowerCase() === x.nama.toLowerCase()); if (p && Number(p.modal)) return Number(p.modal); }
    return 0;
  }
  function renderFin() {
    if (!$('#finBulan').options.length) finInit();
    const m = +$('#finBulan').value, y = +$('#finTahun').value;
    const prefix = `${y}-${String(m + 1).padStart(2, '0')}`;
    const notas = Store.LS.get(HIST_KEY, []).filter((x) => String(x.tanggal || '').startsWith(prefix));
    const aktif = notas.filter((x) => !notaVoid(x));
    const lunas = aktif.filter(notaLunas);
    const D = { laptop: { o: 0, m: 0 }, cctv: { o: 0, m: 0 }, servis: { o: 0, m: 0 } };
    let tanpaModal = 0;
    lunas.forEach((x) => {
      const items = (x.items || []).filter((it) => (it.nama || '').trim());
      const jasa = isServis(x) ? num(x.jasa) : 0;
      const sub = items.reduce((a, it) => a + (Number(it.qty) || 0) * num(it.harga), 0) + jasa;
      const k = sub ? Math.max(0, sub - num(x.diskon)) / sub : 0; // diskon dibagi proporsional
      if (isServis(x)) {
        // laba servis = biaya jasa + selisih harga part
        D.servis.o += jasa * k;
        items.forEach((it) => { const q = Number(it.qty) || 0; const md = modalItem(it); if (!md) tanpaModal++; D.servis.o += q * num(it.harga) * k; D.servis.m += q * md; });
        return;
      }
      items.forEach((it) => {
        const q = Number(it.qty) || 0;
        const div = it.div || guessDiv(it.nama);
        const md = modalItem(it);
        const isJasa = /jasa|transport|setting|instal|pemasangan/i.test(it.nama);
        if (!md && !isJasa) tanpaModal++;
        D[div === 'cctv' ? 'cctv' : 'laptop'].o += q * num(it.harga) * k;
        D[div === 'cctv' ? 'cctv' : 'laptop'].m += q * md;
      });
    });
    const O = D.laptop.o + D.cctv.o + D.servis.o, M = D.laptop.m + D.cctv.m + D.servis.m, P = O - M;
    const row = (nm, d) => `<span class="n">${nm}</span><span>${rp(d.o)}</span><span>${rp(d.m)}</span><span class="pf">${rp(d.o - d.m)}</span>`;
    const belum = aktif.length - lunas.length, nVoid = notas.length - aktif.length;
    $('#finBody').innerHTML = `
      <div class="fin-kpi">
        <div><small>Total Omzet</small><b>${rp(O)}</b></div>
        <div><small>Total Modal Keluar</small><b>${rp(M)}</b></div>
        <div class="p ${P < 0 ? 'neg' : ''}"><small>Laba Bersih</small><b>${rp(P)}</b></div>
      </div>
      <div class="fin-div">
        <span class="h">Kelompok</span><span class="h">Omzet</span><span class="h">Modal</span><span class="h">Profit</span>
        ${row('💻 Laptop / Printer / Part', D.laptop)}
        ${row('📹 CCTV & Jasa Instalasi', D.cctv)}
        ${row('🔧 Servis', D.servis)}
      </div>
      <div class="fin-note">${BULAN[m]} ${y}: ${lunas.length} transaksi aktif & LUNAS dihitung${belum ? `, ${belum} belum lunas / DP` : ''}${nVoid ? `, ${nVoid} nota VOID` : ''} tidak dihitung.${tanpaModal ? ` ⚠️ ${tanpaModal} barang/part belum punya harga modal (dianggap Rp 0).` : ''} Hanya untuk pemilik, tidak tampil di nota/WA.</div>`;
  }
  $('#finBulan').addEventListener('change', renderFin);
  $('#finTahun').addEventListener('change', renderFin);

  $('#nRiwayat').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const i = +b.closest('.riwayat-item').dataset.i;
    const hist = Store.LS.get(HIST_KEY, []);
    const x = hist[i]; if (!x) return;
    if (b.dataset.a === 'buka') {
      n = Object.assign(blank(x.jenis), JSON.parse(JSON.stringify(x)));
      // nota penjualan dibuka sebagai salinan (simpan = nota baru); servis aktif tetap record yang sama (simpan = update status)
      if (!isServis(x) || notaVoid(x)) { delete n.id; delete n.voidedAt; delete n.voidReason; if (isServis(x)) n.no = nextNo('servis'); }
      fill(); window.scrollTo(0, 0);
      toast(notaVoid(x) ? 'Nota VOID dibuka (simpan ulang = nota baru)' : isServis(x) ? 'Servis dibuka: ubah status lalu tekan Simpan' : 'Nota dibuka');
    } else voidSheet(x);
  });
  /** Batalkan nota: nota tetap ada di riwayat, ditandai VOID + alasan */
  function voidSheet(x) {
    App.sheet(`Batalkan ${x.no}?`, `
      <p>${isServis(x) ? 'Servis' : 'Nota'} <b>tidak dihapus</b>, hanya ditandai <b>DIBATALKAN (VOID)</b> dan tidak dihitung di rekap keuangan.</p>
      <label>Alasan pembatalan</label><input id="vAlasan" type="text" placeholder="mis. salah input / pembeli batal">
      <div class="action-row mt"><button class="btn danger" id="vYa" type="button">Ya, VOID</button><button class="btn ghost" id="vNo" type="button">Batal</button></div>`,
    (root, close) => {
      root.querySelector('#vNo').addEventListener('click', close);
      root.querySelector('#vYa').addEventListener('click', () => {
        const hist = Store.LS.get(HIST_KEY, []);
        const rec = hist.find((h) => h.id === x.id); if (!rec || rec.voidedAt) { close(); return; }
        rec.voidedAt = new Date().toISOString(); rec.voidReason = root.querySelector('#vAlasan').value.trim();
        Store.LS.set(HIST_KEY, hist);
        App.Changes.log('nota', rec.id, rec.no, { voidedAt: null, voidReason: null }, { voidedAt: rec.voidedAt, voidReason: rec.voidReason || null }, 'NOTA_VOID');
        if (n.id === rec.id) { n = blank(n.jenis); fill(); }
        close(); renderRiwayat(); renderFin(); toast(`${rec.no} dibatalkan (VOID)`);
      });
    });
  }

  document.addEventListener('stokchange', renderItems);
  document.addEventListener('tabshow', (e) => { if (e.detail === 'nota') { finInit(); renderFin(); renderRiwayat(); renderItems(); } });
  fill(); renderRiwayat(); finInit(); renderFin();

  document.addEventListener('datarestored', () => { const d = Store.LS.get(DRAFT_KEY, {}) || {}; n = Object.assign(blank(d.jenis), d); fill(); renderRiwayat(); finInit(); renderFin(); });
  document.addEventListener('syncapplied', () => { renderRiwayat(); finInit(); renderFin(); renderItems(); });

  App.NotaTab = { addFromStok, fromCCTV, reset() { n = blank('jual'); fill(); renderRiwayat(); finInit(); renderFin(); } };
})();
