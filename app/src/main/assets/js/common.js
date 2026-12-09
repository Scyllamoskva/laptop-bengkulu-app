/* Komponen bersama: lembar dialog (sheet), normalisasi impor JSON, baca foto via API AI, backup */
(function () {
  const { $, esc, num, toast } = App;

  // ---------------- Sheet / dialog bawah ----------------
  let openSheet = null;
  function sheet(title, bodyHTML, onMount) {
    closeSheet();
    const wrap = document.createElement('div');
    wrap.className = 'sheet-wrap';
    wrap.innerHTML = `<div class="sheet"><div class="sheet-head"><b>${esc(title)}</b><button type="button" class="sheet-x">✕</button></div><div class="sheet-body form">${bodyHTML}</div></div>`;
    document.body.appendChild(wrap);
    document.body.classList.add('noscroll');
    const close = () => closeSheet();
    wrap.querySelector('.sheet-x').addEventListener('click', close);
    wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
    openSheet = wrap;
    if (onMount) onMount(wrap.querySelector('.sheet-body'), close);
    return close;
  }
  function closeSheet() {
    if (openSheet) { openSheet.remove(); openSheet = null; document.body.classList.remove('noscroll'); return true; }
    return false;
  }
  const prevBack = window.appBack;
  window.appBack = function () { if (closeSheet()) return true; return prevBack ? prevBack() : false; };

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
    ['fitur', 'Fitur & Port'], ['port', 'Fitur & Port'], ['fitur_port', 'Fitur & Port'],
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
  function normStok(o) {
    const nama = o.nama || o.name || o.tipe || o.model || o.nama_laptop;
    if (!nama) return null;
    return {
      id: Store.uid(), status: /terjual|sold/i.test(String(o.status || '')) ? 'terjual' : 'ready',
      sn: String(o.sn || o.serial || o.serial_number || ''),
      nama: String(nama), kondisi: o.kondisi || '', warnaJudul: o.warnaJudul || 'navy',
      deskripsi: o.deskripsi || o.keunggulan || '',
      garansi: parseGaransi(o.garansi),
      part: o.part || 'SSD, LCD, RAM, Baterai',
      hargaModal: num(o.harga_modal ?? o.hargaModal ?? o.modal ?? o.kib ?? 0),
      harga: num(o.harga_jual ?? o.hargaJual ?? o.harga ?? o.jual ?? o.user ?? 0),
      specs: normSpecs(o),
    };
  }
  function normCctv(o) {
    const nama = o.nama_barang || o.nama || o.name || o.barang || o.produk;
    if (!nama) return null;
    let tipe = o.tipe || o.kategori || o.type || '';
    const t = (tipe + ' ' + nama).toLowerCase();
    if (!window.CCTV_TIPE.includes(tipe)) {
      tipe = /dvr|xvr/.test(t) ? 'DVR' : /nvr/.test(t) ? 'NVR' : /hdd|hardisk|harddisk|purple|skyhawk/.test(t) ? 'HDD'
        : /kabel|cable|utp|rg59|coax/.test(t) ? 'Kabel' : /bnc|konektor|connector|rj45|dc jack/.test(t) ? 'Konektor'
        : /power supply|psu|adaptor|adapter/.test(t) ? 'Power Supply' : /monitor|tv/.test(t) ? 'Monitor'
        : /jasa|instal|setting/.test(t) ? 'Jasa' : /kamera|camera|cam|bullet|dome|ipc|mp\b/.test(t) ? 'Kamera' : 'Lainnya';
    }
    return {
      id: Store.uid(), merek: String(o.merek || o.brand || ''), tipe, nama: String(nama),
      modal: num(o.harga_modal ?? o.modal ?? o.kib ?? o.KIB ?? 0),
      jual: num(o.harga_jual_default ?? o.harga_jual ?? o.jual ?? o.user ?? o.USER ?? 0),
      satuan: o.satuan || (tipe === 'Kabel' ? 'meter' : 'unit'),
    };
  }
  /** Ambil array dari teks JSON (toleran: ada teks lain di sekitarnya, atau objek {items:[...]}) */
  function parseJSONList(text) {
    let t = String(text || '').trim();
    t = t.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    let data;
    try { data = JSON.parse(t); } catch (e) {
      const a = t.indexOf('['), b = t.lastIndexOf(']');
      if (a >= 0 && b > a) data = JSON.parse(t.slice(a, b + 1));
      else throw new Error('Format JSON tidak valid');
    }
    if (Array.isArray(data)) return data;
    if (data && typeof data === 'object') {
      const arr = Object.values(data).find(Array.isArray);
      if (arr) return arr;
      return [data];
    }
    throw new Error('Data harus berupa daftar (array)');
  }

  // ---------------- Baca foto dengan AI (opsional, butuh API key) ----------------
  const AI_KEY = 'lb_ai_key';
  const AI_MODEL = 'claude-opus-5-5';
  const PROMPTS = {
    stok: `Foto ini berisi spesifikasi atau label laptop (bisa beberapa unit). Baca semua teks yang terlihat lalu kembalikan HANYA JSON array tanpa penjelasan, dengan format:
[{"nama":"Merek Seri Model","kondisi":"(2ND) atau kosong","deskripsi":"1 kalimat keunggulan singkat dalam bahasa Indonesia","garansi":"1 Bulan | 3 Bulan | Non Garansi (kosongkan jika tidak tertulis)","harga_modal":0,"harga_jual":0,"specs":[{"label":"Prosesor","value":"..."},{"label":"Grafis","value":"..."},{"label":"RAM","value":"..."},{"label":"Penyimpanan","value":"..."},{"label":"Layar","value":"..."},{"label":"Keyboard/OS","value":"..."},{"label":"Fitur & Port","value":"..."}]}]
Harga ditulis sebagai angka rupiah tanpa titik. Jika ada harga yang tertulis, isi harga_jual. Hilangkan baris spesifikasi yang tidak diketahui.`,
    cctv: `Foto ini adalah daftar harga (pricelist) produk CCTV dari distributor. Kolom "K.I.B" (atau harga dealer/modal) adalah harga modal, kolom "USER" (atau harga konsumen/SRP) adalah harga jual. Baca semua baris produk lalu kembalikan HANYA JSON array tanpa penjelasan, dengan format:
[{"merek":"...","tipe":"Kamera|DVR|NVR|HDD|Kabel|Konektor|Power Supply|Aksesoris|Monitor|Jasa|Lainnya","nama_barang":"kode/nama produk lengkap","harga_modal":0,"harga_jual_default":0,"satuan":"unit"}]
Harga ditulis sebagai angka rupiah utuh tanpa titik (jika tertulis dalam ribuan, misal 250 atau 250K, ubah ke 250000). Jika merek tertulis di judul tabel, isi merek untuk semua baris di bawahnya.`,
  };
  // Model Gemini (gratis) dicoba berurutan: jika satu tidak tersedia / kuota habis, lanjut ke berikutnya
  const GEMINI_MODELS = ['gemini-flash-latest', 'gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-2.5-flash'];
  /** 'gemini' untuk kunci AIza..., 'claude' untuk sk-ant-..., '' jika tidak dikenal */
  function aiProvider(key) {
    const k = String(key || '').trim();
    if (/^AIza[0-9A-Za-z_-]{20,}$/.test(k)) return 'gemini';
    if (/^sk-ant-/.test(k)) return 'claude';
    return '';
  }

  async function readClaude(key, media, b64, prompt) {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2026-10-21',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: AI_MODEL,
        max_tokens: 16000,
        output_config: { effort: 'low' },
        messages: [{ role: 'user', content: [
          { type: 'image', source: { type: 'base64', media_type: media, data: b64 } },
          { type: 'text', text: prompt },
        ] }],
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = (data.error && data.error.message) || ('HTTP ' + res.status);
      if (res.status === 401) throw new Error('API Key Claude salah atau tidak aktif');
      throw new Error(msg);
    }
    if (data.stop_reason === 'refusal') throw new Error('Foto tidak bisa diproses, coba foto lain');
    return (data.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n');
  }

  async function readGemini(key, media, b64, prompt) {
    let lastErr = null;
    for (const model of GEMINI_MODELS) {
      let res, data;
      try {
        res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [
              { inline_data: { mime_type: media, data: b64 } },
              { text: prompt },
            ] }],
            generationConfig: { temperature: 0.1, responseMimeType: 'application/json', maxOutputTokens: 16384 },
          }),
        });
        data = await res.json().catch(() => ({}));
      } catch (e) { throw new Error('Tidak ada koneksi internet'); }
      if (res.ok) {
        const cand = (data.candidates || [])[0];
        const text = cand && cand.content && (cand.content.parts || []).map((p) => p.text || '').join('\n');
        if (text && text.trim()) return text;
        if (data.promptFeedback && data.promptFeedback.blockReason) throw new Error('Foto ditolak oleh Gemini, coba foto lain');
        lastErr = new Error('Gemini tidak mengembalikan data'); continue;
      }
      const msg = (data.error && data.error.message) || ('HTTP ' + res.status);
      const st = (data.error && data.error.status) || '';
      if (/API_KEY_INVALID|API key not valid/i.test(msg) || (res.status === 400 && /api key/i.test(msg))) throw new Error('API Key Gemini salah atau tidak aktif');
      if (res.status === 403) throw new Error('API Key Gemini ditolak (cek kunci di aistudio.google.com/apikey): ' + msg);
      // model tidak ada / kuota gratis habis / server sibuk → coba model berikutnya
      if (res.status === 404 || res.status === 429 || res.status >= 500 || st === 'NOT_FOUND' || st === 'RESOURCE_EXHAUSTED') {
        lastErr = new Error(res.status === 429 ? 'Kuota gratis Gemini sedang habis, coba lagi nanti' : msg);
        continue;
      }
      throw new Error(msg);
    }
    throw lastErr || new Error('Gagal membaca foto dengan Gemini');
  }

  async function readPhoto(kind, file) {
    const key = (Store.LS.get(AI_KEY, '') || '').trim();
    if (!key) throw new Error('Isi API Key dulu di tab Nota → Data & Pengaturan');
    const prov = aiProvider(key);
    if (!prov) throw new Error('Format API Key tidak dikenal (AIza... untuk Gemini, sk-ant-... untuk Claude)');
    const dataUrl = await Store.compressImage(file, 1800);
    const media = dataUrl.slice(5, dataUrl.indexOf(';'));
    const b64 = dataUrl.split(',')[1];
    const text = prov === 'gemini' ? await readGemini(key, media, b64, PROMPTS[kind]) : await readClaude(key, media, b64, PROMPTS[kind]);
    const list = parseJSONList(text);
    return JSON.stringify(list, null, 2);
  }

  /** Kotak impor (tempel JSON + baca foto) untuk Stok & Database CCTV */
  function importBox(kind, exampleJSON, onImport) {
    const id = 'imp_' + kind;
    return {
      html: `<details class="card import-box" id="${id}">
        <summary>📥 Impor Cepat (Tempel JSON / Foto)</summary>
        <p class="hint">Tempel data JSON di bawah, atau tekan <b>Baca dari Foto</b> (perlu API Key) lalu periksa hasilnya sebelum diimpor.</p>
        <textarea rows="6" class="imp-text" placeholder="[ { ... } ]"></textarea>
        <div class="action-row mt">
          <button type="button" class="btn navy small imp-go">Impor Data</button>
          <button type="button" class="btn ghost small imp-ex">Contoh Format</button>
        </div>
        <div class="action-row">
          <label class="btn ghost small file-btn">📷 Baca dari Foto<input type="file" accept="image/*" class="imp-foto" hidden></label>
          <label class="check"><input type="checkbox" class="imp-replace"> Ganti semua data lama</label>
        </div>
      </details>`,
      mount(root) {
        const box = root.querySelector('#' + id);
        const ta = box.querySelector('.imp-text');
        box.querySelector('.imp-ex').addEventListener('click', () => { ta.value = exampleJSON; });
        box.querySelector('.imp-go').addEventListener('click', () => {
          try {
            const list = parseJSONList(ta.value);
            const n = onImport(list, box.querySelector('.imp-replace').checked);
            toast(`${n} data berhasil diimpor`);
            if (n) ta.value = '';
          } catch (e) { toast('Gagal impor: ' + e.message); }
        });
        box.querySelector('.imp-foto').addEventListener('change', async (e) => {
          const f = e.target.files && e.target.files[0]; e.target.value = '';
          if (!f) return;
          App.loading(true, `Membaca foto dengan ${aiProvider(Store.LS.get(AI_KEY, '')) === 'gemini' ? 'Gemini' : 'AI'}...`);
          try { ta.value = await readPhoto(kind, f); toast('Foto terbaca, periksa lalu tekan Impor Data'); }
          catch (err) { toast('Gagal membaca foto: ' + err.message); }
          finally { App.loading(false); }
        });
      },
    };
  }

  Object.assign(App, { sheet, closeSheet, iconFor, normStok, normCctv, normSpecs, parseJSONList, parseGaransi, importBox, AI_KEY, AI_MODEL, aiProvider });
})();
