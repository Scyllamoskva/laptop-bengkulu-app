/* Tab CCTV: Database produk (modal K.I.B & harga jual USER) + Kalkulator RAB dengan ringkasan laba */
(function () {
  const { $, esc, num, rp, toast } = App;
  const DB_KEY = 'lb_cctv_db_v1';
  const RAB_KEY = 'lb_cctv_rab_v2';
  const fmt = (v) => (num(v) ? num(v).toLocaleString('id-ID').replace(/,/g, '.') : '0');

  // ======================= DATABASE =======================
  // kunci penggabungan: MEREK|KODE (huruf besar, spasi dirapikan, tanda "-" tetap). Tanpa kode → pakai nama barang.
  const normKey = App.normKey;
  const keyOf = (x) => normKey(x.merek) + '|' + normKey(x.kode || x.nama);
  // nama kolom di paket update: modal → modal_kib, jual → harga_user
  const view = (x) => x && ({ merek: x.merek || '', kode: x.kode || '', tipe: x.tipe || '', nama: x.nama || '', satuan: x.satuan || '',
    modal_kib: Number(x.modal) || 0, harga_user: Number(x.jual) || 0, deletedAt: x.deletedAt || null });
  const title = (x) => [x.merek, x.kode || x.nama].filter(Boolean).join(' ');
  const DB = {
    raw() { return Store.LS.get(DB_KEY, null) || []; },
    all() { return this.raw().filter((x) => !x.deletedAt); },
    save(l) { Store.LS.set(DB_KEY, l); },
    get(id) { return this.all().find((x) => x.id === id); },
    keyOf, view, title,
    /** cari produk aktif dengan kunci sama (atau produk lama tanpa kode yang namanya diawali kode tsb) */
    findByKey(x) {
      const k = keyOf(x), all = this.all();
      let hit = all.find((y) => keyOf(y) === k);
      if (!hit && x.kode) {
        const m = normKey(x.merek), kd = normKey(x.kode);
        hit = all.find((y) => !y.kode && normKey(y.merek) === m && (normKey(y.nama) === kd || normKey(y.nama).startsWith(kd + ' ')));
      }
      return hit;
    },
    upsert(p, opt) {
      const l = this.raw(); const i = l.findIndex((x) => x.id === p.id);
      const before = i >= 0 ? l[i] : null;
      p = Object.assign({}, p, { updated: Date.now() });
      if (i >= 0) l[i] = p; else l.unshift(p);
      this.save(l);
      if (!(opt && opt.silent)) App.Changes.log('cctv', p.id, title(p), before && !before.deletedAt ? view(before) : null, view(p));
      return p;
    },
    /** hapus = soft delete */
    remove(id) {
      const p = this.raw().find((x) => x.id === id); if (!p || p.deletedAt) return;
      this.upsert(Object.assign({}, p, { deletedAt: new Date().toISOString() }));
    },
    /** gabungkan hasil impor: kunci sama → perbarui produk lama (kolom kosong tidak menimpa nilai lama) */
    merge(items, replace) {
      const map = new Map(); let dup = 0;
      items.forEach((x) => { const k = keyOf(x); if (map.has(k)) { map.delete(k); dup++; } map.set(k, x); }); // baris terakhir menang
      const res = { tambah: 0, ubah: 0, sama: 0, dup };
      const keep = new Set();
      map.forEach((x) => {
        const old = this.findByKey(x);
        if (!old) { this.upsert(x); keep.add(x.id); res.tambah++; return; }
        const merged = Object.assign({}, old);
        // kolom kosong tidak menimpa; merek/kode yang sama (beda huruf/spasi saja) tetap memakai tulisan lama
        ['merek', 'kode', 'nama', 'satuan'].forEach((f) => { if (String(x[f] || '').trim() && normKey(x[f]) !== normKey(old[f])) merged[f] = String(x[f]).trim(); });
        if (x.tipe && (!old.tipe || old.tipe === 'Lainnya')) merged.tipe = x.tipe;
        if (Number(x.modal)) merged.modal = Number(x.modal);
        if (Number(x.jual)) merged.jual = Number(x.jual);
        keep.add(old.id);
        if (JSON.stringify(view(merged)) === JSON.stringify(view(old))) { res.sama++; return; }
        this.upsert(merged); res.ubah++;
      });
      if (replace) this.all().forEach((x) => { if (!keep.has(x.id)) this.remove(x.id); });
      return res;
    },
  };
  if (Store.LS.get(DB_KEY, null) == null) DB.save(window.SEED_CCTV_DB || []);
  App.CctvDB = DB;

  // ---------- sub menu ----------
  function setMode(m) {
    document.querySelectorAll('#cctvMode button').forEach((b) => b.classList.toggle('active', b.dataset.mode === m));
    $('#cctvRab').hidden = m !== 'rab';
    $('#cctvDb').hidden = m !== 'db';
    if (m === 'db') renderDb(); else { fillPickers(); render(); }
  }
  document.querySelectorAll('#cctvMode button').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));

  // ---------- daftar database ----------
  $('#dbFilter').innerHTML = '<option value="">Semua Tipe</option>' + window.CCTV_TIPE.map((t) => `<option>${t}</option>`).join('');
  function renderDb() {
    const all = DB.all();
    const q = $('#dbCari').value.trim().toLowerCase();
    const t = $('#dbFilter').value;
    const items = all.filter((x) => (!t || x.tipe === t) && (!q || (x.merek + ' ' + (x.kode || '') + ' ' + x.nama + ' ' + x.tipe).toLowerCase().includes(q)));
    const tanpaModal = all.filter((x) => !Number(x.modal)).length;
    $('#dbSummary').innerHTML = `<b>${all.length}</b> produk${tanpaModal ? ` • <span style="color:#C4420A">${tanpaModal} belum ada harga modal K.I.B</span>` : ''}`;
    $('#dbList').innerHTML = items.length ? items.map((x) => `<div class="db-item" data-id="${x.id}">
      <div class="i"><span class="tipe-chip">${esc(x.tipe)}</span><b>${esc(x.nama)}</b>
        <div class="m">${esc(x.merek || '-')}${x.kode ? ' • ' + esc(x.kode) : ''} • per ${esc(x.satuan || 'unit')}</div>
        <div class="p"><span class="k owner-only">K.I.B ${rp(x.modal)} • </span><span class="u">USER ${rp(x.jual)}</span>
        ${Number(x.modal) ? `<span class="owner-only" style="color:#137A3C"> • laba ${rp(x.jual - x.modal)}</span>` : ''}</div></div>
      <button class="btn small ghost" data-a="edit">Edit</button>
      <button class="btn small danger" data-a="del">✕</button></div>`).join('') : '<p class="hint">Tidak ada produk.</p>';
  }
  $('#dbCari').addEventListener('input', renderDb);
  $('#dbFilter').addEventListener('change', renderDb);
  let delPending = null;
  $('#dbList').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const id = b.closest('[data-id]').dataset.id;
    if (b.dataset.a === 'edit') dbSheet(DB.get(id));
    else {
      if (delPending !== id) { delPending = id; toast('Tekan ✕ sekali lagi untuk menghapus'); setTimeout(() => (delPending = null), 3000); return; }
      DB.remove(id); renderDb(); fillPickers(); toast('Produk dihapus');
    }
  });
  $('#dbTambah').addEventListener('click', () => dbSheet(null));

  function dbSheet(p) {
    const isNew = !p;
    p = p ? Object.assign({}, p) : { id: Store.uid(), merek: '', kode: '', tipe: 'Kamera', nama: '', modal: 0, jual: 0, satuan: 'unit' };
    App.sheet(isNew ? 'Tambah Produk CCTV' : 'Edit Produk CCTV', `
      <div class="grid2">
        <div><label>Merek</label><input id="pdMerek" type="text" value="${esc(p.merek)}"></div>
        <div><label>Tipe</label><select id="pdTipe">${window.CCTV_TIPE.map((t) => `<option ${t === p.tipe ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      </div>
      <div class="grid2">
        <div><label>Kode / Tipe Produk</label><input id="pdKode" type="text" value="${esc(p.kode || '')}" placeholder="mis. DS-2CE16D0T-EXIPF" autocapitalize="characters"></div>
        <div><label>Nama Barang</label><input id="pdNama" type="text" value="${esc(p.nama)}"></div>
      </div>
      <div class="grid2">
        <div><label>Harga Modal (K.I.B)</label><input id="pdModal" type="text" inputmode="numeric" value="${fmt(p.modal)}"></div>
        <div><label>Harga Jual Default (USER)</label><input id="pdJual" type="text" inputmode="numeric" value="${fmt(p.jual)}"></div>
      </div>
      <label>Satuan</label><input id="pdSatuan" type="text" value="${esc(p.satuan || 'unit')}" placeholder="unit / meter / set">
      <div class="action-row mt"><button class="btn navy" id="pdSave" type="button">💾 Simpan</button></div>`,
    (root, close) => {
      App.bindRupiahInput(root.querySelector('#pdModal'));
      App.bindRupiahInput(root.querySelector('#pdJual'));
      root.querySelector('#pdSave').addEventListener('click', () => {
        const nama = root.querySelector('#pdNama').value.trim();
        if (!nama) { toast('Isi nama barang'); return; }
        Object.assign(p, { merek: root.querySelector('#pdMerek').value.trim(), kode: root.querySelector('#pdKode').value.trim(), tipe: root.querySelector('#pdTipe').value, nama,
          modal: num(root.querySelector('#pdModal').value), jual: num(root.querySelector('#pdJual').value), satuan: root.querySelector('#pdSatuan').value.trim() || 'unit' });
        const twin = DB.all().find((x) => x.id !== p.id && keyOf(x) === keyOf(p));
        if (twin) { toast(`Sudah ada produk dengan merek & kode sama: ${twin.nama}`); return; }
        DB.upsert(p); close(); renderDb(); fillPickers(); toast('Produk disimpan');
      });
    });
  }

  const EXAMPLE = JSON.stringify([
    { merek: 'Hikvision', kode: 'DS-2CE16D0T-EXIPF', tipe: 'Kamera', nama_barang: 'DS-2CE16D0T-EXIPF 2MP Outdoor', harga_modal: 210000, harga_jual_default: 285000, satuan: 'unit' },
    { merek: 'Hikvision', tipe: 'DVR', nama_barang: 'iDS-7204HQHI-M1/S DVR 4 Channel', harga_modal: 560000, harga_jual_default: 720000 },
    { merek: 'WD', tipe: 'HDD', nama_barang: 'WD Purple 1TB', kib: 690000, user: 820000 },
  ], null, 2);
  const box = App.importBox('cctv', EXAMPLE, (arr, replace) => {
    const items = arr.map(App.normCctv).filter(Boolean);
    if (!items.length) throw new Error('Tidak ada produk yang dikenali (butuh kolom "nama_barang")');
    const r = DB.merge(items, replace);
    renderDb(); fillPickers();
    return { n: r.tambah + r.ubah, msg: `${r.tambah} produk baru, ${r.ubah} diperbarui, ${r.sama} tidak berubah` + (r.dup ? ` • ${r.dup} baris duplikat: dipakai baris terakhir` : '') };
  });
  $('#dbImport').innerHTML = box.html;
  box.mount($('#dbImport'));

  // ======================= KALKULATOR RAB =======================
  const blankRab = () => ({ nama: '', wa: '', lokasi: '', rows: [], titik: 0, titikManual: false, jasa: 150000, transport: 0, diskon: 0 });
  let R = Object.assign(blankRab(), Store.LS.get(RAB_KEY, {}));
  const el = { nama: $('#cNama'), wa: $('#cWa'), lokasi: $('#cLokasi'), titik: $('#cTitik'), jasa: $('#cJasa'), transport: $('#cTransport'), diskon: $('#cDiskon') };

  function autoTitik() {
    return R.rows.filter((r) => r.tipe === 'Kamera').reduce((a, r) => a + (Number(r.qty) || 0), 0);
  }
  function hitung() {
    const titik = R.titikManual ? Number(R.titik) || 0 : autoTitik();
    const rows = R.rows.map((r) => ({ ...r, qty: Number(r.qty) || 0, jual: num(r.jual), modal: num(r.modal) }));
    const lines = rows.filter((r) => r.qty > 0 && (r.nama || '').trim()).map((r) => ({ nama: r.nama, qty: r.qty, sat: r.satuan || 'unit', harga: r.jual, total: r.qty * r.jual, modal: r.qty * r.modal }));
    if (titik && num(R.jasa)) lines.push({ nama: 'Jasa Pemasangan (per titik kamera)', qty: titik, sat: 'titik', harga: num(R.jasa), total: titik * num(R.jasa), modal: 0 });
    if (num(R.transport)) lines.push({ nama: 'Biaya Transport', qty: 1, sat: 'kali', harga: num(R.transport), total: num(R.transport), modal: 0 });
    const subtotal = lines.reduce((a, x) => a + x.total, 0);
    const diskon = num(R.diskon);
    const total = Math.max(0, subtotal - diskon);
    const modal = lines.reduce((a, x) => a + x.modal, 0);
    const tanpaModal = rows.filter((r) => r.qty > 0 && !r.modal).length;
    return { titik, lines, subtotal, diskon, total, modal, laba: total - modal, tanpaModal };
  }
  const tanggal = () => new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

  function renderRows() {
    $('#cRows').innerHTML = R.rows.length ? R.rows.map((r, i) => `<div class="rab-row" data-i="${i}">
      <div class="r1"><input data-k="nama" type="text" value="${esc(r.nama)}" placeholder="Nama barang"><button type="button" data-del>✕</button></div>
      <div class="r2">
        <div><label>Qty</label><input data-k="qty" type="number" min="0" value="${Number(r.qty) || 0}"></div>
        <div><label>Satuan</label><input data-k="satuan" type="text" value="${esc(r.satuan || 'unit')}"></div>
        <div class="owner-only"><label>Modal K.I.B</label><input data-k="modal" type="text" inputmode="numeric" value="${fmt(r.modal)}"></div>
        <div><label>Harga Jual</label><input data-k="jual" type="text" inputmode="numeric" value="${fmt(r.jual)}"></div>
      </div>
      <div class="sub">Jumlah: <b>${rp((Number(r.qty) || 0) * num(r.jual))}</b></div></div>`).join('')
      : '<p class="hint">Belum ada barang. Gunakan Paket Cepat atau tambah dari database.</p>';
  }
  $('#cRows').addEventListener('input', (e) => {
    const row = e.target.closest('.rab-row'); if (!row) return;
    const r = R.rows[+row.dataset.i]; const k = e.target.dataset.k;
    if (k === 'modal' || k === 'jual') { r[k] = num(e.target.value); e.target.value = fmt(r[k]); }
    else r[k] = e.target.value;
    row.querySelector('.sub b').textContent = rp((Number(r.qty) || 0) * num(r.jual));
    render();
  });
  $('#cRows').addEventListener('click', (e) => {
    if (!e.target.closest('[data-del]')) return;
    R.rows.splice(+e.target.closest('.rab-row').dataset.i, 1); renderRows(); render();
  });
  const addRow = (p, qty) => {
    const ex = R.rows.find((r) => r.dbId && p.id && r.dbId === p.id);
    if (ex) ex.qty = (Number(ex.qty) || 0) + qty;
    else R.rows.push({ dbId: p.id || null, tipe: p.tipe || 'Lainnya', nama: p.nama, qty, satuan: p.satuan || 'unit', modal: Number(p.modal) || 0, jual: Number(p.jual) || 0 });
  };
  $('#cPilihDb').addEventListener('change', (e) => {
    const p = DB.get(e.target.value); e.target.value = '';
    if (!p) return;
    addRow(p, 1); renderRows(); render(); toast('Ditambahkan: ' + p.nama);
  });
  $('#cAddManual').addEventListener('click', () => { R.rows.push({ tipe: 'Lainnya', nama: '', qty: 1, satuan: 'unit', modal: 0, jual: 0 }); renderRows(); render(); });

  // ---------- pilihan dari database ----------
  function optGroups(filterFn) {
    const all = DB.all().filter(filterFn || (() => true));
    return window.CCTV_TIPE.map((t) => {
      const g = all.filter((x) => x.tipe === t);
      return g.length ? `<optgroup label="${t}">${g.map((x) => `<option value="${x.id}">${esc((x.merek && x.merek !== 'Umum' ? x.merek + ' ' : '') + x.nama)} – ${rp(x.jual)}</option>`).join('')}</optgroup>` : '';
    }).join('');
  }
  function fillPickers() {
    $('#cPilihDb').innerHTML = '<option value="">+ Tambah dari Database...</option>' + optGroups();
    const cur = $('#pKamera').value;
    $('#pKamera').innerHTML = optGroups((x) => x.tipe === 'Kamera') || '<option value="">(belum ada kamera di database)</option>';
    if (cur && DB.get(cur)) $('#pKamera').value = cur;
    const hd = $('#pHdd').value;
    $('#pHdd').innerHTML = '<option value="">Tanpa HDD</option>' + DB.all().filter((x) => x.tipe === 'HDD').map((x) => `<option value="${x.id}">${esc(x.nama)} – ${rp(x.jual)}</option>`).join('');
    if (hd && DB.get(hd)) $('#pHdd').value = hd; else if (!hd) { const h = DB.all().find((x) => x.tipe === 'HDD' && /1\s*tb/i.test(x.nama)); if (h) $('#pHdd').value = h.id; }
  }

  // ---------- paket cepat ----------
  const chOf = (x) => { const m = /(\d+)\s*(ch|channel)/i.exec(x.nama) || /(\d+)/.exec(x.nama); return m ? +m[1] : 0; };
  function addPaket(n) {
    const cam = DB.get($('#pKamera').value);
    if (!cam) { toast('Tambahkan produk kamera di Database dulu'); return false; }
    const all = DB.all();
    const isIP = /\bip\b|ipc|poe|nvr/i.test(cam.nama);
    addRow(cam, n);
    if ($('#pRecorder').value === 'auto') {
      const tipe = isIP ? 'NVR' : 'DVR';
      const recs = all.filter((x) => x.tipe === tipe).map((x) => ({ x, ch: chOf(x) })).filter((o) => o.ch >= n).sort((a, b) => a.ch - b.ch || a.x.jual - b.x.jual);
      if (recs.length) addRow(recs[0].x, 1); else toast(`${tipe} untuk ${n} kamera belum ada di database`);
    }
    const hdd = DB.get($('#pHdd').value); if (hdd) addRow(hdd, 1);
    const m = n * Math.max(0, parseInt($('#pKabel').value) || 0);
    if (m) {
      const kabel = all.find((x) => x.tipe === 'Kabel' && (isIP ? /utp|cat/i : /coax|rg|power/i).test(x.nama)) || all.find((x) => x.tipe === 'Kabel');
      if (kabel) addRow(kabel, m);
    }
    if ($('#pKonektor').checked) {
      const k = all.find((x) => x.tipe === 'Konektor' && (isIP ? /rj45/i : /bnc/i).test(x.nama)) || all.find((x) => x.tipe === 'Konektor');
      if (k) addRow(k, n);
    }
    if ($('#pPsu').checked && !isIP) {
      const p = all.find((x) => x.tipe === 'Power Supply' && /sentral|10a/i.test(x.nama)) || all.find((x) => x.tipe === 'Power Supply');
      if (p) addRow(p, /sentral|10a/i.test(p.nama) ? Math.ceil(n / 8) : n);
    }
    if ($('#pAks').checked) { const a = all.find((x) => x.tipe === 'Aksesoris'); if (a) addRow(a, n); }
    if ($('#pOnline').checked) { const o = all.find((x) => x.tipe === 'Jasa' && /online/i.test(x.nama)); if (o && !R.rows.some((r) => r.dbId === o.id)) addRow(o, 1); }
    return true;
  }
  $('#pTambah').addEventListener('click', () => {
    if (!addPaket(Math.max(1, parseInt($('#pJumlah').value) || 1))) return;
    $('#cPaketBox').open = false;
    renderRows(); render(); toast('Paket ditambahkan ke RAB');
  });
  // ---------- paket instalasi 1 klik: 2 / 4 / 8 kamera ----------
  document.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => {
    const n = +b.dataset.preset;
    if (!$('#pKamera').value) fillPickers();
    $('#pJumlah').value = n;
    $('#pRecorder').value = 'auto';
    $('#pKonektor').checked = true; $('#pPsu').checked = true;
    if (!parseInt($('#pKabel').value)) $('#pKabel').value = 20;
    if (!$('#pHdd').value) { const h = DB.all().find((x) => x.tipe === 'HDD'); if (h) $('#pHdd').value = h.id; }
    const old = R.rows; R.rows = [];
    if (!addPaket(n)) { R.rows = old; return; }
    R.titikManual = false;
    if (!num(R.jasa)) { R.jasa = 150000; el.jasa.value = fmt(R.jasa); }
    renderRows(); render();
    toast(`Paket ${n} Kamera siap. Merek & harga bisa diubah di daftar barang.`);
    $('#cRows').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
  document.querySelectorAll('#cPaketBox .stepper').forEach((st) => {
    const inp = st.querySelector('input'); const [mi, pl] = st.querySelectorAll('button');
    mi.addEventListener('click', () => { inp.value = Math.max(1, (parseInt(inp.value) || 1) - 1); });
    pl.addEventListener('click', () => { inp.value = (parseInt(inp.value) || 0) + 1; });
  });

  // ---------- render ringkasan ----------
  function render() {
    const h = hitung();
    if (!R.titikManual) el.titik.value = h.titik;
    $('#cTitikAuto').textContent = R.titikManual ? '(manual)' : '(otomatis)';
    $('#cOwner').innerHTML = `<h3>🔒 Ringkasan Pemilik Toko</h3>
      <div class="og">
        <span>Total Modal (K.I.B)</span><b>${rp(h.modal)}</b>
        <span>Total Harga Jual Konsumen</span><b>${rp(h.total)}</b>
        <span>Estimasi Laba Bersih</span><b class="lab ${h.laba < 0 ? 'neg' : ''}">${rp(h.laba)}</b>
      </div>
      <div class="note">Tidak ikut terkirim ke WA maupun gambar RAB.${h.tanpaModal ? ` ${h.tanpaModal} barang belum punya harga modal.` : ''}</div>`;
    $('#rabCard').innerHTML = `<div class="rab-sheet" id="rabSheet">
      <div class="rab-head">
        <div class="lg">${ICONS.LOGO_FULL}</div>
        <div><div class="t">Jasa Pemasangan CCTV</div><div class="s">WA ${App.TOKO.wa}</div></div>
        <div class="tag">PENAWARAN CCTV</div>
      </div>
      <div class="rab-meta">
        <b>Pelanggan:</b> ${esc(R.nama || '-')}${R.wa ? ' (' + esc(R.wa) + ')' : ''}<br>
        <b>Lokasi:</b> ${esc(R.lokasi || '-')}<br>
        ${h.titik ? `<b>Jumlah Titik Kamera:</b> ${h.titik}<br>` : ''}
        <b>Tanggal:</b> ${tanggal()}
      </div>
      <table class="tbl">
        <thead><tr><th>Item</th><th class="c">Qty</th><th class="r">Harga</th><th class="r">Jumlah</th></tr></thead>
        <tbody>${h.lines.length ? h.lines.map((x) => `<tr><td>${esc(x.nama)}</td><td class="c">${x.qty} ${x.sat === 'unit' ? '' : esc(x.sat)}</td><td class="r">${rp(x.harga)}</td><td class="r">${rp(x.total)}</td></tr>`).join('')
          : '<tr><td colspan="4" class="c">Belum ada item</td></tr>'}</tbody>
        <tfoot>
          <tr><td colspan="3">Subtotal</td><td class="r">${rp(h.subtotal)}</td></tr>
          ${h.diskon ? `<tr><td colspan="3">Diskon</td><td class="r">- ${rp(h.diskon)}</td></tr>` : ''}
          <tr class="grand"><td colspan="3">TOTAL BIAYA</td><td class="r">${rp(h.total)}</td></tr>
        </tfoot>
      </table>
      <div class="rab-note">• Harga sudah termasuk pemasangan & setting sesuai rincian di atas.<br>• Panjang kabel menyesuaikan kondisi lokasi, kelebihan kabel dihitung per meter.<br>• Garansi unit sesuai garansi distributor, garansi instalasi 1 bulan.</div>
      <div class="rab-foot"><span>📞 ${App.TOKO.wa}</span><span>TikTok/IG @${App.TOKO.tiktok}</span></div>
    </div>`;
    Store.LS.set(RAB_KEY, R);
    return h;
  }

  function waText() {
    const h = hitung();
    const L = ['*PENAWARAN PEMASANGAN CCTV*', '*LAPTOP BENGKULU* 📹', ''];
    if (R.nama) L.push(`👤 Pelanggan: ${R.nama}`);
    if (R.lokasi) L.push(`📍 Lokasi: ${R.lokasi}`);
    if (h.titik) L.push(`📷 Jumlah titik kamera: ${h.titik}`);
    L.push(`🗓️ Tanggal: ${tanggal()}`, '', '*Rincian:*');
    h.lines.forEach((x, i) => L.push(`${i + 1}. ${x.nama}\n    ${x.qty} ${x.sat} x ${rp(x.harga)} = *${rp(x.total)}*`));
    L.push('', `Subtotal: ${rp(h.subtotal)}`);
    if (h.diskon) L.push(`Diskon: - ${rp(h.diskon)}`);
    L.push(`*TOTAL: ${rp(h.total)}*`, '', '_Panjang kabel menyesuaikan kondisi lokasi. Garansi instalasi 1 bulan._', `📞 Info & order: ${App.TOKO.wa}`);
    return L.join('\n');
  }

  // ---------- events ----------
  const bindT = (k) => el[k].addEventListener('input', () => { R[k] = el[k].value; render(); });
  ['nama', 'wa', 'lokasi'].forEach(bindT);
  el.titik.addEventListener('input', () => { R.titikManual = el.titik.value.trim() !== ''; R.titik = parseInt(el.titik.value) || 0; render(); });
  el.titik.addEventListener('change', () => { if (el.titik.value.trim() === '') { R.titikManual = false; render(); } });
  App.bindRupiahInput(el.jasa, () => { R.jasa = num(el.jasa.value); render(); });
  App.bindRupiahInput(el.transport, () => { R.transport = num(el.transport.value); render(); });
  App.bindRupiahInput(el.diskon, () => { R.diskon = num(el.diskon.value); render(); });
  $('#cBaru').addEventListener('click', () => { R = blankRab(); fillForm(); toast('RAB baru'); });

  $('#cKirimWa').addEventListener('click', () => {
    if (!hitung().lines.length) { toast('Tambahkan barang dulu'); return; }
    App.openWA(waText(), R.wa);
  });
  $('#cSimpanGambar').addEventListener('click', async () => {
    App.loading(true, 'Membuat gambar RAB...');
    try {
      const url = await App.elementToPNG($('#rabSheet'));
      await App.saveImage(url, `RAB_CCTV_${App.slug(R.nama || 'Pelanggan')}_${App.fileStamp()}.png`);
    } catch (e) { toast('Gagal: ' + e.message); }
    finally { App.loading(false); }
  });
  $('#cJadikanNota').addEventListener('click', () => {
    const h = hitung();
    if (!h.lines.length) { toast('Tambahkan barang dulu'); return; }
    App.NotaTab.fromCCTV({ nama: R.nama, wa: R.wa, alamat: R.lokasi, diskon: h.diskon,
      items: h.lines.map((x) => ({ nama: x.nama, qty: x.qty, harga: x.harga, modal: x.qty ? Math.round(x.modal / x.qty) : 0, div: 'cctv', sn: '' })) });
    App.show('nota');
  });

  function fillForm() {
    el.nama.value = R.nama || ''; el.wa.value = R.wa || ''; el.lokasi.value = R.lokasi || '';
    el.jasa.value = fmt(R.jasa); el.transport.value = fmt(R.transport); el.diskon.value = fmt(R.diskon);
    el.titik.value = R.titikManual ? R.titik : '';
    renderRows(); render();
  }
  document.addEventListener('syncapplied', () => { renderDb(); fillPickers(); });
  document.addEventListener('datarestored', () => { R = Object.assign(blankRab(), Store.LS.get(RAB_KEY, {})); fillPickers(); fillForm(); renderDb(); });
  fillPickers(); fillForm();
})();
