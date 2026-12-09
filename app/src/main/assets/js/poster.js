/* Generator poster katalog Laptop Bengkulu */
(function () {
  const I = window.ICONS;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const DECO_TL = `<svg viewBox="0 0 210 470" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="dB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2E6BFF"/><stop offset="1" stop-color="#0A2FA8"/></linearGradient></defs>
    <path d="M0 0h70c-20 40 10 70 -20 110 -30 40 -10 70 30 110 40 40 30 100 -10 140 -30 30 -40 70 -70 110z" fill="url(#dB)"/>
    <path d="M0 210c40 20 70 60 60 110 -8 40 -40 70 -60 90" fill="none" stroke="#fff" stroke-width="14" opacity=".85"/>
  </svg>`;
  const DECO_TR = `<svg viewBox="0 0 170 400" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="dR" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF2A2A"/><stop offset="1" stop-color="#B80012"/></linearGradient></defs>
    <path d="M60 0h110v400c-50-10 -80-40 -70-80 10-40 50-60 40-100 -10-40 -70-40 -70-90 0-40 40-60 20-90 -10-15 -20-25 -30-40z" fill="url(#dR)"/>
    <path d="M100 0c20 40 -20 70 10 110" fill="none" stroke="#fff" stroke-width="10" opacity=".85"/>
  </svg>`;
  const DECO_BL = `<svg viewBox="0 0 120 150" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><path d="M0 40c40 0 70 30 60 70 -4 20 10 30 20 40H0z" fill="#1E4FE0"/></svg>`;
  const DECO_BR = `<svg viewBox="0 0 120 150" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><path d="M120 30c-40 0 -70 30 -60 70 4 20 -10 35 -20 50h80z" fill="#D90429"/></svg>`;
  const DOTS = (() => {
    let c = '';
    for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) c += `<circle cx="${12 + k * 24}" cy="${12 + r * 24}" r="5" fill="#0A2472"/>`;
    return `<svg viewBox="0 0 96 96" xmlns="http://www.w3.org/2000/svg">${c}</svg>`;
  })();
  const PLANE = `<svg viewBox="0 0 170 130" xmlns="http://www.w3.org/2000/svg">
    <path d="M14 122c10-30 40-30 50-46 8-14 30-18 50-26" fill="none" stroke="#0A2472" stroke-width="3" stroke-dasharray="9 8" stroke-linecap="round"/>
    <path d="M168 6L92 44l22 10z" fill="#3A8DFF"/><path d="M168 6l-54 48 10 30z" fill="#1565C0"/><path d="M168 6L114 54l40 16z" fill="#62B0FF"/>
  </svg>`;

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
      <div class="g2">Garansi Mesin dan Part (${esc(part)}): ${bln} Bulan</div></div>`;
  }

  function specsHTML(specs) {
    const list = (specs || []).filter((x) => (x.value || '').trim() || (x.label || '').trim());
    return list.map((x) => `<div class="p-spec"><div class="ic">${I.SPEC[x.icon] || I.SPEC.fitur}</div>
      <div class="txt">${x.label && x.label.trim() ? `<div class="lb">${esc(x.label)}</div>` : ''}<div class="vl">${esc(x.value)}</div></div></div>`).join('');
  }

  function headerHTML() {
    return `      <div class="deco deco-tl">${DECO_TL}</div>
      <div class="deco deco-tr">${DECO_TR}</div>
      <div class="deco deco-bl">${DECO_BL}</div>
      <div class="deco deco-br">${DECO_BR}</div>

      <div class="p-logo">
        <div class="mark">${I.LOGO_MARK}</div>
        <div class="name"><span class="r">LAPTOP</span> <span class="b">BENGKULU</span></div>
        <div class="uline"></div>
      </div>
      <div class="p-dots">${DOTS}</div>

      <div class="p-head"><div class="tilt">
        <div class="h1">KOLEKSI LAPTOP</div>
        <div class="h2">BERKUALITAS</div>
        <div class="ribbon">PERFORMA TERBAIK, HARGA BERSAHABAT</div>
        <div class="script">Untuk Kerja, <span class="red">Belajar</span> &amp; Hiburan</div>
      </div></div>`;
  }
  function footerHTML() {
    return `      <div class="p-feat">
        <div class="it"><div class="fi">${I.FEAT.original}</div><div class="ft"><b>PRODUK ORIGINAL</b><span>100% Original</span></div></div>
        <div class="it"><div class="fi">${I.FEAT.kualitas}</div><div class="ft"><b>KUALITAS TERJAMIN</b><span>Produk Berkualitas<br>dan Tahan Lama</span></div></div>
        <div class="it"><div class="fi">${I.FEAT.harga}</div><div class="ft"><b>HARGA TERBAIK</b><span>Bersaing &amp;<br>Bersahabat</span></div></div>
        <div class="it"><div class="fi">${I.FEAT.pelayanan}</div><div class="ft"><b>PELAYANAN RAMAH</b><span>Siap Membantu<br>Kebutuhan Anda</span></div></div>
      </div>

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
            <div class="so"><div class="bi">${I.BRAND.tiktok}</div><span>laptop.bengkulu</span></div>
            <div class="so"><div class="bi">${I.BRAND.instagram}</div><span>laptop.bengkulu</span></div>
            <div class="so"><div class="bi">${I.BRAND.facebook}</div><span>Laptop Bengkulu</span></div>
          </div>
        </div>
      </div>`;
  }

  /** Membuat HTML poster ke dalam elemen el (ukuran 1080x1440). */
  function render(el, s, photoUrl) {
    const hasCap = !!(s.deskripsi || '').trim();
    const zoom = Math.max(0.5, Math.min(1.6, Number(s.zoom) || 1));
    const geser = Number(s.geserY) || 0;
    const photo = photoUrl
      ? `<div class="img" style="background-image:url('${photoUrl}');transform:translateY(${geser}px) scale(${zoom});"></div>`
      : `<div class="ph"><div>FOTO LAPTOP</div><div style="font-size:26px;font-weight:600">Pilih foto dari galeri / kamera</div></div>`;
    const kond = (s.kondisi || '').trim();

    el.innerHTML = `${headerHTML()}
      ${badgeHTML(s.garansi, s.nonText)}
      <div class="p-plane">${PLANE}</div>

      <div class="p-card">
        <div class="p-title ${s.warnaJudul === 'maroon' ? 'maroon' : 'navy'}"><span class="tx">${esc(s.nama || 'NAMA LAPTOP')}${kond ? ` <span class="kond">${esc(kond)}</span>` : ''}</span></div>
        <div class="p-left">
          ${hasCap ? `<div class="p-capsule">${esc(s.deskripsi)}</div>` : ''}
          <div class="p-photo ${hasCap ? '' : 'nocap'}">${photo}</div>
        </div>
        <div class="p-specs">${specsHTML(s.specs)}</div>
        <div class="p-price">RP. ${rupiah(s.harga)}</div>
      </div>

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
    let vl = lb - 2;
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

  // ======================= MODE B: KATALOG GRID =======================
  function gridSpecs(it) {
    const sp = (it.specs || []).filter((x) => (x.value || '').trim());
    const pick = [];
    ['cpu', 'ram', 'ssd', 'hdd', 'gpu', 'layar'].forEach((k) => sp.forEach((x) => { if (x.icon === k && !pick.includes(x) && pick.length < 3) pick.push(x); }));
    sp.forEach((x) => { if (!pick.includes(x) && pick.length < 3) pick.push(x); });
    return pick;
  }
  function gridGaransi(g) {
    if (g === 'non') return '<span class="g-tag non">SIAP PAKAI</span>';
    return `<span class="g-tag">GARANSI ${g === '3' ? 3 : 1} BLN</span>`;
  }
  /** items: [{...stok, photo}] 4–9 unit; opts: {judul} */
  function renderGrid(el, items, opts) {
    const n = items.length;
    const cols = n <= 4 ? 2 : 3;
    const rows = Math.max(1, Math.ceil(n / cols));
    const judul = (opts && opts.judul) || 'KATALOG LAPTOP READY STOK';
    el.innerHTML = `${headerHTML()}
      <div class="p-badge"><div class="in"><div class="t1">READY</div><div class="t2">STOK</div></div></div>
      <div class="p-plane">${PLANE}</div>
      <div class="g-wrap">
        <div class="g-title">${esc(judul)}</div>
        <div class="g-grid c${cols}" style="grid-template-columns:repeat(${cols},1fr);grid-template-rows:repeat(${rows},1fr);">
          ${items.map((it) => `<div class="g-card">
            <div class="g-photo">${it.photo ? `<div class="img" style="background-image:url('${it.photo}')"></div>` : '<div class="g-ph">💻</div>'}${gridGaransi(it.garansi)}</div>
            <div class="g-name">${esc(it.nama)}${it.kondisi ? ` <span class="kond">${esc(it.kondisi)}</span>` : ''}</div>
            <div class="g-specs">${gridSpecs(it).map((x) => `<div class="g-sp"><span class="gi">${I.SPEC[x.icon] || I.SPEC.fitur}</span><span class="gv">${esc(x.value)}</span></div>`).join('')}</div>
            <div class="g-price">RP. ${rupiah(it.harga)}</div>
          </div>`).join('')}
        </div>
      </div>
      <div class="g-note">Garansi Toko Amanah sesuai keterangan tiap unit • Stok terbatas, tanyakan ketersediaan via WhatsApp</div>
      ${footerHTML()}`;
    fitGrid(el, cols);
  }
  function fitGrid(el, cols) {
    const base = cols === 2 ? 1 : 0.8;
    el.querySelectorAll('.g-card').forEach((card) => {
      const name = card.querySelector('.g-name');
      const sp = card.querySelector('.g-specs');
      const photo = card.querySelector('.g-photo');
      const pr = card.querySelector('.g-price');
      pr.style.fontSize = Math.round(44 * base) + 'px';
      let fs = Math.round(38 * base);
      const setName = () => { name.style.fontSize = fs + 'px'; };
      setName();
      // nama maksimal 2 baris
      while (fs > 16 && name.offsetHeight > fs * 1.04 * 2 + 2) { fs--; setName(); }
      let ss = Math.round(23 * base);
      const apply = () => sp.querySelectorAll('.g-sp').forEach((r) => {
        r.style.fontSize = ss + 'px';
        const i = r.querySelector('.gi'); i.style.width = i.style.height = Math.round(ss * 1.3) + 'px'; i.style.padding = Math.round(ss * 0.2) + 'px';
      });
      apply();
      // foto minimal 38% tinggi kartu
      const minPhoto = card.clientHeight * 0.34;
      const floor = Math.round(18 * base);
      while (ss > floor && photo.clientHeight < minPhoto) { ss--; apply(); }
      const rows = [...sp.querySelectorAll('.g-sp')];
      while (rows.length > 1 && photo.clientHeight < minPhoto) { rows.pop().remove(); }
      while (fs > Math.round(26 * base) && photo.clientHeight < minPhoto) { fs--; setName(); }
    });
  }
  async function exportGridPNG(items, opts, scale) {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const stage = document.getElementById('exportStage');
    stage.innerHTML = '<div class="poster"></div>';
    const el = stage.firstChild;
    renderGrid(el, items, opts);
    await Promise.all(items.filter((x) => x.photo).map((x) => new Promise((res) => { const im = new Image(); im.onload = im.onerror = res; im.src = x.photo; })));
    await new Promise((r) => setTimeout(r, 60));
    const canvas = await html2canvas(el, {
      scale: scale || 2, backgroundColor: '#ffffff', useCORS: true, logging: false,
      width: 1080, height: 1440, windowWidth: 1200, windowHeight: 1600, scrollX: 0, scrollY: 0,
    });
    stage.innerHTML = '';
    return canvas.toDataURL('image/png');
  }

  window.Poster = { render, exportPNG, renderGrid, exportGridPNG, rupiah };
})();
