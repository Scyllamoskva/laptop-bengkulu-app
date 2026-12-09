/* Halaman PENGATURAN: akun & keamanan, tema, penyimpanan (backup/restore), API key impor foto */
(function () {
  const { $, esc, toast } = App;

  // ---------- tombol header: pengaturan & tema ----------
  $('#btnSetelan').innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
  $('#btnSetelan').addEventListener('click', () => App.show('setelan'));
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
  $('#setAutoLock').addEventListener('change', (e) => { Store.LS.set('lb_autolock', e.target.checked); toast(e.target.checked ? 'Kunci otomatis aktif' : 'Kunci otomatis dimatikan'); });
  $('#btnKunci').addEventListener('click', () => App.Auth.lock());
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
  $('#btnBackup').addEventListener('click', async () => {
    App.loading(true, 'Menyiapkan backup...');
    try {
      await Store.LS.flush();
      const photos = await Store.LaptopPhotos.all(); delete photos.draft;
      const data = { app: 'laptop-bengkulu', versi: 4, waktu: new Date().toISOString(), data: {}, laptops: Store.Laptops.all(), laptop_photos: photos };
      Store.LS.keys().filter((k) => k.startsWith('lb_') && !NO_BACKUP.includes(k)).forEach((k) => { data.data[k] = Store.LS.get(k, null); });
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
  $('#aiSave').addEventListener('click', () => {
    const g = kG.value.trim(), q = kQ.value.trim(), m = mQ.value.trim();
    if (g && !App.isGeminiKey(g)) { toast('Gemini API Key harus diawali AQ. atau AIza'); return; }
    if (q && !App.isGroqKey(q)) { toast('Groq API Key harus diawali gsk_'); return; }
    App.AIKeys.set('gemini', g); App.AIKeys.set('groq', q);
    App.AIKeys.set('groqModel', m && m !== App.GROQ_DEFAULT_MODEL ? m : '');
    aiFill();
    toast(g && q ? 'Gemini (utama) & Groq (cadangan) disimpan' : g ? 'Gemini disimpan (tanpa cadangan Groq)' : q ? 'Groq disimpan' : 'Kunci API kosong');
  });
  $('#aiShow').addEventListener('click', () => { const t = kG.type === 'password' ? 'text' : 'password'; kG.type = t; kQ.type = t; });
  $('#aiDel').addEventListener('click', () => { App.AIKeys.set('gemini', ''); App.AIKeys.set('groq', ''); aiFill(); toast('Kunci API dihapus dari HP'); });
  aiFill();

  document.addEventListener('tabshow', (e) => { if (e.detail === 'setelan') { renderAkun(); renderStorage(); } });
  document.addEventListener('authready', renderAkun);
})();
