/* Komponen bersama: lembar dialog (sheet), normalisasi impor JSON, baca foto via API AI, backup */
(function () {
  const { $, esc, num, toast } = App;

  // ---------------- Sheet / dialog bawah ----------------
  let openSheet = null;
  /** opt.top / opt.foot = bagian yang tetap (sticky) di atas & bawah; hanya isi tengah yang bisa di-scroll.
   *  Bila opt diisi, onMount menerima elemen .sheet (seluruh dialog). */
  function sheet(title, bodyHTML, onMount, opt) {
    closeSheet();
    const wrap = document.createElement('div');
    wrap.className = 'sheet-wrap';
    wrap.innerHTML = `<div class="sheet${opt && opt.cls ? ' ' + opt.cls : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="sheet-head"><b>${esc(title)}</b><button type="button" class="sheet-x" aria-label="Tutup">✕</button></div>`
      + (opt && opt.top ? `<div class="sheet-top form">${opt.top}</div>` : '')
      + `<div class="sheet-body form">${bodyHTML}</div>`
      + (opt && opt.foot ? `<div class="sheet-foot">${opt.foot}</div>` : '') + '</div>';
    document.body.appendChild(wrap);
    document.body.classList.add('noscroll');
    const close = () => closeSheet();
    wrap.querySelector('.sheet-x').addEventListener('click', close);
    wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
    openSheet = wrap;
    tarikTutup(wrap);
    if (onMount) onMount(opt ? wrap.querySelector('.sheet') : wrap.querySelector('.sheet-body'), close);
    return close;
  }
  /** tarik lembar ke bawah buat nutup: dari judul kapan aja, dari isi kalau isinya lagi di paling atas */
  function tarikTutup(wrap, tutupFn) {
    const sh = wrap.querySelector('.sheet');
    const body = wrap.querySelector('.sheet-body');
    const head = wrap.querySelector('.sheet-head');
    head.insertAdjacentHTML('beforebegin', '<div class="sheet-grip" aria-hidden="true"></div>');
    const KETIK = 'input, textarea, select, [contenteditable], .no-tarik';
    let y0 = 0, x0 = 0, dy = 0, mode = '', yA = 0, tA = 0, v = 0, dariJudul = false;
    const atur = (d) => {
      sh.style.transform = d ? `translateY(${d}px)` : '';
      wrap.style.background = d ? `rgba(10,20,50,${(0.5 * Math.max(0, 1 - d / Math.max(300, sh.offsetHeight))).toFixed(3)})` : '';
    };
    sh.addEventListener('touchstart', (e) => {
      mode = '';
      if (e.touches.length !== 1) { mode = 'x'; return; }
      const t = e.target;
      dariJudul = !!t.closest('.sheet-head, .sheet-grip') && !t.closest('button');
      const diIsi = body.contains(t) && body.scrollTop <= 0 && !t.closest(KETIK);
      if (!dariJudul && !diIsi) { mode = 'x'; return; }
      y0 = yA = e.touches[0].clientY; x0 = e.touches[0].clientX; tA = Date.now(); dy = 0; v = 0;
    }, { passive: true });
    sh.addEventListener('touchmove', (e) => {
      if (mode === 'x' || e.touches.length !== 1) return;
      const y = e.touches[0].clientY, d = y - y0, dx = e.touches[0].clientX - x0;
      if (!mode) {
        if (Math.abs(d) < 8 && Math.abs(dx) < 8) return;
        if (d <= 0 || Math.abs(dx) > Math.abs(d) || (!dariJudul && body.scrollTop > 0)) { mode = 'x'; return; }
        mode = 'tarik'; sh.classList.add('ditarik');
      }
      if (e.cancelable) e.preventDefault();
      const now = Date.now(); if (now > tA) { v = (y - yA) / (now - tA); yA = y; tA = now; }
      dy = Math.max(0, d); atur(dy);
    }, { passive: false });
    const lepas = () => {
      if (mode !== 'tarik') { mode = ''; return; }
      mode = ''; sh.classList.remove('ditarik');
      if (Date.now() - tA > 100) v = 0; // udah berhenti dulu sebelum dilepas: bukan sentilan
      if (dy > Math.min(140, sh.offsetHeight * 0.25) || (v > 0.6 && dy > 40)) {
        atur(sh.offsetHeight + 40);
        setTimeout(() => { if (tutupFn) tutupFn(); else if (openSheet === wrap) closeSheet(); }, 180);
      } else atur(0);
    };
    sh.addEventListener('touchend', lepas);
    sh.addEventListener('touchcancel', lepas);
  }
  function closeSheet() {
    if (openSheet) { openSheet.remove(); openSheet = null; document.body.classList.remove('noscroll'); return true; }
    return false;
  }
  // tombol Kembali Android: tutup lembar dialog yang terbuka
  App.onBack(() => closeSheet());
  // keyboard (versi web/PC): Esc menutup lembar dialog yang terbuka
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && openSheet) closeSheet(); });

  // ---------------- Ikon otomatis dari judul spesifikasi ----------------
  function iconFor(label, value) {
    const t = (String(label || '') + ' ' + String(value || '')).toLowerCase();
    const L = String(label || '').toLowerCase();
    const test = (re) => re.test(L) || (!L && re.test(t));
    if (test(/proses|cpu|intel|ryzen|celeron|core/)) return 'cpu';
    if (test(/grafis|vga|gpu|graphics|radeon|nvidia|rtx/)) return 'gpu';
    if (test(/ram|memori/)) return 'ram';
    if (test(/hdd|hardisk|harddisk/)) return 'hdd';
    if (test(/ssd|penyimpanan|storage|nvme/)) return 'ssd';
    if (test(/layar|display|screen|inch|inci/)) return 'layar';
    if (test(/keyboard|backlit/)) return 'keyboard';
    if (test(/os|windows|sistem/)) return 'os';
    if (test(/port|usb|hdmi/)) return 'port';
    if (test(/finger|sidik/)) return 'finger';
    if (test(/baterai|battery/)) return 'baterai';
    if (test(/webcam|kamera|camera/)) return 'webcam';
    if (test(/wifi|bluetooth/)) return 'wifi';
    if (test(/touch|sentuh/)) return 'touch';
    if (test(/fitur/)) return 'port';
    return 'fitur';
  }

  // ---------------- Normalisasi data impor ----------------
  function parseGaransi(g) {
    const s = String(g == null ? '' : g).toLowerCase();
    if (!s) return '1';
    if (/non|tanpa|tidak|siap pakai|0/.test(s) && !/[13]\s*bulan/.test(s)) return 'non';
    if (/3/.test(s)) return '3';
    return '1';
  }
  const SPEC_KEYS = [
    ['prosesor', 'Prosesor'], ['processor', 'Prosesor'], ['cpu', 'Prosesor'], ['grafis', 'Grafis'], ['vga', 'Grafis'], ['gpu', 'Grafis'],
    ['ram', 'RAM'], ['penyimpanan', 'Penyimpanan'], ['storage', 'Penyimpanan'], ['ssd', 'Penyimpanan'], ['hdd', 'Penyimpanan'],
    ['layar', 'Layar'], ['display', 'Layar'], ['keyboard', 'Keyboard'], ['os', 'Sistem Operasi'], ['sistem_operasi', 'Sistem Operasi'],
    ['fitur', 'Fitur & Port'], ['port', 'Fitur & Port'], ['fitur_port', 'Fitur & Port'], ['keyboard_os', 'Keyboard/OS'],
  ];
  function normSpecs(o) {
    let specs = [];
    const src = o.specs || o.spesifikasi || o.spek;
    if (Array.isArray(src)) {
      specs = src.map((x) => (typeof x === 'string'
        ? (x.includes(':') ? { label: x.split(':')[0].trim(), value: x.split(':').slice(1).join(':').trim() } : { label: '', value: x })
        : { label: x.label || x.judul || x.nama || '', value: x.value || x.isi || x.nilai || '', icon: x.icon }));
    } else if (src && typeof src === 'object') {
      specs = Object.entries(src).map(([k, v]) => ({ label: k, value: String(v) }));
    } else if (typeof src === 'string') {
      specs = src.split(/\n|;/).map((x) => x.trim()).filter(Boolean).map((x) => (x.includes(':')
        ? { label: x.split(':')[0].trim(), value: x.split(':').slice(1).join(':').trim() } : { label: '', value: x }));
    } else {
      const seen = new Set();
      SPEC_KEYS.forEach(([k, label]) => {
        if (o[k] != null && String(o[k]).trim() && !seen.has(k)) { specs.push({ label, value: String(o[k]) }); seen.add(k); }
      });
    }
    return specs.filter((s) => String(s.value || '').trim())
      .map((s) => ({ icon: ICONS.SPEC[s.icon] ? s.icon : iconFor(s.label, s.value), label: String(s.label || ''), value: String(s.value) }))
      .slice(0, 9);
  }
  /** tanggal bebas (2026-11-02, 02/11/2026, 2-11-26) → YYYY-MM-DD, atau '' */
  function parseTanggal(v) {
    const s = String(v == null ? '' : v).trim(); if (!s) return '';
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
    let y, mo, d;
    if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; }
    else if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/.exec(s))) { d = +m[1]; mo = +m[2]; y = +m[3]; if (y < 100) y += 2000; }
    else return '';
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return '';
    return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
  /** kategori stok dari teks bebas; kosong → laptop */
  function parseKategori(v) {
    const t = String(v || '').toLowerCase();
    if (/printer|print/.test(t)) return 'printer';
    if (/part|sparepart|aksesori|komponen|ram|ssd|hdd|charger|baterai|keyboard/.test(t)) return 'part';
    return 'laptop';
  }
  const firstDef = (...v) => v.find((x) => x != null && x !== '');
  function normStok(o) {
    const nama = o.nama || o.name || o.nama_barang || o.tipe || o.model || o.nama_laptop;
    if (!nama) return null;
    const kategori = parseKategori(firstDef(o.kategori, o.category, o.jenis, o.kategori_barang));
    const base = {
      id: Store.uid(), kategori, status: /terjual|sold|habis/i.test(String(o.status || '')) ? 'terjual' : 'ready',
      sn: String(o.sn || o.serial || o.serial_number || ''),
      brand: String(o.brand || o.merek || '').trim(),
      nama: String(nama), kondisi: o.kondisi || '', warnaJudul: o.warnaJudul || 'navy',
      deskripsi: o.deskripsi || o.keunggulan || '',
      garansi: parseGaransi(o.garansi),
      part: o.part || 'SSD, LCD, RAM, Baterai',
      hargaModal: num(firstDef(o.harga_modal, o.hargaModal, o.modal, o.modal_kib, o.kib, 0)),
      harga: num(firstDef(o.harga_jual, o.hargaJual, o.harga, o.jual, o.harga_user, o.user, 0)),
      specs: kategori === 'part' ? [] : normSpecs(o),
    };
    if (!base.brand) delete base.brand;
    // sumber barang (internal): objek {jenis, nama, wa} dari pratinjau impor, atau teks nama pemasok dari JSON
    const sb = firstDef(o.sumber, o.sumber_barang, o.pemasok, '');
    if (sb && typeof sb === 'object' && (sb.jenis || sb.nama)) {
      const jenis = ['pemasok', 'konsumen', 'lain'].includes(sb.jenis) ? sb.jenis : 'lain';
      base.sumber = Object.assign({ jenis, nama: String(sb.nama || '').trim() }, sb.wa ? { wa: String(sb.wa).trim() } : {});
    } else if (typeof sb === 'string' && sb.trim()) base.sumber = { jenis: o.pemasok ? 'pemasok' : 'lain', nama: sb.trim() };
    // lokasi stok: "bos" / "toko bos" → ada di toko bos (dianggap baru dicek saat diimpor)
    if (/bos/i.test(String(firstDef(o.lokasi, o.lokasi_stok, '')))) { base.lokasi = 'bos'; base.cekAt = Date.now(); }
    const tm = parseTanggal(firstDef(o.tglMasuk, o.tgl_masuk, o.tanggal_masuk, o.masuk, ''));
    if (tm) base.tglMasuk = tm;
    if (kategori !== 'laptop') { base.qty = Math.max(0, parseInt(firstDef(o.qty, o.stok, o.stock, o.jumlah, 1), 10) || 0); delete base.status; }
    return base;
  }
  function normCctv(o) {
    const nama = o.nama_barang || o.nama || o.name || o.barang || o.produk;
    if (!nama) return null;
    let tipe = String(o.tipe || o.kategori || o.type || '').trim();
    let kode = String(o.kode || o.kode_barang || o.sku || '').trim();
    // AI lain sering menaruh kode model di kolom "tipe" → pakai sebagai kode bila bukan nama kategori CCTV
    const tipeKat = window.CCTV_TIPE.find((x) => x.toLowerCase() === tipe.toLowerCase());
    if (tipeKat) tipe = tipeKat;
    else if (tipe && !kode) { kode = tipe; tipe = ''; }
    const t = (tipe + ' ' + nama).toLowerCase();
    if (!window.CCTV_TIPE.includes(tipe)) {
      tipe = /dvr|xvr/.test(t) ? 'DVR' : /nvr/.test(t) ? 'NVR' : /hdd|hardisk|harddisk|purple|skyhawk/.test(t) ? 'HDD'
        : /kabel|cable|utp|rg59|coax/.test(t) ? 'Kabel' : /bnc|konektor|connector|rj45|dc jack/.test(t) ? 'Konektor'
        : /power supply|psu|adaptor|adapter/.test(t) ? 'Power Supply' : /\bjasa\b|instal|setting/.test(t) ? 'Jasa'
        : /monitor|\btv\b|televisi/.test(t) ? 'Monitor' : /kamera|camera|cam|bullet|dome|ipc|mp\b/.test(t) ? 'Kamera' : 'Lainnya';
    }
    return {
      id: Store.uid(), merek: String(o.merek || o.brand || '').trim(), kode, tipe, nama: String(nama).trim(),
      modal: num(firstDef(o.modal_kib, o.harga_modal, o.hargaModal, o.modal, o.kib, o.KIB, 0)),
      jual: num(firstDef(o.harga_user, o.harga_jual_default, o.harga_jual, o.hargaJual, o.jual, o.user, o.USER, 0)),
      satuan: o.satuan || (tipe === 'Kabel' ? 'meter' : 'unit'),
    };
  }
  /** Tabel teks → array objek. Mendukung: salin-tempel dari Excel / Google Sheets (dipisah TAB), atau file CSV (koma / titik koma).
   *  Baris pertama = judul kolom (mis. Nama, Kategori, SN, Harga Modal, Harga Jual, Prosesor, RAM, ...). */
  function parseTable(text) {
    const lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
    if (lines.length < 2) throw new Error('Tabel butuh baris judul + minimal 1 baris data');
    const head = lines[0];
    const delim = head.includes('\t') ? '\t' : (head.split(';').length > head.split(',').length ? ';' : ',');
    const splitRow = (line) => {
      if (delim === '\t') return line.split('\t').map((c) => c.trim().replace(/^"(.*)"$/s, '$1').replace(/""/g, '"'));
      const out = []; let cur = '', q = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (q) { if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
        else if (ch === '"') q = true;
        else if (ch === delim) { out.push(cur.trim()); cur = ''; }
        else cur += ch;
      }
      out.push(cur.trim());
      return out;
    };
    const keys = splitRow(head).map((h) => h.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''));
    if (keys.filter(Boolean).length < 2) throw new Error('Judul kolom tidak terbaca');
    return lines.slice(1).map((l) => {
      const cells = splitRow(l); const o = {};
      keys.forEach((k, i) => { if (k && cells[i] != null && cells[i] !== '') o[k] = cells[i]; });
      return o;
    }).filter((o) => Object.keys(o).length);
  }
  const looksTable = (t) => !/^[\[{]/.test(t) && /[\t;,]/.test(t.split(/\r?\n/)[0] || '') && t.split(/\r?\n/).filter((l) => l.trim()).length >= 2;
  /** Ambil array dari teks JSON (toleran: ada teks lain di sekitarnya, atau objek {items:[...]}) atau tabel Excel/CSV */
  function parseJSONList(text) {
    let t = String(text || '').trim();
    if (looksTable(t) && !/```/.test(t)) return parseTable(t);
    // pagar markdown ``` (json) yang ikut tersalin dari chat AI, termasuk teks pembuka/penutup di luarnya
    const fence = /```[a-zA-Z]*\s*([\s\S]*?)```/.exec(t);
    if (fence) t = fence[1].trim();
    t = t.replace(/^```[a-zA-Z]*/, '').replace(/```$/, '').trim();
    let data;
    try { data = JSON.parse(t); } catch (e) {
      const a = t.indexOf('['), b = t.lastIndexOf(']');
      if (a >= 0 && b > a) data = JSON.parse(t.slice(a, b + 1));
      else throw new Error('Format JSON tidak valid');
    }
    if (Array.isArray(data)) return data;
    if (data && typeof data === 'object') {
      const arr = ['items', 'data', 'produk', 'products', 'stok', 'list', 'rows'].map((k) => data[k]).find(Array.isArray) || Object.values(data).find(Array.isArray);
      if (arr) return arr;
      return [data];
    }
    throw new Error('Data harus berupa daftar (array)');
  }

  // ---------------- Baca foto dengan AI: AI utama (default Gemini) → yang satunya sebagai cadangan ----------------
  // Kunci API disimpan TERPISAH dari data toko (awalan "sec_", bukan "lb_") sehingga tidak pernah ikut Export Backup.
  const KEY_GEMINI = 'sec_gemini_key';
  const KEY_GROQ = 'sec_groq_key';
  const KEY_GROQ_MODEL = 'sec_groq_model';
  const KEY_UTAMA = 'sec_ai_utama'; // 'gemini' | 'groq' (perangkat ini saja, tidak ikut backup)
  const GROQ_DEFAULT_MODEL = 'qwen/qwen3.8-27b';
  const GEMINI_MODELS = ['gemini-flash-latest', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'];
  // tabel harga CCTV yang padat butuh waktu baca lebih lama sebelum pindah ke Groq
  const TIMEOUT_MS = { stok: 45000, cctv: 60000, sn: 30000, brosur: 60000 };
  let curTimeout = TIMEOUT_MS.stok;
  // pindahkan kunci lama (satu kolom) ke kolom Gemini
  (function migrateOldKey() {
    const old = (Store.LS.get('lb_ai_key', '') || '').trim();
    if (old) { if (isGeminiKey(old) && !Store.LS.get(KEY_GEMINI, '')) Store.LS.set(KEY_GEMINI, old); Store.LS.del('lb_ai_key'); }
  })();
  function isGeminiKey(k) { return /^(AIza[0-9A-Za-z_-]{20,}|AQ\.[0-9A-Za-z._-]{10,})$/.test(String(k || '').trim()); }
  function isGroqKey(k) { return /^gsk_[0-9A-Za-z]{20,}$/.test(String(k || '').trim()); }
  const AIKeys = {
    gemini: () => (Store.LS.get(KEY_GEMINI, '') || '').trim(),
    groq: () => (Store.LS.get(KEY_GROQ, '') || '').trim(),
    groqModel: () => (Store.LS.get(KEY_GROQ_MODEL, '') || '').trim() || GROQ_DEFAULT_MODEL,
    set(kind, v) { const k = { gemini: KEY_GEMINI, groq: KEY_GROQ, groqModel: KEY_GROQ_MODEL }[kind]; if (v) Store.LS.set(k, v); else Store.LS.del(k); },
    any() { return !!(this.gemini() || this.groq()); },
    utama: () => (Store.LS.get(KEY_UTAMA, 'gemini') === 'groq' ? 'groq' : 'gemini'),
    setUtama(v) { if (v === 'groq') Store.LS.set(KEY_UTAMA, 'groq'); else Store.LS.del(KEY_UTAMA); },
  };
  const NAMA_AI = { gemini: 'Gemini', groq: 'Groq' };
  /** urutan provider yang punya kunci: AI utama dulu, lalu yang satunya */
  function urutanAI() {
    const o = AIKeys.utama() === 'groq' ? ['groq', 'gemini'] : ['gemini', 'groq'];
    return o.filter((p) => (p === 'gemini' ? AIKeys.gemini() : AIKeys.groq()));
  }
  /** jalankan run(provider) sesuai urutan; gagal → pindah ke provider berikutnya */
  async function cobaUrut(loadTx, run, saran) {
    const ps = urutanAI();
    let note = '';
    for (let i = 0; i < ps.length; i++) {
      const pv = ps[i];
      try { if (loadTx) App.loading(true, loadTx(NAMA_AI[pv])); return { provider: NAMA_AI[pv], list: await run(pv), note }; }
      catch (e) {
        if (i === ps.length - 1) {
          const tip = saran ? saran(e, ps.length) : '';
          throw new Error((note ? note.replace(/, otomatis pakai .*$/, '') + '. ' : '') + NAMA_AI[pv] + ': ' + e.message + tip);
        }
        note = `${NAMA_AI[pv]} gagal (${e.message}), otomatis pakai ${NAMA_AI[ps[i + 1]]}`;
      }
    }
    throw new FatalErr('Isi API Key Gemini atau Groq dulu di tab Opsi');
  }

  const PROMPTS = {
    sn: `Foto ini berisi stiker/label/layar perangkat (laptop, printer, kamera, dll.). Cari NOMOR SERI (Serial Number / S/N / SN / Service Tag / Serial No.). Kembalikan HANYA JSON array tanpa penjelasan: [{"sn":"NOMOR SERI PERSIS SEPERTI TERTULIS","model":"merek & tipe bila terlihat, boleh kosong"}]. Jika ada beberapa nomor, taruh yang paling mungkin nomor seri di urutan pertama. Jika tidak ada nomor seri, kembalikan [].`,
    stok: `Foto ini berisi spesifikasi atau label laptop (bisa beberapa unit). Baca semua teks yang terlihat lalu kembalikan HANYA JSON array tanpa penjelasan, dengan format:
[{"nama":"Merek Seri Model","kondisi":"(2ND) atau kosong","deskripsi":"1 kalimat keunggulan singkat dalam bahasa Indonesia","garansi":"1 Bulan | 3 Bulan | Non Garansi (kosongkan jika tidak tertulis)","harga_modal":0,"harga_jual":0,"specs":[{"label":"Prosesor","value":"..."},{"label":"Grafis","value":"..."},{"label":"RAM","value":"..."},{"label":"Penyimpanan","value":"..."},{"label":"Layar","value":"..."},{"label":"Keyboard/OS","value":"..."},{"label":"Fitur & Port","value":"..."}]}]
Harga ditulis sebagai angka rupiah tanpa titik. Harga yang tertulis di foto adalah harga beli/MODAL: isi ke harga_modal, dan biarkan harga_jual 0 (harga jual diisi sendiri oleh toko). Hilangkan baris spesifikasi yang tidak diketahui.`,
    brosur: `Foto ini brosur/katalog harga laptop dari sebuah toko (bisa banyak unit dalam satu foto). Baca SETIAP unit laptop yang ada, satu objek per unit (jangan gabungkan unit yang namanya sama tapi speknya beda), lalu kembalikan HANYA JSON array tanpa penjelasan, dengan format:
[{"nama":"Merek Seri Model persis seperti tertulis, tanpa kata LAPTOP","prosesor":"persis seperti tertulis, mis. INTEL CORE I5 GEN 8 atau AMD RYZEN 5 PRO 4650U","ram":"mis. 8GB","penyimpanan":"mis. 256GB SSD","fitur":"fitur lain dipisah koma, mis. Touchscreen, Fingerprint (boleh kosong)","harga":0}]
Harga = harga yang tertulis di brosur, angka rupiah utuh tanpa titik (Rp4.200.000 jadi 4200000). Abaikan logo, alamat, nomor WA dan tulisan promosi. Kolom yang tidak tertulis dikosongkan, jangan ditebak.`,
    cctv: `Foto ini adalah daftar harga (pricelist) produk CCTV dari distributor. Kolom "K.I.B" (atau harga dealer/modal) adalah harga modal, kolom "USER" (atau harga konsumen/SRP) adalah harga jual. Baca semua baris produk lalu kembalikan HANYA JSON array tanpa penjelasan, dengan format:
[{"merek":"...","kode":"kode/tipe produk persis seperti tertulis, mis. DS-2CE16D0T-EXIPF (kosongkan jika tidak ada)","tipe":"Kamera|DVR|NVR|HDD|Kabel|Konektor|Power Supply|Aksesoris|Monitor|Jasa|Lainnya","nama_barang":"nama produk lengkap","harga_modal":0,"harga_jual_default":0,"satuan":"unit"}]
Harga ditulis sebagai angka rupiah utuh tanpa titik (jika tertulis dalam ribuan, misal 250 atau 250K, ubah ke 250000). Jika merek tertulis di judul tabel, isi merek untuk semua baris di bawahnya. Kolom yang kosong/tidak terbaca isi 0, jangan ditebak.`,
  };

  /** Error yang tidak boleh dilanjutkan ke provider lain */
  class FatalErr extends Error {}

  async function fetchTimeout(url, opt) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), curTimeout);
    try { return await fetch(url, Object.assign({}, opt, { signal: ctl.signal })); }
    catch (e) { throw new Error(e.name === 'AbortError' ? 'waktu habis (timeout)' : 'tidak ada koneksi internet'); }
    finally { clearTimeout(t); }
  }
  /** Ambil daftar JSON dari teks model; gagal → error (memicu fallback) */
  function toList(text) {
    const t = String(text || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
    if (!t) throw new Error('hasil kosong');
    let list;
    try { list = parseJSONList(t); } catch (e) { throw new Error('JSON hasil tidak valid'); }
    if (!Array.isArray(list) || !list.length) throw new Error('tidak ada data terbaca');
    return list;
  }

  async function readGemini(key, media, b64, prompt) {
    let lastErr = null;
    for (const model of GEMINI_MODELS) {
      const res = await fetchTimeout(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: b64 ? [{ inline_data: { mime_type: media, data: b64 } }, { text: prompt }] : [{ text: prompt }] }],
          generationConfig: { temperature: 0.1, responseMimeType: 'application/json', maxOutputTokens: 16384 },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        const cand = (data.candidates || [])[0];
        const text = cand && cand.content && (cand.content.parts || []).map((p) => p.text || '').join('\n');
        return toList(text);
      }
      const msg = (data.error && data.error.message) || ('HTTP ' + res.status);
      if (res.status === 404) { lastErr = new Error(`model ${model} tidak tersedia`); continue; } // coba model Gemini lain
      if (res.status === 429) throw new Error('kuota gratis habis (429)');
      if (res.status >= 500) throw new Error(`server sibuk (${res.status})`);
      if (/API key not valid|API_KEY_INVALID|UNAUTHENTICATED|ACCESS_TOKEN/i.test(msg) || res.status === 401 || res.status === 403) throw new Error('API Key Gemini ditolak');
      throw new Error(msg);
    }
    throw lastErr || new Error('Gemini gagal');
  }

  async function readGroq(key, model, dataUrl, prompt) {
    const res = await fetchTimeout('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
      // sengaja TIDAK mengirim logprobs, logit_bias, top_logprobs, messages[].name; n dibiarkan default (1)
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: [
          { type: 'text', text: prompt + '\nKembalikan sebagai JSON object dengan format {"items": [ ...daftar di atas... ]}.' },
        ].concat(dataUrl ? [{ type: 'image_url', image_url: { url: dataUrl } }] : []) }],
        temperature: 0.1,
        max_completion_tokens: 8192,
        response_format: { type: 'json_object' },
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = (data.error && data.error.message) || ('HTTP ' + res.status);
      if (res.status === 401) throw new Error('API Key Groq salah atau tidak aktif');
      if (res.status === 404 || /model/i.test(msg) && /not found|does not exist|decommission/i.test(msg)) throw new Error(`model "${model}" tidak ada di Groq. Ganti di Opsi → Model Vision Groq`);
      if (res.status === 413) throw new Error('foto terlalu besar untuk Groq');
      if (res.status === 429) throw new Error('kuota Groq habis, coba lagi nanti');
      throw new Error(msg);
    }
    return toList(data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content);
  }

  /** Pertanyaan teks (tanpa foto) → { provider, list, note }. Urutan: AI utama dulu, lalu yang satunya.
   *  opt.diam = true → tanpa layar loading (dipakai buat kerjaan latar, mis. kalimat poster) */
  async function askAI(prompt, opt) {
    curTimeout = TIMEOUT_MS.sn;
    if (!AIKeys.any()) throw new FatalErr('Isi API Key Gemini atau Groq dulu di tab Opsi');
    return cobaUrut(opt && opt.diam ? null : (nm) => `Bertanya ke ${nm}...`,
      (pv) => (pv === 'gemini' ? readGemini(AIKeys.gemini(), '', '', prompt) : readGroq(AIKeys.groq(), AIKeys.groqModel(), '', prompt)));
  }

  /** Baca foto → { provider, list, note }. Urutan: AI utama dulu, lalu yang satunya bila gagal. */
  async function readPhoto(kind, file) {
    curTimeout = TIMEOUT_MS[kind] || TIMEOUT_MS.stok;
    if (!AIKeys.any()) throw new FatalErr('Isi API Key Gemini atau Groq dulu di tab Opsi');
    // kompres foto di HP; kalau gagal (foto rusak/terlalu besar) JANGAN lanjut ke provider mana pun
    let dataUrl;
    try { dataUrl = await Store.compressImage(file, 1600, 0.85); }
    catch (e) { throw new FatalErr('Foto tidak terbaca di HP: ' + e.message); }
    if (dataUrl.length > 4 * 1024 * 1024 * 1.33) throw new FatalErr('Foto terlalu besar setelah dikompres, coba foto lain');
    const media = dataUrl.slice(5, dataUrl.indexOf(';'));
    const b64 = dataUrl.split(',')[1];
    return cobaUrut((nm) => `Membaca foto dengan ${nm}...`,
      (pv) => (pv === 'gemini' ? readGemini(AIKeys.gemini(), media, b64, PROMPTS[kind]) : readGroq(AIKeys.groq(), AIKeys.groqModel(), dataUrl, PROMPTS[kind])),
      (e, n) => (/(429|kuota)/.test(e.message) && n < 2 ? '. Tambahkan API Key AI satunya sebagai cadangan.' : '') + (/timeout/.test(e.message) ? '. Tips: potong foto tabel panjang jadi 25–30 baris per foto.' : ''));
  }

  // ---------------- Deteksi duplikat Stok (berbeda dari Database CCTV) ----------------
  // Laptop: SN diisi → DUPLIKAT hanya bila SN sama dengan unit aktif (deletedAt == null).
  //         SN kosong → peringatan "Mirip" bila nama + prosesor + ram + penyimpanan + layar sama (tetap boleh disimpan).
  const nk = (v) => String(v || '').toUpperCase().replace(/\s+/g, '');
  function miripKey(it) {
    if (!it || (it.kategori && it.kategori !== 'laptop')) return null;
    const parts = ['prosesor', 'ram', 'penyimpanan', 'layar'].map((k) => nk(App.specVal(it, k)));
    return nk(it.nama) + '|' + parts.join('|');
  }
  /** unit laptop aktif dengan SN sama (kecuali exceptId) */
  function stokDupSN(sn, exceptId) {
    const k = App.normKey(sn); if (!k) return null;
    return App.Stok.all().find((x) => x.id !== exceptId && App.kat(x) === 'laptop' && App.normKey(x.sn) === k) || null;
  }
  /** unit laptop aktif dengan nama + spek inti sama (dipakai saat unit baru tanpa SN; it._key boleh diisi langsung) */
  function stokMirip(it, exceptId) {
    const key = it._key || miripKey(it); if (!key) return null;
    return App.Stok.all().find((x) => x.id !== exceptId && App.kat(x) === 'laptop' && miripKey(x) === key) || null;
  }

  /** Pratinjau hasil baca foto yang bisa diedit sebelum disimpan.
   *  - Baris dengan kunci sama (CCTV: MEREK|KODE, Stok: nama) ditandai DUPLIKAT
   *  - Filter "Cuma yang perlu dicek": harga kosong (USER / Modal) atau DUPLIKAT
   *  - Kepala & tombol simpan tetap di tempat, hanya daftar baris yang di-scroll */
  function previewSheet(kind, res, onImport, replace) {
    const fmt = (v) => (num(v) ? num(v).toLocaleString('id-ID').replace(/,/g, '.') : '');
    const cctv = kind === 'cctv';
    const fromPhoto = !['JSON', 'CSV'].includes(res.provider);
    const rows = res.list.map((o) => {
      if (cctv) { const n = normCctv(o); return n && { o, merek: n.merek, kode: n.kode, tipe: n.tipe, nama: n.nama, modal: n.modal, jual: n.jual }; }
      // foto stok: harga yang terbaca = harga MODAL, harga jual dikosongkan. Tempel JSON: harga sesuai kolomnya
      const n = normStok(o); return n && { o, nama: n.nama, kondisi: n.kondisi, kategori: n.kategori, qty: n.qty == null ? 1 : n.qty, sn: n.sn || '',
        modal: fromPhoto ? (n.hargaModal || n.harga) : n.hargaModal, jual: fromPhoto ? 0 : n.harga, sp: (n.specs || []).map((x) => x.value).filter(Boolean).slice(0, 4).join(' • '),
        mirip: miripKey(n) };
    }).filter(Boolean);
    // laptop tanpa harga jual: diisi otomatis dari modal (Opsi → Harga Jual Otomatis)
    let nAuto = 0;
    if (!cctv) rows.forEach((r) => { if (r.kategori === 'laptop' && !num(r.jual) && num(r.modal)) { const v = App.hargaOtomatis(num(r.modal)); if (v) { r.jual = v; r.auto = v; nAuto++; } } });
    if (!rows.length) { toast(fromPhoto ? 'Tidak ada data yang dikenali dari foto' : 'Tidak ada baris yang dikenali (butuh kolom nama)'); return; }
    // Stok: SN yang sudah dipakai unit aktif → DUPLIKAT (tidak dicentang otomatis)
    if (!cctv) rows.forEach((r) => { r.dbDup = r.kategori === 'laptop' && !!stokDupSN(r.sn); });
    const top = `<div class="prov-row"><span class="prov ${res.provider.toLowerCase()}">${fromPhoto ? 'Dibaca oleh ' + res.provider : res.provider === 'CSV' ? 'Dari file CSV' : 'Dari data tempel'}</span><span id="pvCount">${rows.length} baris</span></div>
      ${res.note ? `<p class="hint">⚠️ ${esc(res.note)}</p>` : ''}
      <p class="hint">Periksa & perbaiki sebelum disimpan${cctv ? ', terutama <b>Kode</b>, <b>K.I.B</b> (modal) dan <b>USER</b> (harga jual). Produk dengan merek & kode sama di database akan diperbarui, bukan ditambah' : fromPhoto ? `. Harga dari foto masuk ke <b>Modal</b>; ${nAuto ? `harga jual laptop diisi otomatis (modal + ${App.hargaAutoCfg().persen}%, dibulatkan ke 50 ribu), boleh diubah` : 'isi Harga Jual sendiri (boleh nanti)'}` : nAuto ? `. Harga jual ${nAuto} laptop yang kosong diisi otomatis (modal + ${App.hargaAutoCfg().persen}%, dibulatkan ke 50 ribu)` : ''}. Hapus centang untuk melewati baris.</p>
      ${rows.length > 30 && fromPhoto ? '<p class="hint">💡 Tabel panjang lebih akurat bila difoto per 25–30 baris.</p>' : ''}
      <label class="check pv-filter"><input type="checkbox" id="pvOnlyCheck"> Cuma yang perlu dicek <span class="pv-nchk" id="pvNChk"></span></label>`;
    const body = rows.map((r, i) => cctv ? `<div class="pv-row" data-i="${i}">
        <div class="pv-top"><input type="checkbox" data-k="on" checked><input data-k="nama" value="${esc(r.nama)}" placeholder="Nama barang"><span class="pv-dup" hidden>DUPLIKAT</span></div>
        <div class="pv-grid4">
          <div><label>Merek</label><input data-k="merek" value="${esc(r.merek)}"></div>
          <div><label>Kode</label><input data-k="kode" value="${esc(r.kode)}" autocapitalize="characters"></div>
          <div><label>K.I.B</label><input data-k="modal" inputmode="numeric" value="${fmt(r.modal)}"></div>
          <div><label>USER</label><input data-k="jual" inputmode="numeric" value="${fmt(r.jual)}"></div>
        </div>
        <div class="pv-tipe"><label>Tipe</label><select data-k="tipe">${window.CCTV_TIPE.map((t) => `<option ${t === r.tipe ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>`
      : `<div class="pv-row" data-i="${i}">
        <div class="pv-top"><input type="checkbox" data-k="on" ${r.dbDup ? '' : 'checked'}><input data-k="nama" value="${esc(r.nama)}" placeholder="Nama laptop"><span class="pv-dup" hidden>DUPLIKAT</span><span class="pv-mirip" hidden>MIRIP</span></div>
        ${r.sp ? `<div class="pv-sp">${esc(r.sp)}</div>` : ''}
        <div class="pv-grid3">
          <div><label>Kategori</label><select data-k="kategori">${Object.entries(App.KATEGORI).map(([k, l]) => `<option value="${k}" ${k === r.kategori ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
          <div><label>Kondisi</label><input data-k="kondisi" value="${esc(r.kondisi)}"></div>
          <div class="pv-qty" ${r.kategori === 'laptop' ? 'hidden' : ''}><label>Qty</label><input data-k="qty" type="number" min="0" value="${Number(r.qty) || 0}"></div>
        </div>
        <div class="pv-grid3">
          <div><label>Modal</label><input data-k="modal" inputmode="numeric" value="${fmt(r.modal)}"></div>
          <div><label>Harga Jual</label><input data-k="jual" inputmode="numeric" value="${fmt(r.jual)}" placeholder="isi nanti"></div>
          <div><label>SN</label><input data-k="sn" value="${esc(r.sn)}" placeholder="opsional" autocapitalize="characters"></div>
        </div><div class="pv-note" hidden></div></div>`).join('');
    const foot = (cctv ? '' : `<div class="pv-sumber form"><label>Sumber barang semua baris <small class="muted">(internal)</small></label>
        <div class="grid2"><select id="pvSumber"><option value="">—</option><option value="pemasok">Pemasok / distributor</option><option value="konsumen">Beli dari konsumen</option><option value="lain">Lainnya</option></select>
        <input id="pvSumberNama" type="text" list="dlPvPemasok" placeholder="Nama pemasok / penjual"></div>
        <label>Lokasi stok semua baris</label>
        <div class="seg mini" id="pvLokasi"><button type="button" data-l="bos">🏪 Toko Bos</button><button type="button" data-l="sendiri">Stok Sendiri</button></div>
        <datalist id="dlPvPemasok">${(App.StokPlus ? App.StokPlus.namaPemasok() : []).map((x) => `<option value="${esc(x)}">`).join('')}</datalist></div>`) + `<button class="btn navy" id="pvSave" type="button">💾 Simpan ke ${cctv ? 'Database' : 'Stok'}</button>`;
    sheet('Pratinjau Impor Foto', `<div class="pv-list">${body}</div>`, (root, close) => {
      const rowEls = [...root.querySelectorAll('.pv-row')];
      // modal diubah: harga jual yang masih hasil otomatis ikut dihitung ulang
      if (!cctv) rowEls.forEach((row) => {
        const r = rows[+row.dataset.i], mEl = row.querySelector('[data-k=modal]'), jEl = row.querySelector('[data-k=jual]');
        if (!mEl || !jEl) return;
        mEl.addEventListener('change', () => {
          if (row.querySelector('[data-k=kategori]').value !== 'laptop' || (num(jEl.value) && num(jEl.value) !== r.auto)) return;
          const v = App.hargaOtomatis(num(mEl.value)); r.auto = v; jEl.value = fmt(v);
        });
      });
      const g = (row, k) => { const el = row.querySelector(`[data-k=${k}]`); return el ? el.value.trim() : ''; };
      // CCTV: kunci gabung MEREK|KODE (tidak berubah). Stok: lihat stokRowKey (SN / nama+kondisi untuk non-laptop)
      const keyOf = (row) => (cctv
        ? App.normKey(g(row, 'merek')) + '|' + App.normKey(g(row, 'kode') || g(row, 'nama'))
        : stokRowKey(row));
      const stokRowKey = (row) => {
        const k = g(row, 'kategori');
        if (k === 'laptop') { const sn = App.normKey(g(row, 'sn')); return sn ? 'SN|' + sn : null; } // tanpa SN: bukan duplikat (paling "Mirip")
        return 'NM|' + k + '|' + App.normKey(g(row, 'nama')) + '|' + App.normKey(g(row, 'kondisi'));
      };
      const miripOf = (row) => {
        if (g(row, 'kategori') !== 'laptop' || g(row, 'sn')) return null;
        const r = rows[+row.dataset.i];
        return r.mirip ? nk(g(row, 'nama')) + '|' + r.mirip.split('|').slice(1).join('|') : null;
      };
      const needCheck = (row) => row.classList.contains('dup') || row.classList.contains('mirip') || !num(g(row, cctv ? 'jual' : 'modal'));
      function mark() {
        const count = new Map(), mcount = new Map();
        rowEls.forEach((row) => {
          if (!row.querySelector('[data-k=on]').checked) return;
          const k = keyOf(row); if (k) count.set(k, (count.get(k) || 0) + 1);
          const m = !cctv && miripOf(row); if (m) mcount.set(m, (mcount.get(m) || 0) + 1);
        });
        rowEls.forEach((row) => {
          const on = row.querySelector('[data-k=on]').checked;
          const k = keyOf(row);
          let dup = on && !!k && count.get(k) > 1, note = '';
          if (!cctv && g(row, 'kategori') === 'laptop' && g(row, 'sn')) {
            const ex = stokDupSN(g(row, 'sn'));
            if (ex) { dup = true; note = `SN sudah dipakai unit aktif: ${ex.nama}${ex.kondisi ? ' ' + ex.kondisi : ''}`; }
          }
          row.classList.toggle('dup', dup); row.querySelector('.pv-dup').hidden = !dup;
          if (!cctv) {
            const m = miripOf(row);
            const exM = m && stokMirip({ nama: g(row, 'nama'), _key: m });
            const mirip = !dup && !!m && on && (mcount.get(m) > 1 || !!exM);
            row.classList.toggle('mirip', mirip); row.querySelector('.pv-mirip').hidden = !mirip;
            if (mirip && !note) note = exM ? `Mirip dengan stok: ${exM.nama} (spek sama, tanpa SN) • tetap disimpan sebagai unit terpisah` : 'Mirip baris lain (spek sama, tanpa SN) • tetap disimpan sebagai unit terpisah';
            const ne = row.querySelector('.pv-note'); ne.hidden = !note; ne.textContent = note;
          }
          row.classList.toggle('pv-warn', !num(g(row, cctv ? 'jual' : 'modal')));
        });
        const only = root.querySelector('#pvOnlyCheck').checked;
        let nChk = 0;
        rowEls.forEach((row) => { const c = needCheck(row); if (c) nChk++; row.hidden = only && !c; });
        root.querySelector('#pvNChk').textContent = `(${nChk})`;
      }
      root.querySelectorAll('input[data-k=modal], input[data-k=jual]').forEach((el) => el.addEventListener('input', () => { el.value = fmt(el.value); }));
      root.querySelector('.pv-list').addEventListener('input', mark);
      root.querySelector('.pv-list').addEventListener('change', (e) => {
        if (e.target.dataset.k === 'kategori') e.target.closest('.pv-row').querySelector('.pv-qty').hidden = e.target.value === 'laptop';
        mark();
      });
      root.querySelector('#pvOnlyCheck').addEventListener('change', mark);
      mark();
      // sumber barang: isian terakhir diingat supaya scan berikutnya tinggal simpan
      const SB_KEY = 'lb_impor_sumber';
      const sbSel = root.querySelector('#pvSumber'), sbNama = root.querySelector('#pvSumberNama');
      if (sbSel) { const last = Store.LS.get(SB_KEY, null) || {}; sbSel.value = last.jenis || ''; sbNama.value = last.nama || ''; }
      // lokasi stok (Toko Bos / Stok Sendiri): default ikut pilihan terakhir di form Tambah Barang
      const lokSeg = root.querySelector('#pvLokasi');
      let lokasi = App.StokBos ? (App.StokBos.lokasiBaru === 'bos' ? 'bos' : 'sendiri') : 'sendiri';
      const lokDraw = () => lokSeg && lokSeg.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.l === lokasi));
      if (lokSeg) { lokSeg.addEventListener('click', (e) => { const b = e.target.closest('button[data-l]'); if (b) { lokasi = b.dataset.l; lokDraw(); } }); lokDraw(); }
      const sumberPilih = () => {
        if (!sbSel) return null;
        const jenis = sbSel.value, nama = sbNama.value.trim();
        Store.LS.set(SB_KEY, { jenis, nama });
        return jenis || nama ? { jenis: jenis || 'lain', nama } : null;
      };
      root.querySelector('#pvSave').addEventListener('click', () => {
        // baris dengan kunci sama: dipakai baris TERAKHIR yang dicentang
        const byKey = new Map(); let dup = 0;
        rowEls.forEach((row, idx) => {
          if (!row.querySelector('[data-k=on]').checked || !g(row, 'nama')) return;
          const k = keyOf(row) || 'ROW|' + idx; if (byKey.has(k)) { byKey.delete(k); dup++; }
          byKey.set(k, row);
        });
        const out = [...byKey.values()].map((row) => {
          const r = rows[+row.dataset.i];
          if (cctv) {
            const o = Object.assign({}, r.o, { merek: g(row, 'merek'), kode: g(row, 'kode'), tipe: g(row, 'tipe'), nama_barang: g(row, 'nama'), harga_modal: num(g(row, 'modal')), harga_jual_default: num(g(row, 'jual')) });
            ['modal_kib', 'harga_user', 'hargaJual', 'harga_jual', 'modal', 'hargaModal', 'kib', 'KIB', 'jual', 'user', 'USER', 'kode_barang', 'sku'].forEach((k) => delete o[k]);
            return o;
          }
          const o = Object.assign({}, r.o, { nama: g(row, 'nama'), kondisi: g(row, 'kondisi'), kategori: g(row, 'kategori'), qty: parseInt(g(row, 'qty'), 10) || 0, harga_modal: num(g(row, 'modal')), harga_jual: num(g(row, 'jual')), sn: g(row, 'sn') });
          ['serial', 'serial_number', 'harga', 'hargaJual', 'jual', 'user', 'harga_user', 'modal', 'hargaModal', 'modal_kib', 'kib', 'category', 'jenis', 'stok', 'stock', 'jumlah'].forEach((k) => delete o[k]);
          return o;
        });
        if (!out.length) { toast('Tidak ada baris dipilih'); return; }
        const sb = sumberPilih(); if (sb) out.forEach((o) => { if (!cctv) o.sumber = Object.assign({}, sb); });
        if (!cctv && lokSeg) { out.forEach((o) => { o.lokasi = lokasi; }); if (App.StokBos) App.StokBos.lokasiBaru = lokasi === 'bos' ? 'bos' : ''; }
        try {
          const ret = onImport(out, replace); close();
          const n = typeof ret === 'number' ? ret : ret.n;
          toast(((ret && ret.msg) || `${n} data dari ${res.provider} disimpan`) + (dup ? ` • ${dup} baris DUPLIKAT: dipakai baris terakhir yang dicentang` : ''));
        } catch (e) { toast('Gagal impor: ' + e.message); }
      });
    }, { top, foot, cls: 'sheet-pv' });
  }

  /** Kotak impor (tempel JSON + baca foto) untuk Stok & Database CCTV */
  function importBox(kind, exampleJSON, onImport) {
    const id = 'imp_' + kind;
    return {
      html: `<details class="card import-box" id="${id}">
        <summary><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg><span class="sum-t">Impor Cepat <small>JSON, Excel, CSV, Foto</small></span><svg class="i chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></summary>
        <p class="hint">Tempel data JSON (boleh langsung dari chat AI mana pun, termasuk pagar \`\`\`json) di bawah, atau tekan <b>Baca dari Foto</b> (Gemini atau Groq, urutannya diatur di tab Opsi). Bisa juga <b>blok tabel di Excel / Google Sheets → Salin → Tempel</b> di sini (baris pertama = judul kolom), atau pilih file <b>.csv</b>. Hasil muncul sebagai pratinjau yang bisa diedit sebelum disimpan.${kind === 'cctv' ? ' <b>Tips:</b> tabel harga panjang lebih akurat & cepat bila difoto per 25–30 baris.' : ' Harga di foto dianggap <b>harga modal</b>; harga jual diisi sendiri.'}</p>
        <textarea rows="6" class="imp-text" placeholder="[ { ... } ]"></textarea>
        <div class="action-row mt">
          <button type="button" class="btn navy small imp-go">Impor Data</button>
          <button type="button" class="btn ghost small imp-ex">Contoh Format</button>
        </div>
        <div class="action-row">
          <label class="btn ghost small file-btn">📷 Baca dari Foto<input type="file" accept="image/*" class="imp-foto" hidden></label>
          <label class="btn ghost small file-btn">📄 File CSV<input type="file" accept=".csv,.tsv,.txt,text/csv,text/plain,text/tab-separated-values" class="imp-csv" hidden></label>
          <label class="check"><input type="checkbox" class="imp-replace"> Ganti semua data lama</label>
        </div>
      </details>`,
      mount(root) {
        const box = root.querySelector('#' + id);
        const ta = box.querySelector('.imp-text');
        box.querySelector('.imp-ex').addEventListener('click', () => { ta.value = exampleJSON; });
        // tempel JSON (dari AI mana pun) → pratinjau yang sama dengan hasil foto, tidak langsung ditulis
        box.querySelector('.imp-go').addEventListener('click', () => {
          let list;
          try { list = parseJSONList(ta.value); } catch (e) { toast('Gagal membaca data: ' + e.message); return; }
          previewSheet(kind, { provider: 'JSON', list, note: '' }, (arr, rep) => { const r = onImport(arr, rep); ta.value = ''; return r; }, box.querySelector('.imp-replace').checked);
        });
        box.querySelector('.imp-csv').addEventListener('change', async (e) => {
          const f = e.target.files && e.target.files[0]; e.target.value = '';
          if (!f) return;
          if (/\.xlsx?$/i.test(f.name)) { toast('File Excel: simpan dulu sebagai CSV, atau salin-tempel tabelnya ke kotak ini'); return; }
          let list;
          try { const txt = await f.text(); ta.value = txt; list = parseTable(txt); } catch (err) { toast('Gagal membaca CSV: ' + err.message); return; }
          previewSheet(kind, { provider: 'CSV', list, note: '' }, (arr, rep) => { const r = onImport(arr, rep); ta.value = ''; return r; }, box.querySelector('.imp-replace').checked);
        });
        box.querySelector('.imp-foto').addEventListener('change', async (e) => {
          const f = e.target.files && e.target.files[0]; e.target.value = '';
          if (!f) return;
          App.loading(true, 'Menyiapkan foto...');
          let res = null;
          try { res = await readPhoto(kind, f); ta.value = JSON.stringify(res.list, null, 2); }
          catch (err) { toast('Gagal membaca foto: ' + err.message); }
          finally { App.loading(false); }
          if (res) previewSheet(kind, res, onImport, box.querySelector('.imp-replace').checked);
        });
      },
    };
  }

  const normKey = (v) => String(v || '').toUpperCase().replace(/\s+/g, ' ').trim();
  /** cek laba 1 barang → { k: 'rugi' | 'tipis' | null, laba }. "Tipis" cuma untuk laptop (batasnya sama dengan Cocokkan Brosur, bawaan Rp 150.000). */
  function cekLaba(jual, modal, kat) {
    jual = Number(jual) || 0; modal = Number(modal) || 0;
    if (!(jual > 0 && modal > 0)) return { k: null, laba: 0 };
    const laba = jual - modal;
    if (laba < 0) return { k: 'rugi', laba };
    const o = Store.LS.get('lb_brosur_opt', {}) || {};
    const tipis = o.tipis != null && Number(o.tipis) >= 0 ? Number(o.tipis) : 150000;
    if ((kat || 'laptop') === 'laptop' && laba < tipis) return { k: 'tipis', laba };
    return { k: null, laba };
  }
  /** peringatan modal hanya untuk pemilik (bukan saat modal disembunyikan / Mode Posting) */
  const lihatModal = () => !document.body.classList.contains('hide-modal') && !(App.modePosting && App.modePosting());
  Object.assign(App, { tarikTutup, cekLaba, lihatModal, PROMPT_BROSUR: PROMPTS.brosur, readPhotoAI: readPhoto, askAI, parseTable, parseTanggal, miripKey, stokDupSN, stokMirip, normKey, sheet, closeSheet, iconFor, normStok, normCctv, normSpecs, parseJSONList, parseGaransi, importBox, AIKeys, isGeminiKey, isGroqKey, GROQ_DEFAULT_MODEL });
})();
