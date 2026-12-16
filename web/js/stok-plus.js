/* PR 11 — data unit & harga (dipakai tab Stok & Poster):
 *  - skor performa laptop (poster), spek otomatis dari nama model / foto (AI Gemini → Groq)
 *  - rapikan foto otomatis (terang/kontras + potong 4:3), foto tambahan per unit (lokal, tidak ikut paket sinkron)
 *  - sumber barang (pemasok / beli dari konsumen), banding harga pemasok, harga terendah, kalkulator harga jual
 *  - riwayat unit & peringatan SN yang pernah terjual */
(function () {
  const { $, esc, rp, toast } = App;
  const DAY = 864e5;

  // =====================================================================
  // SKOR PERFORMA (0–10) dari prosesor, RAM, penyimpanan, kartu grafis
  // =====================================================================
  function skorPerforma(it) {
    if (!it || App.kat(it) !== 'laptop') return null;
    const cpu = (App.specVal(it, 'prosesor') + ' ' + (it.nama || '')).toLowerCase();
    const ramT = App.specVal(it, 'ram'), disk = App.specVal(it, 'penyimpanan').toLowerCase();
    const gpu = (App.specVal(it, 'grafis') + ' ' + cpu).toLowerCase();
    let s;
    if (/core\s*ultra\s*(9|7)/.test(cpu)) s = 8.5;
    else if (/core\s*ultra\s*5/.test(cpu)) s = 7.5;
    else if (/\bi9\b|ryzen\s*9/.test(cpu)) s = 8.5;
    else if (/\bi7\b|ryzen\s*7/.test(cpu)) s = 7;
    else if (/\bi5\b|ryzen\s*5/.test(cpu)) s = 5.5;
    else if (/\bi3\b|ryzen\s*3/.test(cpu)) s = 4;
    else if (/celeron|pentium|athlon|atom|\ba(4|6|9)\b|\ba\d-|\bn\d{3,4}\b|e1-|e2-/.test(cpu)) s = 2;
    else if (/m1|m2|m3|apple/.test(cpu)) s = 7.5;
    else return null; // prosesor tidak dikenali: skor tidak ditampilkan
    // generasi Intel (i5-8250U → 8, i5-1145G7 → 11) / seri Ryzen (5500U → 5)
    let m = /i[3579][-\s]?(\d{4,5})/.exec(cpu);
    if (m) { const n = m[1]; const gen = n.length === 5 ? +n.slice(0, 2) : +n[0]; s += Math.max(-2, Math.min(2, (gen - 8) * 0.4)); }
    m = /ryzen\s*\d\s*(?:pro\s*)?(\d)\d{3}/.exec(cpu);
    if (m) s += Math.max(-1, Math.min(2, (+m[1] - 3) * 0.4));
    const ram = +((/(\d+)\s*gb/i.exec(ramT) || [])[1] || 0);
    if (ram) s += ram >= 32 ? 1.5 : ram >= 16 ? 1 : ram >= 8 ? 0 : -1;
    if (/ssd|nvme|m\.2/.test(disk)) s += 0.5; else if (/hdd|hard/.test(disk)) s -= 1;
    const dgpu = /rtx|gtx|radeon\s*rx|\bmx\s?\d{3}|quadro|arc\s*a\d/.test(gpu);
    if (dgpu) s += 1;
    // tanpa kartu grafis terpisah: maks. 8 (tidak disebut "gaming")
    s = Math.max(1, Math.min(dgpu ? 10 : 8, Math.round(s)));
    const cocok = s <= 3 ? 'Office & Internet' : s <= 5 ? 'Office & Belajar' : s <= 7 ? 'Kerja & Multitasking' : s <= 8 ? 'Desain & Editing' : 'Gaming & Kerja Berat';
    return { skor: s, cocok };
  }

  // =====================================================================
  // SPEK OTOMATIS (AI): dari nama model (teks) atau dari foto stiker / layar spesifikasi
  // =====================================================================
  const SPEC_ORDER = [['Prosesor', 'cpu'], ['Grafis', 'gpu'], ['RAM', 'ram'], ['Penyimpanan', 'ssd'], ['Layar', 'layar'], ['Keyboard/OS', 'os'], ['Fitur & Port', 'fitur']];
  /** gabungkan hasil AI ke daftar spek: hanya mengisi baris yang masih kosong / belum ada */
  function mergeSpecs(cur, found) {
    const out = (cur || []).map((s) => Object.assign({}, s));
    let n = 0;
    (found || []).forEach((f) => {
      const v = String(f.value || '').trim(); if (!v) return;
      const lab = String(f.label || '').trim();
      const hit = out.find((s) => s.label && lab && s.label.toLowerCase().split(/[ /&]/)[0] === lab.toLowerCase().split(/[ /&]/)[0]);
      if (hit) { if (!String(hit.value || '').trim()) { hit.value = v; n++; } }
      else if (out.length < 9) { out.push({ label: lab, value: v, icon: App.iconFor(lab, v) }); n++; }
    });
    return { specs: out, n };
  }
  const SPEC_PROMPT = (nama) => `Laptop: "${nama}". Tuliskan spesifikasi PABRIK yang paling umum untuk model ini dalam bahasa Indonesia. Kembalikan HANYA JSON array tanpa penjelasan:
[{"label":"Prosesor","value":"..."},{"label":"Grafis","value":"..."},{"label":"RAM","value":"..."},{"label":"Penyimpanan","value":"..."},{"label":"Layar","value":"ukuran inch + resolusi"},{"label":"Keyboard/OS","value":"..."},{"label":"Fitur & Port","value":"..."}]
Singkat (maks. 40 karakter per nilai). Jika model punya beberapa varian, pilih varian paling umum dan JANGAN mengarang angka yang tidak pasti (hilangkan barisnya).`;
  async function spekDariNama(nama) {
    if (!String(nama || '').trim()) throw new Error('Isi nama / tipe laptop dulu');
    const r = await App.askAI(SPEC_PROMPT(nama));
    return { provider: r.provider, specs: App.normSpecs({ specs: r.list }) };
  }
  async function spekDariFoto(file) {
    const r = await App.readPhotoAI('stok', file);
    const o = (r.list || [])[0] || {};
    return { provider: r.provider, specs: App.normSpecs(o), nama: o.nama || '' };
  }

  // =====================================================================
  // RAPIKAN FOTO: kecerahan/kontras otomatis (auto-levels) + bingkai 4:3 yang mengikuti letak barang
  // (barang dicari dari beda warna dengan latar di pojok foto; bingkai diperbesar dan sisanya diisi warna latar,
  //  jadi barang tidak pernah terpotong; foto tanpa latar polos dimasukkan utuh)
  // =====================================================================
  function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('foto tidak terbaca')); i.src = src; }); }
  function cariBarang(img) {
    const W = img.naturalWidth, H = img.naturalHeight;
    const k = Math.min(1, 320 / Math.max(W, H));
    const w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
    const px = g.getImageData(0, 0, w, h).data;
    // warna latar = rata-rata 4 pojok (5x5 piksel)
    let r = 0, gg = 0, b = 0, a = 0, n = 0;
    [[0, 0], [w - 5, 0], [0, h - 5], [w - 5, h - 5]].forEach(([x0, y0]) => {
      for (let y = Math.max(0, y0); y < Math.min(h, y0 + 5); y++) for (let x = Math.max(0, x0); x < Math.min(w, x0 + 5); x++) {
        const i = (y * w + x) * 4; r += px[i]; gg += px[i + 1]; b += px[i + 2]; a += px[i + 3]; n++;
      }
    });
    r /= n; gg /= n; b /= n; a /= n;
    const transparan = a < 128;
    const bg = transparan ? '#ffffff' : `rgb(${Math.round(r)},${Math.round(gg)},${Math.round(b)})`;
    let x1 = w, y1 = h, x2 = -1, y2 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const beda = transparan ? px[i + 3] > 24 : (px[i + 3] > 24 && Math.abs(px[i] - r) + Math.abs(px[i + 1] - gg) + Math.abs(px[i + 2] - b) > 60);
      if (beda) { if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y; }
    }
    if (x2 < 0) return { box: null, bg, transparan };
    return { box: { x: x1 / k, y: y1 / k, w: (x2 - x1 + 1) / k, h: (y2 - y1 + 1) / k }, bg, transparan };
  }
  async function rapikanFoto(dataUrl) {
    const img = await loadImg(dataUrl);
    const W = img.naturalWidth, H = img.naturalHeight;
    const { box, bg, transparan } = cariBarang(img);
    // jendela 4:3 di koordinat foto asli
    let sw, sh, cx, cy;
    const latarPolos = box && box.w * box.h < W * H * 0.92;
    if (latarPolos) {
      sw = Math.max(box.w * 1.12, box.h * 1.12 * 4 / 3); sh = sw * 3 / 4;
      cx = box.x + box.w / 2; cy = box.y + box.h / 2;
    } else { // foto penuh / screenshot: jangan dipotong, seluruh foto dimasukkan ke bingkai 4:3 (sisanya diisi warna latar)
      sw = Math.max(W, H * 4 / 3); sh = sw * 3 / 4;
      cx = W / 2; cy = H / 2;
    }
    let sx = cx - sw / 2, sy = cy - sh / 2;
    // geser ke dalam foto bila masih muat, supaya latar tambahan sesedikit mungkin
    if (sw <= W) sx = Math.min(Math.max(0, sx), W - sw);
    if (sh <= H) sy = Math.min(Math.max(0, sy), H - sh);
    const out = Math.round(Math.min(1600, Math.max(480, sw)));
    const c = document.createElement('canvas'); c.width = out; c.height = Math.round(out * 3 / 4);
    const g = c.getContext('2d');
    const k = c.width / sw;
    g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, -sx * k, -sy * k, W * k, H * k);
    if (transparan) return c.toDataURL('image/webp', 0.86);
    const d = g.getImageData(0, 0, c.width, c.height), px = d.data;
    // histogram luminans → batas 1% gelap & 1% terang
    const hist = new Uint32Array(256);
    for (let i = 0; i < px.length; i += 16) hist[(px[i] * 77 + px[i + 1] * 150 + px[i + 2] * 29) >> 8]++;
    const total = hist.reduce((a, b) => a + b, 0);
    let lo = 0, hi = 255, acc = 0;
    while (lo < 254 && (acc += hist[lo]) < total * 0.01) lo++;
    acc = 0; while (hi > lo + 1 && (acc += hist[hi]) < total * 0.01) hi--;
    if (hi - lo < 40) return c.toDataURL('image/webp', 0.86); // foto sudah datar (mis. latar polos): cukup dibingkai
    const kk = 255 / (hi - lo);
    const lut = new Uint8ClampedArray(256);
    for (let v = 0; v < 256; v++) lut[v] = (v - lo) * kk;
    for (let i = 0; i < px.length; i += 4) { px[i] = lut[px[i]]; px[i + 1] = lut[px[i + 1]]; px[i + 2] = lut[px[i + 2]]; }
    g.putImageData(d, 0, 0);
    return c.toDataURL('image/webp', 0.86);
  }
  const AUTO_KEY = 'dev_auto_rapikan';
  const autoRapikan = { get: () => Store.LS.get(AUTO_KEY, true) !== false, set: (v) => Store.LS.set(AUTO_KEY, !!v) };

  // =====================================================================
  // SN PERNAH TERJUAL / DIHAPUS
  // =====================================================================
  /** cari jejak SN di unit terhapus & riwayat nota (bukan VOID). → [{ jenis, teks }] */
  function snHistory(sn, exceptId) {
    const k = App.normKey(sn); if (!k) return [];
    const out = [];
    Store.Laptops.all().forEach((x) => {
      if (x.id === exceptId || !x.deletedAt || App.normKey(x.sn) !== k) return;
      out.push({ jenis: 'hapus', teks: `pernah ada di stok "${x.nama}" lalu dihapus ${new Date(x.deletedAt).toLocaleDateString('id-ID')}` });
    });
    (Store.LS.get('lb_nota_riwayat', []) || []).forEach((n) => {
      if (n.voidedAt) return;
      (n.items || []).forEach((it) => {
        if (App.normKey(it.sn) === k && it.stokId !== exceptId) out.push({ jenis: 'nota', teks: `pernah terjual di nota ${n.no || '-'} (${n.tanggal || ''}${n.nama ? ', ' + n.nama : ''})` });
      });
    });
    return out;
  }

  // =====================================================================
  // RIWAYAT UNIT: masuk, perubahan (perangkat ini), nota, terjual
  // =====================================================================
  const tgl = (v) => { const d = new Date(v); return isNaN(d) ? '-' : d.toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
  const LBL = { harga: 'Harga jual', hargaModal: 'Modal', hargaMin: 'Harga terendah', hargaBos: 'Harga toko bos', potonganBos: 'Potongan dari bos', status: 'Status', qty: 'Qty', garansi: 'Garansi', sn: 'SN', nama: 'Nama', kondisi: 'Kondisi', deletedAt: 'Dihapus', favorit: 'Favorit', tglMasuk: 'Tgl masuk', brand: 'Brand', dipesanAt: 'Dipesan (DP)' };
  const fv = (f, v) => (v == null || v === '' ? '–' : /harga|modal|potongan/i.test(f) ? rp(v) : f === 'status' ? (v === 'terjual' ? 'TERJUAL' : 'READY') : f === 'dipesanAt' ? tgl(v) : f === 'garansi' ? App.garansiLabel(v) : typeof v === 'object' ? '…' : String(v));
  function riwayatSheet(it) {
    const ev = [];
    const masuk = it.tglMasuk ? new Date(it.tglMasuk + 'T08:00:00').getTime() : it.created;
    ev.push({ t: masuk || 0, ic: '📥', tx: `Masuk stok${it.sumber && it.sumber.nama ? ` dari ${esc(it.sumber.nama)}` : ''}${Number(it.hargaModal) ? ` <span class="owner-only">• modal ${rp(it.hargaModal)}</span>` : ''}` });
    App.Changes.all().filter((c) => c.entity === 'laptop' && c.entityId === it.id && c.updateType !== 'TAMBAH').forEach((c) => {
      const d = (c.diff || []).filter((x) => LBL[x.field] && x.field !== 'terjualAt');
      if (!d.length) return;
      const owner = d.some((x) => /modal|hargaMin|potongan|hargaBos/i.test(x.field));
      ev.push({ t: Date.parse(c.changedAt), ic: c.updateType === 'UBAH_HARGA' ? '💰' : c.updateType === 'UBAH_STATUS' ? '🔄' : c.updateType === 'HAPUS' ? '🗑️' : '✏️',
        tx: `<span class="${owner ? 'owner-only' : ''}">${d.map((x) => `${LBL[x.field]}: ${esc(fv(x.field, x.before))} → <b>${esc(fv(x.field, x.after))}</b>`).join('<br>')}</span>` });
    });
    (Store.LS.get('lb_nota_riwayat', []) || []).forEach((n) => {
      (n.items || []).forEach((x) => {
        if (x.stokId !== it.id && !(it.sn && App.normKey(x.sn) === App.normKey(it.sn))) return;
        ev.push({ t: n.saved || Date.parse(n.tanggal) || 0, ic: '🧾', tx: `Nota <b>${esc(n.no || '-')}</b>${n.nama ? ' • ' + esc(n.nama) : ''} • ${rp(x.harga)}${n.voidedAt ? ' <span class="badge sold">VOID</span>' : ''}` });
      });
    });
    if (it.status === 'terjual' && it.terjualAt) ev.push({ t: it.terjualAt, ic: '✅', tx: it.lakuDi === 'bos' ? 'Laku di toko bos' : 'Ditandai TERJUAL' });
    ev.sort((a, b) => a.t - b.t);
    App.sheet('Riwayat: ' + it.nama, `
      <p class="hint">Perubahan yang tercatat di perangkat ini + nota yang memuat unit / SN ini.</p>
      <div class="rw-tl">${ev.map((e) => `<div class="rw-ev"><span class="rw-ic">${e.ic}</span><div><small>${e.t ? tgl(e.t) : '-'}</small><div>${e.tx}</div></div></div>`).join('')}</div>`);
  }

  // =====================================================================
  // SUMBER BARANG: pemasok / beli dari konsumen + banding harga pemasok
  // =====================================================================
  const namaPemasok = () => [...new Set(Store.Laptops.all().filter((x) => x.sumber && x.sumber.jenis === 'pemasok' && x.sumber.nama).map((x) => x.sumber.nama.trim()))].sort((a, b) => a.localeCompare(b, 'id'));
  const modelKey = (it) => [App.normKey(it.nama).replace(/\((2ND|SECOND|BEKAS)\)/g, '').trim(), App.normKey(App.specVal(it, 'prosesor')).replace(/\s/g, ''), App.normKey(App.specVal(it, 'ram')).replace(/\s/g, '')].join('|');
  function pemasokSheet() {
    const units = Store.Laptops.all().filter((x) => !x.purgedAt && x.sumber && x.sumber.nama && Number(x.hargaModal));
    const by = new Map();
    units.forEach((x) => { const k = x.sumber.nama.trim(); if (!by.has(k)) by.set(k, []); by.get(k).push(x); });
    const rows = [...by.entries()].sort((a, b) => b[1].length - a[1].length).map(([nm, l]) => {
      const tot = l.reduce((a, x) => a + (Number(x.hargaModal) || 0) * (App.kat(x) === 'laptop' ? 1 : Number(x.qty) || 1), 0);
      const jenis = l[0].sumber.jenis === 'konsumen' ? 'Konsumen' : 'Pemasok';
      return `<tr><td><b>${esc(nm)}</b><small>${jenis}</small></td><td class="c">${l.length}</td><td class="r">${rp(tot)}</td></tr>`;
    }).join('');
    // banding: model sama dari ≥2 sumber berbeda
    const groups = new Map();
    units.filter((x) => App.kat(x) === 'laptop').forEach((x) => { const k = modelKey(x); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x); });
    const band = [...groups.values()].filter((l) => new Set(l.map((x) => x.sumber.nama.trim())).size >= 2).map((l) => {
      const min = Math.min(...l.map((x) => Number(x.hargaModal)));
      return `<div class="bd-g"><b>${esc(l[0].nama)}</b><small>${esc(App.spekPendek(l[0]))}</small>
        ${l.sort((a, b) => a.hargaModal - b.hargaModal).map((x) => `<div class="bd-r ${Number(x.hargaModal) === min ? 'best' : ''}"><span>${esc(x.sumber.nama)}${x.deletedAt ? ' (dihapus)' : x.status === 'terjual' ? ' (terjual)' : ''}</span><span>${new Date((x.tglMasuk ? Date.parse(x.tglMasuk) : x.created) || 0).toLocaleDateString('id-ID', { month: 'short', year: '2-digit' })}</span><b>${rp(x.hargaModal)}</b></div>`).join('')}</div>`;
    }).join('');
    App.sheet('🏪 Pemasok & Banding Harga', `
      <p class="hint">Dari kolom <b>Sumber Barang</b> di form stok (hanya unit yang modalnya diisi). Data ini internal: tidak tampil di poster/WA dan ikut paket sinkron hanya bila "Sertakan Harga Modal" dinyalakan.</p>
      ${rows ? `<table class="pm-tbl"><thead><tr><th>Sumber</th><th class="c">Unit</th><th class="r">Total modal</th></tr></thead><tbody>${rows}</tbody></table>` : '<p class="hint">Belum ada unit dengan sumber barang. Isi di Edit Barang → Sumber Barang.</p>'}
      <h3 class="mt">Banding harga modal (model sama)</h3>
      ${band || '<p class="hint">Belum ada model yang sama dari 2 sumber berbeda.</p>'}`);
  }

  /** teks WA bukti beli dari konsumen (dikirim ke nomor penjual) */
  function buktiBeliText(it) {
    const s = it.sumber || {};
    return ['*BUKTI PEMBELIAN – LAPTOP BENGKULU*', '',
      `Tanggal: ${new Date(it.tglMasuk ? it.tglMasuk + 'T08:00:00' : it.created || Date.now()).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`,
      `Dibeli dari: ${s.nama || '-'}`, `Barang: ${it.nama}${it.kondisi ? ' ' + it.kondisi : ''}`, it.sn ? `SN: ${it.sn}` : '',
      `Harga beli: *${rp(it.hargaModal)}*`, '',
      'Barang sudah diterima toko sesuai pengecekan bersama. Terima kasih 🙏', `Laptop Bengkulu • ${App.TOKO.wa}`].filter((x) => x !== '').join('\n');
  }

  /** harga jual saran: (modal + biaya) dibagi/ditambah target laba, dibulatkan ke atas kelipatan 50 rb */
  function hargaSaran(modal, biaya, target, mode) {
    const dasar = (Number(modal) || 0) + (Number(biaya) || 0);
    if (!dasar) return 0;
    const raw = mode === 'rp' ? dasar + (Number(target) || 0) : dasar * (1 + (Number(target) || 0) / 100);
    return Math.ceil(raw / 50000) * 50000;
  }

  // ---------- putar & potong foto produk (layar penuh, tanpa internet) ----------
  let editBuka = null;
  /** buka editor; hasil: dataURL baru, atau null bila dibatalkan */
  function editFoto(dataUrl) {
    return new Promise(async (selesai) => {
      let img;
      try { img = await loadImg(dataUrl); } catch (e) { toast('Foto tidak bisa dibuka'); selesai(null); return; }
      const MAX = 1600;
      let rot = 0, src = null, W = 0, H = 0, rasio = 0, r = null, s = 1;
      const ov = document.createElement('div');
      ov.className = 'penuh foto-edit'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Putar dan potong foto');
      ov.innerHTML = `<div class="fe-head"><button type="button" class="btn small ghost" data-a="batal">Batal</button><b>Putar &amp; Potong</b><button type="button" class="btn small green" data-a="pakai">Pakai</button></div>
        <div class="fe-stage"><div class="fe-wrap"><canvas></canvas><div class="fe-crop"><i data-h="nw"></i><i data-h="ne"></i><i data-h="sw"></i><i data-h="se"></i></div></div></div>
        <div class="fe-bar">
          <div class="seg mini fe-rasio"><button type="button" data-r="0" class="active">Bebas</button><button type="button" data-r="1.3333">4:3</button><button type="button" data-r="1">1:1</button><button type="button" data-r="0.75">3:4</button></div>
          <div class="fe-putar"><button type="button" class="btn small ghost" data-a="kiri">⟲ Putar Kiri</button><button type="button" class="btn small ghost" data-a="kanan">⟳ Putar Kanan</button><button type="button" class="btn small ghost" data-a="reset">Ulang</button></div>
        </div>`;
      document.body.appendChild(ov); document.body.classList.add('penuh-buka');
      const cv = ov.querySelector('canvas'), wrap = ov.querySelector('.fe-wrap'), stage = ov.querySelector('.fe-stage'), crop = ov.querySelector('.fe-crop');
      function bangun() {
        const k = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight));
        const iw = Math.round(img.naturalWidth * k), ih = Math.round(img.naturalHeight * k);
        const tegak = rot % 180 !== 0;
        W = tegak ? ih : iw; H = tegak ? iw : ih;
        src = document.createElement('canvas'); src.width = W; src.height = H;
        const g = src.getContext('2d'); g.imageSmoothingQuality = 'high';
        g.translate(W / 2, H / 2); g.rotate(rot * Math.PI / 180); g.drawImage(img, -iw / 2, -ih / 2, iw, ih);
        cv.width = W; cv.height = H; cv.getContext('2d').drawImage(src, 0, 0);
        ukur(); pasRasio();
      }
      function ukur() {
        s = Math.min((stage.clientWidth - 24) / W, (stage.clientHeight - 24) / H) || 0.2;
        wrap.style.width = Math.round(W * s) + 'px'; wrap.style.height = Math.round(H * s) + 'px';
        cv.style.width = '100%'; cv.style.height = '100%';
      }
      function pasRasio() {
        if (!rasio) r = { x: 0, y: 0, w: W, h: H };
        else { let w = W, h = w / rasio; if (h > H) { h = H; w = h * rasio; } r = { x: (W - w) / 2, y: (H - h) / 2, w, h }; }
        gambar();
      }
      function gambar() {
        Object.assign(crop.style, { left: r.x * s + 'px', top: r.y * s + 'px', width: r.w * s + 'px', height: r.h * s + 'px' });
      }
      // geser kotak / tarik sudut
      let tarik = null;
      crop.addEventListener('pointerdown', (e) => {
        e.preventDefault(); crop.setPointerCapture(e.pointerId);
        tarik = { h: e.target.dataset.h || 'move', x: e.clientX, y: e.clientY, r: Object.assign({}, r) };
      });
      crop.addEventListener('pointermove', (e) => {
        if (!tarik) return;
        const dx = (e.clientX - tarik.x) / s, dy = (e.clientY - tarik.y) / s, a = tarik.r, MIN = Math.max(40, Math.min(W, H) * 0.08);
        let { x, y, w, h } = a;
        if (tarik.h === 'move') { x = Math.min(Math.max(0, a.x + dx), W - a.w); y = Math.min(Math.max(0, a.y + dy), H - a.h); }
        else {
          const kiri = tarik.h.includes('w'), atas = tarik.h.includes('n');
          const ax = kiri ? a.x + a.w : a.x, ay = atas ? a.y + a.h : a.y; // sudut yang diam
          let nx = (kiri ? a.x : a.x + a.w) + dx, ny = (atas ? a.y : a.y + a.h) + dy;
          nx = Math.min(Math.max(0, nx), W); ny = Math.min(Math.max(0, ny), H);
          w = Math.max(MIN, Math.abs(nx - ax)); h = Math.max(MIN, Math.abs(ny - ay));
          if (rasio) {
            if (w / h > rasio) w = h * rasio; else h = w / rasio;
            const maxW = kiri ? ax : W - ax, maxH = atas ? ay : H - ay;
            if (w > maxW) { w = maxW; h = w / rasio; } if (h > maxH) { h = maxH; w = h * rasio; }
          } else { w = Math.min(w, kiri ? ax : W - ax); h = Math.min(h, atas ? ay : H - ay); }
          x = kiri ? ax - w : ax; y = atas ? ay - h : ay;
        }
        r = { x, y, w, h }; gambar();
      });
      const lepas = () => { tarik = null; };
      crop.addEventListener('pointerup', lepas); crop.addEventListener('pointercancel', lepas);
      ov.querySelector('.fe-rasio').addEventListener('click', (e) => {
        const b = e.target.closest('button[data-r]'); if (!b) return;
        ov.querySelectorAll('.fe-rasio button').forEach((x) => x.classList.toggle('active', x === b));
        rasio = Number(b.dataset.r) || 0; pasRasio();
      });
      function tutup(hasil) {
        if (editBuka !== tutup) return;
        editBuka = null; window.removeEventListener('resize', onResize);
        ov.remove(); document.body.classList.remove('penuh-buka'); selesai(hasil);
      }
      ov.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-a]'); if (!b) return;
        const a = b.dataset.a;
        if (a === 'kiri' || a === 'kanan') { rot = (rot + (a === 'kanan' ? 90 : 270)) % 360; bangun(); }
        else if (a === 'reset') { rot = 0; rasio = 0; ov.querySelectorAll('.fe-rasio button').forEach((x, i) => x.classList.toggle('active', i === 0)); bangun(); }
        else if (a === 'batal') tutup(null);
        else if (a === 'pakai') {
          const out = document.createElement('canvas');
          out.width = Math.max(1, Math.round(r.w)); out.height = Math.max(1, Math.round(r.h));
          const g = out.getContext('2d'); g.imageSmoothingQuality = 'high';
          g.drawImage(src, r.x, r.y, r.w, r.h, 0, 0, out.width, out.height);
          let d = out.toDataURL('image/webp', 0.88);
          if (!/^data:image\/webp/.test(d)) d = out.toDataURL('image/png');
          tutup(d);
        }
      });
      const onResize = () => { if (!src) return; const rel = { x: r.x / W, y: r.y / H, w: r.w / W, h: r.h / H }; ukur(); r = { x: rel.x * W, y: rel.y * H, w: rel.w * W, h: rel.h * H }; gambar(); };
      window.addEventListener('resize', onResize);
      editBuka = tutup;
      bangun();
    });
  }
  App.onBack(() => { if (!editBuka) return false; editBuka(null); return true; });

  App.StokPlus = { editFoto, skorPerforma, mergeSpecs, spekDariNama, spekDariFoto, rapikanFoto, autoRapikan, snHistory, riwayatSheet, pemasokSheet, namaPemasok, buktiBeliText, hargaSaran, SPEC_ORDER };
  const pmBtn = $('#btnPemasok'); if (pmBtn) pmBtn.addEventListener('click', pemasokSheet);
})();
