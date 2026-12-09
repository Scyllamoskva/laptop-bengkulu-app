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

  // ---------- data stok ----------
  const STOK_KEY = 'lb_stok_v1';
  const Stok = {
    all() { return Store.LS.get(STOK_KEY, []); },
    save(list) { return Store.LS.set(STOK_KEY, list); },
    get(id) { return this.all().find((x) => x.id === id); },
    upsert(item) {
      const list = this.all();
      const i = list.findIndex((x) => x.id === item.id);
      item.updated = Date.now();
      if (i >= 0) list[i] = item; else { item.created = Date.now(); list.unshift(item); }
      this.save(list);
      return item;
    },
    remove(id) { this.save(this.all().filter((x) => x.id !== id)); Store.Photos.del(id); },
  };
  if (!Store.LS.get('lb_seeded_v1', false)) {
    const now = Date.now();
    const seeded = (window.SEED_STOK || []).map((x, i) => Object.assign({ id: 'seed' + i, status: 'ready', created: now - i * 1000, updated: now - i * 1000 }, x));
    if (!Stok.all().length) Stok.save(seeded);
    Store.LS.set('lb_seeded_v1', true);
  }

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
    if (it.garansi === 'non') lines.push('🔎 Unit lulus QC & siap pakai (Non-Garansi, cek sepuasnya di tempat)');
    else lines.push(`🛡️ Garansi Toko Amanah: Mesin & Part (${it.part || 'SSD, LCD, RAM, Baterai'}) ${it.garansi === '3' ? 3 : 1} Bulan`);
    lines.push('');
    lines.push(`📞 Hubungi/WA: ${TOKO.wa} (Fast Respon)`);
    lines.push(`📱 TikTok & IG: @${TOKO.tiktok} | FB: ${TOKO.fb}`);
    return lines.join('\n');
  }

  // ---------- navigasi tab ----------
  const TITLES = { poster: 'Poster Katalog', stok: 'Stok Laptop', cctv: 'RAB CCTV', nota: 'Nota Penjualan', setelan: 'Pengaturan' };
  const NAV_IC = {
    poster: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="9" cy="8.5" r="1.8"/><path d="M4 16l5-5 4 4 2-2 5 5"/></svg>',
    stok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="10" rx="1.5"/><path d="M2 18h20"/></svg>',
    cctv: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7l13-3 2 6-13 3z"/><path d="M17.5 8.5l3.5-1v5l-3 .5"/><path d="M8 12.5l1 4H4v4"/></svg>',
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
    fileStamp, slug, elementToPNG, Stok, stokWAText, garansiLabel, show, TOKO, isApp,
  };
})();
