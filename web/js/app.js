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
  function bindRupiahInput(el, onChange) {
    const fmt = () => {
      const n = num(el.value);
      el.value = n ? n.toLocaleString('id-ID').replace(/,/g, '.') : (el.value.trim() === '' ? '' : '0');
    };
    el.addEventListener('input', () => { const pos = el.value.length; fmt(); onChange && onChange(); });
    fmt();
  }

  // ---------- toast & loading ----------
  let toastT;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600);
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
  const PRICE_FIELDS = ['harga', 'hargaModal', 'modal_kib', 'harga_user'];
  const IGNORE_FIELDS = ['id', 'created', 'updated', 'photoId'];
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
        const STATUS_FIELDS = ['status', 'qty'];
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
      document.querySelectorAll('.btn-eye').forEach((b) => { b.textContent = h ? '🙈 Modal Disembunyikan' : '👁 Modal Tampil'; b.classList.toggle('on', h); });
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
    lines.push(`💰 *Harga: ${rp(it.harga)}*`);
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
  let current = 'poster';
  const history = [];
  function show(tab, fromBack) {
    if (tab === current) return;
    if (!fromBack) history.push(current);
    current = tab;
    $$('.tab').forEach((t) => t.classList.toggle('active', t.id === 'tab-' + tab));
    $$('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    $('#tbTitle').textContent = TITLES[tab];
    window.scrollTo(0, 0);
    document.dispatchEvent(new CustomEvent('tabshow', { detail: tab }));
  }
  $$('.nav-btn').forEach((b) => {
    b.querySelector('.ni').innerHTML = NAV_IC[b.dataset.tab];
    b.addEventListener('click', () => show(b.dataset.tab));
  });
  $('#tbLogo').innerHTML = ICONS.LOGO_LB;

  // dipanggil oleh tombol Kembali Android
  window.appBack = function () {
    if (document.body.classList.contains('locked')) return false;
    if (!$('#loading').hidden) return true;
    const t = history.pop();
    if (t) { show(t, true); return true; }
    return false;
  };

  window.App = {
    $, $$, esc, num, rp, bindRupiahInput, toast, loading, saveImage, shareImage, saveText, saveFile, shareFile, openWA, waNumber,
    fileStamp, slug, elementToPNG, Stok, Changes, Device, HideModal, KATEGORI, kat, tersedia, stokWAText, garansiLabel, show, TOKO, isApp,
  };
})();
