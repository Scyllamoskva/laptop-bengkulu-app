/* Tab STOK: daftar laptop seken (localStorage) + tombol Buat Poster & Kirim Info WA */
(function () {
  const { $, esc, rp, toast } = App;
  const list = $('#stokList');
  const cari = $('#stokCari');
  const filter = $('#stokFilter');

  function specSummary(it) {
    return (it.specs || []).filter((s) => (s.value || '').trim()).slice(0, 4).map((s) => s.value).join(' • ');
  }

  async function render() {
    const all = App.Stok.all();
    const q = cari.value.trim().toLowerCase();
    const f = filter.value;
    const items = all.filter((it) => {
      if (f !== 'semua' && (it.status || 'ready') !== f) return false;
      if (!q) return true;
      return (it.nama + ' ' + it.kondisi + ' ' + specSummary(it)).toLowerCase().includes(q);
    });
    const ready = all.filter((x) => (x.status || 'ready') === 'ready');
    const nilai = ready.reduce((a, x) => a + (Number(x.harga) || 0), 0);
    $('#stokSummary').innerHTML = `<b>${ready.length}</b> unit ready • nilai stok <b>${rp(nilai)}</b> • ${all.length - ready.length} terjual`;

    if (!items.length) {
      list.innerHTML = `<div class="card empty">Belum ada unit${q ? ' yang cocok' : ''}.<br>Tekan <b>+ Tambah Unit</b> untuk menambah.</div>`;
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
            <div class="pr">${rp(it.harga)} ${g} ${sold ? '<span class="badge sold">TERJUAL</span>' : ''}</div>
          </div>
        </div>
        <div class="stok-actions">
          <button class="btn red small" data-a="poster">🖼 Buat Poster</button>
          <button class="btn green small" data-a="wa">Kirim Info WA</button>
          <div class="more">
            <button class="btn ghost small" data-a="nota">Nota</button>
            <button class="btn ghost small" data-a="status">${sold ? 'Jadi Ready' : 'Terjual'}</button>
            <button class="btn ghost small" data-a="dup">Duplikat</button>
            <button class="btn danger small" data-a="del">Hapus</button>
          </div>
        </div>
      </div>`;
    }).join('');
    // muat thumbnail
    for (const el of list.querySelectorAll('[data-thumb]')) {
      const p = await Store.Photos.get(el.dataset.thumb);
      if (p) { el.style.backgroundImage = `url('${p}')`; el.textContent = ''; }
    }
  }

  list.addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const id = b.closest('[data-id]').dataset.id;
    const it = App.Stok.get(id); if (!it) return;
    switch (b.dataset.a) {
      case 'poster': App.PosterTab.load(it); break;
      case 'wa': App.openWA(App.stokWAText(it)); break;
      case 'nota': App.NotaTab.addFromStok(it); App.show('nota'); break;
      case 'status':
        it.status = it.status === 'terjual' ? 'ready' : 'terjual';
        App.Stok.upsert(it); render(); toast(it.status === 'terjual' ? 'Ditandai terjual' : 'Kembali ready'); break;
      case 'dup': {
        const copy = JSON.parse(JSON.stringify(it)); copy.id = Store.uid(); copy.status = 'ready'; delete copy.created;
        App.Stok.upsert(copy);
        const p = await Store.Photos.get(it.id); if (p) await Store.Photos.set(copy.id, p);
        render(); toast('Unit diduplikat'); break;
      }
      case 'del':
        if (confirmDel(it)) { App.Stok.remove(id); render(); toast('Unit dihapus'); }
        break;
    }
  });
  // konfirmasi tanpa dialog bawaan: tekan dua kali dalam 3 detik
  let pendingDel = null, pendingT;
  function confirmDel(it) {
    if (pendingDel === it.id) { pendingDel = null; return true; }
    pendingDel = it.id; clearTimeout(pendingT); pendingT = setTimeout(() => (pendingDel = null), 3000);
    toast('Tekan Hapus sekali lagi untuk menghapus "' + it.nama + '"');
    return false;
  }

  cari.addEventListener('input', render);
  filter.addEventListener('change', render);
  $('#btnTambahStok').addEventListener('click', () => App.PosterTab.newItem());

  // ---------- backup & pulihkan ----------
  $('#btnBackup').addEventListener('click', async () => {
    App.loading(true, 'Menyiapkan backup...');
    try {
      const photos = await Store.Photos.all(); delete photos.draft;
      const data = { app: 'laptop-bengkulu', versi: 1, waktu: new Date().toISOString(), stok: App.Stok.all(), photos,
        nota: Store.LS.get('lb_nota_riwayat', []), hargaCctv: Store.LS.get('lb_cctv_harga', null) };
      const msg = App.saveText(JSON.stringify(data), `Backup_LaptopBengkulu_${App.fileStamp()}.json`);
      if (msg === 'OK') toast('Backup tersimpan di folder Download');
    } finally { App.loading(false); }
  });
  $('#fRestore').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = '';
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (data.app !== 'laptop-bengkulu' || !Array.isArray(data.stok)) throw new Error('File bukan backup Laptop Bengkulu');
      App.Stok.save(data.stok);
      for (const [k, v] of Object.entries(data.photos || {})) await Store.Photos.set(k, v);
      if (Array.isArray(data.nota)) Store.LS.set('lb_nota_riwayat', data.nota);
      if (data.hargaCctv) Store.LS.set('lb_cctv_harga', data.hargaCctv);
      toast('Data berhasil dipulihkan'); render();
      document.dispatchEvent(new CustomEvent('stokchange'));
    } catch (err) { toast('Gagal memulihkan: ' + err.message); }
  });

  document.addEventListener('tabshow', (e) => { if (e.detail === 'stok') render(); });
  document.addEventListener('stokchange', render);
  render();
})();
