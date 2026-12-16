/* Katalog Online: terbitkan stok laptop ke halaman publik (Cloudflare Worker, lihat worker/index.js).
 * Yang dikirim HANYA data publik: nama, spek, garansi, harga jual (kecuali yang SOLD), foto, status.
 * Modal, harga bos, sumber barang, SN, catatan internal TIDAK PERNAH ikut. */
(function () {
  'use strict';
  const K = 'lb_katalog';
  const SOLD_HARI = 7, ARSIP_HARI = 90, DAY = 86400000, MAX_SISI = 1080;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const toast = (m, u, a) => App.toast(m, u, a);

  const cfg = () => Object.assign({ url: '', kunci: '', auto: true, at: '', n: 0, err: '', kotor: false }, Store.LS.get(K, {}) || {});
  const simpan = (patch) => { const c = Object.assign(cfg(), patch); Store.LS.set(K, c); return c; };

  /** alamat → origin bersih (https://x.workers.dev), '' bila tidak valid */
  function normUrl(v) {
    let t = String(v || '').trim();
    if (!t) return '';
    if (!/^https?:\/\//i.test(t)) t = 'https://' + t;
    try { const u = new URL(t); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? u.origin : ''; } catch (e) { return ''; }
  }
  /** aplikasi yang dibuka dari hosting Cloudflare: alamatnya sudah alamat katalog */
  function urlDefault() {
    const l = window.location;
    if (!/^https?:$/.test(l.protocol) || /appassets\.androidplatform\.net|github\.io$|^localhost$|^127\./.test(l.hostname)) return '';
    return l.origin;
  }
  const alamat = () => cfg().url || urlDefault();
  function kunciBaru() {
    const b = new Uint8Array(24); crypto.getRandomValues(b);
    return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  }

  // ---------- data publik ----------
  /** status di katalog: 'ready' | 'dipesan' | 'sold' (laku ≤ 7 hari) | null (tidak tampil) */
  function statusPublik(it, now) {
    if (App.kat(it) !== 'laptop' || it.deletedAt) return null;
    if (it.status === 'terjual') return it.terjualAt && (now || Date.now()) - it.terjualAt <= SOLD_HARI * DAY ? 'sold' : null;
    return it.dipesanAt ? 'dipesan' : 'ready';
  }
  const cpuFam = (it) => { try { const c = App.Brosur && App.Brosur.cpuKey(App.specVal(it, 'prosesor') || it.nama); return c ? c.fam : null; } catch (e) { return null; } };
  const ramGB = (it) => { try { return App.Brosur ? App.Brosur.gbKey(App.specVal(it, 'ram')) : null; } catch (e) { return null; } };
  /** 3 unit READY yang paling mirip (prosesor sekelas, RAM sama, harga dekat) */
  function mirip(it, pool) {
    const h = Number(it.harga) || 0, f = cpuFam(it), r = ramGB(it);
    return pool.filter((x) => x.id !== it.id && Number(x.harga) > 0).map((x) => {
      let s = 0;
      if (f && cpuFam(x) === f) s += 2;
      if (r && ramGB(x) === r) s += 1;
      if (h) s -= Math.min(3, (Math.abs((Number(x.harga) || 0) - h) / h) * 4);
      return { x, s };
    }).sort((a, b) => b.s - a.s).slice(0, 3).filter((o) => o.s > -2).map((o) => o.x.id.toLowerCase());
  }
  const garansiTx = (g) => (g === 'non' ? '' : g === '3' ? '3 Bulan' : '1 Bulan');
  function promoAktif(it) {
    if (!(Number(it.hargaCoret) > Number(it.harga))) return false;
    if (!it.promoSampai) return true;
    return new Date(it.promoSampai + 'T23:59:59').getTime() >= Date.now();
  }
  const KODE = /^[a-z0-9]{6,20}$/;
  /** paket data yang dikirim ke server (tanpa modal / data internal) */
  function bangun(now) {
    now = now || Date.now();
    const lap = App.Stok.all().filter((it) => App.kat(it) === 'laptop' && KODE.test(String(it.id).toLowerCase()));
    const ready = lap.filter((it) => statusPublik(it, now) === 'ready');
    const units = [], arsip = [];
    lap.forEach((it) => {
      const st = statusPublik(it, now);
      const kode = String(it.id).toLowerCase();
      if (!st) {
        if (it.status === 'terjual' && it.terjualAt && now - it.terjualAt <= ARSIP_HARI * DAY) arsip.push({ kode, nama: [it.nama, it.kondisi].filter(Boolean).join(' '), mirip: mirip(it, ready) });
        return;
      }
      const u = {
        kode, nama: [it.nama, it.kondisi].filter(Boolean).join(' '), spek: App.spekPendek(it) || '', brand: App.brandOf(it) || '',
        specs: (it.specs || []).filter((s) => String(s.value || '').trim()).map((s) => ({ label: s.label || '', value: s.value })),
        garansi: garansiTx(it.garansi), deskripsi: it.deskripsi || '', status: st,
        imgs: [it.photoId].concat(it.photoIds || []).filter(Boolean).slice(0, 5),
      };
      if (st === 'sold') { u.soldAt = new Date(it.terjualAt).toISOString(); u.mirip = mirip(it, ready); }
      else {
        u.harga = Number(it.harga) || 0;
        if (promoAktif(it)) { u.hargaCoret = Number(it.hargaCoret); u.promo = it.promoLabel ? String(it.promoLabel).toUpperCase() : 'PROMO'; }
      }
      units.push(u);
    });
    const T = App.TOKO || {};
    return { toko: { nama: T.nama || 'Laptop Bengkulu', wa: T.waIntl || '', waTampil: T.wa || '', ig: T.ig || '', tiktok: T.tiktok || '' }, units, arsip };
  }
  /** alamat rahasia aplikasi web di server katalog: /app- + 16 huruf awal SHA-256 kunci */
  async function alamatApp() {
    const c = cfg(), a = alamat();
    if (!a || !c.kunci || !c.at) return '';
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(c.kunci));
    return `${a}/app-${[...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 16)}/`;
  }
  const linkUnit = (it) => { const c = cfg(), a = alamat(); return a && c.at && it && App.kat(it) === 'laptop' ? `${a}/u/${String(it.id).toLowerCase()}` : ''; };

  // ---------- kirim ke server ----------
  async function panggil(path, opt) {
    let res;
    try { res = await fetch(alamat() + path, opt); } catch (e) { throw new Error('Gak bisa nyambung ke alamat katalog. Cek internet dan alamatnya.'); }
    let body = null; try { body = await res.json(); } catch (e) { /* bukan JSON */ }
    if (!res.ok) {
      if (res.status === 403) throw new Error('Kunci katalog gak cocok dengan server. Katalog ini sudah diterbitkan dari HP lain.');
      if (res.status === 404 || (!body && res.status < 500)) throw new Error('Alamat ini belum punya katalog. Pastikan alamatnya alamat Cloudflare (….workers.dev) dan versi terbaru sudah ke-deploy.');
      throw new Error((body && body.error) || `Server menolak (${res.status}).`);
    }
    return body || {};
  }
  function dataUrlKeBlob(d) {
    const m = /^data:([^;,]+)(;base64)?,(.*)$/.exec(d || ''); if (!m) return null;
    const raw = m[2] ? atob(m[3]) : decodeURIComponent(m[3]);
    const b = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i);
    return new Blob([b], { type: m[1] });
  }
  /** perkecil foto (sisi terpanjang 1080 px) supaya katalog cepat dibuka; gagal → foto asli */
  async function perkecil(d) {
    try {
      const img = await new Promise((ok, no) => { const i = new Image(); const t = setTimeout(no, 5000); i.onload = () => { clearTimeout(t); ok(i); }; i.onerror = () => { clearTimeout(t); no(); }; i.src = d; });
      const s = Math.min(1, MAX_SISI / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      if (s >= 1 && d.length < 400000) return dataUrlKeBlob(d);
      const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
      const g = c.getContext('2d'); if (!g) return dataUrlKeBlob(d);
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      const blob = await new Promise((ok) => c.toBlob(ok, 'image/webp', 0.82));
      return blob && blob.size && blob.type === 'image/webp' ? blob : dataUrlKeBlob(d);
    } catch (e) { return dataUrlKeBlob(d); }
  }
  let jalan = null, ubah = 0;
  /** terbitkan katalog. onStep(teks) untuk progres. Hasil {n, foto, gagalFoto} */
  async function terbitkan(onStep) {
    if (jalan) return jalan;
    jalan = (async () => {
      const step = onStep || (() => {});
      if (!alamat()) throw new Error('Isi dulu alamat katalog (alamat Cloudflare ….workers.dev).');
      let c = cfg(); if (!c.kunci) c = simpan({ kunci: kunciBaru() });
      const ubah0 = ubah;
      const H = { 'Content-Type': 'application/json', 'X-Katalog-Kunci': c.kunci };
      const data = bangun();
      step('Mengirim data stok…');
      await panggil('/api/katalog', { method: 'POST', headers: H, body: JSON.stringify(data) });
      // foto: kirim yang belum ada di server saja
      const perlu = [...new Set(data.units.reduce((a, u) => a.concat(u.imgs), []))];
      let ada = [];
      if (perlu.length) ada = ((await panggil('/api/katalog/img', { headers: { 'X-Katalog-Kunci': c.kunci } })).ada) || [];
      const kirim = perlu.filter((id) => !ada.includes(id));
      let foto = 0, gagal = 0;
      for (let i = 0; i < kirim.length; i++) {
        step(`Mengunggah foto ${i + 1}/${kirim.length}…`);
        const d = await Store.LaptopPhotos.get(kirim[i]);
        const blob = d && (await perkecil(d));
        if (!blob) { gagal++; continue; }
        try { await panggil('/api/katalog/img/' + kirim[i], { method: 'PUT', headers: { 'Content-Type': blob.type, 'X-Katalog-Kunci': c.kunci }, body: blob }); foto++; } catch (e) { gagal++; }
      }
      const n = data.units.filter((u) => u.status !== 'sold').length;
      simpan({ at: new Date().toISOString(), n, err: gagal ? `${gagal} foto gagal diunggah` : '', kotor: ubah !== ubah0, url: c.url || alamat() });
      if (ubah !== ubah0) setTimeout(() => jadwal(), 0);
      return { n, foto, gagalFoto: gagal, sold: data.units.length - n };
    })();
    try { return await jalan; } finally { jalan = null; }
  }

  // ---------- perbarui otomatis ----------
  let timer = null;
  const bolehOtomatis = () => { const c = cfg(); return !!(c.auto && c.at && alamat() && c.kunci && !App.modePosting()); };
  function jadwal(ms) {
    if (!bolehOtomatis()) return;
    ubah++;
    simpan({ kotor: true });
    clearTimeout(timer);
    timer = setTimeout(otomatis, ms == null ? 30000 : ms);
  }
  async function otomatis() {
    timer = null;
    if (!bolehOtomatis() || !cfg().kotor) return;
    if (navigator.onLine === false) return;
    try { await terbitkan(); } catch (e) { simpan({ err: e.message }); }
    renderInfo();
  }
  // setiap perubahan stok laptop (simpan / hapus / sinkron) → terbitkan ulang 30 detik kemudian
  const up0 = App.Stok.upsert.bind(App.Stok), rm0 = App.Stok.remove.bind(App.Stok);
  App.Stok.upsert = function (item, opt) { const r = up0(item, opt); if (item && App.kat(item) === 'laptop') jadwal(); return r; };
  App.Stok.remove = function (id) { const r = rm0(id); jadwal(); return r; };
  ['syncapplied', 'datarestored'].forEach((ev) => document.addEventListener(ev, () => jadwal()));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && cfg().kotor && !timer) jadwal(5000); });
  window.addEventListener('online', () => { if (cfg().kotor && !timer) jadwal(3000); });
  // unit SOLD hilang dari katalog setelah 7 hari: segarkan sekali sehari saat aplikasi dibuka
  setTimeout(() => { const c = cfg(); if (c.at && Date.now() - new Date(c.at).getTime() > DAY) jadwal(8000); else if (c.kotor) jadwal(8000); }, 4000);

  // ---------- kartu di Opsi ----------
  const tglTx = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };
  function renderInfo() {
    const box = $('#ktInfo'); if (!box) return;
    const c = cfg(), a = alamat();
    const urlEl = $('#ktUrl'); if (urlEl && document.activeElement !== urlEl) urlEl.value = c.url || urlDefault();
    const auto = $('#ktAuto'); if (auto) auto.checked = !!c.auto;
    ['#ktSalin', '#ktBuka', '#ktStat'].forEach((s) => { const b = $(s); if (b) b.disabled = !(a && c.at); });
    if (!c.at) { box.innerHTML = a ? 'Belum pernah diterbitkan.' : 'Isi alamat Cloudflare lu dulu, lalu tekan <b>Terbitkan</b>.'; return; }
    box.innerHTML = `Terakhir terbit ${tglTx(c.at)} • ${c.n} unit tampil${c.kotor ? ' • <b>ada perubahan, nunggu dikirim</b>' : ''}${c.err ? `<br><span class="bad">⚠️ ${esc(c.err)}</span>` : ''}<br>Link: <b>${esc(a)}/k</b>`;
    const sa = $('#ktApp');
    if (sa) alamatApp().then((u) => { sa.hidden = !u; const t = $('#ktAppUrl'); if (t) t.textContent = u; });
  }
  async function salin(teks, pesan) {
    try { await navigator.clipboard.writeText(teks); toast(pesan || 'Link disalin'); } catch (e) { window.prompt('Salin link ini:', teks); }
  }
  function buka(url) { if (App.isApp && window.AndroidBridge.openUrl) window.AndroidBridge.openUrl(url); else window.open(url, '_blank', 'noopener'); }
  // ---------- statistik pengunjung (data anonim dari server katalog) ----------
  const SRC_NAMA = { ig: 'Instagram', tt: 'TikTok', fb: 'Facebook', wa: 'WhatsApp', google: 'Google', lain: 'Situs lain', langsung: 'Link langsung / chat WA' };
  const F_NAMA = { lt3: 'Budget < 3 jt', '3-5': 'Budget 3–5 jt', '5-8': 'Budget 5–8 jt', gt8: 'Budget > 8 jt' };
  const hariWIB = (ms) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 10);
  const jumlah = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0);
  const teratas = (o, n) => Object.entries(o || {}).sort((a, b) => b[1] - a[1]).slice(0, n);
  function gabung(list) {
    const t = { v: 0, c: 0, src: {}, u: {}, w: {}, q: {}, q0: {}, f: {} };
    list.forEach((r) => {
      t.v += r.v || 0; t.c += r.c || 0;
      ['src', 'u', 'w', 'q', 'q0', 'f'].forEach((k) => Object.entries(r[k] || {}).forEach(([a, n]) => { t[k][a] = (t[k][a] || 0) + n; }));
    });
    return t;
  }
  function namaUnit(kode) {
    const it = (App.Stok.all ? App.Stok.all() : []).find((x) => String(x.id).toLowerCase() === kode);
    return it ? it.nama : `Unit ${kode} (udah dihapus)`;
  }
  const baris = (label, n, max, ket) => `<div class="st-row"><div class="st-l"><span>${esc(label)}</span><b>${n}</b></div><div class="st-bar"><i style="width:${max ? Math.max(4, Math.round(n / max * 100)) : 0}%"></i></div>${ket ? `<small>${ket}</small>` : ''}</div>`;
  function htmlStat(data, n, now) {
    const dari = hariWIB(now - (n - 1) * DAY);
    const list = (data.hari || []).filter((r) => r.d >= dari);
    const t = gabung(list);
    const lihat = jumlah(t.u), klik = jumlah(t.w) + t.c;
    if (!t.v && !lihat && !klik) return `<p class="hint">Belum ada pengunjung tercatat dalam ${n} hari terakhir. Data mulai dicatat sejak katalog versi ini aktif. Kunjungan dari HP lu sendiri (lewat tombol Buka) gak dihitung.</p>`;
    let h = `<div class="st-sum"><div><b>${t.v}</b><span>Kunjungan</span></div><div><b>${lihat}</b><span>Unit dilihat</span></div><div><b>${klik}</b><span>Klik WhatsApp</span></div></div>`;
    // kunjungan per hari
    const per = {}; list.forEach((r) => { per[r.d] = r.v || 0; });
    const hari = []; for (let i = n - 1; i >= 0; i--) hari.push(hariWIB(now - i * DAY));
    const maxV = Math.max(1, ...hari.map((d) => per[d] || 0));
    h += `<h4 class="st-h">Kunjungan per hari</h4><div class="st-chart${n > 7 ? ' rapat' : ''}">${hari.map((d) => {
      const v = per[d] || 0; const tgl = Number(d.slice(8));
      return `<div class="st-col" title="${d}: ${v} kunjungan"><em>${v || ''}</em><i style="height:${Math.round(v / maxV * 100)}%"></i><span>${n > 7 && tgl % 5 && tgl !== 1 ? '' : tgl}</span></div>`;
    }).join('')}</div>`;
    const src = teratas(t.src, 7);
    if (src.length) { const m = src[0][1]; h += `<h4 class="st-h">Asal pengunjung</h4>${src.map(([k, v]) => baris(SRC_NAMA[k] || k, v, m)).join('')}`; }
    const unit = teratas(t.u, 10);
    if (unit.length) {
      const m = unit[0][1];
      h += `<h4 class="st-h">Unit paling sering dilihat</h4>${unit.map(([k, v]) => {
        const w = t.w[k] || 0;
        return baris(namaUnit(k), v, m, `💬 ${w} klik WA${v >= 5 && !w ? ' • <span class="st-warn">banyak dilihat, belum ada yang nanya. Cek harga atau fotonya</span>' : ''}`);
      }).join('')}`;
    }
    const daftar = (judul, o, ket) => { const x = teratas(o, 10); if (!x.length) return ''; const m = x[0][1]; return `<h4 class="st-h">${judul}</h4>${ket ? `<p class="hint">${ket}</p>` : ''}${x.map(([k, v]) => baris(F_NAMA[k] || (k.startsWith('b:') ? 'Merek ' + k.slice(2) : k), v, m)).join('')}`; };
    h += daftar('Kata yang dicari', t.q);
    h += daftar('Dicari tapi gak ada hasilnya', t.q0, 'Barang yang dicari orang tapi belum ada di katalog. Bisa jadi ide stok.');
    h += daftar('Filter yang dipilih', t.f);
    h += '<p class="hint mt">Data anonim: gak ada nama, nomor, atau alamat IP pengunjung. Angkanya perkiraan. Kunjungan dari HP lu sendiri (lewat tombol Buka) gak dihitung.</p>';
    return h;
  }
  function bukaStat() {
    let data = null, n = 7;
    App.sheet('Statistik Pengunjung Katalog', '<div id="stIsi"><p class="hint">Memuat data pengunjung…</p></div>', (root) => {
      const isi = root.querySelector('#stIsi');
      const gambar = () => { if (data) isi.innerHTML = htmlStat(data, n, Date.now()); };
      root.querySelectorAll('.st-tab button').forEach((b) => b.addEventListener('click', () => {
        n = Number(b.dataset.n); root.querySelectorAll('.st-tab button').forEach((x) => x.classList.toggle('on', x === b)); gambar();
      }));
      panggil('/api/katalog/stat?hari=30', { headers: { 'X-Katalog-Kunci': cfg().kunci }, cache: 'no-store' })
        .then((d) => { data = d; gambar(); })
        .catch((e) => { isi.innerHTML = `<p class="hint"><span class="bad">⚠️ ${esc(e.message)}</span></p>`; });
    }, { cls: 'st-sheet', top: '<div class="st-tab"><button type="button" data-n="7" class="on">7 hari</button><button type="button" data-n="30">30 hari</button></div>' });
  }

  function pasang() {
    const kt = $('#ktCard'); if (!kt) return;
    $('#ktUrl').addEventListener('change', (e) => {
      const v = e.target.value.trim(); const u = normUrl(v);
      if (v && !u) { toast('Alamat katalog belum benar'); return; }
      if (u && cfg().url && u !== cfg().url) simpan({ url: u, at: '', n: 0, err: '' }); else simpan({ url: u });
      e.target.value = u; renderInfo();
    });
    $('#ktAuto').addEventListener('change', (e) => { simpan({ auto: e.target.checked }); toast(e.target.checked ? 'Katalog diperbarui otomatis tiap stok berubah' : 'Perbarui otomatis dimatikan'); renderInfo(); });
    $('#ktSalin').addEventListener('click', () => { const a = alamat(); if (a) salin(a + '/k', 'Link katalog disalin. Tempel di bio IG / TikTok'); });
    // ?pemilik=1: browser HP ini ditandai sebagai milik toko, kunjungannya gak masuk statistik
    $('#ktBuka').addEventListener('click', () => { const a = alamat(); if (a) buka(a + '/k?pemilik=1'); });
    $('#ktStat').addEventListener('click', bukaStat);
    $('#ktSalinApp').addEventListener('click', async () => { const u = await alamatApp(); if (u) salin(u, 'Alamat rahasia aplikasi web disalin. Jangan dibagikan'); });
    $('#ktTerbit').addEventListener('click', async (e) => {
      const b = e.currentTarget, lbl = b.textContent;
      const v = $('#ktUrl').value.trim();
      if (v) { const u = normUrl(v); if (!u) { toast('Alamat katalog belum benar'); return; } if (u !== cfg().url) simpan({ url: u }); }
      b.disabled = true;
      try {
        const r = await terbitkan((t) => { b.textContent = t; });
        toast(`Katalog terbit: ${r.n} unit${r.sold ? `, ${r.sold} SOLD` : ''}${r.foto ? `, ${r.foto} foto baru` : ''}${r.gagalFoto ? ` (${r.gagalFoto} foto gagal)` : ''}`, null, { teks: 'Salin link', fn: () => salin(alamat() + '/k', 'Link katalog disalin') });
      } catch (err) { simpan({ err: err.message }); toast(err.message); }
      b.disabled = false; b.textContent = lbl; renderInfo();
    });
    renderInfo();
  }
  pasang();
  ['tabshow', 'stokchange'].forEach((ev) => document.addEventListener(ev, renderInfo));

  App.Katalog = { cfg, bangun, terbitkan, linkUnit, statusPublik, mirip, normUrl, alamat, alamatApp, salin, KEY: K, _otomatis: otomatis, bukaStat, htmlStat };
})();
