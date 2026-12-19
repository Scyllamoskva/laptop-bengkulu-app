/* Tab POSTER: form + pratinjau poster + simpan/bagikan gambar */
(function () {
  const { $, esc, num, toast, loading } = App;
  const DRAFT_KEY = 'lb_poster_draft';
  const DEFAULT_SPECS = [
    { icon: 'cpu', label: 'Prosesor', value: '' },
    { icon: 'gpu', label: 'Grafis', value: '' },
    { icon: 'ram', label: 'RAM', value: '' },
    { icon: 'ssd', label: 'Penyimpanan', value: '' },
    { icon: 'layar', label: 'Layar', value: '' },
    { icon: 'keyboard', label: 'Keyboard/OS', value: '' },
    { icon: 'port', label: 'Fitur & Port', value: '' },
  ];
  const blank = () => ({
    editingId: null, status: 'ready', sn: '', nama: '', kondisi: '', warnaJudul: 'navy', deskripsi: '', harga: 0, hargaModal: 0, garansi: '1',
    part: 'SSD, LCD, RAM, Baterai', nonText: 'UNIT SIAP PAKAI', zoom: 1, geserY: 0, hargaCoret: 0, promoLabel: '', promoSampai: '',
    specs: JSON.parse(JSON.stringify(DEFAULT_SPECS)),
  });

  let state = Object.assign(blank(), Store.LS.get(DRAFT_KEY, {}));
  let photo = null; // dataURL foto aktif

  // ---------- PR 12: opsi tampilan poster (tema, font, teks, watermark) + ukuran gambar ----------
  const OPT_KEY = 'lb_poster_opt', RASIO_KEY = 'dev_poster_rasio';
  // tema bawaan (berlaku untuk semua poster) + tema khusus per unit (it.temaPoster, mis. Neon untuk laptop gaming)
  let optBawaan = Object.assign({}, Store.LS.get(OPT_KEY, {}));
  Poster.setOpt(optBawaan);
  optBawaan = Poster.getOpt();
  const namaTema = (k) => (Poster.TEMA[k] || Poster.TEMA.standar).nama.replace(/\s*\(.*\)$/, '');
  // laptop dengan kartu grafis gaming (RTX / GTX / Radeon RX) otomatis pakai Neon (bisa dimatikan)
  const GPU_KEY = 'lb_gpu_neon';
  const gaming = (it) => !!it && /\brtx\b|\bgtx\b|radeon\s*rx/i.test(App.specVal(it, 'grafis') + ' ' + (it.nama || ''));
  /** tema yang dipakai unit tanpa tema khusus */
  const temaAuto = (it) => (Store.LS.get(GPU_KEY, true) && gaming(it) && Poster.TEMA.neon ? 'neon' : optBawaan.tema);
  /** opsi tampilan untuk 1 unit: tema khususnya (bila ada), lalu otomatis Neon untuk laptop gaming, sisanya ikut bawaan */
  const optFor = (it) => Object.assign({}, optBawaan, it ? { tema: it.temaPoster && Poster.TEMA[it.temaPoster] ? it.temaPoster : temaAuto(it) } : {});
  /** pasang opsi tampilan sebelum render / ekspor (it kosong = bawaan) */
  const pakaiTema = (it) => Poster.setOpt(optFor(it));
  $('#fTema').innerHTML = Object.entries(Poster.TEMA).map(([k, t]) => `<option value="${k}">${esc(t.nama)}</option>`).join('');
  function fillOpt() {
    const m = (() => { try { return mode; } catch (e) { return 'satuan'; } })(); // dipanggil juga sebelum mode dideklarasikan
    const o = m === 'satuan' ? optFor(state) : optBawaan;
    $('#fTema').value = o.tema; $('#fFont').value = o.font; $('#fTeks').value = o.teks; $('#fWm').checked = !!o.wm;
    $('#fRasio').value = Store.LS.get(RASIO_KEY, 'asli');
    const auto = temaAuto(state);
    const khusus = m === 'satuan' && !!state.temaPoster && state.temaPoster !== auto;
    $('#temaInfo').hidden = m !== 'satuan';
    $('#temaInfoTx').textContent = khusus
      ? `Tema ${namaTema(state.temaPoster)} tersimpan khusus untuk unit ini. Unit lain tetap pakai ${namaTema(optBawaan.tema)}.`
      : auto !== optBawaan.tema ? `Laptop gaming (RTX / GTX): otomatis pakai ${namaTema(auto)}. Ganti di sini kalau mau tema lain.`
        : `Ganti tema di sini hanya berlaku untuk unit ini. Tema bawaan: ${namaTema(optBawaan.tema)}.`;
    $('#temaBawaan').hidden = !khusus || state.temaPoster === optBawaan.tema;
    $('#fGpuNeon').checked = Store.LS.get(GPU_KEY, true);
  }
  /** simpan tema khusus ke unit stok yang sedang diedit (tanpa masuk riwayat) */
  function simpanTemaUnit() {
    const it = state.editingId && App.Stok.get(state.editingId);
    if (!it) return;
    if (state.temaPoster) it.temaPoster = state.temaPoster; else delete it.temaPoster;
    App.Stok.upsert(it, { silent: true });
  }
  $('#fTema').addEventListener('change', () => {
    const v = $('#fTema').value;
    if (mode === 'satuan') {
      // satuan: tema hanya untuk unit ini; sama dengan tema otomatisnya = tidak perlu tema khusus
      if (v === temaAuto(state)) delete state.temaPoster; else state.temaPoster = v;
      simpanTemaUnit(); saveDraft();
      if (state.temaPoster) toast(`Tema ${namaTema(v)} disimpan untuk unit ini`);
    } else {
      optBawaan = Object.assign({}, optBawaan, { tema: v }); Store.LS.set(OPT_KEY, optBawaan);
    }
    fillOpt(); refresh(true);
  });
  ['#fFont', '#fTeks', '#fWm'].forEach((sel) => $(sel).addEventListener('change', () => {
    optBawaan = Object.assign({}, optBawaan, { font: $('#fFont').value, teks: $('#fTeks').value, wm: $('#fWm').checked });
    Store.LS.set(OPT_KEY, optBawaan); refresh(true);
  }));
  $('#fGpuNeon').addEventListener('change', () => {
    Store.LS.set(GPU_KEY, $('#fGpuNeon').checked);
    toast($('#fGpuNeon').checked ? 'Laptop RTX / GTX otomatis pakai Neon' : 'Laptop gaming ikut tema bawaan');
    fillOpt(); refresh(true);
  });
  $('#temaBawaan').addEventListener('click', () => {
    // tema unit ini dijadikan tema bawaan untuk semua poster
    optBawaan = Object.assign({}, optBawaan, { tema: state.temaPoster }); Store.LS.set(OPT_KEY, optBawaan);
    delete state.temaPoster; simpanTemaUnit(); saveDraft();
    toast(`${namaTema(optBawaan.tema)} sekarang jadi tema bawaan`);
    fillOpt(); refresh(true);
  });
  $('#fRasio').addEventListener('change', () => { Store.LS.set(RASIO_KEY, $('#fRasio').value); if (mode === 'grid') refresh(true); });
  /** ubah poster ke ukuran pilihan (4:5 / 1:1 / 9:16); 3:4 asli dikembalikan apa adanya */
  const finalize = (url) => Poster.compose(url, $('#fRasio').value, Number(F.scale.value) || 2);

  const F = {
    nama: $('#fNama'), kondisi: $('#fKondisi'), warna: $('#fWarna'), deskripsi: $('#fDeskripsi'),
    harga: $('#fHarga'), garansi: $('#fGaransi'), part: $('#fPart'), nonText: $('#fNonText'),
    zoom: $('#fZoom'), geser: $('#fGeser'), foto: $('#fFoto'), scale: $('#fScale'), modal: $('#fModal'), status: $('#fStatus'), skor: $('#fSkor'),
    coret: $('#fCoret'), promoLbl: $('#fPromoLbl'), promoSd: $('#fPromoSd'),
  };

  // ---------- pratinjau ----------
  const preview = $('#posterPreview');
  const wrap = $('#previewWrap');
  const scaler = $('#previewScaler');
  function scalePreview() {
    const w = wrap.clientWidth || 340;
    const k = w / 1080;
    scaler.style.transform = `scale(${k})`;
    wrap.style.height = Math.round((preview.offsetHeight || 1440) * k) + 'px';
  }
  // ketuk pratinjau → lihat layar penuh & zoom
  wrap.setAttribute('role', 'button'); wrap.setAttribute('tabindex', '0'); wrap.setAttribute('aria-label', 'Lihat poster layar penuh');
  const bukaPenuh = () => { if (preview.offsetHeight) App.lihatPenuh(preview, 1080); };
  wrap.addEventListener('click', bukaPenuh);
  wrap.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); bukaPenuh(); } });
  let rT;
  function refresh(immediate) {
    clearTimeout(rT);
    const run = () => {
      pakaiTema(mode === 'satuan' ? state : null);
      if (mode === 'grid') { renderGridPreview().then(scalePreview); return; }
      if (mode === 'batch') { renderBatchPreview().then(scalePreview); return; }
      if (mode === 'banding') { renderBandingPreview().then(scalePreview); return; }
      if (mode === 'servis') { $('.preview-card').classList.remove('sample'); if (svHasil()) Poster.renderHasil(preview, hsData(), svIsi(), hsFt()); else Poster.renderServis(preview, sv, svGambar()); scalePreview(); return; }
      if (mode === 'testi') { $('.preview-card').classList.remove('sample'); testiUnit().then((u) => { if (mode !== 'testi') return; Poster.renderTesti(preview, testi, testiPhoto, u); scalePreview(); }); return; }
      // stok/form masih kosong → tampilkan contoh di layar saja (tidak disimpan ke database)
      const sample = isBlank() && (window.POSTER_SAMPLE || [])[0];
      $('.preview-card').classList.toggle('sample', !!sample);
      Poster.render(preview, sample ? Object.assign({}, state, sample, { zoom: state.zoom, geserY: state.geserY }) : state, photo); saveDraft();
      scalePreview();
    };
    if (immediate) run(); else rT = setTimeout(run, 120);
  }
  const isBlank = () => !String(state.nama || '').trim() && !(state.specs || []).some((x) => String(x.value || '').trim()) && !photo;
  function saveDraft() { Store.LS.set(DRAFT_KEY, state); }
  window.addEventListener('resize', scalePreview);
  document.addEventListener('tabshow', (e) => { if (e.detail === 'poster') { scalePreview(); refresh(true); } });

  // ---------- form <-> state ----------
  function fillForm() {
    F.nama.value = state.nama || '';
    F.kondisi.value = state.kondisi || '';
    F.warna.value = state.warnaJudul || 'navy';
    F.deskripsi.value = state.deskripsi || '';
    F.harga.value = state.harga ? Number(state.harga).toLocaleString('id-ID').replace(/,/g, '.') : '';
    F.garansi.value = state.garansi || '1';
    F.modal.value = state.hargaModal ? Number(state.hargaModal).toLocaleString('id-ID').replace(/,/g, '.') : '';
    F.part.value = state.part || 'SSD, LCD, RAM, Baterai';
    F.status.value = state.status === 'terjual' ? 'terjual' : 'ready';
    F.skor.checked = !!state.tampilSkor; skorPrev();
    F.coret.value = Number(state.hargaCoret) ? Number(state.hargaCoret).toLocaleString('id-ID').replace(/,/g, '.') : '';
    F.promoLbl.value = state.promoLabel || ''; F.promoSd.value = state.promoSampai || '';
    $('#promoBox').open = !!(Number(state.hargaCoret) || state.promoLabel);
    F.nonText.value = state.nonText || 'UNIT SIAP PAKAI';
    F.zoom.value = Math.round((state.zoom || 1) * 100);
    F.geser.value = state.geserY || 0;
    $('#zoomVal').textContent = F.zoom.value + '%';
    toggleGaransiFields();
    renderSpecEditor();
    updateThumb();
    updDeskHint(); mintaDeskAI();
    const chip = $('#editingChip');
    if (state.editingId && App.Stok.get(state.editingId)) { chip.hidden = false; chip.textContent = 'Mengedit stok'; }
    else { chip.hidden = true; state.editingId = null; }
    updPostMark();
    fillOpt();
  }
  // ---------- tanda "sudah diposting" (poster satuan) ----------
  function updPostMark() {
    const box = $('#postMark'), it = state.editingId && App.Stok.get(state.editingId);
    box.classList.remove('nudge');
    if (!it || App.kat(it) !== 'laptop') { box.hidden = true; return; }
    box.hidden = false;
    box.classList.toggle('on', !!it.diposting);
    $('#postMarkText').textContent = it.diposting ? `✅ Sudah diposting ${App.postLabel(it)} (${App.postTgl(it)})` : '📢 Unit ini belum pernah diposting';
    const today = App.postLabel(it) === 'hari ini';
    $('#btnPosted').hidden = today;
    $('#btnPosted').textContent = it.diposting ? 'Diposting Lagi Hari Ini' : '✓ Tandai Sudah Diposting';
    $('#btnUnposted').hidden = !it.diposting;
  }
  $('#btnPosted').addEventListener('click', () => {
    if (!state.editingId) return;
    App.tandaiPosting([state.editingId], true); updPostMark(); toast('Ditandai sudah diposting hari ini');
  });
  $('#btnUnposted').addEventListener('click', () => {
    if (!state.editingId) return;
    App.tandaiPosting([state.editingId], false); updPostMark(); toast('Tanda diposting dibatalkan');
  });
  /** sesudah poster disimpan/dikirim: sorot tombol tanda bila unitnya belum ditandai hari ini */
  function nudgePosted() {
    if (mode === 'satuan' && state.editingId) App.tandaiSimpan([state.editingId], true);
    if (mode === 'satuan') {
      const it = state.editingId && App.Stok.get(state.editingId);
      if (it && App.postLabel(it) !== 'hari ini') $('#postMark').classList.add('nudge');
    } else if (mode === 'grid') {
      if (gridSel.some((id) => { const it = App.Stok.get(id); return it && App.postLabel(it) !== 'hari ini'; })) $('#gPostRow').classList.add('nudge');
    }
  }
  function toggleGaransiFields() {
    const non = F.garansi.value === 'non';
    $('#garansiPartBox').hidden = non;
    $('#nonTextBox').hidden = !non;
  }
  const bind = (el, key, fn) => el.addEventListener('input', () => { state[key] = fn ? fn(el.value) : el.value; refresh(); });
  bind(F.nama, 'nama');
  bind(F.kondisi, 'kondisi');
  bind(F.deskripsi, 'deskripsi');
  // ---------- kalimat keunggulan dari AI (kotak deskripsi dikosongkan) ----------
  function deskKosong() { return !String(state.deskripsi || '').trim(); }
  function updDeskHint() {
    const T = window.TaglineAI, ai = T && T.get(state);
    if (ai) F.deskripsi.placeholder = 'kosong = kalimat AI: ' + ai;
    else if (T && T.sibuk(state)) F.deskripsi.placeholder = 'kosong = otomatis (lagi minta kalimat ke AI…)';
    else F.deskripsi.placeholder = 'kosong = otomatis: ' + (Poster.autoTagline(state) || 'kalimat dari seri + RAM/SSD');
    const btn = $('#btnDeskAI');
    btn.hidden = !(T && App.AIKeys.any() && deskKosong() && T.kunci(state));
    btn.disabled = !!(T && T.sibuk(state));
  }
  /** kotak kosong + ada API Key → minta kalimat AI buat tipe ini (diam-diam, sekali per tipe) */
  function mintaDeskAI() {
    const T = window.TaglineAI;
    if (!T || !deskKosong() || !App.AIKeys.any() || !T.kunci(state) || T.get(state)) return;
    const k = T.kunci(state);
    const p = T.pastikan(state); updDeskHint();
    p.then(() => { if (T.kunci(state) === k) { updDeskHint(); if (deskKosong()) refresh(); } });
  }
  $('#btnDeskAI').addEventListener('click', () => {
    const T = window.TaglineAI; if (!T) return;
    const k = T.kunci(state), sebelum = T.get(state);
    const p = T.lain(state); updDeskHint();
    p.then((t) => {
      if (T.kunci(state) !== k) return;
      updDeskHint();
      if (t && t !== sebelum) { if (deskKosong()) refresh(); }
      else toast('AI lagi gak bisa bikin kalimat baru. Coba lagi nanti, atau tulis sendiri.');
    });
  });
  F.nama.addEventListener('input', updDeskHint);
  F.nama.addEventListener('change', mintaDeskAI);
  F.deskripsi.addEventListener('input', () => { updDeskHint(); if (deskKosong()) mintaDeskAI(); });
  bind(F.part, 'part');
  F.warna.addEventListener('change', () => { state.warnaJudul = F.warna.value; refresh(); });
  F.status.addEventListener('change', () => { state.status = F.status.value; refresh(); });
  function skorPrev() { const s = App.StokPlus && App.StokPlus.skorPerforma(Object.assign({ kategori: 'laptop' }, state)); $('#fSkorPrev').textContent = s ? `(${s.skor}/10 • ${s.cocok})` : '(prosesor belum dikenali)'; }
  F.skor.addEventListener('change', () => { state.tampilSkor = F.skor.checked; refresh(); });
  F.nonText.addEventListener('change', () => { state.nonText = F.nonText.value; refresh(); });
  F.garansi.addEventListener('change', () => { state.garansi = F.garansi.value; toggleGaransiFields(); refresh(); });
  App.bindRupiahInput(F.harga, () => { state.harga = num(F.harga.value); refresh(); });
  App.bindRupiahInput(F.modal, () => { state.hargaModal = num(F.modal.value); saveDraft(); });
  App.bindRupiahInput(F.coret, () => { state.hargaCoret = num(F.coret.value); refresh(); });
  bind(F.promoLbl, 'promoLabel');
  F.promoSd.addEventListener('change', () => { state.promoSampai = F.promoSd.value; refresh(); });
  F.zoom.addEventListener('input', () => { state.zoom = F.zoom.value / 100; $('#zoomVal').textContent = F.zoom.value + '%'; refresh(); });
  F.geser.addEventListener('input', () => { state.geserY = Number(F.geser.value); refresh(); });

  // ---------- editor spesifikasi ----------
  const specList = $('#specList');
  function iconOptions(sel) {
    return ICONS.SPEC_LIST.map(([k, l]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${l}</option>`).join('');
  }
  function renderSpecEditor() {
    specList.innerHTML = state.specs.map((s, i) => `
      <div class="spec-row" data-i="${i}">
        <div class="top">
          <div class="ic-prev">${ICONS.SPEC[s.icon] || ICONS.SPEC.fitur}</div>
          <select data-k="icon">${iconOptions(s.icon)}</select>
          <input data-k="label" type="text" placeholder="Judul" value="${esc(s.label)}">
          <div class="tools">
            <button type="button" data-a="up" title="Naik">↑</button>
            <button type="button" data-a="del" class="del" title="Hapus">✕</button>
          </div>
        </div>
        <textarea data-k="value" rows="1" placeholder="Isi spesifikasi">${esc(s.value)}</textarea>
      </div>`).join('');
  }
  specList.addEventListener('input', (e) => {
    const row = e.target.closest('.spec-row'); if (!row) return;
    const i = +row.dataset.i; const k = e.target.dataset.k; if (!k) return;
    state.specs[i][k] = e.target.value;
    if (k === 'value') skorPrev();
    if (k === 'icon') row.querySelector('.ic-prev').innerHTML = ICONS.SPEC[e.target.value];
    refresh();
  });
  specList.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const i = +b.closest('.spec-row').dataset.i;
    if (b.dataset.a === 'del') state.specs.splice(i, 1);
    if (b.dataset.a === 'up' && i > 0) { const t = state.specs[i - 1]; state.specs[i - 1] = state.specs[i]; state.specs[i] = t; }
    renderSpecEditor(); refresh();
  });
  $('#btnAddSpec').addEventListener('click', () => {
    if (state.specs.length >= 9) { toast('Maksimal 9 baris spesifikasi'); return; }
    state.specs.push({ icon: 'fitur', label: '', value: '' });
    renderSpecEditor(); refresh();
  });

  // ---------- foto ----------
  let bgAsli = null, bgHasil = null; // foto sebelum & sesudah background dihapus (tombol kembalikan hanya berlaku untuk hasil itu)
  const bisaBalik = () => !!(bgAsli && photo && photo === bgHasil);
  function updateThumb() {
    const t = $('#photoThumb');
    const bb = $('#btnHapusBg'), balik = bisaBalik();
    bb.innerHTML = balik ? `${App.ikon('sync')}<span>Foto Asli</span>` : `${App.ikon('scissors')}<span>Hapus BG</span>`;
    bb.title = balik ? 'Kembalikan foto asli' : 'Hapus background foto';
    $('#btnHapusFoto').disabled = bb.disabled = !photo;
    t.classList.toggle('ada', !!photo);
    if (photo) { t.style.backgroundImage = `url('${photo}')`; t.innerHTML = ''; t.removeAttribute('role'); t.tabIndex = -1; }
    else { t.style.backgroundImage = ''; t.innerHTML = '<span>Belum ada foto<small>Ketuk untuk pilih foto</small></span>'; t.setAttribute('role', 'button'); t.tabIndex = 0; }
    // catatan kecil di form (tidak di poster): foto referensi dari internet → ganti foto unit asli
    $('#fRefNote').hidden = !(photo && state.fotoReferensi);
  }
  // kotak foto kosong bisa diketuk langsung untuk memilih foto
  const pilihFoto = () => { if (!photo) F.foto.click(); };
  $('#photoThumb').addEventListener('click', pilihFoto);
  $('#photoThumb').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pilihFoto(); } });
  $('#btnCariFoto').addEventListener('click', () => App.ImgSearch.open({
    nama: state.nama,
    onPick: async (d) => {
      photo = d; state.fotoReferensi = true;
      await Store.LaptopPhotos.put('draft', photo);
      state.zoom = 1; state.geserY = 0; F.zoom.value = 100; F.geser.value = 0; $('#zoomVal').textContent = '100%';
      updateThumb(); refresh(true); saveDraft();
      toast('Foto referensi dipasang • tekan Simpan ke Stok agar tersimpan di unit');
    },
  }));
  F.foto.addEventListener('change', async () => {
    const f = F.foto.files && F.foto.files[0];
    F.foto.value = '';
    if (!f) return;
    try {
      loading(true, 'Memproses foto...');
      photo = await Store.compressImage(f);
      state.fotoReferensi = false;
      await Store.LaptopPhotos.put('draft', photo);
      state.zoom = 1; state.geserY = 0; F.zoom.value = 100; F.geser.value = 0; $('#zoomVal').textContent = '100%';
      updateThumb(); refresh(true);
    } catch (e) { toast('Gagal membaca foto: ' + e.message); }
    finally { loading(false); }
  });
  $('#btnHapusBg').addEventListener('click', async () => {
    let next;
    const balik = bisaBalik();
    if (balik) { next = bgAsli; bgAsli = bgHasil = null; }
    else {
      const asli = photo;
      next = await App.HapusBg.jalankan(asli); if (!next) return;
      bgAsli = asli; bgHasil = next;
    }
    photo = next;
    await Store.LaptopPhotos.put('draft', photo);
    state.zoom = 1; state.geserY = 0; F.zoom.value = 100; F.geser.value = 0; $('#zoomVal').textContent = '100%';
    updateThumb(); refresh(true);
    toast(!balik ? `Background dihapus${state.editingId ? ' • tekan Simpan ke Stok agar tersimpan di unit' : ''}` : 'Foto asli dikembalikan');
  });
  $('#btnHapusFoto').addEventListener('click', async () => {
    photo = null; state.fotoReferensi = false; await Store.LaptopPhotos.put('draft', null); updateThumb(); refresh(true);
  });

  // ---------- simpan / bagikan ----------
  const posterName = () => (mode === 'grid' ? `Katalog_LaptopBengkulu_${App.fileStamp()}.png`
    : mode === 'banding' ? `Banding_${App.slug(bandingSel.map((id) => (App.Stok.get(id) || {}).nama).join('_vs_'))}_${App.fileStamp()}.png`
      : mode === 'testi' ? `Testimoni_${App.slug(testi.nama || 'Pelanggan')}_${App.fileStamp()}.png`
      : mode === 'servis' ? (svHasil() ? `Testimoni_Servis_${App.slug(sv.hs.unit || sv.hs.jenis || 'Laptop')}_${App.fileStamp()}.png` : `Jasa_Servis_LaptopBengkulu_${App.fileStamp()}.png`)
        : `Poster_${App.slug(state.nama)}_${App.fileStamp()}.png`);
  async function makePNG() {
    if (mode === 'grid' && (gridSel.length < 2 || gridSel.length > 9)) throw new Error('Pilih 2 sampai 9 unit untuk katalog grid');
    if (mode === 'banding' && bandingSel.length !== 2) throw new Error('Pilih 2 unit untuk dibandingkan');
    loading(true, 'Membuat poster HD...');
    pakaiTema(mode === 'satuan' ? state : null);
    try {
      const sc = Number(F.scale.value) || 2;
      let url;
      if (mode === 'grid') url = await Poster.exportGridPNG(await gridItems(), { judul: $('#gJudul').value, rasio: $('#fRasio').value }, sc);
      else if (mode === 'banding') url = await Poster.exportBandingPNG(await bandingItems(), sc);
      else if (mode === 'servis') {
        if (svHasil()) {
          if (!String(sv.hs.jenis || '').trim() || !String(sv.hs.unit || '').trim()) throw new Error('Isi jenis perbaikan & nama unit dulu');
          if (sv.hs.banding !== false ? !(hsF.Sebelum && hsF.Sesudah) : !hsF.Unit) throw new Error(sv.hs.banding !== false ? 'Pasang foto sebelum & sesudah dulu' : 'Pasang foto unit hasil service dulu');
          url = await Poster.exportHasilPNG(hsData(), svIsi(), hsFt(), sc);
        } else {
          if (!svIsi().length) throw new Error('Isi minimal 1 layanan dulu');
          url = await Poster.exportServisPNG(sv, svGambar(), sc);
        }
      } else if (mode === 'testi') {
        if (!String(testi.nama || '').trim() || !String(testi.teks || '').trim()) throw new Error('Isi nama & kata-kata pelanggan dulu');
        url = await Poster.exportTestiPNG(testi, testiPhoto, sc, await testiUnit());
      } else {
        if (!String(state.nama || '').trim()) throw new Error('Isi nama laptop dulu (pratinjau saat ini hanya contoh)');
        url = await Poster.exportPNG(state, photo, sc);
      }
      return await finalize(url);
    }
    finally { loading(false); }
  }
  /** teks WA untuk mode aktif (juga dasar caption medsos) */
  const waTextFor = () => (mode === 'grid' ? gridWAText() : mode === 'banding' ? bandingWAText() : mode === 'testi' ? testiWAText() : mode === 'servis' ? (svHasil() ? hasilWAText() : servisWAText()) : App.stokWAText(state));
  function bandingWAText() {
    const [a, b] = bandingSel.map((id) => App.Stok.get(id));
    if (!a || !b) return '';
    const L = ['*BANDINGKAN 2 LAPTOP* 💻⚖️💻', ''];
    [a, b].forEach((it, i) => {
      L.push(`*${i ? 'B' : 'A'}. ${it.nama}${it.kondisi ? ' ' + it.kondisi : ''}* – ${App.rp(it.harga)}`);
      const sp = App.spekPendek(it); if (sp) L.push('   ' + sp);
    });
    L.push('', 'Bingung pilih yang mana? Tanya kebutuhan Anda, kami bantu pilihkan 🙏', `📞 ${App.TOKO.wa}`);
    return L.join('\n');
  }
  const testiWAText = () => `⭐ *TESTIMONI PELANGGAN LAPTOP BENGKULU* ⭐\n\n"${testi.teks || ''}"\n— ${testi.nama || ''}${testi.kota ? ', ' + testi.kota : ''}${testi.unit ? ' (membeli ' + testi.unit + ')' : ''}\n\nTerima kasih atas kepercayaannya 🙏\n📞 Info unit ready: ${App.TOKO.wa}`;
  function gridWAText() {
    const L = ['*KATALOG LAPTOP BENGKULU* 💻✅', ...(bud ? [`_Pilihan ${budJudul(bud).toLowerCase()}_`] : []), ''];
    gridSel.map((id) => App.Stok.get(id)).filter(Boolean).forEach((it, i) => {
      L.push(`${i + 1}. *${it.nama}${it.kondisi ? ' ' + it.kondisi : ''}* – ${App.rp(it.harga)} (${App.garansiLabel(it.garansi)})`);
    });
    L.push('', `📞 Info & order: ${App.TOKO.wa}`, `📱 TikTok & IG @${App.TOKO.tiktok} | FB ${App.TOKO.fb}`);
    return L.join('\n');
  }
  /** barang toko bos yang lama tidak dicek: ingatkan sebelum poster disimpan / dikirim */
  const cekBosDulu = () => (mode === 'testi' || mode === 'servis' ? Promise.resolve(true) : App.StokBos.pastikan(App.PosterTab.selectedIds()));
  $('#btnSavePoster').addEventListener('click', async () => {
    if (!(await cekBosDulu())) return;
    if (mode === 'batch') { runBatch('save'); return; }
    try { const url = await makePNG(); loading(true, 'Menyimpan...'); await App.saveImage(url, posterName()); nudgePosted(); }
    catch (e) { toast(e.message); }
    finally { loading(false); }
  });
  /* tombol kecil mengambang: muncul saat baris Simpan / Kirim ke WA sudah tergulung ke atas layar */
  (function fabAksi() {
    const box = $('#fabAksi'), row = $('.sticky-actions'), post = $('#gPostRow');
    if (!box || !row) return;
    box.querySelectorAll('.fab').forEach((b) => b.addEventListener('click', () => $('#' + b.dataset.ke).click()));
    const fabPost = box.querySelector('[data-ke="gPosted"]');
    const sinkron = () => {
      fabPost.hidden = post.hidden;
      fabPost.classList.toggle('nudge', post.classList.contains('nudge'));
      box.querySelector('[data-ke="btnSavePoster"]').setAttribute('aria-label', $('#btnSavePoster').textContent.replace(/^\W+/, ''));
      box.querySelector('[data-ke="btnSharePoster"]').setAttribute('aria-label', $('#btnSharePoster').textContent);
    };
    new MutationObserver(sinkron).observe(post, { attributes: true, attributeFilter: ['hidden', 'class'] });
    new MutationObserver(sinkron).observe($('#btnSavePoster'), { childList: true, characterData: true, subtree: true });
    sinkron();
    // sembunyi juga saat lagi ngetik di form, biar gak nutup tombol di tepi kanan (mis. ✕ hapus baris)
    let lewat = false, ngetik = false;
    const tampil = () => {
      const on = lewat && !ngetik;
      box.classList.toggle('show', on);
      document.body.classList.toggle('fab-on', lewat);
      box.setAttribute('aria-hidden', on ? 'false' : 'true');
      box.querySelectorAll('.fab').forEach((b) => { b.tabIndex = on ? 0 : -1; });
    };
    const isian = (t) => t && t.matches && t.matches('input:not([type=file]):not([type=checkbox]):not([type=radio]), textarea, select');
    const tab = $('#tab-poster');
    tab.addEventListener('focusin', (e) => { if (isian(e.target)) { ngetik = true; tampil(); } });
    tab.addEventListener('focusout', () => { setTimeout(() => { ngetik = isian(document.activeElement) && tab.contains(document.activeElement); tampil(); }, 0); });
    if (!('IntersectionObserver' in window)) return;
    new IntersectionObserver(([e]) => {
      lewat = !e.isIntersecting && e.boundingClientRect.top < 60; // sudah di atas layar, bukan belum terlihat di bawah
      tampil();
    }, { rootMargin: '-60px 0px 0px 0px' }).observe(row);
  })();
  $('#btnSharePoster').addEventListener('click', async () => {
    if (!(await cekBosDulu())) return;
    if (mode === 'batch') { runBatch('share'); return; }
    try {
      const url = await makePNG();
      await App.shareImage(url, posterName(), waTextFor());
      nudgePosted();
    } catch (e) { toast(e.message); }
  });

  // ---------- stok ----------
  $('#btnSaveStok').addEventListener('click', async () => {
    if (!(state.nama || '').trim()) { toast('Isi nama laptop dulu'); F.nama.focus(); return; }
    const old = state.editingId ? App.Stok.get(state.editingId) : null;
    const item = Object.assign({}, old || {}, {
      kategori: 'laptop',
      id: old ? old.id : Store.uid(), status: state.status === 'terjual' ? 'terjual' : 'ready', sn: state.sn || (old ? old.sn || '' : ''),
      created: old ? old.created : undefined,
      nama: state.nama, kondisi: state.kondisi, warnaJudul: state.warnaJudul, deskripsi: state.deskripsi,
      harga: state.harga, hargaModal: state.hargaModal || (old ? old.hargaModal : 0) || 0, garansi: state.garansi, part: state.part, nonText: state.nonText,
      zoom: state.zoom, geserY: state.geserY, tampilSkor: state.tampilSkor ? true : undefined,
      hargaCoret: Number(state.hargaCoret) > Number(state.harga) ? Number(state.hargaCoret) : 0, promoLabel: String(state.promoLabel || '').trim(), promoSampai: state.promoSampai || '',
      specs: state.specs.filter((s) => (s.value || '').trim() || (s.label || '').trim()),
      temaPoster: state.temaPoster || undefined,
    });
    if (!item.temaPoster) delete item.temaPoster;
    await App.Stok.setPhoto(item, photo);
    if (photo && state.fotoReferensi) item.fotoReferensi = true; else delete item.fotoReferensi;
    const mirip = !old && !String(item.sn || '').trim() ? App.stokMirip(item, item.id) : null;
    App.Stok.upsert(item);
    Store.LaptopPhotos.gc();
    state.editingId = item.id; saveDraft();
    $('#editingChip').hidden = false; $('#editingChip').textContent = 'Mengedit stok';
    updPostMark();
    toast(old ? 'Stok diperbarui' : mirip ? `Tersimpan sebagai unit terpisah • Mirip dengan "${mirip.nama}" (spek sama, tanpa SN)` : 'Tersimpan ke Stok');
    document.dispatchEvent(new CustomEvent('stokchange'));
  });
  $('#btnResetPoster').addEventListener('click', async () => {
    state = blank(); photo = null; await Store.LaptopPhotos.put('draft', null);
    fillForm(); refresh(true); window.scrollTo(0, 0);
  });

  // ---------- MODE: satuan / grid ----------
  let mode = 'satuan';
  // ---------- POSTER JASA SERVIS: layanan & harga diisi sendiri ----------
  const SV_KEY = 'lb_poster_servis', SV_MAKS = 10;
  const SV_CONTOH = ['Instal Ulang Windows + Aplikasi', 'Bersihin Debu + Ganti Pasta', 'Ganti LCD / Layar', 'Ganti Keyboard', 'Ganti Baterai', 'Upgrade RAM & SSD', 'Servis Mati Total', 'Servis Printer'];
  let sv = Object.assign({ gaya: 'hasil', h1: '', h2: '', ribbon: '', catatan: '', layanan: SV_CONTOH.map((nama) => ({ nama, harga: '' })) }, Store.LS.get(SV_KEY, {}));
  // kutipan TIDAK punya isi bawaan: harus kata-kata pelanggan asli
  sv.hs = Object.assign({ banding: true, jenis: '', unit: '', keluhan: '', sebelum: '', sesudah: '', hasilKet: '', kutipan: '', nama: '', bintang: 5 }, sv.hs || {});
  const svHasil = () => sv.gaya !== 'daftar';
  let svPhoto = null; // gambar hiasan pilihan sendiri; kosong = gambar bawaan (kecuali dihapus)
  const SV_BAWAAN = 'img/servis-hiasan.webp';
  const svGambar = () => svPhoto || (sv.tanpaGambar ? null : SV_BAWAAN);
  Store.LaptopPhotos.get('servis').then((d) => { svPhoto = d || null; if (mode === 'servis') { fillServis(); refresh(true); } });
  // foto poster hasil servis (disimpan per kunci di LaptopPhotos)
  const HS_FOTO = { Sebelum: 'servis-sebelum', Sesudah: 'servis-sesudah', ZSebelum: 'servis-zoom-sebelum', ZSesudah: 'servis-zoom-sesudah', Unit: 'servis-unit', ZSatu: 'servis-zoom-satu', Avatar: 'servis-avatar' };
  const hsF = {};
  Object.keys(HS_FOTO).forEach((k) => Store.LaptopPhotos.get(HS_FOTO[k]).then((d) => { hsF[k] = d || null; if (mode === 'servis') { fillServis(); refresh(true); } }));
  /** data untuk Poster.renderHasil: mode satu foto pakai keterangan & detail miliknya sendiri */
  const hsData = () => (sv.hs.banding !== false ? sv.hs : Object.assign({}, sv.hs, { sesudah: sv.hs.hasilKet }));
  const hsFt = () => (sv.hs.banding !== false
    ? { sebelum: hsF.Sebelum, sesudah: hsF.Sesudah, zsebelum: hsF.ZSebelum, zsesudah: hsF.ZSesudah, avatar: hsF.Avatar }
    : { unit: hsF.Unit, zsesudah: hsF.ZSatu, avatar: hsF.Avatar });
  const saveSv = () => Store.LS.set(SV_KEY, sv);
  const svIsi = () => (sv.layanan || []).filter((x) => String(x.nama || '').trim());
  function svRowsHTML() {
    return sv.layanan.map((x, i) => `<div class="sv-edit" data-i="${i}"><input data-k="nama" type="text" placeholder="Nama layanan" value="${esc(x.nama)}"><input data-k="harga" type="text" placeholder="Harga" value="${esc(x.harga)}"><button type="button" data-del aria-label="Hapus layanan">✕</button></div>`).join('');
  }
  const HS_TEKS = [['#hsJenis', 'jenis'], ['#hsUnit', 'unit'], ['#hsKeluhan', 'keluhan'], ['#hsSebelum', 'sebelum'], ['#hsSesudah', 'sesudah'], ['#hsHasilKet', 'hasilKet'], ['#hsKutipan', 'kutipan'], ['#hsNama', 'nama'], ['#hsBintang', 'bintang']];
  function fillHasil() {
    const h = sv.hs, dua = h.banding !== false;
    HS_TEKS.forEach(([sel, k]) => { $(sel).value = h[k] == null ? '' : String(h[k]); });
    document.querySelectorAll('#hsBanding button').forEach((b) => b.classList.toggle('active', (b.dataset.b === '1') === dua));
    $('#svHasil .hs-dua').hidden = !dua; $('#svHasil .hs-satu').hidden = dua;
    Object.keys(HS_FOTO).forEach((N) => {
      const th = $('#hsThumb' + N), d = hsF[N];
      if (!th.dataset.kosong) th.dataset.kosong = th.textContent;
      if (d) { th.style.backgroundImage = `url('${d}')`; th.innerHTML = ''; } else { th.style.backgroundImage = ''; th.innerHTML = `<span>${esc(th.dataset.kosong)}</span>`; }
      $('#hsHapus' + N).hidden = !d;
    });
  }
  function fillServis() {
    const hasil = svHasil();
    document.querySelectorAll('#svGaya button').forEach((b) => b.classList.toggle('active', (b.dataset.g === 'hasil') === hasil));
    $('#svHasil').hidden = !hasil;
    document.querySelectorAll('#servisPanel .sv-daftar').forEach((d) => { d.hidden = hasil; });
    $('#svLayLbl').innerHTML = hasil ? 'Melayani Berbagai Service <small class="muted">6 teratas, harga gak ditampilkan</small>' : 'Layanan &amp; harga <small class="muted">harga kosong = gak ditampilkan</small>';
    if (hasil) fillHasil();
    $('#svH1').value = sv.h1 || ''; $('#svH2').value = sv.h2 || ''; $('#svRibbon').value = sv.ribbon || ''; $('#svCatatan').value = sv.catatan || '';
    $('#svRows').innerHTML = svRowsHTML();
    $('#svTambah').hidden = sv.layanan.length >= SV_MAKS;
    const t = $('#svThumb'), g = svGambar();
    if (g) { t.style.backgroundImage = `url('${g}')`; t.innerHTML = ''; } else { t.style.backgroundImage = ''; t.innerHTML = '<span>Tanpa gambar</span>'; }
    $('#svBawaan').hidden = g === SV_BAWAAN;
    $('#svHapusFoto').hidden = !g;
  }
  [['#svH1', 'h1'], ['#svH2', 'h2'], ['#svRibbon', 'ribbon'], ['#svCatatan', 'catatan']].forEach(([sel, k]) => $(sel).addEventListener('input', () => { sv[k] = $(sel).value; saveSv(); refresh(); }));
  $('#svRows').addEventListener('input', (e) => {
    const r = e.target.closest('.sv-edit'); if (!r || !e.target.dataset.k) return;
    sv.layanan[Number(r.dataset.i)][e.target.dataset.k] = e.target.value; saveSv(); refresh();
  });
  $('#svRows').addEventListener('click', (e) => {
    const b = e.target.closest('[data-del]'); if (!b) return;
    sv.layanan.splice(Number(b.closest('.sv-edit').dataset.i), 1); saveSv(); fillServis(); refresh(true);
  });
  $('#svTambah').addEventListener('click', () => {
    if (sv.layanan.length >= SV_MAKS) return;
    sv.layanan.push({ nama: '', harga: '' }); saveSv(); fillServis();
    const ins = $('#svRows').querySelectorAll('.sv-edit input[data-k="nama"]'); if (ins.length) ins[ins.length - 1].focus();
  });
  $('#svFoto').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
    try { loading(true, 'Memproses gambar...'); svPhoto = await Store.compressImage(f); await Store.LaptopPhotos.put('servis', svPhoto); sv.tanpaGambar = false; saveSv(); fillServis(); refresh(true); }
    catch (x) { toast('Gagal: ' + x.message); } finally { loading(false); }
  });
  $('#svHapusFoto').addEventListener('click', async () => { svPhoto = null; sv.tanpaGambar = true; saveSv(); await Store.LaptopPhotos.put('servis', null); fillServis(); refresh(true); });
  $('#svGaya').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-g]'); if (!b) return;
    sv.gaya = b.dataset.g; saveSv(); fillServis(); refresh(true);
  });
  HS_TEKS.forEach(([sel, k]) => $(sel).addEventListener(sel === '#hsBintang' ? 'change' : 'input', () => { sv.hs[k] = sel === '#hsBintang' ? Number($(sel).value) || 5 : $(sel).value; saveSv(); refresh(); }));
  $('#hsBanding').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-b]'); if (!b) return;
    sv.hs.banding = b.dataset.b === '1'; saveSv(); fillHasil(); refresh(true);
  });
  Object.keys(HS_FOTO).forEach((N) => {
    $('#hsFoto' + N).addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
      try { loading(true, 'Memproses foto...'); hsF[N] = await Store.compressImage(f); await Store.LaptopPhotos.put(HS_FOTO[N], hsF[N]); fillHasil(); refresh(true); }
      catch (x) { toast('Gagal: ' + x.message); } finally { loading(false); }
    });
    $('#hsHapus' + N).addEventListener('click', async () => { hsF[N] = null; await Store.LaptopPhotos.put(HS_FOTO[N], null); fillHasil(); refresh(true); });
  });
  function hasilWAText() {
    const h = hsData(), tr = (v) => String(v == null ? '' : v).trim();
    const L = [`✅ *SELESAI SERVICE: ${tr(h.jenis).toUpperCase()}*`, `💻 ${tr(h.unit)}`];
    if (tr(h.keluhan)) L.push(`Keluhan: ${tr(h.keluhan)}`);
    if (sv.hs.banding !== false && tr(h.sebelum)) L.push('', `❌ Sebelum: ${tr(h.sebelum)}`);
    if (tr(h.sesudah)) L.push(sv.hs.banding !== false ? `✔️ Sesudah: ${tr(h.sesudah)}` : `\n✔️ Hasil: ${tr(h.sesudah)}`);
    if (tr(h.kutipan)) L.push('', `"${tr(h.kutipan)}"${tr(h.nama) ? ` – ${tr(h.nama)}` : ''} ${'⭐'.repeat(Math.max(1, Math.min(5, Number(h.bintang) || 5)))}`);
    const lay = svIsi().slice(0, 6);
    if (lay.length) L.push('', '🛠️ Melayani: ' + lay.map((x) => x.nama.trim()).join(', '));
    L.push('', `📞 Chat WA: ${App.TOKO.wa}`, `📱 TikTok & IG @${App.TOKO.tiktok}`);
    return L.join('\n');
  }
  $('#svBawaan').addEventListener('click', async () => { svPhoto = null; sv.tanpaGambar = false; saveSv(); await Store.LaptopPhotos.put('servis', null); fillServis(); refresh(true); });
  function servisWAText() {
    const L = [`🛠️ *${(sv.h1 || 'JASA SERVIS').toUpperCase()} ${(sv.h2 || 'LAPTOP, HP & PRINTER').toUpperCase()}* 🛠️`, ''];
    svIsi().forEach((x) => { const h = Poster.svHarga(x.harga); L.push(`• ${x.nama.trim()}${h ? ` – *${h}*` : ''}`); });
    if (String(sv.catatan || '').trim()) L.push('', sv.catatan.trim());
    L.push('', `📞 Chat WA: ${App.TOKO.wa}`, `📱 TikTok & IG @${App.TOKO.tiktok}`);
    return L.join('\n');
  }

  let gridSel = Store.LS.get('lb_grid_sel', []);
  const PM_HINT = { satuan: '1 poster untuk 1 laptop.', grid: 'Beberapa unit dalam 1 gambar katalog.', batch: 'Banyak poster satuan sekali jalan.',
    banding: '2 laptop berdampingan, A lawan B.', testi: 'Poster ulasan dari pembeli.', servis: 'Hasil servis pelanggan, atau daftar jasa & harga.' };
  function setMode(m) {
    mode = m;
    const nm = { satuan: 'Satuan', grid: 'Katalog', batch: 'Sekaligus', banding: 'Banding', testi: 'Testimoni', servis: 'Servis' }[m] || '';
    $('#pmHintTx').innerHTML = `<b>${nm}</b>: ${PM_HINT[m] || ''}`;
    Promise.resolve().then(renderHariIni);
    document.querySelectorAll('#posterMode button').forEach((b) => { b.classList.toggle('active', b.dataset.mode === m); b.setAttribute('aria-pressed', b.dataset.mode === m); });
    $('#singlePanel').hidden = m !== 'satuan';
    $('#gridPanel').hidden = m !== 'grid';
    $('#batchPanel').hidden = m !== 'batch';
    $('#bandingPanel').hidden = m !== 'banding';
    $('#testiPanel').hidden = m !== 'testi';
    $('#servisPanel').hidden = m !== 'servis';
    $('#gPostRow').hidden = m !== 'grid' || !gridSel.length;
    $('#btnSavePoster').textContent = m === 'batch' ? '⬇ Simpan Semua Poster' : '⬇ Simpan Gambar Poster';
    $('#btnSharePoster').textContent = m === 'batch' ? 'Kirim Semua ke WA' : 'Kirim ke WA';
    $('#medsosRow').hidden = m === 'batch';
    if (m === 'grid') renderGridList();
    if (m === 'batch') renderBatchList();
    if (m === 'banding') renderBandingList();
    if (m === 'testi') fillTesti();
    if (m === 'servis') fillServis();
    fillOpt();
    refresh(true);
  }
  document.querySelectorAll('#posterMode button').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
  // poster & katalog grid khusus kategori laptop
  const laptops = () => App.Stok.all().filter((x) => App.kat(x) === 'laptop');
  /** unit terjual yang lu jual sendiri (yang laku di toko bos gak dipajang sebagai penjualan lu) */
  const soldSendiri = (l) => { const ids = App.notaStokIds(); return l.filter((x) => x.status === 'terjual' && !App.lakuDiBos(x, ids)); };
  // ---------- budget konsumen: saring pilihan grid menurut rentang harga ----------
  const JT = 1e6;
  let bud = Store.LS.get('dev_grid_budget', null); // { min, max } dalam rupiah, null = semua
  let budHal = 0; // halaman 9-an saat unit di budget lebih dari 9
  // chip "< 5 jt" tidak termasuk tepat 5 juta, chip "> 7 jt" tidak termasuk tepat 7 juta
  const inBud = (x) => { if (!bud) return true; const h = Number(x.harga) || 0;
    return (bud.min == null || (bud.gt ? h > bud.min : h >= bud.min)) && (bud.max == null || (bud.lt ? h < bud.max : h <= bud.max)); };
  const jtTxt = (v) => { const j = v / JT; return (Number.isInteger(j) ? j : j.toFixed(1).replace('.', ',')) + ' JUTA'; };
  function budJudul(b) {
    if (!b) return '';
    if (b.min == null || b.min <= 0) return `LAPTOP DI BAWAH ${jtTxt(b.max)}`;
    if (b.max == null) return `LAPTOP DI ATAS ${jtTxt(b.min)}`;
    return `LAPTOP ${jtTxt(b.min).replace(' JUTA', '')}–${jtTxt(b.max)}`;
  }
  const readyStok = () => laptops().filter((x) => (x.status || 'ready') === 'ready' && inBud(x));
  // daftar pilihan grid: unit ready dulu, lalu unit terjual (bisa dipajang dengan stempel SOLD OUT)
  const gridStok = () => {
    const all = laptops();
    if (bud) return all.filter((x) => x.status !== 'terjual' && inBud(x)).sort((a, b) => Number(a.harga) - Number(b.harga));
    return all.filter((x) => x.status !== 'terjual').concat(soldSendiri(all));
  };
  async function gridItems() {
    const out = [];
    for (const id of gridSel) {
      const it = App.Stok.get(id);
      if (it) out.push(Object.assign({}, it, { photo: await App.Stok.photo(it) }));
    }
    return out;
  }
  let gT;
  async function renderGridPreview() {
    const items = await gridItems();
    $('.preview-card').classList.toggle('sample', !items.length && !gridStok().length);
    if (!items.length && !gridStok().length && (window.POSTER_SAMPLE || []).length) {
      Poster.renderGrid(preview, window.POSTER_SAMPLE.slice(0, 6).map((x, i) => Object.assign({ id: 'contoh' + i, status: 'ready' }, x)), { judul: $('#gJudul').value, rasio: $('#fRasio').value });
      return;
    }
    if (!items.length) {
      preview.classList.remove('pg'); preview.style.height = '';
      preview.innerHTML = '<div style="padding:200px 80px;text-align:center;font:600 44px Barlow,sans-serif;color:#8A9AC8">Ketuk 2–9 unit dari daftar di bawah untuk membuat katalog grid</div>';
      return;
    }
    Poster.renderGrid(preview, items, { judul: $('#gJudul').value, rasio: $('#fRasio').value });
  }
  function saveSel() {
    gridSel = gridSel.filter((id) => App.Stok.get(id));
    Store.LS.set('lb_grid_sel', gridSel);
    $('#gridCount').textContent = `${gridSel.length} dipilih`;
    $('#gridCount').style.background = gridSel.length >= 2 && gridSel.length <= 9 ? '#DDF5E5' : '#FFF1D6';
    $('#gPostRow').hidden = mode !== 'grid' || !gridSel.length; $('#gPostRow').classList.remove('nudge');
  }
  /** daftar pemilih unit berbentuk kartu (grid 2 kolom di HP, 3–4 di desktop). Ketuk kartu = pilih/batal. */
  async function renderPicker(box, list, sel, opt) {
    const simpan = opt && opt.simpan;
    const cari = document.querySelector(`.pk-cari[data-for="${box.id}"]`);
    const q = cari ? cari.value.trim().toLowerCase() : '';
    if (q) list = list.filter((it) => { const t = [it.nama, it.kondisi, it.sn, App.brandOf(it), App.spekPendek(it)].join(' ').toLowerCase(); return q.split(/\s+/).every((k) => t.includes(k)); });
    box.innerHTML = list.map((it) => {
      const n = sel.indexOf(it.id);
      const sp = App.spekPendek(it);
      return `<button type="button" class="pk ${n >= 0 ? 'on' : ''} ${it.status === 'terjual' ? 'sold' : ''} ${simpan && it.posterSimpan ? 'saved' : ''}" data-id="${it.id}" aria-pressed="${n >= 0}">
        ${n >= 0 ? `<span class="pk-no">${n + 1}</span>` : ''}
        <span class="pk-t" data-pt="${it.id}">💻</span>
        <span class="pk-nm">${esc(it.nama)}${it.kondisi ? ' ' + esc(it.kondisi) : ''}</span>
        ${sp ? `<span class="pk-sp">${esc(sp)}</span>` : ''}
        <span class="pk-pr">${App.rp(it.harga)}</span>
        <span class="pk-g">${it.garansi === 'non' ? 'Non Garansi' : `Garansi ${it.garansi === '3' ? 3 : 1} Bln`}${it.status === 'terjual' ? ' • <b>SOLD</b>' : ''}</span>
        ${simpan ? `<span class="pk-sv ${it.posterSimpan ? 'on' : ''}">${it.posterSimpan ? '💾 Disimpan ' + App.simpanLabel(it) : '⬜ Belum disimpan'}</span>` : ''}
        ${it.status === 'terjual' ? '' : `<span class="pk-ps ${it.diposting ? 'on' : ''}">${it.diposting ? '✅ Diposting ' + App.postLabel(it) : '📢 Belum diposting'}</span>`}
      </button>`;
    }).join('') || `<p class="hint">${q ? `Tidak ada unit yang cocok dengan "${esc(q)}".` : 'Belum ada stok laptop.'}</p>`;
    for (const el of box.querySelectorAll('[data-pt]')) {
      const p = await App.Stok.photo(App.Stok.get(el.dataset.pt));
      if (p) { el.style.backgroundImage = `url('${p}')`; el.textContent = ''; }
    }
  }
  function renderGridList() { saveSel(); renderOrder(); return renderPicker($('#gridList'), gridStok(), gridSel); }
  /** urutan unit di poster: geser kiri/kanan tanpa memilih ulang */
  function renderOrder() {
    const box = $('#gridOrder');
    box.hidden = gridSel.length < 2;
    box.innerHTML = gridSel.length < 2 ? '' : '<div class="go-h">Urutan di poster</div>' + gridSel.map((id, i) => {
      const it = App.Stok.get(id); if (!it) return '';
      return `<div class="go-item" data-i="${i}"><button type="button" data-m="-1" ${i ? '' : 'disabled'} aria-label="Geser ke depan">‹</button>
        <span><b>${i + 1}.</b> ${esc(it.nama)}</span>
        <button type="button" data-m="1" ${i < gridSel.length - 1 ? '' : 'disabled'} aria-label="Geser ke belakang">›</button></div>`;
    }).join('');
  }
  $('#gridOrder').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-m]'); if (!b || b.disabled) return;
    const i = +b.closest('.go-item').dataset.i, j = i + Number(b.dataset.m);
    if (j < 0 || j >= gridSel.length) return;
    [gridSel[i], gridSel[j]] = [gridSel[j], gridSel[i]];
    renderGridList(); refresh();
  });
  $('#gridList').addEventListener('click', (e) => {
    const b = e.target.closest('.pk'); if (!b) return;
    const id = b.dataset.id;
    if (gridSel.includes(id)) gridSel = gridSel.filter((x) => x !== id);
    else { if (gridSel.length >= 9) { toast('Maksimal 9 unit'); return; } gridSel.push(id); }
    renderGridList(); refresh();
  });
  $('#gAuto').addEventListener('click', () => {
    gridSel = readyStok().sort((a, b) => (b.updated || 0) - (a.updated || 0)).slice(0, 6).map((x) => x.id);
    renderGridList(); refresh(true);
  });
  const DAY = 864e5;
  /** unit laptop yang ditandai terjual dalam 7 hari terakhir (terbaru dulu) */
  const soldRecent = () => soldSendiri(laptops()).filter((x) => Date.now() - (x.terjualAt || x.updated || 0) <= 7 * DAY)
    .sort((a, b) => (b.terjualAt || b.updated || 0) - (a.terjualAt || a.updated || 0));
  const JUDUL_DEF = 'KATALOG LAPTOP READY STOK', JUDUL_SOLD = 'ALHAMDULILLAH SUDAH TERJUAL';
  $('#gSold').addEventListener('click', () => {
    const l = soldRecent();
    if (l.length < 2) { toast(l.length ? 'Baru 1 unit terjual minggu ini (grid butuh minimal 2)' : 'Belum ada unit terjual 7 hari terakhir'); return; }
    gridSel = l.slice(0, 9).map((x) => x.id);
    if (!$('#gJudul').value.trim() || $('#gJudul').value === JUDUL_DEF) $('#gJudul').value = JUDUL_SOLD;
    renderGridList(); refresh(true);
  });
  /** unit ready: yang belum pernah diposting dulu (stok terlama dulu), lalu yang paling lama tidak diposting */
  const urutBelumPost = () => readyStok().sort((a, b) => (a.diposting || 0) - (b.diposting || 0) || (a.created || 0) - (b.created || 0));
  // ---------- "Posting hari ini": 3 unit ready yang paling lama tidak diposting (tampil di mode Satuan) ----------
  const HI_KEY = 'dev_hari_ini_tutup';
  const hariStr = () => new Date().toDateString();
  function renderHariIni() {
    const box = $('#hariIni'); if (!box) return;
    const list = mode === 'satuan' && Store.LS.get(HI_KEY, '') !== hariStr()
      ? urutBelumPost().filter((x) => !x.diposting || Date.now() - x.diposting >= 3 * DAY).slice(0, 3) : [];
    box.hidden = !list.length;
    box.innerHTML = list.length ? `<div class="hi-h">📢 Posting hari ini <button type="button" class="linkbtn" data-hi="x">Tutup</button></div>
      <div class="hi-list">${list.map((it) => `<button type="button" class="hi-it" data-id="${esc(it.id)}"><b>${esc(it.nama)}</b>
        <small>${it.diposting ? 'terakhir diposting ' + App.postLabel(it) : 'belum pernah diposting'}</small></button>`).join('')}</div>` : '';
  }
  $('#hariIni').addEventListener('click', (e) => {
    if (e.target.closest('[data-hi="x"]')) { Store.LS.set(HI_KEY, hariStr()); renderHariIni(); toast('Muncul lagi besok'); return; }
    const b = e.target.closest('.hi-it'); if (!b) return;
    const it = App.Stok.get(b.dataset.id); if (!it) return;
    load(it).then(() => { toast('Unit dimuat • simpan posternya, lalu tandai sudah diposting'); window.scrollTo(0, 0); });
  });
  document.addEventListener('stokchange', () => renderHariIni());
  $('#gBelum').addEventListener('click', () => {
    const l = urutBelumPost();
    if (l.length < 2) { toast('Unit ready kurang dari 2 (grid butuh minimal 2)'); return; }
    const pick = l.slice(0, 6), nb = pick.filter((x) => !x.diposting).length;
    gridSel = pick.map((x) => x.id);
    if ($('#gJudul').value === JUDUL_SOLD) $('#gJudul').value = JUDUL_DEF;
    toast(nb === pick.length ? `${nb} unit belum pernah diposting` : nb ? `${nb} unit belum pernah diposting + ${pick.length - nb} paling lama tidak diposting` : 'Semua unit sudah pernah diposting, dipilih yang paling lama');
    renderGridList(); refresh(true);
  });
  $('#gPosted').addEventListener('click', () => {
    const n = App.tandaiPosting(gridSel, true);
    toast(n ? `${n} unit ditandai sudah diposting hari ini` : 'Belum ada unit dipilih');
  });
  $('#gClear').addEventListener('click', () => { gridSel = []; renderGridList(); refresh(true); });
  /** pilih otomatis unit ready di budget, termurah dulu, 9 per poster */
  function pilihBudget(hal) {
    const l = readyStok().sort((a, b) => Number(a.harga) - Number(b.harga));
    const nHal = Math.max(1, Math.ceil(l.length / 9));
    budHal = ((hal || 0) % nHal + nHal) % nHal;
    gridSel = l.slice(budHal * 9, budHal * 9 + 9).map((x) => x.id);
    const j = $('#gJudul').value.trim();
    if (!j || j === JUDUL_DEF || j === JUDUL_SOLD || /^LAPTOP (DI BAWAH|DI ATAS|\d)/.test(j)) $('#gJudul').value = budJudul(bud);
    if (l.length === 1) toast('Baru 1 unit di budget ini (grid butuh minimal 2)');
    else if (!l.length) toast('Belum ada unit ready di budget ini');
    renderBud(); renderGridList(); refresh(true);
  }
  function renderBud() {
    const key = !bud ? '' : bud.key || 'atur';
    document.querySelectorAll('#gBudget .chip-btn').forEach((b) => b.classList.toggle('active', b.dataset.b === key));
    $('#gBudAtur').hidden = key !== 'atur';
    if (key === 'atur' && bud) { $('#gBudMin').value = bud.min ? App.rp(bud.min) : ''; $('#gBudMax').value = bud.max ? App.rp(bud.max) : ''; }
    const n = bud ? readyStok().length : 0, nHal = Math.ceil(n / 9);
    $('#gBudInfo').hidden = !bud;
    $('#gBudTxt').textContent = !bud ? '' : `${n} unit ready di budget ini${nHal > 1 ? ` • poster ${budHal + 1} dari ${nHal}` : ''}`;
    $('#gBudNext').hidden = nHal < 2;
  }
  function setBud(b) {
    bud = b; Store.LS.set('dev_grid_budget', bud);
    if (!bud) {
      if (/^LAPTOP (DI BAWAH|DI ATAS|\d)/.test($('#gJudul').value.trim())) $('#gJudul').value = JUDUL_DEF;
      renderBud(); renderGridList(); refresh(true); return;
    }
    pilihBudget(0);
  }
  $('#gBudget').addEventListener('click', (e) => {
    const c = e.target.closest('.chip-btn'); if (!c) return;
    const k = c.dataset.b;
    if (k === 'atur') { document.querySelectorAll('#gBudget .chip-btn').forEach((b) => b.classList.toggle('active', b === c)); $('#gBudAtur').hidden = false; $('#gBudMin').focus(); return; }
    if (!k) { setBud(null); return; }
    const [a, z] = k.split('-');
    setBud({ key: k, min: Number(a) ? Number(a) * JT : null, max: z ? Number(z) * JT : null, lt: !Number(a), gt: !z });
  });
  $('#gBudGo').addEventListener('click', () => {
    const a = App.harga($('#gBudMin').value), z = App.harga($('#gBudMax').value);
    if (!a && !z) { toast('Isi harga dari / sampai dulu, mis. 3jt sampai 4,5jt'); return; }
    if (a && z && a > z) { toast('Harga "dari" lebih besar dari "sampai"'); return; }
    setBud({ key: 'atur', min: a || null, max: z || null });
  });
  $('#gBudNext').addEventListener('click', () => pilihBudget(budHal + 1));
  renderBud();
  $('#gJudul').addEventListener('input', () => refresh());
  document.addEventListener('stokchange', () => { if (mode === 'satuan') updPostMark(); if (mode === 'grid') { renderGridList(); refresh(); } if (mode === 'batch') { renderBatchList(); refresh(); } if (mode === 'banding') { renderBandingList(); refresh(); } });

  // ---------- MODE: BATCH POSTER SATUAN (maks. 10 unit per proses) ----------
  const BATCH_MAX = 10;
  let batchSel = (Store.LS.get('dev_batch_sel', []) || []).filter((id) => App.Stok.get(id));
  // saringan daftar batch: semua | belum (poster belum disimpan) | sudah
  let batchF = Store.LS.get('dev_batch_f', 'semua');
  // daftar batch tidak ikut saringan budget katalog grid: unit ready dulu, lalu yang terjual
  const batchStok = () => { const all = laptops(); return all.filter((x) => x.status !== 'terjual').concat(soldSendiri(all)); };
  const batchReady = () => laptops().filter((x) => (x.status || 'ready') === 'ready');
  function saveBatchSel() {
    batchSel = batchSel.filter((id) => App.Stok.get(id)).slice(0, BATCH_MAX);
    Store.LS.set('dev_batch_sel', batchSel);
    $('#batchCount').textContent = `${batchSel.length} dipilih`;
    $('#batchCount').classList.toggle('ok', batchSel.length > 0);
    const sel = batchSel.map((id) => App.Stok.get(id)), semua = sel.length > 0 && sel.every((x) => x.posterSimpan);
    $('#bMark').hidden = !sel.length;
    $('#bMark').textContent = semua ? '✖ Hapus tanda disimpan' : `💾 Tandai ${sel.length} dipilih sudah disimpan`;
    $('#bMark').dataset.on = semua ? '0' : '1';
  }
  function renderBatchList() {
    saveBatchSel();
    const all = batchStok(), nSudah = all.filter((x) => x.posterSimpan).length;
    const cnt = { semua: all.length, belum: all.length - nSudah, sudah: nSudah };
    document.querySelectorAll('#bPick button[data-f]').forEach((b) => {
      b.classList.toggle('on', b.dataset.f === batchF);
      b.setAttribute('aria-pressed', b.dataset.f === batchF);
      b.querySelector('b').textContent = cnt[b.dataset.f];
    });
    const list = batchF === 'semua' ? all : all.filter((x) => (batchF === 'sudah') === !!x.posterSimpan);
    if (!list.length) {
      $('#batchList').innerHTML = `<p class="hint">${batchF === 'belum' ? '🎉 Semua poster unit laptop sudah pernah disimpan.' : 'Belum ada poster yang tercatat disimpan.'}</p>`;
      return Promise.resolve();
    }
    return renderPicker($('#batchList'), list, batchSel, { simpan: true });
  }
  /** tombol Belum / Sudah disimpan: saring daftar + pilih maks. 10 unit kelompok itu.
   *  Ketuk lagi tombol yang aktif = tampilkan semua (pilihan tetap). */
  $('#bPick').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-f]'); if (!b) return;
    const f = b.dataset.f;
    if (batchF === f) { batchF = 'semua'; Store.LS.set('dev_batch_f', batchF); renderBatchList(); return; }
    batchF = f; Store.LS.set('dev_batch_f', batchF);
    const l = f === 'belum'
      // unit ready yang posternya belum pernah disimpan, stok terlama dulu
      ? batchReady().filter((x) => !x.posterSimpan).sort((a, b) => (a.created || 0) - (b.created || 0))
      // unit yang posternya sudah disimpan, ready dulu, yang paling lama disimpan dulu
      : batchStok().filter((x) => x.posterSimpan).sort((a, b) => (a.status === 'terjual') - (b.status === 'terjual') || a.posterSimpan - b.posterSimpan);
    if (l.length) batchSel = l.slice(0, BATCH_MAX).map((x) => x.id);
    renderBatchList(); refresh(true);
    const nm = f === 'belum' ? 'belum disimpan' : 'sudah disimpan';
    toast(!l.length ? (f === 'belum' ? 'Semua unit READY sudah pernah disimpan posternya' : 'Belum ada poster yang tercatat disimpan')
      : l.length > BATCH_MAX ? `${BATCH_MAX} unit ${nm} dipilih • masih ada ${l.length - BATCH_MAX} lagi` : `${l.length} unit ${nm} dipilih`);
  });
  $('#bMark').addEventListener('click', () => {
    const on = $('#bMark').dataset.on === '1';
    const n = App.tandaiSimpan(batchSel, on);
    toast(on ? `${n} unit ditandai sudah disimpan` : `Tanda disimpan dihapus dari ${n} unit`);
  });
  $('#batchList').addEventListener('click', (e) => {
    const b = e.target.closest('.pk'); if (!b) return;
    const id = b.dataset.id;
    if (batchSel.includes(id)) batchSel = batchSel.filter((x) => x !== id);
    else { if (batchSel.length >= BATCH_MAX) { toast(`Maksimal ${BATCH_MAX} unit per proses`); return; } batchSel.push(id); }
    renderBatchList(); refresh();
  });
  $('#bReady').addEventListener('click', () => {
    batchSel = batchReady().slice(0, BATCH_MAX).map((x) => x.id);
    renderBatchList(); refresh(true);
    if (!batchSel.length) toast('Belum ada unit READY');
  });
  $('#bSold').addEventListener('click', () => {
    batchSel = soldRecent().slice(0, BATCH_MAX).map((x) => x.id);
    renderBatchList(); refresh(true);
    toast(batchSel.length ? `${batchSel.length} unit terjual 7 hari terakhir dipilih (poster dengan stempel SOLD OUT)` : 'Belum ada unit terjual 7 hari terakhir');
  });
  /** caption medsos untuk tiap unit, siap disalin satu per satu (FB / IG / Marketplace) */
  function captionSheet(items) {
    items = items.filter(Boolean);
    if (!items.length) { toast('Pilih unit dulu'); return; }
    App.sheet('📝 Caption tiap unit', `<p class="hint">Salin satu per satu buat FB, IG, atau Marketplace. Boleh diedit dulu.</p>
      <div class="cap-list">${items.map((it, i) => `<div class="cap-it"><b>${i + 1}. ${esc(it.nama)}${it.kondisi ? ' ' + esc(it.kondisi) : ''}</b>
        <textarea rows="6" data-i="${i}">${esc(App.Promo.captionText(it))}</textarea>
        <button type="button" class="btn small navy" data-c="${i}">📋 Salin</button></div>`).join('')}</div>`, (root) => {
      root.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-c]'); if (!b) return;
        const ta = root.querySelector(`textarea[data-i="${b.dataset.c}"]`);
        try { await navigator.clipboard.writeText(ta.value); b.textContent = '✓ Tersalin'; } catch (err) { ta.select(); toast('Tekan lama teksnya untuk menyalin'); }
      });
    });
  }
  $('#bCaption').addEventListener('click', () => captionSheet(batchSel.map((id) => App.Stok.get(id))));
  $('#bClear').addEventListener('click', () => { batchSel = []; renderBatchList(); refresh(true); });
  /** pratinjau batch = poster satuan unit pertama yang dipilih */
  async function renderBatchPreview() {
    const it = batchSel.map((id) => App.Stok.get(id)).find(Boolean);
    $('.preview-card').classList.remove('sample');
    if (!it) {
      preview.classList.remove('pg'); preview.style.height = '';
      preview.innerHTML = '<div style="padding:200px 80px;text-align:center;font:600 44px Barlow,sans-serif;color:#8A9AC8">Ketuk unit di daftar bawah (maks. 10). Pratinjau menampilkan unit pertama.</div>';
      return;
    }
    const ph = await App.Stok.photo(it);
    pakaiTema(it); Poster.render(preview, posterStateOf(it), ph);
  }
  /** state Poster Satuan dari 1 unit stok (tanpa mengubah form Poster Satuan) */
  const posterStateOf = (it) => {
    const st = Object.assign(blank(), JSON.parse(JSON.stringify(it)));
    if (!st.specs || !st.specs.length) st.specs = JSON.parse(JSON.stringify(DEFAULT_SPECS));
    return st;
  };
  const fileSlug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'laptop';
  const batchName = (it) => `poster-${fileSlug([it.nama, it.kondisi].filter(Boolean).join(' '))}-${String(it.id).replace(/[^A-Za-z0-9]/g, '').slice(-6)}.png`;
  let batchJob = null;
  const prog = $('#batchProg');
  function batchCancel() { if (!batchJob) return false; batchJob.cancel = true; $('#batchText').textContent = 'Membatalkan...'; return true; }
  $('#batchCancel').addEventListener('click', batchCancel);
  App.onBack(batchCancel); // tombol Kembali Android = Batal
  async function runBatch(kind) {
    if (batchJob) return;
    const items = batchSel.map((id) => App.Stok.get(id)).filter((x) => x && App.kat(x) === 'laptop').slice(0, BATCH_MAX);
    if (!items.length) { toast('Pilih minimal 1 unit laptop'); return; }
    // simpan state Poster Satuan semula (dipulihkan setelah selesai / batal)
    const keepState = JSON.parse(JSON.stringify(state)), keepPhoto = photo;
    batchJob = { cancel: false };
    const out = [];
    prog.hidden = false;
    try {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      for (let i = 0; i < items.length; i++) {
        if (batchJob.cancel) break;
        const it = items[i];
        $('#batchText').textContent = `Membuat ${i + 1}/${items.length} — ${[it.nama, it.kondisi].filter(Boolean).join(' ')}`;
        await new Promise((r) => setTimeout(r, 250)); // jeda agar WebView HP tidak macet
        if (batchJob.cancel) break;
        const ph = await App.Stok.photo(it);
        pakaiTema(it); // tiap unit pakai tema khususnya sendiri
        const url = await finalize(await Poster.exportPNG(posterStateOf(it), ph, Number(F.scale.value) || 2));
        const name = batchName(it);
        if (kind === 'save') { await App.saveImage(url, name); out.push({ name, it }); }
        else out.push({ dataUrl: url, name, it });
      }
      const batal = batchJob.cancel;
      if (kind === 'share' && out.length && !batal) {
        $('#batchText').textContent = `Menyiapkan ${out.length} poster untuk dibagikan...`;
        const text = ['*LAPTOP BENGKULU* 💻✅', ''].concat(out.map((x, i) => `${i + 1}. *${x.it.nama}${x.it.kondisi ? ' ' + x.it.kondisi : ''}* – ${App.rp(x.it.harga)} (${App.garansiLabel(x.it.garansi)})${x.it.status === 'terjual' ? ' – SOLD' : ''}`))
          .concat(['', `📞 Info & order: ${App.TOKO.wa}`]).join('\n');
        await App.shareImages(out, text);
      }
      // catat unit yang posternya sudah disimpan / dikirim, supaya lain kali tidak perlu cek satu per satu
      if (out.length && (kind === 'save' || !batal)) App.tandaiSimpan(out.map((x) => x.it.id), true);
      toast(batal ? `Dibatalkan • ${out.length} poster sudah ${kind === 'save' ? 'tersimpan' : 'dibuat'}` : kind === 'save' ? `${out.length} poster tersimpan` : `${out.length} poster siap dikirim`,
        null, out.length ? { teks: 'Caption', fn: () => captionSheet(out.map((x) => App.Stok.get(x.it.id) || x.it)) } : null);
    } catch (e) { toast('Gagal membuat poster: ' + e.message); }
    finally {
      prog.hidden = true; batchJob = null;
      state = keepState; photo = keepPhoto; // pulihkan form Poster Satuan
      document.getElementById('exportStage').innerHTML = '';
      refresh(true);
    }
  }

  // ---------- MODE: BANDING 2 LAPTOP ----------
  let bandingSel = (Store.LS.get('dev_banding_sel', []) || []).filter((id) => App.Stok.get(id)).slice(0, 2);
  function saveBandingSel() {
    bandingSel = bandingSel.filter((id) => App.Stok.get(id)).slice(0, 2);
    Store.LS.set('dev_banding_sel', bandingSel);
    $('#bandingCount').textContent = `${bandingSel.length}/2 dipilih`;
    $('#bandingCount').style.background = bandingSel.length === 2 ? '#DDF5E5' : '#FFF1D6';
  }
  document.querySelectorAll('.pk-cari').forEach((inp) => inp.addEventListener('input', () => {
    const f = inp.dataset.for;
    if (f === 'gridList') renderGridList(); else if (f === 'batchList') renderBatchList(); else renderBandingList();
  }));
  function renderBandingList() { saveBandingSel(); return renderPicker($('#bandingList'), gridStok(), bandingSel); }
  async function bandingItems() {
    const out = [];
    for (const id of bandingSel) { const it = App.Stok.get(id); if (it) out.push(Object.assign({}, it, { photo: await App.Stok.photo(it) })); }
    return out;
  }
  async function renderBandingPreview() {
    $('.preview-card').classList.remove('sample');
    const items = await bandingItems();
    if (items.length < 2) {
      preview.className = 'poster'; preview.style.height = '';
      preview.innerHTML = '<div style="padding:200px 80px;text-align:center;font:600 44px Barlow,sans-serif;color:#8A9AC8">Ketuk 2 unit di daftar bawah untuk membuat poster banding A vs B</div>';
      return;
    }
    Poster.renderBanding(preview, items);
  }
  $('#bandingList').addEventListener('click', (e) => {
    const b = e.target.closest('.pk'); if (!b) return;
    const id = b.dataset.id;
    if (bandingSel.includes(id)) bandingSel = bandingSel.filter((x) => x !== id);
    else { if (bandingSel.length >= 2) bandingSel.shift(); bandingSel.push(id); }
    renderBandingList(); refresh();
  });
  $('#bdSwap').addEventListener('click', () => { bandingSel.reverse(); renderBandingList(); refresh(true); });
  $('#bdClear').addEventListener('click', () => { bandingSel = []; renderBandingList(); refresh(true); });

  // ---------- MODE: TESTIMONI ----------
  const TESTI_KEY = 'lb_testi_draft';
  let testi = Object.assign({ nama: '', kota: '', unit: '', teks: '', bintang: 5 }, Store.LS.get(TESTI_KEY, {}));
  let testiPhoto = null;
  /** unit yang dibeli (dipilih dari stok, atau namanya sama dengan isian "Unit") + fotonya, untuk poster mini di testimoni */
  async function testiUnit() {
    let it = testi.unitId ? App.Stok.get(testi.unitId) : null;
    if (!it) { const u = String(testi.unit || '').trim().toLowerCase(); it = u ? laptops().find((x) => String(x.nama || '').trim().toLowerCase() === u) || null : null; }
    return it ? Object.assign({}, it, { photo: await App.Stok.photo(it) }) : null;
  }
  // unit terjual paling atas, lalu sisanya
  const testiPilihan = () => { const all = laptops(); return soldSendiri(all).concat(all.filter((x) => x.status !== 'terjual')); };
  Store.LaptopPhotos.get('testi').then((d) => { testiPhoto = d || null; });
  const notaJual = () => (Store.LS.get('lb_nota_riwayat', []) || []).filter((n) => !n.voidedAt && n.jenis !== 'servis' && n.nama).slice(-40).reverse();
  function fillTesti() {
    $('#tNama').value = testi.nama || ''; $('#tKota').value = testi.kota || ''; $('#tUnit').value = testi.unit || '';
    $('#tTeks').value = testi.teks || ''; $('#tBintang').value = String(testi.bintang || 5);
    $('#tUnitPick').innerHTML = '<option value="">— tanpa poster unit —</option>' + testiPilihan().map((x) => `<option value="${esc(x.id)}">${x.status === 'terjual' ? '✅ ' : ''}${esc(x.nama || '-')}${x.harga ? ' • Rp ' + Number(x.harga).toLocaleString('id-ID') : ''}</option>`).join('');
    $('#tUnitPick').value = testi.unitId && App.Stok.get(testi.unitId) ? testi.unitId : '';
    $('#tNota').innerHTML = '<option value="">— pilih pembeli dari riwayat nota —</option>' + notaJual().map((n, i) => `<option value="${i}">${esc(n.nama)} • ${esc(((n.items || [])[0] || {}).nama || '-')} • ${esc(n.tanggal || '')}</option>`).join('');
    const t = $('#tThumb');
    if (testiPhoto) { t.style.backgroundImage = `url('${testiPhoto}')`; t.innerHTML = ''; } else { t.style.backgroundImage = ''; t.innerHTML = '<span>Belum ada foto</span>'; }
  }
  const saveTesti = () => Store.LS.set(TESTI_KEY, testi);
  [['#tNama', 'nama'], ['#tKota', 'kota'], ['#tUnit', 'unit'], ['#tTeks', 'teks']].forEach(([sel, k]) => $(sel).addEventListener('input', () => { testi[k] = $(sel).value; saveTesti(); refresh(); }));
  $('#tUnitPick').addEventListener('change', () => {
    testi.unitId = $('#tUnitPick').value;
    const it = testi.unitId && App.Stok.get(testi.unitId);
    if (it) { testi.unit = it.nama || ''; $('#tUnit').value = testi.unit; }
    saveTesti(); refresh(true);
  });
  $('#tUnit').addEventListener('input', () => { if (testi.unitId) { testi.unitId = ''; $('#tUnitPick').value = ''; saveTesti(); } });
  $('#tBintang').addEventListener('change', () => { testi.bintang = Number($('#tBintang').value) || 5; saveTesti(); refresh(); });
  $('#tNota').addEventListener('change', () => {
    const n = notaJual()[Number($('#tNota').value)]; if (!n) return;
    const i0 = (n.items || [])[0] || {};
    testi.nama = n.nama; testi.unit = i0.nama || ''; testi.unitId = i0.stokId && App.Stok.get(i0.stokId) ? i0.stokId : '';
    saveTesti(); fillTesti(); refresh();
  });
  $('#tFoto').addEventListener('change', async () => {
    const f = $('#tFoto').files && $('#tFoto').files[0]; $('#tFoto').value = '';
    if (!f) return;
    try { loading(true, 'Memproses foto...'); testiPhoto = await Store.compressImage(f); await Store.LaptopPhotos.put('testi', testiPhoto); fillTesti(); refresh(true); }
    catch (e) { toast('Gagal membaca foto: ' + e.message); } finally { loading(false); }
  });
  // mulai testimoni pelanggan berikutnya: form & foto dikosongkan
  $('#tBaru').addEventListener('click', async () => {
    const isi = testiPhoto || ['nama', 'kota', 'unit', 'teks'].some((k) => String(testi[k] || '').trim());
    if (isi && !confirm('Kosongkan form & foto untuk testimoni baru?')) return;
    testi = { nama: '', kota: '', unit: '', unitId: '', teks: '', bintang: 5 };
    testiPhoto = null; saveTesti(); await Store.LaptopPhotos.put('testi', null);
    $('#tNota').value = ''; fillTesti(); refresh(true); toast('Form testimoni sudah kosong');
  });
  $('#tKatalog').addEventListener('click', () => {
    if (!App.Katalog || !App.Katalog.tambahTesti) return;
    if (!String(testi.nama || '').trim() || !String(testi.teks || '').trim()) { toast('Isi nama & kata-kata pelanggan dulu'); return; }
    if (!confirm('Tampilkan testimoni ini di katalog online? Yang tampil cuma nama depan dan kota. Pastiin pembelinya udah ngizinin ya.')) return;
    const r = App.Katalog.tambahTesti(testi);
    if (!r.ok) { toast(r.msg); return; }
    const c = App.Katalog.cfg ? App.Katalog.cfg() : {};
    toast(c.auto && c.at ? 'Testimoni masuk katalog, sebentar lagi tampil' : 'Testimoni disimpan. Tekan Terbitkan di Opsi → Katalog Online biar tampil');
  });
  $('#tHapusFoto').addEventListener('click', async () => { testiPhoto = null; await Store.LaptopPhotos.put('testi', null); fillTesti(); refresh(true); });

  /** dari Riwayat Nota: isi poster testimoni dengan pembeli & unit nota itu (+ balasan pelanggan bila ada) */
  function testiDariNota(n, teks) {
    App.show('poster');
    if (mode !== 'testi') setMode('testi');
    const i0 = (n.items || [])[0] || {};
    testi.nama = n.nama || ''; testi.unit = i0.nama || ''; testi.unitId = i0.stokId && App.Stok.get(i0.stokId) ? i0.stokId : '';
    if (teks && teks.trim()) testi.teks = teks.trim();
    saveTesti(); fillTesti(); refresh(true); window.scrollTo(0, 0);
  }
  /** Dipanggil dari tab Stok: muat unit ke form poster */
  async function load(item, asNew) {
    if (mode !== 'satuan') setMode('satuan');
    state = Object.assign(blank(), JSON.parse(JSON.stringify(item)));
    state.editingId = asNew ? null : item.id;
    if (!state.specs || !state.specs.length) state.specs = JSON.parse(JSON.stringify(DEFAULT_SPECS));
    photo = await App.Stok.photo(item);
    await Store.LaptopPhotos.put('draft', photo);
    fillForm();
    App.show('poster');
    refresh(true);
  }
  // ---------- Ambil dari Stok (poster satuan) ----------
  function ambilDariStok() {
    const list = laptops().filter((x) => x.status !== 'terjual').concat(laptops().filter((x) => x.status === 'terjual'));
    if (!list.length) { toast('Stok laptop masih kosong'); return; }
    const row = (it) => {
      const sub = [App.spekPendek(it), it.status === 'terjual' ? 'TERJUAL' : App.postLabel(it) ? 'diposting ' + App.postLabel(it) : 'belum diposting'].filter(Boolean).join(' • ');
      return `<button type="button" class="pick-row${it.status === 'terjual' ? ' sold' : ''}" data-id="${esc(it.id)}"><span class="pr-ph" data-ph="${esc(it.id)}"></span>`
        + `<span class="pr-t"><b>${esc([it.nama, it.kondisi].filter(Boolean).join(' ') || '(tanpa nama)')}</b><small>${esc(sub)}</small></span>`
        + `<span class="pr-h">${esc(App.rp(it.harga))}</span></button>`;
    };
    App.sheet('Ambil dari Stok', '<div class="pick-list"></div>', (el, close) => {
      const box = el.querySelector('.pick-list'), cari = el.querySelector('#pkCari');
      const isi = () => {
        const q = cari.value.trim().toLowerCase();
        const f = !q ? list : list.filter((it) => [it.nama, it.kondisi, it.sn, App.spekPendek(it)].join(' ').toLowerCase().includes(q));
        box.innerHTML = f.length ? f.map(row).join('') : '<p class="hint">Tidak ketemu.</p>';
        // foto kecil dimuat belakangan supaya daftar langsung muncul
        f.slice(0, 40).forEach(async (it) => {
          const d = await App.Stok.photo(it); const ph = box.querySelector(`[data-ph="${CSS.escape(it.id)}"]`);
          if (d && ph) { const img = new Image(); img.alt = ''; img.src = d; ph.replaceWith(img); }
        });
      };
      cari.addEventListener('input', isi);
      box.addEventListener('click', async (e) => {
        const b = e.target.closest('.pick-row'); if (!b) return;
        const it = App.Stok.get(b.dataset.id); if (!it) return;
        if ((state.nama || '').trim() && !state.editingId && !confirm('Isi form sekarang belum disimpan ke Stok. Ganti dengan unit ini?')) return;
        close(); await load(it); toast(`"${it.nama}" dimuat ke poster`);
      });
      isi();
    }, { top: '<input id="pkCari" type="search" placeholder="Cari nama, spek, SN…" autocomplete="off">' });
  }
  $('#btnAmbilStok').addEventListener('click', ambilDariStok);

  function newItem() {
    if (mode !== 'satuan') setMode('satuan');
    state = blank(); photo = null; Store.LaptopPhotos.put('draft', null);
    fillForm(); App.show('poster'); refresh(true);
    setTimeout(() => F.nama.focus(), 200);
  }

  // ---------- mulai ----------
  (async function init() {
    photo = await Store.LaptopPhotos.get('draft');
    fillForm();
    scalePreview();
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    refresh(true);
  })();

  // "Kosongkan Semua Data Toko" di tab Opsi
  document.addEventListener('datacleared', () => {
    state = blank(); photo = null; gridSel = []; saveSel(); fillForm(); refresh(true);
    if (mode === 'grid') renderGridList();
    batchSel = []; saveBatchSel(); if (mode === 'batch') renderBatchList();
  });
  App.PosterTab = {
    /** pintasan "Poster Baru" di ikon aplikasi: form yang sudah berisi tidak langsung dihapus */
    baru() {
      App.show('poster'); if (mode !== 'satuan') setMode('satuan'); window.scrollTo(0, 0);
      if (!isBlank()) toast('Form poster masih berisi', null, { teks: 'Form Baru', fn: () => $('#btnResetPoster').click() });
    },
    load, newItem, finalize,
    get mode() { return mode; },
    get state() { return state; },
    /** unit pilihan mode aktif (untuk video / teks jualan) */
    pakaiTema, optFor, testiDariNota, captionSheet,
    selectedIds() { return mode === 'grid' ? gridSel.slice() : mode === 'batch' ? batchSel.slice() : mode === 'banding' ? bandingSel.slice() : (state.editingId ? [state.editingId] : []); },
    posterStateOf, makePNG, nudgePosted, waTextFor, posterName, cekBosDulu,
  };
})();
