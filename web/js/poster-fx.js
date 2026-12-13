/* Hiasan tema poster (1.13.0): Gold Premium, Neon, Flash Sale, Natal, Imlek, Ramadhan/Idul Fitri.
 * Semua hiasan digambar dengan SVG di koordinat poster 1080 x 1440, jadi posisi logo, judul, kartu, harga & footer
 * tetap sama dengan poster standar. Warna SVG ditulis langsung (tanpa CSS) supaya ikut terbawa saat ekspor PNG.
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

  // ---------- potongan gambar yang dipakai ulang ----------
  const flake = (c, w) => S('0 0 40 40', `<g stroke="${c}" stroke-width="${w || 2.6}" stroke-linecap="round" fill="none">
    <path d="M20 3v34M5.3 11.5l29.4 17M5.3 28.5l29.4-17"/>
    <path d="M20 9l-4-4M20 9l4-4M20 31l-4 4M20 31l4 4M10 14l-5.5-.5M10 14l-1.6-5.3M30 26l5.5.5M30 26l1.6 5.3M10 26l-5.5.5M10 26l-1.6 5.3M30 14l5.5-.5M30 14l1.6-5.3"/></g>`);
  const cloud = (c, d) => S('0 0 150 60', `<path d="M14 50c-10 0-12-14-2-16 0-10 12-14 18-8 4-12 22-14 28-2 6-8 20-6 22 4 8-4 18 2 16 10 10 0 12 12 2 12z" fill="${c}"/>
    <path d="M34 40c4-6 12-6 14 0M70 34c4-6 12-6 14 0" fill="none" stroke="${d}" stroke-width="3" stroke-linecap="round"/>`);
  const lantern = (id, body, top) => `<defs><radialGradient id="${id}" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${body}"/></radialGradient></defs>`;

  // ======================= GOLD PREMIUM =======================
  const goldPodium = S('0 0 590 96', `<defs>
      <radialGradient id="gpG" cx=".5" cy=".45" r=".5"><stop offset="0" stop-color="#F7DC8A" stop-opacity=".55"/><stop offset="1" stop-color="#F7DC8A" stop-opacity="0"/></radialGradient>
      <linearGradient id="gpS" x1="0" x2="1"><stop offset="0" stop-color="#6B4E0A"/><stop offset=".5" stop-color="#FBE7A1"/><stop offset="1" stop-color="#6B4E0A"/></linearGradient></defs>
    <ellipse cx="295" cy="44" rx="292" ry="44" fill="url(#gpG)"/>
    <path d="M40 42v28c0 13 114 24 255 24s255-11 255-24V42z" fill="#15120A"/>
    <path d="M40 70c0 13 114 24 255 24s255-11 255-24" fill="none" stroke="url(#gpS)" stroke-width="3"/>
    <ellipse cx="295" cy="42" rx="255" ry="24" fill="#1F1A0E" stroke="url(#gpS)" stroke-width="5"/>`, 'none');
  const goldSpark = S('0 0 1080 1440', `<defs><radialGradient id="gsG"><stop offset="0" stop-color="#F7DC8A" stop-opacity=".22"/><stop offset="1" stop-color="#F7DC8A" stop-opacity="0"/></radialGradient></defs>
    <ellipse cx="540" cy="700" rx="560" ry="420" fill="url(#gsG)"/>
    <g fill="#F7DC8A"><circle cx="300" cy="330" r="3"/><circle cx="820" cy="300" r="2.5"/><circle cx="990" cy="560" r="3"/><circle cx="70" cy="760" r="2.5"/><circle cx="1010" cy="940" r="2"/><circle cx="40" cy="1180" r="3"/><circle cx="660" cy="1190" r="2"/></g>`, 'none');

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
  const neonPodium = S('0 0 590 96', `<defs><radialGradient id="npG" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#22D3EE" stop-opacity=".55"/><stop offset="1" stop-color="#22D3EE" stop-opacity="0"/></radialGradient></defs>
    <ellipse cx="295" cy="50" rx="292" ry="44" fill="url(#npG)"/>
    <path d="M44 44v24c0 13 112 24 251 24s251-11 251-24V44z" fill="#0B1240"/>
    <ellipse cx="295" cy="44" rx="251" ry="24" fill="#101A55" stroke="#22D3EE" stroke-width="5"/>
    <path d="M44 68c0 13 112 24 251 24s251-11 251-24" fill="none" stroke="#E879F9" stroke-width="3"/>`, 'none');

  // ======================= FLASH SALE =======================
  const flashSticker = `<div class="fx fs-stk" style="left:46px;top:336px;width:340px;height:150px">
      ${S('0 0 340 150', `<defs><linearGradient id="fsR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF3B3B"/><stop offset="1" stop-color="#B80012"/></linearGradient></defs>
        <path d="M6 30l18-14M2 56l22-6M10 4l14 16" stroke="#FACC15" stroke-width="6" stroke-linecap="round"/>
        <path d="M44 22h214l-26 104H18z" fill="url(#fsR)" stroke="#7A0010" stroke-width="3"/>
        <path d="M290 2l-48 70h30l-20 76 74-96h-34l26-50z" fill="#FACC15" stroke="#B45309" stroke-width="4" stroke-linejoin="round"/>`)}
      <div class="fs-t1">FLASH</div><div class="fs-t2">SALE</div></div>`;
  const flashBurst = S('0 0 70 70', `<path d="M60 8L40 30M66 34l-26 4M50 62L36 44" stroke="#E10600" stroke-width="7" stroke-linecap="round"/>`);

  // ======================= NATAL =======================
  const santaHat = S('0 0 160 130', `<path d="M24 98C28 50 64 14 108 12c26-1 42 16 40 44-6-14-20-20-34-16 10 22 6 44-8 62z" fill="#DC2626"/>
    <path d="M108 12c-20 4-38 22-46 48" fill="none" stroke="#B91C1C" stroke-width="4" opacity=".6"/>
    <path d="M12 92c38-14 76-14 108 4 4 2 5 6 3 10l-6 14c-2 4-6 5-10 3-28-14-58-14-88-2-4 2-8 0-9-4l-3-12c-1-6 0-11 5-13z" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2.5"/>
    <circle cx="146" cy="66" r="15" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2.5"/>`);
  const pineCorner = S('0 0 220 190', `<g stroke="#166534" stroke-width="5" stroke-linecap="round">
      <path d="M220 20C170 40 120 40 60 30" /><path d="M210 90C170 80 130 90 100 120"/>
      ${Array.from({ length: 12 }, (_, i) => { const x = 70 + i * 12; return `<path d="M${x} ${32 + (i % 3)}l-10 -16M${x} ${32 + (i % 3)}l-8 16"/>`; }).join('')}
      ${Array.from({ length: 8 }, (_, i) => { const x = 110 + i * 12; return `<path d="M${x} ${112 - i * 3}l-6 -16M${x} ${112 - i * 3}l-12 10"/>`; }).join('')}</g>
    <g stroke="#22C55E" stroke-width="3" stroke-linecap="round">${Array.from({ length: 10 }, (_, i) => `<path d="M${80 + i * 13} 36l-9 12"/>`).join('')}</g>
    <circle cx="96" cy="58" r="12" fill="#DC2626"/><circle cx="92" cy="54" r="3" fill="#fff" opacity=".7"/>
    <circle cx="150" cy="60" r="10" fill="#DC2626"/><circle cx="182" cy="128" r="11" fill="#DC2626"/><circle cx="128" cy="140" r="8" fill="#F5C542"/>`);
  const snowCap = (w) => S(`0 0 ${w} 70`, `<path d="M8 56C8 30 24 20 54 20c40-14 70 4 110-4 50-10 80 8 130-2 50-10 90 6 140-4 52-10 90 8 140 0 50-8 92 6 142-2 46-8 80 6 120 0 26-2 44 10 44 40 0 6-2 10-4 12h-6c-2 6-6 12-10 12-3 0-6-8-8-14H${w - 80}c-3 10-7 22-11 22s-7-12-10-22H${Math.round(w * 0.62)}c-3 8-6 16-9 16s-6-8-8-16H${Math.round(w * 0.35)}c-3 12-7 24-11 24s-8-14-11-24H120c-3 8-6 14-9 14s-6-6-8-14H26c-3 6-6 10-9 10s-5-4-7-10z" fill="#FFFFFF" stroke="#BFDBFE" stroke-width="3" stroke-linejoin="round"/>
    <path d="M30 30c40-10 80 4 120-2M380 26c50-8 90 6 140 0M760 26c50-8 90 4 140-2" fill="none" stroke="#DBEAFE" stroke-width="5" stroke-linecap="round"/>`, 'none');
  const snowman = S('0 0 240 210', `<path d="M10 200c0-24 20-40 50-40 20-30 60-34 82-12 30-10 72 6 82 36 4 8 2 16-4 16z" fill="#F8FAFC" stroke="#DBEAFE" stroke-width="3"/>
    <g stroke="#166534" stroke-width="5" stroke-linecap="round"><path d="M6 170l40-80M26 130l-16-6M32 118l18 4M18 146l-14-4M38 104l-12-10"/></g>
    <circle cx="80" cy="150" r="44" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="3"/>
    <circle cx="80" cy="84" r="32" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="3"/>
    <path d="M52 108c18 10 40 10 58-2l-2 14c-4 2-8 2-10 0l2 26-12 2-2-26c-12 2-24 0-34-4z" fill="#DC2626"/>
    <path d="M48 66c4-22 24-34 44-28 14 4 20 16 18 30-20-6-44-8-62-2z" fill="#DC2626"/><circle cx="96" cy="38" r="9" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2"/>
    <path d="M46 70c20-8 44-6 64 2" stroke="#F8FAFC" stroke-width="8" stroke-linecap="round"/>
    <circle cx="70" cy="84" r="3.5" fill="#1F2937"/><circle cx="90" cy="84" r="3.5" fill="#1F2937"/><path d="M80 92l16 4-16 3z" fill="#F97316"/>
    <circle cx="80" cy="140" r="4" fill="#1F2937"/><circle cx="80" cy="158" r="4" fill="#1F2937"/>
    <rect x="128" y="132" width="70" height="60" rx="4" fill="#DC2626"/><rect x="122" y="120" width="82" height="18" rx="4" fill="#B91C1C"/>
    <path d="M163 120v72M122 129h82" stroke="#F5C542" stroke-width="9"/>
    <path d="M163 120c-14-20-34-14-26 0M163 120c14-20 34-14 26 0" fill="none" stroke="#F5C542" stroke-width="7" stroke-linecap="round"/>`);
  const pineTree = (c) => S('0 0 100 170', `<path d="M50 4L22 46h14L12 82h16L2 124h96L72 82h16L64 46h14z" fill="${c}"/><path d="M50 4L34 28l16-6 16 6z" fill="#fff" opacity=".85"/><path d="M20 82l14-4 16 6 16-6 14 4M10 124l20-6 20 6 20-6 20 6" stroke="#fff" stroke-width="5" fill="none" opacity=".8"/><rect x="42" y="124" width="16" height="40" fill="#1E3A8A"/>`, 'none');
  const snowDrift = S('0 0 1080 60', `<path d="M0 30c90-26 180 10 270-4s170-18 270 0 180 12 270-2 170-16 270 4v32H0z" fill="#EFF6FF"/>`, 'none');

  // ======================= IMLEK =======================
  const blossomBranch = (flip) => S('0 0 270 120', `<g${flip ? ' transform="translate(270 0) scale(-1 1)"' : ''}>
    <path d="M0 110C60 96 110 70 150 40M90 80c20-26 26-48 22-66M150 40c30-6 60-4 110-24" fill="none" stroke="#5B2B12" stroke-width="6" stroke-linecap="round"/>
    ${[[40, 96], [88, 74], [112, 20], [150, 42], [196, 30], [240, 16], [120, 58], [70, 92]].map(([x, y], i) => `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map((r) => `<ellipse cx="0" cy="-8" rx="6" ry="8" fill="${i % 2 ? '#EF4444' : '#DC2626'}" transform="rotate(${r})"/>`).join('')}<circle r="3.5" fill="#FDE68A"/></g>`).join('')}</g>`);
  const lanterns = S('0 0 250 270', `${lantern('ilA', '#B91C1C', '#F87171')}
    <path d="M82 0v30M196 0v54" stroke="#A67C00" stroke-width="3"/>
    <g><rect x="64" y="28" width="36" height="10" rx="3" fill="#D4A017"/><ellipse cx="82" cy="84" rx="58" ry="48" fill="url(#ilA)"/>
      <path d="M82 38v92M52 42c-16 26-16 58 0 84M112 42c16 26 16 58 0 84" stroke="#FCD34D" stroke-width="2.5" fill="none"/>
      <rect x="64" y="128" width="36" height="10" rx="3" fill="#D4A017"/><path d="M74 138h16l-2 50-6 8-6-8z" fill="#F5C542"/><path d="M82 148v50" stroke="#DC2626" stroke-width="3"/></g>
    <g><rect x="176" y="52" width="40" height="11" rx="3" fill="#D4A017"/><ellipse cx="196" cy="118" rx="62" ry="56" fill="url(#ilA)"/>
      <path d="M196 62v112M164 68c-18 30-18 68 0 100M228 68c18 30 18 68 0 100" stroke="#FCD34D" stroke-width="2.5" fill="none"/>
      <rect x="176" y="172" width="40" height="11" rx="3" fill="#D4A017"/><path d="M186 183h20l-3 60-7 10-7-10z" fill="#F5C542"/><path d="M196 194v66" stroke="#DC2626" stroke-width="3"/></g>`);
  const fret = (flip) => S('0 0 80 64', `<g${flip ? ' transform="translate(80 0) scale(-1 1)"' : ''} fill="none" stroke="#DC2626" stroke-width="5"><path d="M4 60V4h70M16 60V16h44v30H30V28h18"/></g>`);
  const priceFret = (flip) => S('0 0 90 120', `<g${flip ? ' transform="translate(90 0) scale(-1 1)"' : ''} fill="none" stroke="#F5C542" stroke-width="6"><path d="M10 10h66M10 10v100h66M22 22h40v32H36V36h14M22 98h40V66H36v18h14"/></g>`);
  const waves = (c1, c2, w, h) => {
    let p = '';
    for (let row = 0; row < 4; row++) for (let i = -1; i < w / 40 + 1; i++) {
      const x = i * 40 + (row % 2 ? 20 : 0), y = h - row * 16;
      p += `<g transform="translate(${x} ${y})"><circle r="20" fill="${c1}"/><circle r="14" fill="none" stroke="${c2}" stroke-width="2.5"/><circle r="8" fill="none" stroke="${c2}" stroke-width="2.5"/></g>`;
    }
    return S(`0 0 ${w} ${h}`, p, 'none');
  };
  const luckyItems = S('0 0 240 150', `<path d="M70 14h56c6 0 10 4 10 10v100H60V24c0-6 4-10 10-10z" fill="#DC2626" stroke="#991B1B" stroke-width="3"/>
    <path d="M60 30l38 26 38-26" fill="none" stroke="#F5C542" stroke-width="4"/><circle cx="98" cy="84" r="20" fill="#F5C542"/><circle cx="98" cy="84" r="13" fill="none" stroke="#B91C1C" stroke-width="3"/>
    <g fill="#F5C542" stroke="#A67C00" stroke-width="3"><path d="M120 116c0-14 20-14 30-6 10-8 30-8 30 6 6 0 10 4 10 10 0 10-20 14-50 14s-50-4-50-14c0-6 4-10 10-10z"/><ellipse cx="150" cy="110" rx="14" ry="10"/>
    <path d="M10 126c0-10 14-10 22-4 8-6 22-6 22 4 4 0 8 3 8 8 0 8-14 10-38 10S0 142 0 134c0-5 4-8 10-8z"/></g>`);
  const blossomSide = S('0 0 160 150', `<path d="M150 150C120 110 90 80 40 60M100 106c-24-6-40-24-46-46" fill="none" stroke="#5B2B12" stroke-width="5" stroke-linecap="round"/>
    ${[[40, 58], [56, 44], [80, 78], [108, 100], [130, 126], [60, 96]].map(([x, y]) => `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map((r) => `<ellipse cx="0" cy="-7" rx="5.5" ry="7" fill="#EF4444" transform="rotate(${r})"/>`).join('')}<circle r="3" fill="#FDE68A"/></g>`).join('')}`);

  // ======================= RAMADHAN / IDUL FITRI =======================
  const hangLantern = (h) => S(`0 0 60 ${h}`, `<path d="M30 0v${h - 120}" stroke="#A67C00" stroke-width="2.5"/>
    <g transform="translate(0 ${h - 124})"><path d="M18 8h24l-4 10H22z" fill="#B8860B"/><path d="M30 0l6 8H24z" fill="#D4A017"/>
    <path d="M16 18h28l8 22-6 42H14L8 40z" fill="#F5C542" stroke="#A67C00" stroke-width="2.5"/><path d="M22 26h16l5 16-4 32H21l-4-32z" fill="#FFF3C4"/>
    <path d="M30 26v48" stroke="#E0A800" stroke-width="2"/><path d="M14 82h32l-6 14H20z" fill="#B8860B"/><path d="M30 96v24" stroke="#A67C00" stroke-width="2"/><circle cx="30" cy="121" r="3" fill="#D4A017"/></g>`, 'none');
  const ketupat = S('0 0 110 210', `<path d="M60 0c-4 30-24 40-40 60" fill="none" stroke="#15803D" stroke-width="5"/>
    <g transform="translate(46 110) rotate(45)"><rect x="-42" y="-42" width="84" height="84" fill="#84CC16" stroke="#166534" stroke-width="4"/>
    <path d="M-42 -14h84M-42 14h84M-14 -42v84M14 -42v84" stroke="#166534" stroke-width="4"/><path d="M-42 -42L42 42" stroke="#BEF264" stroke-width="3" opacity=".6"/></g>
    <path d="M60 170c10 14 12 26 4 40M40 176c-6 12-4 24 4 34" fill="none" stroke="#65A30D" stroke-width="7" stroke-linecap="round"/>`);
  const mosque = (c) => S('0 0 240 115', `<g fill="${c}"><path d="M70 115V66c0-30 26-50 50-58 24 8 50 28 50 58v49z"/><path d="M118 4h4v8h-4z"/><circle cx="120" cy="3" r="3"/>
    <rect x="20" y="40" width="14" height="75"/><path d="M18 40l9-18 9 18z"/><rect x="206" y="40" width="14" height="75"/><path d="M204 40l9-18 9 18z"/>
    <path d="M36 115V84c0-12 10-20 20-22 10 2 20 10 20 22v31zM164 115V84c0-12 10-20 20-22 10 2 20 10 20 22v31z"/><rect x="0" y="100" width="240" height="15"/></g>
    <g fill="#fff" opacity=".85"><path d="M110 115V92c0-6 4-10 10-10s10 4 10 10v23z"/><rect x="88" y="86" width="8" height="14" rx="4"/><rect x="144" y="86" width="8" height="14" rx="4"/></g>
    <path d="M150 20a14 14 0 1 0 12 22 11 11 0 1 1-12-22z" fill="${c}"/>`);
  const mosqueFaint = S('0 0 330 110', `<g fill="#BBF7D0" opacity=".75"><path d="M120 110V70c0-26 22-42 42-50 20 8 42 24 42 50v40z"/><rect x="88" y="44" width="10" height="66"/><path d="M86 44l7-16 7 16z"/><rect x="226" y="44" width="10" height="66"/><path d="M224 44l7-16 7 16z"/>
    <path d="M10 110V86c0-14 12-22 24-24 12 2 24 10 24 24v24zM260 110V86c0-14 12-22 24-24 12 2 24 10 24 24v24z"/><rect x="0" y="100" width="330" height="10"/></g>
    <path d="M178 12a12 12 0 1 0 10 18 9 9 0 1 1-10-18z" fill="#BBF7D0"/>`);
  const islamicCorner = (flip) => S('0 0 150 140', `<g${flip ? ' transform="translate(150 0) scale(-1 1)"' : ''}><path d="M0 140V40C40 40 70 70 70 110v30z" fill="#15803D"/><path d="M0 140V70c22 0 40 18 40 40v30z" fill="#22C55E"/>
    <path d="M0 40C40 40 70 70 70 110" fill="none" stroke="#F5C542" stroke-width="4"/><g fill="#166534" opacity=".55"><circle cx="20" cy="120" r="6"/><circle cx="40" cy="96" r="5"/></g></g>`, 'none');

  window.POSTER_FX = {
    gold: {
      under: at('left:0;top:0;width:1080px;height:100%', goldSpark),
      photo: at('left:0;right:0;bottom:0;height:96px', goldPodium),
      sw: { dots: { '#0A2472': '#E8C766' }, plane: { '#0A2472': '#E8C766', '#3A8DFF': '#F2D27A', '#1565C0': '#B8902A', '#62B0FF': '#FBE7A1' },
        feat: { '#D90429': '#C9A227', '#0A2472': '#C9A227' }, tiktok: { 'fill="#000"': 'fill="#000" stroke="#E8C766" stroke-width="2.5"' } },
    },
    neon: {
      under: at('left:0;top:0;width:1080px;height:100%', neonBg),
      card: at('left:36px;top:356px;width:1008px;height:116px', neonTitle) + at('left:60px;top:466px;width:590px;height:104px', neonCap) + at('left:40px;top:968px;width:1000px;height:140px', neonPrice),
      photo: at('left:0;right:0;bottom:0;height:96px', neonPodium),
      noPlane: true,
      sw: { dots: { '#0A2472': '#67E8F9' }, feat: { '#D90429': '#9333EA', '#0A2472': '#9333EA' }, tiktok: { 'fill="#000"': 'fill="#000" stroke="#67E8F9" stroke-width="2.5"' } },
    },
    flashsale: {
      cardOver: flashSticker + at('left:196px;top:730px;width:70px;height:70px', flashBurst),
    },
    natal: {
      under: at('left:870px;top:-10px;width:220px;height:190px', pineCorner)
        + at('left:220px;top:268px;width:40px;height:40px', flake('#F97316')) + at('left:826px;top:292px;width:38px;height:38px', flake('#3B82F6'))
        + `<div class="fx fx-b" style="left:0;bottom:0;width:1080px;height:60px">${snowDrift}</div>`
        + `<div class="fx fx-b" style="left:-8px;bottom:0;width:80px;height:150px">${pineTree('#1E40AF')}</div>`
        + `<div class="fx fx-b" style="right:-6px;bottom:0;width:80px;height:150px">${pineTree('#1E40AF')}</div>`,
      over: at('left:982px;top:-8px;width:112px;height:92px', santaHat),
      cardOver: at('left:24px;top:326px;width:1032px;height:56px', snowCap(1032)) + at('left:24px;top:958px;width:1032px;height:44px', snowCap(1032))
        + at('left:104px;top:1014px;width:54px;height:54px', flake('#FFFFFF', 3)) + at('left:922px;top:1014px;width:54px;height:54px', flake('#FFFFFF', 3))
        + at('left:1000px;top:478px;width:36px;height:36px', flake('#3B82F6'))
        + at('left:40px;top:808px;width:180px;height:158px', snowman),
    },
    imlek: {
      under: at('left:0;top:196px;width:270px;height:120px', blossomBranch()) + at('left:110px;top:282px;width:150px;height:60px', cloud('#F5C542', '#B8860B'))
        + at('left:760px;top:302px;width:110px;height:44px', cloud('#F5C542', '#B8860B'))
        + `<div class="fx fx-b" style="left:-10px;bottom:-6px;width:280px;height:80px">${waves('#DC2626', '#FCA5A5', 280, 80)}</div>`
        + `<div class="fx fx-b" style="right:-10px;bottom:-6px;width:280px;height:80px">${waves('#DC2626', '#FCA5A5', 280, 80)}</div>`
        + `<div class="fx fx-b" style="left:760px;bottom:16px;width:120px;height:48px">${cloud('#F5C542', '#B8860B')}</div>`
        + at('left:880px;top:168px;width:170px;height:184px', lanterns),
      photo: at('left:0;right:0;bottom:0;height:70px', waves('#DC2626', '#FCA5A5', 590, 70)),
      noDots: true,
      noPlane: true,
      cardOver: at('left:50px;top:368px;width:80px;height:64px', fret()) + at('left:30px;top:600px;width:120px;height:112px', blossomSide)
        + at('left:40px;top:852px;width:180px;height:112px', luckyItems)
        + at('left:46px;top:984px;width:90px;height:120px', priceFret()) + at('left:944px;top:984px;width:90px;height:120px', priceFret(true)),
    },
    ramadhan: {
      under: at('left:0;top:186px;width:110px;height:210px', ketupat) + at('left:118px;top:214px;width:330px;height:110px', mosqueFaint)
        + at('left:814px;top:218px;width:240px;height:115px', mosque('#15803D'))
        + `<div class="fx fx-b" style="left:0;bottom:0;width:150px;height:140px">${islamicCorner()}</div>`
        + `<div class="fx fx-b" style="right:0;bottom:0;width:150px;height:140px">${islamicCorner(true)}</div>`
        + at('left:4px;top:0;width:46px;height:230px', hangLantern(230)) + at('left:1030px;top:0;width:46px;height:300px', hangLantern(300)),
      noPlane: true,
    },
  };
  window.POSTER_FX.lebaran = window.POSTER_FX.ramadhan;
})();
