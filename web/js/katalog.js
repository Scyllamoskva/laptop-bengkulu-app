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
  const num = (v) => App.num(v);

  const cfg = () => Object.assign({ url: '', kunci: '', auto: true, at: '', n: 0, err: '', kotor: false, dp: 0, svAt: '', svErr: '', svKotor: false }, Store.LS.get(K, {}) || {});
  /** DP minimal (persen) yang ditampilkan di katalog; 0 = tidak ditampilkan */
  const dpPersen = () => { const p = Math.round(Number(cfg().dp) || 0); return p >= 1 && p <= 90 ? p : 0; };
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

  // ---------- "Cocok buat" (otomatis dari spek, selalu tampil) ----------
  const KEB = { gaming: 'Gaming', desain: 'Desain & Editing', coding: 'Coding', kantor: 'Kantor & Admin', sekolah: 'Sekolah & Kuliah', harian: 'Browsing & Nonton' };
  const URUT_KEB = ['gaming', 'desain', 'coding', 'kantor', 'sekolah', 'harian'];
  const BISA = {
    gaming: 'lancar buat game, editing video dan kerja berat', desain: 'lancar buat Photoshop, editing foto dan video ringan, plus multitasking berat',
    coding: 'enak buat multitasking Office, Canva dan coding', kantor: 'lancar buat Word, Excel, Zoom dan YouTube',
    sekolah: 'cukup buat ngetik tugas, browsing dan video call', harian: 'cukup buat browsing, YouTube dan ngetik ringan',
  };
  const BISA_EN = {
    gaming: 'runs games, video editing and heavy work smoothly', desain: 'runs Photoshop, photo and light video editing, plus heavy multitasking smoothly',
    coding: 'handles Office, Canva multitasking and coding well', kantor: 'runs Word, Excel, Zoom and YouTube smoothly',
    sekolah: 'is enough for typing assignments, browsing and video calls', harian: 'is enough for browsing, YouTube and light typing',
  };
  const KURANG_EN = { desain: 'heavy games', coding: 'heavy design work or games', kantor: 'heavy design work or games', sekolah: 'heavy multitasking, design or games', harian: 'heavy work and multitasking' };
  const KURANG = { desain: 'game berat', coding: 'desain berat atau game', kantor: 'desain berat atau game', sekolah: 'multitasking berat, desain atau game', harian: 'kerja berat dan multitasking' };
  function cpuNama(it) {
    const raw = App.specVal(it, 'prosesor') || it.nama || '';
    let c = null; try { c = App.Brosur && App.Brosur.cpuKey(raw); } catch (e) { c = null; }
    if (!c || !c.fam) return '';
    const f = c.fam;
    if (/core\s*ultra/i.test(raw) && /^I\d$/.test(f)) return 'Core Ultra ' + f[1];
    if (/^I\d$/.test(f)) return 'i' + f[1] + (c.gen ? ' gen ' + c.gen : '');
    if (/^R\d$/.test(f)) return 'Ryzen ' + f[1];
    if (/^M\d$/.test(f)) return 'Apple ' + f;
    return f[0] + f.slice(1).toLowerCase();
  }
  /** { keys: ['coding','kantor',...] (paling berat dulu), tx: 'i5 gen 7 + RAM 8GB + SSD, enak buat …' } | null bila prosesor tak dikenal */
  function cocokBuat(it) {
    if (!it || App.kat(it) !== 'laptop') return null;
    const sk = App.StokPlus && App.StokPlus.skorPerforma ? App.StokPlus.skorPerforma(it) : null;
    if (!sk) return null;
    const s = sk.skor, ram = ramGB(it) || 0;
    const ssd = /ssd|nvme|m\.2/.test(String(App.specVal(it, 'penyimpanan') || '').toLowerCase());
    const gpu = (App.specVal(it, 'grafis') + ' ' + App.specVal(it, 'prosesor') + ' ' + (it.nama || '')).toLowerCase();
    const dgpu = /rtx|gtx|radeon\s*rx|\bmx\s?\d{3}|quadro|arc\s*a\d/.test(gpu);
    const k = { harian: 1 };
    if (s >= 2) k.sekolah = 1;
    if (s >= 3) k.kantor = 1;
    if (s >= 5 && ram >= 8) k.coding = 1;
    if (ram >= 8 && (s >= 7 || (dgpu && s >= 6))) k.desain = 1;
    if (dgpu && s >= 7 && ram >= 8) k.gaming = 1;
    const keys = URUT_KEB.filter((x) => k[x]);
    const top = keys[0];
    const bagian = [cpuNama(it), ram ? 'RAM ' + (ram >= 1024 ? ram / 1024 + 'TB' : ram + 'GB') : '', ssd ? 'SSD' : ''].filter(Boolean).join(' + ');
    let tx = (bagian ? bagian + ', ' : 'Spek ini ') + BISA[top] + '.';
    if (KURANG[top]) tx += ' Kurang pas buat ' + KURANG[top] + '.';
    // versi English buat katalog mode EN
    let txEn = (bagian ? bagian + ' ' : 'These specs ') + BISA_EN[top] + '.';
    if (KURANG_EN[top]) txEn += ' Not ideal for ' + KURANG_EN[top] + '.';
    return { keys, tx, txEn };
  }

  // ---------- ulasan unit: draf ditulis AI, tampil di katalog hanya setelah disetujui ----------
  /** sidik nama + spek: ulasan yang disetujui jadi "perlu dicek ulang" bila speknya diubah */
  function sigUnit(it) {
    const t = [it.nama, it.kondisi].concat((it.specs || []).map((x) => (x.label || '') + ':' + (x.value || ''))).join('|').toLowerCase().replace(/\s+/g, ' ');
    let h = 5381; for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }
  /** 'ok' tampil | 'ubah' spek berubah sejak disetujui | 'draf' belum dicek | '' belum ada */
  function ulasanStatus(it) {
    if (!it || !String(it.ulasan || '').trim()) return '';
    if (!it.ulasanOk) return 'draf';
    return it.ulasanSig === sigUnit(it) ? 'ok' : 'ubah';
  }
  /** hal yang sering dikarang AI: ditandai supaya dicek pemilik */
  const RAWAN = [[/baterai|battery/i, 'baterai'], [/\d+\s*jam\b/i, 'lama pemakaian (jam)'], [/fps|valorant|pubg|gta|genshin|mobile legends?|free ?fire|dota|minecraft/i, 'nama game atau FPS'],
    [/mulus|lecet|segel|like new|seperti baru|masih baru/i, 'kondisi fisik'], [/garansi/i, 'garansi'], [/rp\.?\s*\d|harga|murah|promo|diskon/i, 'harga atau promo'], [/charger|dus|box|kelengkapan|tas/i, 'kelengkapan']];
  const rawan = (t) => RAWAN.filter(([re]) => re.test(String(t || ''))).map(([, n]) => n);
  const bersihUlasan = (t) => String(t || '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/\s+/g, ' ').trim().replace(/^["'“”]+|["'“”]+$/g, '').slice(0, 500).trim();
  function promptUlasan(list) {
    const data = list.map((it) => {
      const c = cocokBuat(it);
      return {
        kode: String(it.id).toLowerCase(), nama: [it.nama, it.kondisi].filter(Boolean).join(' '),
        spek: (it.specs || []).filter((x) => String(x.value || '').trim()).map((x) => `${x.label}: ${x.value}`),
        cocok_buat: c ? c.keys.map((k) => KEB[k]) : [], keterangan_toko: it.deskripsi || '',
      };
    });
    return `Kamu penulis katalog toko laptop bekas. Untuk SETIAP unit di data berikut, tulis ulasan singkat buat calon pembeli.
Aturan:
- Bahasa Indonesia santai dan sopan, sapa pembeli dengan "kamu". 2 sampai 3 kalimat, maksimal 45 kata.
- Jelaskan laptop ini cocok buat apa dan kenapa, HANYA berdasarkan nama, spek, "cocok_buat" dan "keterangan_toko" yang diberikan.
- DILARANG mengarang hal yang tidak tertulis di data: daya tahan baterai, lama pemakaian dalam jam, nama game atau angka FPS, kondisi fisik, kelengkapan, garansi, harga, atau promo.
- Jangan menyebut kegunaan yang tidak ada di "cocok_buat". Jangan pakai emoji. Jangan berlebihan.
Data unit (JSON):
${JSON.stringify(data)}
Kembalikan HANYA JSON array tanpa penjelasan: [{"kode":"kode unit persis seperti di data","ulasan":"..."}]`;
  }
  /** minta draf ke AI (urutan sesuai Opsi) per 8 unit → { kode: teks } */
  async function bikinUlasan(list) {
    const hasil = {};
    for (let i = 0; i < list.length; i += 8) {
      const bag = list.slice(i, i + 8);
      const r = await App.askAI(promptUlasan(bag));
      (r.list || []).forEach((o) => {
        const k = String((o && o.kode) || '').toLowerCase().trim(), t = bersihUlasan(o && (o.ulasan || o.teks));
        if (k && t && bag.some((it) => String(it.id).toLowerCase() === k)) hasil[k] = t;
      });
    }
    return hasil;
  }
  const garansiTx = (g) => (g === 'non' ? '' : g === '3' ? '3 Bulan' : '1 Bulan');
  function promoAktif(it) {
    if (!(Number(it.hargaCoret) > Number(it.harga))) return false;
    if (!it.promoSampai) return true;
    return new Date(it.promoSampai + 'T23:59:59').getTime() >= Date.now();
  }
  const KODE = /^[a-z0-9]{6,20}$/;
  // ---------- testimoni yang tampil di katalog (nama depan + kota aja) ----------
  const TESTI_KEY = 'lb_kt_testi', TESTI_MAKS = 12;
  const testiKatalog = () => (Store.LS.get(TESTI_KEY, []) || []).filter((x) => x && String(x.teks || '').trim());
  const namaDepan = (n) => String(n || '').trim().split(/\s+/)[0] || '';
  /** t = {nama, kota, teks, bintang, unit} dari form testimoni → masuk daftar katalog */
  function tambahTesti(t) {
    const nama = namaDepan(t && t.nama), teks = String((t && t.teks) || '').trim().slice(0, 300);
    if (!nama || !teks) return { ok: false, msg: 'Isi nama & kata-kata pelanggan dulu' };
    const list = testiKatalog();
    if (list.some((x) => x.nama === nama && x.teks === teks)) return { ok: false, ada: true, msg: 'Testimoni ini udah tampil di katalog' };
    list.unshift({ id: Store.uid(), nama, kota: String(t.kota || '').trim().slice(0, 30), teks, bintang: Math.min(5, Math.max(3, Number(t.bintang) || 5)), unit: String(t.unit || '').trim().slice(0, 60), at: Date.now() });
    Store.LS.set(TESTI_KEY, list.slice(0, 30));
    jadwal(); labelTesti();
    return { ok: true, n: Math.min(list.length, TESTI_MAKS) };
  }
  function hapusTesti(id) { Store.LS.set(TESTI_KEY, testiKatalog().filter((x) => x.id !== id)); jadwal(); labelTesti(); }
  function labelTesti() { const b = $('#ktTesti'); if (b) { const n = Math.min(testiKatalog().length, TESTI_MAKS); b.textContent = `⭐ Testimoni di Katalog${n ? ` (${n})` : ''}`; } }
  function bukaTesti() {
    App.sheet('Testimoni di Katalog', '<div id="tkIsi"></div>', (root) => {
      const isi = root.querySelector('#tkIsi');
      const gambar = () => {
        const list = testiKatalog();
        isi.innerHTML = `<p class="hint">Tampil di katalog online bagian <b>Kata pembeli</b>, cuma nama depan dan kota. Yang tampil ${TESTI_MAKS} terbaru. Nambahnya dari tab Poster → Testimoni → <b>🌐 Tampilkan di katalog</b>. Minta izin pembelinya dulu ya.</p>`
          + (list.length ? `<div class="tk-list">${list.map((x, i) => `<div class="tk-it${i >= TESTI_MAKS ? ' off' : ''}"><div><b>${esc(x.nama)}${x.kota ? ', ' + esc(x.kota) : ''}</b> <span class="tk-bn">${'★'.repeat(x.bintang || 5)}</span><p>"${esc(x.teks)}"</p>${x.unit ? `<small>Beli ${esc(x.unit)}</small>` : ''}${i >= TESTI_MAKS ? '<small> • gak tampil (lebih dari 12)</small>' : ''}</div><button type="button" class="btn small ghost" data-hapus="${esc(x.id)}">Hapus</button></div>`).join('')}</div>`
            : '<p class="hint">Belum ada testimoni yang ditampilkan.</p>')
          + `<p class="hint">${bolehOtomatis() ? 'Katalog ikut diperbarui otomatis.' : 'Tekan <b>Terbitkan</b> di Opsi → Katalog Online biar perubahan tampil.'}</p>`;
      };
      isi.addEventListener('click', (e) => {
        const b = e.target.closest('[data-hapus]'); if (!b) return;
        if (!confirm('Hapus testimoni ini dari katalog?')) return;
        hapusTesti(b.dataset.hapus); gambar(); toast('Testimoni dihapus dari katalog');
      });
      gambar();
    });
  }
  /** tanggal YYYY-MM-DD (WIB) */
  const tglWIB = (ms) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 10);
  /** hasil cek unit dari tab Stok → { ok:[label], cat:[label], bat, catatan, at } */
  function cekPublik(it) {
    const c = it && it.cek; if (!c || typeof c !== 'object') return null;
    const L = App.CEK_UNIT || [], h = c.h || {}, ok = [], cat = [];
    L.forEach(([k, l]) => { if (h[k] === 'ok') ok.push(l); else if (h[k] === 'cat') cat.push(l); });
    const o = { ok, cat };
    if (Number(c.bat) > 0) o.bat = Math.min(100, Math.round(Number(c.bat)));
    if (String(c.catatan || '').trim()) o.catatan = String(c.catatan).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(c.at || ''))) o.at = c.at;
    return ok.length || cat.length || o.bat || o.catatan ? o : null;
  }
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
        const c = cocokBuat(it);
        if (c) { u.cocok = c.keys; u.cocokTx = c.tx; u.cocokTxEn = c.txEn; }
        if (ulasanStatus(it) === 'ok') u.ulasan = String(it.ulasan).trim();
        const masuk = it.tglMasuk || (it.created ? tglWIB(Number(it.created)) : '');
        if (/^\d{4}-\d{2}-\d{2}$/.test(masuk)) u.masuk = masuk;
        const ck = cekPublik(it); if (ck) u.cek = ck;
        u.harga = Number(it.harga) || 0;
        if (promoAktif(it)) { u.hargaCoret = Number(it.hargaCoret); u.promo = it.promoLabel ? String(it.promoLabel).toUpperCase() : 'PROMO'; }
      }
      units.push(u);
    });
    const T = App.TOKO || {};
    return { toko: { nama: T.nama || 'Laptop Bengkulu', wa: T.waIntl || '', waTampil: T.wa || '', ig: T.ig || '', tiktok: T.tiktok || '', dp: dpPersen() }, units, arsip,
      testi: testiKatalog().slice(0, TESTI_MAKS).map((x) => ({ nama: namaDepan(x.nama), kota: x.kota || '', teks: x.teks, bintang: x.bintang || 5, unit: x.unit || '' })) };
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
  /** foto yang latarnya udah dihapus (ada bagian transparan)? dicek sekali per foto, hasilnya diingat */
  const BENING_KEY = 'dev_kt_bening';
  async function adaTransparan(d) {
    if (!/^data:image\/(png|webp)/.test(d || '')) return false;
    try {
      const img = await new Promise((ok, no) => { const i = new Image(); const t = setTimeout(no, 5000); i.onload = () => { clearTimeout(t); ok(i); }; i.onerror = () => { clearTimeout(t); no(); }; i.src = d; });
      const W = 48, H = Math.max(1, Math.round(48 * (img.naturalHeight || 1) / (img.naturalWidth || 1)));
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d'); if (!g) return false;
      g.drawImage(img, 0, 0, W, H);
      const px = g.getImageData(0, 0, W, H).data;
      for (let i = 3; i < px.length; i += 4) if (px[i] < 245) return true;
      return false;
    } catch (e) { return false; }
  }
  /** perkecil foto (sisi terpanjang 1080 px) supaya katalog cepat dibuka; gagal → foto asli.
   *  bening = latar transparan dipertahankan (buat tema gelap katalog), selain itu latar diisi putih */
  async function perkecil(d, bening) {
    try {
      const img = await new Promise((ok, no) => { const i = new Image(); const t = setTimeout(no, 5000); i.onload = () => { clearTimeout(t); ok(i); }; i.onerror = () => { clearTimeout(t); no(); }; i.src = d; });
      const s = Math.min(1, MAX_SISI / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      if (s >= 1 && d.length < 400000 && (bening || !/^data:image\/(png|webp)/.test(d))) return dataUrlKeBlob(d);
      const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
      const g = c.getContext('2d'); if (!g) return dataUrlKeBlob(d);
      if (!bening) { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
      g.drawImage(img, 0, 0, c.width, c.height);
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
      // foto yang latarnya udah dihapus: dikirim juga versi transparannya (ph_…t), dipakai katalog biar nyatu sama tema gelap
      const semua = [...new Set(data.units.reduce((a, u) => a.concat(u.imgs), []))];
      const bn = Object.assign({}, Store.LS.get(BENING_KEY, {}) || {});
      const belumCek = semua.filter((id) => bn[id] == null);
      if (belumCek.length) step('Mengecek foto…');
      for (const id of belumCek) bn[id] = await adaTransparan(await Store.LaptopPhotos.get(id)) ? 1 : 0;
      Object.keys(bn).forEach((id) => { if (!semua.includes(id)) delete bn[id]; });
      Store.LS.set(BENING_KEY, bn);
      data.units.forEach((u) => { const b = u.imgs.filter((id) => bn[id]); if (b.length) u.bening = b; });
      step('Mengirim data stok…');
      await panggil('/api/katalog', { method: 'POST', headers: H, body: JSON.stringify(data) });
      // foto: kirim yang belum ada di server saja
      const perlu = semua.concat(semua.filter((id) => bn[id]).map((id) => id + 't'));
      let ada = [];
      if (perlu.length) ada = ((await panggil('/api/katalog/img', { headers: { 'X-Katalog-Kunci': c.kunci } })).ada) || [];
      const kirim = perlu.filter((id) => !ada.includes(id));
      let foto = 0, gagal = 0;
      for (let i = 0; i < kirim.length; i++) {
        step(`Mengunggah foto ${i + 1}/${kirim.length}…`);
        const bening = /t$/.test(kirim[i]);
        const d = await Store.LaptopPhotos.get(bening ? kirim[i].slice(0, -1) : kirim[i]);
        const blob = d && (await perkecil(d, bening));
        if (!blob) { gagal++; continue; }
        try { await panggil('/api/katalog/img/' + kirim[i], { method: 'PUT', headers: { 'Content-Type': blob.type, 'X-Katalog-Kunci': c.kunci }, body: blob }); foto++; } catch (e) { gagal++; }
      }
      const n = data.units.filter((u) => u.status !== 'sold').length;
      if (cfg().svKotor && servisPublik().length) setTimeout(() => servisBerubah(500), 0);
      simpan({ at: new Date().toISOString(), n, err: gagal ? `${gagal} foto gagal diunggah` : '', kotor: ubah !== ubah0, url: c.url || alamat() });
      if (ubah !== ubah0) setTimeout(() => jadwal(), 0);
      return { n, foto, gagalFoto: gagal, sold: data.units.length - n };
    })();
    try { return await jalan; } finally { jalan = null; }
  }

  // ---------- cek status servis (link buat pelanggan) ----------
  // Yang dikirim ke server cuma unit, keluhan, pengerjaan, status, tanggal & biaya. Nama dan nomor WA pelanggan tidak ikut.
  const SV_HIST = 'lb_nota_riwayat', SV_HARI = 14, SV_MAKS = 300;
  const SV_PERANGKAT = { laptop: 'Laptop', hp: 'HP', printer: 'Printer' };
  /** kode acak 10 huruf buat link /s/<kode> */
  const kodeServis = () => { const a = new Uint8Array(10); crypto.getRandomValues(a); return [...a].map((x) => 'abcdefghjkmnpqrstuvwxyz23456789'[x % 31]).join(''); };
  const siapServis = () => { const c = cfg(); return !!(alamat() && c.at && c.kunci); };
  const linkServis = (x) => (siapServis() && x && x.cekKode ? `${alamat()}/s/${x.cekKode}` : '');
  function servisPublik() {
    const batas = Date.now() - SV_HARI * DAY;
    return (Store.LS.get(SV_HIST, []) || []).filter((x) => x && x.jenis === 'servis' && x.cekKode && !x.voidedAt
      && (x.statusKerja !== 'DIAMBIL' || (Date.parse((x.tglDiambil || '') + 'T00:00:00') || x.updatedAt || 0) >= batas))
      .slice(0, SV_MAKS).map((x) => {
        const total = num(x.total), dibayar = x.statusBayar === 'LUNAS' ? total : x.statusBayar === 'DP' ? Math.min(total, num(x.bayar)) : 0;
        return { k: x.cekKode, no: x.no || '', perangkat: SV_PERANGKAT[x.perangkat] || '', unit: x.unit || '', keluhan: x.keluhan || '', tindakan: x.tindakan || '',
          status: x.statusKerja || 'ANTRI', masuk: x.tanggal || '', selesai: x.tglSelesai || '', diambil: x.tglDiambil || '', total, dibayar, garansi: Number(x.garansiServis) || 0 };
      });
  }
  let svTimer = null, svJalan = null;
  /** kirim daftar servis aktif ke server katalog (seluruh daftar diganti tiap kirim) */
  async function kirimServis() {
    if (!siapServis()) return null;
    if (svJalan) { try { await svJalan; } catch (e) { /* diulang di bawah */ } }
    svJalan = (async () => {
      const list = servisPublik();
      try {
        const r = await panggil('/api/katalog/servis', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Katalog-Kunci': cfg().kunci }, body: JSON.stringify({ list }) });
        simpan({ svAt: new Date().toISOString(), svErr: '', svKotor: false });
        return r;
      } catch (e) {
        const pesan = /belum punya katalog/.test(e.message) ? 'Server katalog belum versi terbaru, jadi link status servis belum aktif.' : e.message;
        simpan({ svErr: pesan, svKotor: true });
        throw new Error(pesan);
      }
    })();
    try { return await svJalan; } finally { svJalan = null; }
  }
  /** dipanggil tiap servis disimpan / dibatalkan / disinkron: kirim ulang beberapa detik kemudian */
  function servisBerubah(ms) {
    if (!siapServis()) return;
    simpan({ svKotor: true });
    clearTimeout(svTimer);
    svTimer = setTimeout(() => { svTimer = null; if (navigator.onLine === false) return; kirimServis().catch(() => {}); }, ms == null ? 3000 : ms);
  }
  ['syncapplied', 'datarestored'].forEach((ev) => document.addEventListener(ev, () => { if (servisPublik().length || cfg().svAt) servisBerubah(); }));
  window.addEventListener('online', () => { if (cfg().svKotor) servisBerubah(2000); });
  setTimeout(() => { if (cfg().svKotor) servisBerubah(6000); }, 4000);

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
    const dpEl = $('#ktDp'); if (dpEl && document.activeElement !== dpEl) dpEl.value = dpPersen() || '';
    const auto = $('#ktAuto'); if (auto) auto.checked = !!c.auto;
    ['#ktSalin', '#ktBuka', '#ktStat', '#ktLinkPilih'].forEach((s) => { const b = $(s); if (b) b.disabled = !(a && c.at); });
    infoUlasan();
    if (!c.at) { box.innerHTML = a ? 'Belum pernah diterbitkan.' : 'Isi alamat Cloudflare lu dulu, lalu tekan <b>Terbitkan</b>.'; return; }
    box.innerHTML = `Terakhir terbit ${tglTx(c.at)} • ${c.n} unit tampil${c.kotor ? ' • <b>ada perubahan, nunggu dikirim</b>' : ''}${c.err ? `<br><span class="bad">⚠️ ${esc(c.err)}</span>` : ''}${c.svErr ? `<br><span class="bad">⚠️ Status servis: ${esc(c.svErr)}</span>` : ''}<br>Link: <b>${esc(a)}/k</b>`;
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
    const t = { v: 0, c: 0, src: {}, u: {}, w: {}, s: {}, q: {}, q0: {}, f: {}, k: {} };
    list.forEach((r) => {
      t.v += r.v || 0; t.c += r.c || 0;
      ['src', 'u', 'w', 's', 'q', 'q0', 'f', 'k'].forEach((k) => Object.entries(r[k] || {}).forEach(([a, n]) => { t[k][a] = (t[k][a] || 0) + n; }));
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
        const w = t.w[k] || 0, sv = t.s[k] || 0;
        return baris(namaUnit(k), v, m, `💬 ${w} klik WA${sv ? ` • ❤️ ${sv} disimpan` : ''}${v >= 5 && !w ? ' • <span class="st-warn">banyak dilihat, belum ada yang nanya. Cek harga atau fotonya</span>' : ''}`);
      }).join('')}`;
    }
    const simpan = teratas(t.s, 10);
    if (simpan.length) { const m = simpan[0][1]; h += `<h4 class="st-h">Unit paling sering disimpan ❤️</h4><p class="hint">Pengunjung nekan ♥ di unit ini buat dilihat lagi nanti. Tandanya mereka minat tapi belum nanya, cocok di-follow up lewat promo atau posting ulang.</p>${simpan.map(([k, v]) => baris(namaUnit(k), v, m)).join('')}`; }
    const daftar = (judul, o, ket) => { const x = teratas(o, 10); if (!x.length) return ''; const m = x[0][1]; return `<h4 class="st-h">${judul}</h4>${ket ? `<p class="hint">${ket}</p>` : ''}${x.map(([k, v]) => baris(F_NAMA[k] || (k.startsWith('b:') ? 'Merek ' + k.slice(2) : k), v, m)).join('')}`; };
    h += htmlDicari(t);
    h += daftar('Kata yang dicari', t.q);
    h += daftar('Dicari tapi gak ada hasilnya', t.q0, 'Barang yang dicari orang tapi belum ada di katalog. Bisa jadi ide stok.');
    h += daftar('Filter yang dipilih', t.f);
    const keb = teratas(t.k, 6);
    if (keb.length) { const m = keb[0][1]; h += `<h4 class="st-h">Kebutuhan di "Bantu pilihin"</h4><p class="hint">Laptop buat apa yang paling banyak dicari pengunjung. Bisa jadi patokan stok berikutnya.</p>${keb.map(([k, v]) => baris(KEB[k] || k, v, m)).join('')}`; }
    h += '<p class="hint mt">Data anonim: gak ada nama, nomor, atau alamat IP pengunjung. Angkanya perkiraan. Kunjungan dari HP lu sendiri (lewat tombol Buka) gak dihitung.</p>';
    return h;
  }
  // ---------- pencocokan unit, sama persis dengan filter di halaman katalog ----------
  const BUDGET = [['lt3', '< 3 jt', (h) => h < 3e6], ['3-5', '3–5 jt', (h) => h >= 3e6 && h <= 5e6], ['5-8', '5–8 jt', (h) => h > 5e6 && h <= 8e6], ['gt8', '> 8 jt', (h) => h > 8e6]];
  const KEB_EM = { sekolah: '🎓', kantor: '💼', harian: '🌐', coding: '👨‍💻', desain: '🎨', gaming: '🎮' };
  const unitTampil = () => { const now = Date.now(); return App.Stok.all().filter((it) => statusPublik(it, now) === 'ready' && KODE.test(String(it.id).toLowerCase())); };
  const teksUnit = (it) => { const c = cocokBuat(it); return [it.nama, it.kondisi, App.spekPendek(it), App.brandOf(it), (it.specs || []).map((x) => x.value).join(' '), c ? c.keys.map((k) => KEB[k]).join(' ') : ''].join(' ').toLowerCase(); };
  /** f = { butuh, budget, maks (juta), merk, cari } → unit ready yang tampil di katalog dengan filter itu */
  function cocokFilter(f, pool) {
    const bud = BUDGET.find((b) => b[0] === f.budget), maks = Number(f.maks) > 0 ? Number(f.maks) * 1e6 : 0;
    const q = String(f.cari || '').toLowerCase().split(/\s+/).filter(Boolean);
    return (pool || unitTampil()).filter((it) => {
      const h = Number(it.harga) || 0;
      if (f.merk && (App.brandOf(it) || '').toLowerCase() !== String(f.merk).toLowerCase()) return false;
      if (bud && (!h || !bud[2](h))) return false;
      if (maks && (!h || h > maks)) return false;
      if (f.butuh) { const c = cocokBuat(it); if (!c || !c.keys.includes(f.butuh)) return false; }
      if (q.length) { const t = teksUnit(it); if (!q.every((k) => t.includes(k))) return false; }
      return true;
    }).sort((a, b) => (Number(a.harga) || 9e9) - (Number(b.harga) || 9e9));
  }
  const jtTx = (n) => String(Math.round(Number(n) * 10) / 10).replace('.', ',');
  function linkFilter(f) {
    const a = alamat(); if (!a) return '';
    const p = new URLSearchParams();
    if (f.butuh) p.set('butuh', f.butuh);
    if (f.budget && f.budget !== 'maks') p.set('budget', f.budget);
    if (f.budget === 'maks' && Number(f.maks) > 0) p.set('maks', String(Number(f.maks)));
    if (f.merk) p.set('merk', f.merk);
    if (String(f.cari || '').trim()) p.set('cari', String(f.cari).trim());
    const qs = p.toString();
    return `${a}/k${qs ? '?' + qs : ''}`;
  }
  function judulFilter(f) {
    const bag = [];
    if (f.butuh) bag.push('buat ' + KEB[f.butuh].toLowerCase());
    const bud = BUDGET.find((b) => b[0] === f.budget);
    if (bud) bag.push('budget ' + bud[1]);
    if (f.budget === 'maks' && Number(f.maks) > 0) bag.push('di bawah ' + jtTx(f.maks) + ' juta');
    if (f.merk) bag.push('merek ' + f.merk);
    if (String(f.cari || '').trim()) bag.push(`"${String(f.cari).trim()}"`);
    return bag.join(', ');
  }
  const LINK_KEY = 'dev_kt_link';
  function bukaLinkPilihan(awal) {
    const c = cfg();
    if (!alamat() || !c.at) { toast('Terbitkan katalog dulu di Opsi → Katalog Online'); return; }
    const pool = unitTampil();
    const merk = {}; pool.forEach((it) => { const b = App.brandOf(it); if (b) merk[b] = (merk[b] || 0) + 1; });
    const f = Object.assign({ butuh: '', budget: '', maks: '', merk: '', cari: '' }, Store.LS.get(LINK_KEY, {}) || {}, awal || {});
    const opt = (v, l, on) => `<option value="${esc(v)}"${on ? ' selected' : ''}>${esc(l)}</option>`;
    App.sheet('Link Katalog Siap Kirim', `
      <p class="hint">Pilih yang dicari pembeli. Link-nya langsung kebuka udah kesaring, tinggal tempel di DM atau WA.</p>
      <div class="grid2">
        <div><label>Buat kebutuhan</label><select id="klButuh">${opt('', 'Semua')}${URUT_KEB.slice().reverse().map((k) => opt(k, KEB_EM[k] + ' ' + KEB[k], f.butuh === k)).join('')}</select></div>
        <div><label>Budget</label><select id="klBudget">${opt('', 'Semua')}${BUDGET.map((b) => opt(b[0], b[1], f.budget === b[0])).join('')}${opt('maks', 'Sampai … juta', f.budget === 'maks')}</select></div>
      </div>
      <div class="grid2">
        <div id="klMaksW"><label>Budget maksimal (juta)</label><input id="klMaks" type="number" inputmode="decimal" min="1" max="99" step="0.5" placeholder="5" value="${esc(f.maks)}"></div>
        <div><label>Merek</label><select id="klMerk">${opt('', 'Semua')}${Object.keys(merk).sort().map((b) => opt(b, `${b} (${merk[b]})`, f.merk === b)).join('')}</select></div>
      </div>
      <label>Kata kunci <small class="muted">opsional, misal i5 atau SSD 512</small></label><input id="klCari" type="text" maxlength="40" value="${esc(f.cari)}" autocomplete="off">
      <div class="kl-hasil" id="klHasil"></div>
      <div class="action-row mt">
        <button type="button" class="btn green" id="klWA">Kirim WA</button>
        <button type="button" class="btn navy" id="klPesan">Salin Pesan</button>
        <button type="button" class="btn ghost" id="klSalin">Salin Link</button>
      </div>`, (root) => {
      const $r = (s) => root.querySelector(s);
      const baca = () => ({ butuh: $r('#klButuh').value, budget: $r('#klBudget').value, maks: $r('#klMaks').value, merk: $r('#klMerk').value, cari: $r('#klCari').value.trim() });
      const pesan = (x) => { const j = judulFilter(x); return `Ini pilihan laptop${j ? ' ' + j : ''} yang ready di ${(App.TOKO && App.TOKO.nama) || 'toko kami'} kak, lengkap sama foto, spek, dan harganya:\n${linkFilter(x)}`; };
      const gambar = () => {
        const x = baca(); $r('#klMaksW').hidden = x.budget !== 'maks';
        Store.LS.set(LINK_KEY, x);
        const list = cocokFilter(x, pool);
        $r('#klHasil').innerHTML = `<b class="${list.length ? '' : 'bad'}">${list.length ? `${list.length} unit ready cocok` : 'Belum ada unit ready yang cocok'}</b>${list.length ? `<small>${list.slice(0, 3).map((it) => esc(it.nama) + (it.harga ? ' • ' + App.rp(it.harga) : '')).join('<br>')}${list.length > 3 ? `<br>+${list.length - 3} lainnya` : ''}</small>` : '<small>Pembeli tetap bisa lihat unit lain dengan menghapus filter di halaman katalog.</small>'}<code>${esc(linkFilter(x))}</code>`;
      };
      root.querySelectorAll('select,input').forEach((el) => el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', gambar));
      $r('#klSalin').addEventListener('click', () => salin(linkFilter(baca()), 'Link pilihan disalin'));
      $r('#klPesan').addEventListener('click', () => salin(pesan(baca()), 'Pesan + link disalin'));
      $r('#klWA').addEventListener('click', () => App.openWA(pesan(baca())));
      gambar();
    });
  }

  // ---------- yang dicari pengunjung vs stok ready ----------
  /** dari statistik (kebutuhan, filter budget/merek, kata yang dicari) → berapa kali dicari & berapa unit ready yang cocok */
  function dicariVsStok(t, pool) {
    pool = pool || unitTampil();
    const rows = [];
    Object.entries(t.k || {}).forEach(([k, n]) => { if (KEB[k]) rows.push({ jenis: 'keb', label: KEB_EM[k] + ' ' + KEB[k], n, f: { butuh: k } }); });
    Object.entries(t.f || {}).forEach(([k, n]) => {
      const bud = BUDGET.find((b) => b[0] === k);
      if (bud) rows.push({ jenis: 'budget', label: 'Budget ' + bud[1], n, f: { budget: k } });
      else if (k.startsWith('b:')) rows.push({ jenis: 'merk', label: 'Merek ' + k.slice(2), n, f: { merk: k.slice(2) } });
    });
    const kata = {};
    [t.q || {}, t.q0 || {}].forEach((o) => Object.entries(o).forEach(([q, n]) => { const k = String(q).trim().toLowerCase(); if (k) kata[k] = (kata[k] || 0) + n; }));
    Object.entries(kata).forEach(([q, n]) => rows.push({ jenis: 'cari', label: `"${q}"`, n, f: { cari: q } }));
    rows.forEach((r) => { r.stok = cocokFilter(r.f, pool).length; r.skor = r.n / (r.stok + 1); });
    return rows.filter((r) => r.n >= 2).sort((a, b) => b.skor - a.skor || b.n - a.n);
  }
  function htmlDicari(t) {
    const rows = dicariVsStok(t).slice(0, 8);
    if (!rows.length) return '';
    return `<h4 class="st-h">Dicari pembeli vs stok lu</h4><p class="hint">Yang sering dicari tapi stok ready-nya kosong atau tipis ada di atas. Bisa jadi patokan unit yang mau diambil dari bos.</p>
      <div class="st-gap">${rows.map((r) => `<div class="${r.stok ? (r.stok < 2 && r.n >= 4 ? 'tipis' : '') : 'kosong'}"><span>${esc(r.label)}</span><small>dicari ${r.n}×</small><b>${r.stok ? `${r.stok} ready` : 'stok kosong'}</b></div>`).join('')}</div>`;
  }

  // ---------- unit rame dilihat tapi sepi chat (dipakai tanda di Stok) ----------
  const SEPI_KEY = 'dev_kt_sepi', SEPI_HARI = 14, SEPI_MIN = 5, SEPI_JEDA = 3 * 3600e3;
  function simpanSepi(data, now) {
    now = now || Date.now();
    const dari = hariWIB(now - (SEPI_HARI - 1) * DAY);
    const t = gabung((data && data.hari ? data.hari : []).filter((r) => r.d >= dari));
    const u = {}; Object.entries(t.u).forEach(([k, v]) => { u[k] = [v, t.w[k] || 0]; });
    Store.LS.set(SEPI_KEY, { at: now, u });
    document.dispatchEvent(new CustomEvent('sepichange'));
  }
  /** {v, w} bila unit ready dilihat >= 5x dalam 14 hari tapi belum ada yang klik WA; selain itu null */
  function sepi(it) {
    if (!it || App.kat(it) !== 'laptop' || statusPublik(it, Date.now()) !== 'ready') return null;
    const s = Store.LS.get(SEPI_KEY, null); if (!s || !s.u) return null;
    const x = s.u[String(it.id).toLowerCase()]; if (!x) return null;
    return x[0] >= SEPI_MIN && !x[1] ? { v: x[0], w: x[1] } : null;
  }
  /** ambil statistik dari server paling sering 3 jam sekali (cuma kalau katalog sudah pernah terbit dari HP ini) */
  let sepiJalan = false;
  async function segarkanSepi(paksa) {
    const c = cfg();
    if (sepiJalan || !c.kunci || !c.at || !alamat()) return;
    const s = Store.LS.get(SEPI_KEY, null);
    if (!paksa && s && Date.now() - s.at < SEPI_JEDA) return;
    sepiJalan = true;
    try { simpanSepi(await panggil('/api/katalog/stat?hari=30', { headers: { 'X-Katalog-Kunci': c.kunci }, cache: 'no-store' })); } catch (e) { /* offline: coba lagi nanti */ }
    sepiJalan = false;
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
        .then((d) => { data = d; gambar(); simpanSepi(d); })
        .catch((e) => { isi.innerHTML = `<p class="hint"><span class="bad">⚠️ ${esc(e.message)}</span></p>`; });
    }, { cls: 'st-sheet', top: '<div class="st-tab"><button type="button" data-n="7" class="on">7 hari</button><button type="button" data-n="30">30 hari</button></div>' });
  }


  // ---------- layar Ulasan Unit ----------
  const unitKatalog = () => { const now = Date.now(); return App.Stok.all().filter((it) => ['ready', 'dipesan'].includes(statusPublik(it, now)) && KODE.test(String(it.id).toLowerCase())); };
  function hitungUlasan() {
    const n = { ok: 0, ubah: 0, draf: 0, '': 0 };
    unitKatalog().forEach((it) => { n[ulasanStatus(it)]++; });
    return n;
  }
  function infoUlasan() {
    const el = $('#ktUlasInfo'); if (!el) return;
    const n = hitungUlasan(), cek = n.draf + n.ubah;
    const tot = n.ok + cek + n[''];
    el.innerHTML = !tot ? 'Belum ada unit laptop ready.' : `${n.ok} tampil${cek ? ` • <b>${cek} nunggu lu cek</b>` : ''}${n[''] ? ` • ${n['']} belum ada` : ''}`;
  }
  const ST_NAMA = { ok: ['Tampil di katalog', 'ok'], ubah: ['Spek berubah, cek ulang', 'warn'], draf: ['Draf, belum dicek', 'warn'], '': ['Belum ada ulasan', ''] };
  function kartuUlasan(it, adaAI) {
    const st = ulasanStatus(it), c = cocokBuat(it), [lbl, cls] = ST_NAMA[st];
    const w = st && st !== 'ok' ? rawan(it.ulasan) : [];
    return `<div class="ul-it" data-id="${esc(it.id)}">
      <div class="ul-h"><b>${esc([it.nama, it.kondisi].filter(Boolean).join(' '))}</b><span class="ul-st ${cls}">${lbl}</span></div>
      <div class="ul-sp">${esc(App.spekPendek(it) || '')}</div>
      <div class="ul-ck">${c ? '<b>Cocok buat:</b> ' + c.keys.map((k) => esc(KEB[k])).join(' • ') : 'Prosesor gak dikenali, jadi label Cocok buat gak tampil. Lengkapi spek prosesornya.'}</div>
      ${c ? `<div class="ul-tx">${esc(c.tx)}</div>` : ''}
      <textarea rows="3" maxlength="500" placeholder="Belum ada ulasan. Tekan Bikin ulang buat draf dari AI, atau tulis sendiri.">${esc(it.ulasan || '')}</textarea>
      ${w.length ? `<p class="ul-warn">⚠️ Cek lagi, tulisannya nyebut ${esc(w.join(', '))}. Pastikan bener, atau hapus kalimatnya.</p>` : ''}
      <div class="ul-ak"><button type="button" class="btn small green" data-a="ok">✓ Setujui</button><button type="button" class="btn small ghost" data-a="ai"${adaAI ? '' : ' disabled'}>✨ ${it.ulasan ? 'Bikin ulang' : 'Bikin draf'}</button><button type="button" class="btn small ghost" data-a="hapus"${it.ulasan ? '' : ' disabled'}>Hapus</button></div>
    </div>`;
  }
  function bukaUlasan() {
    const urut = { ubah: 0, draf: 1, '': 2, ok: 3 };
    const ids = unitKatalog().sort((a, b) => urut[ulasanStatus(a)] - urut[ulasanStatus(b)]).map((it) => it.id);
    App.sheet('Ulasan Unit di Katalog', '<div id="ulIsi"></div>', (root) => {
      const isi = root.querySelector('#ulIsi');
      const adaAI = !!(App.AIKeys && App.AIKeys.any());
      const gambar = () => {
        const list = ids.map((id) => App.Stok.get(id)).filter(Boolean);
        const kosong = list.filter((it) => !ulasanStatus(it)).length;
        let h = '<p class="hint">Label <b>Cocok buat</b> dihitung otomatis dari spek dan langsung tampil. Paragraf ulasan ditulis AI (Gemini atau Groq, sesuai pilihan di Opsi) sebagai draf, dan baru tampil di katalog setelah lu cek lalu tekan <b>Setujui</b>. Keterangan unit tetap tampil di bawahnya.</p>';
        if (!list.length) h += '<p class="hint">Belum ada unit laptop ready di katalog.</p>';
        else if (kosong) h += `<div class="action-row"><button class="btn green" id="ulSemua" type="button"${adaAI ? '' : ' disabled'}>✨ Bikin draf ${kosong} unit yang belum ada</button></div>`;
        if (list.length && !adaAI) h += '<p class="hint">Draf otomatis butuh API Key Gemini atau Groq di tab Opsi. Tanpa itu, ulasan bisa ditulis sendiri.</p>';
        isi.innerHTML = h + list.map((it) => kartuUlasan(it, adaAI)).join('');
        infoUlasan();
      };
      const ubahUnit = (id, fn) => { const it = App.Stok.get(id); if (!it) return null; fn(it); App.Stok.upsert(it); return it; };
      const terapkan = (hasil) => {
        let n = 0;
        Object.keys(hasil).forEach((k) => {
          const id = ids.find((x) => String(x).toLowerCase() === k); if (!id) return;
          ubahUnit(id, (it) => { it.ulasan = hasil[k]; it.ulasanOk = false; delete it.ulasanSig; }); n++;
        });
        return n;
      };
      const minta = async (list) => {
        try {
          const n = terapkan(await bikinUlasan(list));
          toast(n ? `${n} draf ulasan jadi. Cek dulu, terus tekan Setujui` : 'AI gak ngasih draf. Coba lagi sebentar lagi');
        } catch (e) { toast('Bikin draf gagal: ' + e.message); } finally { App.loading(false); }
        gambar();
      };
      isi.addEventListener('change', (e) => {
        const ta = e.target.closest('textarea'); if (!ta) return;
        const id = ta.closest('.ul-it').dataset.id, t = bersihUlasan(ta.value);
        const it = App.Stok.get(id); if (!it || t === String(it.ulasan || '').trim()) return;
        ubahUnit(id, (x) => { if (t) { x.ulasan = t; x.ulasanOk = false; delete x.ulasanSig; } else { delete x.ulasan; delete x.ulasanOk; delete x.ulasanSig; } });
        gambar();
      });
      isi.addEventListener('click', (e) => {
        if (e.target.closest('#ulSemua')) { minta(ids.map((id) => App.Stok.get(id)).filter((it) => it && !ulasanStatus(it))); return; }
        const b = e.target.closest('button[data-a]'); if (!b) return;
        const box = b.closest('.ul-it'), id = box.dataset.id, a = b.dataset.a;
        if (a === 'ok') {
          const t = bersihUlasan(box.querySelector('textarea').value);
          if (!t) { toast('Tulis ulasannya dulu, atau tekan Bikin draf'); return; }
          ubahUnit(id, (it) => { it.ulasan = t; it.ulasanOk = true; it.ulasanSig = sigUnit(it); });
          toast(cfg().at ? 'Disetujui. Tampil di katalog setelah terbit berikutnya' : 'Disetujui. Tampil setelah katalog diterbitkan');
          gambar();
        } else if (a === 'hapus') {
          ubahUnit(id, (it) => { delete it.ulasan; delete it.ulasanOk; delete it.ulasanSig; }); gambar();
        } else if (a === 'ai') { const it = App.Stok.get(id); if (it) minta([it]); }
      });
      gambar();
    }, { cls: 'ul-sheet' });
  }

  function pasang() {
    const kt = $('#ktCard'); if (!kt) return;
    $('#ktUrl').addEventListener('change', (e) => {
      const v = e.target.value.trim(); const u = normUrl(v);
      if (v && !u) { toast('Alamat katalog belum benar'); return; }
      if (u && cfg().url && u !== cfg().url) simpan({ url: u, at: '', n: 0, err: '' }); else simpan({ url: u });
      e.target.value = u; renderInfo();
    });
    const dpIn = $('#ktDp');
    if (dpIn) dpIn.addEventListener('change', (e) => {
      const raw = String(e.target.value || '').trim(), v = Math.round(Number(raw) || 0);
      if (raw && !(v >= 1 && v <= 90)) { toast('DP minimal diisi 1 sampai 90 persen, atau kosongin'); e.target.value = dpPersen() || ''; return; }
      simpan({ dp: v }); e.target.value = v || '';
      const c = cfg();
      if (bolehOtomatis()) { jadwal(2000); toast(v ? `Katalog bakal nampilin contoh DP ${v}%` : 'Contoh DP gak ditampilkan lagi di katalog'); }
      else toast(c.at ? 'Tersimpan. Tekan Terbitkan Katalog biar ikut berubah' : 'Tersimpan. Muncul di katalog setelah diterbitkan');
    });
    $('#ktAuto').addEventListener('change', (e) => { simpan({ auto: e.target.checked }); toast(e.target.checked ? 'Katalog diperbarui otomatis tiap stok berubah' : 'Perbarui otomatis dimatikan'); renderInfo(); });
    $('#ktSalin').addEventListener('click', () => { const a = alamat(); if (a) salin(a + '/k', 'Link katalog disalin. Tempel di bio IG / TikTok'); });
    // ?pemilik=1: browser HP ini ditandai sebagai milik toko, kunjungannya gak masuk statistik
    $('#ktBuka').addEventListener('click', () => { const a = alamat(); if (a) buka(a + '/k?pemilik=1'); });
    $('#ktStat').addEventListener('click', bukaStat);
    const kl = $('#ktLinkPilih'); if (kl) kl.addEventListener('click', () => bukaLinkPilihan());
    const ul = $('#ktUlasan'); if (ul) ul.addEventListener('click', bukaUlasan);
    const tk = $('#ktTesti'); if (tk) tk.addEventListener('click', bukaTesti);
    labelTesti();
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
  { const lp = $('#btnLinkPilih'); if (lp) lp.addEventListener('click', () => bukaLinkPilihan()); }
  ['tabshow', 'stokchange'].forEach((ev) => document.addEventListener(ev, renderInfo));
  document.addEventListener('tabshow', () => { segarkanSepi(); });
  setTimeout(() => segarkanSepi(), 5000);

  App.Katalog = { buka, cfg, bangun, terbitkan, linkUnit, dpPersen, kodeServis, siapServis, linkServis, servisPublik, kirimServis, servisBerubah, statusPublik, mirip, normUrl, alamat, alamatApp, salin, KEY: K, _otomatis: otomatis, bukaStat, htmlStat,
    cocokBuat, KEB, sigUnit, ulasanStatus, rawan, bersihUlasan, promptUlasan, bikinUlasan, bukaUlasan, hitungUlasan,
    sepi, simpanSepi, segarkanSepi, tambahTesti, hapusTesti, testiKatalog, bukaTesti, cekPublik, TESTI_KEY, SEPI_KEY, cocokFilter, linkFilter, judulFilter, bukaLinkPilihan, dicariVsStok, htmlDicari, BUDGET };
})();
