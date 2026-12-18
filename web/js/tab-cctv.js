/* Tab CCTV: Database produk (modal K.I.B & harga jual USER) + Kalkulator RAB dengan ringkasan laba */
(function () {
  const { $, esc, num, rp, toast } = App;
  const DB_KEY = 'lb_cctv_db_v1';
  const RAB_KEY = 'lb_cctv_rab_v2';
  const RIW_KEY = 'lb_cctv_rab_riwayat'; // RAB tersimpan per pelanggan, bisa dibuka lagi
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
  // perbaikan sekali jalan: impor lama menandai jasa "...CCTV..." sebagai Monitor (kata "tv" di dalam "cctv")
  if (!Store.LS.get('dev_fix_tipe_tv', false)) {
    DB.all().filter((x) => x.tipe === 'Monitor' && !/monitor|\btv\b|televisi/i.test((x.nama || '') + ' ' + (x.kode || ''))
      && /\bjasa\b|instal|setting/i.test((x.merek || '') + ' ' + (x.nama || '') + ' ' + (x.kode || '')))
      .forEach((x) => DB.upsert(Object.assign({}, x, { tipe: 'Jasa' })));
    Store.LS.set('dev_fix_tipe_tv', true);
  }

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
  $('#dbList').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const id = b.closest('[data-id]').dataset.id;
    if (b.dataset.a === 'edit') dbSheet(DB.get(id));
    else {
      const p = DB.get(id);
      DB.remove(id); renderDb(); fillPickers();
      toast(`"${p ? p.nama : 'Produk'}" dipindah ke Tempat Sampah`, () => { if (App.Trash) App.Trash.restore('cctv', id); renderDb(); fillPickers(); });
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
  const blankRab = () => ({ rid: 'rab' + Store.uid(), nama: '', wa: '', lokasi: '', rows: [], titik: 0, titikManual: false, jasa: 150000, transport: 0, diskon: 0 });
  let R = Object.assign(blankRab(), Store.LS.get(RAB_KEY, {}));
  if (!R.rid) R.rid = blankRab().rid;
  const el = { nama: $('#cNama'), wa: $('#cWa'), lokasi: $('#cLokasi'), titik: $('#cTitik'), jasa: $('#cJasa'), transport: $('#cTransport'), diskon: $('#cDiskon') };

  function autoTitik() {
    return R.rows.filter((r) => r.tipe === 'Kamera' && !r.placeholder).reduce((a, r) => a + (Number(r.qty) || 0), 0);
  }
  function hitung() {
    const titik = R.titikManual ? Number(R.titik) || 0 : autoTitik();
    const rows = R.rows.map((r) => ({ ...r, qty: Number(r.qty) || 0, jual: num(r.jual), modal: num(r.modal) }));
    const lines = rows.filter((r) => r.qty > 0 && (r.nama || '').trim() && !r.placeholder).map((r) => ({ nama: r.nama, qty: r.qty, sat: r.satuan || 'unit', harga: r.jual, total: r.qty * r.jual, modal: r.qty * r.modal }));
    if (titik && num(R.jasa)) lines.push({ nama: 'Jasa Pemasangan (per titik kamera)', qty: titik, sat: 'titik', harga: num(R.jasa), total: titik * num(R.jasa), modal: 0 });
    if (num(R.transport)) lines.push({ nama: 'Biaya Transport', qty: 1, sat: 'kali', harga: num(R.transport), total: num(R.transport), modal: 0 });
    const subtotal = lines.reduce((a, x) => a + x.total, 0);
    const diskon = num(R.diskon);
    const total = Math.max(0, subtotal - diskon);
    const modal = lines.reduce((a, x) => a + x.modal, 0);
    const tanpaModal = rows.filter((r) => r.qty > 0 && !r.modal && !r.placeholder).length;
    return { titik, lines, subtotal, diskon, total, modal, laba: total - modal, tanpaModal };
  }
  const tanggal = () => new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

  function renderRows() {
    $('#cRows').innerHTML = R.rows.length ? R.rows.map((r, i) => r.placeholder ? `<div class="rab-row ph" data-i="${i}">
      <div class="r1"><b>${esc(r.nama)}</b><button type="button" data-del>✕</button></div>
      <div class="ph-act"><span class="hint">Belum ada di database (${r.qty} ${esc(r.satuan || 'unit')}). Tidak masuk RAB sampai diganti.</span>
      <select data-ph="${i}"><option value="">Ganti dengan produk...</option>${optGroups()}</select></div></div>`
      : `<div class="rab-row" data-i="${i}">
      <div class="r1"><input data-k="nama" type="text" value="${esc(r.nama)}" placeholder="Nama barang"><button type="button" data-del>✕</button></div>
      <div class="r2">
        <div><label>Qty</label><input data-k="qty" type="number" min="0" value="${Number(r.qty) || 0}"></div>
        <div><label>Satuan</label><input data-k="satuan" type="text" value="${esc(r.satuan || 'unit')}"></div>
        <div class="owner-only"><label>Modal K.I.B</label><input data-k="modal" type="text" inputmode="numeric" value="${fmt(r.modal)}"></div>
        <div><label>Harga Jual</label><input data-k="jual" type="text" inputmode="numeric" value="${fmt(r.jual)}"></div>
      </div>
      <div class="sub">Jumlah: <b>${rp((Number(r.qty) || 0) * num(r.jual))}</b></div></div>`).join('')
      : '<p class="hint">Belum ada barang. Gunakan Paket Instalasi 1 Klik atau tambah dari database.</p>';
  }
  // ganti baris placeholder dengan produk pilihan (qty tetap)
  $('#cRows').addEventListener('change', (e) => {
    const sel = e.target.closest('select[data-ph]'); if (!sel) return;
    const p = DB.get(sel.value); if (!p) return;
    const r = R.rows[+sel.dataset.ph];
    R.rows[+sel.dataset.ph] = { dbId: p.id, tipe: r.tipe === 'Kamera' ? 'Kamera' : (p.tipe || 'Lainnya'), nama: p.nama, qty: r.qty, satuan: p.satuan || r.satuan || 'unit', modal: Number(p.modal) || 0, jual: Number(p.jual) || 0 };
    renderRows(); render();
  });
  $('#cRows').addEventListener('input', (e) => {
    const row = e.target.closest('.rab-row'); if (!row) return;
    const r = R.rows[+row.dataset.i]; const k = e.target.dataset.k; if (!k) return;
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
    // merek utama: dari merek yang ada di Database CCTV
    const cur = R.merekUtama || '';
    const mereks = [...new Set(DB.all().filter((x) => isCctvItem(x) && x.merek && !/^umum$/i.test(x.merek)).map((x) => x.merek.trim()))].sort((a, b) => a.localeCompare(b, 'id'));
    $('#pMerek').innerHTML = '<option value="">Otomatis (termurah)</option>' + mereks.map((m) => `<option ${normKey(m) === normKey(cur) ? 'selected' : ''}>${esc(m)}</option>`).join('');
    syncJalur();
  }

  // ======================= PRESET PAKET (Analog | IP / PoE) =======================
  const txt = (x) => (' ' + [x.tipe, x.merek, x.kode, x.nama].join(' ') + ' ').toUpperCase();
  // kamera Wi-Fi / 4G / Solar tidak dipakai di paket kabel (WiFi punya jalur sendiri)
  const RE_WIFI = /WI-?FI|\b4G\b|SOLAR|EZVIZ|\bC6N\b|\bH8C\b|\bH9C\b|\bC3W\b|\bC5W\b|\bPC3W\b|\bPC5W\b|LIDWF/;
  // barang non-CCTV di database (jangan pernah dicomot preset)
  const RE_NONCCTV = /SPEAKER|AMPLI|\bUPS\b|MONITOR|\bTV\b|MESIN ABSEN|ABSENSI|FINGERPRINT|ROUTER|\bMODEM\b|ACCESS POINT|PRINTER|LAPTOP/;
  const isCctvItem = (x) => !RE_NONCCTV.test(txt(x)) && x.tipe !== 'Monitor';
  const isIPCam = (x) => /IP\s?CAM|\bIPC\b|\bIPC-|\bIP\b|\bPOE\b|DS-2CD|NETWORK CAM/.test(txt(x));
  const isCam = (x) => x.tipe === 'Kamera' && !RE_WIFI.test(txt(x)) && isCctvItem(x);
  // kamera WiFi (jalur WiFi): bukan 4G/Solar (butuh kartu SIM), bukan bracket/memory/adaptor yang kebetulan bernama Ezviz/WiFi
  const isWifiCam = (x) => {
    const t = txt(x);
    return isCctvItem(x) && RE_WIFI.test(t) && !/\b4G\b|SOLAR|\bLTE\b/.test(t) && !/BRACKET|MEMOR|ADAPTOR|ADAPTER|HOUSING|ROUTER/.test(t)
      && (x.tipe === 'Kamera' || /KAMERA|CAMERA|\bCAM\b/.test(t));
  };
  const posisiOf = (x) => {
    const t = txt(x);
    if (/OUT(DOOR)?\b|\bPC[35]W\b|\bH[89]C\b|BULLET/.test(t)) return 'out';
    if (/\bIN(DOOR)?\b|\bC6N\b|\bC[35]W\b|\b360\b|DOME|\bT22/.test(t)) return 'in';
    return '';
  };
  /** jumlah channel DVR/NVR dari nama/kode (mis. "4CH", "8 Channel", DS-7204 → 4, XVR1B08 → 8) */
  function chOf(x) {
    const t = txt(x);
    let m = /(\d+)\s*-?\s*(CH|CHANNEL|KANAL)\b/.exec(t);
    if (m) return +m[1];
    m = /\b(?:I?DS-)?7[1-9](04|08|16|32)/.exec(t) || /(?:XVR|NVR|DVR|HCVR)[A-Z0-9]*?(04|08|16|32)(?:[A-Z]|-|\s|$)/.exec(t);
    return m ? +m[1] : 0;
  }
  /** jumlah port PoE switch */
  function portOf(x) {
    const t = txt(x);
    const m = /(\d+)\s*-?\s*(?:PORT|P\b)\s*(?:POE)?/.exec(t) || /POE\s*(\d+)\s*(?:PORT|P\b)/.exec(t);
    return m ? +m[1] : 0;
  }
  const meteran = (x) => /METER|\bM\b/i.test(String(x.satuan || '')) || /METERAN|PER\s*M(ETER)?\b|\/M\b/.test(txt(x));
  let jalur = 'analog';
  const JALUR_NAMA = { analog: 'Analog', ip: 'IP / PoE', wifi: 'WiFi' };
  function syncJalur() {
    jalur = R.jalur === 'ip' || R.jalur === 'wifi' ? R.jalur : 'analog';
    const posisi = R.posisi === 'out' ? 'out' : 'in';
    document.querySelectorAll('#pJalur button').forEach((b) => b.classList.toggle('active', b.dataset.j === jalur));
    document.querySelectorAll('#pPosisi button').forEach((b) => b.classList.toggle('active', b.dataset.p === posisi));
    // jalur WiFi: tanpa kabel, ganti isian kabel dengan pilihan posisi kamera
    $('#pKabelBox').hidden = jalur === 'wifi';
    $('#pPosisiBox').hidden = jalur !== 'wifi';
    $('#pJalurHint').textContent = jalur === 'wifi'
      ? 'Kamera WiFi + memory card 64GB per kamera (+ bracket kalau Ezviz). Tanpa DVR, HDD, PSU, dan kabel. Kamera 4G/Solar gak ikut.'
      : jalur === 'ip'
        ? 'IP CAM + NVR + switch PoE + HDD + kabel UTP/CAT6 + RJ45 (tanpa DVR, BNC, RG59, PSU sentral).'
        : 'Kamera analog + DVR/XVR + HDD + PSU + kabel RG59 + BNC + DC.';
    $('#pJasaSajaTx').textContent = jalur === 'wifi'
      ? 'Konsumen beli kamera sendiri (jasa pasang + memory card aja)'
      : 'Konsumen beli kamera & DVR/NVR sendiri (jasa pasang + harddisk aja)';
  }
  $('#pJalur').addEventListener('click', (e) => { const b = e.target.closest('button[data-j]'); if (!b) return; R.jalur = b.dataset.j; syncJalur(); Store.LS.set(RAB_KEY, R); });
  $('#pPosisi').addEventListener('click', (e) => { const b = e.target.closest('button[data-p]'); if (!b) return; R.posisi = b.dataset.p; syncJalur(); Store.LS.set(RAB_KEY, R); });
  $('#pMerek').addEventListener('change', () => { R.merekUtama = $('#pMerek').value; Store.LS.set(RAB_KEY, R); });

  /** pilih 1 produk: utamakan merek (prefer: daftar merek urut prioritas), lalu fungsi urut (default termurah) */
  function pick(list, prefer, cmp) {
    const byPrice = (a, b) => (Number(a.jual) || Infinity) - (Number(b.jual) || Infinity);
    const sorted = list.slice().sort(cmp || byPrice);
    for (const m of prefer.filter(Boolean)) { const hit = sorted.find((x) => normKey(x.merek) === normKey(m)); if (hit) return hit; }
    return sorted[0] || null;
  }
  /** isi RAB dengan paket n kamera sesuai jalur; komponen yang belum ada → baris placeholder ⚠️ */
  function buildPaket(n) {
    const all = DB.all().filter(isCctvItem);
    const merek = $('#pMerek').value;
    const kabelM = n * Math.max(0, parseInt($('#pKabel').value, 10) || 0);
    const rows = [];
    const add = (p, qty, tipe) => { if (qty > 0) rows.push({ dbId: p.id, tipe: tipe || p.tipe || 'Lainnya', nama: p.nama, qty, satuan: p.satuan || 'unit', modal: Number(p.modal) || 0, jual: Number(p.jual) || 0 }); };
    const hole = (tipe, label, qty, satuan) => rows.push({ tipe, nama: `⚠️ Pilih manual: ${label}`, qty, satuan: satuan || 'unit', modal: 0, jual: 0, placeholder: true });
    const chNeed = n <= 4 ? 4 : 8;
    const ip = jalur === 'ip';
    // 14: konsumen beli kamera & DVR/NVR sendiri → toko hanya jasa pasang + hardisk & perlengkapan pasang
    const jasaSaja = $('#pJasaSaja').checked;
    if (jalur === 'wifi') {
      // kamera WiFi: tanpa DVR/NVR, HDD, PSU, kabel. Rekaman di memory card, 1 per kamera.
      const posisi = R.posisi === 'out' ? 'out' : 'in';
      const wcams = all.filter(isWifiCam);
      const cocok = wcams.filter((x) => posisiOf(x) === posisi);
      const cam = jasaSaja ? null : pick(cocok.length ? cocok : wcams.filter((x) => !posisiOf(x)), [merek]);
      if (jasaSaja) { /* kamera dari konsumen */ } else if (cam) add(cam, n, 'Kamera'); else hole('Kamera', `Kamera WiFi ${posisi === 'out' ? 'outdoor' : 'indoor'}`, n);
      const pref = [cam && cam.merek, merek];
      const mems = all.filter((x) => /MEMOR|MICRO\s?-?SD|\bSD\s?CARD/.test(txt(x)) && x.tipe !== 'Kamera');
      const mem = pick(mems.filter((x) => /\b64\s*GB\b/.test(txt(x))), pref) || pick(mems, pref);
      if (mem) add(mem, n); else hole('Aksesoris', 'Memory card 64GB (microSD)', n, 'pcs');
      if (cam && /EZVIZ/.test(txt(cam))) {
        const br = pick(all.filter((x) => /BRACKET/.test(txt(x)) && /EZVIZ/.test(txt(x))), pref);
        if (br) add(br, n);
      }
      return rows;
    }
    const cams = all.filter((x) => isCam(x) && (ip ? isIPCam(x) : !isIPCam(x)));
    const cam = jasaSaja ? null : pick(cams, [merek]);
    if (jasaSaja) { /* kamera dari konsumen */ } else if (cam) add(cam, n); else hole('Kamera', ip ? 'IP Camera (PoE)' : 'Kamera analog (bukan IP CAM)', n);
    const pref = [cam && cam.merek, merek];
    const smallestCh = (a, b) => chOf(a) - chOf(b) || (Number(a.jual) || 0) - (Number(b.jual) || 0);
    if (jasaSaja) { /* DVR/NVR & switch dari konsumen */ } else if (!ip) {
      const recs = all.filter((x) => (x.tipe === 'DVR' || /\b(DVR|XVR)\b|DVR|XVR/.test(txt(x))) && !/NVR/.test(txt(x)) && chOf(x) >= chNeed);
      const rec = pick(recs, pref, smallestCh);
      if (rec) add(rec, 1); else hole('DVR', `DVR/XVR ≥ ${chNeed} channel`, 1);
    } else {
      const recs = all.filter((x) => (x.tipe === 'NVR' || /NVR/.test(txt(x))) && chOf(x) >= chNeed);
      const rec = pick(recs, pref, smallestCh);
      if (rec) add(rec, 1); else hole('NVR', `NVR ≥ ${chNeed} channel`, 1);
      const sws = all.filter((x) => /POE/.test(txt(x)) && /SWITCH|HUB/.test(txt(x)) && x.tipe !== 'Kamera' && portOf(x) >= n);
      const sw = pick(sws, pref, (a, b) => portOf(a) - portOf(b) || (Number(a.jual) || 0) - (Number(b.jual) || 0));
      if (sw) add(sw, 1); else hole('Aksesoris', `Switch PoE ≥ ${n} port`, 1);
    }
    // hardisk
    const hdds = all.filter((x) => x.tipe === 'HDD' || /HDD|HARDDISK|HARDISK|PURPLE|SKYHAWK/.test(txt(x)) && x.tipe !== 'Kamera');
    const hdd = pick(hdds.filter((x) => /\b1\s*TB\b/.test(txt(x))), [merek]) || pick(hdds, [merek]);
    if (hdd) add(hdd, 1); else hole('HDD', 'Hardisk CCTV', 1);
    if (!ip) {
      // PSU sentral sesuai jumlah kamera
      const psuRe = n <= 4 ? /\b4\s*CH\b|\b10\s*A\b|\b4CH\b/ : /\b(8|16)\s*CH\b|\b20\s*A\b/;
      const psus = all.filter((x) => (x.tipe === 'Power Supply' || /POWER SUPPLY|\bPSU\b/.test(txt(x))) && psuRe.test(txt(x)));
      const psu = pick(psus, [merek]);
      if (psu) add(psu, 1); else hole('Power Supply', n <= 4 ? 'Power supply 4CH / 10A' : 'Power supply 8CH/16CH / 20A', 1);
      // kabel RG59 meteran
      const kabs = all.filter((x) => /RG\s?-?59/.test(txt(x)));
      const kab = pick(kabs.filter(meteran), [merek]) || pick(kabs, [merek]);
      if (kabelM) { if (kab) add(kab, kabelM); else hole('Kabel', 'Kabel RG59 (meteran)', kabelM, 'meter'); }
      const bnc = pick(all.filter((x) => /\bBNC\b/.test(txt(x)) && x.tipe !== 'Kamera'), [merek]);
      if (bnc) add(bnc, 2 * n); else hole('Konektor', 'Konektor BNC', 2 * n, 'pcs');
      const dc = pick(all.filter((x) => /\bDC\b/.test(txt(x)) && /JACK|KONEKTOR|CONNECTOR|MALE|FEMALE|\bDC\b/.test(txt(x)) && x.tipe !== 'Power Supply' && x.tipe !== 'Kamera'), [merek]);
      if (dc) add(dc, n); else hole('Konektor', 'Konektor DC', n, 'pcs');
    } else {
      const kabs = all.filter((x) => /\bUTP\b|CAT\s?-?5E?|CAT\s?-?6/.test(txt(x)) && x.tipe !== 'Kamera');
      const kab = pick(kabs.filter(meteran), [merek]) || pick(kabs, [merek]);
      if (kabelM) { if (kab) add(kab, kabelM); else hole('Kabel', 'Kabel UTP / CAT6 (meteran)', kabelM, 'meter'); }
      const rj = pick(all.filter((x) => /RJ\s?-?45/.test(txt(x)) && x.tipe !== 'Kamera'), [merek]);
      if (rj) add(rj, 2 * n); else hole('Konektor', 'Konektor RJ45', 2 * n, 'pcs');
    }
    return rows;
  }
  // ---------- paket instalasi 1 klik: 2 / 4 / 8 kamera ----------
  document.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => {
    const n = +b.dataset.preset;
    if (!parseInt($('#pKabel').value, 10)) $('#pKabel').value = 20;
    R.rows = buildPaket(n);
    if ($('#pJasaSaja').checked) { R.jasaSaja = true; R.titikManual = true; R.titik = n; }
    else { delete R.jasaSaja; R.titikManual = false; }
    if (jalur === 'wifi') R.wifi = true; else delete R.wifi;
    if (!num(R.jasa)) { R.jasa = 150000; el.jasa.value = fmt(R.jasa); }
    renderRows(); render();
    const miss = R.rows.filter((r) => r.placeholder).length;
    toast(`Paket ${n} Kamera ${JALUR_NAMA[jalur]}${R.jasaSaja ? ' (jasa pasang aja)' : ''} siap` + (miss ? ` • ${miss} komponen belum ada di database (baris ⚠️)` : '. Merek & harga bisa diubah.'));
    $('#cRows').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));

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
      <div class="rab-note">${R.jasaSaja ? (R.wifi ? '• Kamera disediakan pelanggan.<br>' : '• Kamera &amp; DVR/NVR disediakan pelanggan.<br>') : ''}• Harga sudah termasuk pemasangan & setting sesuai rincian di atas.<br>${R.wifi ? '• Kamera WiFi butuh jaringan WiFi yang sinyalnya sampai ke titik kamera, rekaman tersimpan di memory card.<br>' : '• Panjang kabel menyesuaikan kondisi lokasi, kelebihan kabel dihitung per meter.<br>'}• Garansi unit sesuai garansi distributor, garansi instalasi 1 bulan.</div>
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
    L.push(`*TOTAL: ${rp(h.total)}*`, '');
    if (R.jasaSaja) L.push(R.wifi ? '_Kamera disediakan pelanggan._' : '_Kamera & DVR/NVR disediakan pelanggan._');
    L.push(R.wifi ? '_Kamera WiFi butuh jaringan WiFi yang sinyalnya sampai ke titik kamera, rekaman tersimpan di memory card. Garansi instalasi 1 bulan._'
      : '_Panjang kabel menyesuaikan kondisi lokasi. Garansi instalasi 1 bulan._', `📞 Info & order: ${App.TOKO.wa}`);
    return L.join('\n');
  }

  // ---------- events ----------
  if (App.Kontak) App.Kontak.pasang(el.nama, el.wa);
  const bindT = (k) => el[k].addEventListener('input', () => { R[k] = el[k].value; render(); });
  ['nama', 'wa', 'lokasi'].forEach(bindT);
  el.titik.addEventListener('input', () => { R.titikManual = el.titik.value.trim() !== ''; R.titik = parseInt(el.titik.value) || 0; render(); });
  el.titik.addEventListener('change', () => { if (el.titik.value.trim() === '') { R.titikManual = false; render(); } });
  App.bindRupiahInput(el.jasa, () => { R.jasa = num(el.jasa.value); render(); });
  App.bindRupiahInput(el.transport, () => { R.transport = num(el.transport.value); render(); });
  App.bindRupiahInput(el.diskon, () => { R.diskon = num(el.diskon.value); render(); });
  // ---------- riwayat RAB per pelanggan ----------
  const riwayat = () => Store.LS.get(RIW_KEY, []);
  /** simpan RAB yang sedang dibuka ke riwayat (diperbarui kalau sudah pernah disimpan); RAB kosong tidak disimpan */
  function simpanRiwayat(diam) {
    const h = hitung();
    if (!h.lines.length) { if (!diam) toast('Tambahkan barang dulu'); return false; }
    const list = riwayat();
    const rec = { rid: R.rid, at: Date.now(), nama: R.nama || '', wa: R.wa || '', lokasi: R.lokasi || '', total: h.total, titik: h.titik, nItem: h.lines.length, rab: JSON.parse(JSON.stringify(R)) };
    const i = list.findIndex((x) => x.rid === R.rid);
    if (i >= 0) list.splice(i, 1);
    list.unshift(rec);
    Store.LS.set(RIW_KEY, list.slice(0, 150));
    if (!diam) toast(i >= 0 ? `RAB ${R.nama || 'tanpa nama'} diperbarui di riwayat` : `RAB ${R.nama || 'tanpa nama'} disimpan ke riwayat`);
    return true;
  }
  function bukaRiwayat() {
    App.sheet('Riwayat RAB CCTV', `
      <div class="cari-in"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="rrCari" type="search" placeholder="Cari nama, nomor WA, lokasi..."></div>
      <button class="btn small ghost" id="rrSimpan" type="button" style="margin:8px 0">💾 Simpan RAB yang sedang dibuka</button>
      <div id="rrList" class="rr-list"></div>`, (root, close) => {
      const q = () => root.querySelector('#rrCari').value.trim().toLowerCase();
      const draw = () => {
        const k = q();
        const list = riwayat().filter((x) => !k || `${x.nama} ${x.wa} ${App.waNumber(x.wa || '')} ${x.lokasi}`.toLowerCase().includes(k));
        root.querySelector('#rrList').innerHTML = list.length ? list.map((x) => `<div class="rr-it${x.rid === R.rid ? ' aktif' : ''}" data-rid="${esc(x.rid)}">
            <div class="m"><b>${esc(x.nama || 'Tanpa nama')}</b>${x.rid === R.rid ? ' <span class="pill">sedang dibuka</span>' : ''}
              <small>${esc([x.lokasi, x.titik ? x.titik + ' titik' : '', x.nItem + ' item'].filter(Boolean).join(' • '))}</small>
              <small>${new Date(x.at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })} • <b>${rp(x.total)}</b></small></div>
            <button class="btn small" data-a="buka" type="button">Buka</button>
            <button class="btn small danger" data-a="hapus" type="button" aria-label="Hapus dari riwayat">✕</button></div>`).join('')
          : `<p class="hint">${k ? 'Tidak ada RAB yang cocok.' : 'Belum ada RAB tersimpan. RAB otomatis masuk ke sini saat dikirim ke WA, disimpan jadi gambar, dijadikan nota, atau saat menekan RAB Baru.'}</p>`;
      };
      draw();
      root.querySelector('#rrCari').addEventListener('input', draw);
      root.querySelector('#rrSimpan').addEventListener('click', () => { if (simpanRiwayat()) draw(); });
      root.querySelector('#rrList').addEventListener('click', (e) => {
        const b = e.target.closest('button[data-a]'); if (!b) return;
        const rid = b.closest('[data-rid]').dataset.rid;
        const list = riwayat(); const i = list.findIndex((x) => x.rid === rid); if (i < 0) return;
        const x = list[i];
        if (b.dataset.a === 'buka') {
          if (R.rid !== rid) simpanRiwayat(true); // RAB yang sedang dibuka jangan sampai hilang
          R = Object.assign(blankRab(), JSON.parse(JSON.stringify(x.rab)), { rid });
          fillForm(); close(); setMode('rab');
          toast(`RAB ${x.nama || 'tanpa nama'} dibuka`);
        } else {
          list.splice(i, 1); Store.LS.set(RIW_KEY, list); draw();
          toast(`RAB ${x.nama || 'tanpa nama'} dihapus dari riwayat`, () => { const l = riwayat(); l.splice(Math.min(i, l.length), 0, x); Store.LS.set(RIW_KEY, l); draw(); });
        }
      });
    });
  }
  $('#cRiwayat').addEventListener('click', bukaRiwayat);
  $('#cBaru').addEventListener('click', () => {
    const tersimpan = simpanRiwayat(true);
    R = Object.assign(blankRab(), { jalur: R.jalur, merekUtama: R.merekUtama }); fillForm();
    toast(tersimpan ? 'RAB baru • yang tadi tersimpan di Riwayat RAB' : 'RAB baru');
  });

  $('#cKirimWa').addEventListener('click', () => {
    if (!hitung().lines.length) { toast('Tambahkan barang dulu'); return; }
    simpanRiwayat(true);
    App.openWA(waText(), R.wa);
  });
  $('#cSimpanGambar').addEventListener('click', async () => {
    App.loading(true, 'Membuat gambar RAB...');
    try {
      simpanRiwayat(true);
      const url = await App.elementToPNG($('#rabSheet'));
      await App.saveImage(url, `RAB_CCTV_${App.slug(R.nama || 'Pelanggan')}_${App.fileStamp()}.png`);
    } catch (e) { toast('Gagal: ' + e.message); }
    finally { App.loading(false); }
  });
  $('#cJadikanNota').addEventListener('click', () => {
    const h = hitung();
    if (!h.lines.length) { toast('Tambahkan barang dulu'); return; }
    simpanRiwayat(true);
    App.NotaTab.fromCCTV({ nama: R.nama, wa: R.wa, alamat: R.lokasi, diskon: h.diskon,
      items: h.lines.map((x) => ({ nama: x.nama, qty: x.qty, harga: x.harga, modal: x.qty ? Math.round(x.modal / x.qty) : 0, div: 'cctv', sn: '' })) });
    App.show('nota');
  });

  function fillForm() {
    el.nama.value = R.nama || ''; el.wa.value = R.wa || ''; el.lokasi.value = R.lokasi || '';
    el.jasa.value = fmt(R.jasa); el.transport.value = fmt(R.transport); el.diskon.value = fmt(R.diskon);
    el.titik.value = R.titikManual ? R.titik : '';
    $('#pJasaSaja').checked = !!R.jasaSaja;
    renderRows(); render();
  }
  document.addEventListener('syncapplied', () => { renderDb(); fillPickers(); });
  document.addEventListener('cctvchange', () => { renderDb(); fillPickers(); });
  document.addEventListener('datarestored', () => { R = Object.assign(blankRab(), Store.LS.get(RAB_KEY, {})); fillPickers(); fillForm(); renderDb(); });
  fillPickers(); fillForm();
  /** dipakai Cari Semua */
  App.CctvTab = {
    produk(id) { const p = DB.get(id); if (!p) return; App.show('cctv'); setMode('db'); dbSheet(p); },
    rab(rid) {
      const x = riwayat().find((r) => r.rid === rid); if (!x) return;
      App.show('cctv'); setMode('rab');
      if (R.rid !== rid) { simpanRiwayat(true); R = Object.assign(blankRab(), JSON.parse(JSON.stringify(x.rab)), { rid }); fillForm(); }
      toast(`RAB ${x.nama || 'tanpa nama'} dibuka`);
    },
    riwayat,
  };
})();
