/* Hiasan tema poster (1.13.0): Gold Premium, Neon, Flash Sale, Natal, Imlek, Ramadhan/Idul Fitri.
 * Ornamen tema berupa gambar PNG transparan di web/img (dibuat Aldi di ChatGPT), ditempel di koordinat poster
 * 1080 x 1440, jadi posisi logo, judul, kartu, harga & footer tetap sama dengan poster standar.
 * Yang masih SVG hanya latar & bingkai (cahaya Gold, garis & bingkai Neon).
 *   under : di belakang semua isi (semua jenis poster)
 *   over  : di atas semua isi (semua jenis poster)
 *   card  : di belakang kartu poster satuan
 *   cardOver : di atas kartu poster satuan
 *   photo : di dalam kotak foto, di belakang foto laptop (menempel ke bawah)
 *   sw    : ganti warna ikon bawaan (titik, pesawat, ikon keunggulan, kotak TikTok)
 */
(function () {
  const at = (pos, svg) => `<div class="fx" style="${pos}">${svg}</div>`;
  const S = (vb, body, ar) => `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg"${ar ? ` preserveAspectRatio="${ar}"` : ''}>${body}</svg>`;

  // ---------- ornamen gambar (PNG transparan, dibuat Aldi di ChatGPT) ----------
  // rasio lebar/tinggi tiap gambar, supaya tinggi kotak pas dengan lebar yang dipakai (html2canvas tidak kenal object-fit)
  const AR = { 'gold-podium': 2.542, 'gold-sparkle': 1.016, 'neon-podium': 2.49, 'natal-topi': 1.327, 'natal-pinus': 1.005,
    'natal-snowman': 0.763, 'natal-salju': 3.323, 'imlek-lampion': 0.614, 'imlek-plum': 1.92, 'imlek-angpao': 1.081,
    'ramadhan-lentera': 0.569, 'ramadhan-masjid': 1.486, 'ramadhan-pojok-kiri': 0.723, 'ramadhan-pojok-kanan': 0.725, 'lebaran-ketupat': 0.652 };
  /** ornamen gambar: pos = posisi CSS (left/top/right/bottom), w = lebar px; tinggi dihitung dari rasio */
  const SRC = (n) => (window.POSTER_IMG && window.POSTER_IMG[n]) || `img/${n}.png`;
  const img = (name, pos, w, extra) => `<div class="fx fx-img" style="${pos};width:${w}px;height:${Math.round(w / AR[name])}px${extra ? ';' + extra : ''}"><img src="${SRC(name)}" alt=""></div>`;
  /** podium di dasar kotak foto (lebar 590), di belakang foto laptop */
  const podium = (name) => img(name, 'left:115px;bottom:0', 360);

  // ======================= GOLD PREMIUM =======================
  const goldGlow = S('0 0 1080 1440', `<defs><radialGradient id="gsG"><stop offset="0" stop-color="#F7DC8A" stop-opacity=".22"/><stop offset="1" stop-color="#F7DC8A" stop-opacity="0"/></radialGradient></defs>
    <ellipse cx="540" cy="700" rx="560" ry="420" fill="url(#gsG)"/>`, 'none');

  // ======================= NEON =======================
  const neonBg = S('0 0 1080 1440', `<defs>
      <linearGradient id="nbA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22D3EE" stop-opacity=".0"/><stop offset=".5" stop-color="#22D3EE" stop-opacity=".55"/><stop offset="1" stop-color="#22D3EE" stop-opacity="0"/></linearGradient>
      <linearGradient id="nbB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E879F9" stop-opacity="0"/><stop offset=".5" stop-color="#E879F9" stop-opacity=".55"/><stop offset="1" stop-color="#E879F9" stop-opacity="0"/></linearGradient>
      <radialGradient id="nbC"><stop offset="0" stop-color="#7C3AED" stop-opacity=".35"/><stop offset="1" stop-color="#7C3AED" stop-opacity="0"/></radialGradient></defs>
    <ellipse cx="540" cy="760" rx="600" ry="520" fill="url(#nbC)"/>
    <g stroke-width="6" stroke-linecap="round"><path d="M-20 120L200 -40" stroke="url(#nbA)"/><path d="M-20 220L260 -10" stroke="url(#nbB)"/><path d="M-30 560L120 420" stroke="url(#nbA)"/>
    <path d="M880 -20L1100 160" stroke="url(#nbB)"/><path d="M950 -30L1100 90" stroke="url(#nbA)"/><path d="M1000 470L1100 380" stroke="url(#nbB)"/>
    <path d="M-20 1300L140 1180" stroke="url(#nbB)"/><path d="M940 1460L1100 1320" stroke="url(#nbA)"/><path d="M880 1460L1100 1260" stroke="url(#nbB)"/></g>
    <path d="M262 46V200" stroke="#E0E7FF" stroke-width="3" stroke-linecap="round" opacity=".8"/>`, 'none');
  const neonGrad = (id) => `<linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="#22D3EE"/><stop offset=".5" stop-color="#E879F9"/><stop offset="1" stop-color="#22D3EE"/></linearGradient>`;
  const neonTitle = S('0 0 1008 116', `<defs>${neonGrad('ntG')}</defs>
    <path d="M46 58L80 8h848l34 50-34 50H80z" fill="#0C0F33" fill-opacity=".92" stroke="url(#ntG)" stroke-width="5" stroke-linejoin="round"/>
    <path d="M34 18L6 58l28 40M974 18l28 40-28 40" fill="none" stroke="url(#ntG)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`, 'none');
  const neonCap = S('0 0 590 104', `<defs>${neonGrad('ncG')}</defs>
    <path d="M30 6h554l-26 92H4z" fill="#0C0F33" fill-opacity=".92" stroke="url(#ncG)" stroke-width="4" stroke-linejoin="round"/>`, 'none');
  const neonPrice = S('0 0 1000 140', `<defs><linearGradient id="npF" x1="0" x2="1"><stop offset="0" stop-color="#C026D3"/><stop offset=".5" stop-color="#7C3AED"/><stop offset="1" stop-color="#C026D3"/></linearGradient>${neonGrad('npS')}</defs>
    <path d="M64 70L110 8h780l46 62-46 62H110z" fill="url(#npF)" stroke="url(#npS)" stroke-width="5" stroke-linejoin="round"/>
    <path d="M48 22L14 70l34 48M952 22l34 48-34 48" fill="none" stroke="#F0ABFC" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`, 'none');

  // ======================= FLASH SALE =======================
  // stiker Flash Sale dari gambar (PNG transparan), bukan digambar pakai kode
  const flashSticker = `<div class="fx fs-stk" style="left:50px;top:362px;width:222px;height:139px"><img src="${SRC('flashsale-sticker')}" alt=""></div>`;

  window.POSTER_FX = {
    gold: {
      under: at('left:0;top:0;width:1080px;height:100%', goldGlow)
        + img('gold-sparkle', 'left:-28px;top:282px', 150) + img('gold-sparkle', 'left:958px;top:1086px', 124),
      photo: podium('gold-podium'),
      sw: { dots: { '#0A2472': '#E8C766' }, plane: { '#0A2472': '#E8C766', '#3A8DFF': '#F2D27A', '#1565C0': '#B8902A', '#62B0FF': '#FBE7A1' },
        feat: { '#D90429': '#C9A227', '#0A2472': '#C9A227' }, tiktok: { 'fill="#000"': 'fill="#000" stroke="#E8C766" stroke-width="2.5"' } },
    },
    neon: {
      under: at('left:0;top:0;width:1080px;height:100%', neonBg),
      card: at('left:36px;top:356px;width:1008px;height:116px', neonTitle) + at('left:60px;top:466px;width:590px;height:104px', neonCap) + at('left:40px;top:968px;width:1000px;height:140px', neonPrice),
      photo: podium('neon-podium'),
      noPlane: true,
      sw: { dots: { '#0A2472': '#67E8F9' }, feat: { '#D90429': '#9333EA', '#0A2472': '#9333EA' }, tiktok: { 'fill="#000"': 'fill="#000" stroke="#67E8F9" stroke-width="2.5"' } },
    },
    flashsale: {
      cardOver: flashSticker,
    },
    natal: {
      // ranting pinus dibalik jadi pojok kanan atas; salju menempel di bawah poster
      under: img('natal-pinus', 'left:782px;top:-14px', 300, 'transform:scaleX(-1)')
        + img('natal-salju', 'left:0;bottom:0', 1080),
      over: img('natal-topi', 'left:968px;top:-16px', 132),
      cardOver: img('natal-snowman', 'left:42px;top:808px', 130),
      noPlane: true,
    },
    imlek: {
      under: img('imlek-plum', 'left:-12px;top:188px', 300) + img('imlek-lampion', 'left:912px;top:178px', 108),
      cardOver: img('imlek-angpao', 'left:42px;top:852px', 130),
      noDots: true,
      noPlane: true,
    },
    ramadhan: {
      under: img('ramadhan-lentera', 'left:8px;top:178px', 98) + img('ramadhan-masjid', 'left:822px;top:198px', 216),
      photo: img('ramadhan-pojok-kiri', 'left:0;top:0', 112) + img('ramadhan-pojok-kanan', 'right:0;top:0', 112),
      noPlane: true,
    },
  };
  // Idul Fitri: sama dengan Ramadhan, tapi ketupat menggantikan lentera
  window.POSTER_FX.lebaran = Object.assign({}, window.POSTER_FX.ramadhan, {
    under: img('lebaran-ketupat', 'left:4px;top:180px', 108) + img('ramadhan-masjid', 'left:822px;top:198px', 216),
  });
})();
