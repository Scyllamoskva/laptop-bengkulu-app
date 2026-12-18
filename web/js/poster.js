/* Generator poster katalog Laptop Bengkulu */
(function () {
  const I = window.ICONS;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // hiasan pojok bergaya ombak (1.13.0, mengikuti poster referensi Aldi): tutup kecil di sudut atas + ombak yang
  // turun miring dari tepi ke belakang kartu, dengan lapisan bayangan muda. Warna diganti per tema lewat decoSet().
  const DECO_TL0 = `<svg viewBox="0 0 160 460" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="dB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2E6BFF"/><stop offset="1" stop-color="#0A2FA8"/></linearGradient></defs>
    <path d="M0 0H62C54 20 32 36 0 44Z" fill="url(#dB)"/>
    <path d="M0 180C26 188 52 210 68 238C80 260 86 280 102 294C118 308 140 314 156 334L160 460H0Z" fill="#2E6BFF" opacity=".25"/>
    <path d="M0 196C22 206 44 226 58 252C68 272 74 290 90 306C104 320 124 324 138 342C148 356 152 372 150 392L150 460H0Z" fill="url(#dB)"/>
  </svg>`;
  const DECO_TR0 = `<svg viewBox="0 0 160 440" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="dR" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF2A2A"/><stop offset="1" stop-color="#B80012"/></linearGradient></defs>
    <path d="M50 0H160V56C120 52 80 34 50 0Z" fill="url(#dR)"/>
    <path d="M160 198C140 210 124 232 114 252C106 270 96 280 82 288C62 300 46 314 38 334C30 352 26 370 24 396L24 440H160Z" fill="#FF2A2A" opacity=".25"/>
    <path d="M160 214C144 224 132 244 124 262C116 280 108 290 94 298C76 308 62 320 54 338C46 354 40 368 38 392L38 440H160Z" fill="url(#dR)"/>
  </svg>`;
  const DECO_BL0 = `<svg viewBox="0 0 120 120" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><path d="M0 22C34 20 60 38 72 64C84 90 100 106 120 120H0Z" fill="#1E4FE0" opacity=".22"/><path d="M0 34C28 32 50 48 60 70C70 94 84 108 102 120H0Z" fill="#1E4FE0"/></svg>`;
  const DECO_BR0 = `<svg viewBox="0 0 120 120" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><path d="M120 18C86 18 62 38 52 64C42 90 24 106 0 120H120Z" fill="#D90429" opacity=".22"/><path d="M120 30C92 30 72 48 64 72C56 96 40 110 22 120H120Z" fill="#D90429"/></svg>`;
  const DOTS = (() => {
    let c = '';
    for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) c += `<circle cx="${12 + k * 24}" cy="${12 + r * 24}" r="5" fill="#0A2472"/>`;
    return `<svg viewBox="0 0 96 96" xmlns="http://www.w3.org/2000/svg">${c}</svg>`;
  })();
  const PLANE = `<svg viewBox="0 0 170 130" xmlns="http://www.w3.org/2000/svg">
    <path d="M14 126C6 108 14 92 32 94C50 96 58 84 62 72C66 60 78 54 98 52" fill="none" stroke="#0A2472" stroke-width="3" stroke-dasharray="8 7" stroke-linecap="round"/>
    <path d="M168 6L84 40l26 12z" fill="#3A8DFF"/><path d="M168 6l-58 46 12 32z" fill="#1565C0"/><path d="M168 6L110 52l44 18z" fill="#62B0FF"/>
  </svg>`;

  // ======================= PR 12: opsi tampilan (tema musiman, watermark, font, teks besar) =======================
  const TEMA = {
    standar: { nama: 'Standar (biru–merah)', a: ['#2E6BFF', '#0A2FA8'], b: ['#FF2A2A', '#B80012'], bl: '#1E4FE0', br: '#D90429' },
    gold: { nama: 'Gold Premium', a: ['#F7DC8A', '#9A7410'], b: ['#E8C766', '#7A5A06'], bl: '#C9A227', br: '#C9A227' },
    neon: { nama: 'Neon', a: ['#22D3EE', '#1D4ED8'], b: ['#E879F9', '#7E22CE'], bl: '#22D3EE', br: '#E879F9' },
    flashsale: { nama: 'Flash Sale', a: ['#2E6BFF', '#0A2FA8'], b: ['#FF2A2A', '#B80012'], bl: '#1E4FE0', br: '#D90429' },
    natal: { nama: 'Natal', a: ['#2E6BFF', '#0A2FA8'], b: ['#FF2A2A', '#B80012'], bl: '#1E4FE0', br: '#D90429' },
    imlek: { nama: 'Imlek', a: ['#2E6BFF', '#0A2FA8'], b: ['#FF2A2A', '#B80012'], bl: '#1E4FE0', br: '#D90429' },
    ramadhan: { nama: 'Ramadhan', a: ['#22C55E', '#15803D'], b: ['#16A34A', '#065F46'], bl: '#047857', br: '#C99A06', ribbon: 'BERKAH RAMADHAN, HARGA BERSAHABAT', script: 'Selamat Menunaikan <span class="red">Ibadah</span> Puasa', orn: 'bulan' },
    lebaran: { nama: 'Idul Fitri', a: ['#22C55E', '#15803D'], b: ['#16A34A', '#065F46'], bl: '#047857', br: '#C99A06', ribbon: 'PROMO SPESIAL IDUL FITRI', script: 'Mohon Maaf <span class="red">Lahir</span> &amp; Batin', orn: 'bulan' },
    merdeka: { nama: 'HUT Kemerdekaan RI', a: ['#FF2A2A', '#B80012'], b: ['#FF2A2A', '#B80012'], bl: '#D90429', br: '#D90429', ribbon: 'PROMO HUT KEMERDEKAAN RI', script: 'Merdeka <span class="red">Kerja</span> &amp; Belajar!', orn: 'bendera' },
    sekolah: { nama: 'Tahun Ajaran Baru', a: ['#38BDF8', '#0369A1'], b: ['#FB923C', '#C2410C'], bl: '#0284C7', br: '#EA580C', ribbon: 'PROMO TAHUN AJARAN BARU', script: 'Siap <span class="red">Sekolah</span> &amp; Kuliah!' },
    akhirtahun: { nama: 'Akhir Tahun', a: ['#8B5CF6', '#4C1D95'], b: ['#F5C542', '#A67C00'], bl: '#6D28D9', br: '#C99A06', ribbon: 'PROMO AKHIR TAHUN', script: 'Tahun Baru, <span class="red">Laptop</span> Baru!', orn: 'bintang' },
  };
  const OPT_DEF = { tema: 'standar', wm: false, font: 'condensed', teks: 'normal' };
  let OPT = Object.assign({}, OPT_DEF);
  function setOpt(o) { OPT = Object.assign({}, OPT_DEF, o || {}); if (!TEMA[OPT.tema]) OPT.tema = 'standar'; }
  const tema = () => TEMA[OPT.tema] || TEMA.standar;
  const recolor = (svg, from, to) => from.reduce((a, c, i) => a.split(c).join(to[i]), svg);
  /** hiasan tema (js/poster-fx.js): potongan SVG + ganti warna ikon bawaan (warna ditulis di SVG agar ikut ke PNG) */
  const fx = () => (window.POSTER_FX && window.POSTER_FX[OPT.tema]) || {};
  const swap = (svg, map) => (map ? Object.keys(map).reduce((a, k) => a.split(k).join(map[k]), svg) : svg);
  const sw = (k) => (fx().sw || {})[k];
  function decoSet() {
    const t = tema();
    return {
      tl: recolor(DECO_TL0, ['#2E6BFF', '#0A2FA8'], t.a), tr: recolor(DECO_TR0, ['#FF2A2A', '#B80012'], t.b),
      bl: recolor(DECO_BL0, ['#1E4FE0'], [t.bl]), br: recolor(DECO_BR0, ['#D90429'], [t.br]),
    };
  }
  const ORN = {
    bulan: `<svg viewBox="0 0 170 130" xmlns="http://www.w3.org/2000/svg"><path d="M112 8a56 56 0 1 0 42 96A46 46 0 1 1 112 8z" fill="#D4A017"/><path d="M58 20l6 14 15 1-12 9 4 15-13-8-13 8 4-15-12-9 15-1z" fill="#F5C542"/><path d="M30 70l4 9 10 1-8 6 3 10-9-6-9 6 3-10-8-6 10-1z" fill="#10B981"/></svg>`,
    bendera: `<svg viewBox="0 0 170 130" xmlns="http://www.w3.org/2000/svg"><rect x="34" y="6" width="6" height="122" rx="3" fill="#0A2472"/><path d="M40 10h110v40H40z" fill="#E10600"/><path d="M40 50h110v40H40z" fill="#fff" stroke="#C9D0E2" stroke-width="2"/></svg>`,
    bintang: `<svg viewBox="0 0 170 130" xmlns="http://www.w3.org/2000/svg"><path d="M120 6l9 22 24 2-18 15 6 23-21-12-21 12 6-23-18-15 24-2z" fill="#F5C542"/><path d="M50 50l6 13 14 1-11 9 4 14-13-8-13 8 4-14-11-9 14-1z" fill="#8B5CF6"/><circle cx="150" cy="100" r="8" fill="#F5C542"/><circle cx="24" cy="24" r="6" fill="#8B5CF6"/></svg>`,
  };
  /** kelas tampilan di elemen .poster (tema, font judul, teks besar) */
  function setCls(el, grid, extra) {
    el.className = 'poster' + (grid ? ' pg' : '') + (extra ? ' ' + extra : '') + ` tm-${OPT.tema} fj-${OPT.font} tk-${OPT.teks}`;
  }
  /** watermark toko (diagonal, transparan) di atas foto: mencegah foto dipakai toko lain */
  function wmHTML() {
    if (!OPT.wm) return '';
    const line = Array(4).fill('LAPTOP BENGKULU • 0853-6862-5619').join(' • ');
    return `<div class="p-wm"><div class="wm-in">${Array(9).fill(`<div>${line}</div>`).join('')}</div></div>`;
  }
  /** label hemat otomatis: 500000 → "500RB", 1250000 → "1,25JT" */
  function singkatRp(n) {
    n = Math.round(Number(n) || 0);
    if (n >= 1e6) return (Math.round(n / 1e4) / 100).toString().replace('.', ',') + 'JT';
    return Math.round(n / 1000) + 'RB';
  }
  /** panah harga lama → harga baru (hanya tampil di tema Flash Sale) */
  const PA = '<i class="pa"><svg viewBox="0 0 60 40" xmlns="http://www.w3.org/2000/svg"><path d="M4 14h30V4l24 16-24 16V26H4z" fill="#FACC15" stroke="#B45309" stroke-width="3" stroke-linejoin="round"/></svg></i>';
  const coretOf = (s) => (Number(s.hargaCoret) > Number(s.harga) ? Number(s.hargaCoret) : 0);
  function priceHTML(s) {
    const c = coretOf(s);
    return c ? `<span class="pc">RP. ${rupiah(c)}<i></i></span>${PA}<span>RP. ${rupiah(s.harga)}</span>` : `RP. ${rupiah(s.harga)}`;
  }
  /** stiker promo bulat di pojok foto (harga coret / label promo) */
  function promoHTML(s, small) {
    const c = coretOf(s);
    const lbl = String(s.promoLabel || '').trim() || (c ? 'HEMAT ' + singkatRp(c - Number(s.harga)) : '');
    if (!lbl || s.status === 'terjual') return '';
    const w = lbl.toUpperCase().split(/\s+/); const h = Math.ceil(w.length / 2);
    const sd = s.promoSampai ? new Date(s.promoSampai + 'T00:00:00') : null;
    const sdTx = sd && !isNaN(sd) ? 's/d ' + sd.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) : '';
    return `<div class="p-promo${small ? ' sm' : ''}"><div class="pr-in"><b>${esc(w.slice(0, h).join(' '))}</b><b class="big">${esc(w.slice(h).join(' '))}</b>${sdTx ? `<small>${esc(sdTx)}</small>` : ''}</div></div>`;
  }

  /** badge hemat horizontal di dekat harga (dipakai tema tertentu, mis. Flash Sale) */
  function hematHTML(s) {
    const c = coretOf(s);
    const lbl = String(s.promoLabel || '').trim() || (c ? 'HEMAT ' + singkatRp(c - Number(s.harga)) : '');
    if (!lbl || s.status === 'terjual') return '';
    return `<div class="p-hemat">${esc(lbl.toUpperCase())}</div>`;
  }

  function rupiah(n) {
    const v = Math.round(Number(n) || 0);
    return v.toLocaleString('id-ID').replace(/,/g, '.');
  }

  function badgeHTML(g, nonText) {
    if (g === 'non') {
      const t = (nonText || 'UNIT SIAP PAKAI').split(' ');
      const half = Math.ceil(t.length / 2);
      return `<div class="p-badge non"><div class="in"><div class="t1">${esc(t.slice(0, half).join(' '))}</div><div class="t2">${esc(t.slice(half).join(' '))}</div></div></div>`;
    }
    return `<div class="p-badge"><div class="in"><div class="t1">GARANSI</div><div class="t2">${g === '3' ? '3' : '1'} BULAN</div></div></div>`;
  }

  function garansiHTML(s) {
    if (s.garansi === 'non') {
      return `<div class="p-garansi non"><div class="g1"><span class="ln"></span><span>UNIT LULUS QC &amp; SIAP PAKAI</span><span class="ln"></span></div>
        <div class="g2">(Penjualan Non-Garansi / Cek Sepuasnya di Tempat)</div></div>`;
    }
    const bln = s.garansi === '3' ? '3' : '1';
    const part = (s.part || 'SSD, LCD, RAM, Baterai').trim();
    return `<div class="p-garansi"><div class="g1"><span class="ln"></span><span>GARANSI TOKO AMANAH :</span><span class="ln"></span></div>
      <div class="g2">Garansi Mesin dan Part (${esc(part)}): <span class="gb">${bln} Bulan</span></div></div>`;
  }

  function specsHTML(specs) {
    const list = (specs || []).filter((x) => (x.value || '').trim() || (x.label || '').trim());
    return list.map((x) => `<div class="p-spec"><div class="ic">${I.SPEC[x.icon] || I.SPEC.fitur}</div>
      <div class="txt">${x.label && x.label.trim() && OPT.teks !== 'besar' ? `<div class="lb">${esc(x.label)}</div>` : ''}<div class="vl">${esc(x.value)}</div></div></div>`).join('');
  }

  const planeHTML = () => (fx().noPlane ? '' : swap(ORN[tema().orn] || PLANE, sw('plane')));
  const SOLD = '<div class="sold-stamp"><div class="ss"><span>SOLD OUT</span></div></div>';
  /** o (opsional): { h1, h2, ribbon } untuk judul kepala selain "KOLEKSI LAPTOP BERKUALITAS" */
  function headerHTML(o) {
    o = o || {};
    const d = decoSet(), t = tema(), f = fx();
    return `      <div class="deco deco-tl">${d.tl}</div>
      <div class="deco deco-tr">${d.tr}</div>
      <div class="deco deco-bl">${d.bl}</div>
      <div class="deco deco-br">${d.br}</div>
      ${f.under || ''}

      <div class="p-logo">${I.LOGO_FULL}</div>
      ${f.noDots ? '' : `<div class="p-dots">${swap(DOTS, sw('dots'))}</div>`}

      <div class="p-head"><div class="tilt">
        <div class="h1">${o.h1 || 'KOLEKSI LAPTOP'}</div>
        <div class="h2">${o.h2 || 'BERKUALITAS'}</div>
        <div class="ribbon">${t.ribbon || o.ribbon || 'PERFORMA TERBAIK, HARGA BERSAHABAT'}</div>
        <div class="script">${t.script || o.script || 'Untuk Kerja, <span class="red">Belajar</span> &amp; Hiburan'}</div>
      </div></div>`;
  }
  function footerHTML(tanpaFeat) {
    const ft = (k) => swap(I.FEAT[k], sw('feat'));
    return `      ${tanpaFeat ? '' : `<div class="p-feat">
        <div class="it"><div class="fi">${ft('original')}</div><div class="ft"><b>PRODUK ORIGINAL</b><span>100% Original</span></div></div>
        <div class="it"><div class="fi">${ft('kualitas')}</div><div class="ft"><b>KUALITAS TERJAMIN</b><span>Produk Berkualitas<br>dan Tahan Lama</span></div></div>
        <div class="it"><div class="fi">${ft('harga')}</div><div class="ft"><b>HARGA TERBAIK</b><span>Bersaing &amp;<br>Bersahabat</span></div></div>
        <div class="it"><div class="fi">${ft('pelayanan')}</div><div class="ft"><b>PELAYANAN RAMAH</b><span>Siap Membantu<br>Kebutuhan Anda</span></div></div>
      </div>`}

      <div class="p-foot">
        <div class="p-contact">
          <div class="wa">${I.BRAND.wa}</div>
          <div class="ct">
            <div class="p-ttl"><span class="ln"></span>HUBUNGI KAMI<span class="ln"></span></div>
            <div class="num">0853-6862-5619</div>
            <div class="fast">FAST RESPON &amp; SIAP MELAYANI!</div>
          </div>
        </div>
        <div class="p-vsep"></div>
        <div class="p-social">
          <div class="p-ttl"><span class="ln"></span>IKUTI KAMI DI MEDIA SOSIAL<span class="ln"></span></div>
          <div class="row">
            <div class="so"><div class="bi">${swap(I.BRAND.tiktok, sw('tiktok'))}</div><span>laptop.bengkulu</span></div>
            <div class="so"><div class="bi">${I.BRAND.instagram}</div><span>laptop.bengkulu</span></div>
            <div class="so"><div class="bi">${I.BRAND.facebook}</div><span>Laptop Bengkulu</span></div>
          </div>
        </div>
      </div>
      ${fx().over || ''}`;
  }

  // ---------- kalimat jualan otomatis (bila deskripsi kosong) ----------
  // Tidak pernah ditulis balik ke database; deskripsi manual / dari JSON selalu diutamakan.
  const specText = (s, re, lre) => {
    const sp = (s.specs || []).find((x) => String(x.value || '').trim() && (re.test(x.icon || '') || lre.test(x.label || '')));
    return sp ? String(sp.value) : '';
  };
  function autoTagline(s) {
    const nama = String(s.nama || '').toUpperCase();
    if (!nama.trim()) return '';
    const bisnis = /THINKPAD|PROBOOK|ELITEBOOK|LATITUDE/.test(nama);
    const perf = /\bTUF\b|\bROG\b/.test(nama);
    const ramV = specText(s, /^ram$/, /^\s*ram|memori/i);
    const stV = specText(s, /^(ssd|hdd)$/, /penyimpanan|storage|ssd|hdd/i);
    const ramM = /(\d+)\s*GB/i.exec(ramV);
    const stM = /(\d+(?:[.,]\d+)?)\s*(GB|TB)/i.exec(stV);
    const stJenis = /hdd|hard/i.test(stV) && !/ssd|nvme/i.test(stV) ? 'HDD' : 'SSD';
    const kap = [ramM ? `RAM ${ramM[1]}GB` : '', stM ? `${stJenis} ${stM[1]}${stM[2].toUpperCase()}` : ''].filter(Boolean).join(' & ');
    const head = bisnis ? 'Laptop bisnis tangguh' : perf ? 'Laptop performa tinggi' : 'Laptop andal untuk harian';
    const tail = bisnis ? 'siap kerja!' : perf ? 'siap gaming & editing!' : 'lancar untuk belajar!';
    const out = kap ? `${head}, ${kap} ${tail}` : `${head}, ${tail}`;
    return out.split(/\s+/).slice(0, 12).join(' ');
  }
  /** deskripsi kapsul: manual bila ada (selain kata "second/2nd/bekas" saja), lalu kalimat AI per tipe laptop, terakhir kalimat otomatis */
  function captionOf(s) {
    const d = String(s.deskripsi || '').trim();
    if (d && !/^(\(?\s*(second|2nd|seken|bekas)\s*\)?[.!]?)$/i.test(d)) return d;
    const ai = window.TaglineAI && TaglineAI.get(s);
    return ai || autoTagline(s);
  }

  /** pita skor performa (opsional per unit): "PERFORMA 7/10 • Kerja & Multitasking" */
  function skorHTML(s) {
    const k = window.App && App.StokPlus ? App.StokPlus.skorPerforma(Object.assign({ kategori: 'laptop' }, s)) : null;
    if (!k) return '';
    const bars = Array.from({ length: 10 }, (_, i) => `<i class="${i < k.skor ? 'on' : ''}"></i>`).join('');
    return `<div class="p-skor"><div class="sk-t">⚡ PERFORMA <b>${k.skor}/10</b></div><div class="sk-bar">${bars}</div><div class="sk-c">${esc(k.cocok)}</div></div>`;
  }

  /** Membuat HTML poster ke dalam elemen el (ukuran 1080x1440). */
  function render(el, s, photoUrl) {
    setCls(el, false); el.style.height = '';
    const caption = captionOf(s);
    const hasCap = !!caption;
    const zoom = Math.max(0.5, Math.min(1.6, Number(s.zoom) || 1));
    const geser = Number(s.geserY) || 0;
    const photo = photoUrl
      ? `<div class="img" style="background-image:url('${photoUrl}');transform:translateY(${geser}px) scale(${zoom});"></div>`
      : `<div class="ph"><div>FOTO LAPTOP</div><div style="font-size:26px;font-weight:600">Pilih foto dari galeri / kamera</div></div>`;
    const kond = (s.kondisi || '').trim();
    const f = fx();

    el.innerHTML = `${headerHTML()}
      ${badgeHTML(s.garansi, s.nonText)}
      <div class="p-plane">${planeHTML()}</div>

      ${f.card || ''}
      <div class="p-card">
        <div class="p-title ${s.warnaJudul === 'maroon' ? 'maroon' : 'navy'}"><span class="tx">${esc(s.nama || 'NAMA LAPTOP')}${kond ? ` <span class="kond">${esc(kond)}</span>` : ''}</span></div>
        <div class="p-left">
          ${hasCap ? `<div class="p-capsule">${esc(caption)}</div>` : ''}
          <div class="p-photo ${hasCap ? '' : 'nocap'}">${f.photo || ''}${photo}${photoUrl ? wmHTML() : ''}${promoHTML(s)}${s.tampilSkor ? skorHTML(s) : ''}${s.status === 'terjual' ? SOLD : ''}</div>
        </div>
        <div class="p-specs">${specsHTML(s.specs)}</div>
        ${hematHTML(s)}
        <div class="p-price${coretOf(s) ? ' promo' : ''}">${priceHTML(s)}</div>
      </div>
      ${f.cardOver || ''}

      ${garansiHTML(s)}

      ${footerHTML()}`;
    fit(el);
  }

  /** Mengecilkan teks otomatis agar judul, kapsul, dan spesifikasi muat. */
  function fit(el) {
    const title = el.querySelector('.p-title');
    const tx = title.querySelector('.tx');
    let fs = 86;
    tx.style.fontSize = fs + 'px';
    // judul: maksimal 2 baris & harus muat lebar
    while (fs > 36 && (tx.offsetHeight > title.clientHeight || tx.scrollWidth > title.clientWidth)) {
      fs -= 2; tx.style.fontSize = fs + 'px';
    }
    // Jika judul satu baris tapi bisa lebih besar, biarkan (maks 86)

    const cap = el.querySelector('.p-capsule');
    const photo = el.querySelector('.p-photo');
    if (cap) {
      let cs = 30;
      cap.style.fontSize = cs + 'px';
      while (cs > 18 && cap.offsetHeight > 104) { cs -= 1; cap.style.fontSize = cs + 'px'; }
      photo.style.top = (cap.offsetHeight + 12) + 'px';
    }

    const box = el.querySelector('.p-specs');
    const rows = [...box.querySelectorAll('.p-spec')];
    if (!rows.length) return;
    const n = rows.length;
    const avail = box.clientHeight;
    // ukuran ikon berdasarkan jumlah baris
    const ic = Math.max(52, Math.min(92, Math.floor(avail / n) - 10));
    let lb = Math.min(32, Math.max(19, Math.round(ic * 0.36)));
    let vl = OPT.teks === 'besar' ? Math.min(40, lb + 8) : lb - 2;
    const apply = () => rows.forEach((r) => {
      const i = r.querySelector('.ic');
      i.style.width = i.style.height = ic + 'px';
      i.style.padding = Math.round(ic * 0.2) + 'px';
      r.querySelector('.txt').style.paddingLeft = Math.round(ic * 0.18) + 'px';
      const l = r.querySelector('.lb'); if (l) l.style.fontSize = lb + 'px';
      r.querySelector('.vl').style.fontSize = vl + 'px';
    });
    apply();
    const total = () => rows.reduce((a, r) => a + r.offsetHeight, 0);
    let guard = 0;
    while (total() > avail - n * 4 && vl > 15 && guard++ < 40) { lb -= 1; vl -= 1; apply(); }
  }

  /** Render poster ke canvas beresolusi tinggi. Mengembalikan dataURL PNG. */
  async function exportPNG(state, photoUrl, scale) {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const stage = document.getElementById('exportStage');
    stage.innerHTML = '<div class="poster" id="posterExport"></div>';
    const el = stage.firstChild;
    render(el, state, photoUrl);
    // tunggu gambar background termuat
    if (photoUrl) await new Promise((res) => { const im = new Image(); im.onload = im.onerror = res; im.src = photoUrl; });
    await new Promise((r) => setTimeout(r, 60));
    const canvas = await html2canvas(el, {
      scale: scale || 2, backgroundColor: '#ffffff', useCORS: true, logging: false,
      width: 1080, height: 1440, windowWidth: 1200, windowHeight: 1600, scrollX: 0, scrollY: 0,
    });
    stage.innerHTML = '';
    return canvas.toDataURL('image/png');
  }

  // ======================= MODE B: KATALOG GRID (2–9 unit, 2 kolom) =======================
  // Tiap kartu: bar atas (nomor bulat merah + judul di pita biru tua), tengah foto kiri + spek kanan, bawah pita harga merah.
  // Tinggi kanvas mengikuti jumlah baris (tidak dipaksa 9 kotak). Jumlah ganjil → kartu terakhir melebar penuh.
  const G = { top: 352, title: 70, card: 372, gap: 16, foot: 286 };
  function gridSpecs(it) {
    const sp = (it.specs || []).filter((x) => (x.value || '').trim());
    const pick = [];
    const take = (pred) => { const x = sp.find((y) => !pick.includes(y) && pred(y)); if (x && pick.length < 5) pick.push(x); };
    take((x) => x.icon === 'cpu' || /proses|cpu/i.test(x.label || ''));
    take((x) => x.icon === 'ram' || /^\s*ram/i.test(x.label || ''));
    take((x) => x.icon === 'ssd' || x.icon === 'hdd' || /penyimpanan|storage/i.test(x.label || ''));
    take((x) => x.icon === 'layar' || /layar|display/i.test(x.label || ''));
    take((x) => x.icon === 'os' || x.icon === 'keyboard' || /os|windows|sistem|keyboard/i.test(x.label || ''));
    take((x) => x.icon === 'gpu');
    sp.forEach((x) => { if (pick.length < 4 && !pick.includes(x)) pick.push(x); });
    return pick.slice(0, 5).map((x) => ({ icon: x.icon, value: String(x.value).length > 46 ? String(x.value).slice(0, 44) + '…' : String(x.value) }));
  }
  const gTag = (g) => (g === 'non' ? '<span class="gc-g non">NON GARANSI</span>' : `<span class="gc-g">GARANSI ${g === '3' ? 3 : 1} BLN</span>`);
  /** garansi seragam (1/3 bulan) → badge di header; selain itu null (badge per kartu) */
  function uniformGaransi(items) {
    const g = items.map((x) => (x.garansi === 'non' ? 'non' : x.garansi === '3' ? '3' : '1'));
    return g.length && g.every((x) => x === g[0]) && g[0] !== 'non' ? g[0] : null;
  }
  /** tinggi kanvas sasaran per ukuran gambar; 'asli' = 3:4 */
  const G_TARGET = { asli: 1440, '4:5': 1350, '1:1': 1080, '9:16': 1920 };
  /** tata letak katalog: selalu 2 kolom (2 unit = kiri-kanan); kartu dibesarkan sampai kanvas terisi */
  function gridLayout(n, rasio) {
    const target = G_TARGET[rasio] || G_TARGET.asli;
    const cols = 2;
    const rows = cols === 1 ? n : Math.max(1, Math.ceil(n / 2));
    const fixed = G.top + G.title + G.foot + (rows - 1) * G.gap;
    const min = G_TARGET[rasio] && rasio !== 'asli' ? 300 : 340;
    const max = 900;
    let card = Math.floor((target - fixed) / rows);
    card = Math.max(min, Math.min(max, card));
    const H = Math.max(target, fixed + rows * card);
    // kartu tinggi & sempit (2 kolom): foto di atas, spek di bawah
    const tall = cols === 2 && card >= 440;
    return { cols, rows, card, H, tall };
  }
  function gridHeight(n, rasio) { return gridLayout(n, rasio).H; }
  /** items: [{...stok, photo}] 2–9 unit; opts: {judul, rasio}. Mengembalikan tinggi kanvas (px). */
  function renderGrid(el, items, opts) {
    const n = items.length;
    const Ly = gridLayout(n, opts && opts.rasio);
    const { cols, rows, H } = Ly;
    const judul = (opts && opts.judul) || 'KATALOG LAPTOP READY STOK';
    const ug = uniformGaransi(items);
    setCls(el, true);
    el.style.height = H + 'px';
    const full = (i) => cols === 1 || (n % 2 === 1 && i === n - 1);
    el.innerHTML = `${headerHTML()}
      ${ug ? badgeHTML(ug) : '<div class="p-badge"><div class="in"><div class="t1">READY</div><div class="t2">STOK</div></div></div>'}
      <div class="p-plane">${planeHTML()}</div>
      <div class="g-wrap" style="top:${G.top}px;height:${H - G.top - G.foot + 6}px">
        <div class="g-title">${esc(judul)}</div>
        <div class="g-grid" style="grid-template-columns:repeat(${cols},1fr);grid-template-rows:repeat(${rows},${Ly.card}px);gap:${G.gap}px;">
          ${items.map((it, i) => `<div class="gc${full(i) ? ' full' : ''}${Ly.tall && !full(i) ? ' tall' : ''}"${full(i) && cols === 2 ? ' style="grid-column:1 / -1"' : ''}>
            <div class="gc-top"><div class="gc-no">${String(i + 1).padStart(2, '0')}</div><div class="gc-tt"><span class="tx">${esc(it.nama)}${it.kondisi ? ` <span class="kond">${esc(it.kondisi)}</span>` : ''}</span></div></div>
            <div class="gc-mid">
              <div class="gc-ph">${it.photo ? `<div class="img" style="background-image:url('${it.photo}')"></div>${wmHTML()}` : '<div class="g-ph">💻</div>'}${promoHTML(it, true)}${ug ? '' : gTag(it.garansi)}${it.status === 'terjual' ? SOLD : ''}</div>
              <div class="gc-sp">${gridSpecs(it).map((x) => `<div class="g-sp"><span class="gi">${I.SPEC[x.icon] || I.SPEC.fitur}</span><span class="gv">${esc(x.value)}</span></div>`).join('')}</div>
            </div>
            <div class="gc-pr${coretOf(it) ? ' promo' : ''}">${priceHTML(it)}</div>
          </div>`).join('')}
        </div>
      </div>
      <div class="g-note">${ug ? `Garansi Toko Amanah: Mesin &amp; Part ${ug} Bulan` : 'Garansi Toko Amanah sesuai keterangan tiap unit'} • Stok terbatas, tanyakan via WhatsApp</div>
      ${footerHTML()}`;
    fitGrid(el, Ly.card);
    return H;
  }
  function fitGrid(el, cardH) {
    // kartu lebih tinggi dari ukuran dasar → huruf ikut sedikit lebih besar
    const k = Math.max(1, Math.min(1.35, (cardH || G.card) / G.card));
    el.querySelectorAll('.gc').forEach((card) => {
      const tt = card.querySelector('.gc-tt'), tx = tt.querySelector('.tx');
      let fs = card.classList.contains('full') ? 36 : 30;
      const setT = () => { tx.style.fontSize = fs + 'px'; };
      setT();
      while (fs > 15 && (tx.offsetHeight > tt.clientHeight || tx.scrollWidth > tt.clientWidth)) { fs--; setT(); }
      const sp = card.querySelector('.gc-sp');
      const rowsEl = [...sp.querySelectorAll('.g-sp')];
      let ss = Math.round(((card.classList.contains('full') ? 24 : 21) + (OPT.teks === 'besar' ? 3 : 0)) * k);
      const apply = () => rowsEl.forEach((r) => {
        r.style.fontSize = ss + 'px';
        const i = r.querySelector('.gi'); i.style.width = i.style.height = Math.round(ss * 1.45) + 'px'; i.style.padding = Math.round(ss * 0.24) + 'px';
      });
      apply();
      while (ss > 13 && sp.scrollHeight > sp.clientHeight + 1) { ss--; apply(); }
      while (rowsEl.length > 3 && sp.scrollHeight > sp.clientHeight + 1) { rowsEl.pop().remove(); }
    });
  }
  async function exportGridPNG(items, opts, scale) {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const stage = document.getElementById('exportStage');
    stage.innerHTML = '<div class="poster"></div>';
    const el = stage.firstChild;
    const H = renderGrid(el, items, opts);
    stage.style.height = H + 'px';
    await Promise.all(items.filter((x) => x.photo).map((x) => new Promise((res) => { const im = new Image(); im.onload = im.onerror = res; im.src = x.photo; })));
    await new Promise((r) => setTimeout(r, 80));
    // seluruh kanvas (header + baris pertama s/d footer) dirender utuh dari y=0
    const canvas = await html2canvas(el, {
      scale: scale || 2, backgroundColor: '#ffffff', useCORS: true, logging: false,
      width: 1080, height: H, windowWidth: 1200, windowHeight: H + 200, scrollX: 0, scrollY: 0,
    });
    stage.innerHTML = ''; stage.style.height = '';
    return canvas.toDataURL('image/png');
  }

  // ======================= PR 12: POSTER BANDING 2 LAPTOP =======================
  // Kepala ringkas (tanpa baris keunggulan) supaya foto & tabel spek dapat ruang lebih besar.
  // Spek yang lebih unggul diberi tanda centang hijau.
  const BD_ROWS = [['prosesor', 'cpu', 'Prosesor'], ['grafis', 'gpu', 'Grafis'], ['ram', 'ram', 'RAM'], ['penyimpanan', 'ssd', 'Penyimpanan'], ['layar', 'layar', 'Layar']];
  const CK = '<span class="ck"><svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" width="100%" height="100%"><path d="M5.5 12.5l4.2 4.2L18.5 8" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
  /** nilai pembanding per baris spek (makin besar makin unggul); null = tidak bisa dibandingkan */
  function bdNilai(k, v) {
    const t = String(v || '').toLowerCase();
    if (!t || t === '–') return null;
    const n = (re) => { const m = re.exec(t); return m ? parseFloat(m[1].replace(',', '.')) : 0; };
    if (k === 'ram') return n(/(\d+)\s*gb/) || null;
    if (k === 'penyimpanan') {
      let gb = 0;
      t.replace(/(\d+(?:[.,]\d+)?)\s*(tb|gb)/g, (m, x, u) => { gb += parseFloat(x.replace(',', '.')) * (u === 'tb' ? 1024 : 1); return m; });
      if (!gb) return null;
      return (/ssd|nvme|m\.2|emmc/.test(t) ? 100000 : 0) + gb; // SSD selalu di atas HDD
    }
    if (k === 'layar') {
      const res = /4k|uhd|2160|oled/.test(t) ? 4 : /qhd|2k|1440|1600|retina/.test(t) ? 3 : /fhd|full\s*hd|1080|1920/.test(t) ? 2 : /\bhd\b|768|1366/.test(t) ? 1 : 0;
      const sc = res * 10 + (/ips|oled/.test(t) ? 1 : 0);
      return sc || null;
    }
    if (k === 'grafis') {
      const d = /rtx|gtx|radeon\s*rx|\bmx\s?\d{3}|quadro|arc\s*a\d/.test(t);
      return d ? 10 + n(/(\d+)\s*gb/) : 1;
    }
    if (k === 'prosesor') {
      const sk = window.App && App.StokPlus ? App.StokPlus.skorPerforma({ kategori: 'laptop', nama: '', specs: [{ icon: 'cpu', label: 'Prosesor', value: v }] }) : null;
      return sk ? sk.skor : null;
    }
    return null;
  }
  function renderBanding(el, items) {
    setCls(el, false, 'bd'); el.style.height = '';
    const sv = (it, k) => (window.App && App.specVal ? App.specVal(it, k) : '') || '–';
    const sk = items.map((it) => (window.App && App.StokPlus ? App.StokPlus.skorPerforma(Object.assign({ kategori: 'laptop' }, it)) : null));
    const col = (it, i) => `<div class="bd-col">
        <div class="bd-top"><div class="bd-no">${i ? 'B' : 'A'}</div><div class="bd-nm"><span class="tx">${esc(it.nama || 'LAPTOP')}${it.kondisi ? ` <span class="kond">${esc(it.kondisi)}</span>` : ''}</span></div></div>
        <div class="bd-ph">${it.photo ? `<div class="img" style="background-image:url('${it.photo}')"></div>${wmHTML()}` : '<div class="g-ph">💻</div>'}${promoHTML(it, true)}${gTag(it.garansi)}${it.status === 'terjual' ? SOLD : ''}</div>
        <div class="bd-pr${coretOf(it) ? ' promo' : ''}">${priceHTML(it)}</div>
      </div>`;
    const cell = (side, html, win) => `<div class="bd-v ${side}${win ? ' win' : ''}">${win ? CK : ''}<span class="vt">${html}</span></div>`;
    const rows = BD_ROWS.filter(([k]) => items.some((it) => sv(it, k) !== '–')).map(([k, ic, lb]) => {
      const a = sv(items[0], k), b = sv(items[1], k);
      const na = bdNilai(k, a), nb = bdNilai(k, b);
      const wa = na != null && nb != null && na > nb, wb = na != null && nb != null && nb > na;
      return `<div class="bd-row">${cell('l', esc(a), wa)}<div class="bd-k"><span class="gi">${I.SPEC[ic] || I.SPEC.fitur}</span><span>${lb}</span></div>${cell('r', esc(b), wb)}</div>`;
    });
    if (sk[0] || sk[1]) {
      const a = sk[0] ? sk[0].skor : 0, b = sk[1] ? sk[1].skor : 0;
      const v = (x, s) => (x ? `${x}/10` : '–') + (s ? `<small>${esc(s.cocok)}</small>` : '');
      rows.push(`<div class="bd-row sk">${cell('l', v(a, sk[0]), a > b)}<div class="bd-k"><span class="gi">${I.SPEC.fitur}</span><span>Performa</span></div>${cell('r', v(b, sk[1]), b > a)}</div>`);
    }
    el.innerHTML = `${headerHTML({ h1: 'BANDINGKAN', h2: 'SPESIFIKASI', ribbon: 'PILIH LAPTOP YANG PALING PAS' })}
      <div class="p-badge"><div class="in"><div class="t1">PILIH</div><div class="t2">YANG PAS</div></div></div>
      <div class="p-plane">${planeHTML()}</div>
      <div class="bd-wrap">
        <div class="bd-cols">${items.map(col).join('')}<div class="bd-vs">VS</div></div>
        <div class="bd-tbl">${rows.join('')}</div>
      </div>
      ${footerHTML()}`;
    // judul: kecilkan sampai muat
    el.querySelectorAll('.bd-nm').forEach((tt) => {
      const tx = tt.querySelector('.tx'); let fs = 36;
      tx.style.fontSize = fs + 'px';
      while (fs > 16 && (tx.offsetHeight > tt.clientHeight || tx.scrollWidth > tt.clientWidth)) { fs--; tx.style.fontSize = fs + 'px'; }
    });
    // isi tabel: mulai besar, kecilkan sampai SEMUA baris (termasuk Performa) muat
    const tbl = el.querySelector('.bd-tbl');
    let fs = OPT.teks === 'besar' ? 40 : 36;
    const apply = () => {
      tbl.querySelectorAll('.bd-row:not(.sk) .bd-v').forEach((v) => { v.style.fontSize = fs + 'px'; });
      tbl.querySelectorAll('.bd-row.sk .bd-v').forEach((v) => { v.style.fontSize = Math.round(fs * 1.2) + 'px'; });
    };
    apply();
    while (fs > 16 && tbl.scrollHeight > tbl.clientHeight + 1) { fs--; apply(); }
  }

  // ======================= PR 12: POSTER TESTIMONI =======================
  const STAR = '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 9.2l7.1-.6z" fill="#FFC300"/></svg>';
  function renderTesti(el, t, photoUrl, unitIt) {
    setCls(el, false, 'ts2'); el.style.height = '';
    const n = Math.max(1, Math.min(5, Number(t.bintang) || 5));
    const unitNm = String((unitIt && unitIt.nama) || t.unit || '').trim();
    const sp = unitIt ? gridSpecs(unitIt).slice(0, 4) : [];
    const fotoHTML = `<div class="ts2-ph">${photoUrl ? `<div class="img" style="background-image:url('${photoUrl}')"></div>${wmHTML()}` : '<div class="ph"><div>FOTO PELANGGAN</div><div style="font-size:26px;font-weight:600">dengan unit yang dibeli</div></div>'}</div>`;
    const cardHTML = `<div class="ts2-card">
              <div class="ts-q">“</div>
              <div class="ts-stars">${Array(n).fill(STAR).join('')}</div>
              ${unitIt ? '<div class="ts2-note">Pelanggan Puas, Kualitas Tetap Terjaga!</div>' : ''}
              <div class="ts-tx">${esc(t.teks || 'Laptopnya mulus, performa kencang, pelayanannya ramah. Recommended!')}</div>
              <div class="ts-nm">${esc(t.nama || 'Nama Pelanggan')}${t.kota ? ', ' + esc(t.kota) : ''}${unitNm && !unitIt ? `<span>membeli ${esc(unitNm)}</span>` : ''}</div>
            </div>`;
    const body = unitIt ? `<div class="ts2-wrap has-unit">
        <div class="ts2-top">
          ${fotoHTML}
          <div class="ts2-unit">
            <div class="ts2-uh"><div class="ts2-lbl">UNIT YANG DIBAWA PULANG</div><div class="ts2-un"><span class="tx">${esc(unitIt.nama)}${unitIt.kondisi ? ` <span class="kond">${esc(unitIt.kondisi)}</span>` : ''}</span></div></div>
            <div class="gc-ph">${unitIt.photo ? `<div class="img" style="background-image:url('${unitIt.photo}')"></div>${wmHTML()}` : '<div class="g-ph">💻</div>'}${gTag(unitIt.garansi)}<div class="ts2-laku">SUDAH LAKU</div></div>
            <div class="gc-sp">${sp.map((x) => `<div class="g-sp"><span class="gi">${I.SPEC[x.icon] || I.SPEC.fitur}</span><span class="gv">${esc(x.value)}</span></div>`).join('')}</div>
            <div class="gc-pr${coretOf(unitIt) ? ' promo' : ''}">${priceHTML(unitIt)}</div>
          </div>
        </div>
        ${cardHTML}
      </div>` : `<div class="ts2-wrap">
        <div class="ts2-top">
          ${fotoHTML}
          <div class="ts2-side">
            <div class="ts2-note">Pelanggan Puas, Kualitas Tetap Terjaga!</div>
            ${cardHTML}
          </div>
        </div>
      </div>`;
    el.innerHTML = `${headerHTML({ h1: 'TESTIMONI', h2: 'PELANGGAN', ribbon: 'TERIMA KASIH SUDAH PERCAYA KAMI!' })}
      <div class="p-badge"><div class="in"><div class="t1">TERIMA</div><div class="t2">KASIH</div></div></div>
      <div class="p-plane">${planeHTML()}</div>
      ${body}
      ${footerHTML()}`;
    const tx = el.querySelector('.ts-tx'), card = el.querySelector('.ts2-card');
    let fs = unitIt ? 32 : 44; tx.style.fontSize = fs + 'px';
    while (fs > 18 && card.scrollHeight > card.clientHeight + 1) { fs--; tx.style.fontSize = fs + 'px'; }
    const u = el.querySelector('.ts2-unit');
    if (u) {
      const tt = u.querySelector('.ts2-un'), ttx = tt.querySelector('.tx');
      // judul satu baris sebesar mungkin; nama yang sangat panjang boleh dua baris
      let f = 54; ttx.style.fontSize = f + 'px';
      while (f > 34 && ttx.scrollWidth > tt.clientWidth) { f--; ttx.style.fontSize = f + 'px'; }
      if (ttx.scrollWidth > tt.clientWidth) {
        ttx.style.whiteSpace = 'normal';
        while (f > 22 && ttx.offsetHeight > f * 1.04 * 2 + 2) { f--; ttx.style.fontSize = f + 'px'; }
      }
      const spEl = u.querySelector('.gc-sp');
      const rowsEl = [...spEl.querySelectorAll('.g-sp')];
      let ss = 22;
      const apply = () => rowsEl.forEach((r) => { r.style.fontSize = ss + 'px'; const i = r.querySelector('.gi'); i.style.width = i.style.height = Math.round(ss * 1.45) + 'px'; i.style.padding = Math.round(ss * 0.24) + 'px'; });
      apply();
      while (ss > 14 && spEl.scrollHeight > spEl.clientHeight + 1) { ss--; apply(); }
    }
  }

  /** render elemen poster 1080 x H apa pun ke PNG (dipakai banding & testimoni) */
  async function exportWith(fn, photos, scale) {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const stage = document.getElementById('exportStage');
    stage.innerHTML = '<div class="poster"></div>';
    const el = stage.firstChild;
    fn(el);
    await Promise.all((photos || []).filter(Boolean).map((u) => new Promise((res) => { const im = new Image(); im.onload = im.onerror = res; im.src = u; })));
    await new Promise((r) => setTimeout(r, 60));
    const H = el.offsetHeight || 1440;
    const canvas = await html2canvas(el, { scale: scale || 2, backgroundColor: '#ffffff', useCORS: true, logging: false, width: 1080, height: H, windowWidth: 1200, windowHeight: H + 160, scrollX: 0, scrollY: 0 });
    stage.innerHTML = '';
    return canvas.toDataURL('image/png');
  }
  const exportBandingPNG = (items, scale) => exportWith((el) => renderBanding(el, items), items.map((x) => x.photo), scale);
  const exportTestiPNG = (t, photo, scale, unitIt) => exportWith((el) => renderTesti(el, t, photo, unitIt), [photo, unitIt && unitIt.photo], scale);

  // ======================= POSTER JASA SERVIS (1.31.0) =======================
  // daftar layanan & harga diisi sendiri di aplikasi; harga kosong = tidak ditampilkan (tidak ada harga karangan)
  const SV_IKON = [
    [/windows|instal|install|software|aplikasi|\bos\b|virus|format/i, 'os'],
    [/lcd|layar|screen|led|display/i, 'layar'],
    [/keyboard|tombol|touchpad/i, 'keyboard'],
    [/baterai|battery|charger|cas\b|adaptor/i, 'baterai'],
    [/\bram\b|memori/i, 'ram'],
    [/ssd|hdd|hardisk|harddisk|upgrade|penyimpanan|data/i, 'ssd'],
    [/wifi|bluetooth|sinyal/i, 'wifi'],
    [/kamera|webcam/i, 'webcam'],
    [/\bhp\b|handphone|android|iphone|smartphone/i, 'touch'],
    [/port|usb|hdmi|jack|soket/i, 'port'],
    [/bersih|cleaning|pasta|kipas|fan|panas|mati|mainboard|motherboard|\bic\b|lemot/i, 'cpu'],
  ];
  const svIkon = (nama) => { const h = SV_IKON.find(([re]) => re.test(nama || '')); return h ? h[1] : 'fitur'; };
  /** "150000" / "150.000" → "Rp 150.000"; teks bebas ("mulai 150rb") tampil apa adanya */
  function svHarga(v) {
    const s = String(v == null ? '' : v).trim();
    if (!s) return '';
    if (/^(rp\.?\s*)?[\d.,\s]+$/i.test(s)) { const n = Number(s.replace(/[^\d]/g, '')); return n ? 'Rp ' + rupiah(n) : s; }
    return s;
  }
  function renderServis(el, s, photoUrl) {
    setCls(el, false, 'sv'); el.style.height = '';
    const rows = (s.layanan || []).filter((x) => String(x.nama || '').trim()).slice(0, 10);
    const list = rows.length ? rows : [{ nama: 'Tulis layanan di form', harga: '' }];
    const ada = !!photoUrl;
    el.innerHTML = `${headerHTML({ h1: esc(s.h1 || 'JASA SERVIS'), h2: esc(s.h2 || 'LAPTOP, HP & PRINTER'), ribbon: esc(s.ribbon || 'LAPTOP BERMASALAH? SINI KAMI BANTU'), script: 'Laptop <span class="red">Sehat</span>, Kerja Lancar' })}
      <div class="p-badge"><div class="in"><div class="t1">CHAT</div><div class="t2">WA</div></div></div>
      <div class="p-plane">${planeHTML()}</div>
      <div class="sv-wrap${ada ? ' ada-img' : ''}">
        <div class="sv-top">
          <div class="sv-list">${list.map((x) => { const h = svHarga(x.harga); return `<div class="sv-row"><span class="sv-ic">${I.SPEC[svIkon(x.nama)] || I.SPEC.fitur}</span><span class="sv-nm"><span class="tx">${esc(x.nama)}</span></span>${h ? `<span class="sv-pr">${esc(h)}</span>` : ''}</div>`; }).join('')}</div>
          ${ada ? `<div class="sv-img"><div class="img" style="background-image:url('${photoUrl}')"></div></div>` : ''}
        </div>
        ${String(s.catatan || '').trim() ? `<div class="sv-note">${esc(s.catatan)}</div>` : ''}
      </div>
      ${footerHTML(true)}`;
    // nama layanan satu baris sebesar mungkin
    const L = el.querySelector('.sv-list'), R = [...el.querySelectorAll('.sv-row')];
    let fs = Math.min(46, Math.max(26, Math.floor(560 / Math.max(5, R.length)) - 10));
    const apply = () => R.forEach((r) => { r.style.fontSize = fs + 'px'; });
    apply();
    while (fs > 20 && (L.scrollHeight > L.clientHeight + 1 || R.some((r) => { const t = r.querySelector('.tx'), n = r.querySelector('.sv-nm'); return t.scrollWidth > n.clientWidth + 1; }))) { fs--; apply(); }
    R.forEach((r) => { const t = r.querySelector('.tx'), n = r.querySelector('.sv-nm'); if (t.scrollWidth > n.clientWidth + 1) t.style.whiteSpace = 'normal'; });
  }
  const exportServisPNG = (s, photo, scale) => exportWith((el) => renderServis(el, s, photo), [photo], scale);

  // ======================= POSTER TESTIMONI SERVIS (1.33.0) =======================
  // tiap selesai servis: jenis perbaikan, unit + keluhan, foto sebelum/sesudah (atau satu foto),
  // kutipan pelanggan ASLI (kosong = bagian testimoni tidak tampil), keunggulan, layanan
  const HS_S = 'fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"';
  const hs48 = (b) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="100%" height="100%"><g ${HS_S}>${b}</g></svg>`;
  const HS_IC = {
    kunci: hs48('<path d="M31 7a9.5 9.5 0 0 0-9 12.6L8.6 33a3.8 3.8 0 0 0 5.4 5.4L27.4 25A9.5 9.5 0 0 0 40 16l-6 6-5.6-1.4L27 15l6-6a9.5 9.5 0 0 0-2-2z"/>'),
    perisai: hs48('<path d="M24 6l14 5v11c0 9.5-6 16.5-14 20-8-3.5-14-10.5-14-20V11z"/><path d="M17 24l5 5 9-10"/>'),
    medali: hs48('<circle cx="24" cy="19" r="11"/><path d="M19.5 19l3.2 3.2 6-6.2"/><path d="M17 28.5L13 42l6-3 3.5 5L25 30M31 28.5L35 42l-6-3-3.5 5"/>'),
    jam: hs48('<circle cx="26" cy="27" r="14"/><path d="M26 19v8l5 4M22 9h8M26 9v4M6 22h7M4 28h8M7 34h7"/>'),
    koin: hs48('<ellipse cx="24" cy="12" rx="13" ry="5"/><path d="M11 12v8c0 2.8 5.8 5 13 5s13-2.2 13-5v-8M11 20v8c0 2.8 5.8 5 13 5s13-2.2 13-5v-8M11 28v8c0 2.8 5.8 5 13 5s13-2.2 13-5v-8"/>'),
    v: hs48('<path d="M12 25l8 8 16-17" stroke-width="5"/>'),
    orang: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="100%" height="100%"><circle cx="24" cy="18" r="9" fill="#0A2472"/><path d="M7 44c1.5-9.5 8.5-15 17-15s15.5 5.5 17 15z" fill="#0A2472"/></svg>`,
  };
  const HS_CHEV = '<svg viewBox="0 0 60 50" xmlns="http://www.w3.org/2000/svg" width="100%" height="100%"><path d="M6 6l18 19L6 44M30 6l18 19-18 19" fill="none" stroke="#D90429" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const HS_STAR = '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 9.2l7.1-.6z" fill="#fff"/></svg>';
  const HS_UNG = [['kunci', 'Teknisi', 'Berpengalaman'], ['medali', 'Hasil Rapi', 'dan Kuat'], ['jam', 'Pengerjaan', 'Cepat'], ['perisai', 'Aman dan', 'Bergaransi'], ['koin', 'Biaya', 'Terjangkau']];
  const hsTr = (v) => String(v == null ? '' : v).trim();
  /** h: { banding, jenis, unit, keluhan, sebelum, sesudah, kutipan, nama, bintang }; layanan: [{nama}]
   *  ft: { sebelum, sesudah, unit, zsebelum, zsesudah, avatar } (data URL) */
  function renderHasil(el, h, layanan, ft) {
    setCls(el, false, 'hs'); el.style.height = '';
    h = h || {}; ft = ft || {};
    const banding = h.banding !== false;
    const jenis = hsTr(h.jenis) || 'Jenis Perbaikan';
    const unit = hsTr(h.unit) || 'Nama Unit';
    const kel = hsTr(h.keluhan), kut = hsTr(h.kutipan);
    const n = Math.max(1, Math.min(5, Number(h.bintang) || 5));
    const lay = (layanan || []).filter((x) => hsTr(x.nama)).slice(0, 6);
    const kol = (src, zoom, warna, label, ket, kosong) => `<div class="hs-kol">
          <div class="hs-fb">${src ? `<div class="img" style="background-image:url('${src}')"></div>${wmHTML()}` : `<div class="ph">${kosong}</div>`}${zoom ? `<div class="hs-zoom ${warna}"><div class="img" style="background-image:url('${zoom}')"></div></div>` : ''}</div>
          <div class="hs-lbl ${warna}">${label}</div>
          ${ket ? `<div class="hs-ket"><span class="tx">${esc(ket)}</span></div>` : ''}
        </div>`;
    const foto = banding
      ? `<div class="hs-foto dua">${kol(ft.sebelum, ft.zsebelum, 'red', 'Sebelum Service', hsTr(h.sebelum), 'FOTO SEBELUM')}<div class="hs-arr">${HS_CHEV}</div>${kol(ft.sesudah, ft.zsesudah, 'green', 'Sesudah Service', hsTr(h.sesudah), 'FOTO SESUDAH')}</div>`
      : `<div class="hs-foto satu">${kol(ft.unit, ft.zsesudah, 'green', 'Hasil Service', hsTr(h.sesudah), 'FOTO UNIT HASIL SERVIS')}</div>`;
    el.innerHTML = `${headerHTML({ h1: 'TESTIMONI', h2: 'SERVICE LAPTOP', ribbon: 'TERIMA KASIH ATAS KEPERCAYAANNYA', script: 'Laptop <span class="red">Sehat</span>, Kerja Lancar' })}
      <div class="p-badge non"><div class="in"><div class="t1">HASIL</div><div class="t2">NYATA</div></div></div>
      <div class="p-plane">${planeHTML()}</div>
      <div class="hs-body">
        <div class="hs-row1"><div class="hs-done">Selesai Service <span class="hs-ck">${HS_IC.v}</span></div><div class="hs-jenis"><span class="tx">${esc(jenis)}</span></div></div>
        <div class="hs-row2${kel ? '' : ' solo'}">
          <div class="hs-unit"><span class="tx">${esc(unit)}</span></div>
          ${kel ? `<div class="hs-sep"></div><div class="hs-kel"><span class="hs-kic">${HS_IC.kunci}</span><div class="hs-kx"><b>Keluhan :</b><span class="tx">${esc(kel)}</span></div></div>` : ''}
        </div>
        ${foto}
        ${kut ? `<div class="hs-testi">
          <div class="hs-ava">${ft.avatar ? `<div class="img" style="background-image:url('${ft.avatar}')"></div>` : `<span class="hs-avic">${HS_IC.orang}</span>`}</div>
          <div class="hs-bub"><span class="hs-q">&#8220;</span><div class="hs-kt"><span class="tx">${esc(kut)}</span></div>
            <div class="hs-bw"><span class="hs-stars">${Array(n).fill(HS_STAR).join('')}</span>${hsTr(h.nama) ? `<span class="hs-nm">${esc(hsTr(h.nama))}</span>` : ''}</div></div>
        </div>` : ''}
        <div class="hs-ung">${HS_UNG.map(([ic, a, b]) => `<div class="hs-ui"><span class="hs-uic">${HS_IC[ic]}</span><span class="hs-ut">${a}<br>${b}</span></div>`).join('')}</div>
        ${lay.length ? `<div class="hs-lay"><div class="hs-lt"><span class="hs-lic">${HS_IC.kunci}</span><span>Melayani Berbagai<br>Service Laptop :</span></div><div class="hs-lg">${lay.map((x) => `<div class="hs-li"><span class="hs-lck">${HS_IC.v}</span><span class="tx">${esc(hsTr(x.nama))}</span></div>`).join('')}</div></div>` : ''}
      </div>
${footerHTML(true)}`;
    // judul kepala tetap 1 baris (SERVICE LAPTOP lebih panjang dari BERKUALITAS)
    el.querySelectorAll('.p-head .h1, .p-head .h2').forEach((t) => { const box = el.querySelector('.p-head'); let fs = parseFloat(getComputedStyle(t).fontSize) || 90; while (fs > 40 && t.scrollWidth > box.clientWidth + 1) { fs--; t.style.fontSize = fs + 'px'; } });
    // teks satu baris sebesar mungkin
    const satuBaris = (t, min) => { const box = t.parentElement; let fs = parseFloat(getComputedStyle(t).fontSize) || 40; while (fs > min && t.scrollWidth > box.clientWidth + 1) { fs--; t.style.fontSize = fs + 'px'; } };
    el.querySelectorAll('.hs-jenis .tx, .hs-unit .tx').forEach((t) => satuBaris(t, 18));
    el.querySelectorAll('.hs-li .tx').forEach((t) => { let fs = 24; while (fs > 13 && t.scrollWidth > t.clientWidth + 1) { fs--; t.style.fontSize = fs + 'px'; } });
    // teks beberapa baris: kecilkan sampai muat di kotaknya
    const muat = (box, t, max, min) => { let fs = max; t.style.fontSize = fs + 'px'; while (fs > min && box.scrollHeight > box.clientHeight + 1) { fs--; t.style.fontSize = fs + 'px'; } };
    const kx = el.querySelector('.hs-kx'); if (kx) muat(kx, kx.querySelector('.tx'), 26, 14);
    el.querySelectorAll('.hs-ket').forEach((k) => muat(k, k.querySelector('.tx'), 24, 14));
    const kt = el.querySelector('.hs-kt'); if (kt) muat(kt, kt.querySelector('.tx'), 30, 16);
  }
  const exportHasilPNG = (h, layanan, ft, scale) => exportWith((el) => renderHasil(el, h, layanan, ft), ft ? [ft.unit, ft.sebelum, ft.sesudah, ft.zsebelum, ft.zsesudah, ft.avatar] : [], scale);

  // ======================= PR 12: UKURAN GAMBAR (4:5 feed, 1:1, 9:16 status/story) =======================
  const RASIO = { asli: null, '4:5': [1080, 1350], '1:1': [1080, 1080], '9:16': [1080, 1920] };
  function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('gambar gagal dimuat')); i.src = src; }); }
  /** tempatkan poster (utuh, tidak terpotong) di kanvas rasio lain dengan latar & pita toko */
  async function compose(dataUrl, rasio, scale) {
    const R = RASIO[rasio]; if (!R) return dataUrl;
    const img = await loadImg(dataUrl);
    // poster yang sudah dibuat pas di ukuran ini (mis. katalog grid) tidak dibingkai lagi
    if (Math.abs(img.width / img.height - R[0] / R[1]) < 0.01) return dataUrl;
    const k = scale || img.width / 1080;
    const W = Math.round(R[0] * k), H = Math.round(R[1] * k);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    const t = tema();
    const grd = g.createLinearGradient(0, 0, W, H); grd.addColorStop(0, t.a[1]); grd.addColorStop(1, t.b[1]);
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    const story = rasio === '9:16';
    const band = story ? Math.round(150 * k) : Math.round(18 * k);
    const availH = H - band * 2, availW = W - (story ? Math.round(40 * k) : Math.round(36 * k));
    const f = Math.min(availW / img.width, availH / img.height);
    const w = Math.round(img.width * f), h = Math.round(img.height * f);
    const x = Math.round((W - w) / 2), y = Math.round((H - h) / 2);
    g.fillStyle = '#ffffff';
    const r = Math.round(24 * k);
    g.beginPath(); if (g.roundRect) g.roundRect(x - 6 * k, y - 6 * k, w + 12 * k, h + 12 * k, r); else g.rect(x - 6 * k, y - 6 * k, w + 12 * k, h + 12 * k); g.fill();
    g.drawImage(img, x, y, w, h);
    if (story) {
      g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `700 ${Math.round(64 * k)}px Oswald, Impact, sans-serif`;
      g.fillText(t.ribbon ? t.ribbon.split(',')[0] : 'READY STOK • LAPTOP BENGKULU', W / 2, y / 2, W * 0.92);
      g.font = `700 ${Math.round(46 * k)}px Barlow, Arial, sans-serif`;
      g.fillText('Chat WA 0853-6862-5619', W / 2, y + h + (H - y - h) / 2 - 22 * k);
      g.font = `600 ${Math.round(30 * k)}px Barlow, Arial, sans-serif`;
      g.fillText('Balas status ini untuk tanya unit 👆', W / 2, y + h + (H - y - h) / 2 + 30 * k);
    }
    return c.toDataURL('image/png');
  }

  window.Poster = { render, exportPNG, renderGrid, exportGridPNG, gridHeight, rupiah, autoTagline, captionOf,
    TEMA, setOpt, getOpt: () => Object.assign({}, OPT), renderBanding, exportBandingPNG, renderTesti, exportTestiPNG, renderServis, exportServisPNG, renderHasil, exportHasilPNG, svHarga, svIkon, compose, RASIO, singkatRp };
})();
