/* Inti aplikasi: navigasi tab, notifikasi, jembatan ke Android, data stok */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const TOKO = {
    nama: 'Laptop Bengkulu',
    wa: '0853-6862-5619',
    waIntl: '6285368625619',
    tiktok: 'laptop.bengkulu', ig: 'laptop.bengkulu', fb: 'Laptop Bengkulu',
  };
  const isApp = !!(window.AndroidBridge && window.AndroidBridge.isApp);

  // ---------- angka & rupiah ----------
  const num = (v) => Number(String(v == null ? '' : v).replace(/[^0-9-]/g, '')) || 0;
  const rp = (n) => 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID').replace(/,/g, '.');
  const fmtAngka = (n) => (n ? n.toLocaleString('id-ID').replace(/,/g, '.') : '');
  /** harga singkat: "4,5jt" / "4.5 juta" / "450rb" / "450 ribu" / "450k" → angka; null bila bukan singkatan */
  function hargaSingkat(v) {
    const m = String(v == null ? '' : v).toLowerCase().replace(/^\s*rp\.?\s*/, '').trim().match(/^(\d+(?:[.,]\d+)*)\s*(jt|juta|rb|ribu|k)$/);
    if (!m) return null;
    let a = m[1];
    // "4.500rb" = 4.500 ribu (titik pemisah ribuan); "4,5jt" / "4.5jt" = 4,5 juta
    if (/^\d{1,3}(\.\d{3})+$/.test(a)) a = a.replace(/\./g, '');
    else a = a.replace(/\.(?=.*[.,])/g, '').replace(',', '.');
    const n = parseFloat(a);
    if (!isFinite(n)) return null;
    return Math.round(n * (/^j/.test(m[2]) ? 1e6 : 1e3));
  }
  /** angka dari kolom harga: dukung singkatan (4,5jt / 450rb) dan angka biasa */
  const harga = (v) => { const h = hargaSingkat(v); return h == null ? num(v) : h; };
  /** isian harga yang masih diketik (mis. "4,5" atau "4,5j"): jangan dihitung / diformat dulu */
  const lagiKetik = (v) => {
    const t = String(v || '').trim();
    if (!t || hargaSingkat(t) != null) return false;
    if (/[a-z,]/i.test(t)) return /^\s*(rp\.?\s*)?\d[\d.,]*\s*(j|ju|jut|r|ri|rib)?$/i.test(t) || /[,]$/.test(t);
    return /\.$/.test(t) || /^\d{1,3}\.\d{1,2}$/.test(t); // "4.5" (mau ketik 4.5jt); "4.5000" = angka biasa
  };
  function bindRupiahInput(el, onChange) {
    el.dataset.rp = '1';
    const fmt = () => {
      const n = harga(el.value);
      el.value = n ? fmtAngka(n) : (el.value.trim() === '' ? '' : '0');
    };
    el.addEventListener('input', () => { if (lagiKetik(el.value)) return; fmt(); onChange && onChange(); });
    el.addEventListener('blur', () => { const v = el.value; fmt(); if (v !== el.value) onChange && onChange(); });
    fmt();
  }
  // Semua kolom harga (juga yang dibuat ulang di daftar item / pratinjau impor):
  // keyboard huruf supaya bisa ketik "4,5jt" / "450rb"; singkatan langsung diubah jadi angka.
  const RP_SEL = 'input[data-rp], #fHarga, #fModal, #fCoret, #cJasa, #cTransport, #cDiskon, #sJasa, #nDiskon, #nBayar, #nQrisFee, #nBiayaBonus, #pdModal, #pdJual, #eModal, #eJual, #eMin, #cBiaya, #bmVal, .pv-row input[data-k=modal], .pv-row input[data-k=jual], .rab-row input[data-k=modal], .rab-row input[data-k=jual], #nItems input[data-k=harga]';
  const isRp = (t) => t && t.tagName === 'INPUT' && t.id !== 'cTarget' && t.matches(RP_SEL);
  const siapkanRp = (e) => { const t = e.target; if (isRp(t) && t.inputMode !== 'text') { t.inputMode = 'text'; t.autocomplete = 'off'; t.spellcheck = false; } };
  document.addEventListener('pointerdown', siapkanRp, true);
  document.addEventListener('focusin', siapkanRp, true);
  document.addEventListener('input', (e) => {
    const t = e.target; if (!isRp(t) || t.dataset.rp) return; // kolom bindRupiahInput mengurus sendiri
    const h = hargaSingkat(t.value);
    if (h != null) { t.value = fmtAngka(h); return; }
    if (lagiKetik(t.value)) e.stopPropagation(); // tunggu sampai selesai diketik
  }, true);
  document.addEventListener('focusout', (e) => {
    const t = e.target; if (!isRp(t) || t.dataset.rp || !/[a-z,]|\.$/i.test(t.value)) return;
    t.value = fmtAngka(harga(t.value)) || (t.value.trim() ? '0' : '');
    t.dispatchEvent(new Event('input', { bubbles: true }));
  }, true);

  // ---------- toast & loading ----------
  let toastT;
  /** toast(msg) biasa; toast(msg, fnUrungkan) = tampil lebih lama + tombol "Urungkan";
   *  toast(msg, fnUrungkan|null, { teks, fn }) = tambah satu tombol aksi (mis. "Buat Nota") */
  function toast(msg, undo, aksi) {
    const t = $('#toast'); clearTimeout(toastT);
    t.textContent = msg;
    const tombol = !!(undo || aksi);
    t.classList.toggle('undo', tombol);
    const tutup = () => { t.classList.remove('show', 'undo'); clearTimeout(toastT); };
    const btn = (teks, fn, cls) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'toast-undo' + (cls ? ' ' + cls : ''); b.textContent = teks;
      b.addEventListener('click', () => { tutup(); fn(); }, { once: true });
      return b;
    };
    if (aksi) t.append(' ', btn(aksi.teks, aksi.fn, 'aksi'));
    if (undo) t.append(' ', btn('Urungkan', undo));
    t.classList.add('show');
    toastT = setTimeout(() => t.classList.remove('show', 'undo'), aksi ? 8000 : undo ? 6000 : 2600);
  }
  function loading(on, text) {
    $('#loading').hidden = !on;
    if (text) $('#loadingText').textContent = text;
  }

  // ---------- jembatan Android ----------
  function saveImage(dataUrl, fileName) {
    if (isApp) {
      // beri jeda agar spinner sempat tampil
      return new Promise((res) => setTimeout(() => res(window.AndroidBridge.saveImage(dataUrl, fileName)), 30));
    }
    const a = document.createElement('a'); a.href = dataUrl; a.download = fileName;
    document.body.appendChild(a); a.click(); a.remove();
    toast('Gambar diunduh: ' + fileName);
    return Promise.resolve('OK');
  }
  async function shareImage(dataUrl, fileName, text) {
    if (isApp) return window.AndroidBridge.shareImage(dataUrl, fileName, text || '');
    try {
      const blob = await (await fetch(dataUrl)).blob();
      const file = new File([blob], fileName, { type: blob.type });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], text: text || '' });
        return 'OK';
      }
    } catch (e) { /* lanjut ke unduhan */ }
    await saveImage(dataUrl, fileName);
    toast('Gambar diunduh, silakan kirim manual lewat WhatsApp');
    return 'OK';
  }
  function saveText(text, fileName) {
    if (isApp && window.AndroidBridge.saveText) return window.AndroidBridge.saveText(text, fileName);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = fileName; document.body.appendChild(a); a.click(); a.remove();
    return 'OK';
  }
  /** Simpan file biner (dataURL/base64, mis. PDF) ke Download */
  function saveFile(dataUrl, fileName) {
    if (isApp && window.AndroidBridge.saveFile) {
      return new Promise((res) => setTimeout(() => res(window.AndroidBridge.saveFile(dataUrl, fileName)), 30));
    }
    const a = document.createElement('a'); a.href = dataUrl; a.download = fileName;
    document.body.appendChild(a); a.click(); a.remove();
    toast('File diunduh: ' + fileName);
    return Promise.resolve('OK');
  }
  async function shareFile(dataUrl, fileName, text) {
    if (isApp && window.AndroidBridge.shareFile) return window.AndroidBridge.shareFile(dataUrl, fileName, text || '');
    try {
      const blob = await (await fetch(dataUrl)).blob();
      const file = new File([blob], fileName, { type: blob.type });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], text: text || '' });
        return 'OK';
      }
    } catch (e) { /* lanjut ke unduhan */ }
    await saveFile(dataUrl, fileName);
    toast('File diunduh, silakan kirim manual lewat WhatsApp');
    return 'OK';
  }
  /** Nomor 08xx → 628xx */
  function waNumber(n) {
    let d = String(n || '').replace(/[^0-9]/g, '');
    if (!d) return '';
    if (d.startsWith('0')) d = '62' + d.slice(1);
    else if (d.startsWith('8')) d = '62' + d;
    return d;
  }
  function openWA(text, phone) {
    const url = 'https://wa.me/' + waNumber(phone) + '?text=' + encodeURIComponent(text);
    if (isApp) window.AndroidBridge.openUrl(url); else window.open(url, '_blank');
  }
  const fileStamp = () => {
    const d = new Date(); const p = (x) => String(x).padStart(2, '0');
    return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
  };
  const slug = (s) => String(s || '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'Laptop';

  /** Render elemen biasa (RAB / nota) jadi PNG */
  async function elementToPNG(el, scale = 2.5, type = 'image/png') {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const stage = $('#exportStage');
    const w = 720;
    stage.style.width = w + 'px'; stage.style.height = 'auto';
    const clone = el.cloneNode(true);
    clone.style.width = w + 'px'; clone.style.borderRadius = '0'; clone.style.boxShadow = 'none';
    stage.innerHTML = ''; stage.appendChild(clone);
    await new Promise((r) => setTimeout(r, 50));
    const h = Math.ceil(clone.getBoundingClientRect().height);
    const canvas = await html2canvas(clone, { scale, backgroundColor: '#ffffff', logging: false, scrollX: 0, scrollY: 0, width: w, height: h, windowWidth: 1200, windowHeight: Math.max(1600, h + 100) });
    stage.innerHTML = ''; stage.style.width = ''; stage.style.height = '';
    return type === 'canvas' ? canvas : canvas.toDataURL(type);
  }

  // ---------- catatan perubahan (untuk paket update WhatsApp) ----------
  // Setiap tambah/ubah/hapus dicatat di "dev_changes" (khusus perangkat ini, tidak ikut backup).
  const PRICE_FIELDS = ['harga', 'hargaModal', 'modal_kib', 'harga_user', 'hargaMin', 'hargaCoret', 'hargaBos', 'potonganBos'];
  const IGNORE_FIELDS = ['id', 'created', 'updated', 'photoId', 'photoIds']; // photoIds = foto tambahan, hanya di perangkat ini
  const same = (a, b) => JSON.stringify(a == null || a === '' ? null : a) === JSON.stringify(b == null || b === '' ? null : b);
  const Changes = {
    KEY: 'dev_changes',
    all() { return Store.LS.get(this.KEY, []); },
    /** before/after = objek (sudah memakai nama kolom paket); type opsional memaksa updateType */
    log(entity, entityId, itemTitle, before, after, type) {
      const keys = new Set([...Object.keys(before || {}), ...Object.keys(after || {})]);
      const diff = [];
      keys.forEach((k) => {
        if (IGNORE_FIELDS.includes(k)) return;
        const b = before ? before[k] : null, a = after ? after[k] : null;
        if (!before || !same(b, a)) diff.push({ field: k, before: b == null ? null : b, after: a == null ? null : a });
      });
      if (!diff.length && !type) return;
      const groups = [];
      if (type) groups.push([type, diff]);
      else if (!before) groups.push(['TAMBAH', diff]);
      else if (after && after.deletedAt && !before.deletedAt) groups.push(['HAPUS', diff.filter((d) => d.field === 'deletedAt')]);
      else {
        const harga = diff.filter((d) => PRICE_FIELDS.includes(d.field));
        const STATUS_FIELDS = ['status', 'qty', 'terjualAt', 'lakuDi'];
        const status = diff.filter((d) => STATUS_FIELDS.includes(d.field));
        const spek = diff.filter((d) => !PRICE_FIELDS.includes(d.field) && !STATUS_FIELDS.includes(d.field));
        if (harga.length) groups.push(['UBAH_HARGA', harga]);
        if (status.length) groups.push(['UBAH_STATUS', status]);
        if (spek.length) groups.push(['UBAH_SPEK', spek]);
      }
      const list = this.all();
      let n = Store.LS.get('dev_change_n', 0);
      const now = new Date().toISOString();
      groups.forEach(([updateType, d]) => {
        n += 1;
        list.push({ n, changeId: Store.uid() + n.toString(36), entity, entityId, itemTitle: String(itemTitle || ''), updateType, changedAt: now, diff: d });
      });
      Store.LS.set('dev_change_n', n);
      Store.LS.set(this.KEY, list.slice(-3000));
    },
  };

  // ---------- identitas perangkat (untuk nomor nota & paket update) ----------
  const Device = {
    info() {
      let d = Store.LS.get('dev_info', null);
      if (!d || !d.deviceId) {
        const rnd = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : Store.uid() + Store.uid();
        d = { deviceId: 'dev-' + rnd, label: isApp ? 'HP-Pemilik' : 'PC-Toko', code: isApp ? 'HP' : 'PC' };
        Store.LS.set('dev_info', d);
      }
      return d;
    },
    set(label, code) {
      const d = this.info();
      d.label = String(label || '').trim().slice(0, 30) || d.label;
      d.code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || d.code;
      Store.LS.set('dev_info', d); return d;
    },
  };
  Device.info();

  // ---------- data stok (IndexedDB store "laptops") ----------
  const titleOf = (it) => [it.nama, it.kondisi].filter(Boolean).join(' ');
  /** kategori barang stok: laptop (default untuk data lama) | printer | part */
  const KATEGORI = { laptop: 'Laptop', printer: 'Printer', part: 'Part' };
  const kat = (it) => (it && KATEGORI[it.kategori] ? it.kategori : 'laptop');
  /** barang ber-qty (printer/part) dianggap tersedia bila qty > 0; laptop memakai status ready/terjual */
  const tersedia = (it) => (kat(it) === 'laptop' ? (it.status || 'ready') !== 'terjual' : (Number(it.qty) || 0) > 0);
  const Stok = {
    /** unit aktif (belum dihapus), terbaru di atas */
    all() { return Store.Laptops.all().filter((x) => !x.deletedAt).sort((a, b) => (b.created || 0) - (a.created || 0)); },
    get(id) { const it = Store.Laptops.get(id); return it && !it.deletedAt ? it : undefined; },
    upsert(item, opt) {
      const before = Store.Laptops.get(item.id) || null;
      item.updated = Date.now();
      if (!before || item.created == null) item.created = (before && before.created) || Date.now();
      // waktu terjual (dipakai Arsip Terjual): dicatat saat status berubah ke terjual, dihapus saat kembali READY
      if (item.status === 'terjual') { delete item.dipesanAt; if (!item.terjualAt) item.terjualAt = before && before.status === 'terjual' && before.terjualAt ? before.terjualAt : Date.now(); }
      else { delete item.terjualAt; delete item.lakuDi; } // lakuDi: 'bos' = laku di toko bos, 'sendiri' = Aldi yang jual
      Store.Laptops.put(item);
      if (!(opt && opt.silent)) Changes.log('laptop', item.id, titleOf(item), before && !before.deletedAt ? before : null, item);
      return item;
    },
    /** hapus = soft delete (deletedAt), foto ikut dibersihkan bila tidak dipakai lagi */
    remove(id) {
      const before = Store.Laptops.get(id); if (!before || before.deletedAt) return;
      const it = Object.assign({}, before, { deletedAt: new Date().toISOString(), updated: Date.now() });
      Store.Laptops.put(it);
      Changes.log('laptop', id, titleOf(it), before, it);
      Store.LaptopPhotos.gc();
    },
    /** impor banyak unit sekaligus; replace = unit lama dihapus (soft delete) */
    save(items, replace) {
      if (replace) this.all().forEach((x) => { if (!items.some((y) => y.id === x.id)) this.remove(x.id); });
      items.forEach((x) => this.upsert(x));
    },
    photo(it) { return it && it.photoId ? Store.LaptopPhotos.get(it.photoId) : Promise.resolve(null); },
    /** simpan foto unit → key unik (hash isi foto) di laptop_photos */
    async setPhoto(it, dataUrl) {
      const id = dataUrl ? await Store.LaptopPhotos.add(dataUrl) : null;
      if ((it.photoId || null) !== id) {
        if (id) { it.photoId = id; it.photoHash = id; } else { delete it.photoId; delete it.photoHash; }
      }
      return it;
    },
  };
  // Instalasi baru = database kosong (tanpa data contoh). Data lama di IndexedDB tidak pernah disentuh,
  // dan seed tidak dijalankan ulang walau semua barang dihapus.
  if (!Store.LS.get('lb_seeded_v1', false)) Store.LS.set('lb_seeded_v1', true);

  // ---------- sembunyikan modal (lokal per perangkat; tidak ikut backup / paket update) ----------
  const HideModal = {
    KEY: 'dev_hide_modal',
    on() { return !!Store.LS.get(this.KEY, Store.LS.get('lb_hide_modal', false)); },
    set(v) { Store.LS.set(this.KEY, !!v); Store.LS.del('lb_hide_modal'); this.apply(); },
    apply() {
      const h = this.on();
      document.body.classList.toggle('hide-modal', h);
      const ic = h
        ? '<path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6C3.9 8.3 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 4.4-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>'
        : '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>';
      document.querySelectorAll('.btn-eye').forEach((b) => {
        const ico = b.classList.contains('ico');
        const t = ico ? '' : b.classList.contains('mini') ? `<span>${h ? 'Modal Tersembunyi' : 'Modal Tampil'}</span>` : ` ${h ? 'Modal Disembunyikan' : 'Modal Tampil'}`;
        if (ico) { const lbl = h ? 'Modal disembunyikan, ketuk untuk tampilkan' : 'Modal tampil, ketuk untuk sembunyikan'; b.setAttribute('aria-label', lbl); b.title = lbl; }
        b.innerHTML = `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic}</svg>${t}`; b.classList.toggle('on', h);
        b.setAttribute('aria-pressed', h);
      });
    },
  };
  document.addEventListener('click', (e) => { if (e.target.closest('.btn-eye')) HideModal.set(!HideModal.on()); });
  HideModal.apply();

  function garansiLabel(g) { return g === 'non' ? 'Non Garansi' : `Garansi ${g === '3' ? 3 : 1} Bulan`; }

  /** Teks info WA untuk unit laptop */
  function stokWAText(it) {
    const lines = [];
    lines.push('*LAPTOP BENGKULU* ✅');
    lines.push('');
    lines.push(`💻 *${(it.nama || '').toUpperCase()}${it.kondisi ? ' ' + it.kondisi.toUpperCase() : ''}*`);
    if (it.deskripsi) lines.push(`_${it.deskripsi}_`);
    lines.push('');
    lines.push('📋 *Spesifikasi:*');
    (it.specs || []).filter((s) => (s.value || '').trim()).forEach((s) => lines.push(`• ${s.label ? s.label + ': ' : ''}${s.value}`));
    lines.push('');
    const coret = Number(it.hargaCoret) > Number(it.harga) ? Number(it.hargaCoret) : 0;
    if (coret) lines.push(`🔥 *PROMO${it.promoLabel ? ' ' + String(it.promoLabel).toUpperCase() : ''}*: ~${rp(coret)}~ → *${rp(it.harga)}*${it.promoSampai ? ` (s/d ${new Date(it.promoSampai + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'long' })})` : ''}`);
    else lines.push(`💰 *Harga: ${rp(it.harga)}*`);
    if (kat(it) !== 'laptop') {
      lines.push(`📦 Stok: ${Number(it.qty) || 0} ${kat(it) === 'printer' ? 'unit' : 'pcs'}`);
      if (it.garansi && it.garansi !== 'non') lines.push(`🛡️ Garansi Toko ${it.garansi === '3' ? 3 : 1} Bulan`);
    } else if (it.garansi === 'non') lines.push('🔎 Unit lulus QC & siap pakai (Non-Garansi, cek sepuasnya di tempat)');
    else lines.push(`🛡️ Garansi Toko Amanah: Mesin & Part (${it.part || 'SSD, LCD, RAM, Baterai'}) ${it.garansi === '3' ? 3 : 1} Bulan`);
    lines.push('');
    lines.push(`📞 Hubungi/WA: ${TOKO.wa} (Fast Respon)`);
    lines.push(`📱 TikTok & IG: @${TOKO.tiktok} | FB: ${TOKO.fb}`);
    return lines.join('\n');
  }

  // ---------- navigasi tab ----------
  const TITLES = { poster: 'Poster Katalog', stok: 'Stok Barang', cctv: 'RAB CCTV', nota: 'Nota & Servis', setelan: 'Opsi' };
  const NAV_IC = {
    poster: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="9" cy="8.5" r="1.8"/><path d="M4 16l5-5 4 4 2-2 5 5"/></svg>',
    stok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="10" rx="1.5"/><path d="M2 18h20"/></svg>',
    cctv: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7l13-3 2 6-13 3z"/><path d="M17.5 8.5l3.5-1v5l-3 .5"/><path d="M8 12.5l1 4H4v4"/></svg>',
    setelan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    nota: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h12v20l-3-2-3 2-3-2-3 2z"/><path d="M9 7h6M9 11h6M9 15h4"/></svg>',
  };
  // Pindah tab hanya mengubah state di memori: TANPA history.pushState / hash, sehingga tombol Kembali
  // Android tidak menelusuri riwayat tab (lihat handleAndroidBack).
  let current = 'poster';
  const TAB_KEY = 'lb_tab_terakhir';
  // ---------- Mode Posting (per perangkat): untuk yang bantu posting ke medsos, Nota & CCTV disembunyikan ----------
  const MODE_KEY = 'dev_mode_app';
  const TAB_POSTING = ['poster', 'stok', 'setelan'];
  const modePosting = () => Store.LS.get(MODE_KEY, 'lengkap') === 'posting';
  document.body.classList.toggle('mode-posting', modePosting());
  /** tab boleh dibuka di mode sekarang? */
  const bolehTab = (tab) => !modePosting() || TAB_POSTING.includes(tab);
  function show(tab) {
    if (tab === current || !TITLES[tab]) return;
    if (!bolehTab(tab)) { toast('Bagian ini tertutup di Mode Posting'); return; }
    current = tab;
    Store.LS.set(TAB_KEY, tab);
    $$('.tab').forEach((t) => t.classList.toggle('active', t.id === 'tab-' + tab));
    $$('.nav-btn').forEach((b) => {
      const on = b.dataset.tab === tab;
      b.classList.toggle('active', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    $('#tbTitle').textContent = TITLES[tab];
    window.scrollTo(0, 0);
    document.dispatchEvent(new CustomEvent('tabshow', { detail: tab }));
  }
  /** dipanggil boot.js setelah semua modul siap: buka lagi tab yang terakhir dipakai */
  function restoreTab() {
    const t = Store.LS.get(TAB_KEY, 'poster');
    if (current === 'poster' && t && t !== 'poster' && TITLES[t] && bolehTab(t)) show(t);
  }
  $$('.nav-btn').forEach((b) => {
    b.querySelector('.ni').innerHTML = NAV_IC[b.dataset.tab];
    b.addEventListener('click', () => show(b.dataset.tab));
  });
  /** angka kecil di ikon menu bawah (0 = sembunyi) */
  function navBadge(tab, n, judul) {
    const b = $(`.nav-btn[data-tab="${tab}"]`); if (!b) return;
    let el = b.querySelector('.nav-badge');
    if (!n) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('span'); el.className = 'nav-badge'; b.querySelector('.ni').appendChild(el); }
    el.textContent = n > 99 ? '99+' : String(n);
    el.title = judul || '';
  }
  // tinggi bar atas → dipakai baris cari yang menempel (Stok)
  const tbH = () => document.documentElement.style.setProperty('--tb-h', ($('.topbar').offsetHeight || 56) + 'px');
  tbH(); window.addEventListener('resize', tbH);

  // ---------- lihat layar penuh + zoom (pratinjau poster) ----------
  let penuh = null;
  /** tampilkan salinan elemen (lebar asli W px) di layar penuh: cubit / ketuk 2x / tombol untuk zoom */
  function lihatPenuh(src, W) {
    if (!src) return;
    tutupPenuh();
    W = W || src.offsetWidth || 1080;
    const H = src.offsetHeight || W;
    const salin = src.cloneNode(true);
    salin.removeAttribute('id'); salin.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id'));
    salin.style.width = W + 'px';
    const ov = document.createElement('div');
    ov.className = 'penuh'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Pratinjau layar penuh');
    ov.innerHTML = `<div class="penuh-area"><div class="penuh-box"><div class="penuh-skala"></div></div></div>
      <div class="penuh-bar"><button type="button" data-z="-" aria-label="Perkecil">−</button><button type="button" data-z="pas" class="pz">Pas</button><button type="button" data-z="+" aria-label="Perbesar">+</button><button type="button" data-z="x" aria-label="Tutup">✕</button></div>`;
    const area = ov.querySelector('.penuh-area'), box = ov.querySelector('.penuh-box'), sk = ov.querySelector('.penuh-skala');
    sk.appendChild(salin);
    document.body.appendChild(ov);
    document.body.classList.add('penuh-buka');
    const pas = () => Math.min(area.clientWidth / W, area.clientHeight / H) || 0.3;
    let k = pas();
    /** ubah skala, titik (cx, cy) di layar tetap di tempat */
    const setK = (nk, cx, cy) => {
      const lo = pas() * 0.9, hi = 3;
      nk = Math.max(lo, Math.min(hi, nk));
      const r = area.getBoundingClientRect();
      cx = cx == null ? r.width / 2 : cx - r.left; cy = cy == null ? r.height / 2 : cy - r.top;
      const px = (area.scrollLeft + cx - box.offsetLeft) / k, py = (area.scrollTop + cy - box.offsetTop) / k;
      k = nk;
      sk.style.transform = `scale(${k})`;
      box.style.width = Math.round(W * k) + 'px'; box.style.height = Math.round(H * k) + 'px';
      area.scrollLeft = px * k + box.offsetLeft - cx; area.scrollTop = py * k + box.offsetTop - cy;
      ov.querySelector('.pz').textContent = Math.abs(k - pas()) < 0.01 ? 'Pas' : Math.round(k * 100 / pas()) + '%';
    };
    setK(k);
    ov.querySelector('.penuh-bar').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-z]'); if (!b) return;
      const z = b.dataset.z;
      if (z === 'x') tutupPenuh(); else if (z === 'pas') setK(pas()); else setK(k * (z === '+' ? 1.5 : 1 / 1.5));
    });
    // ketuk 2x: perbesar di titik itu / kembali pas layar
    let tAkhir = 0;
    area.addEventListener('click', (e) => {
      const now = Date.now();
      if (now - tAkhir < 320) { setK(k > pas() * 1.2 ? pas() : pas() * 2.5, e.clientX, e.clientY); tAkhir = 0; } else tAkhir = now;
    });
    // cubit 2 jari
    let cubit = null;
    const jarak = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    area.addEventListener('touchstart', (e) => { if (e.touches.length === 2) cubit = { d: jarak(e.touches), k }; }, { passive: true });
    area.addEventListener('touchmove', (e) => {
      if (!cubit || e.touches.length !== 2) return;
      e.preventDefault();
      setK(cubit.k * jarak(e.touches) / cubit.d, (e.touches[0].clientX + e.touches[1].clientX) / 2, (e.touches[0].clientY + e.touches[1].clientY) / 2);
    }, { passive: false });
    area.addEventListener('touchend', (e) => { if (e.touches.length < 2) cubit = null; });
    area.addEventListener('wheel', (e) => { if (!e.ctrlKey) return; e.preventDefault(); setK(k * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX, e.clientY); }, { passive: false });
    penuh = ov;
    ov.querySelector('[data-z="x"]').focus();
  }
  function tutupPenuh() {
    if (!penuh) return false;
    penuh.remove(); penuh = null; document.body.classList.remove('penuh-buka');
    return true;
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') tutupPenuh(); });

  // ---------- geser layar kiri / kanan untuk pindah tab (HP) ----------
  const URUTAN = ['poster', 'stok', 'cctv', 'nota', 'setelan'];
  (function geserTab() {
    let x0 = 0, y0 = 0, t0 = 0, aktif = false;
    const bisaGeserSendiri = (el) => {
      for (; el && el !== document.body; el = el.parentElement) {
        if (el.matches('input, textarea, select, [contenteditable], .no-swipe, .preview-wrap, canvas')) return true;
        if (el.scrollWidth > el.clientWidth + 4) { const o = getComputedStyle(el).overflowX; if (o === 'auto' || o === 'scroll') return true; }
      }
      return false;
    };
    const main = $('#main');
    main.addEventListener('touchstart', (e) => {
      aktif = e.touches.length === 1 && !document.body.classList.contains('noscroll') && !bisaGeserSendiri(e.target);
      if (!aktif) return;
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now();
    }, { passive: true });
    main.addEventListener('touchend', (e) => {
      if (!aktif) return; aktif = false;
      const t = e.changedTouches[0]; const dx = t.clientX - x0, dy = t.clientY - y0;
      if (Date.now() - t0 > 700 || Math.abs(dx) < 80 || Math.abs(dx) < Math.abs(dy) * 2.2) return;
      if (Store.LS.get('dev_geser_tab', true) === false) return;
      const urut = URUTAN.filter(bolehTab);
      const i = urut.indexOf(current) + (dx < 0 ? 1 : -1);
      if (i < 0 || i >= urut.length) return;
      const ke = urut[i];
      show(ke);
      const m = $('#main'); m.classList.remove('geser-kiri', 'geser-kanan'); void m.offsetWidth; m.classList.add(dx < 0 ? 'geser-kiri' : 'geser-kanan');
    }, { passive: true });
  })();
  $('#tbLogo').innerHTML = ICONS.LOGO_LB;

  // ---------- tombol Kembali Android ----------
  // Penangan modal didaftarkan modul lain (sheet, pratinjau, proses batch). Urutan: terakhir didaftarkan = dicek dulu.
  // true  = ada modal/pratinjau/dialog yang ditutup (Android tidak keluar)
  // false = tidak ada modal → Android menerapkan "tekan 2x untuk keluar". Tab TIDAK pernah ditelusuri mundur.
  const backHandlers = [];
  function onBack(fn) { backHandlers.unshift(fn); }
  onBack(() => tutupPenuh());
  window.handleAndroidBack = function () {
    for (const fn of backHandlers) { try { if (fn()) return true; } catch (e) { console.error(e); } }
    if (!$('#loading').hidden) return true; // sedang memproses: jangan keluar
    return false;
  };
  window.appBack = window.handleAndroidBack; // nama lama

  // ---------- brand laptop (deteksi otomatis dari nama; field "brand" opsional untuk override) ----------
  const BRAND_RULES = [
    ['Lenovo', /\b(LENOVO|THINKPAD|IDEAPAD|THINKBOOK|YOGA|LEGION|LOQ)\b/],
    ['Dell', /\b(DELL|LATITUDE|INSPIRON|VOSTRO|XPS|PRECISION|ALIENWARE)\b/],
    ['HP', /\b(HP|HEWLETT|ELITEBOOK|PROBOOK|PAVILION|ENVY|OMEN|VICTUS|ZBOOK|SPECTRE|COMPAQ|CHROMEBOOK HP)\b/],
    ['Acer', /\b(ACER|ASPIRE|SWIFT|NITRO|PREDATOR|TRAVELMATE|EXTENSA)\b/],
    ['ASUS', /\b(ASUS|VIVOBOOK|ZENBOOK|ROG|TUF|EXPERTBOOK|EEEPC|STRIX)\b/],
    ['Apple', /\b(APPLE|MACBOOK|IMAC)\b/],
    ['MSI', /\b(MSI)\b/],
    ['Toshiba', /\b(TOSHIBA|DYNABOOK|PORTEGE|TECRA|SATELLITE)\b/],
    ['Microsoft', /\b(MICROSOFT|SURFACE)\b/],
    ['Samsung', /\b(SAMSUNG|GALAXY BOOK)\b/],
    ['Fujitsu', /\b(FUJITSU|LIFEBOOK)\b/],
    ['Panasonic', /\b(PANASONIC|TOUGHBOOK)\b/],
    ['Axioo', /\b(AXIOO)\b/], ['Advan', /\b(ADVAN)\b/], ['Huawei', /\b(HUAWEI|MATEBOOK)\b/], ['Xiaomi', /\b(XIAOMI|REDMIBOOK)\b/],
    ['Infinix', /\b(INFINIX|INBOOK)\b/], ['Sony', /\b(SONY|VAIO)\b/], ['Zyrex', /\b(ZYREX)\b/],
    ['Epson', /\b(EPSON)\b/], ['Canon', /\b(CANON|PIXMA)\b/], ['Brother', /\b(BROTHER)\b/],
  ];
  const BRAND_LAIN = 'Lainnya';
  function detectBrand(nama) {
    const t = ' ' + String(nama || '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ') + ' ';
    const hit = BRAND_RULES.find(([, re]) => re.test(t));
    return hit ? hit[0] : BRAND_LAIN;
  }
  /** brand unit: field "brand" (override manual) → deteksi dari nama → "Lainnya" */
  function brandOf(it) {
    const b = String((it && it.brand) || '').trim();
    if (b) { const known = BRAND_RULES.find(([n]) => n.toUpperCase() === b.toUpperCase()); return known ? known[0] : b; }
    return detectBrand(it && it.nama);
  }

  // ---------- ringkasan spek pendek: prosesor · ram · penyimpanan ----------
  const SPEC_MATCH = {
    prosesor: (s) => s.icon === 'cpu' || /proses|cpu|processor/i.test(s.label || ''),
    ram: (s) => s.icon === 'ram' || /^\s*ram\b|memori/i.test(s.label || ''),
    penyimpanan: (s) => s.icon === 'ssd' || s.icon === 'hdd' || /penyimpanan|storage|ssd|hdd|nvme/i.test(s.label || ''),
    layar: (s) => s.icon === 'layar' || /layar|display|screen/i.test(s.label || ''),
    grafis: (s) => s.icon === 'gpu' || /grafis|gpu|vga|graphic/i.test(s.label || ''),
  };
  function specVal(it, k) {
    const sp = ((it && it.specs) || []).filter((s) => String(s.value || '').trim());
    const hit = SPEC_MATCH[k] ? sp.find(SPEC_MATCH[k]) : null;
    if (hit) return String(hit.value).trim();
    const direct = it && it[k]; // data impor lama berbentuk kolom
    return direct ? String(direct).trim() : '';
  }
  const shortCpu = (v) => String(v || '').replace(/\([^)]*\)/g, ' ').replace(/\b(Intel|AMD|Processor|Prosesor|CPU|®|™)\b/gi, ' ')
    .replace(/\bCore\s+(?=i\d)/i, '').replace(/\s+/g, ' ').trim();
  const shortTxt = (v, max) => { const t = String(v || '').replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim(); return t.length > max ? t.slice(0, max - 1) + '…' : t; };
  /** 1 baris spek pendek, mis. "i5-8365U · 8GB DDR4 · SSD 256GB" */
  function spekPendek(it) {
    return [shortTxt(shortCpu(specVal(it, 'prosesor')), 22), shortTxt(specVal(it, 'ram'), 14), shortTxt(specVal(it, 'penyimpanan'), 16)].filter(Boolean).join(' · ');
  }

  // ---------- bagikan banyak gambar sekaligus (Batch Poster) ----------
  /** list = [{ dataUrl, name }]. Android: ACTION_SEND_MULTIPLE image/png. Browser: Web Share (files) → unduh berurutan. */
  async function shareImages(list, text) {
    if (!list.length) return 'KOSONG';
    if (isApp && window.AndroidBridge.commitShareBatch) {
      window.AndroidBridge.beginShareBatch();
      for (const x of list) {
        const r = window.AndroidBridge.addShareFile(x.dataUrl, x.name);
        if (r !== 'OK') { toast(r); return r; }
        await new Promise((res) => setTimeout(res, 20));
      }
      return window.AndroidBridge.commitShareBatch(text || '');
    }
    try {
      const files = [];
      for (const x of list) { const blob = await (await fetch(x.dataUrl)).blob(); files.push(new File([blob], x.name, { type: 'image/png' })); }
      if (navigator.canShare && navigator.canShare({ files })) { await navigator.share({ files, text: text || '' }); return 'OK'; }
    } catch (e) { if (e && e.name === 'AbortError') return 'BATAL'; }
    for (const x of list) { await saveImage(x.dataUrl, x.name); await new Promise((res) => setTimeout(res, 350)); }
    toast(`${list.length} poster diunduh, kirim manual lewat WhatsApp`);
    return 'OK';
  }

  // ---------- ambil URL eksternal (Cari Foto Produk) ----------
  // APK: lewat jembatan Android (tanpa batasan CORS). Browser/PWA: fetch biasa (bisa diblokir CORS → pakai cadangan).
  const httpWait = new Map();
  window.__lbHttp = (id, status, mime, b64) => { const cb = httpWait.get(id); httpWait.delete(id); if (cb) cb({ status, mime, b64 }); };
  /** → { status, mime, blob }  (throw bila gagal jaringan / CORS) */
  async function fetchExternal(url, headers) {
    if (isApp && window.AndroidBridge.httpGet) {
      const id = Store.uid();
      const r = await new Promise((res, rej) => {
        const t = setTimeout(() => { httpWait.delete(id); rej(new Error('waktu habis')); }, 40000);
        httpWait.set(id, (v) => { clearTimeout(t); res(v); });
        window.AndroidBridge.httpGet(id, url, JSON.stringify(headers || {}));
      });
      if (r.status <= 0) throw new Error(String(r.mime || '').replace(/^error\//, '') || 'gagal mengambil data');
      const bin = atob(r.b64 || ''); const u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      return { status: r.status, mime: r.mime, blob: new Blob([u8], { type: String(r.mime || '').split(';')[0] }) };
    }
    let res;
    try { res = await fetch(url, { headers: headers || {}, mode: 'cors', credentials: 'omit' }); }
    catch (e) { const err = new Error('diblokir browser (CORS) atau tidak ada koneksi'); err.cors = true; throw err; }
    return { status: res.status, mime: res.headers.get('content-type') || '', blob: await res.blob() };
  }

  // ---------- tanda "sudah diposting" (unit laptop) ----------
  // it.diposting = waktu terakhir unit diposting ke medsos (poster satuan atau katalog grid)
  const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const hariLalu = (t) => { const a = new Date(t), b = new Date(); a.setHours(0, 0, 0, 0); b.setHours(0, 0, 0, 0); return Math.round((b - a) / 864e5); };
  /** "hari ini" | "kemarin" | "3 hari lalu" ('' bila belum pernah) */
  function postLabel(it) {
    if (!it || !it.diposting) return '';
    const n = hariLalu(it.diposting);
    return n <= 0 ? 'hari ini' : n === 1 ? 'kemarin' : `${n} hari lalu`;
  }
  const postTgl = (it) => { if (!it || !it.diposting) return ''; const d = new Date(it.diposting); return `${d.getDate()} ${BULAN[d.getMonth()]}`; };
  /** tanda "poster sudah disimpan/dikirim" (it.posterSimpan = waktu terakhir) */
  function simpanLabel(it) {
    if (!it || !it.posterSimpan) return '';
    const n = hariLalu(it.posterSimpan);
    return n <= 0 ? 'hari ini' : n === 1 ? 'kemarin' : `${n} hari lalu`;
  }
  /** tandai (on=true) atau hapus tanda poster disimpan untuk banyak unit sekaligus (tanpa masuk riwayat) */
  function tandaiSimpan(ids, on) {
    let n = 0;
    ids.forEach((id) => {
      const it = Stok.get(id); if (!it) return;
      if (on) it.posterSimpan = Date.now(); else if (it.posterSimpan) delete it.posterSimpan; else return;
      Stok.upsert(it, { silent: true }); n++;
    });
    if (n) document.dispatchEvent(new CustomEvent('stokchange'));
    return n;
  }
  /** tandai (on=true) atau batalkan tanda diposting untuk banyak unit sekaligus */
  function tandaiPosting(ids, on) {
    let n = 0;
    ids.forEach((id) => {
      const it = Stok.get(id); if (!it) return;
      if (on) it.diposting = Date.now(); else if (it.diposting) delete it.diposting; else return;
      Stok.upsert(it); n++;
    });
    if (n) document.dispatchEvent(new CustomEvent('stokchange'));
    return n;
  }

  /** id stok yang ada di nota aktif (bukan VOID) */
  function notaStokIds() {
    const s = new Set();
    (Store.LS.get('lb_nota_riwayat', []) || []).forEach((n) => { if (!n.voidedAt) (n.items || []).forEach((i) => { if (i.stokId) s.add(i.stokId); }); });
    return s;
  }
  /** unit laku di toko bos (bukan penjualan sendiri). Data lama tanpa tanda: di toko bos dan gak ada nota = laku di toko bos */
  function lakuDiBos(x, ids) {
    if (!x || x.status !== 'terjual') return false;
    if (x.lakuDi) return x.lakuDi === 'bos';
    return x.lokasi === 'bos' && !(ids || notaStokIds()).has(x.id);
  }
  // ---------- harga jual otomatis laptop (Opsi → Harga Jual Otomatis) ----------
  const HARGA_AUTO_KEY = 'lb_harga_auto';
  const hargaAutoCfg = () => Object.assign({ on: true, persen: 7 }, Store.LS.get(HARGA_AUTO_KEY, {}) || {});
  /** modal + untung (%), dibulatkan ke atas ke 50 ribu; 0 bila dimatikan atau modal kosong */
  function hargaOtomatis(modal) {
    const c = hargaAutoCfg(), m = Number(modal) || 0;
    if (!c.on || m <= 0) return 0;
    return Math.ceil((m * (1 + (Number(c.persen) || 0) / 100)) / 50000) * 50000;
  }

  window.App = {
    $, $$, esc, num, rp, harga, hargaSingkat, fmtAngka, bindRupiahInput, toast, loading, saveImage, shareImage, saveText, saveFile, shareFile, openWA, waNumber,
    fileStamp, slug, elementToPNG, Stok, Changes, Device, HideModal, KATEGORI, kat, tersedia, stokWAText, garansiLabel, show, restoreTab, navBadge, lihatPenuh, tutupPenuh, TOKO, isApp,
    onBack, brandOf, detectBrand, modePosting, bolehTab, MODE_KEY, BRAND_LAIN, specVal, spekPendek, shareImages, fetchExternal, postLabel, postTgl, tandaiPosting, simpanLabel, tandaiSimpan,
    notaStokIds, lakuDiBos, hargaOtomatis, hargaAutoCfg, HARGA_AUTO_KEY,
    get currentTab() { return current; },
  };
})();
