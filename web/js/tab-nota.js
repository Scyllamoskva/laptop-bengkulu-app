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
  const SIG_KEYS = ['tanggal', 'nama', 'wa', 'alamat', 'items', 'diskon', 'tukar', 'tukarNama', 'bayar', 'metode', 'garansi', 'catatan',
    'perangkat', 'unit', 'keluhan', 'tindakan', 'jasa', 'garansiServis', 'statusKerja', 'statusBayar',
    'garansiPilih', 'catatanGaransi', 'kelengkapan', 'kelLain', 'bonus', 'bonLain', 'biayaBonus', 'qrisFee', 'qrisMode', 'showQris', 'bhs'];
  const sig = (x) => JSON.stringify(SIG_KEYS.map((k) => (x[k] == null ? null : x[k])));
  // nota lama belum punya id → beri id tetap (dipakai sinkronisasi)
  (function migrateIds() {
    const h = Store.LS.get(HIST_KEY, []);
    if (h.some((x) => !x.id)) Store.LS.set(HIST_KEY, h.map((x) => (x.id ? x : Object.assign({ id: 'nota-' + x.no + '-' + (x.saved || 0) }, x))));
  })();
  const PAY_EXTRA = () => ({ catatanGaransi: '', qrisFee: 0, qrisMode: 'toko', showQris: false });
  const blank = (jenis) => (jenis === 'servis'
    ? Object.assign({ jenis: 'servis', no: nextNo('servis'), tanggal: today(), nama: '', wa: '', alamat: '', items: [], diskon: 0, bayar: '', metode: 'Tunai', garansi: '', garansiPilih: '', catatan: '', stokIds: [],
      perangkat: 'laptop', unit: '', keluhan: '', tindakan: '', jasa: 0, garansiServis: 0, statusKerja: 'ANTRI', statusBayar: 'BELUM' }, PAY_EXTRA())
    : Object.assign({ jenis: 'jual', no: nextNo('jual'), tanggal: today(), nama: '', wa: '', alamat: '', items: [], diskon: 0, tukar: 0, tukarNama: '', bayar: '',
      metode: 'Tunai', garansi: '', garansiPilih: '1', catatan: '', stokIds: [], kelengkapan: [], kelLain: '', bonus: [], bonLain: '', biayaBonus: 0 }, PAY_EXTRA()));
  /** nota lama (sebelum PR 8): garansi berupa teks bebas & metode "Transfer Bank" → pilihan baru */
  function normalize(x) {
    if (x.garansiPilih == null) {
      const g = String(x.garansi || '').toLowerCase();
      x.garansiPilih = !g ? '' : /cctv/.test(g) ? 'cctv' : /non/.test(g) ? 'non' : /3\s*bulan/.test(g) ? '3' : /1\s*bulan/.test(g) ? '1' : '';
      if (!x.garansiPilih && g && !isServis(x)) x.catatanGaransi = x.catatanGaransi || x.garansi; // teks garansi kustom lama dipertahankan
    }
    if (x.metode === 'Transfer Bank') x.metode = 'Transfer';
    ['kelengkapan', 'bonus'].forEach((k) => { if (!Array.isArray(x[k])) x[k] = []; });
    if (x.qrisMode !== 'tagihan') x.qrisMode = 'toko';
    return x;
  }

  const draft = Store.LS.get(DRAFT_KEY, {}) || {};
  let n = normalize(Object.assign(blank(draft.jenis), draft));
  if (!n.items.length && !n.id && noDipakai(n.no)) n.no = nextNo(n.jenis);
  const F = {
    no: $('#nNo'), tanggal: $('#nTanggal'), nama: $('#nNama'), wa: $('#nWa'), alamat: $('#nAlamat'),
    diskon: $('#nDiskon'), bayar: $('#nBayar'), metode: $('#nMetode'), garansi: $('#nGaransi'), catatan: $('#nCatatan'),
    catGaransi: $('#nCatGaransi'), qrisFee: $('#nQrisFee'), qrisMode: $('#nQrisMode'), showQris: $('#nShowQris'),
    kelLain: $('#nKelLain'), bonLain: $('#nBonLain'), biayaBonus: $('#nBiayaBonus'),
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
    renderTukar();
    F.diskon.value = fmt(n.diskon) || '0'; F.bayar.value = n.bayar === '' ? '' : fmt(n.bayar) || '0';
    if (![...F.metode.options].some((o) => o.value === n.metode)) F.metode.insertAdjacentHTML('beforeend', `<option class="legacy">${esc(n.metode)}</option>`);
    F.metode.value = n.metode; F.garansi.value = n.garansiPilih || ''; F.catatan.value = n.catatan;
    F.catGaransi.value = n.catatanGaransi || '';
    F.qrisFee.value = fmt(n.qrisFee) || '0'; F.qrisMode.value = n.qrisMode || 'toko'; F.showQris.checked = !!n.showQris;
    F.kelLain.value = n.kelLain || ''; F.bonLain.value = n.bonLain || ''; F.biayaBonus.value = fmt(n.biayaBonus) || '0';
    if (sv) {
      F.perangkat.value = n.perangkat || 'laptop'; F.unit.value = n.unit || ''; F.keluhan.value = n.keluhan || ''; F.tindakan.value = n.tindakan || '';
      F.jasa.value = fmt(n.jasa) || '0'; F.garansiServis.value = String(Number(n.garansiServis) || 0);
      F.statusKerja.value = n.statusKerja || 'ANTRI'; F.statusBayar.value = n.statusBayar || 'BELUM';
    }
    $('#nLain').open = !!(String(n.alamat || '').trim() || String(n.catatanGaransi || '').trim() || String(n.catatan || '').trim());
    renderItems(); render();
  }
  /** potongan QRIS yang dibebankan ke pembeli (baris terpisah di nota) */
  const qrisTagihan = (x) => (x.metode === 'QRIS' && x.qrisMode === 'tagihan' ? num(x.qrisFee) : 0);
  /** potongan QRIS yang ditanggung toko (mengurangi laba, tidak tampil di nota) */
  const qrisToko = (x) => (x.metode === 'QRIS' && x.qrisMode !== 'tagihan' ? num(x.qrisFee) : 0);
  const totals = () => {
    const parts = n.items.reduce((a, x) => a + (Number(x.qty) || 0) * num(x.harga), 0);
    const sub = parts + (isServis(n) ? num(n.jasa) : 0);
    const qt = qrisTagihan(n);
    // tukar tambah = laptop lama pembeli dihitung sebagai bagian pembayaran (bukan diskon, laba gak berubah)
    const total = Math.max(0, sub - num(n.diskon) - num(n.tukar)) + qt;
    let bayar;
    if (isServis(n)) bayar = n.statusBayar === 'LUNAS' ? total : n.statusBayar === 'DP' ? Math.min(total, num(n.bayar)) : 0;
    else bayar = n.bayar === '' ? total : num(n.bayar);
    return { parts, sub, total, qt, bayar, sisa: Math.max(0, total - bayar), kembali: Math.max(0, bayar - total) };
  };
  /** status bayar ringkas: LUNAS | DP | BELUM */
  const payStatus = (x, t) => (isServis(x) ? (x.statusBayar || 'BELUM') : t.sisa === 0 ? 'LUNAS' : t.bayar > 0 ? 'DP' : 'BELUM');

  // ---------- jenis transaksi & teks garansi dinamis ----------
  const RE_LAPTOP = /laptop|notebook|netbook|macbook|thinkpad|ideapad|latitude|inspiron|vostro|elitebook|probook|aspire|vivobook|zenbook|\brog\b|\btuf\b|pavilion|chromebook|thinkbook/i;
  function itemKind(x) {
    if (x.kategori && App.KATEGORI[x.kategori]) return x.kategori;
    if (x.div === 'cctv' || guessDiv(x.nama) === 'cctv') return 'cctv';
    if (RE_LAPTOP.test(x.nama || '')) return 'laptop';
    return 'lain';
  }
  function kindsOf(x) { return new Set((x.items || []).filter((it) => (it.nama || '').trim()).map(itemKind)); }
  /** {laptopOnly, campuran, hasLaptop} */
  function jenisTrx(x) {
    const k = kindsOf(x);
    return { laptopOnly: k.size === 1 && k.has('laptop'), campuran: k.size > 1, hasLaptop: k.has('laptop') };
  }
  /** teks garansi di nota: Catatan Garansi (manual) → servis → pilihan garansi; "(Mesin & Part)" hanya untuk nota laptop murni */
  function garansiText(x) {
    if (String(x.catatanGaransi || '').trim()) return String(x.catatanGaransi).trim();
    if (isServis(x)) return Number(x.garansiServis) ? `Garansi Servis ${Number(x.garansiServis)} Hari` : '';
    const j = jenisTrx(x), g = x.garansiPilih;
    if (g === '1' || g === '3') return `Garansi ${g} Bulan${j.laptopOnly ? ' (Mesin & Part)' : ''}`;
    if (g === 'non') return j.laptopOnly ? 'Non Garansi (Lulus QC & Siap Pakai)' : 'Non Garansi';
    if (g === 'cctv') return 'Garansi CCTV 1 Tahun (Unit) & 1 Bulan (Instalasi)';
    return '';
  }
  /** nota bahasa Inggris (pilihan per nota, buat pembeli luar negeri) */
  const EN = (x) => !!x && x.bhs === 'en';
  function garansiTextEn(x) {
    if (String(x.catatanGaransi || '').trim()) return String(x.catatanGaransi).trim();
    if (isServis(x)) return Number(x.garansiServis) ? `${Number(x.garansiServis)}-Day Repair Warranty` : '';
    const j = jenisTrx(x), g = x.garansiPilih;
    if (g === '1' || g === '3') return `${g}-Month Warranty${j.laptopOnly ? ' (Hardware & Parts)' : ''}`;
    if (g === 'non') return j.laptopOnly ? 'No Warranty (QC Passed & Ready to Use)' : 'No Warranty';
    if (g === 'cctv') return 'CCTV Warranty: 1 Year (Unit) & 1 Month (Installation)';
    return '';
  }
  const garansiTampil = (x) => (EN(x) ? garansiTextEn(x) : garansiText(x));
  const KATA_EN = { Tunai: 'Cash', Transfer: 'Bank transfer', HP: 'Phone', Tas: 'Bag', 'Alas mouse': 'Mouse pad',
    ANTRI: 'QUEUED', PROSES: 'IN PROGRESS', SELESAI: 'DONE', DIAMBIL: 'PICKED UP' };
  const kataEn = (x, v) => (EN(x) && KATA_EN[v] ? KATA_EN[v] : v);
  const SK_GARANSI_EN = [
    'Covers functional faults only, not damage from use (drops, pressure, liquid, short circuit, broken seal).',
    'Does not cover normal wear on a used unit (light scratches, faint fungus or white spots, minor dead pixels checked at handover).',
    'Does not cover software or the OS, viruses, or data loss.',
    'We repair or replace parts first; a unit swap applies only if the same fault is still not fixed after 2 repairs (not for a change of mind).',
    'The warranty runs from the original purchase date and does not restart; bring this receipt with the seal intact.',
    'No refunds; if a swap applies, choose an equal or higher unit (paying the difference); a lower model gets no refund of the difference.',
  ];
  /** S&K garansi: hanya nota laptop murni bergaransi 1/3 bulan, tanpa Catatan Garansi manual */
  const showSK = (x) => !isServis(x) && !String(x.catatanGaransi || '').trim() && (x.garansiPilih === '1' || x.garansiPilih === '3') && jenisTrx(x).laptopOnly;
  const SK_GARANSI = [
    'Berlaku untuk kerusakan fungsi, bukan human error (jatuh, tertekan, terkena cairan, korslet, segel rusak).',
    'Tidak mencakup minus wajar unit seken (baret halus, jamur/whitespot tipis, dead pixel ringan yang sudah dicek saat terima).',
    'Tidak mencakup software/OS, virus, atau kehilangan data.',
    'Penanganan utama berupa perbaikan/ganti part; tukar unit hanya jika kendala fungsi yang sama belum tuntas setelah 2× perbaikan (bukan karena berubah pikiran).',
    'Masa garansi mengikuti tanggal beli awal (tidak diperpanjang ulang); wajib membawa nota & segel utuh.',
    'Tidak ada pengembalian dana; bila memenuhi syarat tukar, pilih unit setara atau di atasnya (bayar selisih); turun tipe tanpa pengembalian selisih.',
  ];
  /** baris Kelengkapan & Bonus (khusus transaksi unit laptop) */
  function kelBonus(x) {
    if (isServis(x) || !jenisTrx(x).hasLaptop) return null;
    const kel = (x.kelengkapan || []).concat(String(x.kelLain || '').trim() ? [String(x.kelLain).trim()] : []);
    const bon = (x.bonus || []).concat(String(x.bonLain || '').trim() ? [String(x.bonLain).trim()] : []);
    return kel.length || bon.length ? { kel, bon } : null;
  }
  // info rekening & QRIS: lokal per perangkat (Opsi), tidak pernah disimpan di record nota
  const rekening = () => Store.LS.get('dev_rekening', {}) || {};
  function payInfoHTML(x, t) {
    const st = payStatus(x, t), e = EN(x);
    if (st === 'LUNAS') return '';
    if (x.metode === 'Transfer') {
      const r = rekening();
      if (!r.no) return '';
      return `<div class="gar pay"><b>${e ? 'Transfer to:' : 'Transfer ke:'}</b> ${esc(r.bank || '')} ${esc(r.no)}${r.nama ? ` ${e ? 'acc. name' : 'a.n.'} <b>${esc(r.nama)}</b>` : ''}</div>`;
    }
    if (x.metode === 'QRIS' && x.showQris) {
      const q = Store.LS.get('dev_qris_img', '');
      return q ? `<div class="gar pay qris"><b>${e ? 'Scan QRIS to pay' : 'Scan QRIS untuk membayar'}</b><img src="${q}" alt="QRIS"></div>` : '';
    }
    return '';
  }
  const tglText = (iso, en) => { try { return new Date(iso + 'T00:00:00').toLocaleDateString(en ? 'en-GB' : 'id-ID', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return iso; } };
  const STAMP_EN = { LUNAS: 'PAID', DP: 'DEPOSIT', 'BELUM BAYAR': 'UNPAID', 'BELUM LUNAS': 'PARTLY PAID' };
  const stampOf = (x, t) => { const s = isServis(x) ? (x.statusBayar === 'LUNAS' ? ['LUNAS', ''] : x.statusBayar === 'DP' ? ['DP', 'bl'] : ['BELUM BAYAR', 'bl']) : (t.sisa === 0 ? ['LUNAS', ''] : ['BELUM LUNAS', 'bl']); return EN(x) ? [STAMP_EN[s[0]], s[1]] : s; };

  function render() {
    const t = totals();
    $('#nBarTot').textContent = rp(t.total);
    renderLabaWarn();
    const sv = isServis(n);
    const [stTxt, stCls] = stampOf(n, t);
    n.garansi = garansiText(n); // teks garansi tersimpan ikut dipakai riwayat & paket sinkron
    const e = EN(n), L = (a, b) => (e ? b : a);
    const gText = garansiTampil(n);
    document.querySelectorAll('#nBhs button').forEach((b) => b.classList.toggle('active', b.dataset.v === (e ? 'en' : '')));
    const kb = kelBonus(n);
    syncPayUI(); syncBonusUI();
    const perLine = !sv && jenisTrx(n).campuran && !String(n.catatanGaransi || '').trim();
    const lineGar = (x) => (perLine && x.garansiHari != null ? `<div class="snl">${Number(x.garansiHari) ? L(`Garansi ${Math.round(Number(x.garansiHari) / 30)} Bulan`, `${Math.round(Number(x.garansiHari) / 30)}-Month Warranty`) : L('Non Garansi', 'No Warranty')}</div>` : '');
    const rows = n.items.map((x) => `<tr><td>${esc(x.nama || '-')}${(x.sn || '').trim() ? `<div class="snl">SN: ${esc(x.sn.trim())}</div>` : ''}${lineGar(x)}<div style="color:#66708F;font-size:12px">${rp(num(x.harga))}</div></td><td class="c">${Number(x.qty) || 0}</td><td class="r">${rp((Number(x.qty) || 0) * num(x.harga))}</td></tr>`);
    if (sv && num(n.jasa)) rows.push(`<tr><td>${L('Biaya Jasa Servis', 'Repair Service Fee')}</td><td class="c">1</td><td class="r">${rp(num(n.jasa))}</td></tr>`);
    const capH = App.Cap ? App.Cap.html() : '';
    $('#notaPreview').innerHTML = `
      <div class="nh">
        <div class="lg">${ICONS.LOGO_FULL}</div>
        <div class="ad">${L('Jual Beli Laptop Seken, Printer & Part, Servis Laptop/HP/Printer & Jasa Pemasangan CCTV', 'Used Laptops, Printers & Parts, Laptop/Phone/Printer Repair & CCTV Installation')}<br>WA ${App.TOKO.wa} • TikTok/IG @${App.TOKO.tiktok}</div>
      </div>
      <div class="ttl">${sv ? L('NOTA SERVIS', 'SERVICE RECEIPT') : L('NOTA PENJUALAN', 'SALES RECEIPT')}</div>
      <div class="meta">
        <b>${L('No. Nota', 'Receipt No.')}</b><span>${esc(n.no)}</span>
        <b>${L('Tanggal', 'Date')}</b><span>${esc(tglText(n.tanggal, e))}</span>
        <b>${sv ? L('Pelanggan', 'Customer') : L('Pembeli', 'Buyer')}</b><span>${esc(n.nama || '-')}${n.wa ? ' • ' + esc(n.wa) : ''}</span>
        ${n.alamat ? `<b>${L('Alamat', 'Address')}</b><span>${esc(n.alamat)}</span>` : ''}
        ${sv ? `<b>${L('Perangkat', 'Device')}</b><span>${esc(kataEn(n, PERANGKAT[n.perangkat]) || '-')}${n.unit ? ' • ' + esc(n.unit) : ''}</span>
        <b>Status</b><span><b class="sv-st k-${esc(n.statusKerja)}">${esc(kataEn(n, n.statusKerja))}</b></span>` : ''}
        <b>${L('Pembayaran', 'Payment')}</b><span>${esc(kataEn(n, n.metode))}</span>
      </div>
      ${sv ? `<div class="sv-box">
        <div><b>${L('Keluhan', 'Problem')}:</b> ${esc(n.keluhan || '-')}</div>
        ${n.tindakan ? `<div><b>${L('Tindakan / Diagnosa', 'Work Done / Diagnosis')}:</b> ${esc(n.tindakan)}</div>` : ''}
      </div>` : ''}
      <table class="tbl">
        <thead><tr><th>${sv ? L('Part / Jasa', 'Part / Service') : L('Barang / Jasa', 'Item / Service')}</th><th class="c">Qty</th><th class="r">${L('Jumlah', 'Amount')}</th></tr></thead>
        <tbody>${rows.length ? rows.join('') : `<tr><td colspan="3" class="c">${L('Belum ada item', 'No items yet')}</td></tr>`}</tbody>
      </table>
      <div class="sum">
        <div><span>Subtotal</span><span>${rp(t.sub)}</span></div>
        ${num(n.diskon) ? `<div><span>${L('Diskon', 'Discount')}</span><span>- ${rp(num(n.diskon))}</span></div>` : ''}
        ${num(n.tukar) ? `<div><span>${L('Tukar Tambah', 'Trade-in')}${n.tukarNama ? ` (${esc(n.tukarNama)})` : ''}</span><span>- ${rp(num(n.tukar))}</span></div>` : ''}
        ${t.qt ? `<div><span>${L('Biaya Admin QRIS', 'QRIS Admin Fee')}</span><span>${rp(t.qt)}</span></div>` : ''}
        <div class="tot"><span>TOTAL</span><span>${rp(t.total)}</span></div>
        <div><span>${L('Dibayar', 'Paid')}${sv && n.statusBayar === 'DP' ? L(' (DP)', ' (Deposit)') : ''}</span><span>${rp(t.bayar)}</span></div>
        ${t.sisa ? `<div style="color:#D90429;font-weight:700"><span>${L('Sisa Pembayaran', 'Balance Due')}</span><span>${rp(t.sisa)}</span></div>` : ''}
        ${t.kembali ? `<div><span>${L('Kembalian', 'Change')}</span><span>${rp(t.kembali)}</span></div>` : ''}
        <div style="justify-content:center;margin-top:8px"><span class="stamp ${stCls}">${stTxt}</span></div>
      </div>
      ${payInfoHTML(n, t)}
      ${gText ? `<div class="gar">🛡️ ${esc(gText)}${sv && Number(n.garansiServis) && !String(n.catatanGaransi || '').trim() ? L(' (sejak unit diambil, untuk kerusakan yang sama)', ' (from pick-up, for the same fault)') : ''}</div>` : sv ? `<div class="gar">${L('Servis tanpa garansi', 'No repair warranty')}</div>` : ''}
      ${showSK(n) ? `<div class="sk"><b>${L('Syarat &amp; Ketentuan Garansi', 'Warranty Terms &amp; Conditions')}</b><ol>${(e ? SK_GARANSI_EN : SK_GARANSI).map((x) => `<li>${esc(x)}</li>`).join('')}</ol></div>` : ''}
      ${kb ? `<div class="gar kel">${kb.kel.length ? `📦 <b>${L('Kelengkapan', 'Included')}:</b> ${esc(kb.kel.map((v) => kataEn(n, v)).join(', '))}` : ''}${kb.kel.length && kb.bon.length ? '<br>' : ''}${kb.bon.length ? `🎁 <b>Bonus:</b> ${esc(kb.bon.map((v) => kataEn(n, v)).join(', '))} <i>${L('(bonus tidak termasuk garansi unit)', '(bonus items are not covered by the unit warranty)')}</i>` : ''}</div>` : ''}
      ${n.catatan ? `<div class="gar" style="background:#FFF7E6;color:#7A5200">📝 ${esc(n.catatan)}</div>` : ''}
      <div class="sign${capH ? ' ber-cap' : ''}">
        <div class="sg"><div class="sl">${sv ? L('Pelanggan', 'Customer') : L('Pembeli', 'Buyer')}</div><div class="sp">${App.TtdPembeli ? App.TtdPembeli.html(n.ttdPembeli) : ''}</div><div class="ln"></div><div class="sn">${n.nama ? esc(n.nama) : '(..............................)'}</div></div>
        <div class="sg"><div class="sl">${L('Hormat Kami', 'Sincerely')}</div>${capH}<div class="sp">${App.Ttd ? App.Ttd.html() : ''}</div><div class="ln"></div><div class="sn">Laptop Bengkulu</div></div>
      </div>
      <div class="nf">${e ? (sv ? 'Thank you for trusting Laptop Bengkulu with your repair 🙏<br>Bring this receipt when you pick up the unit or claim the repair warranty.<br>Units not picked up within 30 days are not the store\'s responsibility.'
    : 'Thank you for shopping at Laptop Bengkulu 🙏<br>Keep this receipt as your proof of warranty.<br>Purchased items cannot be exchanged or returned, except for warranty claims.')
    : sv ? 'Terima kasih telah mempercayakan servis di Laptop Bengkulu 🙏<br>Bawa nota ini saat mengambil unit / klaim garansi servis.<br>Unit yang tidak diambil lebih dari 30 hari di luar tanggung jawab toko.'
    : 'Terima kasih telah berbelanja di Laptop Bengkulu 🙏<br>Simpan nota ini sebagai bukti garansi.<br>Barang yang sudah dibeli tidak dapat ditukar/dikembalikan kecuali klaim garansi.'}</div>`;
    pbLabel();
    Store.LS.set(DRAFT_KEY, n);
  }

  // ---------- metode bayar QRIS & kelengkapan/bonus ----------
  function syncPayUI() {
    const q = n.metode === 'QRIS';
    $('#nQrisBox').hidden = !q;
    if (!q) return;
    const t = totals();
    $('#nQrisHint').textContent = n.qrisMode === 'tagihan'
      ? 'Ditambahkan ke tagihan pembeli sebagai baris terpisah di nota.'
      : 'Ditanggung toko: total tagihan pembeli tetap, tidak tampil di nota/PNG/PDF, mengurangi laba bersih di rekap.';
    const unpaid = payStatus(n, t) !== 'LUNAS';
    $('#nShowQrisRow').hidden = !unpaid;
  }
  function syncBonusUI() {
    const show = !isServis(n) && jenisTrx(n).hasLaptop;
    $('#nBonusBox').hidden = !show;
    if (!show) return;
    document.querySelectorAll('#nKelChips .chip-btn').forEach((b) => b.classList.toggle('active', (n.kelengkapan || []).includes(b.dataset.v)));
    document.querySelectorAll('#nBonChips .chip-btn').forEach((b) => b.classList.toggle('active', (n.bonus || []).includes(b.dataset.v)));
  }
  const toggleChip = (key) => (e) => {
    const b = e.target.closest('.chip-btn'); if (!b) return;
    const arr = n[key] = Array.isArray(n[key]) ? n[key] : [];
    const i = arr.indexOf(b.dataset.v); if (i >= 0) arr.splice(i, 1); else arr.push(b.dataset.v);
    render();
  };
  $('#nKelChips').addEventListener('click', toggleChip('kelengkapan'));
  $('#nBhs').addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-v]'); if (!b) return;
    if (b.dataset.v === 'en') n.bhs = 'en'; else delete n.bhs;
    render(); toast(b.dataset.v === 'en' ? 'Nota pakai bahasa Inggris' : 'Nota pakai bahasa Indonesia');
  });
  $('#nBonChips').addEventListener('click', toggleChip('bonus'));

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
  // peringatan harga di bawah modal / untung tipis per item (hanya pemilik)
  function labaItems() {
    if (!App.lihatModal()) return [];
    return n.items.map((x) => {
      const s = x.stokId ? App.Stok.get(x.stokId) : null;
      const kat = x.kategori || (s ? App.kat(s) : 'lain');
      return Object.assign({ nama: x.nama || 'Item' }, App.cekLaba(num(x.harga), modalItem(x), kat));
    }).filter((x) => x.k);
  }
  function renderLabaWarn() {
    const el = $('#nLabaWarn'); if (!el) return;
    const L = labaItems();
    el.hidden = !L.length;
    el.innerHTML = L.map((x) => `<div class="${x.k}">${x.k === 'rugi' ? `⚠️ <b>${esc(x.nama)}</b>: di bawah modal, rugi ${rp(-x.laba)}` : `<b>${esc(x.nama)}</b>: untung tipis ${rp(x.laba)}`}</div>`).join('');
  }
  let rugiOk = null;
  $('#nItems').addEventListener('input', (e) => {
    const row = e.target.closest('.item-row'); if (!row) return;
    const k = e.target.dataset.k; const it = n.items[+row.dataset.i];
    if (k === 'harga') { it.harga = num(e.target.value); e.target.value = fmt(it.harga); }
    else it[k] = e.target.value;
    render();
  });
  // PR 11: peringatan bila harga di bawah batas nego terendah (hanya pemilik)
  $('#nItems').addEventListener('change', (e) => {
    if (e.target.dataset.k !== 'harga') return;
    const row = e.target.closest('.item-row'); if (!row) return;
    const it = n.items[+row.dataset.i]; if (!it || !it.stokId) return;
    const s = App.Stok.get(it.stokId); const min = s && Number(s.hargaMin);
    const owner = !document.body.classList.contains('hide-modal');
    if (min && owner && Number(it.harga) < min) toast('⚠️ Harga di bawah batas nego terendah (' + rp(min) + ')');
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
    if (!isServis(n) && k === 'laptop') n.garansiPilih = it.garansi === 'non' ? 'non' : it.garansi === '3' ? '3' : '1';
    fill(); toast('Ditambahkan ke nota');
  }
  /** dari kartu Stok (tombol Nota / "Buat Nota" setelah SOLD): nota lama yang sudah tersimpan → mulai nota baru dulu */
  function dariStok(it) {
    if (!it) return;
    if (isServis(n) || (adaIsi() && !belumDisimpan()) || (!adaIsi() && n.id)) { n = blank('jual'); }
    addFromStok(it);
  }
  function fromCCTV(d) {
    n = blank('jual');
    Object.assign(n, { nama: d.nama || '', wa: d.wa || '', alamat: d.alamat || '', items: d.items, diskon: d.diskon || 0,
      garansiPilih: 'cctv' });
    fill(); toast('RAB CCTV dipindahkan ke nota');
  }

  const bindTxt = (el, k) => el.addEventListener('input', () => { n[k] = el.value; render(); });
  // ---------- isi pembeli lama: saran nama dari daftar konsumen, nomor WA & alamat ikut terisi ----------
  const saranBox = $('#nNamaSaran');
  let saranData = [];
  function saranTampil() {
    const q = F.nama.value.trim().toLowerCase();
    if (q.length < 2 || document.activeElement !== F.nama) { saranBox.hidden = true; return; }
    const qd = q.replace(/[^0-9]/g, '');
    saranData = konsumenList().filter((c) => c.wa || c.nama).filter((c) => {
      const nm = [c.nama].concat(c.names).join(' ').toLowerCase();
      return nm.split(/\s+/).some((w) => w.startsWith(q)) || nm.includes(q) || (qd.length >= 4 && c.wa.includes(qd));
    }).filter((c) => !(c.nama.toLowerCase() === q && normWA(F.wa.value) === c.wa)).slice(0, 5);
    saranBox.innerHTML = saranData.map((c, i) => `<button type="button" data-i="${i}"><b>${esc(c.nama)}</b><small>${c.wa ? esc(fmtWA(c.wa)) : 'tanpa nomor'} • ${c.notas.length} transaksi</small></button>`).join('');
    saranBox.hidden = !saranData.length;
  }
  F.nama.addEventListener('input', saranTampil);
  F.nama.addEventListener('focus', saranTampil);
  F.nama.addEventListener('blur', () => setTimeout(() => { saranBox.hidden = true; }, 200));
  saranBox.addEventListener('pointerdown', (e) => e.preventDefault()); // jangan tutup keyboard sebelum dipilih
  saranBox.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-i]'); if (!b) return;
    const c = saranData[+b.dataset.i]; if (!c) return;
    const akhir = c.notas[0] || {};
    n.nama = F.nama.value = c.nama;
    if (c.wa) { n.wa = F.wa.value = '0' + c.wa.replace(/^62/, ''); }
    if (!String(n.alamat || '').trim() && akhir.alamat) n.alamat = F.alamat.value = akhir.alamat;
    saranBox.hidden = true; render();
    toast(`Data ${c.nama} diisi dari transaksi sebelumnya`);
  });
  if (App.Kontak) App.Kontak.pasang(F.nama, F.wa);
  bindTxt(F.no, 'no'); bindTxt(F.nama, 'nama'); bindTxt(F.wa, 'wa'); bindTxt(F.alamat, 'alamat'); bindTxt(F.catatan, 'catatan');
  bindTxt(F.unit, 'unit'); bindTxt(F.keluhan, 'keluhan'); bindTxt(F.tindakan, 'tindakan');
  F.tanggal.addEventListener('change', () => { n.tanggal = F.tanggal.value; render(); });
  F.metode.addEventListener('change', () => { n.metode = F.metode.value; render(); });
  F.garansi.addEventListener('change', () => { n.garansiPilih = F.garansi.value; render(); });
  bindTxt(F.catGaransi, 'catatanGaransi'); bindTxt(F.kelLain, 'kelLain'); bindTxt(F.bonLain, 'bonLain');
  F.qrisMode.addEventListener('change', () => { n.qrisMode = F.qrisMode.value; render(); });
  F.showQris.addEventListener('change', () => {
    n.showQris = F.showQris.checked;
    if (n.showQris && !Store.LS.get('dev_qris_img', '')) toast('Gambar QRIS belum diunggah di tab Opsi → Info Rekening & QRIS');
    render();
  });
  App.bindRupiahInput(F.qrisFee, () => { n.qrisFee = num(F.qrisFee.value); render(); });
  App.bindRupiahInput(F.biayaBonus, () => { n.biayaBonus = num(F.biayaBonus.value); render(); });
  F.perangkat.addEventListener('change', () => { n.perangkat = F.perangkat.value; render(); });
  F.garansiServis.addEventListener('change', () => { n.garansiServis = Number(F.garansiServis.value) || 0; render(); });
  F.statusKerja.addEventListener('change', () => { n.statusKerja = F.statusKerja.value; render(); });
  F.statusBayar.addEventListener('change', () => { n.statusBayar = F.statusBayar.value; render(); });
  App.bindRupiahInput(F.diskon, () => { n.diskon = num(F.diskon.value); render(); });
  // ---- tukar tambah (laptop lama pembeli jadi potongan pembayaran) ----
  function renderTukar() {
    const row = $('#nTukarRow'); if (!row) return;
    row.hidden = isServis(n);
    const ada = !!num(n.tukar);
    $('#nTukarInfo').innerHTML = ada ? `<b>${esc(n.tukarNama || 'Laptop lama')}</b> − ${rp(num(n.tukar))}` : '';
    $('#nTukarHapus').hidden = !ada;
    $('#nTukarBtn').textContent = ada ? '🔁 Ubah Tukar Tambah' : '🔁 Tukar Tambah';
  }
  if ($('#nTukarBtn')) {
    $('#nTukarBtn').addEventListener('click', () => App.Tukar.buka({
      awal: n.tukarInput ? Object.assign({}, n.tukarInput, { nilai: n.tukar }) : null,
      onPakai(x) {
        n.tukar = x.nilai; n.tukarNama = x.nama; n.tukarInput = { nama: x.nama, cpu: x.cpu, ram: x.ram, ssd: x.ssd };
        renderTukar(); render();
        App.toast(`Tukar tambah ${rp(x.nilai)} masuk nota`, null, { teks: 'Masukin ke Stok', fn: () => App.Tukar.keStok(Object.assign({ pembeli: n.nama, wa: n.wa }, x)) });
      },
    }));
    $('#nTukarHapus').addEventListener('click', () => { n.tukar = 0; n.tukarNama = ''; delete n.tukarInput; renderTukar(); render(); });
  }
  App.bindRupiahInput(F.jasa, () => { n.jasa = num(F.jasa.value); render(); });
  F.bayar.addEventListener('input', () => {
    if (F.bayar.value.trim() === '') n.bayar = ''; else { n.bayar = num(F.bayar.value); F.bayar.value = fmt(n.bayar) || '0'; }
    render();
  });

  function waText() {
    if (EN(n)) return waTextEn();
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
    if (num(n.tukar)) L.push(`Tukar tambah${n.tukarNama ? ` (${n.tukarNama})` : ''}: - ${rp(num(n.tukar))}`);
    if (t.qt) L.push(`Biaya Admin QRIS: ${rp(t.qt)}`);
    L.push(`*TOTAL: ${rp(t.total)}*`);
    L.push(`Dibayar (${n.metode}): ${rp(t.bayar)}`);
    if (t.sisa) L.push(`*Sisa: ${rp(t.sisa)}*`); else L.push('Status bayar: *LUNAS* ✅');
    const st = payStatus(n, t), rk = rekening();
    if (st !== 'LUNAS' && n.metode === 'Transfer' && rk.no) L.push(`🏦 Transfer ke: ${rk.bank || ''} ${rk.no}${rk.nama ? ' a.n. ' + rk.nama : ''}`);
    const gt = garansiText(n);
    if (gt) L.push('', `🛡️ ${gt}`);
    const kb = kelBonus(n);
    if (kb && kb.kel.length) L.push(`📦 Kelengkapan: ${kb.kel.join(', ')}`);
    if (kb && kb.bon.length) L.push(`🎁 Bonus: ${kb.bon.join(', ')} (tidak termasuk garansi unit)`);
    if (n.catatan) L.push(`📝 ${n.catatan}`);
    L.push('', sv ? 'Terima kasih telah servis di Laptop Bengkulu 🙏' : 'Terima kasih telah berbelanja di Laptop Bengkulu 🙏', `📞 ${App.TOKO.wa} | TikTok/IG @${App.TOKO.tiktok}`);
    return L.join('\n');
  }
  /** teks WA nota versi bahasa Inggris */
  function waTextEn() {
    const t = totals();
    const sv = isServis(n);
    const L = [sv ? '*SERVICE RECEIPT*' : '*SALES RECEIPT*', '*LAPTOP BENGKULU* 🧾', '',
      `No: ${n.no}`, `Date: ${tglText(n.tanggal, true)}`, `${sv ? 'Customer' : 'Buyer'}: ${n.nama || '-'}`, ''];
    if (sv) {
      L.push(`🔧 Device: ${kataEn(n, PERANGKAT[n.perangkat]) || '-'}${n.unit ? ' – ' + n.unit : ''}`, `Problem: ${n.keluhan || '-'}`);
      if (n.tindakan) L.push(`Work done: ${n.tindakan}`);
      L.push(`Status: *${kataEn(n, n.statusKerja)}*`, '');
    }
    n.items.forEach((x, i) => L.push(`${i + 1}. ${x.nama}${(x.sn || '').trim() ? `\n    SN: ${x.sn.trim()}` : ''}\n    ${Number(x.qty) || 0} x ${rp(num(x.harga))} = *${rp((Number(x.qty) || 0) * num(x.harga))}*`));
    if (sv && num(n.jasa)) L.push(`${n.items.length + 1}. Repair service fee = *${rp(num(n.jasa))}*`);
    L.push('');
    L.push(`Subtotal: ${rp(t.sub)}`);
    if (num(n.diskon)) L.push(`Discount: - ${rp(num(n.diskon))}`);
    if (num(n.tukar)) L.push(`Trade-in${n.tukarNama ? ` (${n.tukarNama})` : ''}: - ${rp(num(n.tukar))}`);
    if (t.qt) L.push(`QRIS admin fee: ${rp(t.qt)}`);
    L.push(`*TOTAL: ${rp(t.total)}*`);
    L.push(`Paid (${kataEn(n, n.metode)}): ${rp(t.bayar)}`);
    if (t.sisa) L.push(`*Balance due: ${rp(t.sisa)}*`); else L.push('Payment status: *PAID* ✅');
    const st = payStatus(n, t), rk = rekening();
    if (st !== 'LUNAS' && n.metode === 'Transfer' && rk.no) L.push(`🏦 Transfer to: ${rk.bank || ''} ${rk.no}${rk.nama ? ' acc. name ' + rk.nama : ''}`);
    const gt = garansiTextEn(n);
    if (gt) L.push('', `🛡️ ${gt}`);
    const kb = kelBonus(n);
    if (kb && kb.kel.length) L.push(`📦 Included: ${kb.kel.map((v) => kataEn(n, v)).join(', ')}`);
    if (kb && kb.bon.length) L.push(`🎁 Bonus: ${kb.bon.map((v) => kataEn(n, v)).join(', ')} (not covered by the unit warranty)`);
    if (n.catatan) L.push(`📝 ${n.catatan}`);
    L.push('', sv ? 'Thank you for trusting Laptop Bengkulu with your repair 🙏' : 'Thank you for shopping at Laptop Bengkulu 🙏', `📞 ${App.TOKO.wa} | TikTok/IG @${App.TOKO.tiktok}`);
    return L.join('\n');
  }
  const adaIsi = () => n.items.length || (isServis(n) && (n.keluhan || num(n.jasa)));

  $('#nKirimWa').addEventListener('click', () => {
    if (!adaIsi()) { toast('Tambahkan item / keluhan dulu'); return; }
    App.openWA(waText(), n.wa);
  });
  const ttdBtn = $('#nTtd');
  const ttdLabel = () => { if (ttdBtn) ttdBtn.textContent = App.Ttd && App.Ttd.aktif() ? '✍️ Ganti tanda tangan di nota' : '✍️ Pasang tanda tangan lu di nota'; };
  if (ttdBtn && App.Ttd) { ttdBtn.hidden = false; ttdBtn.addEventListener('click', () => App.Ttd.buka()); ttdLabel(); }
  // tanda tangan pembeli/pelanggan: per nota (ikut tersimpan di riwayat nota)
  const pbBtn = $('#nTtdPb');
  function pbLabel() {
    const pbBtn = document.getElementById('nTtdPb'); // dipanggil dari render(), bisa sebelum baris ini jalan
    if (!pbBtn || !App.TtdPembeli) return;
    const siapa = isServis(n) ? 'pelanggan' : 'pembeli';
    pbBtn.hidden = false;
    const sudah = App.TtdPembeli.valid(n.ttdPembeli);
    const lbl = sudah ? `✍️ Ganti tanda tangan ${siapa}` : `✍️ Minta tanda tangan ${siapa}`;
    if (pbBtn.dataset.lbl !== lbl) { pbBtn.dataset.lbl = lbl; pbBtn.textContent = lbl; } // render() sering dipanggil: jangan bikin ikon kedip
    pbBtn.classList.toggle('sudah', sudah);
  }
  if (pbBtn && App.TtdPembeli) pbBtn.addEventListener('click', () => {
    App.TtdPembeli.minta(isServis(n) ? 'Pelanggan' : 'Pembeli', n.ttdPembeli, (img) => {
      if (img) { n.ttdPembeli = img; n.ttdPembeliAt = new Date().toISOString(); } else { delete n.ttdPembeli; delete n.ttdPembeliAt; }
      render();
    });
  });
  const capCb = $('#nCap');
  if (capCb && App.Cap) {
    $('#nCapRow').hidden = false; capCb.checked = App.Cap.aktif();
    capCb.addEventListener('change', () => { App.Cap.set(capCb.checked); toast(capCb.checked ? 'Cap toko dipasang di nota' : 'Cap toko dilepas dari nota'); });
  }
  document.addEventListener('lb-ttd', () => { ttdLabel(); if (capCb && App.Cap) capCb.checked = App.Cap.aktif(); render(); });
  // pastikan gambar cap sudah jadi sebelum nota dijadikan gambar/PDF
  async function capDulu() { if (App.Cap && App.Cap.aktif() && !App.Cap.html()) { await Promise.race([App.Cap.siap(), new Promise((r) => setTimeout(r, 3000))]); render(); } }
  $('#nSimpanGambar').addEventListener('click', async () => {
    App.loading(true, 'Membuat gambar nota...');
    try {
      await capDulu();
      const url = await App.elementToPNG($('#notaPreview'));
      await App.saveImage(url, `Nota_${App.slug(n.no)}.png`);
    } catch (e) { toast('Gagal: ' + e.message); }
    finally { App.loading(false); }
  });

  // ---------- simpan ----------
  $('#nBarSimpan').addEventListener('click', () => $('#nSimpan').click());
  $('#nSimpan').addEventListener('click', () => {
    if (!adaIsi()) { toast(isServis(n) ? 'Isi keluhan atau biaya jasa dulu' : 'Tambahkan item dulu'); return; }
    if (isServis(n)) simpanServis(); else simpanJual();
  });
  function simpanJual() {
    const rugi = labaItems().filter((x) => x.k === 'rugi');
    if (rugi.length && rugiOk !== sig(n)) {
      toast(`⚠️ ${rugi.length > 1 ? rugi.length + ' barang' : rugi[0].nama} di bawah modal (rugi ${rp(-rugi.reduce((a, x) => a + x.laba, 0))})`, null,
        { teks: 'Tetap simpan', fn: () => { rugiOk = sig(n); simpanJual(); } });
      return;
    }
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
    if ((n.statusKerja === 'SELESAI' || n.statusKerja === 'DIAMBIL') && !n.tglSelesai) n.tglSelesai = n.tglDiambil || today();
    if (n.statusKerja !== 'SELESAI' && n.statusKerja !== 'DIAMBIL') delete n.tglSelesai;
    const lunas = n.statusBayar === 'LUNAS';
    const adaPart = (n.stokIds || []).some((id) => { const s = App.Stok.get(id); return s && App.kat(s) !== 'laptop'; });
    const tawar = lunas && adaPart && !(before && before.stokDitawarkan);
    const rec = JSON.parse(JSON.stringify(Object.assign({}, before || {}, n, { jenis: 'servis', id: before ? before.id : Store.uid(), total: t.total, sub: t.sub, lunas,
      saved: before ? before.saved : Date.now(), updatedAt: Date.now() })));
    if (tawar) rec.stokDitawarkan = true;
    if (!rec.cekKode) rec.cekKode = kodeCek(); // kode link cek status servis buat pelanggan
    // status mundur (mis. DIAMBIL → SELESAI): tanggal & tanda lunas lama jangan kebawa dari record sebelumnya
    if (!rec.tglDiambil || rec.statusKerja !== 'DIAMBIL') delete rec.tglDiambil;
    if (!rec.tglSelesai || (rec.statusKerja !== 'SELESAI' && rec.statusKerja !== 'DIAMBIL')) delete rec.tglSelesai;
    if (!lunas) delete rec.lunasAt;
    rec.items.forEach((x) => { x.div = 'servis'; });
    if (before) { hist[i] = rec; App.Changes.log('nota', rec.id, rec.no, before, rec, 'SERVIS_UPDATE'); }
    else { hist.unshift(rec); App.Changes.log('nota', rec.id, rec.no, null, rec, 'SERVIS_BARU'); }
    Store.LS.set(HIST_KEY, hist);
    n = Object.assign({}, rec);
    fill(); renderRiwayat(); renderFin();
    if (App.Katalog && App.Katalog.servisBerubah) App.Katalog.servisBerubah();
    if (tawar && tawarStok(rec)) return;
    const baruSelesai = rec.statusKerja === 'SELESAI' && (!before || before.statusKerja !== 'SELESAI') && String(rec.wa || '').trim();
    const kirimLink = !before && !baruSelesai && String(rec.wa || '').trim() && App.Katalog && App.Katalog.siapServis && App.Katalog.siapServis();
    toast(before ? `Servis ${rec.no} diperbarui (${rec.statusKerja} • ${rec.statusBayar})` : `Servis ${rec.no} disimpan • status bisa diperbarui kapan saja`,
      null, baruSelesai ? { teks: 'Kabari WA', fn: () => kabariSelesai(rec) } : kirimLink ? { teks: 'Kirim link status', fn: () => linkStatusSheet(rec) } : null);
  }

  // ---------- link cek status servis buat pelanggan (halaman /s/<kode> di server katalog) ----------
  const kodeCek = () => {
    if (App.Katalog && App.Katalog.kodeServis) return App.Katalog.kodeServis();
    const a = new Uint8Array(10); crypto.getRandomValues(a); return [...a].map((x) => 'abcdefghjkmnpqrstuvwxyz23456789'[x % 31]).join('');
  };
  async function linkStatusSheet(x0) {
    const K = App.Katalog;
    if (!K || !K.siapServis()) { toast('Terbitkan Katalog Online dulu (Opsi → Katalog Online), baru link status servis bisa dipakai'); return; }
    const hist = Store.LS.get(HIST_KEY, []);
    const rec = hist.find((h) => h.id === x0.id); if (!rec) return;
    if (!rec.cekKode) {
      rec.cekKode = kodeCek(); rec.updatedAt = Date.now(); Store.LS.set(HIST_KEY, hist);
      App.Changes.log('nota', rec.id, rec.no, { cekKode: null }, { cekKode: rec.cekKode }, 'SERVIS_UPDATE');
      if (n.id === rec.id) n.cekKode = rec.cekKode;
    }
    const link = K.linkServis(rec) + (EN(rec) ? '?lang=en' : '');
    let err = '';
    App.loading(true, 'Menyiapkan link status…');
    try { await K.kirimServis(); } catch (e) { err = e.message; } finally { App.loading(false); }
    const unit = [PERANGKAT[rec.perangkat] || 'Unit', rec.unit].filter(Boolean).join(' ');
    const teks = EN(rec)
      ? `Hi ${String(rec.nama || '').trim() || 'there'}, here is the link to check the repair status of your ${String(rec.unit || '').trim() || (kataEn(rec, PERANGKAT[rec.perangkat]) || 'unit').toLowerCase()} at ${App.TOKO.nama}:\n${link}\n\nThe page updates by itself while the unit is being repaired and when it is done. Thank you 🙏`
      : `Halo ${String(rec.nama || '').trim() || 'Kak'}, ini link buat cek status servis ${unit} di ${App.TOKO.nama}:\n${link}\n\nHalamannya ikut berubah sendiri waktu unitnya dikerjakan dan selesai. Terima kasih 🙏`;
    const adaWA = !!String(rec.wa || '').trim();
    App.sheet('🔗 Link Status Servis', `
      <p class="hint">Pelanggan buka link ini buat lihat servisnya lagi <b>antre</b>, <b>dikerjakan</b>, <b>selesai</b>, atau <b>sudah diambil</b>. Yang tampil cuma unit, keluhan, pengerjaan, tanggal, dan biaya. Nama dan nomor pelanggan gak ikut.</p>
      ${err ? `<p class="isr-msg bad">⚠️ ${esc(err)} Link-nya baru bisa dibuka pelanggan setelah kekirim.</p>` : ''}
      <div class="sv-link" id="slLink">${esc(link)}</div>
      <div class="action-row mt">${adaWA ? '<button class="btn green sl-wa" id="slWA" type="button">Kirim ke WA pelanggan</button>' : ''}<button class="btn ghost" id="slSalin" type="button">📋 Salin link</button><button class="btn ghost" id="slBuka" type="button">Buka</button></div>
      ${adaWA ? '' : '<p class="hint">Nomor WA pelanggan belum diisi, jadi salin link-nya lalu kirim manual.</p>'}`,
    (root) => {
      const wa = root.querySelector('#slWA'); if (wa) wa.addEventListener('click', () => App.openWA(teks, rec.wa));
      root.querySelector('#slSalin').addEventListener('click', () => K.salin(teks, 'Pesan + link status disalin'));
      root.querySelector('#slBuka').addEventListener('click', () => K.buka(link));
    });
  }

  /** Pesan WA ke pelanggan servis: unit sudah selesai & bisa diambil (dikirim manual lewat WhatsApp) */
  function teksSelesai(x) {
    const unit = [PERANGKAT[x.perangkat] || 'Unit', x.unit].filter(Boolean).join(' ');
    const total = num(x.total), sudah = x.statusBayar === 'LUNAS' ? total : x.statusBayar === 'DP' ? Math.min(total, num(x.bayar)) : 0;
    if (EN(x)) {
      const E = [`Hi ${String(x.nama || '').trim() || 'there'}, your ${String(x.unit || '').trim() || (kataEn(x, PERANGKAT[x.perangkat]) || 'unit').toLowerCase()} at ${App.TOKO.nama} is *DONE* and ready for pick up. 🙏`, ''];
      if (x.tindakan) E.push(`🔧 Work done: ${x.tindakan}`);
      E.push(`🧾 Service no.: ${x.no}`);
      if (total) E.push(sudah >= total ? `💰 Total: ${rp(total)} (PAID)` : `💰 Total: ${rp(total)}${sudah ? ` • paid ${rp(sudah)}` : ''} • balance due *${rp(total - sudah)}*`);
      if (Number(x.garansiServis)) E.push(`🛡️ ${Number(x.garansiServis)}-day repair warranty, starting at pick up`);
      E.push('', 'Thank you 🙏', `${App.TOKO.nama} • ${App.TOKO.wa}`);
      return E.join('\n');
    }
    const L = [`Halo ${String(x.nama || '').trim() || 'Kak'}, ${unit} yang diservis di ${App.TOKO.nama} sudah *SELESAI* dan bisa diambil. 🙏`, ''];
    if (x.tindakan) L.push(`🔧 Pengerjaan: ${x.tindakan}`);
    L.push(`🧾 No. Servis: ${x.no}`);
    if (total) L.push(sudah >= total ? `💰 Total: ${rp(total)} (LUNAS)` : `💰 Total: ${rp(total)}${sudah ? ` • sudah dibayar ${rp(sudah)}` : ''} • sisa *${rp(total - sudah)}*`);
    if (Number(x.garansiServis)) L.push(`🛡️ Garansi servis ${Number(x.garansiServis)} hari mulai saat diambil`);
    L.push('', 'Terima kasih 🙏', `${App.TOKO.nama} • ${App.TOKO.wa}`);
    return L.join('\n');
  }
  const KABARI_KEY = 'dev_kabari';
  function kabariSelesai(x) {
    if (!String(x.wa || '').trim()) { toast('Nomor WA pelanggan belum diisi'); return; }
    const kb = Store.LS.get(KABARI_KEY, {});
    const lagi = !!kb[x.id];
    App.openWA(lagi ? teksSelesai(x).replace(/^Halo ([^,]*), /, 'Halo $1, mengingatkan lagi: ').replace(/^Hi ([^,]*), /, 'Hi $1, just a friendly reminder: ') : teksSelesai(x), x.wa);
    kb[x.id] = Date.now(); Store.LS.set(KABARI_KEY, kb);
    setTimeout(renderRiwayat, 300);
  }
  /** berapa hari servis SELESAI belum diambil (0 bila bukan) */
  const hariBelumDiambil = (x) => {
    if (!isServis(x) || notaVoid(x) || x.statusKerja !== 'SELESAI') return 0;
    const t = Date.parse((x.tglSelesai || '') + 'T00:00:00') || x.updatedAt || 0;
    return t ? Math.floor((Date.now() - t) / 864e5) : 0;
  };

  // ---------- 13: minta testimoni ke pembeli lewat WA → poster testimoni ----------
  const TESTI_KEY = 'dev_testi_minta';
  const teksMintaTesti = (x) => {
    if (EN(x)) {
      const u = ((x.items || [])[0] || {}).nama || 'your laptop';
      return [`Hi ${String(x.nama || '').trim() || 'there'}, thank you for buying ${u} from ${App.TOKO.nama} 🙏`, '',
        'How is it going so far? Could you share 1–2 sentences about your experience? We would love to feature it as a testimonial (first name & city is enough).', '',
        'Thank you so much 🙏'].join('\n');
    }
    const unit = ((x.items || [])[0] || {}).nama || 'laptopnya';
    return [`Halo ${String(x.nama || '').trim() || 'Kak'}, terima kasih sudah belanja ${unit} di ${App.TOKO.nama} 🙏`, '',
      'Gimana unitnya sejauh ini? Boleh minta 1–2 kalimat kesan Kakak? Mau kami pajang sebagai testimoni (cukup nama depan & kota).', '',
      'Terima kasih banyak 🙏'].join('\n');
  };
  function testiSheet(x) {
    const sudah = Store.LS.get(TESTI_KEY, {})[x.id];
    App.sheet(`Testimoni dari ${x.nama || 'pembeli'}`, `
      <p class="hint">1. Minta kesannya lewat WA.${sudah ? ` <b>Sudah diminta ${esc(new Date(sudah).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }))}.</b>` : ''}</p>
      <button type="button" class="btn green small" id="tsWa">💬 ${sudah ? 'Minta lagi' : 'Minta'} lewat WA</button>
      <p class="hint mt">2. Kalau sudah dibalas, tempel balasannya di sini.</p>
      <textarea id="tsTeks" rows="4" placeholder="Tempel balasan pembeli…"></textarea>
      <div class="action-row"><button type="button" class="btn navy" id="tsPoster">⭐ Bikin Poster Testimoni</button></div>`, (root, close) => {
      root.querySelector('#tsWa').addEventListener('click', () => {
        const m = Store.LS.get(TESTI_KEY, {}); m[x.id] = Date.now(); Store.LS.set(TESTI_KEY, m);
        App.openWA(teksMintaTesti(x), x.wa);
      });
      root.querySelector('#tsPoster').addEventListener('click', () => {
        close(); App.PosterTab.testiDariNota(x, root.querySelector('#tsTeks').value);
      });
    });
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
        root.querySelectorAll('input[data-sold]:checked').forEach((cb) => { const it = App.Stok.get(cb.dataset.sold); if (it) { it.status = 'terjual'; it.lakuDi = 'sendiri'; App.Stok.upsert(it); c++; } });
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
    await capDulu();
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
  const hariNota = (nota) => {
    const g = nota.garansiPilih;
    if (g === '1') return 30; if (g === '3') return 90; if (g === 'cctv') return 365; if (g === 'non') return 0;
    return hariGaransiNota(nota.garansi);
  };
  const garansiItem = (nota, x) => hitungGaransi(x.garansiHari != null ? Number(x.garansiHari) : hariNota(nota), nota.tanggal);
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
    const hb = hariBelumDiambil(x);
    return `<div class="riwayat-item ${vd ? 'void' : ''} ${isServis(x) ? 'servis' : ''}" data-i="${i}">
      <div class="i"><b>${esc(x.no)}</b> – ${esc(x.nama || '-')}${st}${hb >= 2 ? `<span class="rw-st lama">⏳ Belum diambil ${hb} hari</span>` : ''}
        <div>${esc(tglText(x.tanggal))} • ${rp(x.total)}</div>
        ${vd ? `<div class="vr">Dibatalkan ${esc(new Date(x.voidedAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }))}${x.voidReason ? ': ' + esc(x.voidReason) : ''}</div>` : `<div class="gl">${gl}</div>`}</div>
      <div class="rw-aksi">${!vd && isServis(x) && x.statusKerja === 'SELESAI' && x.wa ? `<button class="btn small green" data-a="kabari" title="Kirim WA: servis selesai, bisa diambil">${Store.LS.get(KABARI_KEY, {})[x.id] ? 'Kabari WA lagi' : 'Kabari WA'}</button>` : ''}
      ${!vd && isServis(x) && x.statusKerja !== 'DIAMBIL' ? '<button class="btn small ghost" data-a="cek" title="Link buat pelanggan cek status servisnya">🔗 Link status</button>' : ''}
      ${!vd && !isServis(x) && x.wa ? '<button class="btn small ghost" data-a="testi" title="Minta testimoni lewat WA">⭐ Testimoni</button>' : ''}
      <button class="btn small ghost" data-a="buka">${isServis(x) && !vd ? 'Buka / Update' : 'Buka'}</button>
      ${vd ? '' : '<button class="btn small danger" data-a="void" title="Batalkan nota (VOID)">VOID</button>'}</div></div>`;
  }
  /** teks yang dicari di riwayat: nomor, pembeli, WA, barang + SN, unit & keluhan servis */
  const teksCari = (x) => [x.no, x.nama, x.wa, App.waNumber(x.wa || ''), x.alamat, x.unit, x.keluhan, x.tindakan, x.catatan,
    ...(x.items || []).map((it) => `${it.nama || ''} ${it.sn || ''}`)].join(' ').toLowerCase();
  function cocokCari(x, q) {
    if (!q) return true;
    const t = teksCari(x);
    return q.split(/\s+/).filter(Boolean).every((k) => t.includes(k) || (/^\d{6,}$/.test(k) && t.includes(App.waNumber(k))));
  }
  function badgeServis(hist) {
    const aktif = hist.filter((x) => isServis(x) && !notaVoid(x) && x.statusKerja !== 'DIAMBIL').length;
    App.navBadge('nota', aktif, aktif ? `${aktif} servis belum diambil` : '');
  }
  function renderRiwayat() {
    const hist = Store.LS.get(HIST_KEY, []);
    badgeServis(hist);
    renderTagihan();
    const f = $('#nRwFilter').value;
    const q = $('#nRwCari').value.trim().toLowerCase();
    const list = hist.map((x, i) => [x, i]).filter(([x]) => (!f || (f === 'jual' ? !isServis(x) : f === 'servis' ? isServis(x) : isServis(x) && !notaVoid(x) && x.statusKerja !== 'DIAMBIL')) && cocokCari(x, q));
    if (!$('#nKsPane').hidden) renderKonsumen();
    $('#nRiwayat').innerHTML = list.length ? (q ? `<p class="hint">${list.length} cocok dengan "${esc(q)}"</p>` : '') + list.slice(0, 80).map(([x, i]) => riwayatHTML(x, i)).join('')
      : `<p class="hint">${q ? `Tidak ada nota yang cocok dengan "${esc(q)}".` : `Belum ada ${f.startsWith('servis') ? 'servis' : 'nota'} tersimpan.`}</p>`;
  }
  $('#nRwFilter').addEventListener('change', renderRiwayat);
  $('#nRwCari').addEventListener('input', renderRiwayat);

  // ---------- garansi pembeli yang mau habis (7 hari ke depan) → tawarin cek lewat WA ----------
  const GS_KEY = 'dev_garansi_kabar', GS_HARI = 7;
  function garansiMauHabis() {
    const out = [];
    (Store.LS.get(HIST_KEY, []) || []).forEach((x) => {
      if (notaVoid(x) || isServis(x)) return;
      (x.items || []).forEach((it, idx) => {
        if (!(it.nama || '').trim()) return;
        const g = garansiItem(x, it);
        if (g.hari && g.sisa >= 0 && g.sisa <= GS_HARI) out.push({ x, it, idx, g, key: `${x.id || x.no}:${idx}` });
      });
    });
    return out.sort((a, b) => a.g.sisa - b.g.sisa);
  }
  function teksGaransi(r) {
    const nm = String(r.x.nama || '').trim(), toko = (App.TOKO && App.TOKO.nama) || 'Laptop Bengkulu';
    const kapan = r.g.sisa === 0 ? 'habis hari ini' : `tinggal ${r.g.sisa} hari lagi (sampai ${tglPendek(r.g.end)})`;
    return `Halo${nm ? ' kak ' + nm : ' kak'}, ini dari ${toko}. Mau ngingetin, garansi ${r.it.nama} kakak ${kapan}. Kalau ada kendala, atau mau dicek dan dibersihin dulu laptopnya, bawa aja ke toko sebelum garansinya habis ya kak 🙏`;
  }
  function renderGaransi() {
    const box = $('#gsCard'); if (!box) return;
    const list = garansiMauHabis(), kb = Store.LS.get(GS_KEY, {}) || {};
    box.hidden = !list.length;
    if (!list.length) { box.innerHTML = ''; return; }
    box.innerHTML = `<div class="rekap-h"><h3>🛡️ Garansi Pembeli Mau Habis</h3><span class="gs-n">${list.length}</span></div>
      <p class="hint">Garansi yang habis dalam ${GS_HARI} hari. Kabari pembelinya buat cek unit sebelum garansinya habis.</p>
      ${list.slice(0, 15).map((r) => `<div class="gs-row" data-k="${esc(r.key)}"><div><b>${esc(r.x.nama || 'Tanpa nama')}</b> • ${esc(r.it.nama.length > 40 ? r.it.nama.slice(0, 38) + '…' : r.it.nama)}
        <small>${r.g.sisa === 0 ? 'Habis hari ini' : `Habis ${r.g.sisa} hari lagi, ${tglPendek(r.g.end)}`}${kb[r.key] ? ' • ✓ udah dikabari' : ''}</small></div>
        ${String(r.x.wa || '').trim() ? `<button type="button" class="btn small green" data-gs="wa">${kb[r.key] ? 'WA lagi' : 'Kabari WA'}</button>` : '<small class="muted">no WA kosong</small>'}</div>`).join('')}
      ${list.length > 15 ? `<p class="hint">+${list.length - 15} lainnya</p>` : ''}`;
  }
  $('#gsCard') && $('#gsCard').addEventListener('click', (e) => {
    const b = e.target.closest('[data-gs=wa]'); if (!b) return;
    const k = b.closest('.gs-row').dataset.k;
    const r = garansiMauHabis().find((o) => o.key === k); if (!r) return;
    App.openWA(teksGaransi(r), r.x.wa);
    const kb = Store.LS.get(GS_KEY, {}) || {}; kb[k] = Date.now(); Store.LS.set(GS_KEY, kb);
    setTimeout(renderGaransi, 300);
  });

  // ---------- daftar tagihan: nota DP / belum lunas, dan servis yang udah diambil tapi belum lunas ----------
  const TG_KEY = 'dev_tagihan_kabar';
  /** sisa yang belum dibayar (0 bila lunas / VOID / servis yang belum diambil) */
  function sisaTagihan(x) {
    if (!x || notaVoid(x) || notaLunas(x)) return 0;
    const total = num(x.total);
    if (isServis(x)) return x.statusKerja === 'DIAMBIL' ? Math.max(0, total - (x.statusBayar === 'DP' ? Math.min(total, num(x.bayar)) : 0)) : 0;
    return Math.max(0, total - (x.bayar === '' || x.bayar == null ? total : num(x.bayar)));
  }
  function daftarTagihan() {
    return (Store.LS.get(HIST_KEY, []) || []).map((x) => ({ x, sisa: sisaTagihan(x) })).filter((r) => r.sisa > 0).map((r) => {
      const t0 = Date.parse(((isServis(r.x) && r.x.tglDiambil) || r.x.tanggal || '') + 'T00:00:00') || r.x.saved || Date.now();
      return Object.assign(r, { hari: Math.max(0, Math.floor((Date.now() - t0) / DAY)) });
    }).sort((a, b) => b.hari - a.hari || b.sisa - a.sisa);
  }
  function apaTagihan(x) {
    if (isServis(x)) return `servis ${[PERANGKAT[x.perangkat] || 'unit', x.unit].filter(Boolean).join(' ')}`;
    const it = (x.items || []).filter((i) => (i.nama || '').trim());
    return it.length ? it[0].nama + (it.length > 1 ? ` dan ${it.length - 1} barang lain` : '') : 'pembelian';
  }
  function teksTagihan(r) {
    const nm = String(r.x.nama || '').trim(), toko = (App.TOKO && App.TOKO.nama) || 'Laptop Bengkulu';
    return `Halo${nm ? ' kak ' + nm : ' kak'}, ini dari ${toko}. Mau ngingetin sisa pembayaran ${apaTagihan(r.x)} sebesar *${rp(r.sisa)}* (No. ${r.x.no}, ${tglText(r.x.tanggal)}). Kalau sudah dibayar, abaikan pesan ini ya kak. Terima kasih 🙏`;
  }
  function renderTagihan() {
    const box = $('#tgCard'); if (!box) return;
    const list = daftarTagihan(), kb = Store.LS.get(TG_KEY, {}) || {};
    box.hidden = !list.length;
    if (!list.length) { box.innerHTML = ''; return; }
    const total = list.reduce((a, r) => a + r.sisa, 0);
    box.innerHTML = `<div class="rekap-h"><h3>💰 Tagihan Belum Lunas</h3><span class="gs-n">${list.length}</span></div>
      <p class="hint">Total belum dibayar <b>${rp(total)}</b>. Isinya nota DP / belum lunas dan servis yang udah diambil tapi belum lunas.</p>
      ${list.slice(0, 15).map((r) => `<div class="gs-row tg-row" data-id="${esc(r.x.id)}"><div><b>${esc(r.x.nama || 'Tanpa nama')}</b> • ${esc(r.x.no)}
        <small>Sisa <b>${rp(r.sisa)}</b> • ${esc(apaTagihan(r.x).slice(0, 40))} • ${r.hari ? `${r.hari} hari lalu` : 'hari ini'}${kb[r.x.id] ? ' • ✓ udah diingetin' : ''}</small></div>
        <div class="tg-aksi">${String(r.x.wa || '').trim() ? `<button type="button" class="btn small green" data-tg="wa">${kb[r.x.id] ? 'WA lagi' : 'Ingetin'}</button>` : ''}<button type="button" class="btn small ghost" data-tg="lunas">✓ Lunas</button></div></div>`).join('')}
      ${list.length > 15 ? `<p class="hint">+${list.length - 15} lainnya</p>` : ''}`;
  }
  function tandaiLunas(id) {
    const hist = Store.LS.get(HIST_KEY, []);
    const rec = hist.find((h) => h.id === id); if (!rec) return;
    const sisa = sisaTagihan(rec); if (!sisa) return;
    if (!confirm(`Tandai ${rec.no} LUNAS? Sisa ${rp(sisa)} dianggap sudah dibayar.`)) return;
    const at = new Date().toISOString();
    if (isServis(rec)) {
      const before = { statusBayar: rec.statusBayar, lunas: rec.lunas == null ? null : rec.lunas, lunasAt: null };
      Object.assign(rec, { statusBayar: 'LUNAS', lunas: true, lunasAt: at, updatedAt: Date.now() });
      App.Changes.log('nota', rec.id, rec.no, before, { statusBayar: 'LUNAS', lunas: true, lunasAt: at }, 'SERVIS_UPDATE');
    } else {
      const before = { lunas: rec.lunas == null ? null : rec.lunas, bayar: rec.bayar == null ? null : rec.bayar, lunasAt: null };
      Object.assign(rec, { lunas: true, bayar: num(rec.total), lunasAt: at });
      App.Changes.log('nota', rec.id, rec.no, before, { lunas: true, bayar: num(rec.total), lunasAt: at }, 'NOTA_LUNAS');
    }
    Store.LS.set(HIST_KEY, hist);
    if (n.id === rec.id) { n = normalize(Object.assign(blank(rec.jenis), JSON.parse(JSON.stringify(rec)))); fill(); }
    if (isServis(rec) && App.Katalog && App.Katalog.servisBerubah) App.Katalog.servisBerubah();
    renderRiwayat(); renderFin(); toast(`${rec.no} ditandai LUNAS`);
  }
  $('#tgCard') && $('#tgCard').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tg]'); if (!b) return;
    const id = b.closest('.gs-row').dataset.id;
    if (b.dataset.tg === 'lunas') { tandaiLunas(id); return; }
    const r = daftarTagihan().find((o) => o.x.id === id); if (!r) return;
    App.openWA(teksTagihan(r), r.x.wa);
    const kb = Store.LS.get(TG_KEY, {}) || {}; kb[id] = Date.now(); Store.LS.set(TG_KEY, kb);
    setTimeout(renderTagihan, 300);
  });

  // ---------- laptop paling laku: merek & kisaran harga dari laptop yang udah terjual ----------
  const LAKU_KEY = 'dev_laku_opsi';
  const KISARAN = [['< Rp 3 jt', 0, 3e6], ['Rp 3–5 jt', 3e6, 5e6], ['Rp 5–8 jt', 5e6, 8e6], ['> Rp 8 jt', 8e6, Infinity]];
  const lakuOpsi = () => Object.assign({ bulan: 6, bos: false }, Store.LS.get(LAKU_KEY, {}) || {});
  function dataLaku(o) {
    const batas = o.bulan ? Date.now() - o.bulan * 30 * DAY : 0;
    const semua = App.Stok.all().filter((it) => App.kat(it) === 'laptop' && it.status === 'terjual' && it.terjualAt && it.terjualAt >= batas);
    const bos = semua.filter((it) => it.lakuDi === 'bos').length;
    const sold = o.bos ? semua : semua.filter((it) => it.lakuDi !== 'bos');
    const awalHari = (ms) => new Date(ms).setHours(0, 0, 0, 0);
    const lama = (it) => {
      const m = Date.parse((it.tglMasuk || '') + 'T00:00:00') || (Number(it.created) ? awalHari(Number(it.created)) : 0);
      const t = awalHari(it.terjualAt);
      return m && t >= m ? Math.round((t - m) / DAY) : null;
    };
    const grup = (keyOf) => {
      const g = new Map();
      sold.forEach((it) => {
        const k = keyOf(it); if (!k) return;
        const r = g.get(k) || { k, n: 0, hari: [] }; r.n++; const h = lama(it); if (h != null) r.hari.push(h); g.set(k, r);
      });
      return [...g.values()].map((r) => Object.assign(r, { rata: r.hari.length ? Math.round(r.hari.reduce((a, b) => a + b, 0) / r.hari.length) : null }))
        .sort((a, b) => b.n - a.n || (a.rata == null ? 1e9 : a.rata) - (b.rata == null ? 1e9 : b.rata));
    };
    const merek = grup((it) => App.brandOf(it));
    const kisaran = grup((it) => { const h = num(it.harga); if (!h) return ''; const k = KISARAN.find(([, lo, hi]) => h >= lo && h < hi); return k ? k[0] : ''; });
    const urutKis = KISARAN.map(([l]) => kisaran.find((r) => r.k === l)).filter(Boolean);
    const semuaHari = sold.map(lama).filter((h) => h != null);
    const cepat = sold.map((it) => ({ it, h: lama(it) })).filter((r) => r.h != null).sort((a, b) => a.h - b.h).slice(0, 3);
    return { n: sold.length, bos, adaSemua: App.Stok.all().some((it) => App.kat(it) === 'laptop' && it.status === 'terjual' && it.terjualAt),
      rata: semuaHari.length ? Math.round(semuaHari.reduce((a, b) => a + b, 0) / semuaHari.length) : null, merek, kisaran: urutKis, cepat };
  }
  function renderLaku() {
    const box = $('#lakuCard'); if (!box) return;
    const o = lakuOpsi(), d = dataLaku(o);
    box.hidden = !d.adaSemua;
    if (!d.adaSemua) { box.innerHTML = ''; return; }
    const bar = (rows) => { const mx = Math.max(1, ...rows.map((r) => r.n)); return rows.map((r) => `<div class="lk-row"><span class="nm">${esc(r.k)}</span><span class="bar"><i style="width:${Math.max(6, Math.round(r.n / mx * 100))}%"></i></span><span class="v"><b>${r.n}</b>${r.rata != null ? ` • ${r.rata} hr` : ''}</span></div>`).join(''); };
    box.innerHTML = `<div class="rekap-h"><h3>🏆 Laptop Paling Laku</h3><select id="lkBulan" aria-label="Periode">${[[3, '3 bulan'], [6, '6 bulan'], [12, '12 bulan'], [0, 'Semua']].map(([v, l]) => `<option value="${v}" ${o.bulan === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      ${d.n ? `<p class="hint"><b>${d.n} laptop laku</b>${d.rata != null ? `, rata-rata <b>${d.rata} hari</b> dari masuk stok sampai laku` : ''}. Angka "hr" = rata-rata hari sampai laku.</p>
      <div class="lk-sub">Merek</div>${bar(d.merek.slice(0, 6))}
      ${d.kisaran.length ? `<div class="lk-sub">Kisaran harga jual</div>${bar(d.kisaran)}` : ''}
      ${d.cepat.length ? `<div class="lk-sub">Paling cepat laku</div>${d.cepat.map((r) => `<div class="lk-cepat"><span>${esc([r.it.nama, r.it.kondisi].filter(Boolean).join(' '))}</span><b>${r.h ? r.h + ' hari' : 'hari itu juga'}</b></div>`).join('')}` : ''}`
        : '<p class="hint">Belum ada laptop laku di periode ini.</p>'}
      ${d.bos || o.bos ? `<label class="check lk-bos"><input type="checkbox" id="lkBos" ${o.bos ? 'checked' : ''}> Ikut hitung yang laku di toko bos${d.bos ? ` (${d.bos})` : ''}</label>` : ''}`;
  }
  $('#lakuCard') && $('#lakuCard').addEventListener('change', (e) => {
    const o = lakuOpsi();
    if (e.target.id === 'lkBulan') o.bulan = +e.target.value;
    else if (e.target.id === 'lkBos') o.bos = e.target.checked;
    else return;
    Store.LS.set(LAKU_KEY, o); renderLaku();
  });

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
  /** omzet & modal per kelompok dari nota aktif & LUNAS (dipakai ringkasan bulanan & rekap 7 hari) */
  function hitungFin(lunas) {
    const D = { laptop: { o: 0, m: 0 }, cctv: { o: 0, m: 0 }, servis: { o: 0, m: 0 } };
    let tanpaModal = 0, potQris = 0, biayaBonus = 0;
    lunas.forEach((x) => {
      potQris += qrisToko(x);
      biayaBonus += num(x.biayaBonus);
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
    return { D, tanpaModal, potQris, biayaBonus };
  }
  // ---------- pengeluaran kecil toko (bensin antar, iklan, pulsa...) → untung bersih ----------
  const OPS_KEY = 'lb_pengeluaran';
  const OPS_KAT = ['Bensin & antar', 'Iklan', 'Pulsa & kuota', 'Ongkir', 'Perlengkapan toko', 'Lainnya'];
  const opsAll = () => (Store.LS.get(OPS_KEY, []) || []).filter((x) => x && num(x.jml) > 0);
  const opsDari = (cocok) => opsAll().filter((x) => cocok(String(x.tgl || '')));
  const opsTotal = (list) => list.reduce((a, x) => a + num(x.jml), 0);
  function opsSheet(tglAwal) {
    const kat0 = (Store.LS.get('dev_ops_kat', '') || OPS_KAT[0]);
    App.sheet('Catat Pengeluaran', `
      <p class="hint">Pengeluaran kecil buat jualan, misal bensin antar unit, iklan FB/IG, pulsa. Mengurangi untung bersih di Ringkasan Keuangan. Cuma kelihatan di HP pemilik.</p>
      <label>Jenis</label><div class="ops-kat">${OPS_KAT.map((k) => `<button type="button" class="chip${k === kat0 ? ' on' : ''}" data-k="${esc(k)}">${esc(k)}</button>`).join('')}</div>
      <div class="grid2"><div><label>Jumlah (Rp)</label><input id="opsJml" inputmode="numeric" placeholder="25.000"></div><div><label>Tanggal</label><input id="opsTgl" type="date" value="${esc(tglAwal || today())}"></div></div>
      <label>Keterangan <small class="muted">opsional</small></label><input id="opsKet" maxlength="60" placeholder="Antar ThinkPad ke Kandang">
      <div class="action-row mt"><button type="button" class="btn green" id="opsSimpan">Simpan</button></div>`, (root, close) => {
      let kat = kat0;
      const jml = root.querySelector('#opsJml');
      App.bindRupiahInput(jml, () => {});
      root.querySelector('.ops-kat').addEventListener('click', (e) => {
        const b = e.target.closest('[data-k]'); if (!b) return;
        kat = b.dataset.k; root.querySelectorAll('.ops-kat .chip').forEach((x) => x.classList.toggle('on', x === b));
      });
      root.querySelector('#opsSimpan').addEventListener('click', () => {
        const v = num(jml.value); if (!v) { toast('Isi jumlahnya dulu'); jml.focus(); return; }
        const list = Store.LS.get(OPS_KEY, []) || [];
        list.push({ id: 'op' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), tgl: root.querySelector('#opsTgl').value || today(), kat, ket: root.querySelector('#opsKet').value.trim(), jml: v, at: Date.now() });
        Store.LS.set(OPS_KEY, list); Store.LS.set('dev_ops_kat', kat);
        close(); toast(`Pengeluaran ${rp(v)} dicatat`); renderFin(); renderRekap();
      });
      setTimeout(() => jml.focus(), 50);
    });
  }
  const labaDari = (f) => f.D.laptop.o + f.D.cctv.o + f.D.servis.o - f.D.laptop.m - f.D.cctv.m - f.D.servis.m - f.potQris - f.biayaBonus;
  // ---------- 7: rekap 7 hari terakhir (bisa disalin ke WA / catatan) ----------
  function rekap7() {
    const DAY = 864e5, batas = Date.now() - 7 * DAY;
    const d0 = new Date(batas); d0.setMinutes(d0.getMinutes() - d0.getTimezoneOffset());
    const tgl0 = d0.toISOString().slice(0, 10);
    const stok = Store.Laptops.all().filter((x) => !x.deletedAt);
    const masuk = stok.filter((x) => (x.created || 0) >= batas).length;
    // laku di toko bos bukan penjualan sendiri. Data lama tanpa tanda: unit di toko bos yang tidak punya nota = laku di toko bos
    const adaNota = new Set();
    Store.LS.get(HIST_KEY, []).forEach((x) => { if (!notaVoid(x)) (x.items || []).forEach((i) => { if (i.stokId) adaNota.add(i.stokId); }); });
    const diBos = (x) => (x.lakuDi ? x.lakuDi === 'bos' : x.lokasi === 'bos' && !adaNota.has(x.id));
    const lakuAll = stok.filter((x) => App.kat(x) === 'laptop' && x.status === 'terjual' && (x.terjualAt || 0) >= batas);
    const laku = lakuAll.filter((x) => !diBos(x)).length, lakuBos = lakuAll.length - laku;
    const hist = Store.LS.get(HIST_KEY, []).filter((x) => !notaVoid(x) && String(x.tanggal || '') >= tgl0);
    const jual = hist.filter((x) => !isServis(x)), sv = hist.filter(isServis);
    const fin = hitungFin(hist.filter(notaLunas));
    const omzet = fin.D.laptop.o + fin.D.cctv.o + fin.D.servis.o;
    const poster = stok.filter((x) => (x.posterSimpan || 0) >= batas).length;
    const posting = stok.filter((x) => (x.diposting || 0) >= batas).length;
    const calon = (Store.LS.get('lb_calon', []) || []).filter((c) => (c.dibuat || 0) >= batas).length;
    const biaya = opsTotal(opsDari((t) => t >= tgl0));
    return { masuk, laku, lakuBos, nota: jual.length, omzet, laba: labaDari(fin) - biaya, biaya, svMasuk: sv.filter((x) => (x.saved || 0) >= batas).length,
      svSelesai: sv.filter((x) => x.statusKerja === 'SELESAI' || x.statusKerja === 'DIAMBIL').length, poster, posting, calon };
  }
  function renderRekap() {
    const box = $('#rekapCard'); if (!box) return;
    const r = rekap7();
    const it = (ic, l, v, c) => `<div class="${c || ''}"><small>${ic} ${l}</small><b>${v}</b></div>`;
    box.innerHTML = `<div class="rekap-h"><h3>📅 7 Hari Terakhir</h3><button type="button" class="btn ghost small" id="rekapSalin">📋 Salin</button></div>
      <div class="rekap-grid">
        ${it('📦', 'Unit masuk', r.masuk)}${it('✅', 'Laptop laku', r.laku)}
        ${it('🧾', 'Nota jual', r.nota)}${it('💰', 'Omzet lunas', rp(r.omzet))}
        ${it('📈', r.biaya ? 'Untung bersih' : 'Laba', rp(r.laba), 'owner-only')}${it('🔧', 'Servis masuk', r.svMasuk)}${r.biaya ? it('💸', 'Pengeluaran', rp(r.biaya), 'owner-only') : ''}
        ${it('🖼', 'Poster disimpan', r.poster)}${it('📢', 'Diposting', r.posting)}
        ${it('👤', 'Calon pembeli', r.calon)}${r.lakuBos ? it('🏬', 'Laku di toko bos', r.lakuBos) : ''}
      </div>
      ${r.lakuBos ? '<p class="hint">Laku di toko bos tidak dihitung sebagai laptop laku lu.</p>' : ''}`;
  }
  $('#rekapCard').addEventListener('click', async (e) => {
    if (!e.target.closest('#rekapSalin')) return;
    const r = rekap7();
    const L = [`*Rekap 7 hari ${App.TOKO.nama}*`, `📦 Unit masuk: ${r.masuk}`, `✅ Laptop laku: ${r.laku}${r.lakuBos ? ` (laku di toko bos: ${r.lakuBos})` : ''}`, `🧾 Nota jual: ${r.nota} • omzet lunas ${rp(r.omzet)}`];
    if (!document.body.classList.contains('hide-modal') && !App.modePosting()) L.push(r.biaya ? `📈 Untung bersih: ${rp(r.laba)} (sudah dikurangi pengeluaran ${rp(r.biaya)})` : `📈 Laba: ${rp(r.laba)}`);
    L.push(`🔧 Servis masuk: ${r.svMasuk} • selesai ${r.svSelesai}`, `🖼 Poster disimpan: ${r.poster} • diposting ${r.posting}`, `👤 Calon pembeli dicatat: ${r.calon}`);
    try { await navigator.clipboard.writeText(L.join('\n')); toast('Rekap disalin'); } catch (err) { toast('Gagal menyalin'); }
  });
  function renderFin() {
    if (!$('#finBulan').options.length) finInit();
    const m = +$('#finBulan').value, y = +$('#finTahun').value;
    const prefix = `${y}-${String(m + 1).padStart(2, '0')}`;
    const notas = Store.LS.get(HIST_KEY, []).filter((x) => String(x.tanggal || '').startsWith(prefix));
    const aktif = notas.filter((x) => !notaVoid(x));
    const lunas = aktif.filter(notaLunas);
    const { D, tanpaModal, potQris, biayaBonus } = hitungFin(lunas);
    const ops = opsDari((t) => t.startsWith(prefix)).sort((a, b) => String(b.tgl).localeCompare(String(a.tgl)) || (b.at || 0) - (a.at || 0));
    const biayaOps = opsTotal(ops);
    const O = D.laptop.o + D.cctv.o + D.servis.o, M = D.laptop.m + D.cctv.m + D.servis.m, P = O - M - potQris - biayaBonus - biayaOps;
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
      ${potQris || biayaBonus || biayaOps ? `<div class="fin-cut">${potQris ? `<div><span>Potongan QRIS (ditanggung toko)</span><b>- ${rp(potQris)}</b></div>` : ''}${biayaBonus ? `<div><span>Biaya bonus laptop</span><b>- ${rp(biayaBonus)}</b></div>` : ''}${biayaOps ? `<div><span>Pengeluaran toko (bensin, iklan, dll)</span><b>- ${rp(biayaOps)}</b></div>` : ''}</div>` : ''}
      <div class="fin-note">${BULAN[m]} ${y}: ${lunas.length} transaksi aktif & LUNAS dihitung${belum || nVoid ? `; ${[belum && `${belum} belum lunas / DP`, nVoid && `${nVoid} nota VOID`].filter(Boolean).join(', ')} tidak dihitung` : ''}.${potQris || biayaBonus || biayaOps ? ` Laba bersih sudah dikurangi ${[potQris && 'potongan QRIS yang ditanggung toko', biayaBonus && 'biaya bonus', biayaOps && 'pengeluaran toko'].filter(Boolean).join(', ')}.` : ''}${tanpaModal ? ` ⚠️ ${tanpaModal} barang/part belum punya harga modal (dianggap Rp 0).` : ''} Hanya untuk pemilik, tidak tampil di nota/WA.</div>
      <div class="fin-ops">
        <div class="fin-ops-h"><b>💸 Pengeluaran toko ${BULAN[m]}</b><button type="button" class="btn small ghost" data-ops="add">+ Catat</button></div>
        ${ops.length ? ops.slice(0, 40).map((x) => `<div class="fin-op"><span><b>${esc(x.kat || 'Lainnya')}</b>${x.ket ? ' • ' + esc(x.ket) : ''}<small>${esc(tglText(x.tgl))}</small></span><b>${rp(x.jml)}</b><button type="button" class="x" data-ops-del="${esc(x.id)}" aria-label="Hapus">×</button></div>`).join('') + (ops.length > 40 ? `<p class="hint">+${ops.length - 40} catatan lain</p>` : '')
          : '<p class="hint">Belum ada. Catat bensin antar, iklan, pulsa, dll. biar kelihatan untung bersihnya.</p>'}
      </div>`;
  }
  $('#finBody').addEventListener('click', (e) => {
    if (e.target.closest('[data-ops=add]')) {
      const m = +$('#finBulan').value, y = +$('#finTahun').value, d = new Date();
      opsSheet(d.getFullYear() === y && d.getMonth() === m ? today() : `${y}-${String(m + 1).padStart(2, '0')}-01`); return;
    }
    const del = e.target.closest('[data-ops-del]'); if (!del) return;
    const list = Store.LS.get(OPS_KEY, []) || [], x = list.find((o) => o.id === del.dataset.opsDel); if (!x) return;
    if (!confirm(`Hapus pengeluaran ${x.kat} ${rp(x.jml)}?`)) return;
    Store.LS.set(OPS_KEY, list.filter((o) => o !== x)); renderFin(); renderRekap();
  });
  $('#finBulan').addEventListener('change', renderFin);
  $('#finTahun').addEventListener('change', renderFin);

  $('#nRiwayat').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const i = +b.closest('.riwayat-item').dataset.i;
    const hist = Store.LS.get(HIST_KEY, []);
    const x = hist[i]; if (!x) return;
    if (b.dataset.a === 'kabari') { kabariSelesai(x); return; }
    if (b.dataset.a === 'testi') { testiSheet(x); return; }
    if (b.dataset.a === 'cek') { linkStatusSheet(x); return; }
    if (b.dataset.a === 'buka') {
      n = normalize(Object.assign(blank(x.jenis), JSON.parse(JSON.stringify(x))));
      // nota penjualan dibuka sebagai salinan (simpan = nota baru); servis aktif tetap record yang sama (simpan = update status)
      if (!isServis(x) || notaVoid(x)) { delete n.id; delete n.voidedAt; delete n.voidReason; delete n.cekKode; delete n.lunasAt; delete n.ttdPembeli; delete n.ttdPembeliAt; if (isServis(x)) n.no = nextNo('servis'); }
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
        if (isServis(rec) && App.Katalog && App.Katalog.servisBerubah) App.Katalog.servisBerubah();
        close(); renderRiwayat(); renderFin(); toast(`${rec.no} dibatalkan (VOID)`);
      });
    });
  }

  // ---------- KONSUMEN: disusun otomatis dari riwayat nota & servis (tanpa store / event sinkron baru) ----------
  /** 08xx / +62xx / 8xx (spasi, "-") → 62xx; terlalu pendek → '' */
  const normWA = (v) => { const d = App.waNumber(v); return d.length >= 9 ? d : ''; };
  function konsumenList() {
    const hist = Store.LS.get(HIST_KEY, []).filter((x) => !notaVoid(x));
    const by = new Map(), out = [];
    const when = (x) => String(x.tanggal || '') + String(x.saved || 0).padStart(15, '0');
    hist.forEach((x) => {
      const nama = String(x.nama || '').trim();
      const wa = normWA(x.wa);
      if (!wa && !nama) return;
      if (!wa) { out.push({ key: 'id:' + x.id, wa: '', nama, names: [], notas: [x] }); return; } // tanpa nomor: tidak digabung berdasarkan nama
      if (!by.has(wa)) { const c = { key: wa, wa, nama: '', names: [], notas: [] }; by.set(wa, c); out.push(c); }
      by.get(wa).notas.push(x);
    });
    out.forEach((c) => {
      c.notas.sort((a, b) => (when(b) > when(a) ? 1 : -1));
      const names = [];
      c.notas.forEach((x) => { const nm = String(x.nama || '').trim(); if (nm && !names.some((y) => y.toLowerCase() === nm.toLowerCase())) names.push(nm); });
      c.nama = names[0] || '(tanpa nama)'; c.names = names.slice(1);
      c.last = c.notas[0] && c.notas[0].tanggal;
    });
    return out.sort((a, b) => String(b.last || '').localeCompare(String(a.last || '')));
  }
  const fmtWA = (d) => (d ? '+' + d.replace(/^(62)(\d{3})(\d{4})(\d+)$/, '$1 $2-$3-$4') : '');
  function renderKonsumen() {
    const q = $('#ksCari').value.trim().toLowerCase();
    const qd = q.replace(/[^0-9]/g, '');
    const list = konsumenList().filter((c) => !q || [c.nama].concat(c.names).join(' ').toLowerCase().includes(q) || (qd && (c.wa.includes(qd) || c.wa.includes(normWA(qd)))));
    const withWA = konsumenList().filter((c) => c.wa).length;
    $('#ksVcf').textContent = `⬇ Unduh Kontak (.vcf) • ${withWA}`;
    $('#ksList').innerHTML = list.length ? list.slice(0, 150).map((c) => `<div class="ks-item">
      <div class="ks-h"><div><b>${esc(c.nama)}</b>${c.wa ? `<div class="ks-wa">${esc(fmtWA(c.wa))}</div>` : '<div class="ks-wa muted">tanpa nomor WA</div>'}
        ${c.names.length ? `<div class="ks-alias">juga tercatat: ${esc(c.names.join(', '))}</div>` : ''}</div>
        ${c.wa ? `<div class="ks-bt"><button type="button" class="btn ghost small" data-tawar="${c.wa}">🏷️ Tawarin stok</button><button type="button" class="btn green small" data-chat="${c.wa}">Chat WA</button></div>` : ''}</div>
      <div class="ks-meta">${c.notas.length} transaksi • terakhir ${esc(tglText(c.last))}${tawarTx(c.wa)}</div>
      ${beliApa(c) ? `<div class="ks-beli">${esc(beliApa(c))}</div>` : ''}
      <div class="ks-notas">${c.notas.slice(0, 12).map((x) => `<button type="button" class="ks-no" data-id="${esc(x.id)}">${esc(x.no)}<small>${rp(x.total)}</small></button>`).join('')}${c.notas.length > 12 ? `<span class="muted">+${c.notas.length - 12}</span>` : ''}</div>
    </div>`).join('') : `<p class="hint">${q ? 'Tidak ada konsumen yang cocok.' : 'Belum ada konsumen. Konsumen muncul otomatis dari nota & servis yang disimpan.'}</p>`;
  }
  function bukaNota(x) {
    n = normalize(Object.assign(blank(x.jenis), JSON.parse(JSON.stringify(x))));
    if (!isServis(x) || notaVoid(x)) { delete n.id; delete n.voidedAt; delete n.voidReason; delete n.cekKode; delete n.lunasAt; delete n.ttdPembeli; delete n.ttdPembeliAt; if (isServis(x)) n.no = nextNo('servis'); }
    fill(); window.scrollTo(0, 0);
    toast(notaVoid(x) ? 'Nota VOID dibuka (simpan ulang = nota baru)' : isServis(x) ? 'Servis dibuka: ubah status lalu tekan Simpan' : 'Nota dibuka');
  }
  // ---------- tawarin stok mirip ke pembeli lama (WA satu-satu, dari HP Aldi sendiri) ----------
  const TAWAR_KEY = 'lb_ks_tawar';
  const tawarTx = (wa) => {
    const t = wa && (Store.LS.get(TAWAR_KEY, {}) || {})[wa]; if (!t) return '';
    const h = Math.floor((Date.now() - t) / 864e5);
    return ` • ditawarin ${h <= 0 ? 'hari ini' : h + ' hari lalu'}`;
  };
  /** barang yang dibeli di nota jual terakhir (atau unit servis) → teks singkat */
  function beliApa(c) {
    const x = c.notas.find((y) => !isServis(y) && (y.items || []).some((i) => String(i.nama || '').trim()));
    if (x) {
      const nm = x.items.map((i) => String(i.nama || '').trim()).filter(Boolean);
      return `Beli: ${nm.slice(0, 2).join(', ')}${nm.length > 2 ? ` +${nm.length - 2}` : ''} (${tglText(x.tanggal)})`;
    }
    const s = c.notas.find((y) => isServis(y));
    return s ? `Servis: ${[PERANGKAT[s.perangkat] || '', s.unit || ''].join(' ').trim() || 'perangkat'} (${tglText(s.tanggal)})` : '';
  }
  /** laptop ready yang mirip sama yang terakhir dia beli (prosesor, RAM, harga); gak ada patokan → stok terbaru */
  function stokBuatKonsumen(c) {
    const pool = App.Stok.all().filter((x) => App.kat(x) === 'laptop' && App.tersedia(x) && !x.dipesanAt && !x.deletedAt);
    let dasar = null;
    for (const x of c.notas) {
      if (isServis(x)) continue;
      const it = (x.items || []).find((i) => i.stokId && (i.kategori === 'laptop' || App.kat(App.Stok.get(i.stokId) || {}) === 'laptop'));
      if (it) { dasar = Object.assign({}, App.Stok.get(it.stokId) || {}, { id: '_dasar', harga: Number(it.harga) || 0 }); break; }
    }
    const byId = (id) => pool.find((x) => String(x.id).toLowerCase() === id);
    let pick = dasar && dasar.harga ? App.Katalog.mirip(dasar, pool).map(byId).filter(Boolean) : [];
    const baru = (a, b) => (Number(b.created) || 0) - (Number(a.created) || 0);
    const sisa = pool.filter((x) => !pick.includes(x)).sort(dasar && dasar.harga ? (a, b) => Math.abs((Number(a.harga) || 0) - dasar.harga) - Math.abs((Number(b.harga) || 0) - dasar.harga) : baru);
    const centang = pick.length ? pick.length : Math.min(3, sisa.length);
    const list = pick.concat(sisa).slice(0, 6);
    return { list, centang, dasar: !!(dasar && dasar.harga) };
  }
  function teksTawar(c, units) {
    const nm = c.nama && c.nama !== '(tanpa nama)' ? ' ' + c.nama.split(/\s+/)[0] : '';
    const L = [`Halo kak${nm}, ini ${App.TOKO.nama} 🙏`, `Lagi ada stok laptop yang mungkin cocok buat kakak atau kenalan kakak:`, ''];
    units.forEach((it) => {
      const sp = App.spekPendek ? App.spekPendek(it) : '';
      L.push(`💻 ${[it.nama, it.kondisi].filter(Boolean).join(' ')}${sp ? `\n   ${sp}` : ''}${Number(it.harga) ? `\n   ${App.rp(it.harga)}` : ''}`);
      const ln = App.Katalog && App.Katalog.linkUnit(it); if (ln) L.push(`   ${ln}`);
    });
    L.push('', 'Kalau minat atau mau tanya-tanya, bales aja ya kak.');
    return L.join('\n');
  }
  function bukaTawar(wa) {
    const c = konsumenList().find((k) => k.wa === wa); if (!c) return;
    const { list, centang, dasar } = stokBuatKonsumen(c);
    if (!list.length) { toast('Belum ada laptop ready buat ditawarin'); return; }
    const t = (Store.LS.get(TAWAR_KEY, {}) || {})[wa], hari = t ? Math.floor((Date.now() - t) / 864e5) : null;
    App.sheet(`Tawarin stok ke ${c.nama}`, `
      <p class="hint">${esc(beliApa(c) || '')}${beliApa(c) ? '. ' : ''}${dasar ? 'Yang dicentang paling mirip sama yang dia beli dulu.' : 'Belum ada laptop yang dia beli, jadi yang dicentang stok terbaru.'} Maksimal 3 biar pesannya gak kepanjangan.</p>
      ${hari != null && hari < 14 ? `<p class="hint bad">Udah ditawarin ${hari <= 0 ? 'hari ini' : hari + ' hari lalu'}. Kasih jeda dulu biar gak kesannya nyepam.</p>` : ''}
      <div class="tw-list">${list.map((it, i) => `<label class="tw-it"><input type="checkbox" value="${esc(it.id)}" ${i < centang && i < 3 ? 'checked' : ''}><span><b>${esc([it.nama, it.kondisi].filter(Boolean).join(' '))}</b><small>${esc(App.spekPendek ? App.spekPendek(it) : '')}${Number(it.harga) ? ' • ' + App.rp(it.harga) : ''}</small></span></label>`).join('')}</div>
      <label class="tw-l">Pesan WA (bisa diubah)</label>
      <textarea id="twTeks" rows="9"></textarea>
      <button type="button" class="btn green" id="twKirim" style="width:100%;margin-top:10px">Kirim WA ke ${esc(fmtWA(c.wa))}</button>`, (root, close) => {
      const ta = root.querySelector('#twTeks');
      const dipilih = () => [...root.querySelectorAll('.tw-it input:checked')].map((x) => list.find((it) => String(it.id) === x.value)).filter(Boolean);
      const isi = () => { ta.value = teksTawar(c, dipilih()); };
      root.querySelector('.tw-list').addEventListener('change', (e) => {
        if (e.target.checked && dipilih().length > 3) { e.target.checked = false; toast('Maksimal 3 unit sekali tawar'); return; }
        isi();
      });
      isi();
      root.querySelector('#twKirim').addEventListener('click', () => {
        if (!dipilih().length) { toast('Centang minimal 1 unit'); return; }
        App.openWA(ta.value, c.wa);
        const m = Object.assign({}, Store.LS.get(TAWAR_KEY, {}) || {}); m[c.wa] = Date.now(); Store.LS.set(TAWAR_KEY, m);
        close(); renderKonsumen();
      });
    });
  }
  $('#ksCari').addEventListener('input', renderKonsumen);
  $('#ksList').addEventListener('click', (e) => {
    const tw = e.target.closest('[data-tawar]'); if (tw) { bukaTawar(tw.dataset.tawar); return; }
    const c = e.target.closest('[data-chat]');
    if (c) { const url = 'https://wa.me/' + c.dataset.chat; if (App.isApp) window.AndroidBridge.openUrl(url); else window.open(url, '_blank', 'noopener'); return; }
    const b = e.target.closest('.ks-no'); if (!b) return;
    const x = Store.LS.get(HIST_KEY, []).find((h) => h.id === b.dataset.id); if (x) bukaNota(x);
  });
  /** vCard 3.0: hanya konsumen yang punya nomor WA (untuk impor ulang ke Kontak HP) */
  $('#ksVcf').addEventListener('click', async () => {
    const list = konsumenList().filter((c) => c.wa);
    if (!list.length) { toast('Belum ada konsumen dengan nomor WA'); return; }
    const vesc = (v) => String(v).replace(/\\/g, '\\\\').replace(/[,;]/g, (m) => '\\' + m).replace(/\r?\n/g, ' ');
    const vcf = list.map((c) => ['BEGIN:VCARD', 'VERSION:3.0', `FN:${vesc(c.nama)}`, `N:${vesc(c.nama)};;;;`, `TEL;TYPE=CELL:+${c.wa}`,
      `NOTE:${vesc(`Konsumen Laptop Bengkulu • ${c.notas.length} transaksi • terakhir ${c.last || '-'}`)}`, 'END:VCARD'].join('\r\n')).join('\r\n') + '\r\n';
    const b64 = btoa(unescape(encodeURIComponent(vcf)));
    await App.saveFile('data:text/vcard;base64,' + b64, `Kontak_Konsumen_LaptopBengkulu_${App.fileStamp()}.vcf`);
  });
  $('#nRwMode').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-m]'); if (!b) return;
    document.querySelectorAll('#nRwMode button').forEach((x) => x.classList.toggle('active', x === b));
    $('#nRwPane').hidden = b.dataset.m !== 'riwayat';
    $('#nKsPane').hidden = b.dataset.m !== 'konsumen';
    if (b.dataset.m === 'konsumen') renderKonsumen();
  });

  document.addEventListener('stokchange', renderItems);
  document.addEventListener('stokchange', () => { if (!$('#lakuCard').hidden || App.Stok.all().some((it) => it.status === 'terjual')) renderLaku(); });
  document.addEventListener('payinfochange', () => render());
  document.addEventListener('tabshow', (e) => { if (e.detail === 'nota') { finInit(); renderFin(); renderRekap(); renderGaransi(); renderLaku(); renderRiwayat(); renderItems(); } });
  fill(); renderRiwayat(); finInit(); renderFin();

  document.addEventListener('datarestored', () => { const d = Store.LS.get(DRAFT_KEY, {}) || {}; n = normalize(Object.assign(blank(d.jenis), d)); fill(); renderRiwayat(); finInit(); renderFin(); });
  document.addEventListener('syncapplied', () => { renderRiwayat(); finInit(); renderFin(); renderItems(); renderLaku(); });

  /** buka satu nota dari Cari Semua */
  function bukaId(id) { const x = Store.LS.get(HIST_KEY, []).find((h) => h.id === id); if (x) { App.show('nota'); bukaNota(x); } }
  /** pintasan "Nota Baru" di ikon aplikasi: nota yang belum disimpan tidak dihapus */
  function baru() {
    App.show('nota');
    if (adaIsi() && belumDisimpan()) toast('Masih ada nota yang belum disimpan', null, { teks: 'Nota Baru', fn: () => { n = blank('jual'); fill(); window.scrollTo(0, 0); } });
    else if (adaIsi() || isServis(n)) { n = blank('jual'); fill(); }
    window.scrollTo(0, 0);
  }
  App.NotaTab = { daftarTagihan, sisaTagihan, teksTagihan, tandaiLunas, renderTagihan, dataLaku, renderLaku, linkStatusSheet, garansiMauHabis, teksGaransi, renderGaransi, opsSheet, OPS_KEY, addFromStok, dariStok, baru, fromCCTV, bukaId, teksCari, reset() { n = blank('jual'); fill(); renderRiwayat(); finInit(); renderFin(); } };
})();
