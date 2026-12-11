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
    part: 'SSD, LCD, RAM, Baterai', nonText: 'UNIT SIAP PAKAI', zoom: 1, geserY: 0,
    specs: JSON.parse(JSON.stringify(DEFAULT_SPECS)),
  });

  let state = Object.assign(blank(), Store.LS.get(DRAFT_KEY, {}));
  let photo = null; // dataURL foto aktif

  const F = {
    nama: $('#fNama'), kondisi: $('#fKondisi'), warna: $('#fWarna'), deskripsi: $('#fDeskripsi'),
    harga: $('#fHarga'), garansi: $('#fGaransi'), part: $('#fPart'), nonText: $('#fNonText'),
    zoom: $('#fZoom'), geser: $('#fGeser'), foto: $('#fFoto'), scale: $('#fScale'), modal: $('#fModal'), status: $('#fStatus'), skor: $('#fSkor'),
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
  let rT;
  function refresh(immediate) {
    clearTimeout(rT);
    const run = () => {
      if (mode === 'grid') { renderGridPreview().then(scalePreview); return; }
      if (mode === 'batch') { renderBatchPreview().then(scalePreview); return; }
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
    F.nonText.value = state.nonText || 'UNIT SIAP PAKAI';
    F.zoom.value = Math.round((state.zoom || 1) * 100);
    F.geser.value = state.geserY || 0;
    $('#zoomVal').textContent = F.zoom.value + '%';
    toggleGaransiFields();
    renderSpecEditor();
    updateThumb();
    F.deskripsi.placeholder = 'kosong = otomatis: ' + (Poster.autoTagline(state) || 'kalimat dari seri + RAM/SSD');
    const chip = $('#editingChip');
    if (state.editingId && App.Stok.get(state.editingId)) { chip.hidden = false; chip.textContent = 'Mengedit stok'; }
    else { chip.hidden = true; state.editingId = null; }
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
  const updDeskHint = () => { F.deskripsi.placeholder = 'kosong = otomatis: ' + (Poster.autoTagline(state) || 'kalimat dari seri + RAM/SSD'); };
  F.nama.addEventListener('input', updDeskHint);
  bind(F.part, 'part');
  F.warna.addEventListener('change', () => { state.warnaJudul = F.warna.value; refresh(); });
  F.status.addEventListener('change', () => { state.status = F.status.value; refresh(); });
  function skorPrev() { const s = App.StokPlus && App.StokPlus.skorPerforma(Object.assign({ kategori: 'laptop' }, state)); $('#fSkorPrev').textContent = s ? `(${s.skor}/10 • ${s.cocok})` : '(prosesor belum dikenali)'; }
  F.skor.addEventListener('change', () => { state.tampilSkor = F.skor.checked; refresh(); });
  F.nonText.addEventListener('change', () => { state.nonText = F.nonText.value; refresh(); });
  F.garansi.addEventListener('change', () => { state.garansi = F.garansi.value; toggleGaransiFields(); refresh(); });
  App.bindRupiahInput(F.harga, () => { state.harga = num(F.harga.value); refresh(); });
  App.bindRupiahInput(F.modal, () => { state.hargaModal = num(F.modal.value); saveDraft(); });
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
  function updateThumb() {
    const t = $('#photoThumb');
    if (photo) { t.style.backgroundImage = `url('${photo}')`; t.innerHTML = ''; }
    else { t.style.backgroundImage = ''; t.innerHTML = '<span>Belum ada foto</span>'; }
    // catatan kecil di form (tidak di poster): foto referensi dari internet → ganti foto unit asli
    $('#fRefNote').hidden = !(photo && state.fotoReferensi);
  }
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
  $('#btnHapusFoto').addEventListener('click', async () => {
    photo = null; state.fotoReferensi = false; await Store.LaptopPhotos.put('draft', null); updateThumb(); refresh(true);
  });

  // ---------- simpan / bagikan ----------
  const posterName = () => mode === 'grid' ? `Katalog_LaptopBengkulu_${App.fileStamp()}.png` : `Poster_${App.slug(state.nama)}_${App.fileStamp()}.png`;
  async function makePNG() {
    if (mode === 'grid' && (gridSel.length < 2 || gridSel.length > 9)) throw new Error('Pilih 2 sampai 9 unit untuk katalog grid');
    loading(true, 'Membuat poster HD...');
    try {
      if (mode === 'grid') return await Poster.exportGridPNG(await gridItems(), { judul: $('#gJudul').value }, Number(F.scale.value) || 2);
      if (!String(state.nama || '').trim()) throw new Error('Isi nama laptop dulu (pratinjau saat ini hanya contoh)');
      return await Poster.exportPNG(state, photo, Number(F.scale.value) || 2);
    }
    finally { loading(false); }
  }
  function gridWAText() {
    const L = ['*KATALOG LAPTOP BENGKULU* 💻✅', ''];
    gridSel.map((id) => App.Stok.get(id)).filter(Boolean).forEach((it, i) => {
      L.push(`${i + 1}. *${it.nama}${it.kondisi ? ' ' + it.kondisi : ''}* – ${App.rp(it.harga)} (${App.garansiLabel(it.garansi)})`);
    });
    L.push('', `📞 Info & order: ${App.TOKO.wa}`, `📱 TikTok & IG @${App.TOKO.tiktok} | FB ${App.TOKO.fb}`);
    return L.join('\n');
  }
  $('#btnSavePoster').addEventListener('click', async () => {
    if (mode === 'batch') { runBatch('save'); return; }
    try { const url = await makePNG(); loading(true, 'Menyimpan...'); await App.saveImage(url, posterName()); }
    catch (e) { toast(e.message); }
    finally { loading(false); }
  });
  $('#btnSharePoster').addEventListener('click', async () => {
    if (mode === 'batch') { runBatch('share'); return; }
    try {
      const url = await makePNG();
      await App.shareImage(url, posterName(), mode === 'grid' ? gridWAText() : App.stokWAText(state));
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
      specs: state.specs.filter((s) => (s.value || '').trim() || (s.label || '').trim()),
    });
    await App.Stok.setPhoto(item, photo);
    if (photo && state.fotoReferensi) item.fotoReferensi = true; else delete item.fotoReferensi;
    const mirip = !old && !String(item.sn || '').trim() ? App.stokMirip(item, item.id) : null;
    App.Stok.upsert(item);
    Store.LaptopPhotos.gc();
    state.editingId = item.id; saveDraft();
    $('#editingChip').hidden = false; $('#editingChip').textContent = 'Mengedit stok';
    toast(old ? 'Stok diperbarui' : mirip ? `Tersimpan sebagai unit terpisah • Mirip dengan "${mirip.nama}" (spek sama, tanpa SN)` : 'Tersimpan ke Stok');
    document.dispatchEvent(new CustomEvent('stokchange'));
  });
  $('#btnResetPoster').addEventListener('click', async () => {
    state = blank(); photo = null; await Store.LaptopPhotos.put('draft', null);
    fillForm(); refresh(true); window.scrollTo(0, 0);
  });

  // ---------- MODE: satuan / grid ----------
  let mode = 'satuan';
  let gridSel = Store.LS.get('lb_grid_sel', []);
  function setMode(m) {
    mode = m;
    document.querySelectorAll('#posterMode button').forEach((b) => b.classList.toggle('active', b.dataset.mode === m));
    $('#singlePanel').hidden = m !== 'satuan';
    $('#gridPanel').hidden = m !== 'grid';
    $('#batchPanel').hidden = m !== 'batch';
    $('#btnSavePoster').textContent = m === 'batch' ? '⬇ Simpan Semua Poster' : '⬇ Simpan Gambar Poster';
    $('#btnSharePoster').textContent = m === 'batch' ? 'Kirim Semua ke WA' : 'Kirim ke WA';
    if (m === 'grid') renderGridList();
    if (m === 'batch') renderBatchList();
    refresh(true);
  }
  document.querySelectorAll('#posterMode button').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
  // poster & katalog grid khusus kategori laptop
  const laptops = () => App.Stok.all().filter((x) => App.kat(x) === 'laptop');
  const readyStok = () => laptops().filter((x) => (x.status || 'ready') === 'ready');
  // daftar pilihan grid: unit ready dulu, lalu unit terjual (bisa dipajang dengan stempel SOLD OUT)
  const gridStok = () => { const all = laptops(); return all.filter((x) => x.status !== 'terjual').concat(all.filter((x) => x.status === 'terjual')); };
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
      Poster.renderGrid(preview, window.POSTER_SAMPLE.slice(0, 6).map((x, i) => Object.assign({ id: 'contoh' + i, status: 'ready' }, x)), { judul: $('#gJudul').value });
      return;
    }
    if (!items.length) {
      preview.classList.remove('pg'); preview.style.height = '';
      preview.innerHTML = '<div style="padding:200px 80px;text-align:center;font:600 44px Barlow,sans-serif;color:#8A9AC8">Ketuk 2–9 unit dari daftar di bawah untuk membuat katalog grid</div>';
      return;
    }
    Poster.renderGrid(preview, items, { judul: $('#gJudul').value });
  }
  function saveSel() {
    gridSel = gridSel.filter((id) => App.Stok.get(id));
    Store.LS.set('lb_grid_sel', gridSel);
    $('#gridCount').textContent = `${gridSel.length} dipilih`;
    $('#gridCount').style.background = gridSel.length >= 2 && gridSel.length <= 9 ? '#DDF5E5' : '#FFF1D6';
  }
  /** daftar pemilih unit berbentuk kartu (grid 2 kolom di HP, 3–4 di desktop). Ketuk kartu = pilih/batal. */
  async function renderPicker(box, list, sel) {
    box.innerHTML = list.map((it) => {
      const n = sel.indexOf(it.id);
      const sp = App.spekPendek(it);
      return `<button type="button" class="pk ${n >= 0 ? 'on' : ''} ${it.status === 'terjual' ? 'sold' : ''}" data-id="${it.id}" aria-pressed="${n >= 0}">
        ${n >= 0 ? `<span class="pk-no">${n + 1}</span>` : ''}
        <span class="pk-t" data-pt="${it.id}">💻</span>
        <span class="pk-nm">${esc(it.nama)}${it.kondisi ? ' ' + esc(it.kondisi) : ''}</span>
        ${sp ? `<span class="pk-sp">${esc(sp)}</span>` : ''}
        <span class="pk-pr">${App.rp(it.harga)}</span>
        <span class="pk-g">${it.garansi === 'non' ? 'Non Garansi' : `Garansi ${it.garansi === '3' ? 3 : 1} Bln`}${it.status === 'terjual' ? ' • <b>SOLD</b>' : ''}</span>
      </button>`;
    }).join('') || '<p class="hint">Belum ada stok laptop.</p>';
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
  $('#gClear').addEventListener('click', () => { gridSel = []; renderGridList(); refresh(true); });
  $('#gJudul').addEventListener('input', () => refresh());
  document.addEventListener('stokchange', () => { if (mode === 'grid') { renderGridList(); refresh(); } if (mode === 'batch') { renderBatchList(); refresh(); } });

  // ---------- MODE: BATCH POSTER SATUAN (maks. 10 unit per proses) ----------
  const BATCH_MAX = 10;
  let batchSel = (Store.LS.get('dev_batch_sel', []) || []).filter((id) => App.Stok.get(id));
  function saveBatchSel() {
    batchSel = batchSel.filter((id) => App.Stok.get(id)).slice(0, BATCH_MAX);
    Store.LS.set('dev_batch_sel', batchSel);
    $('#batchCount').textContent = `${batchSel.length} dipilih`;
    $('#batchCount').style.background = batchSel.length ? '#DDF5E5' : '#FFF1D6';
  }
  function renderBatchList() { saveBatchSel(); return renderPicker($('#batchList'), gridStok(), batchSel); }
  $('#batchList').addEventListener('click', (e) => {
    const b = e.target.closest('.pk'); if (!b) return;
    const id = b.dataset.id;
    if (batchSel.includes(id)) batchSel = batchSel.filter((x) => x !== id);
    else { if (batchSel.length >= BATCH_MAX) { toast(`Maksimal ${BATCH_MAX} unit per proses`); return; } batchSel.push(id); }
    renderBatchList(); refresh();
  });
  $('#bReady').addEventListener('click', () => {
    batchSel = readyStok().slice(0, BATCH_MAX).map((x) => x.id);
    renderBatchList(); refresh(true);
    if (!batchSel.length) toast('Belum ada unit READY');
  });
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
    Poster.render(preview, posterStateOf(it), await App.Stok.photo(it));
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
        const url = await Poster.exportPNG(posterStateOf(it), await App.Stok.photo(it), Number(F.scale.value) || 2);
        const name = batchName(it);
        if (kind === 'save') { await App.saveImage(url, name); out.push({ name }); }
        else out.push({ dataUrl: url, name, it });
      }
      const batal = batchJob.cancel;
      if (kind === 'share' && out.length && !batal) {
        $('#batchText').textContent = `Menyiapkan ${out.length} poster untuk dibagikan...`;
        const text = ['*LAPTOP BENGKULU* 💻✅', ''].concat(out.map((x, i) => `${i + 1}. *${x.it.nama}${x.it.kondisi ? ' ' + x.it.kondisi : ''}* – ${App.rp(x.it.harga)} (${App.garansiLabel(x.it.garansi)})${x.it.status === 'terjual' ? ' – SOLD' : ''}`))
          .concat(['', `📞 Info & order: ${App.TOKO.wa}`]).join('\n');
        await App.shareImages(out, text);
      }
      toast(batal ? `Dibatalkan • ${out.length} poster sudah ${kind === 'save' ? 'tersimpan' : 'dibuat'}` : kind === 'save' ? `${out.length} poster tersimpan` : `${out.length} poster siap dikirim`);
    } catch (e) { toast('Gagal membuat poster: ' + e.message); }
    finally {
      prog.hidden = true; batchJob = null;
      state = keepState; photo = keepPhoto; // pulihkan form Poster Satuan
      document.getElementById('exportStage').innerHTML = '';
      refresh(true);
    }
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
  App.PosterTab = { load, newItem };
})();
