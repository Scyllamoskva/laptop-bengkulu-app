/* Posting ke medsos sekali tekan: poster ukuran yang pas (Feed 4:5 / Story 9:16), caption + hashtag
 * otomatis disalin, lalu langsung kebuka di Instagram / TikTok / Facebook / WhatsApp.
 * Tombol posting di aplikasi tujuan tetap ditekan sendiri (gak ada posting otomatis). */
(function () {
  const { $, esc, toast } = App;

  // tujuan: rasio gambar + paket aplikasi (di Android, lihat MainActivity.medsosPkgs)
  const TUJUAN = [
    { id: 'igfeed', app: 'ig', nama: 'Instagram', sub: 'Feed 4:5', rasio: '4:5', cls: 'ig', ikon: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r=".7" fill="currentColor"/>' },
    { id: 'igstory', app: 'ig', nama: 'Instagram', sub: 'Story / Reels 9:16', rasio: '9:16', cls: 'ig', ikon: '<rect x="6" y="2.5" width="12" height="19" rx="3"/><circle cx="12" cy="12" r="3.2"/>' },
    { id: 'tiktok', app: 'tiktok', nama: 'TikTok', sub: 'Foto 9:16', rasio: '9:16', cls: 'tt', ikon: '<path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.4 2.6 2.2 4.4 5 4.6"/>' },
    { id: 'fb', app: 'fb', nama: 'Facebook', sub: 'Feed 4:5', rasio: '4:5', cls: 'fb', ikon: '<path d="M14.5 21v-7.5h2.6l.4-3h-3v-2c0-.9.3-1.5 1.6-1.5h1.6V4.3a21 21 0 0 0-2.3-.1c-2.3 0-3.9 1.4-3.9 4v2.3H9v3h2.5V21"/>' },
    { id: 'wastatus', app: 'wa', nama: 'Status WA', sub: '9:16', rasio: '9:16', cls: 'wa', ikon: '<path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z"/>' },
    { id: 'lain', app: 'lain', nama: 'Aplikasi lain', sub: 'Ukuran sekarang', rasio: '', cls: 'lain', ikon: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/>' },
  ];
  const NAMA_APP = { ig: 'Instagram', tiktok: 'TikTok', fb: 'Facebook', wa: 'WhatsApp' };
  const bridge = () => window.AndroidBridge || {};

  /** aplikasi medsos yang ada di HP ini; null = gak tahu (versi web) */
  function appsDiHP() {
    try { return bridge().medsosApps ? JSON.parse(String(bridge().medsosApps())) : null; } catch (e) { return null; }
  }

  async function salin(teks) {
    if (!teks) return false;
    try { await navigator.clipboard.writeText(teks); return true; } catch (e) { /* coba lewat Android */ }
    try { return !!(bridge().copyText && String(bridge().copyText(teks)) === 'OK'); } catch (e) { return false; }
  }

  /** kirim file (data URL) ke aplikasi tujuan. Hasil: 'OK' | 'NOAPP' | pesan gagal */
  async function kirimKe(app, dataUrl, nama, teks) {
    const b = bridge(), video = /\.(mp4|webm)$/i.test(nama);
    // WA: pakai jalur lama (milih sendiri kalau ada WA biasa + WA Business)
    if (app === 'wa') return video ? App.shareFile(dataUrl, nama, teks) : App.shareImage(dataUrl, nama, teks);
    if (b.shareTo) return String(b.shareTo(dataUrl, nama, teks || '', app));
    // versi web: menu Bagikan bawaan browser
    const tx = app === 'lain' ? teks : '';
    return video ? App.shareFile(dataUrl, nama, tx) : App.shareImage(dataUrl, nama, tx);
  }

  /** WA pakai *tebal* & _miring_: buang tandanya buat IG / TikTok / FB */
  const tanpaFormatWA = (t) => String(t || '').replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?:]|$)/gm, '$1$2').replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,!?:]|$)/gm, '$1$2');

  const TAG = {
    grid: ['laptopbengkulu', 'laptopsecond', 'laptopmurah', 'bengkulu', 'jualbelilaptop'],
    banding: ['laptopbengkulu', 'laptopsecond', 'bandinglaptop', 'bengkulu'],
    testi: ['laptopbengkulu', 'testimoni', 'amanah', 'bengkulu'],
    servis: ['servislaptop', 'servislaptopbengkulu', 'laptopbengkulu', 'bengkulu'],
  };
  /** caption medsos untuk poster yang lagi dibuka */
  function captionPoster() {
    const PT = App.PosterTab, m = PT.mode;
    if (m === 'satuan') {
      const it = Object.assign({ kategori: 'laptop' }, PT.state);
      let c = App.Promo.captionText(it);
      const asli = PT.state.editingId && App.Stok.get(PT.state.editingId);
      const link = asli && App.Katalog && App.Katalog.linkUnit(asli);
      if (link) c = c.replace(/\n(#[^\n]*)$/, `\n🔗 Foto & detail: ${link}\n\n$1`);
      return c;
    }
    const tags = (TAG[m] || TAG.grid).map((t) => '#' + t).join(' ');
    return tanpaFormatWA(PT.waTextFor()).trim() + '\n\n' + tags;
  }

  function tileHTML(t, apps) {
    const ada = !apps || t.app === 'lain' || apps[t.app] !== false;
    return `<button type="button" class="md-t md-${t.cls}${ada ? '' : ' md-gak'}" data-t="${t.id}">
      <span class="md-ik"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${t.ikon}</svg></span>
      <span class="md-tx"><b>${esc(t.nama)}</b><small>${esc(ada ? t.sub : 'Belum ada di HP')}</small></span></button>`;
  }

  /** lembar Posting ke Medsos untuk poster yang lagi dibuka di tab Poster */
  async function sheet() {
    const PT = App.PosterTab;
    if (PT.mode === 'batch') { toast('Pilih mode Satuan, Katalog, Banding, Testimoni, atau Servis dulu'); return; }
    if (!(await PT.cekBosDulu())) return;
    let cap;
    try { cap = captionPoster(); } catch (e) { cap = ''; }
    const apps = appsDiHP();
    App.sheet('📲 Posting ke Medsos', `
      <p class="hint">Pilih tujuan. Poster dibuat dengan ukuran yang pas, caption otomatis disalin, lalu aplikasinya kebuka. Di sana tinggal <b>tempel caption</b> terus posting.</p>
      <div class="md-grid">${TUJUAN.map((t) => tileHTML(t, apps)).join('')}</div>
      <label for="mdCap">Caption <small class="muted">boleh diedit dulu</small></label>
      <textarea id="mdCap" rows="9">${esc(cap)}</textarea>
      <div class="md-cap-row"><span class="muted" id="mdLen"></span><button type="button" class="btn ghost small" id="mdSalin">📋 Salin caption</button></div>`, (root) => {
      const ta = root.querySelector('#mdCap'), len = root.querySelector('#mdLen');
      const hitung = () => {
        const n = ta.value.length, h = (ta.value.match(/(^|\s)#[\p{L}\p{N}_]+/gu) || []).length;
        len.textContent = `${n} huruf • ${h} hashtag` + (n > 2200 ? ' • kepanjangan buat IG/TikTok (maks 2.200)' : h > 30 ? ' • IG maks 30 hashtag' : '');
        len.classList.toggle('bad', n > 2200 || h > 30);
      };
      ta.addEventListener('input', hitung); hitung();
      root.querySelector('#mdSalin').addEventListener('click', async () => { toast((await salin(ta.value)) ? 'Caption disalin' : 'Gagal menyalin, tekan lama teksnya lalu Salin'); });
      root.querySelectorAll('.md-t').forEach((b) => b.addEventListener('click', () => posting(TUJUAN.find((t) => t.id === b.dataset.t), ta.value, apps)));
    });
  }

  let jalan = false;
  async function posting(t, caption, apps) {
    if (!t || jalan) return;
    jalan = true;
    const PT = App.PosterTab, sel = $('#fRasio'), rasioAsli = sel.value;
    try {
      if (t.rasio) sel.value = t.rasio;
      const url = await PT.makePNG();
      const nama = PT.posterName().replace(/\.(png|jpe?g)$/i, '') + (t.rasio ? '_' + t.rasio.replace(':', 'x') : '') + '.png';
      const tersalin = t.app !== 'wa' && await salin(caption);
      // WA bawa caption sendiri; IG / TikTok / FB ngabaikan teks kiriman, jadi ditempel dari papan klip
      let hasil = await kirimKe(t.app, url, nama, t.app === 'wa' || t.app === 'lain' ? caption : '');
      if (hasil === 'NOAPP') {
        toast(`${NAMA_APP[t.app] || 'Aplikasinya'} belum ada di HP ini, pilih aplikasi lain ya`);
        hasil = await kirimKe('lain', url, nama, caption);
      } else if (t.app !== 'wa') {
        toast(tersalin ? 'Caption udah disalin. Di ' + (NAMA_APP[t.app] || 'aplikasinya') + ' tinggal tekan lama → Tempel' : 'Caption gagal disalin. Salin dulu dari kotak Caption ya');
      }
      if (hasil === 'OK' || hasil === true) PT.nudgePosted();
    } catch (e) { toast(e.message); }
    finally { sel.value = rasioAsli; jalan = false; App.loading(false); }
  }

  $('#btnMedsos').addEventListener('click', sheet);

  App.Medsos = { sheet, salin, kirimKe, appsDiHP, captionPoster, tanpaFormatWA, TUJUAN };
})();
