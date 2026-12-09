/* Tab NOTA: struk penjualan laptop / jasa & unit CCTV, siap kirim ke WhatsApp */
(function () {
  const { $, esc, num, rp, toast } = App;
  const DRAFT_KEY = 'lb_nota_draft';
  const HIST_KEY = 'lb_nota_riwayat';
  const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  /** Nomor unik per perangkat per hari: LB-YYMMDD-<KODE>-001, 002, ... (KODE = kode perangkat, mis. HP / PC)
   *  sehingga nota dari HP & PC tidak pernah bentrok saat disinkronkan. */
  function nextNo() {
    const d = new Date(); const p = (x) => String(x).padStart(2, '0');
    const base = `LB-${String(d.getFullYear()).slice(2)}${p(d.getMonth() + 1)}${p(d.getDate())}-${App.Device.info().code}`;
    const max = Store.LS.get(HIST_KEY, []).reduce((m, x) => {
      const no = String(x.no || '');
      return no.startsWith(base + '-') && /^\d+$/.test(no.slice(base.length + 1)) ? Math.max(m, +no.slice(base.length + 1)) : m;
    }, 0);
    return `${base}-${String(max + 1).padStart(3, '0')}`;
  }
  const noDipakai = (no) => Store.LS.get(HIST_KEY, []).some((x) => x.no === no);
  /** Isi nota yang dibandingkan untuk mendeteksi simpan ganda */
  const sig = (x) => JSON.stringify(['tanggal', 'nama', 'wa', 'alamat', 'items', 'diskon', 'bayar', 'metode', 'garansi', 'catatan'].map((k) => x[k]));
  // nota lama belum punya id → beri id tetap (dipakai sinkronisasi)
  (function migrateIds() {
    const h = Store.LS.get(HIST_KEY, []);
    if (h.some((x) => !x.id)) Store.LS.set(HIST_KEY, h.map((x) => (x.id ? x : Object.assign({ id: 'nota-' + x.no + '-' + (x.saved || 0) }, x))));
  })();
  const blank = () => ({ no: nextNo(), tanggal: today(), nama: '', wa: '', alamat: '', items: [], diskon: 0, bayar: '',
    metode: 'Tunai', garansi: 'Garansi 1 Bulan (Mesin & Part)', catatan: '', stokIds: [] });

  let n = Object.assign(blank(), Store.LS.get(DRAFT_KEY, {}));
  if (!n.items.length && noDipakai(n.no)) n.no = nextNo();
  const F = {
    no: $('#nNo'), tanggal: $('#nTanggal'), nama: $('#nNama'), wa: $('#nWa'), alamat: $('#nAlamat'),
    diskon: $('#nDiskon'), bayar: $('#nBayar'), metode: $('#nMetode'), garansi: $('#nGaransi'), catatan: $('#nCatatan'),
  };
  const fmt = (v) => (num(v) ? num(v).toLocaleString('id-ID').replace(/,/g, '.') : '');

  function fill() {
    F.no.value = n.no; F.tanggal.value = n.tanggal; F.nama.value = n.nama; F.wa.value = n.wa; F.alamat.value = n.alamat;
    F.diskon.value = fmt(n.diskon) || '0'; F.bayar.value = n.bayar === '' ? '' : fmt(n.bayar) || '0';
    F.metode.value = n.metode; F.garansi.value = n.garansi; F.catatan.value = n.catatan;
    renderItems(); render();
  }
  const totals = () => {
    const sub = n.items.reduce((a, x) => a + (Number(x.qty) || 0) * num(x.harga), 0);
    const total = Math.max(0, sub - num(n.diskon));
    const bayar = n.bayar === '' ? total : num(n.bayar);
    return { sub, total, bayar, sisa: Math.max(0, total - bayar), kembali: Math.max(0, bayar - total) };
  };
  const tglText = (iso) => { try { return new Date(iso + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return iso; } };

  function render() {
    const t = totals();
    const lunas = t.sisa === 0;
    $('#notaPreview').innerHTML = `
      <div class="nh">
        <div class="lg">${ICONS.LOGO_FULL}</div>
        <div class="ad">Jual Beli Laptop Seken Berkualitas & Jasa Pemasangan CCTV<br>WA ${App.TOKO.wa} • TikTok/IG @${App.TOKO.tiktok}</div>
      </div>
      <div class="ttl">NOTA PENJUALAN</div>
      <div class="meta">
        <b>No. Nota</b><span>${esc(n.no)}</span>
        <b>Tanggal</b><span>${esc(tglText(n.tanggal))}</span>
        <b>Pembeli</b><span>${esc(n.nama || '-')}${n.wa ? ' • ' + esc(n.wa) : ''}</span>
        ${n.alamat ? `<b>Alamat</b><span>${esc(n.alamat)}</span>` : ''}
        <b>Pembayaran</b><span>${esc(n.metode)}</span>
      </div>
      <table class="tbl">
        <thead><tr><th>Barang / Jasa</th><th class="c">Qty</th><th class="r">Jumlah</th></tr></thead>
        <tbody>${n.items.length ? n.items.map((x) => `<tr><td>${esc(x.nama || '-')}${(x.sn || '').trim() ? `<div class="snl">SN: ${esc(x.sn.trim())}</div>` : ''}<div style="color:#66708F;font-size:12px">${rp(num(x.harga))}</div></td><td class="c">${Number(x.qty) || 0}</td><td class="r">${rp((Number(x.qty) || 0) * num(x.harga))}</td></tr>`).join('')
          : '<tr><td colspan="3" class="c">Belum ada item</td></tr>'}</tbody>
      </table>
      <div class="sum">
        <div><span>Subtotal</span><span>${rp(t.sub)}</span></div>
        ${num(n.diskon) ? `<div><span>Diskon</span><span>- ${rp(num(n.diskon))}</span></div>` : ''}
        <div class="tot"><span>TOTAL</span><span>${rp(t.total)}</span></div>
        <div><span>Dibayar</span><span>${rp(t.bayar)}</span></div>
        ${t.sisa ? `<div style="color:#D90429;font-weight:700"><span>Sisa Pembayaran</span><span>${rp(t.sisa)}</span></div>` : ''}
        ${t.kembali ? `<div><span>Kembalian</span><span>${rp(t.kembali)}</span></div>` : ''}
        <div style="justify-content:center;margin-top:8px"><span class="stamp ${lunas ? '' : 'bl'}">${lunas ? 'LUNAS' : 'BELUM LUNAS'}</span></div>
      </div>
      ${n.garansi ? `<div class="gar">🛡️ ${esc(n.garansi)}</div>` : ''}
      ${n.catatan ? `<div class="gar" style="background:#FFF7E6;color:#7A5200">📝 ${esc(n.catatan)}</div>` : ''}
      <div class="sign">
        <div class="sg"><div class="sl">Pembeli</div><div class="sp"></div><div class="ln"></div><div class="sn">${n.nama ? esc(n.nama) : '(..............................)'}</div></div>
        <div class="sg"><div class="sl">Hormat Kami</div><div class="sp"></div><div class="ln"></div><div class="sn">Laptop Bengkulu</div></div>
      </div>
      <div class="nf">Terima kasih telah berbelanja di Laptop Bengkulu 🙏<br>Simpan nota ini sebagai bukti garansi.<br>Barang yang sudah dibeli tidak dapat ditukar/dikembalikan kecuali klaim garansi.</div>`;
    Store.LS.set(DRAFT_KEY, n);
  }

  function renderItems() {
    $('#nItems').innerHTML = n.items.map((x, i) => `<div class="item-row" data-i="${i}">
      <input data-k="nama" type="text" placeholder="Nama barang/jasa" value="${esc(x.nama)}">
      <input data-k="sn" type="text" placeholder="Serial Number / SN (opsional)" value="${esc(x.sn || '')}" autocapitalize="characters">
      <input data-k="qty" type="number" min="1" value="${Number(x.qty) || 1}">
      <input data-k="harga" type="text" inputmode="numeric" placeholder="Harga" value="${fmt(x.harga)}">
      <button type="button" data-del>✕</button></div>`).join('') || '<p class="hint">Tambah item manual atau ambil dari stok laptop.</p>';
    // daftar stok ready untuk dipilih
    const ready = App.Stok.all().filter((x) => (x.status || 'ready') === 'ready');
    $('#nPilihStok').innerHTML = '<option value="">+ Ambil dari Stok...</option>' +
      ready.map((x) => `<option value="${x.id}">${esc(x.nama)} ${esc(x.kondisi || '')}${x.sn ? ' • SN ' + esc(x.sn) : ''} – ${rp(x.harga)}</option>`).join('');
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
    if (n.stokIds.includes(it.id)) { toast('Unit ini sudah ada di nota'); return; }
    n.items.push({ nama: stokItemName(it), qty: 1, harga: Number(it.harga) || 0, stokId: it.id, sn: it.sn || '',
      modal: Number(it.hargaModal) || 0, div: 'laptop', garansiHari: it.garansi === 'non' ? 0 : it.garansi === '3' ? 90 : 30 });
    n.stokIds.push(it.id);
    n.garansi = it.garansi === 'non' ? 'Non Garansi (Lulus QC & Siap Pakai)' : `Garansi ${it.garansi === '3' ? 3 : 1} Bulan (Mesin & Part)`;
    fill(); toast('Ditambahkan ke nota');
  }
  function fromCCTV(d) {
    n = blank();
    Object.assign(n, { nama: d.nama || '', wa: d.wa || '', alamat: d.alamat || '', items: d.items, diskon: d.diskon || 0,
      garansi: 'Garansi CCTV 1 Tahun (Unit) & 1 Bulan (Instalasi)' });
    fill(); toast('RAB CCTV dipindahkan ke nota');
  }

  const bindTxt = (el, k) => el.addEventListener('input', () => { n[k] = el.value; render(); });
  bindTxt(F.no, 'no'); bindTxt(F.nama, 'nama'); bindTxt(F.wa, 'wa'); bindTxt(F.alamat, 'alamat'); bindTxt(F.catatan, 'catatan');
  F.tanggal.addEventListener('change', () => { n.tanggal = F.tanggal.value; render(); });
  F.metode.addEventListener('change', () => { n.metode = F.metode.value; render(); });
  F.garansi.addEventListener('change', () => { n.garansi = F.garansi.value; render(); });
  App.bindRupiahInput(F.diskon, () => { n.diskon = num(F.diskon.value); render(); });
  F.bayar.addEventListener('input', () => {
    if (F.bayar.value.trim() === '') n.bayar = ''; else { n.bayar = num(F.bayar.value); F.bayar.value = fmt(n.bayar) || '0'; }
    render();
  });

  function waText() {
    const t = totals();
    const L = ['*NOTA PENJUALAN*', '*LAPTOP BENGKULU* 🧾', '',
      `No: ${n.no}`, `Tanggal: ${tglText(n.tanggal)}`, `Pembeli: ${n.nama || '-'}`, ''];
    n.items.forEach((x, i) => L.push(`${i + 1}. ${x.nama}${(x.sn || '').trim() ? `\n    SN: ${x.sn.trim()}` : ''}\n    ${Number(x.qty) || 0} x ${rp(num(x.harga))} = *${rp((Number(x.qty) || 0) * num(x.harga))}*`));
    L.push('');
    L.push(`Subtotal: ${rp(t.sub)}`);
    if (num(n.diskon)) L.push(`Diskon: - ${rp(num(n.diskon))}`);
    L.push(`*TOTAL: ${rp(t.total)}*`);
    L.push(`Dibayar (${n.metode}): ${rp(t.bayar)}`);
    if (t.sisa) L.push(`*Sisa: ${rp(t.sisa)}*`); else L.push('Status: *LUNAS* ✅');
    if (n.garansi) L.push('', `🛡️ ${n.garansi}`);
    if (n.catatan) L.push(`📝 ${n.catatan}`);
    L.push('', 'Terima kasih telah berbelanja di Laptop Bengkulu 🙏', `📞 ${App.TOKO.wa} | TikTok/IG @${App.TOKO.tiktok}`);
    return L.join('\n');
  }

  $('#nKirimWa').addEventListener('click', () => {
    if (!n.items.length) { toast('Tambahkan item dulu'); return; }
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
  $('#nSimpan').addEventListener('click', () => {
    if (!n.items.length) { toast('Tambahkan item dulu'); return; }
    const hist = Store.LS.get(HIST_KEY, []);
    const same = hist.find((x) => x.no === n.no);
    if (same && sig(same) === sig(n)) { toast(`Nota ${n.no} sudah tersimpan`); return; }
    // selalu tambah sebagai transaksi baru; jika nomor sudah dipakai, beri nomor berikutnya
    let info = '';
    // nomor otomatis dari kode perangkat lama (kode baru saja diganti) → pakai nomor dengan kode sekarang
    const mt = /^LB-\d{6}-([A-Z0-9]+)-\d{3}$/.exec(n.no.trim());
    const kodeLama = mt && mt[1] !== App.Device.info().code;
    if (same || !n.no.trim() || kodeLama) { n.no = nextNo(); F.no.value = n.no; info = ` sebagai ${n.no}`; render(); }
    const t = totals();
    const rec = JSON.parse(JSON.stringify(Object.assign({}, n, { id: Store.uid(), total: t.total, sub: t.sub, lunas: t.sisa === 0, saved: Date.now() })));
    delete rec.voidedAt; delete rec.voidReason;
    rec.items.forEach((x) => { if (!x.div) x.div = guessDiv(x.nama); });
    // riwayat nota hanya bertambah (append-only); pembatalan memakai VOID, bukan hapus
    hist.unshift(rec);
    Store.LS.set(HIST_KEY, hist);
    App.Changes.log('nota', rec.id, rec.no, null, rec, 'NOTA_BARU');
    renderRiwayat(); renderFin();
    // tawarkan ubah status stok jadi TERJUAL bila nota lunas
    const units = (n.stokIds || []).map((id) => App.Stok.get(id)).filter((it) => it && it.status !== 'terjual');
    if (t.sisa === 0 && units.length) tawarTerjual(units, n.no);
    else toast('Nota disimpan' + info + ' • tekan Nota Baru untuk transaksi berikutnya');
  });
  function tawarTerjual(units, no) {
    App.sheet(`Nota ${no} tersimpan • LUNAS ✅`, `
      <p>Ubah status unit berikut menjadi <b>TERJUAL (SOLD)</b> di Stok Laptop?</p>
      <div class="sold-list">${units.map((it) => `<label class="check"><input type="checkbox" data-id="${it.id}" checked> ${esc(it.nama)} ${esc(it.kondisi || '')}${it.sn ? ' • SN ' + esc(it.sn) : ''}</label>`).join('')}</div>
      <div class="action-row mt"><button class="btn red" id="tjYa" type="button">Ya, tandai TERJUAL</button><button class="btn ghost" id="tjNo" type="button">Nanti saja</button></div>`,
    (root, close) => {
      root.querySelector('#tjNo').addEventListener('click', close);
      root.querySelector('#tjYa').addEventListener('click', () => {
        let c = 0;
        root.querySelectorAll('input[data-id]:checked').forEach((cb) => { const it = App.Stok.get(cb.dataset.id); if (it) { it.status = 'terjual'; App.Stok.upsert(it); c++; } });
        close(); toast(c ? `${c} unit ditandai TERJUAL (SOLD)` : 'Tidak ada unit diubah');
        document.dispatchEvent(new CustomEvent('stokchange'));
      });
    });
  }
  const guessDiv = (nama) => (/cctv|kamera|camera|dvr|nvr|hdd|hardisk|kabel|bnc|konektor|adaptor|power supply|instal|pemasangan|setting online|hikvision|dahua|ezviz|imou|spc|transport/i.test(nama || '') ? 'cctv' : 'laptop');

  const notaBaru = () => {
    const hist = Store.LS.get(HIST_KEY, []);
    const saved = hist.find((x) => x.no === n.no);
    if (n.items.length && (!saved || sig(saved) !== sig(n)) && !nBaruConfirm) {
      nBaruConfirm = true; setTimeout(() => (nBaruConfirm = false), 3000);
      toast('Nota ini belum disimpan. Tekan Nota Baru sekali lagi untuk tetap membuat nota baru'); return;
    }
    nBaruConfirm = false; n = blank(); fill(); window.scrollTo(0, 0); toast(`Nota baru ${n.no}`);
  };
  $('#nBaru').addEventListener('click', notaBaru);
  $('#nBaru2').addEventListener('click', notaBaru);
  let nBaruConfirm = false;

  async function notaPDF() {
    if (!window.jspdf) throw new Error('Pustaka PDF belum termuat');
    const canvas = await App.elementToPNG($('#notaPreview'), 3, 'canvas');
    const W = 148, M = 6; // lebar kertas A5 (mm) & margin
    const w = W - M * 2, h = (canvas.height / canvas.width) * w;
    const doc = new window.jspdf.jsPDF({ unit: 'mm', format: [W, h + M * 2], orientation: 'portrait', compress: true });
    doc.setProperties({ title: `Nota ${n.no}`, author: 'Laptop Bengkulu', subject: 'Nota Penjualan' });
    doc.addImage(canvas.toDataURL('image/png'), 'PNG', M, M, w, h, undefined, 'FAST');
    return doc.output('datauristring');
  }
  $('#nSimpanPdf').addEventListener('click', async () => {
    if (!n.items.length) { toast('Tambahkan item dulu'); return; }
    App.loading(true, 'Membuat PDF nota...');
    try { await App.saveFile(await notaPDF(), `Nota_${App.slug(n.no)}.pdf`); }
    catch (e) { toast('Gagal: ' + e.message); }
    finally { App.loading(false); }
  });
  $('#nKirimPdf').addEventListener('click', async () => {
    if (!n.items.length) { toast('Tambahkan item dulu'); return; }
    App.loading(true, 'Menyiapkan PDF nota...');
    try { await App.shareFile(await notaPDF(), `Nota_${App.slug(n.no)}.pdf`, `Nota ${n.no} - Laptop Bengkulu`); }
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
  function garansiItem(nota, x) {
    const hari = x.garansiHari != null ? Number(x.garansiHari) : hariGaransiNota(nota.garansi);
    if (!hari) return { hari: 0 };
    const start = new Date((nota.tanggal || today()) + 'T00:00:00').getTime();
    const end = start + hari * DAY;
    const now = new Date(today() + 'T00:00:00').getTime();
    return { hari, end, sisa: Math.round((end - now) / DAY) };
  }
  const tglPendek = (ms) => new Date(ms).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  function badgeGaransi(g) {
    if (!g.hari) return '<span class="wb none">Tanpa Garansi</span>';
    if (g.sisa < 0) return '<span class="wb end">GARANSI HABIS</span>';
    return `<span class="wb ok">GARANSI AKTIF (${g.sisa === 0 ? 'Hari Terakhir' : `Sisa ${g.sisa} Hari`})</span>`;
  }
  const notaVoid = (x) => !!x.voidedAt;
  const notaLunas = (x) => (x.lunas != null ? !!x.lunas : x.bayar === '' || x.bayar == null || num(x.bayar) >= num(x.total));

  function renderRiwayat() {
    const hist = Store.LS.get(HIST_KEY, []);
    $('#nRiwayat').innerHTML = hist.length ? hist.slice(0, 80).map((x, i) => {
      const items = (x.items || []).filter((it) => (it.nama || '').trim());
      const shown = items.slice(0, 4);
      const gl = shown.map((it) => {
        const g = garansiItem(x, it);
        return `<div class="wl"><span class="nm">${esc(it.nama.length > 46 ? it.nama.slice(0, 44) + '…' : it.nama)}</span>${it.sn ? ` • SN ${esc(it.sn)}` : ''}<br>
          ${g.hari ? `s/d ${tglPendek(g.end)} ` : ''}${badgeGaransi(g)}</div>`;
      }).join('') + (items.length > shown.length ? `<div class="wl">+${items.length - shown.length} item lainnya</div>` : '');
      const vd = notaVoid(x);
      return `<div class="riwayat-item ${vd ? 'void' : ''}" data-i="${i}">
      <div class="i"><b>${esc(x.no)}</b> – ${esc(x.nama || '-')}${vd ? '<span class="rw-st v">DIBATALKAN (VOID)</span>' : `<span class="rw-st ${notaLunas(x) ? 'l' : 'b'}">${notaLunas(x) ? 'LUNAS' : 'BELUM LUNAS'}</span>`}
        <div>${esc(tglText(x.tanggal))} • ${rp(x.total)}</div>
        ${vd ? `<div class="vr">Dibatalkan ${esc(new Date(x.voidedAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }))}${x.voidReason ? ': ' + esc(x.voidReason) : ''}</div>` : `<div class="gl">${gl}</div>`}</div>
      <button class="btn small ghost" data-a="buka">Buka</button>
      ${vd ? '' : '<button class="btn small danger" data-a="void" title="Batalkan nota (VOID)">VOID</button>'}</div>`;
    }).join('') : '<p class="hint">Belum ada nota tersimpan.</p>';
  }

  // ---------- ringkasan keuangan bulanan (hanya nota LUNAS) ----------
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
    const D = { laptop: { o: 0, m: 0 }, cctv: { o: 0, m: 0 } };
    let tanpaModal = 0;
    lunas.forEach((x) => {
      const items = (x.items || []).filter((it) => (it.nama || '').trim());
      const sub = items.reduce((a, it) => a + (Number(it.qty) || 0) * num(it.harga), 0);
      const k = sub ? Math.max(0, sub - num(x.diskon)) / sub : 0; // diskon dibagi proporsional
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
    const O = D.laptop.o + D.cctv.o, M = D.laptop.m + D.cctv.m, P = O - M;
    const row = (nm, d) => `<span class="n">${nm}</span><span>${rp(d.o)}</span><span>${rp(d.m)}</span><span class="pf">${rp(d.o - d.m)}</span>`;
    $('#finBody').innerHTML = `
      <div class="fin-kpi">
        <div><small>Total Omzet</small><b>${rp(O)}</b></div>
        <div><small>Total Modal Keluar</small><b>${rp(M)}</b></div>
        <div class="p ${P < 0 ? 'neg' : ''}"><small>Laba Bersih</small><b>${rp(P)}</b></div>
      </div>
      <div class="fin-div">
        <span class="h">Divisi</span><span class="h">Omzet</span><span class="h">Modal</span><span class="h">Profit</span>
        ${row('💻 Laptop Seken', D.laptop)}
        ${row('📹 CCTV & Jasa Instalasi', D.cctv)}
      </div>
      <div class="fin-note">${BULAN[m]} ${y}: ${lunas.length} nota aktif & lunas dihitung${aktif.length - lunas.length ? `, ${aktif.length - lunas.length} belum lunas` : ''}${notas.length - aktif.length ? `, ${notas.length - aktif.length} nota VOID` : ''} tidak dihitung.${tanpaModal ? ` ⚠️ ${tanpaModal} barang belum punya harga modal (dianggap Rp 0).` : ''} Hanya untuk pemilik, tidak tampil di nota/WA.</div>`;
  }
  $('#finBulan').addEventListener('change', renderFin);
  $('#finTahun').addEventListener('change', renderFin);

  $('#nRiwayat').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const i = +b.closest('.riwayat-item').dataset.i;
    const hist = Store.LS.get(HIST_KEY, []);
    const x = hist[i]; if (!x) return;
    if (b.dataset.a === 'buka') {
      n = Object.assign(blank(), x); delete n.id; delete n.voidedAt; delete n.voidReason; fill(); window.scrollTo(0, 0);
      toast(notaVoid(x) ? 'Nota VOID dibuka (simpan ulang = nota baru)' : 'Nota dibuka');
    } else voidSheet(x);
  });
  /** Batalkan nota: nota tetap ada di riwayat, ditandai VOID + alasan */
  function voidSheet(x) {
    App.sheet(`Batalkan Nota ${x.no}?`, `
      <p>Nota <b>tidak dihapus</b>, hanya ditandai <b>DIBATALKAN (VOID)</b> dan tidak dihitung di rekap keuangan.</p>
      <label>Alasan pembatalan</label><input id="vAlasan" type="text" placeholder="mis. salah input / pembeli batal">
      <div class="action-row mt"><button class="btn danger" id="vYa" type="button">Ya, VOID nota</button><button class="btn ghost" id="vNo" type="button">Batal</button></div>`,
    (root, close) => {
      root.querySelector('#vNo').addEventListener('click', close);
      root.querySelector('#vYa').addEventListener('click', () => {
        const hist = Store.LS.get(HIST_KEY, []);
        const rec = hist.find((h) => h.id === x.id); if (!rec || rec.voidedAt) { close(); return; }
        rec.voidedAt = new Date().toISOString(); rec.voidReason = root.querySelector('#vAlasan').value.trim();
        Store.LS.set(HIST_KEY, hist);
        App.Changes.log('nota', rec.id, rec.no, { voidedAt: null, voidReason: null }, { voidedAt: rec.voidedAt, voidReason: rec.voidReason || null }, 'NOTA_VOID');
        close(); renderRiwayat(); renderFin(); toast(`Nota ${rec.no} dibatalkan (VOID)`);
      });
    });
  }

  document.addEventListener('stokchange', renderItems);
  document.addEventListener('tabshow', (e) => { if (e.detail === 'nota') { finInit(); renderFin(); renderRiwayat(); } });
  document.addEventListener('tabshow', (e) => { if (e.detail === 'nota') renderItems(); });
  fill(); renderRiwayat(); finInit(); renderFin();

  document.addEventListener('datarestored', () => { n = Object.assign(blank(), Store.LS.get(DRAFT_KEY, {})); fill(); renderRiwayat(); finInit(); renderFin(); });
  document.addEventListener('syncapplied', () => { renderRiwayat(); finInit(); renderFin(); renderItems(); });

  App.NotaTab = { addFromStok, fromCCTV };
})();
