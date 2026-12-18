/* Halaman PENGATURAN: akun & keamanan, tema, penyimpanan (backup/restore), API key impor foto */
(function () {
  const { $, esc, toast } = App;

  // ---------- tombol header: pengaturan & tema ----------
  const sw = $('#themeSwitch');
  sw.addEventListener('click', () => Theme.toggle());
  function syncTheme() {
    const dark = Theme.current === 'dark';
    sw.classList.toggle('on', dark); sw.setAttribute('aria-checked', String(dark));
    document.querySelectorAll('#themeSeg button').forEach((b) => b.classList.toggle('active', b.dataset.t === Theme.pref));
  }
  document.querySelectorAll('#themeSeg button').forEach((b) => b.addEventListener('click', () => {
    Theme.set(b.dataset.t);
    toast(b.dataset.t === 'system' ? 'Tema mengikuti pengaturan HP' : b.dataset.t === 'dark' ? 'Mode Gelap aktif' : 'Mode Terang aktif');
  }));
  document.addEventListener('themechange', syncTheme);
  syncTheme();
  // ukuran huruf aplikasi
  const syncFz = () => document.querySelectorAll('#fzSeg button').forEach((b) => b.classList.toggle('active', b.dataset.fz === Theme.fz));
  document.querySelectorAll('#fzSeg button').forEach((b) => b.addEventListener('click', () => { Theme.setFz(b.dataset.fz); toast('Ukuran huruf: ' + b.textContent); }));
  document.addEventListener('fzchange', syncFz);
  syncFz();
  const syncFont = () => {
    document.querySelectorAll('#fontSeg button').forEach((b) => b.classList.toggle('active', b.dataset.font === Theme.font));
    const nama = Theme.fontSendiri, pil = document.getElementById('fsPilih');
    if (!pil) return;
    pil.hidden = !nama; document.getElementById('fsHapus').hidden = !nama;
    pil.classList.toggle('active', !!nama && Theme.font === 'sendiri');
    if (nama) { document.getElementById('fsNama').textContent = nama; pil.querySelector('.fs-aa').style.fontFamily = "'" + Theme.familySendiri + "', 'Barlow', sans-serif"; document.getElementById('fsNama').style.fontFamily = pil.querySelector('.fs-aa').style.fontFamily; }
    document.getElementById('fsPasangTx').textContent = nama ? '🔤 Ganti font' : '🔤 Pasang font sendiri';
  };
  document.getElementById('fsPilih')?.addEventListener('click', () => { Theme.setFont('sendiri'); toast('Jenis huruf: ' + (Theme.fontSendiri || '')); });
  document.getElementById('fontFile')?.addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = '';
    if (!f) return;
    const r = await Theme.pasangFont(f);
    if (r.ok) toast('Font ' + r.nama + ' dipasang'); else toast(r.pesan);
    syncFont();
  });
  document.getElementById('fsHapus')?.addEventListener('click', () => {
    if (!confirm('Hapus font ' + (Theme.fontSendiri || '') + ' dari HP ini? Kalau lagi dipakai, tampilan balik ke Barlow.')) return;
    Theme.hapusFontSendiri(); toast('Font sendiri dihapus'); syncFont();
  });
  document.querySelectorAll('#fontSeg button').forEach((b) => b.addEventListener('click', () => { Theme.setFont(b.dataset.font); toast('Jenis huruf: ' + b.textContent); }));
  document.addEventListener('fontchange', syncFont);
  syncFont();

  // ---------- tab Opsi: satu bagian terbuka sekaligus (biar gak panjang), bagian terakhir diingat ----------
  const OPSI_KEY = 'lb_opsi_buka';
  const opsiG = [...document.querySelectorAll('#tab-setelan details.opsi-g')];
  const buka = Store.LS.get(OPSI_KEY, null);
  // simpanan lama bisa berisi beberapa bagian: cukup buka satu (yang paling bawah)
  const terakhir = Array.isArray(buka) ? buka.filter((x) => typeof x === 'string' && opsiG.some((d) => d.dataset.o === x)).slice(-1) : [];
  opsiG.forEach((d) => { d.open = terakhir.includes(d.dataset.o); });
  let diketuk = null; // bagian yang dibuka dengan ketukan (bukan saat memulihkan)
  opsiG.forEach((d) => {
    d.querySelector('summary').addEventListener('click', () => { diketuk = d; });
    d.addEventListener('toggle', () => {
      if (d.open) {
        opsiG.forEach((x) => { if (x !== d && x.open) x.open = false; });
        if (diketuk === d) requestAnimationFrame(() => { const r = d.getBoundingClientRect(); if (r.top < 70 || r.top > innerHeight * 0.55) d.scrollIntoView({ block: 'start', behavior: 'smooth' }); });
      }
      if (diketuk === d) diketuk = null;
      Store.LS.set(OPSI_KEY, opsiG.filter((x) => x.open).map((x) => x.dataset.o));
    });
  });

  // ---------- akun & keamanan ----------
  function renderAkun() {
    const A = App.Auth; if (!A) return;
    const a = A.account();
    const st = A.bioStatus();
    $('#accInfo').innerHTML = a ? `<div class="acc-av">${esc((a.nama || '?').trim().charAt(0).toUpperCase())}</div>
      <div><b>${esc(a.nama)}</b><small>Akun lokal • dibuat ${new Date(a.created || Date.now()).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</small></div>` : '';
    const bio = $('#setBio');
    bio.checked = !!(a && a.bio) && st === 'ok';
    bio.disabled = st !== 'ok';
    $('#bioInfo').textContent = 'Sidik jari / wajah • ' + A.bioLabel(st);
    $('#setAutoLock').checked = Store.LS.get('lb_autolock', true);
  }
  $('#setBio').addEventListener('change', async (e) => {
    const on = e.target.checked;
    if (on) {
      const r = await App.Auth.bioAuth('Aktifkan Login Biometrik', 'Konfirmasi sidik jari / wajah Anda');
      if (r.status !== 'success') { e.target.checked = false; toast(r.message || 'Biometrik tidak diaktifkan'); return; }
    }
    App.Auth.setBio(on); toast(on ? 'Login biometrik aktif' : 'Login biometrik dimatikan'); renderAkun();
  });
  $('#setAutoLock').addEventListener('change', (e) => { Store.LS.set('lb_autolock', e.target.checked); toast(e.target.checked ? 'Kunci saat keluar aplikasi aktif' : 'Kunci saat keluar aplikasi dimatikan'); });
  $('#btnKunci').addEventListener('click', () => App.Auth.lock(true));
  $('#btnUbahSandi').addEventListener('click', () => {
    App.sheet('Ubah Kata Sandi / PIN', `
      <label>Kata Sandi Lama</label><input id="cpOld" type="password" autocomplete="off">
      <label>Kata Sandi / PIN Baru (min. 4)</label><input id="cpNew" type="password" autocomplete="off">
      <label>Ulangi Kata Sandi Baru</label><input id="cpNew2" type="password" autocomplete="off">
      <div class="action-row mt"><button class="btn navy" id="cpSave" type="button">💾 Simpan Kata Sandi</button></div>`,
    (root, close) => {
      root.querySelector('#cpSave').addEventListener('click', async () => {
        const o = root.querySelector('#cpOld').value, n1 = root.querySelector('#cpNew').value, n2 = root.querySelector('#cpNew2').value;
        if (!(await App.Auth.verify(o))) { toast('Kata sandi lama salah'); return; }
        if (n1.length < 4) { toast('Kata sandi baru minimal 4 karakter'); return; }
        if (n1 !== n2) { toast('Ulangi kata sandi tidak sama'); return; }
        await App.Auth.setPassword(n1); close(); toast('Kata sandi berhasil diubah');
      });
    });
  });

  // ---------- penyimpanan ----------
  async function renderStorage() {
    const u = await Store.usage();
    const pct = u.quota ? Math.min(100, (u.used / u.quota) * 100) : 0;
    const stok = App.Stok.all().length, nota = Store.LS.get('lb_nota_riwayat', []).filter((x) => !x.voidedAt).length, db = (App.CctvDB ? App.CctvDB.all() : []).length;
    $('#storageInfo').innerHTML = `
      <div class="st-bar"><span style="width:${Math.max(1.5, pct).toFixed(1)}%"></span></div>
      <div class="st-line"><b>${Store.fmtBytes(u.used)}</b> terpakai${u.quota ? ` dari ${Store.fmtBytes(u.quota)} tersedia` : ''}</div>
      <div class="st-grid">
        <span>📷 Foto stok</span><b>${u.photoCount} foto • ${Store.fmtBytes(u.photoBytes)}</b>
        <span>💻 Stok laptop</span><b>${stok} unit</b>
        <span>📹 Database CCTV</span><b>${db} produk</b>
        <span>🧾 Riwayat nota</span><b>${nota} nota</b>
        <span>🗄️ Data teks</span><b>${Store.fmtBytes(u.dataBytes)}</b>
      </div>
      <div class="st-line small">${u.persisted ? '✅ Penyimpanan permanen (tidak dihapus otomatis oleh sistem)' : 'ℹ️ Data tersimpan di memori internal HP (IndexedDB)'}</div>`;
  }

  // ---------- backup & restore ----------
  // Hanya data toko (awalan lb_) + stok laptop + foto. TIDAK ikut: akun/kata sandi, kunci API (sec_), status perangkat & sinkron (dev_).
  const NO_BACKUP = ['lb_akun', 'lb_ai_key', 'lb_auth_fail', 'lb_stok_v1'];
  /** isi file backup (string JSON): data toko lb_ + stok (termasuk isi Tempat Sampah) + foto */
  async function backupJSON() {
    await Store.LS.flush();
    const photos = await Store.LaptopPhotos.all(); delete photos.draft;
    const data = { app: 'laptop-bengkulu', versi: 4, waktu: new Date().toISOString(), data: {}, laptops: Store.Laptops.all(), laptop_photos: photos };
    Store.LS.keys().filter((k) => k.startsWith('lb_') && !NO_BACKUP.includes(k)).forEach((k) => { data.data[k] = Store.LS.get(k, null); });
    return JSON.stringify(data);
  }
  const backupName = () => `Backup_LaptopBengkulu_${App.fileStamp()}.json`;
  // waktu backup terakhir: per perangkat (dev_), dipakai pengingat mingguan
  const markBackup = (how) => { Store.LS.set('dev_last_backup', { t: Date.now(), how }); document.dispatchEvent(new CustomEvent('backupdone')); };
  App.Backup = { json: backupJSON, name: backupName, mark: markBackup };
  $('#btnBackup').addEventListener('click', async () => {
    App.loading(true, 'Menyiapkan backup...');
    try {
      const msg = App.saveText(await backupJSON(), backupName());
      if (msg === 'OK') { markBackup('hp'); if (!App.isApp) toast('Backup diunduh'); }
    } catch (e) { toast('Backup gagal: ' + e.message); } finally { App.loading(false); }
  });
  $('#fRestore').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = '';
    if (!f) return;
    App.loading(true, 'Memulihkan data...');
    try {
      const d = JSON.parse(await f.text());
      if (d.app !== 'laptop-bengkulu') throw new Error('File bukan backup Laptop Bengkulu');
      const src = d.data || {};
      Object.entries(src).forEach(([k, v]) => { if (k.startsWith('lb_') && !NO_BACKUP.includes(k) && v != null) Store.LS.set(k, v); });
      if (!d.data && Array.isArray(d.nota)) Store.LS.set('lb_nota_riwayat', d.nota); // backup versi 1
      // stok laptop: versi 4 (store laptops) atau versi lama (lb_stok_v1 + foto per id unit)
      const laptops = Array.isArray(d.laptops) ? d.laptops : Array.isArray(src.lb_stok_v1) ? src.lb_stok_v1 : Array.isArray(d.stok) ? d.stok : null;
      if (laptops) {
        await Store.Laptops.clear();
        const now = Date.now();
        for (let i = 0; i < laptops.length; i++) {
          const it = laptops[i]; if (!it || !it.id) continue;
          if (it.created == null) it.created = now - i;
          if (d.laptop_photos) { if (it.photoId && d.laptop_photos[it.photoId]) await Store.LaptopPhotos.put(it.photoId, d.laptop_photos[it.photoId]); }
          else if (d.photos && d.photos[it.id]) { it.photoId = it.photoHash = await Store.LaptopPhotos.add(d.photos[it.id]); }
          Store.Laptops.put(it);
        }
      }
      await Store.LS.flush();
      await Store.LaptopPhotos.gc();
      if (src.lb_tema) Theme.sync();
      document.dispatchEvent(new CustomEvent('datarestored'));
      document.dispatchEvent(new CustomEvent('stokchange'));
      renderStorage();
      toast('Data berhasil dipulihkan');
    } catch (err) { toast('Gagal memulihkan: ' + err.message); }
    finally { App.loading(false); }
  });

  // ---------- kosongkan semua data toko (2 langkah) ----------
  // Dihapus: stok + foto, database CCTV, RAB, nota & servis, riwayat/status paket. Dipertahankan: akun, API key, tema, nama & kode perangkat.
  async function kosongkanData() {
    App.loading(true, 'Mengosongkan data toko...');
    try {
      await Store.Laptops.clear();
      for (const k of await Store.LaptopPhotos.keys()) await Store.LaptopPhotos.del(k);
      Store.LS.set('lb_cctv_db_v1', []);
      Store.LS.set('lb_nota_riwayat', []);
      ['lb_cctv_rab_v2', 'lb_cctv_rab_riwayat', 'lb_nota_draft', 'lb_poster_draft', 'lb_grid_sel', 'dev_last_packet', 'dev_peers', 'dev_received_ids'].forEach((k) => Store.LS.del(k));
      Store.LS.set('dev_changes', []); Store.LS.set('dev_sync_log', []); Store.LS.set('dev_pending_photos', []);
      // nomor paket (seq) tetap naik agar perangkat lain tidak menganggap paket berikutnya sebagai paket lama
      const s = Store.LS.get('dev_sync_state', {}) || {};
      Store.LS.set('dev_sync_state', Object.assign({}, s, { lastN: Store.LS.get('dev_change_n', 0), sentPhotos: [] }));
      await Store.LS.flush();
      ['datarestored', 'datacleared', 'stokchange', 'syncapplied'].forEach((ev) => document.dispatchEvent(new CustomEvent(ev)));
      if (App.NotaTab && App.NotaTab.reset) App.NotaTab.reset();
      renderStorage();
      toast('Semua data toko dikosongkan. Akun, API Key, tema & nama perangkat tetap tersimpan.');
    } catch (e) { toast('Gagal mengosongkan: ' + e.message); }
    finally { App.loading(false); }
  }
  $('#btnKosongkan').addEventListener('click', () => {
    const stok = App.Stok.all().length, nota = Store.LS.get('lb_nota_riwayat', []).length, db = App.CctvDB ? App.CctvDB.all().length : 0;
    App.sheet('Kosongkan Semua Data Toko?', `
      <p>Langkah 1 dari 2. Data berikut akan <b>dihapus permanen dari perangkat ini</b>:</p>
      <ul class="clr-list"><li>${stok} barang stok (laptop, printer, part) + semua foto</li><li>${db} produk database CCTV + RAB</li><li>${nota} nota & servis</li><li>Riwayat & status paket update</li></ul>
      <p class="hint">Tetap disimpan: akun login, API Key Gemini/Groq, tema, nama & kode perangkat. Perangkat lain tidak ikut terhapus.</p>
      <div class="action-row mt"><button class="btn ghost" id="kbBackup" type="button">⬆ Export Backup dulu</button><button class="btn danger" id="kbNext" type="button">Lanjut</button></div>`,
    (root, close) => {
      root.querySelector('#kbBackup').addEventListener('click', () => { close(); $('#btnBackup').click(); });
      root.querySelector('#kbNext').addEventListener('click', () => {
        App.sheet('Konfirmasi Terakhir', `
          <p>Langkah 2 dari 2. Ketik <b>KOSONGKAN</b> untuk menghapus semua data toko di perangkat ini.</p>
          <input id="kbKetik" type="text" autocomplete="off" autocapitalize="characters" placeholder="KOSONGKAN">
          <div class="action-row mt"><button class="btn danger" id="kbGo" type="button" disabled>Hapus Semua Data Toko</button><button class="btn ghost" id="kbNo" type="button">Batal</button></div>`,
        (r2, close2) => {
          const inp = r2.querySelector('#kbKetik'), go = r2.querySelector('#kbGo');
          inp.addEventListener('input', () => { go.disabled = inp.value.trim().toUpperCase() !== 'KOSONGKAN'; });
          r2.querySelector('#kbNo').addEventListener('click', close2);
          go.addEventListener('click', () => { if (go.disabled) return; close2(); kosongkanData(); });
        });
      });
    });
  });

  // ---------- API key impor foto (Gemini utama + Groq cadangan) ----------
  const kG = $('#keyGemini'), kQ = $('#keyGroq'), mQ = $('#groqModel');
  const st = (el, v, ok, label) => { el.textContent = !v ? 'kosong' : ok ? '✓ ' + label : '⚠ format?'; el.className = 'key-st ' + (!v ? '' : ok ? 'ok' : 'bad'); };
  function aiFill() {
    kG.value = App.AIKeys.gemini(); kQ.value = App.AIKeys.groq(); mQ.value = App.AIKeys.groqModel();
    aiState();
  }
  function aiState() {
    st($('#stGemini'), kG.value.trim(), App.isGeminiKey(kG.value), 'Gemini');
    st($('#stGroq'), kQ.value.trim(), App.isGroqKey(kQ.value), 'Groq');
  }
  kG.addEventListener('input', aiState); kQ.addEventListener('input', aiState);
  // AI yang dipakai duluan (perangkat ini saja)
  function aiUtamaSync() {
    const u = App.AIKeys.utama();
    document.querySelectorAll('#aiUtama button').forEach((b) => { b.classList.toggle('active', b.dataset.ai === u); b.setAttribute('aria-pressed', b.dataset.ai === u); });
  }
  document.querySelectorAll('#aiUtama button').forEach((b) => b.addEventListener('click', () => {
    App.AIKeys.setUtama(b.dataset.ai); aiUtamaSync();
    const u = b.dataset.ai === 'groq' ? 'Groq' : 'Gemini', lain = u === 'Groq' ? 'Gemini' : 'Groq';
    const adaKey = b.dataset.ai === 'groq' ? App.AIKeys.groq() : App.AIKeys.gemini();
    toast(adaKey ? `${u} dipakai duluan, ${lain} jadi cadangan` : `${u} dipakai duluan, tapi API Key ${u} belum diisi`);
  }));
  aiUtamaSync();
  $('#aiSave').addEventListener('click', () => {
    const g = kG.value.trim(), q = kQ.value.trim(), m = mQ.value.trim();
    if (g && !App.isGeminiKey(g)) { toast('Gemini API Key harus diawali AQ. atau AIza'); return; }
    if (q && !App.isGroqKey(q)) { toast('Groq API Key harus diawali gsk_'); return; }
    App.AIKeys.set('gemini', g); App.AIKeys.set('groq', q);
    App.AIKeys.set('groqModel', m && m !== App.GROQ_DEFAULT_MODEL ? m : '');
    aiFill();
    const u = App.AIKeys.utama() === 'groq' ? 'Groq' : 'Gemini', lain = u === 'Groq' ? 'Gemini' : 'Groq';
    toast(g && q ? `Gemini & Groq disimpan • ${u} duluan, ${lain} cadangan` : g ? 'Gemini disimpan (tanpa cadangan Groq)' : q ? 'Groq disimpan (tanpa cadangan Gemini)' : 'Kunci API kosong');
  });
  $('#aiShow').addEventListener('click', () => { const t = kG.type === 'password' ? 'text' : 'password'; kG.type = t; kQ.type = t; });
  $('#aiDel').addEventListener('click', () => { App.AIKeys.set('gemini', ''); App.AIKeys.set('groq', ''); aiFill(); toast('Kunci API dihapus dari HP'); });
  aiFill();

  // ---------- API pencarian foto produk (sec_ → tidak ikut backup & paket) ----------
  const IS = App.ImgSearch;
  $('#imgProv').innerHTML += Object.entries(IS.PROVIDERS).map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('');
  function imgFill() {
    const c = IS.Config.get();
    $('#imgProv').value = c.provider; $('#imgKey').value = c.key; $('#imgUrl').value = c.url; imgSync();
  }
  function imgSync() {
    const p = $('#imgProv').value;
    $('#imgKeyBox').hidden = !p; $('#imgUrlBox').hidden = p !== 'custom';
    $('#imgKey').placeholder = p === 'custom' ? 'opsional (dipakai sebagai {key})' : 'API key';
  }
  $('#imgProv').addEventListener('change', imgSync);
  $('#imgSave').addEventListener('click', () => {
    const c = { provider: $('#imgProv').value, key: $('#imgKey').value.trim(), url: $('#imgUrl').value.trim() };
    if (c.provider === 'custom' && !/^https:\/\/.+\{q\}/.test(c.url)) { toast('URL kustom harus https dan memuat {q}'); return; }
    if (c.provider && c.provider !== 'custom' && !c.key) { toast('Isi API key penyedia'); return; }
    IS.Config.set(c); imgFill();
    toast(c.provider ? 'API gambar disimpan (lokal, tidak ikut backup)' : 'API gambar dimatikan, pakai cadangan browser');
  });
  $('#imgDel').addEventListener('click', () => { IS.Config.set({}); imgFill(); toast('API gambar dihapus dari perangkat ini'); });
  imgFill();

  // ---------- harga jual otomatis (lb_harga_auto, ikut backup) ----------
  if ($('#haCard')) {
    const haFill = () => {
      const c = App.hargaAutoCfg();
      $('#haOn').checked = !!c.on; $('#haPersen').value = c.persen; $('#haPersen').disabled = !c.on;
      $('#haContoh').textContent = c.on ? `Contoh: modal ${App.rp(4500000)} → harga jual ${App.rp(App.hargaOtomatis(4500000))}.` : 'Mati: harga jual diisi sendiri.';
    };
    const haSimpan = () => {
      let p = Number(String($('#haPersen').value).replace(',', '.'));
      if (!isFinite(p) || p < 0) p = 0; if (p > 100) p = 100;
      Store.LS.set(App.HARGA_AUTO_KEY, { on: $('#haOn').checked, persen: Math.round(p * 10) / 10 });
      haFill();
    };
    $('#haOn').addEventListener('change', () => { haSimpan(); toast($('#haOn').checked ? 'Harga jual otomatis nyala' : 'Harga jual otomatis dimatikan'); });
    $('#haPersen').addEventListener('change', () => { haSimpan(); toast(`Untung bawaan ${App.hargaAutoCfg().persen}% dari modal`); });
    haFill();
  }

  // ---------- info rekening & QRIS (dev_ → lokal per perangkat, tidak ikut backup & paket) ----------
  function rkFill() {
    const r = Store.LS.get('dev_rekening', {}) || {};
    $('#rkBank').value = r.bank || ''; $('#rkNo').value = r.no || ''; $('#rkNama').value = r.nama || '';
    const q = Store.LS.get('dev_qris_img', ''), t = $('#rkQrisThumb');
    if (q) { t.style.backgroundImage = `url('${q}')`; t.innerHTML = ''; } else { t.style.backgroundImage = ''; t.innerHTML = '<span>Belum ada</span>'; }
  }
  $('#rkSave').addEventListener('click', () => {
    const r = { bank: $('#rkBank').value.trim(), no: $('#rkNo').value.replace(/[^0-9 -]/g, '').trim(), nama: $('#rkNama').value.trim() };
    if (r.bank || r.no || r.nama) Store.LS.set('dev_rekening', r); else Store.LS.del('dev_rekening');
    rkFill(); toast('Info rekening disimpan di perangkat ini');
    document.dispatchEvent(new CustomEvent('payinfochange'));
  });
  $('#rkQris').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      App.loading(true, 'Mengompres gambar QRIS...');
      // QRIS dikompres kecil (maks. 520 px) & disimpan di IndexedDB lokal
      const d = await Store.compressImage(f, 520, 0.9);
      Store.LS.set('dev_qris_img', d); rkFill(); toast('Gambar QRIS disimpan (' + Store.fmtBytes(d.length) + ')');
      document.dispatchEvent(new CustomEvent('payinfochange'));
    } catch (err) { toast('Gagal membaca gambar: ' + err.message); }
    finally { App.loading(false); }
  });
  $('#rkQrisDel').addEventListener('click', () => { Store.LS.del('dev_qris_img'); rkFill(); toast('Gambar QRIS dihapus'); document.dispatchEvent(new CustomEvent('payinfochange')); });
  rkFill();

  // ---------- label versi (1 sumber: version.json, juga dipakai versionName/versionCode APK) ----------
  fetch('version.json', { cache: 'no-store' }).then((r) => r.json()).then((v) => {
    App.version = v;
    $('#appVersion').textContent = `Versi ${v.version}${v.label ? ` (${v.label})` : ''} · ${App.isApp ? 'APK' : 'PWA'}`;
  }).catch(() => { $('#appVersion').textContent = App.isApp ? 'APK' : 'PWA'; });

  document.addEventListener('tabshow', (e) => { if (e.detail === 'setelan') { renderAkun(); renderStorage(); } });
  document.addEventListener('authready', renderAkun);
  // geser kiri/kanan pindah tab (per perangkat)
  const gt = $('#setGeserTab');
  if (gt) {
    gt.checked = Store.LS.get('dev_geser_tab', true) !== false;
    gt.addEventListener('change', () => { Store.LS.set('dev_geser_tab', gt.checked); App.toast(gt.checked ? 'Geser layar untuk pindah menu: aktif' : 'Geser layar untuk pindah menu: mati'); });
  }
})();
