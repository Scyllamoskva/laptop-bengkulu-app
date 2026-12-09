/* Tab NOTA: struk penjualan laptop / jasa & unit CCTV, siap kirim ke WhatsApp */
(function () {
  const { $, esc, num, rp, toast } = App;
  const DRAFT_KEY = 'lb_nota_draft';
  const HIST_KEY = 'lb_nota_riwayat';
  const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  /** Nomor urut unik per hari: LB-YYMMDD-001, 002, ... (ambil nomor terbesar di riwayat + 1) */
  function nextNo() {
    const d = new Date(); const p = (x) => String(x).padStart(2, '0');
    const base = `LB-${String(d.getFullYear()).slice(2)}${p(d.getMonth() + 1)}${p(d.getDate())}`;
    const max = Store.LS.get(HIST_KEY, []).reduce((m, x) => {
      const mt = String(x.no || '').match(/^(LB-\d{6})-(\d+)$/);
      return mt && mt[1] === base ? Math.max(m, +mt[2]) : m;
    }, 0);
    return `${base}-${String(max + 1).padStart(3, '0')}`;
  }
  const noDipakai = (no) => Store.LS.get(HIST_KEY, []).some((x) => x.no === no);
  /** Isi nota yang dibandingkan untuk mendeteksi simpan ganda */
  const sig = (x) => JSON.stringify(['tanggal', 'nama', 'wa', 'alamat', 'items', 'diskon', 'bayar', 'metode', 'garansi', 'catatan'].map((k) => x[k]));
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
        <div class="lg">${ICONS.LOGO_MARK}</div>
        <div class="nm"><span class="r">LAPTOP</span> <span class="b">BENGKULU</span></div>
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
        <tbody>${n.items.length ? n.items.map((x) => `<tr><td>${esc(x.nama || '-')}<div style="color:#66708F;font-size:12px">${rp(num(x.harga))}</div></td><td class="c">${Number(x.qty) || 0}</td><td class="r">${rp((Number(x.qty) || 0) * num(x.harga))}</td></tr>`).join('')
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
      <input data-k="qty" type="number" min="1" value="${Number(x.qty) || 1}">
      <input data-k="harga" type="text" inputmode="numeric" placeholder="Harga" value="${fmt(x.harga)}">
      <button type="button" data-del>✕</button></div>`).join('') || '<p class="hint">Tambah item manual atau ambil dari stok laptop.</p>';
    // daftar stok ready untuk dipilih
    const ready = App.Stok.all().filter((x) => (x.status || 'ready') === 'ready');
    $('#nPilihStok').innerHTML = '<option value="">+ Ambil dari Stok...</option>' +
      ready.map((x) => `<option value="${x.id}">${esc(x.nama)} ${esc(x.kondisi || '')} – ${rp(x.harga)}</option>`).join('');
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
  $('#nAddItem').addEventListener('click', () => { n.items.push({ nama: '', qty: 1, harga: 0 }); renderItems(); render(); });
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
    n.items.push({ nama: stokItemName(it), qty: 1, harga: Number(it.harga) || 0, stokId: it.id });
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
    n.items.forEach((x, i) => L.push(`${i + 1}. ${x.nama}\n    ${Number(x.qty) || 0} x ${rp(num(x.harga))} = *${rp((Number(x.qty) || 0) * num(x.harga))}*`));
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
    if (same || !n.no.trim()) { n.no = nextNo(); F.no.value = n.no; info = ` sebagai ${n.no}`; render(); }
    const rec = JSON.parse(JSON.stringify(Object.assign({}, n, { total: totals().total, saved: Date.now() })));
    hist.unshift(rec);
    Store.LS.set(HIST_KEY, hist.slice(0, 500));
    // tandai unit stok sebagai terjual
    let sold = 0;
    (n.stokIds || []).forEach((id) => { const it = App.Stok.get(id); if (it && it.status !== 'terjual') { it.status = 'terjual'; App.Stok.upsert(it); sold++; } });
    toast('Nota disimpan' + info + (sold ? ` • ${sold} unit ditandai terjual` : '') + ' • tekan Nota Baru untuk transaksi berikutnya');
    renderRiwayat();
    document.dispatchEvent(new CustomEvent('stokchange'));
  });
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

  function renderRiwayat() {
    const hist = Store.LS.get(HIST_KEY, []);
    $('#nRiwayat').innerHTML = hist.length ? hist.slice(0, 50).map((x, i) => `<div class="riwayat-item" data-i="${i}">
      <div class="i"><b>${esc(x.no)}</b> – ${esc(x.nama || '-')}<div>${esc(tglText(x.tanggal))} • ${rp(x.total)}</div></div>
      <button class="btn small ghost" data-a="buka">Buka</button>
      <button class="btn small danger" data-a="hapus">✕</button></div>`).join('') : '<p class="hint">Belum ada nota tersimpan.</p>';
  }
  let delPending = -1;
  $('#nRiwayat').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const i = +b.closest('.riwayat-item').dataset.i;
    const hist = Store.LS.get(HIST_KEY, []);
    if (b.dataset.a === 'buka') { n = Object.assign(blank(), hist[i]); fill(); window.scrollTo(0, 0); toast('Nota dibuka'); }
    else {
      if (delPending !== i) { delPending = i; toast('Tekan ✕ sekali lagi untuk menghapus nota'); setTimeout(() => (delPending = -1), 3000); return; }
      hist.splice(i, 1); Store.LS.set(HIST_KEY, hist); delPending = -1; renderRiwayat();
    }
  });

  document.addEventListener('stokchange', renderItems);
  document.addEventListener('tabshow', (e) => { if (e.detail === 'nota') renderItems(); });
  fill(); renderRiwayat();

  // ---------- Data & Pengaturan: backup, restore, API key ----------
  const BACKUP_KEYS = ['lb_stok_v1', 'lb_cctv_db_v1', 'lb_cctv_rab_v2', 'lb_nota_riwayat', 'lb_nota_draft', 'lb_grid_sel'];
  $('#btnBackup').addEventListener('click', async () => {
    App.loading(true, 'Menyiapkan backup...');
    try {
      const photos = await Store.Photos.all(); delete photos.draft;
      const data = { app: 'laptop-bengkulu', versi: 2, waktu: new Date().toISOString(), data: {}, photos };
      BACKUP_KEYS.forEach((k) => { const v = Store.LS.get(k, null); if (v != null) data.data[k] = v; });
      const msg = App.saveText(JSON.stringify(data), `Backup_LaptopBengkulu_${App.fileStamp()}.json`);
      if (msg === 'OK' && !App.isApp) toast('Backup diunduh');
    } finally { App.loading(false); }
  });
  $('#fRestore').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = '';
    if (!f) return;
    App.loading(true, 'Memulihkan data...');
    try {
      const d = JSON.parse(await f.text());
      if (d.app !== 'laptop-bengkulu') throw new Error('File bukan backup Laptop Bengkulu');
      if (d.data) Object.entries(d.data).forEach(([k, v]) => { if (BACKUP_KEYS.includes(k)) Store.LS.set(k, v); });
      else { // backup versi 1
        if (Array.isArray(d.stok)) Store.LS.set('lb_stok_v1', d.stok);
        if (Array.isArray(d.nota)) Store.LS.set(HIST_KEY, d.nota);
      }
      for (const [k, v] of Object.entries(d.photos || {})) await Store.Photos.set(k, v);
      n = Object.assign(blank(), Store.LS.get(DRAFT_KEY, {})); fill(); renderRiwayat();
      document.dispatchEvent(new CustomEvent('datarestored'));
      document.dispatchEvent(new CustomEvent('stokchange'));
      toast('Data berhasil dipulihkan');
    } catch (err) { toast('Gagal memulihkan: ' + err.message); }
    finally { App.loading(false); }
  });
  const aiKey = $('#aiKey');
  const aiInfo = () => {
    const p = App.aiProvider(aiKey.value);
    $('#aiKeyInfo').innerHTML = p === 'gemini' ? '✅ Kunci <b>Google Gemini</b> (gratis) terdeteksi. Impor via Foto memakai Gemini Flash.'
      : p === 'claude' ? '✅ Kunci <b>Claude</b> terdeteksi. Impor via Foto memakai Claude Opus 5.5 (berbayar).'
      : aiKey.value.trim() ? '⚠️ Format kunci tidak dikenal. Kunci Gemini diawali <b>AIza</b>, kunci Claude diawali <b>sk-ant-</b>.'
      : 'Dipakai untuk membaca foto spesifikasi laptop & pricelist CCTV. Gunakan kunci <b>Google Gemini (gratis, AIza...)</b> atau Claude (sk-ant-...).';
  };
  aiKey.value = Store.LS.get(App.AI_KEY, '') || '';
  aiInfo();
  aiKey.addEventListener('input', aiInfo);
  $('#aiSave').addEventListener('click', () => {
    const v = aiKey.value.trim(); aiKey.value = v;
    if (v && !App.aiProvider(v)) { toast('Format API Key tidak dikenal (AIza... atau sk-ant-...)'); return; }
    Store.LS.set(App.AI_KEY, v); aiInfo();
    toast(v ? `API Key ${App.aiProvider(v) === 'gemini' ? 'Gemini' : 'Claude'} disimpan` : 'API Key kosong');
  });
  $('#aiDel').addEventListener('click', () => { Store.LS.del(App.AI_KEY); aiKey.value = ''; aiInfo(); toast('API Key dihapus'); });

  App.NotaTab = { addFromStok, fromCCTV };
})();
