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

  const SOLD = '<div class="sold-stamp"><div class="ss"><span>SOLD OUT</span></div></div>';
  function headerHTML() {
    return `      <div class="deco deco-tl">${DECO_TL}</div>
      <div class="deco deco-tr">${DECO_TR}</div>
      <div class="deco deco-bl">${DECO_BL}</div>
      <div class="deco deco-br">${DECO_BR}</div>

      <div class="p-logo">${I.LOGO_FULL}</div>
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
  /** deskripsi kapsul: manual bila ada (selain kata "second/2nd/bekas" saja), selain itu kalimat otomatis */
  function captionOf(s) {
    const d = String(s.deskripsi || '').trim();
    if (d && !/^(\(?\s*(second|2nd|seken|bekas)\s*\)?[.!]?)$/i.test(d)) return d;
    return autoTagline(s);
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
    el.classList.remove('pg'); el.style.height = '';
    const caption = captionOf(s);
    const hasCap = !!caption;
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
          ${hasCap ? `<div class="p-capsule">${esc(caption)}</div>` : ''}
          <div class="p-photo ${hasCap ? '' : 'nocap'}">${photo}${s.tampilSkor ? skorHTML(s) : ''}${s.status === 'terjual' ? SOLD : ''}</div>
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
  function gridHeight(n) {
    const rows = Math.max(1, Math.ceil(n / 2));
    return G.top + G.title + rows * G.card + (rows - 1) * G.gap + G.foot;
  }
  /** items: [{...stok, photo}] 2–9 unit; opts: {judul}. Mengembalikan tinggi kanvas (px). */
  function renderGrid(el, items, opts) {
    const n = items.length;
    const rows = Math.max(1, Math.ceil(n / 2));
    const H = gridHeight(n);
    const judul = (opts && opts.judul) || 'KATALOG LAPTOP READY STOK';
    const ug = uniformGaransi(items);
    el.classList.add('pg');
    el.style.height = H + 'px';
    el.innerHTML = `${headerHTML()}
      ${ug ? badgeHTML(ug) : '<div class="p-badge"><div class="in"><div class="t1">READY</div><div class="t2">STOK</div></div></div>'}
      <div class="p-plane">${PLANE}</div>
      <div class="g-wrap" style="height:${H - G.top - G.foot + 6}px">
        <div class="g-title">${esc(judul)}</div>
        <div class="g-grid" style="grid-template-columns:repeat(2,1fr);grid-template-rows:repeat(${rows},${G.card}px);gap:${G.gap}px;">
          ${items.map((it, i) => `<div class="gc${n % 2 === 1 && i === n - 1 ? ' full' : ''}"${n % 2 === 1 && i === n - 1 ? ' style="grid-column:1 / -1"' : ''}>
            <div class="gc-top"><div class="gc-no">${String(i + 1).padStart(2, '0')}</div><div class="gc-tt"><span class="tx">${esc(it.nama)}${it.kondisi ? ` <span class="kond">${esc(it.kondisi)}</span>` : ''}</span></div></div>
            <div class="gc-mid">
              <div class="gc-ph">${it.photo ? `<div class="img" style="background-image:url('${it.photo}')"></div>` : '<div class="g-ph">💻</div>'}${ug ? '' : gTag(it.garansi)}${it.status === 'terjual' ? SOLD : ''}</div>
              <div class="gc-sp">${gridSpecs(it).map((x) => `<div class="g-sp"><span class="gi">${I.SPEC[x.icon] || I.SPEC.fitur}</span><span class="gv">${esc(x.value)}</span></div>`).join('')}</div>
            </div>
            <div class="gc-pr">RP. ${rupiah(it.harga)}</div>
          </div>`).join('')}
        </div>
      </div>
      <div class="g-note">${ug ? `Garansi Toko Amanah: Mesin &amp; Part ${ug} Bulan` : 'Garansi Toko Amanah sesuai keterangan tiap unit'} • Stok terbatas, tanyakan via WhatsApp</div>
      ${footerHTML()}`;
    fitGrid(el);
    return H;
  }
  function fitGrid(el) {
    el.querySelectorAll('.gc').forEach((card) => {
      const tt = card.querySelector('.gc-tt'), tx = tt.querySelector('.tx');
      let fs = card.classList.contains('full') ? 36 : 30;
      const setT = () => { tx.style.fontSize = fs + 'px'; };
      setT();
      while (fs > 15 && (tx.offsetHeight > tt.clientHeight || tx.scrollWidth > tt.clientWidth)) { fs--; setT(); }
      const sp = card.querySelector('.gc-sp');
      const rowsEl = [...sp.querySelectorAll('.g-sp')];
      let ss = card.classList.contains('full') ? 24 : 21;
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

  window.Poster = { render, exportPNG, renderGrid, exportGridPNG, gridHeight, rupiah, autoTagline, captionOf };
})();
