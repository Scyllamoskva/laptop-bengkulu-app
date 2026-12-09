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
    { icon: 'keyboard', label: 'Keyboard', value: '' },
    { icon: 'webcam', label: 'Fitur & Port', value: '' },
  ];
  const blank = () => ({
    editingId: null, nama: '', kondisi: '', warnaJudul: 'navy', deskripsi: '', harga: 0, garansi: '1',
    part: 'SSD, LCD, RAM, Baterai', nonText: 'UNIT SIAP PAKAI', zoom: 1, geserY: 0,
    specs: JSON.parse(JSON.stringify(DEFAULT_SPECS)),
  });

  let state = Object.assign(blank(), Store.LS.get(DRAFT_KEY, {}));
  let photo = null; // dataURL foto aktif

  const F = {
    nama: $('#fNama'), kondisi: $('#fKondisi'), warna: $('#fWarna'), deskripsi: $('#fDeskripsi'),
    harga: $('#fHarga'), garansi: $('#fGaransi'), part: $('#fPart'), nonText: $('#fNonText'),
    zoom: $('#fZoom'), geser: $('#fGeser'), foto: $('#fFoto'), scale: $('#fScale'),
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
    const run = () => { Poster.render(preview, state, photo); saveDraft(); };
    if (immediate) run(); else rT = setTimeout(run, 120);
  }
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
    F.part.value = state.part || 'SSD, LCD, RAM, Baterai';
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
  F.nonText.addEventListener('change', () => { state.nonText = F.nonText.value; refresh(); });
  F.garansi.addEventListener('change', () => { state.garansi = F.garansi.value; toggleGaransiFields(); refresh(); });
  App.bindRupiahInput(F.harga, () => { state.harga = num(F.harga.value); refresh(); });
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
      await Store.Photos.set('draft', photo);
      state.zoom = 1; state.geserY = 0; F.zoom.value = 100; F.geser.value = 0; $('#zoomVal').textContent = '100%';
      updateThumb(); refresh(true);
    } catch (e) { toast('Gagal membaca foto: ' + e.message); }
    finally { loading(false); }
  });
  $('#btnHapusFoto').addEventListener('click', async () => {
    photo = null; await Store.Photos.set('draft', null); updateThumb(); refresh(true);
  });

  // ---------- simpan / bagikan ----------
  const posterName = () => `Poster_${App.slug(state.nama)}_${App.fileStamp()}.png`;
  async function makePNG() {
    loading(true, 'Membuat poster HD...');
    try { return await Poster.exportPNG(state, photo, Number(F.scale.value) || 2); }
    finally { loading(false); }
  }
  $('#btnSavePoster').addEventListener('click', async () => {
    try { const url = await makePNG(); loading(true, 'Menyimpan...'); await App.saveImage(url, posterName()); }
    catch (e) { toast('Gagal membuat gambar: ' + e.message); }
    finally { loading(false); }
  });
  $('#btnSharePoster').addEventListener('click', async () => {
    try {
      const url = await makePNG();
      await App.shareImage(url, posterName(), App.stokWAText(state));
    } catch (e) { toast('Gagal membagikan: ' + e.message); }
  });

  // ---------- stok ----------
  $('#btnSaveStok').addEventListener('click', async () => {
    if (!(state.nama || '').trim()) { toast('Isi nama laptop dulu'); F.nama.focus(); return; }
    const old = state.editingId ? App.Stok.get(state.editingId) : null;
    const item = {
      id: old ? old.id : Store.uid(), status: old ? old.status : 'ready',
      created: old ? old.created : undefined,
      nama: state.nama, kondisi: state.kondisi, warnaJudul: state.warnaJudul, deskripsi: state.deskripsi,
      harga: state.harga, garansi: state.garansi, part: state.part, nonText: state.nonText,
      zoom: state.zoom, geserY: state.geserY,
      specs: state.specs.filter((s) => (s.value || '').trim() || (s.label || '').trim()),
    };
    App.Stok.upsert(item);
    await Store.Photos.set(item.id, photo);
    state.editingId = item.id; saveDraft();
    $('#editingChip').hidden = false; $('#editingChip').textContent = 'Mengedit stok';
    toast(old ? 'Stok diperbarui' : 'Tersimpan ke Stok');
    document.dispatchEvent(new CustomEvent('stokchange'));
  });
  $('#btnResetPoster').addEventListener('click', async () => {
    state = blank(); photo = null; await Store.Photos.set('draft', null);
    fillForm(); refresh(true); window.scrollTo(0, 0);
  });

  /** Dipanggil dari tab Stok: muat unit ke form poster */
  async function load(item, asNew) {
    state = Object.assign(blank(), JSON.parse(JSON.stringify(item)));
    state.editingId = asNew ? null : item.id;
    if (!state.specs || !state.specs.length) state.specs = JSON.parse(JSON.stringify(DEFAULT_SPECS));
    photo = await Store.Photos.get(item.id);
    await Store.Photos.set('draft', photo);
    fillForm();
    App.show('poster');
    refresh(true);
  }
  function newItem() {
    state = blank(); photo = null; Store.Photos.set('draft', null);
    fillForm(); App.show('poster'); refresh(true);
    setTimeout(() => F.nama.focus(), 200);
  }

  // ---------- mulai ----------
  (async function init() {
    photo = await Store.Photos.get('draft');
    fillForm();
    scalePreview();
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    refresh(true);
  })();

  App.PosterTab = { load, newItem };
})();
