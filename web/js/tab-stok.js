/* Tab STOK: laptop seken, printer & part komputer (IndexedDB store "laptops") + modal, harga jual, qty, impor cepat */
(function () {
  const { $, esc, rp, num, toast } = App;
  const list = $('#stokList');
  const cari = $('#stokCari');
  const filter = $('#stokFilter');
  // pilihan tampilan & kategori: lokal per perangkat (dev_), tidak ikut backup / paket update
  const VIEW_KEY = 'dev_stok_view', KAT_KEY = 'dev_stok_kat', SORT_KEY = 'dev_stok_sort', GROUP_KEY = 'dev_stok_group';
  const VIEWS = ['detail', 'grid', 'list'];
  const SORTS = { baru: 'Baru ditambahkan', brand: 'Brand (A–Z)', murah: 'Harga termurah', mahal: 'Harga termahal' };
  let view = Store.LS.get(VIEW_KEY, 'detail'); if (!VIEWS.includes(view)) view = 'detail';
  let katF = Store.LS.get(KAT_KEY, '') || '';
  let sortBy = Store.LS.get(SORT_KEY, 'baru'); if (!SORTS[sortBy]) sortBy = 'baru';
  let groupBrand = !!Store.LS.get(GROUP_KEY, false);
  const IC = { laptop: '💻', printer: '🖨️', part: '🔩' };
  const satuan = (it) => (App.kat(it) === 'printer' ? 'unit' : 'pcs');

  function syncControls() {
    document.querySelectorAll('#stokKat .chip-btn').forEach((b) => b.classList.toggle('active', b.dataset.k === katF));
    document.querySelectorAll('#stokView button').forEach((b) => b.classList.toggle('active', b.dataset.v === view));
    list.classList.toggle('as-list', view === 'list');
    list.classList.toggle('as-grid', view === 'grid');
    $('#stokSort').value = sortBy;
    $('#stokGroup').checked = groupBrand;
  }
  $('#stokSort').innerHTML = Object.entries(SORTS).map(([k, l]) => `<option value="${k}">${l}</option>`).join('');
  $('#stokSort').addEventListener('change', (e) => { sortBy = e.target.value; Store.LS.set(SORT_KEY, sortBy); render(); });
  $('#stokGroup').addEventListener('change', (e) => { groupBrand = e.target.checked; Store.LS.set(GROUP_KEY, groupBrand); render(); });
  $('#stokKat').addEventListener('click', (e) => {
    const b = e.target.closest('.chip-btn'); if (!b) return;
    katF = b.dataset.k; Store.LS.set(KAT_KEY, katF); syncControls(); render();
  });
  $('#stokView').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-v]'); if (!b) return;
    view = b.dataset.v; Store.LS.set(VIEW_KEY, view); syncControls(); render();
  });

  function specSummary(it) {
    return (it.specs || []).filter((s) => (s.value || '').trim()).slice(0, 4).map((s) => s.value).join(' • ');
  }
  function marginHTML(it) {
    const modal = Number(it.hargaModal) || 0, jual = Number(it.harga) || 0;
    if (!modal) return '<div class="mg unk">Modal belum diisi • tekan Edit</div>';
    const m = jual - modal;
    const pct = modal ? Math.round((m / modal) * 1000) / 10 : 0;
    return `<div class="mg ${m < 0 ? 'neg' : ''}">Modal ${rp(modal)} • Laba ${rp(m)} (${pct}%)${App.kat(it) !== 'laptop' ? ' per ' + satuan(it) : ''}</div>`;
  }
  function stBadge(it) {
    if (App.kat(it) !== 'laptop') {
      const q = Number(it.qty) || 0;
      return `<span class="badge ${q > 0 ? 'qty' : 'sold'}">Qty ${q}${q > 0 ? '' : ' • HABIS'}</span>`;
    }
    return it.status === 'terjual' ? '<span class="badge sold">TERJUAL</span>' : '<span class="badge ready">READY</span>';
  }

  async function render() {
    const all = App.Stok.all();
    const q = cari.value.trim().toLowerCase();
    const f = filter.value;
    const items = all.filter((it) => {
      if (katF && App.kat(it) !== katF) return false;
      if (f === 'ready' && !App.tersedia(it)) return false;
      if (f === 'terjual' && App.tersedia(it)) return false;
      if (!q) return true;
      return (it.nama + ' ' + (it.kondisi || '') + ' ' + (it.sn || '') + ' ' + App.brandOf(it) + ' ' + specSummary(it)).toLowerCase().includes(q);
    });
    // ringkasan per kategori
    const per = { laptop: 0, printer: 0, part: 0 };
    let nilai = 0, modal = 0, potensi = 0;
    all.filter(App.tersedia).forEach((x) => {
      const k = App.kat(x); const qty = k === 'laptop' ? 1 : Number(x.qty) || 0;
      per[k] += qty; nilai += qty * (Number(x.harga) || 0);
      modal += qty * (Number(x.hargaModal) || 0);
      if (Number(x.hargaModal)) potensi += qty * (Number(x.harga) - Number(x.hargaModal));
    });
    $('#stokSummary').innerHTML = `💻 <b>${per.laptop}</b> laptop • 🖨️ <b>${per.printer}</b> printer • 🔩 <b>${per.part}</b> part tersedia • nilai jual <b>${rp(nilai)}</b>
      <div class="owner-only">Total modal ${rp(modal)} • potensi laba <b style="color:#137A3C">${rp(potensi)}</b></div>`;

    if (!items.length) {
      list.innerHTML = `<div class="card empty">Belum ada barang${q || katF || f !== 'semua' ? ' yang cocok' : ''}.<br>Tekan <b>+ Tambah Barang</b> atau gunakan Impor Cepat.</div>`;
      return;
    }
    sortItems(items);
    const groups = groupBrand ? groupByBrand(items) : [[null, items]];
    const head = (b, n) => (b == null ? '' : `<div class="brand-head"><span>${esc(b)}</span><small>${n}</small></div>`);
    if (view === 'list') {
      // baris ringkas: nama + 1 baris spek, harga jual, status/qty (tanpa harga modal). Ketuk baris → detail & aksi
      list.innerHTML = `<div class="card stok-rows">${groups.map(([b, g]) => head(b, g.length) + g.map(rowHTML).join('')).join('')}</div>`;
    } else if (view === 'grid') {
      list.innerHTML = `<div class="stok-grid">${groups.map(([b, g]) => head(b, g.length) + g.map(gridHTML).join('')).join('')}</div>`;
    } else {
      list.innerHTML = groups.map(([b, g]) => head(b, g.length) + g.map(detailHTML).join('')).join('');
    }
    for (const el of list.querySelectorAll('[data-thumb]')) {
      const p = await App.Stok.photo(App.Stok.get(el.dataset.thumb));
      if (p) { el.style.backgroundImage = `url('${p}')`; el.textContent = ''; }
    }
  }
  // ---------- urut & grup brand ----------
  function sortItems(items) {
    const cmpBaru = (a, b) => (b.created || 0) - (a.created || 0);
    const by = {
      baru: cmpBaru,
      brand: (a, b) => App.brandOf(a).localeCompare(App.brandOf(b), 'id') || String(a.nama).localeCompare(String(b.nama), 'id') || cmpBaru(a, b),
      murah: (a, b) => (Number(a.harga) || 0) - (Number(b.harga) || 0) || cmpBaru(a, b),
      mahal: (a, b) => (Number(b.harga) || 0) - (Number(a.harga) || 0) || cmpBaru(a, b),
    }[sortBy];
    return items.sort(by);
  }
  /** grup brand A–Z ("Lainnya" paling akhir); isi tiap grup tetap mengikuti urutan pilihan */
  function groupByBrand(items) {
    const m = new Map();
    items.forEach((it) => { const b = App.brandOf(it); if (!m.has(b)) m.set(b, []); m.get(b).push(it); });
    return [...m.entries()].sort(([a], [b]) => (a === App.BRAND_LAIN) - (b === App.BRAND_LAIN) || a.localeCompare(b, 'id'));
  }
  const spekOf = (it) => (App.kat(it) === 'part' ? '' : App.spekPendek(it));
  function rowHTML(it) {
    const sp = spekOf(it);
    return `<button type="button" class="srow ${App.tersedia(it) ? '' : 'sold'}" data-id="${it.id}">
          <span class="ic">${IC[App.kat(it)]}</span>
          <span class="nmw"><span class="nm">${esc(it.nama)}${it.kondisi ? ' ' + esc(it.kondisi) : ''}</span>${sp ? `<span class="spk">${esc(sp)}</span>` : ''}</span>
          <span class="pr">${rp(it.harga)}</span>${stBadge(it)}<span class="go">›</span></button>`;
  }
  function gridHTML(it) {
    const k = App.kat(it), sp = spekOf(it);
    return `<div class="gcard ${App.tersedia(it) ? '' : 'sold'}" data-id="${it.id}" data-open="1">
        <div class="gph" data-thumb="${it.id}">${IC[k]}</div>
        <div class="gbd">${stBadge(it)}</div>
        <div class="gnm">${k !== 'laptop' ? `<span class="kat-tag">${App.KATEGORI[k]}</span> ` : ''}${esc(it.nama)}${it.kondisi ? ' ' + esc(it.kondisi) : ''}</div>
        ${sp ? `<div class="gsp">${esc(sp)}</div>` : ''}
        <div class="gpr">${rp(it.harga)}</div>
        ${Number(it.hargaModal) ? `<div class="gmd owner-only">Modal ${rp(it.hargaModal)}</div>` : ''}
        <div class="gact">${k === 'laptop' ? '<button type="button" class="btn red small" data-a="poster">Poster</button>' : ''}<button type="button" class="btn green small" data-a="wa">WA</button></div>
      </div>`;
  }
  function detailHTML(it) {
      const k = App.kat(it);
      const sold = !App.tersedia(it);
      const g = it.garansi === 'non' ? '<span class="badge n">Non Garansi</span>' : `<span class="badge g">Garansi ${it.garansi === '3' ? 3 : 1} Bln</span>`;
      return `<div class="card ${sold ? 'sold' : ''}" data-id="${it.id}">
        <div class="stok-item">
          <div class="sthumb" data-thumb="${it.id}">${IC[k]}</div>
          <div class="info">
            <div class="nm">${k !== 'laptop' ? `<span class="kat-tag">${App.KATEGORI[k]}</span> ` : ''}${esc(it.nama)} ${esc(it.kondisi || '')}</div>
            <div class="sp">${esc(specSummary(it) || it.deskripsi || '')}</div>
            <div class="pr">${rp(it.harga)} ${g} ${stBadge(it)}</div>
            ${it.sn ? `<div class="sn">SN: ${esc(it.sn)}</div>` : ''}
            ${marginHTML(it)}
          </div>
        </div>
        <div class="stok-actions">${actionsHTML(it)}</div>
      </div>`;
  }
  function actionsHTML(it) {
    const k = App.kat(it), sold = it.status === 'terjual';
    return `<button class="btn ghost small" data-a="edit">✏ Edit</button>
      ${k === 'laptop' ? '<button class="btn red small" data-a="poster">🖼 Jadikan Poster</button>' : '<button class="btn ghost small" data-a="nota">🧾 Nota</button>'}
      <button class="btn green small" data-a="wa" style="grid-column:1/-1">Kirim Info ke WA</button>
      <div class="more">
        ${k === 'laptop' ? '<button class="btn ghost small" data-a="nota">Nota</button>' : ''}
        ${k === 'laptop' ? `<button class="btn ${sold ? 'ghost' : 'danger'} small" data-a="status">${sold ? '↺ READY' : 'SOLD'}</button>` : ''}
        <button class="btn ghost small" data-a="dup">Duplikat</button>
        <button class="btn danger small" data-a="del">Hapus</button>
      </div>`;
  }

  // ---------- detail & aksi dari mode List ----------
  function itemSheet(it) {
    const k = App.kat(it);
    App.sheet(it.nama, `
      <div class="stok-item">
        <div class="sthumb" id="isThumb">${IC[k]}</div>
        <div class="info">
          <div class="sp">${esc(specSummary(it) || it.deskripsi || '')}</div>
          <div class="pr">${rp(it.harga)} ${stBadge(it)}</div>
          ${it.sn ? `<div class="sn">SN: ${esc(it.sn)}</div>` : ''}
          ${view === 'list' ? '' : marginHTML(it)}
        </div>
      </div>
      <div class="stok-actions" data-id="${it.id}">${actionsHTML(it)}</div>`, async (root) => {
      root.querySelector('.stok-actions').addEventListener('click', (e) => { const b = e.target.closest('button[data-a]'); if (b) { App.closeSheet(); act(b.dataset.a, it.id); } });
      const p = await App.Stok.photo(it);
      if (p) { const t = root.querySelector('#isThumb'); t.style.backgroundImage = `url('${p}')`; t.textContent = ''; }
    });
  }

  // ---------- tambah / edit ----------
  const blankItem = (k) => ({ id: Store.uid(), kategori: k || 'laptop', status: 'ready', qty: 1, nama: '', kondisi: '', deskripsi: '', garansi: k === 'part' ? 'non' : '1',
    part: 'SSD, LCD, RAM, Baterai', harga: 0, hargaModal: 0, warnaJudul: 'navy',
    specs: k === 'part' ? [] : (k === 'printer' ? [['Tipe', ''], ['Fungsi', ''], ['Kondisi Head/Tinta', '']] : [['Prosesor', ''], ['Grafis', ''], ['RAM', ''], ['Penyimpanan', ''], ['Layar', ''], ['Keyboard/OS', ''], ['Fitur & Port', '']]).map(([label, value]) => ({ label, value, icon: App.iconFor(label) })) });
  function editSheet(it) {
    const isNew = !it;
    it = it ? JSON.parse(JSON.stringify(it)) : blankItem(katF || 'laptop');
    if (!it.kategori) it.kategori = 'laptop';
    const f = (n) => (Number(n) ? Number(n).toLocaleString('id-ID').replace(/,/g, '.') : '');
    App.sheet(isNew ? 'Tambah Barang' : 'Edit Barang', `
      <label>Kategori</label>
      <div class="seg" id="eKat">${Object.entries(App.KATEGORI).map(([k, l]) => `<button type="button" data-k="${k}">${IC[k]} ${l}</button>`).join('')}</div>
      <label>Nama / Tipe Barang</label><input id="eNama" type="text" value="${esc(it.nama)}">
      <label>Brand <small class="muted" id="eBrandAuto"></small></label><input id="eBrand" type="text" value="${esc(it.brand || '')}" placeholder="kosongkan = otomatis dari nama">
      <div class="grid2">
        <div><label>Kondisi</label><input id="eKondisi" type="text" value="${esc(it.kondisi || '')}" placeholder="(2ND) / Baru"></div>
        <div><label>Lama Garansi</label><select id="eGaransi"><option value="1">Garansi 1 Bulan</option><option value="3">Garansi 3 Bulan</option><option value="non">Non Garansi</option></select></div>
      </div>
      <div class="grid2">
        <div><label>Serial Number (SN)</label><input id="eSn" type="text" value="${esc(it.sn || '')}" placeholder="opsional" autocapitalize="characters"></div>
        <div class="k-laptop"><label>Status Unit</label><select id="eStatus"><option value="ready">READY</option><option value="terjual">TERJUAL (SOLD)</option></select></div>
        <div class="k-qty"><label>Stok (Qty)</label><input id="eQty" type="number" min="0" value="${Number(it.qty) || 0}"></div>
      </div>
      <div class="grid2">
        <div><label>Harga Modal (Rp)</label><input id="eModal" type="text" inputmode="numeric" value="${f(it.hargaModal)}"></div>
        <div><label>Harga Jual (Rp)</label><input id="eJual" type="text" inputmode="numeric" value="${f(it.harga)}"></div>
      </div>
      <div class="hint" id="eMargin"></div>
      <label>Deskripsi / Keterangan</label><textarea id="eDesk" rows="2">${esc(it.deskripsi || '')}</textarea>
      <div class="k-spec">
        <div class="form-head mt"><h3>Spesifikasi</h3><button type="button" class="btn small navy" id="eAddSp">+ Baris</button></div>
        <div id="eSpecs"></div>
      </div>
      <div class="k-laptop">
        <label class="mt">Foto Unit</label>
        <div class="photo-pick">
          <div class="thumb" id="ePhoto"><span>Belum ada foto</span></div>
          <div class="photo-btns">
            <button type="button" class="btn navy small" id="eCariFoto">🔎 Cari Foto Produk</button>
            <label class="btn ghost small file-btn">📷 Foto Unit Asli<input id="eFoto" type="file" accept="image/*" hidden></label>
            <button type="button" class="btn ghost small" id="eHapusFoto">Hapus Foto</button>
          </div>
        </div>
        <p class="ref-note" id="eRefNote" hidden>📌 Foto referensi dari internet. Ganti dengan foto unit asli bila sudah ada (catatan ini tidak tampil di poster).</p>
      </div>
      <div class="dup-warn" id="eDupWarn" hidden></div>
      <p class="hint k-part">Part kecil disimpan tanpa foto agar penyimpanan & paket WA tetap ringan.</p>
      <div class="action-row mt"><button type="button" class="btn navy" id="eSave">💾 Simpan</button></div>`,
    (root, close) => {
      root.querySelector('#eGaransi').value = it.garansi || '1';
      // brand otomatis
      const brandAuto = () => { root.querySelector('#eBrandAuto').textContent = `(otomatis: ${App.detectBrand(root.querySelector('#eNama').value)})`; };
      root.querySelector('#eNama').addEventListener('input', brandAuto); brandAuto();
      // foto unit (laptop): foto referensi dari internet atau foto asli dari galeri
      let photoData, photoRef = !!it.fotoReferensi, photoChanged = false;
      const thumb = root.querySelector('#ePhoto');
      const drawPhoto = () => {
        if (photoData) { thumb.style.backgroundImage = `url('${photoData}')`; thumb.innerHTML = ''; } else { thumb.style.backgroundImage = ''; thumb.innerHTML = '<span>Belum ada foto</span>'; }
        root.querySelector('#eRefNote').hidden = !(photoData && photoRef);
      };
      App.Stok.photo(it).then((p) => { if (!photoChanged) { photoData = p; drawPhoto(); } });
      root.querySelector('#eCariFoto').addEventListener('click', () => App.ImgSearch.open({
        nama: root.querySelector('#eNama').value,
        onPick: (d) => { photoData = d; photoRef = true; photoChanged = true; drawPhoto(); toast('Foto referensi dipilih • tekan Simpan'); },
      }));
      root.querySelector('#eFoto').addEventListener('change', async (e) => {
        const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
        try { App.loading(true, 'Memproses foto...'); photoData = await Store.compressImage(f); photoRef = false; photoChanged = true; drawPhoto(); }
        catch (err) { toast('Gagal membaca foto: ' + err.message); } finally { App.loading(false); }
      });
      root.querySelector('#eHapusFoto').addEventListener('click', () => { photoData = null; photoRef = false; photoChanged = true; drawPhoto(); });
      let dupConfirm = null;
      root.querySelector('#eStatus').value = it.status === 'terjual' ? 'terjual' : 'ready';
      const setKat = (k) => {
        it.kategori = k;
        root.querySelectorAll('#eKat button').forEach((b) => b.classList.toggle('active', b.dataset.k === k));
        root.querySelectorAll('.k-laptop').forEach((el) => { el.hidden = k !== 'laptop'; });
        root.querySelectorAll('.k-qty').forEach((el) => { el.hidden = k === 'laptop'; });
        root.querySelectorAll('.k-part').forEach((el) => { el.hidden = k !== 'part'; });
        root.querySelectorAll('.k-spec').forEach((el) => { el.hidden = k === 'part'; });
      };
      root.querySelector('#eKat').addEventListener('click', (e) => { const b = e.target.closest('button[data-k]'); if (b) setKat(b.dataset.k); });
      setKat(App.kat(it));
      const specsEl = root.querySelector('#eSpecs');
      it.specs = it.specs || [];
      const drawSpecs = () => {
        specsEl.innerHTML = it.specs.map((s, i) => `<div class="sp-edit" data-i="${i}"><input data-k="label" value="${esc(s.label)}" placeholder="Judul"><input data-k="value" value="${esc(s.value)}" placeholder="Isi"><button type="button">✕</button></div>`).join('');
      };
      drawSpecs();
      specsEl.addEventListener('input', (e) => { const r = e.target.closest('.sp-edit'); it.specs[+r.dataset.i][e.target.dataset.k] = e.target.value; });
      specsEl.addEventListener('click', (e) => { if (e.target.tagName !== 'BUTTON') return; it.specs.splice(+e.target.closest('.sp-edit').dataset.i, 1); drawSpecs(); });
      root.querySelector('#eAddSp').addEventListener('click', () => { if (it.specs.length < 9) { it.specs.push({ label: '', value: '' }); drawSpecs(); } });
      const mEl = root.querySelector('#eMargin');
      const upd = () => {
        const m = num(root.querySelector('#eModal').value), j = num(root.querySelector('#eJual').value);
        mEl.innerHTML = m ? `<span class="owner-only">Laba per ${it.kategori === 'laptop' ? 'unit' : satuan(it)}: <b style="color:${j - m < 0 ? '#D90429' : '#137A3C'}">${rp(j - m)}</b> (${Math.round(((j - m) / m) * 1000) / 10}%)</span>` : '';
      };
      App.bindRupiahInput(root.querySelector('#eModal'), upd);
      App.bindRupiahInput(root.querySelector('#eJual'), upd);
      upd();
      root.querySelector('#eSave').addEventListener('click', async () => {
        const nama = root.querySelector('#eNama').value.trim();
        if (!nama) { toast('Isi nama barang'); return; }
        const k = it.kategori;
        const sn = root.querySelector('#eSn').value.trim();
        // duplikat laptop: hanya bila SN sama dengan unit aktif lain (nama sama tapi spek beda BUKAN duplikat)
        const warn = root.querySelector('#eDupWarn');
        if (k === 'laptop' && sn) {
          const twin = App.stokDupSN(sn, it.id);
          if (twin && dupConfirm !== App.normKey(sn)) {
            dupConfirm = App.normKey(sn);
            warn.hidden = false; warn.className = 'dup-warn bad';
            warn.textContent = `⚠️ DUPLIKAT: SN "${sn}" sudah dipakai unit aktif "${twin.nama}${twin.kondisi ? ' ' + twin.kondisi : ''}". Periksa SN, atau tekan Simpan sekali lagi untuk tetap menyimpan.`;
            warn.scrollIntoView({ block: 'center' });
            return;
          }
        }
        Object.assign(it, {
          nama, kondisi: root.querySelector('#eKondisi').value.trim(), garansi: root.querySelector('#eGaransi').value,
          sn,
          hargaModal: num(root.querySelector('#eModal').value), harga: num(root.querySelector('#eJual').value),
          deskripsi: root.querySelector('#eDesk').value.trim(),
          specs: k === 'part' ? [] : it.specs.filter((s) => (s.value || '').trim()).map((s) => ({ label: s.label, value: s.value, icon: s.icon && ICONS.SPEC[s.icon] ? s.icon : App.iconFor(s.label, s.value) })),
        });
        if (k === 'laptop') { it.status = root.querySelector('#eStatus').value; delete it.qty; }
        else { it.qty = Math.max(0, parseInt(root.querySelector('#eQty').value, 10) || 0); delete it.status; }
        const brand = root.querySelector('#eBrand').value.trim();
        if (brand) it.brand = brand; else delete it.brand;
        if (k === 'part') { delete it.photoId; delete it.photoHash; delete it.fotoReferensi; } // part kecil tanpa foto
        else if (k === 'laptop' && photoChanged) {
          await App.Stok.setPhoto(it, photoData || null);
          if (photoData && photoRef) it.fotoReferensi = true; else delete it.fotoReferensi;
        }
        const mirip = k === 'laptop' && !sn ? App.stokMirip(it, it.id) : null;
        App.Stok.upsert(it);
        if (k === 'part' || photoChanged) Store.LaptopPhotos.gc();
        close(); render();
        toast(mirip ? `Disimpan sebagai unit terpisah • Mirip dengan "${mirip.nama}" (spek sama, tanpa SN)` : isNew ? 'Barang ditambahkan' : 'Perubahan disimpan');
        document.dispatchEvent(new CustomEvent('stokchange'));
      });
    });
  }

  async function act(a, id) {
    const it = App.Stok.get(id); if (!it) return;
    switch (a) {
      case 'edit': editSheet(it); break;
      case 'poster': if (App.kat(it) === 'laptop') App.PosterTab.load(it); break;
      case 'wa': App.openWA(App.stokWAText(it)); break;
      case 'nota': App.NotaTab.addFromStok(it); App.show('nota'); break;
      case 'status':
        it.status = it.status === 'terjual' ? 'ready' : 'terjual';
        App.Stok.upsert(it); render(); toast(it.status === 'terjual' ? 'Ditandai TERJUAL (SOLD)' : 'Kembali READY');
        document.dispatchEvent(new CustomEvent('stokchange')); break;
      case 'dup': {
        // foto memakai key yang sama (hash isi foto), jadi tidak disalin ulang
        const copy = JSON.parse(JSON.stringify(it)); copy.id = Store.uid(); copy.sn = ''; delete copy.created;
        if (App.kat(copy) === 'laptop') copy.status = 'ready';
        App.Stok.upsert(copy);
        render(); toast('Barang diduplikat'); break;
      }
      case 'del':
        if (confirmDel(it)) { App.Stok.remove(id); render(); toast('Dipindah ke Tempat Sampah • bisa dipulihkan 30 hari (tab Opsi)'); document.dispatchEvent(new CustomEvent('stokchange')); }
        break;
    }
  }
  list.addEventListener('click', (e) => {
    const row = e.target.closest('.srow');
    if (row) { const it = App.Stok.get(row.dataset.id); if (it) itemSheet(it); return; }
    const b = e.target.closest('button[data-a]');
    if (b) { act(b.dataset.a, b.closest('[data-id]').dataset.id); return; }
    // mode Grid: ketuk kartu → aksi lengkap (Edit, Nota, SOLD, Hapus)
    const card = e.target.closest('[data-open]');
    if (card) { const it = App.Stok.get(card.dataset.id); if (it) itemSheet(it); }
  });
  let pendingDel = null, pendingT;
  function confirmDel(it) {
    if (pendingDel === it.id) { pendingDel = null; return true; }
    pendingDel = it.id; clearTimeout(pendingT); pendingT = setTimeout(() => (pendingDel = null), 3000);
    toast('Tekan Hapus sekali lagi untuk menghapus "' + it.nama + '"');
    return false;
  }

  cari.addEventListener('input', render);
  filter.addEventListener('change', render);
  $('#btnTambahStok').addEventListener('click', () => editSheet(null));

  // ---------- impor cepat (selalu lewat pratinjau) ----------
  const EXAMPLE = JSON.stringify([
    { kategori: 'laptop', nama: 'Lenovo ThinkPad T14 Gen 3', kondisi: '(2ND)', garansi: '3 Bulan', harga_modal: 7000000, harga_jual: 8500000,
      deskripsi: 'Laptop bisnis tangguh & kencang untuk kerja profesional!',
      specs: { Prosesor: 'AMD Ryzen 7 PRO 6850U', RAM: '16GB LPDDR5', Penyimpanan: 'SSD 256GB NVMe', Layar: '14 Inch WUXGA' } },
    { kategori: 'printer', nama: 'Epson L3210', kondisi: 'Baru', qty: 2, modal: 2100000, hargaJual: 2450000 },
    { kategori: 'part', nama: 'RAM DDR4 8GB SODIMM', qty: 5, hargaModal: 180000, harga_jual: 250000 },
  ], null, 2);
  const box = App.importBox('stok', EXAMPLE, (arr, replace) => {
    const items = arr.map(App.normStok).filter(Boolean);
    if (!items.length) throw new Error('Tidak ada barang yang dikenali (butuh kolom "nama")');
    const now = Date.now();
    items.forEach((x, i) => { x.created = now - i; });
    App.Stok.save(items, replace);
    render(); document.dispatchEvent(new CustomEvent('stokchange'));
    return items.length;
  });
  $('#stokImport').innerHTML = box.html;
  box.mount($('#stokImport'));

  document.addEventListener('tabshow', (e) => { if (e.detail === 'stok') render(); });
  document.addEventListener('stokchange', render);
  document.addEventListener('datarestored', render);
  document.addEventListener('syncapplied', render);
  syncControls();
  render();
})();
