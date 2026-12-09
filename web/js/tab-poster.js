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
    zoom: $('#fZoom'), geser: $('#fGeser'), foto: $('#fFoto'), scale: $('#fScale'), modal: $('#fModal'), status: $('#fStatus'),
  };

  // ---------- pratinjau ----------
  const preview = $('#posterPreview');
  const wrap = $('#previewWrap');
  const scaler = $('#previewScaler');
  function scalePreview() {
    const w = wrap.clientWidth || 340;
    const k = w / 1080;
    scaler.style.transform = `scale(${k})`;
    wrap.style.height = Math.round(1440 * k) + 'px';
  }
  let rT;
  function refresh(immediate) {
    clearTimeout(rT);
    const run = () => {
      if (mode === 'grid') { renderGridPreview(); return; }
      // stok/form masih kosong → tampilkan contoh di layar saja (tidak disimpan ke database)
      const sample = isBlank() && (window.POSTER_SAMPLE || [])[0];
      $('.preview-card').classList.toggle('sample', !!sample);
      Poster.render(preview, sample ? Object.assign({}, state, sample, { zoom: state.zoom, geserY: state.geserY }) : state, photo); saveDraft();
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
    F.nonText.value = state.nonText || 'UNIT SIAP PAKAI';
    F.zoom.value = Math.round((state.zoom || 1) * 100);
    F.geser.value = state.geserY || 0;
    $('#zoomVal').textContent = F.zoom.value + '%';
    toggleGaransiFields();
    renderSpecEditor();
    updateThumb();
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
  bind(F.part, 'part');
  F.warna.addEventListener('change', () => { state.warnaJudul = F.warna.value; refresh(); });
  F.status.addEventListener('change', () => { state.status = F.status.value; refresh(); });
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
  }
  F.foto.addEventListener('change', async () => {
    const f = F.foto.files && F.foto.files[0];
    F.foto.value = '';
    if (!f) return;
    try {
      loading(true, 'Memproses foto...');
      photo = await Store.compressImage(f);
      await Store.LaptopPhotos.put('draft', photo);
      state.zoom = 1; state.geserY = 0; F.zoom.value = 100; F.geser.value = 0; $('#zoomVal').textContent = '100%';
      updateThumb(); refresh(true);
    } catch (e) { toast('Gagal membaca foto: ' + e.message); }
    finally { loading(false); }
  });
  $('#btnHapusFoto').addEventListener('click', async () => {
    photo = null; await Store.LaptopPhotos.put('draft', null); updateThumb(); refresh(true);
  });

  // ---------- simpan / bagikan ----------
  const posterName = () => mode === 'grid' ? `Katalog_LaptopBengkulu_${App.fileStamp()}.png` : `Poster_${App.slug(state.nama)}_${App.fileStamp()}.png`;
  async function makePNG() {
    if (mode === 'grid' && (gridSel.length < 4 || gridSel.length > 9)) throw new Error('Pilih 4 sampai 9 unit untuk katalog grid');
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
    try { const url = await makePNG(); loading(true, 'Menyimpan...'); await App.saveImage(url, posterName()); }
    catch (e) { toast(e.message); }
    finally { loading(false); }
  });
  $('#btnSharePoster').addEventListener('click', async () => {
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
      zoom: state.zoom, geserY: state.geserY,
      specs: state.specs.filter((s) => (s.value || '').trim() || (s.label || '').trim()),
    });
    await App.Stok.setPhoto(item, photo);
    App.Stok.upsert(item);
    Store.LaptopPhotos.gc();
    state.editingId = item.id; saveDraft();
    $('#editingChip').hidden = false; $('#editingChip').textContent = 'Mengedit stok';
    toast(old ? 'Stok diperbarui' : 'Tersimpan ke Stok');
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
    if (m === 'grid') renderGridList();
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
      preview.innerHTML = '<div style="padding:200px 80px;text-align:center;font:600 44px Barlow,sans-serif;color:#8A9AC8">Centang 4–9 unit dari daftar di bawah untuk membuat katalog grid</div>';
      return;
    }
    Poster.renderGrid(preview, items, { judul: $('#gJudul').value });
  }
  function saveSel() {
    gridSel = gridSel.filter((id) => App.Stok.get(id));
    Store.LS.set('lb_grid_sel', gridSel);
    $('#gridCount').textContent = `${gridSel.length} dipilih`;
    $('#gridCount').style.background = gridSel.length >= 4 && gridSel.length <= 9 ? '#DDF5E5' : '#FFF1D6';
  }
  async function renderGridList() {
    saveSel();
    const list = gridStok();
    $('#gridList').innerHTML = list.map((it) => {
      const n = gridSel.indexOf(it.id);
      return `<label class="g-pick"><input type="checkbox" data-id="${it.id}" ${n >= 0 ? 'checked' : ''}>
        <span class="t" data-gt="${it.id}">💻</span>
        <span class="i"><b>${esc(it.nama)} ${esc(it.kondisi || '')}</b>${App.rp(it.harga)} • ${App.garansiLabel(it.garansi)}${it.status === 'terjual' ? ' <span class="badge sold">SOLD OUT</span>' : ''}</span>
        ${n >= 0 ? `<span class="no">${n + 1}</span>` : ''}</label>`;
    }).join('') || '<p class="hint">Belum ada stok ready.</p>';
    for (const el of document.querySelectorAll('[data-gt]')) {
      const p = await App.Stok.photo(App.Stok.get(el.dataset.gt));
      if (p) { el.style.backgroundImage = `url('${p}')`; el.textContent = ''; }
    }
  }
  $('#gridList').addEventListener('change', (e) => {
    const id = e.target.dataset.id; if (!id) return;
    if (e.target.checked) {
      if (gridSel.length >= 9) { e.target.checked = false; toast('Maksimal 9 unit'); return; }
      gridSel.push(id);
    } else gridSel = gridSel.filter((x) => x !== id);
    renderGridList(); refresh();
  });
  $('#gAuto').addEventListener('click', () => {
    gridSel = readyStok().sort((a, b) => (b.updated || 0) - (a.updated || 0)).slice(0, 6).map((x) => x.id);
    renderGridList(); refresh(true);
  });
  $('#gClear').addEventListener('click', () => { gridSel = []; renderGridList(); refresh(true); });
  $('#gJudul').addEventListener('input', () => refresh());
  document.addEventListener('stokchange', () => { if (mode === 'grid') { renderGridList(); refresh(); } });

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
  });
  App.PosterTab = { load, newItem };
})();
