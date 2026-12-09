/* Tab STOK: stok laptop seken (localStorage) + harga modal, harga jual, margin, impor cepat */
(function () {
  const { $, esc, rp, num, toast } = App;
  const list = $('#stokList');
  const cari = $('#stokCari');
  const filter = $('#stokFilter');

  // ---------- tampilkan/sembunyikan modal (saat layar dilihat pembeli) ----------
  const HIDE_KEY = 'lb_hide_modal';
  const applyHide = () => {
    const h = Store.LS.get(HIDE_KEY, false);
    document.body.classList.toggle('hide-modal', h);
    $('#btnModalToggle').textContent = h ? '🙈 Modal Tersembunyi' : '👁 Modal Tampil';
  };
  $('#btnModalToggle').addEventListener('click', () => { Store.LS.set(HIDE_KEY, !Store.LS.get(HIDE_KEY, false)); applyHide(); });
  applyHide();

  function specSummary(it) {
    return (it.specs || []).filter((s) => (s.value || '').trim()).slice(0, 4).map((s) => s.value).join(' • ');
  }
  function marginHTML(it) {
    const modal = Number(it.hargaModal) || 0, jual = Number(it.harga) || 0;
    if (!modal) return '<div class="mg unk">Modal belum diisi • tekan Edit Harga / Spek</div>';
    const m = jual - modal;
    const pct = modal ? Math.round((m / modal) * 1000) / 10 : 0;
    return `<div class="mg ${m < 0 ? 'neg' : ''}">Modal ${rp(modal)} • Laba ${rp(m)} (${pct}%)</div>`;
  }

  async function render() {
    const all = App.Stok.all();
    const q = cari.value.trim().toLowerCase();
    const f = filter.value;
    const items = all.filter((it) => {
      if (f !== 'semua' && (it.status || 'ready') !== f) return false;
      if (!q) return true;
      return (it.nama + ' ' + (it.kondisi || '') + ' ' + (it.sn || '') + ' ' + specSummary(it)).toLowerCase().includes(q);
    });
    const ready = all.filter((x) => (x.status || 'ready') === 'ready');
    const nilai = ready.reduce((a, x) => a + (Number(x.harga) || 0), 0);
    const modal = ready.reduce((a, x) => a + (Number(x.hargaModal) || 0), 0);
    const potensi = ready.filter((x) => Number(x.hargaModal)).reduce((a, x) => a + (Number(x.harga) - Number(x.hargaModal)), 0);
    $('#stokSummary').innerHTML = `<b>${ready.length}</b> unit ready • nilai jual <b>${rp(nilai)}</b> • ${all.length - ready.length} terjual
      <div class="owner-only">Total modal ${rp(modal)} • potensi laba <b style="color:#137A3C">${rp(potensi)}</b></div>`;

    if (!items.length) {
      list.innerHTML = `<div class="card empty">Belum ada unit${q ? ' yang cocok' : ''}.<br>Tekan <b>+ Tambah Unit</b> atau gunakan Impor Cepat.</div>`;
      return;
    }
    list.innerHTML = items.map((it) => {
      const sold = it.status === 'terjual';
      const g = it.garansi === 'non' ? '<span class="badge n">Non Garansi</span>' : `<span class="badge g">Garansi ${it.garansi === '3' ? 3 : 1} Bln</span>`;
      return `<div class="card ${sold ? 'sold' : ''}" data-id="${it.id}">
        <div class="stok-item">
          <div class="sthumb" data-thumb="${it.id}">💻</div>
          <div class="info">
            <div class="nm">${esc(it.nama)} ${esc(it.kondisi || '')}</div>
            <div class="sp">${esc(specSummary(it))}</div>
            <div class="pr">${rp(it.harga)} ${g} ${sold ? '<span class="badge sold">TERJUAL (SOLD)</span>' : '<span class="badge ready">READY</span>'}</div>
            ${it.sn ? `<div class="sn">SN: ${esc(it.sn)}</div>` : ''}
            ${marginHTML(it)}
          </div>
        </div>
        <div class="stok-actions">
          <button class="btn ghost small" data-a="edit">✏ Edit Harga / Spek</button>
          <button class="btn red small" data-a="poster">🖼 Jadikan Poster</button>
          <button class="btn green small" data-a="wa" style="grid-column:1/-1">Kirim Info ke WA</button>
          <div class="more">
            <button class="btn ghost small" data-a="nota">Nota</button>
            <button class="btn ${sold ? 'ghost' : 'danger'} small" data-a="status">${sold ? '↺ READY' : 'SOLD'}</button>
            <button class="btn ghost small" data-a="dup">Duplikat</button>
            <button class="btn danger small" data-a="del">Hapus</button>
          </div>
        </div>
      </div>`;
    }).join('');
    for (const el of list.querySelectorAll('[data-thumb]')) {
      const p = await Store.Photos.get(el.dataset.thumb);
      if (p) { el.style.backgroundImage = `url('${p}')`; el.textContent = ''; }
    }
  }

  // ---------- edit harga / spek ----------
  function editSheet(it) {
    const isNew = !it;
    it = it ? JSON.parse(JSON.stringify(it)) : { id: Store.uid(), status: 'ready', nama: '', kondisi: '', deskripsi: '', garansi: '1', part: 'SSD, LCD, RAM, Baterai', harga: 0, hargaModal: 0, warnaJudul: 'navy',
      specs: [['Prosesor', ''], ['Grafis', ''], ['RAM', ''], ['Penyimpanan', ''], ['Layar', ''], ['Keyboard/OS', ''], ['Fitur & Port', '']].map(([label, value]) => ({ label, value, icon: App.iconFor(label) })) };
    const f = (n) => (Number(n) ? Number(n).toLocaleString('id-ID').replace(/,/g, '.') : '');
    App.sheet(isNew ? 'Tambah Unit Laptop' : 'Edit Harga / Spek', `
      <label>Nama / Tipe Laptop</label><input id="eNama" type="text" value="${esc(it.nama)}">
      <div class="grid2">
        <div><label>Kondisi</label><input id="eKondisi" type="text" value="${esc(it.kondisi || '')}" placeholder="(2ND)"></div>
        <div><label>Lama Garansi</label><select id="eGaransi"><option value="1">Garansi 1 Bulan</option><option value="3">Garansi 3 Bulan</option><option value="non">Non Garansi</option></select></div>
      </div>
      <div class="grid2">
        <div><label>Serial Number (SN)</label><input id="eSn" type="text" value="${esc(it.sn || '')}" placeholder="opsional" autocapitalize="characters"></div>
        <div><label>Status Unit</label><select id="eStatus"><option value="ready">READY</option><option value="terjual">TERJUAL (SOLD)</option></select></div>
      </div>
      <div class="grid2">
        <div><label>Harga Modal (Rp)</label><input id="eModal" type="text" inputmode="numeric" value="${f(it.hargaModal)}"></div>
        <div><label>Harga Jual (Rp)</label><input id="eJual" type="text" inputmode="numeric" value="${f(it.harga)}"></div>
      </div>
      <div class="hint" id="eMargin"></div>
      <label>Deskripsi Keunggulan</label><textarea id="eDesk" rows="2">${esc(it.deskripsi || '')}</textarea>
      <div class="form-head mt"><h3>Spesifikasi</h3><button type="button" class="btn small navy" id="eAddSp">+ Baris</button></div>
      <div id="eSpecs"></div>
      <div class="action-row mt"><button type="button" class="btn navy" id="eSave">💾 Simpan</button></div>
      <p class="hint">Foto unit diatur lewat tombol <b>Jadikan Poster</b> → Pilih Foto → Simpan ke Stok.</p>`,
    (root, close) => {
      root.querySelector('#eGaransi').value = it.garansi || '1';
      root.querySelector('#eStatus').value = it.status === 'terjual' ? 'terjual' : 'ready';
      const specsEl = root.querySelector('#eSpecs');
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
        mEl.innerHTML = m ? `Laba per unit: <b style="color:${j - m < 0 ? '#D90429' : '#137A3C'}">${rp(j - m)}</b> (${Math.round(((j - m) / m) * 1000) / 10}%)` : '';
      };
      App.bindRupiahInput(root.querySelector('#eModal'), upd);
      App.bindRupiahInput(root.querySelector('#eJual'), upd);
      upd();
      root.querySelector('#eSave').addEventListener('click', () => {
        const nama = root.querySelector('#eNama').value.trim();
        if (!nama) { toast('Isi nama laptop'); return; }
        Object.assign(it, {
          nama, kondisi: root.querySelector('#eKondisi').value.trim(), garansi: root.querySelector('#eGaransi').value,
          sn: root.querySelector('#eSn').value.trim(), status: root.querySelector('#eStatus').value,
          hargaModal: num(root.querySelector('#eModal').value), harga: num(root.querySelector('#eJual').value),
          deskripsi: root.querySelector('#eDesk').value.trim(),
          specs: it.specs.filter((s) => (s.value || '').trim()).map((s) => ({ label: s.label, value: s.value, icon: s.icon && ICONS.SPEC[s.icon] ? s.icon : App.iconFor(s.label, s.value) })),
        });
        App.Stok.upsert(it);
        close(); render(); toast(isNew ? 'Unit ditambahkan' : 'Perubahan disimpan');
        document.dispatchEvent(new CustomEvent('stokchange'));
      });
    });
  }

  list.addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const id = b.closest('[data-id]').dataset.id;
    const it = App.Stok.get(id); if (!it) return;
    switch (b.dataset.a) {
      case 'edit': editSheet(it); break;
      case 'poster': App.PosterTab.load(it); break;
      case 'wa': App.openWA(App.stokWAText(it)); break;
      case 'nota': App.NotaTab.addFromStok(it); App.show('nota'); break;
      case 'status':
        it.status = it.status === 'terjual' ? 'ready' : 'terjual';
        App.Stok.upsert(it); render(); toast(it.status === 'terjual' ? 'Ditandai TERJUAL (SOLD)' : 'Kembali READY');
        document.dispatchEvent(new CustomEvent('stokchange')); break;
      case 'dup': {
        const copy = JSON.parse(JSON.stringify(it)); copy.id = Store.uid(); copy.status = 'ready'; copy.sn = ''; delete copy.created;
        App.Stok.upsert(copy);
        const p = await Store.Photos.get(it.id); if (p) await Store.Photos.set(copy.id, p);
        render(); toast('Unit diduplikat'); break;
      }
      case 'del':
        if (confirmDel(it)) { App.Stok.remove(id); render(); toast('Unit dihapus'); document.dispatchEvent(new CustomEvent('stokchange')); }
        break;
    }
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

  // ---------- impor cepat ----------
  const EXAMPLE = JSON.stringify([
    { nama: 'Lenovo ThinkPad T14 Gen 3', kondisi: '(2ND)', garansi: '3 Bulan', harga_modal: 7000000, harga_jual: 8500000,
      deskripsi: 'Laptop bisnis tangguh & kencang untuk kerja profesional!',
      specs: { Prosesor: 'AMD Ryzen 7 PRO 6850U', Grafis: 'AMD Radeon 680M', RAM: '16GB LPDDR5', Penyimpanan: 'SSD 256GB NVMe', Layar: '14 Inch WUXGA', 'Keyboard/OS': 'Backlit + Windows 11 Pro', 'Fitur & Port': 'Webcam, Wi-Fi, Bluetooth, USB-C' } },
    { nama: 'Dell Latitude 7280', kondisi: '(2ND)', garansi: 'Non Garansi', harga_modal: 2700000, harga_jual: 3500000,
      specs: [{ label: 'Prosesor', value: 'Intel Core i5-7300U' }, { label: 'RAM', value: '8GB DDR4' }, { label: 'Penyimpanan', value: 'SSD 256GB' }] },
  ], null, 2);
  const box = App.importBox('stok', EXAMPLE, (arr, replace) => {
    const items = arr.map(App.normStok).filter(Boolean);
    if (!items.length) throw new Error('Tidak ada data laptop yang dikenali (butuh kolom "nama")');
    const now = Date.now();
    items.forEach((x, i) => { x.created = x.updated = now - i; });
    App.Stok.save(replace ? items : items.concat(App.Stok.all()));
    render(); document.dispatchEvent(new CustomEvent('stokchange'));
    return items.length;
  });
  $('#stokImport').innerHTML = box.html;
  box.mount($('#stokImport'));

  document.addEventListener('tabshow', (e) => { if (e.detail === 'stok') render(); });
  document.addEventListener('stokchange', render);
  document.addEventListener('datarestored', render);
  render();
})();
