/* Cocokkan Brosur Bos (1.19.0)
 * Bos jarang jawab per unit; biasanya kirim brosur/katalog terbaru. Lembar ini membaca brosur (foto lewat AI, atau
 * tempel hasil dari ChatGPT) lalu mencocokkan dengan stok yang ditandai Toko Bos:
 *  - cocok (model + prosesor + RAM + SSD sama)      → tercatat dicek hari ini, harga toko bos & modal diperbarui
 *  - mirip (tulisan beda / ada yang kosong)         → Aldi yang memastikan unit yang sama atau bukan
 *  - unit stok yang tidak ada di brosur             → "mungkin udah laku", tinggal centang → laku di toko bos
 *  - unit brosur yang tidak ada di stok             → bisa ditambah ke stok
 * Harga brosur = harga jual toko bos ke umum (it.hargaBos). Modal Aldi = harga brosur − potongan
 * (bawaan 300 ribu, bisa diubah; per unit disimpan di it.potonganBos bila beda dari bawaan). */
(function () {
  const { esc, toast, num, rp } = App;
  const OPT_KEY = 'lb_brosur_opt';
  const DEF = { potongan: 300000, tipis: 150000 };
  const opt = () => Object.assign({}, DEF, Store.LS.get(OPT_KEY, {}) || {});
  const setOpt = (o) => Store.LS.set(OPT_KEY, Object.assign(opt(), o));

  // ---------------- normalisasi ----------------
  const BRANDS = ['LENOVO', 'ASUS', 'DELL', 'HP', 'ACER', 'APPLE', 'MSI', 'TOSHIBA', 'AXIOO', 'SAMSUNG', 'MICROSOFT', 'FUJITSU', 'PANASONIC', 'ADVAN', 'INFINIX', 'HUAWEI', 'XIAOMI', 'SONY'];
  const BUANG = ['LAPTOP', 'NOTEBOOK', 'SECOND', 'BEKAS', '2ND', 'SEKEN', 'BARU', 'NEW', 'LIKE', 'MULUS', ...BRANDS];
  /** "Laptop Lenovo ThinkPad X13 Gen 1 (2ND)" → "THINKPAD X13 GEN1" */
  function modelKey(nama) {
    let t = String(nama || '').toUpperCase().replace(/\([^)]*\)/g, ' ').replace(/[^A-Z0-9]+/g, ' ');
    t = t.replace(/\bGEN\s+(\d+)/g, 'GEN$1').replace(/\bG(\d)\b/g, 'GEN$1');
    return t.split(' ').filter((w) => w && !BUANG.includes(w)).join(' ');
  }
  /** prosesor → { fam: 'I5' | 'R5' | 'CELERON' ..., gen: 8 | null, no: '8265' | null } */
  function cpuKey(v) {
    const t = String(v || '').toUpperCase().replace(/[™®]/g, '');
    if (!t.trim()) return null;
    let fam = null, gen = null, no = null, m;
    const t2 = t.replace(/\([^)]*\)/g, ' ').replace(/\b(INTEL|PROCESSOR|PROSESOR|CPU)\b/g, ' ').replace(/\s+/g, ' ');
    if ((m = /RYZEN\s*([3579])(?:\s*PRO)?(?:\s*(\d{3,4})[A-Z]*)?/.exec(t2))) {
      fam = 'R' + m[1];
      if (m[2]) { no = m[2]; if (m[2].length === 4) gen = +m[2][0]; }
    } else if ((m = /\bI([3579])(?:\s*-?\s*(\d{3,5})([A-Z]\w*)?)?\b/.exec(t2)) || (m = /\bCORE\s+(?:ULTRA\s+)?([3579])(?:\s+(\d{3,5})([A-Z]\w*)?)?\b/.exec(t2))) {
      fam = 'I' + m[1];
      const d = m[2], suf = m[3] || '';
      if (d) {
        no = d;
        if (d.length === 5) gen = +d.slice(0, 2);
        else if (d.length === 4) gen = d[0] === '1' ? +d.slice(0, 2) : +d[0];
        else if (/^G\d/.test(suf)) gen = +d.slice(0, 2); // "115G4" tertulis kurang 1 digit
      }
    } else if ((m = /\b(CELERON|PENTIUM|ATHLON|ATOM|M[1-4])\b\s*([A-Z]?\d{3,5}[A-Z]*)?/.exec(t2))) {
      fam = m[1]; if (m[2]) no = m[2];
    }
    if ((m = /GEN(?:ERASI)?\s*(\d{1,2})\b/.exec(t)) || (m = /(\d{1,2})(?:TH|ND|RD|ST)\s*GEN/.exec(t))) gen = +m[1];
    if (!fam && !no) return { fam: null, gen: null, no: null, raw: t.replace(/\s+/g, ' ').trim() };
    return { fam, gen, no, raw: '' };
  }
  /** "8GB DDR4" → 8; "1TB SSD" → 1024; kosong → null */
  function gbKey(v) {
    const t = String(v || '').toUpperCase();
    let m = /(\d+(?:[.,]\d+)?)\s*TB/.exec(t); if (m) return Math.round(parseFloat(m[1].replace(',', '.')) * 1024);
    m = /(\d+)\s*G/.exec(t) || /^\s*(\d+)\s*$/.exec(t); return m ? +m[1] : null;
  }

  /** baris brosur mentah (hasil AI / tempel) → { nama, cpu, ram, ssd, fitur, harga } */
  function normRow(o) {
    if (!o || typeof o !== 'object') return null;
    const nama = String(o.nama || o.name || o.model || o.tipe || o.nama_laptop || '').replace(/^\s*laptop\s+/i, '').trim();
    if (!nama) return null;
    const specs = App.normSpecs ? { specs: App.normSpecs(o) } : {};
    const sv = (k, ...alt) => String(alt.find((x) => x != null && String(x).trim()) || App.specVal(specs, k) || '').trim();
    return {
      nama, fitur: String(o.fitur || o.keterangan || '').trim(),
      cpu: sv('prosesor', o.prosesor, o.processor, o.cpu),
      ram: sv('ram', o.ram, o.memori),
      ssd: sv('penyimpanan', o.penyimpanan, o.storage, o.ssd, o.hdd),
      harga: num(o.harga != null ? o.harga : o.harga_jual != null ? o.harga_jual : o.price),
    };
  }
  const unitInfo = (it) => ({ nama: it.nama, cpu: App.specVal(it, 'prosesor'), ram: App.specVal(it, 'ram'), ssd: App.specVal(it, 'penyimpanan') });

  /** bandingkan baris brosur dengan unit stok → null (beda) atau { lv: 'cocok' | 'mirip', skor, beda: [...] } */
  function banding(r, u) {
    const ma = modelKey(r.nama), mb = modelKey(u.nama);
    if (!ma || !mb) return null;
    const beda = [];
    let skor = 0;
    if (ma === mb) skor += 4;
    else {
      const A = ma.split(' '), B = mb.split(' ');
      const sub = A.every((w) => B.includes(w)) || B.every((w) => A.includes(w));
      if (!sub) return null;
      skor += 2; beda.push('nama model');
    }
    const ca = cpuKey(r.cpu), cb = cpuKey(u.cpu);
    if (ca && cb) {
      if (ca.fam && cb.fam && ca.fam !== cb.fam) return null;
      if (ca.no && cb.no && ca.no !== cb.no) return null;
      if (ca.gen && cb.gen && ca.gen !== cb.gen) return null;
      if (ca.no && cb.no) skor += 3;
      else if (ca.raw && cb.raw) { if (ca.raw !== cb.raw) return null; skor += 3; }
      else if (ca.fam && ca.fam === cb.fam && ca.gen && ca.gen === cb.gen) skor += (ca.no || cb.no) ? 2 : 3; // brosur cuma nulis "i5 gen 10"
      else if (ca.fam && ca.fam === cb.fam && (ca.no || cb.no) && !(ca.gen && cb.gen)) { skor += 1; beda.push('generasi prosesor'); }
      else { skor += 1; beda.push('prosesor'); }
    } else beda.push('prosesor');
    [['ram', 'RAM'], ['ssd', 'SSD']].forEach(([k, lbl]) => {
      const a = gbKey(r[k]), b = gbKey(u[k]);
      if (a != null && b != null) { if (a !== b) skor = -99; else skor += 1; } else beda.push(lbl);
    });
    if (skor < 0) return null;
    return { lv: beda.length ? 'mirip' : 'cocok', skor, beda };
  }

  /** pasangkan baris brosur dengan unit toko bos (satu-satu). Yang cocok didahulukan, lalu mirip dengan skor tertinggi. */
  function cocokkan(rows, units) {
    const pairs = [];
    rows.forEach((r, i) => units.forEach((u, j) => { const b = banding(r, unitInfo(u)); if (b) pairs.push(Object.assign({ i, j }, b)); }));
    pairs.sort((a, b) => (a.lv === b.lv ? 0 : a.lv === 'cocok' ? -1 : 1) || b.skor - a.skor || a.i - b.i || a.j - b.j);
    const ri = new Set(), uj = new Set(), hasil = [];
    pairs.forEach((p) => { if (ri.has(p.i) || uj.has(p.j)) return; ri.add(p.i); uj.add(p.j); hasil.push(p); });
    return {
      cocok: hasil.filter((p) => p.lv === 'cocok').map((p) => ({ r: rows[p.i], u: units[p.j] })),
      mirip: hasil.filter((p) => p.lv === 'mirip').map((p) => ({ r: rows[p.i], u: units[p.j], beda: p.beda })),
      hilang: units.filter((u, j) => !uj.has(j)),
      baru: rows.filter((r, i) => !ri.has(i)),
    };
  }

  // ---------------- hitung harga ----------------
  const potOf = (u) => (u && u.potonganBos != null && u.potonganBos !== '' ? num(u.potonganBos) : opt().potongan);
  /** tanda untung: 'rugi' | 'tipis' | 'atas' (harga jual di atas harga toko bos) */
  function tanda(hargaJual, modal, hargaBos) {
    const out = [];
    if (hargaJual > 0 && modal > 0) {
      const u = hargaJual - modal;
      if (u < 0) out.push({ k: 'rugi', t: `Rugi ${rp(-u)}` });
      else if (u < opt().tipis) out.push({ k: 'tipis', t: `Untung tipis ${rp(u)}` });
    }
    if (hargaJual > 0 && hargaBos > 0 && hargaJual > hargaBos) out.push({ k: 'atas', t: `${rp(hargaJual - hargaBos)} di atas toko bos` });
    return out;
  }
  const tandaHTML = (L) => L.map((x) => `<span class="br-tag ${x.k}">${esc(x.t)}</span>`).join('');

  // ---------------- lembar masukan ----------------
  const unitsBos = () => App.Stok.all().filter((it) => App.kat(it) === 'laptop' && it.lokasi === 'bos' && App.tersedia(it));

  function buka() {
    const o = opt();
    const adaAI = !!(App.AIKeys && (App.AIKeys.gemini() || App.AIKeys.groq()));
    App.sheet('Cocokkan Brosur Bos', `
      <p class="hint">Masukin brosur terbaru dari bos. Aplikasi nyocokin sama <b>${unitsBos().length}</b> unit laptop yang ditandai Toko Bos.</p>
      <label class="btn navy file-btn ${adaAI ? '' : 'disabled'}">📷 Pilih Foto Brosur <small>(bisa beberapa)</small><input type="file" accept="image/*" multiple id="brFoto" hidden ${adaAI ? '' : 'disabled'}></label>
      ${adaAI ? '' : '<p class="hint">Baca foto butuh API Key Gemini atau Groq di tab Opsi. Tanpa itu, pakai cara tempel di bawah.</p>'}
      <details class="mt" ${adaAI ? '' : 'open'}><summary>Atau tempel hasil dari ChatGPT</summary>
        <p class="hint">Kirim foto brosur ke ChatGPT bareng perintah dari tombol di bawah, lalu tempel jawabannya di sini.</p>
        <button type="button" class="btn ghost small" id="brSalinPrompt">Salin perintah buat ChatGPT</button>
        <textarea id="brTeks" rows="5" placeholder="[ { &quot;nama&quot;: ..., &quot;harga&quot;: ... } ]"></textarea>
        <button type="button" class="btn navy small mt" id="brTempel">Cocokkan</button>
      </details>
      <div class="grid2 mt">
        <div><label>Potongan dari bos</label><input id="brPot" inputmode="numeric" value="${App.fmtAngka ? App.fmtAngka(o.potongan) : o.potongan}"></div>
        <div><label>Untung tipis kalau di bawah</label><input id="brTipis" inputmode="numeric" value="${App.fmtAngka ? App.fmtAngka(o.tipis) : o.tipis}"></div>
      </div>
      <p class="hint">Modal = harga brosur − potongan. Harga di brosur dianggap harga jual toko bos ke umum.</p>`, (root) => {
      const q = (s) => root.querySelector(s);
      ['#brPot', '#brTipis'].forEach((s) => { if (App.bindRupiahInput) App.bindRupiahInput(q(s)); });
      const simpanOpt = () => setOpt({ potongan: num(q('#brPot').value), tipis: num(q('#brTipis').value) });
      q('#brPot').addEventListener('change', simpanOpt); q('#brTipis').addEventListener('change', simpanOpt);
      q('#brSalinPrompt').addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(App.PROMPT_BROSUR); toast('Perintah disalin, tempel di ChatGPT bareng foto brosur'); }
        catch (e) { toast('Gagal menyalin'); }
      });
      q('#brTempel').addEventListener('click', () => {
        simpanOpt();
        let list;
        try { list = App.parseJSONList(q('#brTeks').value); } catch (e) { toast('Teksnya belum kebaca: ' + e.message); return; }
        tinjau(list);
      });
      q('#brFoto').addEventListener('change', async (e) => {
        const files = [...(e.target.files || [])]; e.target.value = '';
        if (!files.length) return;
        simpanOpt();
        const all = []; let gagal = 0;
        try {
          for (let k = 0; k < files.length; k++) {
            App.loading(true, `Membaca brosur ${k + 1} dari ${files.length}...`);
            try { const res = await App.readPhotoAI('brosur', files[k]); all.push(...(res.list || [])); }
            catch (err) { gagal++; toast(`Brosur ${k + 1} gagal dibaca: ${err.message}`); }
          }
        } finally { App.loading(false); }
        if (!all.length) { if (!gagal) toast('Gak ada unit yang kebaca dari foto'); return; }
        tinjau(all, gagal);
      });
    });
  }

  // ---------------- lembar tinjau ----------------
  function tinjau(list, gagalFoto) {
    const rows = (list || []).map(normRow).filter(Boolean);
    if (!rows.length) { toast('Gak ada unit yang kebaca'); return; }
    const units = unitsBos();
    const H = cocokkan(rows, units);
    const o = opt();
    const fmt = (v) => (App.fmtAngka ? App.fmtAngka(v) : String(v));
    const spek = (r) => [r.cpu, r.ram, r.ssd].filter(Boolean).join(' • ');

    const rowHarga = (r, u, idx, grp) => {
      const pot = potOf(u), modalBaru = r.harga ? Math.max(0, r.harga - pot) : 0, modalLama = num(u.hargaModal);
      const ganti = r.harga > 0 && modalBaru !== modalLama;
      const lamaBos = num(u.hargaBos);
      return `<div class="br-harga">
          <span>Brosur <b>${rp(r.harga)}</b>${lamaBos && lamaBos !== r.harga ? ` <small>(sebelumnya ${rp(lamaBos)})</small>` : ''}</span>
          <span class="mg">Modal ${ganti ? `${modalLama ? rp(modalLama) + ' → ' : ''}<b>${rp(modalBaru)}</b>` : rp(modalLama)} • Jual ${num(u.harga) ? rp(u.harga) : '–'}</span>
          <span class="br-tags" data-tags="${grp}${idx}">${tandaHTML(tanda(num(u.harga), ganti ? modalBaru : modalLama || modalBaru, r.harga))}</span>
        </div>
        ${r.harga ? `<div class="br-ctl mg"><label class="check"><input type="checkbox" data-upd ${ganti ? 'checked' : ''}> Perbarui modal</label>
          <label class="br-pot">Potongan <input inputmode="numeric" data-pot value="${fmt(pot)}"></label></div>` : ''}`;
    };

    const secCocok = H.cocok.map((p, i) => `<div class="br-row" data-g="c" data-i="${i}">
        <div class="cb-nm">${esc(p.u.nama)}${p.u.kondisi ? ' ' + esc(p.u.kondisi) : ''}<small>${esc(App.spekPendek(p.u))}</small></div>
        ${rowHarga(p.r, p.u, i, 'c')}</div>`).join('');
    const secMirip = H.mirip.map((p, i) => `<div class="br-row" data-g="m" data-i="${i}">
        <div class="cb-nm">Brosur: ${esc(p.r.nama)}<small>${esc(spek(p.r))}</small></div>
        <div class="cb-nm">Stok lu: ${esc(p.u.nama)}${p.u.kondisi ? ' ' + esc(p.u.kondisi) : ''}<small>${esc(App.spekPendek(p.u))}</small></div>
        <p class="hint">Beda di ${esc(p.beda.join(', '))}.</p>
        <label class="check br-sama"><input type="checkbox" data-sama> Ini unit yang sama</label>
        <div class="br-sub" hidden>${rowHarga(p.r, p.u, i, 'm')}</div></div>`).join('');
    const secHilang = H.hilang.map((u, i) => `<div class="cb-row" data-g="h" data-i="${i}">
        <span class="cb-nm">${esc(u.nama)}${u.kondisi ? ' ' + esc(u.kondisi) : ''}<small>${esc(App.spekPendek(u))}${num(u.harga) ? ' • ' + rp(u.harga) : ''}</small></span>
        <label class="check"><input type="checkbox" data-laku> Laku</label></div>`).join('');
    const secBaru = H.baru.map((r, i) => `<div class="cb-row" data-g="b" data-i="${i}">
        <span class="cb-nm">${esc(r.nama)}<small>${esc(spek(r))}${r.harga ? ' • ' + rp(r.harga) : ''}</small></span>
        <label class="check"><input type="checkbox" data-tambah> Tambah</label></div>`).join('');

    const ring = [`${rows.length} unit di brosur`, H.cocok.length && `${H.cocok.length} cocok`, H.mirip.length && `${H.mirip.length} mirip`, H.hilang.length && `${H.hilang.length} gak ada di brosur`, H.baru.length && `${H.baru.length} baru`].filter(Boolean).join(' • ');
    App.sheet('Hasil Cocokkan Brosur', `
      ${gagalFoto ? `<p class="hint">⚠️ ${gagalFoto} foto gagal dibaca, jadi unit di foto itu gak ikut dicocokkan.</p>` : ''}
      ${H.cocok.length ? `<h3>✅ Masih ada di brosur (${H.cocok.length})</h3><p class="hint">Dicatat udah dicek hari ini.</p><div class="br-list">${secCocok}</div>` : ''}
      ${H.mirip.length ? `<h3 class="mt">🔎 Mirip, cek dulu (${H.mirip.length})</h3><p class="hint">Centang kalau memang unit yang sama. Yang gak dicentang dibiarin.</p><div class="br-list">${secMirip}</div>` : ''}
      ${H.hilang.length ? `<h3 class="mt">❓ Gak ada di brosur (${H.hilang.length})</h3><p class="hint">Mungkin udah laku. Centang yang memang laku di toko bos. Kalau bos cuma kirim sebagian brosur, jangan dicentang dulu.</p><div class="cb-list">${secHilang}</div>` : ''}
      ${H.baru.length ? `<h3 class="mt">🆕 Baru di brosur (${H.baru.length})</h3><p class="hint">Centang yang mau dimasukin ke stok. Harga jual awal = harga brosur, bisa lu ubah nanti.</p><div class="cb-list">${secBaru}</div>` : ''}`,
    (root, close) => {
      const q = (s) => root.querySelector(s);
      root.querySelectorAll('[data-pot]').forEach((el) => { if (App.bindRupiahInput) App.bindRupiahInput(el); });
      const pasangan = (row) => (row.dataset.g === 'c' ? H.cocok : H.mirip)[+row.dataset.i];
      const hitungUlang = (row) => {
        const p = pasangan(row);
        const potEl = row.querySelector('[data-pot]'), upd = row.querySelector('[data-upd]');
        if (!potEl) return;
        const pot = num(potEl.value), modalBaru = Math.max(0, p.r.harga - pot);
        const modal = upd && upd.checked ? modalBaru : num(p.u.hargaModal) || modalBaru;
        const tg = row.querySelector('[data-tags]'); if (tg) tg.innerHTML = tandaHTML(tanda(num(p.u.harga), modal, p.r.harga));
        const mg = row.querySelector('.br-harga .mg');
        if (mg) mg.innerHTML = `Modal ${modalBaru !== num(p.u.hargaModal) ? `${num(p.u.hargaModal) ? rp(num(p.u.hargaModal)) + ' → ' : ''}<b>${rp(modalBaru)}</b>` : rp(modalBaru)} • Jual ${num(p.u.harga) ? rp(p.u.harga) : '–'}`;
      };
      root.addEventListener('input', (e) => { if (e.target.matches('[data-pot]')) { const row = e.target.closest('.br-row'); const u = row.querySelector('[data-upd]'); if (u) u.checked = true; hitungUlang(row); } });
      root.addEventListener('change', (e) => {
        if (e.target.matches('[data-sama]')) e.target.closest('.br-row').querySelector('.br-sub').hidden = !e.target.checked;
        if (e.target.matches('[data-upd]')) hitungUlang(e.target.closest('.br-row'));
        if (e.target.matches('[data-laku],[data-tambah]')) e.target.closest('.cb-row').classList.toggle('on', e.target.checked && e.target.matches('[data-laku]'));
      });
      q('#brSimpan').addEventListener('click', () => {
        const now = Date.now(), glob = opt().potongan;
        let nCek = 0, nModal = 0, nLaku = 0, nBaru = 0;
        const terapkan = (row) => {
          const p = pasangan(row);
          const it = Object.assign({}, App.Stok.get(p.u.id) || p.u);
          it.cekAt = now; nCek++;
          if (p.r.harga) {
            it.hargaBos = p.r.harga;
            const potEl = row.querySelector('[data-pot]'), upd = row.querySelector('[data-upd]');
            const pot = potEl ? num(potEl.value) : potOf(it);
            if (pot !== glob) it.potonganBos = pot; else delete it.potonganBos;
            if (upd && upd.checked) { const m = Math.max(0, p.r.harga - pot); if (m !== num(it.hargaModal)) nModal++; it.hargaModal = m; }
          }
          App.Stok.upsert(it);
        };
        root.querySelectorAll('.br-row[data-g="c"]').forEach(terapkan);
        root.querySelectorAll('.br-row[data-g="m"]').forEach((row) => { if (row.querySelector('[data-sama]').checked) terapkan(row); });
        root.querySelectorAll('.cb-row[data-g="h"]').forEach((row) => {
          if (!row.querySelector('[data-laku]').checked) return;
          const it = Object.assign({}, App.Stok.get(H.hilang[+row.dataset.i].id));
          if (!it.id) return;
          it.status = 'terjual'; it.lakuDi = 'bos'; App.Stok.upsert(it); nLaku++;
        });
        root.querySelectorAll('.cb-row[data-g="b"]').forEach((row, k) => {
          if (!row.querySelector('[data-tambah]').checked) return;
          const r = H.baru[+row.dataset.i];
          const specs = [r.cpu && { label: 'Prosesor', value: r.cpu }, r.ram && { label: 'RAM', value: r.ram }, r.ssd && { label: 'Penyimpanan', value: r.ssd }].filter(Boolean);
          const it = App.normStok({ nama: r.nama, kondisi: '(2ND)', harga_jual: r.harga, harga_modal: r.harga ? Math.max(0, r.harga - glob) : 0, specs, lokasi: 'bos' });
          if (!it) return;
          it.hargaBos = r.harga || 0; it.cekAt = now; it.created = now - k;
          App.Stok.upsert(it); nBaru++;
        });
        document.dispatchEvent(new CustomEvent('stokchange'));
        close();
        toast([nCek && `${nCek} dicek hari ini`, nModal && `${nModal} modal diperbarui`, nLaku && `${nLaku} laku di toko bos`, nBaru && `${nBaru} unit baru`].filter(Boolean).join(' • ') || 'Gak ada yang diubah');
      });
    }, { top: `<p class="hint">${esc(ring)}</p>`, foot: '<button class="btn navy" id="brSimpan" type="button">💾 Simpan Hasil</button>', cls: 'sheet-br' });
  }

  App.Brosur = { buka, tinjau, cocokkan, banding, modelKey, cpuKey, gbKey, normRow, tanda, opt };
})();
