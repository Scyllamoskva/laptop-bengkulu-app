/* Login akun lokal (100% offline): setup akun pertama, login kata sandi/PIN atau biometrik, kunci otomatis.
 * Kata sandi tidak disimpan apa adanya, hanya hash PBKDF2-SHA256 + salt acak di IndexedDB HP. */
(function () {
  const { $, esc, toast } = App;
  const ACC = 'lb_akun';
  const FAIL = 'lb_auth_fail';
  const AUTOLOCK = 'lb_autolock';
  const LOCK_AFTER = 5 * 60 * 1000;
  const ITER = 150000;
  const bio = window.AndroidBiometric || null;

  // ---------- kripto ----------
  const enc = new TextEncoder();
  const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  async function derive(pw, salt, iter) {
    const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: unb64(salt), iterations: iter, hash: 'SHA-256' }, key, 256);
    return b64(bits);
  }
  async function makeCred(pw) {
    const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    return { salt, iter: ITER, hash: await derive(pw, salt, ITER) };
  }
  const account = () => Store.LS.get(ACC, null);
  async function verify(pw) {
    const a = account(); if (!a) return false;
    const h = await derive(pw, a.salt, a.iter || ITER);
    let diff = h.length ^ a.hash.length;
    for (let i = 0; i < Math.min(h.length, a.hash.length); i++) diff |= h.charCodeAt(i) ^ a.hash.charCodeAt(i);
    return diff === 0;
  }
  async function setPassword(pw) {
    const a = Object.assign({}, account(), await makeCred(pw), { changed: Date.now() });
    Store.LS.set(ACC, a);
  }

  // ---------- biometrik ----------
  function bioStatus() { try { return bio ? bio.status() : 'none'; } catch (e) { return 'none'; } }
  let bioCb = null;
  window.__lbBio = (status, message) => { const cb = bioCb; bioCb = null; if (cb) cb({ status, message }); };
  function bioAuth(title, subtitle) {
    return new Promise((res) => {
      if (bioStatus() !== 'ok') { res({ status: 'unavailable', message: '' }); return; }
      bioCb = res;
      try { bio.authenticate(title || 'Masuk Laptop Bengkulu', subtitle || 'Sentuh sensor sidik jari atau arahkan wajah'); }
      catch (e) { bioCb = null; res({ status: 'error', message: e.message }); }
    });
  }
  const bioOn = () => { const a = account(); return !!(a && a.bio) && bioStatus() === 'ok'; };
  const bioLabel = (s) => ({ ok: 'Tersedia di HP ini', notenrolled: 'Belum ada sidik jari/wajah terdaftar di Setelan HP', none: 'HP ini tidak punya sensor biometrik', unavailable: 'Sensor biometrik sedang tidak tersedia' }[s] || 'Tidak tersedia');

  // ---------- batas salah kata sandi ----------
  function failState() { return Store.LS.get(FAIL, { n: 0, until: 0 }); }
  function failWait() { const f = failState(); return Math.max(0, Math.ceil((f.until - Date.now()) / 1000)); }
  function addFail() {
    const f = failState(); f.n++;
    if (f.n >= 5) { f.until = Date.now() + Math.min(300, 30 * 2 ** (f.n - 5)) * 1000; }
    Store.LS.set(FAIL, f);
  }
  const clearFail = () => Store.LS.set(FAIL, { n: 0, until: 0 });

  // ---------- tampilan ----------
  const box = $('#authBox');
  const LOGO = '<div class="auth-logo"><img src="img/logo-full.png" alt="Laptop Bengkulu" draggable="false"></div>';
  const eye = (id) => `<button type="button" class="pw-eye" data-eye="${id}" aria-label="Tampilkan">👁</button>`;
  function bindEyes() {
    box.querySelectorAll('[data-eye]').forEach((b) => b.addEventListener('click', () => {
      const i = box.querySelector('#' + b.dataset.eye); i.type = i.type === 'password' ? 'text' : 'password';
    }));
  }
  const themeBtn = '<button type="button" class="auth-theme" id="authTheme" aria-label="Ganti tema">🌗</button>';
  function bindTheme() { const b = box.querySelector('#authTheme'); if (b) b.addEventListener('click', () => Theme.toggle()); }
  function msg(text, ok) { const m = box.querySelector('.auth-msg'); if (m) { m.textContent = text || ''; m.classList.toggle('ok', !!ok); } }

  function renderSetup() {
    const st = bioStatus();
    box.innerHTML = `${themeBtn}${LOGO}
      <h2>Buat Akun Toko</h2>
      <p class="auth-sub">Akun ini hanya tersimpan di HP ini (offline) untuk mengunci aplikasi.</p>
      <form id="fSetup" autocomplete="off">
        <label>Nama Pemilik / Username</label>
        <input id="suNama" type="text" maxlength="40" placeholder="contoh: Aldi" required>
        <label>Kata Sandi / PIN (min. 4 karakter)</label>
        <div class="pw"><input id="suPw" type="password" minlength="4" required>${eye('suPw')}</div>
        <label>Ulangi Kata Sandi / PIN</label>
        <div class="pw"><input id="suPw2" type="password" minlength="4" required>${eye('suPw2')}</div>
        ${st === 'none' ? '' : `<label class="check auth-check"><input id="suBio" type="checkbox" ${st === 'ok' ? 'checked' : 'disabled'}> Aktifkan Login Sidik Jari / Wajah</label>
        ${st !== 'ok' ? `<p class="auth-note">${bioLabel(st)}</p>` : ''}`}
        <div class="auth-msg"></div>
        <button class="btn red auth-go" type="submit">Buat Akun &amp; Masuk</button>
      </form>
      <p class="auth-note">Catat kata sandi Anda. Jika lupa dan biometrik tidak aktif, akun hanya bisa direset dengan menghapus data aplikasi, jadi rutin lakukan Export Backup di Pengaturan.</p>`;
    bindEyes(); bindTheme();
    box.querySelector('#fSetup').addEventListener('submit', async (e) => {
      e.preventDefault();
      const nama = box.querySelector('#suNama').value.trim();
      const pw = box.querySelector('#suPw').value, pw2 = box.querySelector('#suPw2').value;
      if (!nama) { msg('Isi nama pemilik'); return; }
      if (pw.length < 4) { msg('Kata sandi minimal 4 karakter'); return; }
      if (pw !== pw2) { msg('Ulangi kata sandi tidak sama'); return; }
      let useBio = !!(box.querySelector('#suBio') && box.querySelector('#suBio').checked);
      if (useBio) {
        const r = await bioAuth('Aktifkan Login Biometrik', 'Konfirmasi sidik jari / wajah Anda');
        if (r.status !== 'success') { useBio = false; toast('Biometrik tidak diaktifkan, bisa diaktifkan nanti di tab Opsi'); }
      }
      Store.LS.set(ACC, Object.assign({ nama, bio: useBio, created: Date.now() }, await makeCred(pw)));
      clearFail();
      unlock(`Akun dibuat. Selamat datang, ${nama}!`);
    });
    setTimeout(() => { const i = box.querySelector('#suNama'); if (i) i.focus(); }, 150);
  }

  function renderLogin(autoBio) {
    const a = account();
    const canBio = bioOn();
    box.innerHTML = `${themeBtn}${LOGO}
      <h2>Selamat datang, ${esc(a.nama)}</h2>
      <p class="auth-sub">Masuk untuk membuka aplikasi toko</p>
      ${canBio ? `<button type="button" class="bio-btn" id="liBio"><span class="bio-ic">${FP}</span><span>Masuk dengan Sidik Jari / Wajah</span></button>
      <div class="auth-or"><span>atau pakai Kata Sandi / PIN</span></div>` : ''}
      <form id="fLogin" autocomplete="off">
        <div class="pw"><input id="liPw" type="password" placeholder="Kata Sandi / PIN" required>${eye('liPw')}</div>
        <div class="auth-msg"></div>
        <button class="btn red auth-go" type="submit">Masuk</button>
      </form>
      <button type="button" class="auth-link" id="liLupa">Lupa kata sandi?</button>`;
    bindEyes(); bindTheme();
    const doBio = async () => {
      const r = await bioAuth('Masuk Laptop Bengkulu', `Halo ${a.nama}, verifikasi sidik jari / wajah`);
      if (r.status === 'success') { clearFail(); unlock(); }
      else if (r.status === 'error') msg(r.message || 'Biometrik gagal, gunakan kata sandi');
      else if (r.status === 'cancel') { const i = box.querySelector('#liPw'); if (i) i.focus(); }
    };
    if (canBio) box.querySelector('#liBio').addEventListener('click', doBio);
    box.querySelector('#fLogin').addEventListener('submit', async (e) => {
      e.preventDefault();
      const w = failWait();
      if (w) { msg(`Terlalu banyak percobaan. Coba lagi dalam ${w} detik.`); return; }
      const pw = box.querySelector('#liPw').value;
      if (await verify(pw)) { clearFail(); unlock(); }
      else { addFail(); const w2 = failWait(); msg(w2 ? `Kata sandi salah. Tunggu ${w2} detik.` : 'Kata sandi / PIN salah'); box.querySelector('#liPw').select(); }
    });
    box.querySelector('#liLupa').addEventListener('click', async () => {
      if (canBio) {
        const r = await bioAuth('Reset Kata Sandi', 'Verifikasi sidik jari / wajah untuk membuat kata sandi baru');
        if (r.status === 'success') renderReset(); else if (r.status === 'error') msg(r.message);
      } else {
        msg('Biometrik tidak aktif. Untuk reset: Setelan HP → Aplikasi → Laptop Bengkulu → Penyimpanan → Hapus Data, lalu Restore dari file backup.');
      }
    });
    // biometrik otomatis: 1x per sesi kunci, hanya bila tidak cooldown & bukan baru menekan Kunci/Logout
    autoBioFn = doBio;
    autoBioPending = !!(autoBio && canBio && !failWait());
    if (autoBioPending) setTimeout(tryAutoBio, 350);
    else setTimeout(() => { const i = box.querySelector('#liPw'); if (i && !(autoBio && canBio)) i.focus(); }, 150);
  }

  // ---------- biometrik otomatis saat aplikasi dibuka (Android) ----------
  // Dipanggil 1x setelah Activity RESUMED & jendela fokus (AndroidBridge.isForeground / __lbFocus).
  // Batal / tombol negatif → tidak diulang otomatis (tombol "Masuk dengan Sidik Jari / Wajah" tetap ada, fokus ke PIN).
  let autoBioPending = false, autoBioFn = null;
  const appForeground = () => {
    try { return window.AndroidBridge && window.AndroidBridge.isForeground ? !!window.AndroidBridge.isForeground() : document.visibilityState === 'visible'; }
    catch (e) { return false; }
  };
  function tryAutoBio() {
    if (!autoBioPending || unlocked || !autoBioFn || !document.body.classList.contains('locked')) return;
    if (!bioOn() || failWait() || bioCb) return;
    if (!appForeground()) return; // tunggu __lbFocus(true)
    autoBioPending = false;
    autoBioFn();
  }
  window.__lbFocus = (on) => { if (on) setTimeout(tryAutoBio, 120); };

  function renderReset() {
    box.innerHTML = `${themeBtn}${LOGO}
      <h2>Buat Kata Sandi Baru</h2>
      <form id="fReset" autocomplete="off">
        <label>Kata Sandi / PIN Baru</label>
        <div class="pw"><input id="rsPw" type="password" minlength="4" required>${eye('rsPw')}</div>
        <label>Ulangi Kata Sandi / PIN</label>
        <div class="pw"><input id="rsPw2" type="password" minlength="4" required>${eye('rsPw2')}</div>
        <div class="auth-msg"></div>
        <button class="btn red auth-go" type="submit">Simpan &amp; Masuk</button>
      </form>`;
    bindEyes(); bindTheme();
    box.querySelector('#fReset').addEventListener('submit', async (e) => {
      e.preventDefault();
      const pw = box.querySelector('#rsPw').value;
      if (pw.length < 4) { msg('Minimal 4 karakter'); return; }
      if (pw !== box.querySelector('#rsPw2').value) { msg('Ulangi kata sandi tidak sama'); return; }
      await setPassword(pw); clearFail(); unlock('Kata sandi baru disimpan');
    });
  }

  // ---------- kunci / buka ----------
  let unlocked = false;
  function unlock(note) {
    unlocked = true; autoBioPending = false;
    document.body.classList.remove('locked');
    box.innerHTML = '';
    document.dispatchEvent(new CustomEvent('unlocked'));
    if (note) toast(note);
  }
  /** manual = tombol Kunci / Logout → biometrik TIDAK muncul otomatis (pakai tombol / PIN) */
  function lock(manual, opt) {
    unlocked = false;
    // kunci karena diam: lembar/form yang sedang dibuka TIDAK ditutup (isian tidak hilang), hanya ditutupi layar login
    if (!(opt && opt.keepSheet) && App.closeSheet) try { App.closeSheet(); } catch (e) { /* abaikan */ }
    document.body.classList.add('locked');
    if (!(opt && opt.keepSheet)) window.scrollTo(0, 0);
    if (account()) renderLogin(manual !== true); else renderSetup();
  }
  // kunci otomatis setelah aplikasi lama di latar belakang
  let bgAt = 0;
  const onBg = (bg) => {
    if (bg) { bgAt = Date.now(); return; }
    if (unlocked && account() && Store.LS.get(AUTOLOCK, true) && bgAt && Date.now() - bgAt > LOCK_AFTER) lock();
    // kembali dari latar belakang dalam keadaan terkunci → sesi kunci baru: biometrik otomatis boleh 1x lagi
    else if (!unlocked && bgAt && account() && bioOn() && !failWait() && box.querySelector('#liBio')) { autoBioPending = true; setTimeout(tryAutoBio, 200); }
    bgAt = 0;
  };
  window.__lbBg = onBg;

  // ---------- kunci saat dibiarkan diam (aplikasi terbuka tapi tidak disentuh) ----------
  // Pengaturan per perangkat (dev_idle_lock, menit; 0 = mati). Tidak mengunci saat proses berjalan (spinner / batch poster).
  const IDLE_KEY = 'dev_idle_lock';
  const IDLE_DEFAULT = 10;
  let lastAct = Date.now();
  const touch = () => { lastAct = Date.now(); };
  ['pointerdown', 'keydown', 'wheel', 'touchstart', 'input', 'scroll'].forEach((ev) => document.addEventListener(ev, touch, { capture: true, passive: true }));
  const idleMinutes = () => { const v = Number(Store.LS.get(IDLE_KEY, IDLE_DEFAULT)); return Number.isFinite(v) && v >= 0 ? v : IDLE_DEFAULT; };
  const busy = () => {
    const ld = document.getElementById('loading'), bp = document.getElementById('batchProg');
    return (ld && !ld.hidden) || (bp && !bp.hidden);
  };
  function idleCheck() {
    const m = idleMinutes();
    if (!m || !unlocked || !account() || document.visibilityState !== 'visible') return;
    if (busy()) { touch(); return; }
    if (Date.now() - lastAct >= m * 60000) lock(true, { keepSheet: true });
  }
  setInterval(idleCheck, 15000);
  document.addEventListener('unlocked', touch);
  if (!App.isApp) document.addEventListener('visibilitychange', () => onBg(document.visibilityState === 'hidden'));

  const FP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 11v3a6 6 0 0 1-1 3.3"/><path d="M8.5 8.6A4.5 4.5 0 0 1 16.5 11v2.5c0 1.4-.2 2.7-.6 4"/><path d="M5.6 7A8 8 0 0 1 20 11.5v1.6"/><path d="M8 12v1.5a9 9 0 0 1-1.2 4.5"/><path d="M4 11a8 8 0 0 1 .4-2.5"/><path d="M12.6 20.5A10 10 0 0 0 14 15"/></svg>';

  App.Auth = {
    account, verify, setPassword, bioStatus, bioAuth, bioOn, bioLabel, lock, idleMinutes, IDLE_KEY,
    get unlocked() { return unlocked; },
    setBio(on) { const a = account(); if (a) { a.bio = !!on; Store.LS.set(ACC, a); } },
  };

  // mulai
  if (account()) renderLogin(true); else renderSetup();
  document.dispatchEvent(new CustomEvent('authready'));
})();
