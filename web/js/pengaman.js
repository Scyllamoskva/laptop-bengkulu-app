/* PR 9 — pengaman data:
 *  1. Backup ke Google Drive lewat menu Bagikan Android (tanpa OAuth / cloud DB) + pengingat mingguan
 *  2. Tempat Sampah: barang stok & produk CCTV yang dihapus bisa dipulihkan 30 hari, lalu terhapus permanen otomatis
 *  3. Kunci saat dibiarkan diam (pengaturan; logikanya di auth.js)
 *  4. Cek versi baru: PWA → version.json di server sendiri; APK → GitHub Release terbaru (unduh APK baru) */
(function () {
  const { $, esc, toast } = App;
  const DAY = 864e5;
  const K = {
    last: 'dev_last_backup', remind: 'dev_backup_remind', snooze: 'dev_backup_snooze', first: 'dev_first_seen',
    purgeDay: 'dev_trash_purge_day', updLast: 'dev_upd_last', updHide: 'dev_upd_hide',
  };
  if (!Store.LS.get(K.first, 0)) Store.LS.set(K.first, Date.now());
  const hariLalu = (t) => {
    const d = Math.floor((Date.now() - t) / DAY);
    return d <= 0 ? 'hari ini' : d === 1 ? 'kemarin' : `${d} hari lalu`;
  };

  // =====================================================================
  // 1. BACKUP KE GOOGLE DRIVE (menu Bagikan) + PENGINGAT MINGGUAN
  // =====================================================================
  async function shareBackup() {
    App.loading(true, 'Menyiapkan backup...');
    let msg = 'GAGAL', how = 'drive';
    try {
      const text = await App.Backup.json();
      const name = App.Backup.name();
      if (App.isApp && window.AndroidBridge.shareText) {
        msg = window.AndroidBridge.shareText(text, name, 'Simpan backup ke (pilih Drive)');
      } else {
        const file = new File([text], name, { type: 'application/json' });
        if (!App.isApp && navigator.canShare && navigator.canShare({ files: [file] })) {
          try { await navigator.share({ files: [file], title: name }); msg = 'OK'; }
          catch (e) { if (e && e.name === 'AbortError') msg = 'BATAL'; else throw e; }
        } else {
          msg = App.saveText(text, name); how = 'hp';
          if (msg === 'OK') toast('Backup diunduh • unggah file itu ke drive.google.com');
        }
      }
      if (msg === 'OK') App.Backup.mark(how);
    } catch (e) { toast('Backup gagal: ' + e.message); }
    finally { App.loading(false); }
    return msg;
  }
  $('#btnBackupShare').addEventListener('click', shareBackup);

  const lastBackup = () => Store.LS.get(K.last, null);
  const remindOn = () => Store.LS.get(K.remind, true) !== false;
  function renderBackupInfo() {
    const l = lastBackup();
    const el = $('#backupInfo');
    if (!l || !l.t) { el.className = 'bk-info warn'; el.innerHTML = '⚠️ Perangkat ini <b>belum pernah</b> membuat backup.'; }
    else {
      const old = Date.now() - l.t >= 7 * DAY;
      el.className = 'bk-info' + (old ? ' warn' : ' ok');
      el.innerHTML = `${old ? '⚠️' : '✅'} Backup terakhir <b>${hariLalu(l.t)}</b> (${new Date(l.t).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}${l.how === 'drive' ? ', lewat Bagikan/Drive' : ', di HP'})`;
    }
    $('#setBackupRemind').checked = remindOn();
  }
  $('#setBackupRemind').addEventListener('change', (e) => {
    Store.LS.set(K.remind, e.target.checked);
    toast(e.target.checked ? 'Pengingat backup mingguan aktif' : 'Pengingat backup dimatikan');
  });
  document.addEventListener('backupdone', () => { Store.LS.del(K.snooze); renderBackupInfo(); });

  const adaData = () => App.Stok.all().length > 0 || (Store.LS.get('lb_nota_riwayat', []) || []).length > 0;
  /** hari sejak backup terakhir (atau sejak aplikasi pertama dipakai di perangkat ini) */
  function hariTanpaBackup() {
    const l = lastBackup();
    return Math.floor((Date.now() - (l && l.t ? l.t : Store.LS.get(K.first, Date.now()))) / DAY);
  }
  let remindShown = false;
  function maybeRemind() {
    if (remindShown || !remindOn() || !adaData() || !(App.Auth && App.Auth.unlocked) || (App.modePosting && App.modePosting())) return;
    if (Date.now() < Number(Store.LS.get(K.snooze, 0))) return;
    if (document.querySelector('.sheet-wrap')) return; // jangan menimpa form yang sedang dibuka
    const hari = hariTanpaBackup();
    if (hari < 7) return;
    remindShown = true;
    const never = !(lastBackup() || {}).t;
    App.sheet('Pengingat Backup', `
      <div class="bk-remind">
        <div class="bk-ic">☁️</div>
        <p><b>${never ? 'Data toko di HP ini belum pernah di-backup.' : `Sudah ${hari} hari belum backup.`}</b></p>
        <p class="hint">Stok ${App.Stok.all().length} barang dan ${(Store.LS.get('lb_nota_riwayat', []) || []).length} nota hanya tersimpan di perangkat ini. Kalau HP hilang/rusak atau APK harus dipasang ulang, data bisa hilang. Simpan backup ke Google Drive (pilih <b>Drive</b> di menu Bagikan).</p>
      </div>
      <div class="action-row mt">
        <button type="button" class="btn green" id="bkNow">☁️ Backup ke Google Drive</button>
        <button type="button" class="btn ghost" id="bkLater">Ingatkan besok</button>
      </div>`, (root, close) => {
      root.querySelector('#bkNow').addEventListener('click', async () => { close(); await shareBackup(); });
      root.querySelector('#bkLater').addEventListener('click', () => { Store.LS.set(K.snooze, Date.now() + DAY); close(); });
    });
  }
  document.addEventListener('unlocked', () => setTimeout(maybeRemind, 1500));

  // =====================================================================
  // 1b. BACKUP OTOMATIS HARIAN → Download/LaptopBengkulu/AutoBackup (7 file terakhir)
  //     Jaga-jaga kalau aplikasi harus dipasang ulang: file di Download tidak ikut terhapus.
  // =====================================================================
  const AUTO = { on: 'dev_autobk_on', last: 'dev_autobk_last', keep: 7 };
  const autoOn = () => Store.LS.get(AUTO.on, true) !== false;
  const bisaAuto = () => !!(window.AndroidBridge && window.AndroidBridge.saveAutoBackup);
  const tglHari = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  let autoBusy = false;
  /** jalankan backup otomatis bila hari ini belum; force = abaikan jadwal (mis. tombol uji) */
  async function autoBackup(force) {
    if (!bisaAuto() || autoBusy) return 'NA';
    if (!force && !autoOn()) return 'OFF';
    if (!adaData() || !(App.Auth && App.Auth.unlocked) || (App.modePosting && App.modePosting())) return 'SKIP';
    const day = tglHari(), l = Store.LS.get(AUTO.last, null);
    if (!force && l && l.day === day && (l.ok || Date.now() - l.t < 36e5)) return 'DONE'; // gagal → coba lagi paling cepat 1 jam
    autoBusy = true;
    let res;
    try {
      const text = await App.Backup.json();
      const msg = String(window.AndroidBridge.saveAutoBackup(text, `AutoBackup_LaptopBengkulu_${day}.json`, AUTO.keep));
      res = { t: Date.now(), day, ok: msg === 'OK', kb: Math.round(text.length / 1024) };
      if (msg !== 'OK') res.msg = msg.slice(0, 120);
    } catch (e) { res = { t: Date.now(), day, ok: false, msg: String(e && e.message || e).slice(0, 120) }; }
    finally { autoBusy = false; }
    Store.LS.set(AUTO.last, res);
    renderAutoInfo();
    return res.ok ? 'OK' : res.msg;
  }
  function renderAutoInfo() {
    const box = $('#autoBkBox'); if (!box) return;
    box.hidden = !bisaAuto();
    $('#setAutoBk').checked = autoOn();
    const l = Store.LS.get(AUTO.last, null), el = $('#autoBkInfo');
    if (!autoOn()) { el.className = 'bk-info'; el.textContent = 'Backup otomatis mati.'; return; }
    if (!l) { el.className = 'bk-info'; el.textContent = 'Backup otomatis pertama dibuat saat aplikasi dibuka berikutnya.'; return; }
    const ukuran = l.kb >= 1024 ? (l.kb / 1024).toFixed(1).replace('.', ',') + ' MB' : (l.kb || 0) + ' KB';
    el.className = 'bk-info' + (l.ok ? '' : ' warn');
    el.innerHTML = l.ok ? `✅ Backup otomatis terakhir <b>${hariLalu(l.t)}</b> (${ukuran})` : `⚠️ Backup otomatis gagal ${hariLalu(l.t)}: ${esc(l.msg || '')}`;
  }
  $('#setAutoBk').addEventListener('change', (e) => {
    Store.LS.set(AUTO.on, e.target.checked);
    renderAutoInfo();
    toast(e.target.checked ? 'Backup otomatis harian aktif' : 'Backup otomatis dimatikan');
    if (e.target.checked) autoBackup();
  });
  document.addEventListener('unlocked', () => setTimeout(() => autoBackup(), 4000));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(() => autoBackup(), 4000); });
  App.AutoBackup = { run: autoBackup, KEY: AUTO };

  // =====================================================================
  // 2. TEMPAT SAMPAH (30 hari)
  // =====================================================================
  const TRASH_DAYS = 30;
  const umur = (iso) => Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / DAY));
  const IC = { laptop: '💻', printer: '🖨️', part: '🔩', cctv: '📹' };
  function trashItems() {
    const out = [];
    Store.Laptops.all().forEach((x) => {
      if (x.deletedAt && !x.purgedAt) out.push({ ent: 'laptop', id: x.id, x, ic: IC[App.kat(x)] || '💻', nama: `${x.nama || '(tanpa nama)'}${x.kondisi ? ' ' + x.kondisi : ''}`, sub: x.sn ? 'SN ' + x.sn : (App.KATEGORI[App.kat(x)] || ''), at: x.deletedAt });
    });
    (App.CctvDB ? App.CctvDB.raw() : []).forEach((x) => {
      if (x.deletedAt && !x.purgedAt) out.push({ ent: 'cctv', id: x.id, x, ic: IC.cctv, nama: x.nama || x.kode || '(tanpa nama)', sub: `Database CCTV • ${[x.merek, x.kode].filter(Boolean).join(' ')}`, at: x.deletedAt });
    });
    return out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  }

  function restore(ent, id) {
    if (ent === 'laptop') {
      const it = Store.Laptops.get(id); if (!it || !it.deletedAt) return false;
      delete it.deletedAt; delete it.purgedAt;
      const twin = App.kat(it) === 'laptop' && it.sn ? App.stokDupSN(it.sn, it.id) : null;
      App.Stok.upsert(it);
      document.dispatchEvent(new CustomEvent('stokchange'));
      toast(twin ? `Dipulihkan • ⚠️ SN sama dengan "${twin.nama}"` : `"${it.nama}" dipulihkan ke Stok`);
      return true;
    }
    const DB = App.CctvDB; const p = DB && DB.raw().find((x) => x.id === id);
    if (!p || !p.deletedAt) return false;
    const q = Object.assign({}, p); delete q.deletedAt; delete q.purgedAt;
    // aturan gabung MEREK|KODE tetap: jangan sampai ada 2 produk aktif dengan kunci sama
    const twin = DB.findByKey(q);
    if (twin && twin.id !== q.id) { toast(`Tidak dipulihkan: sudah ada produk aktif "${twin.nama}" dengan merek & kode sama`); return false; }
    DB.upsert(q);
    document.dispatchEvent(new CustomEvent('cctvchange'));
    toast(`"${q.nama}" dipulihkan ke Database CCTV`);
    return true;
  }

  /** hapus permanen: isi & foto dibuang, hanya "tanda hapus" kecil yang disimpan agar sinkron antar perangkat tetap benar */
  function purge(ent, id) {
    const at = new Date().toISOString();
    if (ent === 'laptop') {
      const x = Store.Laptops.get(id); if (!x || !x.deletedAt) return;
      const keep = { id: x.id, nama: x.nama, deletedAt: x.deletedAt, purgedAt: at };
      ['kategori', 'kondisi', 'created', 'updated'].forEach((k) => { if (x[k] != null) keep[k] = x[k]; });
      Store.Laptops.put(keep);
    } else if (App.CctvDB) {
      const raw = App.CctvDB.raw();
      const i = raw.findIndex((p) => p.id === id); if (i < 0 || !raw[i].deletedAt) return;
      const p = raw[i];
      raw[i] = { id: p.id, merek: p.merek || '', kode: p.kode || '', nama: p.nama || '', tipe: p.tipe || '', deletedAt: p.deletedAt, purgedAt: at, updated: p.updated };
      App.CctvDB.save(raw);
    }
  }
  async function autoPurge() {
    const today = new Date().toDateString();
    if (Store.LS.get(K.purgeDay, '') === today) return;
    const old = trashItems().filter((t) => umur(t.at) >= TRASH_DAYS);
    old.forEach((t) => purge(t.ent, t.id));
    Store.LS.set(K.purgeDay, today);
    await Store.LaptopPhotos.gc();
    if (old.length) renderTrashInfo();
  }

  function renderTrashInfo() {
    const n = trashItems().length;
    $('#trashInfo').innerHTML = n ? `<b>${n}</b> barang di Tempat Sampah` : 'Tempat Sampah kosong.';
  }

  function openTrash() {
    const rows = () => {
      const list = trashItems();
      if (!list.length) return '<p class="hint">Tempat Sampah kosong.</p>';
      return list.map((t) => {
        const sisa = Math.max(0, TRASH_DAYS - umur(t.at));
        return `<div class="tr-row" data-ent="${t.ent}" data-id="${esc(t.id)}">
          <div class="tr-th" ${t.ent === 'laptop' && t.x.photoId ? `data-ph="${esc(t.id)}"` : ''}>${t.ic}</div>
          <div class="tr-i"><b>${esc(t.nama)}</b><small>${esc(t.sub || '')}</small>
            <small>Dihapus ${hariLalu(Date.parse(t.at))} • ${sisa ? `terhapus permanen dalam ${sisa} hari` : 'terhapus permanen hari ini'}</small></div>
          <div class="tr-act"><button type="button" class="btn small green" data-a="pulih">↺ Pulihkan</button>
            <button type="button" class="btn small danger" data-a="hapus">Hapus Permanen</button></div>
        </div>`;
      }).join('');
    };
    App.sheet('🗑️ Tempat Sampah', `<div id="trList"></div>`, (root) => {
      const box = root.querySelector('#trList');
      let pend = null, pendT;
      const draw = async () => {
        box.innerHTML = rows();
        for (const el of box.querySelectorAll('[data-ph]')) {
          const p = await App.Stok.photo(Store.Laptops.get(el.dataset.ph));
          if (p) { el.style.backgroundImage = `url('${p}')`; el.textContent = ''; }
        }
        const all = root.closest('.sheet').querySelector('#trAll');
        if (all) all.hidden = !trashItems().length;
      };
      root.closest('.sheet').querySelector('.sheet-foot').innerHTML = '<button type="button" class="btn danger" id="trAll">Kosongkan Tempat Sampah</button>';
      root.closest('.sheet').querySelector('#trAll').addEventListener('click', async () => {
        if (pend !== '*') { pend = '*'; clearTimeout(pendT); pendT = setTimeout(() => (pend = null), 3000); toast('Tekan sekali lagi untuk menghapus permanen SEMUA isi Tempat Sampah'); return; }
        pend = null;
        trashItems().forEach((t) => purge(t.ent, t.id));
        await Store.LaptopPhotos.gc();
        toast('Tempat Sampah dikosongkan'); draw(); renderTrashInfo();
      });
      box.addEventListener('click', async (e) => {
        const b = e.target.closest('button[data-a]'); if (!b) return;
        const row = b.closest('.tr-row'); const { ent, id } = row.dataset;
        if (b.dataset.a === 'pulih') { restore(ent, id); }
        else {
          const key = ent + ':' + id;
          if (pend !== key) { pend = key; clearTimeout(pendT); pendT = setTimeout(() => (pend = null), 3000); toast('Tekan Hapus Permanen sekali lagi (tidak bisa dipulihkan)'); return; }
          pend = null; purge(ent, id); await Store.LaptopPhotos.gc(); toast('Dihapus permanen');
        }
        draw(); renderTrashInfo();
      });
      draw();
    }, { foot: ' ' });
  }
  $('#btnTrash').addEventListener('click', openTrash);
  ['stokchange', 'cctvchange', 'syncapplied', 'datarestored'].forEach((ev) => document.addEventListener(ev, renderTrashInfo));
  App.Trash = { items: trashItems, restore, purge, open: openTrash };

  // =====================================================================
  // 3. KUNCI SAAT DIAM — pengaturan per perangkat
  // =====================================================================
  const idleSel = $('#setIdleLock');
  const syncIdle = () => { if (App.Auth) idleSel.value = String(App.Auth.idleMinutes()); };
  idleSel.addEventListener('change', () => {
    Store.LS.set(App.Auth.IDLE_KEY, Number(idleSel.value));
    toast(Number(idleSel.value) ? `Aplikasi terkunci setelah ${idleSel.value} menit tidak disentuh` : 'Kunci saat diam dimatikan');
  });

  // =====================================================================
  // 4. CEK VERSI BARU
  // =====================================================================
  const REPO = 'Scyllamoskva/laptop-bengkulu-app';
  const RELEASE_API = `https://api.github.com/repos/${REPO}/releases/latest`;
  const RELEASES_PAGE = `https://github.com/${REPO}/releases/latest`;
  let cur = null; // versi yang sedang berjalan (dibaca sekali saat aplikasi dibuka)
  const curReady = fetch('version.json', { cache: 'no-store' }).then((r) => r.json()).then((v) => { cur = v; return v; }).catch(() => null);
  const verParts = (v) => String(v || '').replace(/^v/i, '').split(/[.-]/).slice(0, 3).map((x) => parseInt(x, 10) || 0);
  function cmpVer(a, b) {
    const pa = verParts(a), pb = verParts(b);
    for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
    return 0;
  }

  let bar = null;
  function showBar(text, btnLabel, onGo, hideKey) {
    if (bar) bar.remove();
    bar = document.createElement('div');
    bar.className = 'upd-bar';
    bar.innerHTML = `<span>${text}</span><button type="button" class="btn small green" data-a="go">${esc(btnLabel)}</button><button type="button" class="btn small ghost" data-a="x">Nanti</button>`;
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-a]'); if (!b) return;
      if (b.dataset.a === 'go') onGo();
      else if (hideKey) Store.LS.set(K.updHide, { key: hideKey, until: Date.now() + DAY });
      bar.remove(); bar = null;
    });
    document.body.appendChild(bar);
  }
  const hidden = (key) => { const h = Store.LS.get(K.updHide, null); return h && h.key === key && Date.now() < h.until; };

  /** APK: bandingkan versi APK dengan GitHub Release terbaru (APK ditandatangani kunci tetap). */
  async function checkApk(manual) {
    const r = await App.fetchExternal(RELEASE_API, { Accept: 'application/vnd.github+json' });
    if (r.status === 404) return { ok: true, info: 'Belum ada rilis APK di GitHub' };
    if (r.status !== 200) throw new Error('GitHub menjawab ' + r.status);
    const rel = JSON.parse(await r.blob.text());
    const tag = rel.tag_name || '';
    if (!cur || cmpVer(tag, cur.version) <= 0) return { ok: true, info: `Sudah versi terbaru (${cur ? cur.version : tag.replace(/^v/, '')})` };
    const apk = (rel.assets || []).find((a) => /\.apk$/i.test(a.name || ''));
    const url = (apk && apk.browser_download_url) || rel.html_url || RELEASES_PAGE;
    const v = tag.replace(/^v/i, '');
    if (manual || !hidden(tag)) {
      showBar(`📲 APK versi <b>${esc(v)}</b> tersedia (sekarang ${esc(cur.version)}).`, 'Unduh APK', () => {
        window.AndroidBridge.openUrl(url);
        toast('Setelah unduhan selesai, buka file APK lalu pilih Perbarui/Install');
      }, tag);
    }
    return { ok: true, info: `Versi baru ${v} tersedia` };
  }
  /** PWA: version.json di server (GitHub Pages / Cloudflare) lebih baru dari yang sedang terbuka → muat ulang */
  async function checkPwa(manual) {
    const v = await (await fetch('version.json?t=' + Date.now(), { cache: 'no-store' })).json();
    if (!cur || !(Number(v.build) > Number(cur.build) || cmpVer(v.version, cur.version) > 0)) return { ok: true, info: `Sudah versi terbaru (${cur ? cur.version : v.version})` };
    const key = 'pwa-' + v.build;
    if (manual || !hidden(key)) {
      showBar(`✨ Versi baru <b>${esc(v.version)}</b> tersedia.`, 'Muat Ulang', async () => {
        try { const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (reg) await reg.update(); } catch (e) { /* abaikan */ }
        location.reload();
      }, key);
    }
    return { ok: true, info: `Versi baru ${v.version} tersedia` };
  }
  let checking = false;
  async function checkUpdate(manual) {
    if (checking) return null;
    if (!navigator.onLine) { if (manual) $('#updInfo').textContent = 'Tidak ada koneksi internet'; return null; }
    checking = true;
    if (manual) $('#updInfo').textContent = 'Memeriksa...';
    try {
      await curReady;
      const res = App.isApp ? await checkApk(manual) : await checkPwa(manual);
      Store.LS.set(K.updLast, Date.now());
      if (manual) $('#updInfo').textContent = res.info;
      return res;
    } catch (e) {
      if (manual) $('#updInfo').textContent = 'Gagal memeriksa: ' + (e.message || e);
      return null;
    } finally { checking = false; }
  }
  $('#btnCekUpdate').addEventListener('click', () => checkUpdate(true));
  // otomatis: APK maks. 1x / 12 jam (batas API GitHub), PWA tiap 30 menit saat aplikasi dibuka/kembali dibuka
  const autoGap = App.isApp ? 12 * 3600e3 : 30 * 60e3;
  const autoCheck = () => { if (Date.now() - Number(Store.LS.get(K.updLast, 0)) >= autoGap) checkUpdate(false); };
  document.addEventListener('unlocked', () => setTimeout(autoCheck, 4000));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(autoCheck, 2000); });
  App.Update = { check: checkUpdate, cmpVer };

  // ---------- mulai ----------
  renderBackupInfo(); renderTrashInfo(); syncIdle(); renderAutoInfo();
  document.addEventListener('tabshow', (e) => { if (e.detail === 'setelan') { renderBackupInfo(); renderTrashInfo(); syncIdle(); renderAutoInfo(); } });
  setTimeout(() => { autoPurge().catch((e) => console.warn('autoPurge', e)); }, 3000);
  if (App.Auth && App.Auth.unlocked) { setTimeout(maybeRemind, 1500); setTimeout(autoCheck, 4000); }
})();
