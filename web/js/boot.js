/* Urutan start aplikasi: buka database IndexedDB dulu, baru muat modul-modul aplikasi. */
(function () {
  const SCRIPTS = ['js/poster-fx.js', 'js/poster.js', 'js/app.js', 'js/i18n-en.js', 'js/i18n.js', 'js/ikon.js', 'js/common.js', 'js/tagline-ai.js', 'js/kontak.js', 'js/imgsearch.js', 'js/stok-bos.js', 'js/hapus-bg.js', 'js/tab-poster.js', 'js/tab-stok.js', 'js/stok-plus.js', 'js/promo.js', 'js/medsos.js', 'js/tab-cctv.js', 'js/ttd.js', 'js/tab-nota.js', 'js/settings.js', 'js/sync.js', 'js/auth.js', 'js/pengaman.js', 'js/cari.js', 'js/bantu.js', 'js/brosur.js', 'js/katalog.js', 'js/tawaran.js', 'js/balas.js', 'js/tukar.js'];
  function load(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src; s.async = false;
      s.onload = res; s.onerror = () => rej(new Error('Gagal memuat ' + src));
      document.body.appendChild(s);
    });
  }
  function fatal(msg) {
    const box = document.getElementById('authBox');
    if (box) box.innerHTML = `<div class="auth-logo"><img src="img/logo-full.png" alt=""></div><div class="auth-err">${msg}</div>`;
  }
  (async function start() {
    try {
      await Store.init();
      if (window.Theme) Theme.sync();
    } catch (e) {
      console.error(e);
      fatal('Penyimpanan HP tidak bisa dibuka (' + (e && e.message ? e.message : e) + '). Tutup lalu buka lagi aplikasi.');
      return;
    }
    try { for (const src of SCRIPTS) await load(src); } catch (e) { console.error(e); fatal(e.message); return; }
    try { if (window.App && App.restoreTab) App.restoreTab(); } catch (e) { console.error(e); }
  })();
  // Versi web (PWA): service worker hanya untuk aset statis agar bisa dibuka offline. Tidak dipakai di aplikasi Android.
  const inApp = !!(window.AndroidBridge && window.AndroidBridge.isApp);
  if (!inApp && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost') && !/appassets\.androidplatform\.net/.test(location.host)) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch((e) => console.warn('SW gagal', e)));
  }
})();
