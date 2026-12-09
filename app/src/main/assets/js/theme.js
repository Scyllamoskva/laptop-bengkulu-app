/* Tema Terang / Gelap / Ikuti Sistem HP. Dimuat paling awal agar tidak berkedip saat aplikasi dibuka.
 * Pilihan tema disimpan di IndexedDB (lb_tema) dan dicerminkan ke localStorage (lb_theme) hanya untuk
 * dibaca cepat sebelum database siap. */
(function () {
  const MIRROR = 'lb_theme';
  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  let pref = 'system';
  try { pref = localStorage.getItem(MIRROR) || 'system'; } catch (e) { /* abaikan */ }

  const effective = () => (pref === 'system' ? (mq && mq.matches ? 'dark' : 'light') : pref);
  // top = warna status bar (header), bottom = navigation bar (navigasi bawah); navDark = ikon nav bar gelap
  const BARS = { light: { top: '#0A2472', bottom: '#FFFFFF', navDark: true }, dark: { top: '#1E293B', bottom: '#1E293B', navDark: false } };

  function apply() {
    const t = effective();
    const root = document.documentElement;
    root.setAttribute('data-theme', t);
    root.style.colorScheme = t;
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.setAttribute('content', BARS[t].top);
    // sinkronkan warna status bar & navigation bar Android
    try { if (window.AndroidBridge && window.AndroidBridge.setSystemBars) window.AndroidBridge.setSystemBars(BARS[t].top, BARS[t].bottom, false, BARS[t].navDark); } catch (e) { /* abaikan */ }
    document.dispatchEvent(new CustomEvent('themechange', { detail: { pref, theme: t } }));
  }
  function set(p) {
    pref = ['light', 'dark', 'system'].includes(p) ? p : 'system';
    try { localStorage.setItem(MIRROR, pref); } catch (e) { /* abaikan */ }
    if (window.Store && Store.LS) Store.LS.set('lb_tema', pref);
    apply();
  }
  if (mq) (mq.addEventListener ? mq.addEventListener('change', () => pref === 'system' && apply()) : mq.addListener(() => pref === 'system' && apply()));

  // aktifkan transisi halus setelah tampilan pertama selesai (agar tidak beranimasi saat dibuka)
  window.addEventListener('load', () => setTimeout(() => document.documentElement.classList.add('theme-anim'), 300));

  window.Theme = {
    get pref() { return pref; },
    get current() { return effective(); },
    set, apply,
    toggle() { set(effective() === 'dark' ? 'light' : 'dark'); },
    /** setelah IndexedDB siap: ambil pilihan tema tersimpan */
    sync() { const p = window.Store && Store.LS.get('lb_tema', null); if (p && p !== pref) { pref = p; try { localStorage.setItem(MIRROR, p); } catch (e) { /* abaikan */ } } apply(); },
  };
  apply();
})();
