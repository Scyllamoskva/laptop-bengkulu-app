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

  // ---------- ukuran huruf aplikasi (tidak mengubah poster, nota & RAB) ----------
  const FZ_MIRROR = 'lb_fz', FZ = { kecil: 0.9, normal: 1, besar: 1.12, jumbo: 1.25 };
  let fz = 'normal';
  try { fz = localStorage.getItem(FZ_MIRROR) || 'normal'; } catch (e) { /* abaikan */ }
  function applyFz() { document.documentElement.style.setProperty('--fz', String(FZ[fz] || 1)); }
  function setFz(v, simpan) {
    fz = FZ[v] ? v : 'normal';
    try { localStorage.setItem(FZ_MIRROR, fz); } catch (e) { /* abaikan */ }
    if (simpan !== false && window.Store && Store.LS) Store.LS.set('lb_ukuran_huruf', fz);
    applyFz();
    document.dispatchEvent(new CustomEvent('fzchange', { detail: fz }));
  }
  applyFz();

  // ---------- jenis huruf aplikasi (tidak mengubah poster, nota & RAB) ----------
  // cermin cepat pakai kunci di luar awalan lb_ supaya gak ikut dipindah ke IndexedDB saat aplikasi dibuka
  const FONT_MIRROR = 'lbm_font', FONTS = ['barlow', 'condensed', 'oswald', 'sistem', 'sendiri'];
  // font yang dipasang sendiri dari file HP: disimpan di perangkat ini saja (dev_, gak ikut backup karena ukurannya besar)
  const FONT_FILE = 'dev_font_sendiri', FONT_FAMILY = 'LB Font Sendiri', FONT_MAKS = 4 * 1024 * 1024;
  let faceSendiri = null;
  function adaSendiri() { return !!(window.Store && Store.LS && Store.LS.get(FONT_FILE, null)); }
  function namaDariFile(n) {
    return String(n || 'Font').replace(/\.(ttf|otf|woff2?)$/i, '').replace(/[-_]?VariableFont.*$/i, '')
      .replace(/[-_ ]?(Thin|ExtraLight|Light|Regular|Medium|Book|Normal|Roman|Text|SemiBold|Bold|ExtraBold|Black|Italic)$/i, '').replace(/[-_]+/g, ' ').trim() || 'Font';
  }
  function jenisFile(buf) {
    const b = new Uint8Array(buf, 0, Math.min(4, buf.byteLength)), t = String.fromCharCode(...b);
    if (t === 'wOFF') return 'woff'; if (t === 'wOF2') return 'woff2'; if (t === 'OTTO') return 'opentype';
    if (t === 'true' || (b[0] === 0 && b[1] === 1 && b[2] === 0 && b[3] === 0)) return 'truetype';
    return '';
  }
  // font variabel (punya tabel fvar) dipasang untuk semua ketebalan; font biasa: tebalnya dibuat otomatis
  function variabel(buf) {
    try {
      const v = new DataView(buf); const n = v.getUint16(4);
      for (let i = 0; i < n && 12 + i * 16 + 4 <= buf.byteLength; i++) if (v.getUint32(12 + i * 16) === 0x66766172) return true;
    } catch (e) { /* abaikan */ }
    return false;
  }
  // nama keluarga font dari tabel 'name' di dalam file .ttf/.otf (lebih pasti daripada nama file)
  function namaDariFont(buf) {
    try {
      const v = new DataView(buf), n = v.getUint16(4);
      let off = -1;
      for (let i = 0; i < n; i++) if (v.getUint32(12 + i * 16) === 0x6E616D65) { off = v.getUint32(12 + i * 16 + 8); break; }
      if (off < 0) return '';
      const cnt = v.getUint16(off + 2), str = off + v.getUint16(off + 4), cari = {};
      for (let i = 0; i < cnt; i++) {
        const r = off + 6 + i * 12, pid = v.getUint16(r), nid = v.getUint16(r + 6), len = v.getUint16(r + 8), o = str + v.getUint16(r + 10);
        if ((nid !== 16 && nid !== 1) || cari[nid + '_' + pid]) continue;
        let t = '';
        if (pid === 3 || pid === 0) for (let j = 0; j + 1 < len; j += 2) t += String.fromCharCode(v.getUint16(o + j));
        else if (pid === 1) for (let j = 0; j < len; j++) t += String.fromCharCode(v.getUint8(o + j));
        if (t.trim()) cari[nid + '_' + pid] = t.trim();
      }
      return (cari['16_3'] || cari['1_3'] || cari['16_0'] || cari['1_0'] || cari['16_1'] || cari['1_1'] || '')
        .replace(/\s+(Thin|ExtraLight|Extra Light|Light|Regular|Medium|SemiBold|Semi Bold|Bold|ExtraBold|Extra Bold|Black|Book|Italic)$/i, '').trim();
    } catch (e) { return ''; }
  }
  function b64keBuf(s) { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; }
  function bufKeB64(buf) { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
  async function muatFace(buf) {
    if (typeof FontFace === 'undefined' || !document.fonts) throw new Error('tidak didukung');
    const f = new FontFace(FONT_FAMILY, buf, variabel(buf) ? { weight: '100 900' } : {});
    await f.load();
    if (faceSendiri) try { document.fonts.delete(faceSendiri); } catch (e) { /* abaikan */ }
    document.fonts.add(f); faceSendiri = f;
    return f;
  }
  async function muatSendiri() {
    const d = window.Store && Store.LS.get(FONT_FILE, null);
    if (!d || !d.data) return false;
    try { await muatFace(b64keBuf(d.data)); return true; } catch (e) { console.warn('font sendiri gagal dimuat', e); return false; }
  }
  /** pasang file font dari HP; hasil: { ok, nama } atau { ok:false, pesan } */
  async function pasangFont(file) {
    if (!file) return { ok: false, pesan: 'Gak ada file yang dipilih.' };
    if (file.size > FONT_MAKS) return { ok: false, pesan: 'File font kebesaran (maks 4 MB).' };
    let buf;
    try {
      buf = file.arrayBuffer ? await file.arrayBuffer() : await new Promise((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = no; fr.readAsArrayBuffer(file); });
    } catch (e) { return { ok: false, pesan: 'File font gak bisa dibaca.' }; }
    if (!jenisFile(buf)) return { ok: false, pesan: 'Ini bukan file font. Pilih file .ttf atau .otf (kalau masih .zip, ekstrak dulu).' };
    try { await muatFace(buf); } catch (e) { return { ok: false, pesan: 'Font ini gak bisa dipakai. Coba file font yang lain.' }; }
    const t = jenisFile(buf), nama = (((t === 'truetype' || t === 'opentype') && namaDariFont(buf)) || namaDariFile(file.name)).slice(0, 48);
    if (!Store.LS.set(FONT_FILE, { nama, data: bufKeB64(buf), t: Date.now() })) return { ok: false, pesan: 'Font gagal disimpan.' };
    setFont('sendiri');
    return { ok: true, nama };
  }
  function hapusFontSendiri() {
    Store.LS.del ? Store.LS.del(FONT_FILE) : Store.LS.set(FONT_FILE, null);
    if (faceSendiri) try { document.fonts.delete(faceSendiri); } catch (e) { /* abaikan */ }
    faceSendiri = null;
    if (font === 'sendiri') setFont('barlow'); else document.dispatchEvent(new CustomEvent('fontchange', { detail: font }));
  }
  let font = 'barlow';
  try { font = localStorage.getItem(FONT_MIRROR) || 'barlow'; } catch (e) { /* abaikan */ }
  function applyFont() {
    const r = document.documentElement;
    if (font === 'barlow' || !FONTS.includes(font)) r.removeAttribute('data-font'); else r.setAttribute('data-font', font);
  }
  function setFont(v, simpan) {
    font = FONTS.includes(v) ? v : 'barlow';
    if (font === 'sendiri' && window.Store && Store.LS && !adaSendiri()) font = 'barlow';
    try { localStorage.setItem(FONT_MIRROR, font); } catch (e) { /* abaikan */ }
    if (simpan !== false && window.Store && Store.LS) Store.LS.set('lb_jenis_huruf', font);
    applyFont();
    document.dispatchEvent(new CustomEvent('fontchange', { detail: font }));
  }
  applyFont();

  window.Theme = {
    get fz() { return fz; },
    setFz,
    get font() { return font; },
    setFont,
    pasangFont, hapusFontSendiri,
    get fontSendiri() { const d = window.Store && Store.LS.get(FONT_FILE, null); return d && d.data ? d.nama : null; },
    get familySendiri() { return FONT_FAMILY; },
    get pref() { return pref; },
    get current() { return effective(); },
    set, apply,
    toggle() { set(effective() === 'dark' ? 'light' : 'dark'); },
    /** setelah IndexedDB siap: ambil pilihan tema tersimpan */
    sync() {
      const p = window.Store && Store.LS.get('lb_tema', null); if (p && p !== pref) { pref = p; try { localStorage.setItem(MIRROR, p); } catch (e) { /* abaikan */ } } apply();
      const f = window.Store && Store.LS.get('lb_ukuran_huruf', null); if (f && f !== fz) setFz(f, false);
      const jh = window.Store && Store.LS.get('lb_jenis_huruf', null); if (jh && jh !== font) setFont(jh, false);
      // font sendiri cuma ada di HP yang masang; kalau gak ada di HP ini, pakai Barlow
      if (font === 'sendiri' && !adaSendiri()) setFont('barlow', false);
      muatSendiri().then((ok) => { if (!ok && font === 'sendiri') setFont('barlow', false); document.dispatchEvent(new CustomEvent('fontchange', { detail: font })); });
    },
  };
  apply();
})();
