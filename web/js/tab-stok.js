/* Tab STOK: laptop seken, printer & part komputer (IndexedDB store "laptops") + modal, harga jual, qty, impor cepat */
(function () {
  const { $, esc, rp, num, toast } = App;
  const list = $('#stokList');
  const cari = $('#stokCari');
  const filter = $('#stokFilter');
  // pilihan tampilan & kategori: lokal per perangkat (dev_), tidak ikut backup / paket update
  const VIEW_KEY = 'dev_stok_view', KAT_KEY = 'dev_stok_kat', SORT_KEY = 'dev_stok_sort', GROUP_KEY = 'dev_stok_group';
  const VIEWS = ['detail', 'grid', 'list'];
  const SORTS = { baru: 'Baru ditambahkan', masuk: 'Tanggal masuk (terbaru)', lama: 'Paling lama di stok', brand: 'Brand (A–Z)', murah: 'Harga termurah', mahal: 'Harga termahal' };
  const SORT_PENDEK = { baru: 'Terbaru', masuk: 'Tgl masuk', lama: 'Terlama', brand: 'Brand', murah: 'Termurah', mahal: 'Termahal' };
  const DAY = 864e5;
  const ARSIP_HARI = 14; // unit laptop terjual lebih dari 14 hari pindah ke "Arsip Terjual"
  const SF_KEY = 'dev_stok_f';
  let view = Store.LS.get(VIEW_KEY, 'detail'); if (!VIEWS.includes(view)) view = 'detail';
  let katF = Store.LS.get(KAT_KEY, '') || '';
  let sortBy = Store.LS.get(SORT_KEY, 'baru'); if (!SORTS[sortBy]) sortBy = 'baru';
  let groupBrand = !!Store.LS.get(GROUP_KEY, false);
  // ikon kategori (SVG garis, ikut warna teks); dipanggil saat render, setelah svgI siap
  const icK = (k) => svgI('k_' + k);
  const satuan = (it) => (App.kat(it) === 'printer' ? 'unit' : 'pcs');

  // ---------- filter cepat (tombol) — select #stokFilter tetap jadi penyimpan nilai ----------
  const FILTER_KEY = 'dev_stok_filter';
  const LAMA_HARI = 30; // unit Ready lebih dari 30 hari diberi label umur
  const FCHIPS = [['ready', 'Ready'], ['belumpost', 'Belum diposting'], ['bos', '🏪 Toko bos'], ['cekbos', 'Perlu dicek'], ['lama', '⏳ Lama belum laku'], ['sepi', '👀 Sepi chat'], ['dipesan', '📌 Dipesan (DP)'], ['terjual', 'Terjual'], ['arsip', 'Arsip'], ['semua', 'Semua']];
  if (![...filter.options].some((o) => o.value === 'dipesan')) filter.insertAdjacentHTML('beforeend', '<option value="dipesan">Dipesan (DP)</option>');
  if (![...filter.options].some((o) => o.value === 'lama')) filter.insertAdjacentHTML('beforeend', `<option value="lama">Ready lebih dari ${LAMA_HARI} hari</option>`);
  if (![...filter.options].some((o) => o.value === 'sepi')) filter.insertAdjacentHTML('beforeend', '<option value="sepi">Sering dilihat di katalog, belum ada yang chat</option>');
  { const f0 = Store.LS.get(FILTER_KEY, 'ready'); if (FCHIPS.some(([k]) => k === f0)) filter.value = f0; }
  $('#stokFChips').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-f]'); if (!b) return;
    filter.value = b.dataset.f; Store.LS.set(FILTER_KEY, filter.value); render();
    b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
  /** umur unit di stok (hari sejak tanggal masuk) */
  const umurHari = (it) => Math.floor((Date.now() - new Date(tglMasukOf(it) + 'T00:00:00').getTime()) / DAY);
  const isLama = (it) => App.tersedia(it) && umurHari(it) >= LAMA_HARI;
  function umurTag(it) {
    if (!isLama(it)) return '';
    return `<span class="umur" title="Masuk ${tglPendek(tglMasukOf(it))}">⏳ ${umurHari(it)} hari di stok</span>`;
  }
  /** unit sering dibuka di katalog online tapi belum ada yang klik WA (14 hari terakhir) */
  const sepiOf = (it) => (App.Katalog && App.Katalog.sepi ? App.Katalog.sepi(it) : null);
  function sepiTag(it) {
    const s = sepiOf(it); if (!s) return '';
    return `<span class="sepi" title="14 hari terakhir di katalog online. Coba cek harga atau fotonya">👀 ${s.v}x dilihat, belum ada yang chat</span>`;
  }
  function cocokFilter(it, f, q) {
    const arsip = isArsip(it);
    if (f === 'ready' && !App.tersedia(it)) return false;
    if (f === 'belumpost' && (App.kat(it) !== 'laptop' || !App.tersedia(it) || it.diposting)) return false;
    if (f === 'terjual' && (App.tersedia(it) || arsip)) return false;
    if (f === 'arsip' && !arsip) return false;
    if (f === 'bos' && !(App.StokBos.diBos(it) && App.tersedia(it))) return false;
    if (f === 'cekbos' && !App.StokBos.perluCek(it)) return false;
    if (f === 'lama' && !isLama(it)) return false;
    if (f === 'sepi' && !sepiOf(it)) return false;
    if (f === 'dipesan' && !(App.tersedia(it) && it.dipesanAt)) return false;
    if (f === 'semua' && arsip && !q) return false; // arsip tetap ikut bila sedang mencari (mis. SN lama)
    return true;
  }
  function renderFChips(all) {
    const pool = all.filter((it) => !katF || App.kat(it) === katF);
    $('#stokFChips').innerHTML = FCHIPS.map(([k, l]) => {
      const n = pool.filter((it) => cocokFilter(it, k, '')).length;
      if (!n && !['ready', 'semua', filter.value].includes(k)) return '';
      return `<button type="button" class="chip-btn${filter.value === k ? ' active' : ''}${k === 'cekbos' ? ' warn' : ''}" data-f="${k}" role="tab" aria-selected="${filter.value === k}">${l} <small>${n}</small></button>`;
    }).join('');
  }

  function syncControls() {
    document.querySelectorAll('#stokKat .chip-btn').forEach((b) => b.classList.toggle('active', b.dataset.k === katF));
    document.querySelectorAll('#stokView button').forEach((b) => b.classList.toggle('active', b.dataset.v === view));
    list.classList.toggle('as-list', view === 'list');
    list.classList.toggle('as-grid', view === 'grid');
    $('#stokSort').value = sortBy;
    $('#stokSortLbl').textContent = SORT_PENDEK[sortBy] || 'Urutkan';
    $('#stokGroup').checked = groupBrand;
  }
  $('#stokSort').innerHTML = Object.entries(SORTS).map(([k, l]) => `<option value="${k}">${l}</option>`).join('');
  $('#stokSort').addEventListener('change', (e) => { sortBy = e.target.value; Store.LS.set(SORT_KEY, sortBy); $('#stokSortLbl').textContent = SORT_PENDEK[sortBy] || 'Urutkan'; render(); });
  $('#stokGroup').addEventListener('change', (e) => { groupBrand = e.target.checked; Store.LS.set(GROUP_KEY, groupBrand); render(); });
  $('#stokKat').addEventListener('click', (e) => {
    const b = e.target.closest('.chip-btn'); if (!b) return;
    katF = b.dataset.k; Store.LS.set(KAT_KEY, katF); syncControls(); render();
  });
  $('#stokView').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-v]'); if (!b) return;
    // satu tombol: ketuk tombol yang tampil untuk ganti ke tampilan berikutnya
    view = b.dataset.v === view ? VIEWS[(VIEWS.indexOf(view) + 1) % VIEWS.length] : b.dataset.v; Store.LS.set(VIEW_KEY, view); syncControls(); render();
  });

  function specSummary(it) {
    return (it.specs || []).filter((s) => (s.value || '').trim()).slice(0, 4).map((s) => s.value).join(' • ');
  }

  // ---------- tanggal masuk, arsip terjual ----------
  const ymd = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  /** tanggal masuk stok (boleh diisi mundur); data lama memakai tanggal dibuat */
  const tglMasukOf = (it) => it.tglMasuk || ymd(it.created || Date.now());
  // ---------- hasil cek unit (tampil di katalog online sebagai "Hasil cek toko") ----------
  const CEK_UNIT = [['bat', 'Baterai'], ['layar', 'Layar'], ['kb', 'Keyboard'], ['tp', 'Touchpad'], ['port', 'Port & USB'], ['cam', 'Kamera'], ['spk', 'Speaker'], ['wifi', 'WiFi & Bluetooth'], ['cas', 'Charger']];
  App.CEK_UNIT = CEK_UNIT;
  const cekRingkas = (c) => { const h = (c && c.h) || {}; const ok = CEK_UNIT.filter(([k]) => h[k] === 'ok').length, ct = CEK_UNIT.filter(([k]) => h[k] === 'cat').length; return ok || ct ? `${ok} normal${ct ? `, ${ct} catatan` : ''}` : ''; };
  function cekHTML(it) {
    const c = it.cek || {}, h = c.h || {};
    return `<details class="hc k-laptop"${it.cek ? ' open' : ''}>
        <summary>✅ Hasil Cek Unit <small class="muted">tampil di katalog</small><span class="hc-sum" id="hcSum">${esc(cekRingkas(c))}</span></summary>
        <p class="hint">Isi kalau unitnya udah lu cek sendiri. Unit yang masih di toko bos, cek dulu sebelum diisi. Yang dibiarin "–" gak ditampilin.</p>
        <div class="hc-list">${CEK_UNIT.map(([k, l]) => `<div class="hc-it" data-k="${k}" data-v="${esc(h[k] || '')}"><span>${esc(l)}</span><div class="hc-seg"><button type="button" data-v="">–</button><button type="button" data-v="ok">Normal</button><button type="button" data-v="cat">Ada catatan</button></div></div>`).join('')}</div>
        <div class="grid2">
          <div><label>Kesehatan baterai (%)</label><input id="hcBat" type="number" inputmode="numeric" min="1" max="100" placeholder="85" value="${esc(c.bat || '')}"></div>
          <div class="hc-semua"><button type="button" class="btn small ghost" id="hcSemua">Semua normal</button></div>
        </div>
        <label>Catatan cek <small class="muted">opsional, tampil di katalog</small></label>
        <input id="hcCat" type="text" maxlength="200" placeholder="Misal: lecet halus di cover, baterai tahan ±3 jam" value="${esc(c.catatan || '')}">
      </details>`;
  }
  function cekPasang(root) {
    const sum = root.querySelector('#hcSum');
    const tandai = (it) => it.querySelectorAll('.hc-seg button').forEach((b) => b.classList.toggle('on', b.dataset.v === it.dataset.v));
    const ringkas = () => { const h = {}; root.querySelectorAll('.hc-it').forEach((x) => { if (x.dataset.v) h[x.dataset.k] = x.dataset.v; }); sum.textContent = cekRingkas({ h }); };
    root.querySelectorAll('.hc-it').forEach(tandai);
    root.querySelector('.hc-list').addEventListener('click', (e) => {
      const b = e.target.closest('.hc-seg button'); if (!b) return;
      const it = b.closest('.hc-it'); it.dataset.v = b.dataset.v; tandai(it); ringkas();
    });
    root.querySelector('#hcSemua').addEventListener('click', () => { root.querySelectorAll('.hc-it').forEach((x) => { if (!x.dataset.v) { x.dataset.v = 'ok'; tandai(x); } }); ringkas(); });
  }
  /** baca form → it.cek (dihapus kalau kosong); tanggal cek ikut berubah kalau isinya berubah */
  function cekSimpan(root, it) {
    const h = {}; root.querySelectorAll('.hc-it').forEach((x) => { if (x.dataset.v === 'ok' || x.dataset.v === 'cat') h[x.dataset.k] = x.dataset.v; });
    const bat = Math.min(100, Math.max(0, Math.round(num(root.querySelector('#hcBat').value)))), catatan = root.querySelector('#hcCat').value.trim().slice(0, 200);
    if (!Object.keys(h).length && !bat && !catatan) { delete it.cek; return; }
    const baru = { h, bat: bat || 0, catatan }, lama = it.cek || {};
    const sama = JSON.stringify(baru) === JSON.stringify({ h: lama.h || {}, bat: lama.bat || 0, catatan: lama.catatan || '' });
    it.cek = Object.assign(baru, { at: sama && lama.at ? lama.at : ymd(Date.now()) });
  }
  const tglPendek = (v) => { const d = typeof v === 'number' ? new Date(v) : new Date(String(v) + (String(v).length === 10 ? 'T00:00:00' : '')); return isNaN(d) ? '-' : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }); };
  const isArsip = (it) => App.kat(it) === 'laptop' && it.status === 'terjual' && Date.now() - (it.terjualAt || it.updated || it.created || 0) > ARSIP_HARI * DAY;
  let lastItems = [];

  // ---------- filter lanjutan: rentang harga, spek, favorit (per perangkat) ----------
  const SF_OPT = {
    ram: [['4', '≤4 GB'], ['8', '8 GB'], ['16', '16 GB'], ['32', '32 GB+']],
    cpu: [['i3', 'i3'], ['i5', 'i5'], ['i7', 'i7'], ['i9', 'i9'], ['r3', 'Ryzen 3'], ['r5', 'Ryzen 5'], ['r7', 'Ryzen 7+'], ['low', 'Celeron/Pentium/Athlon']],
    disk: [['ssd', 'SSD'], ['hdd', 'HDD'], ['512', '≥512 GB']],
    layar: [['s', '≤13"'], ['m', '14"'], ['l', '15"+']],
  };
  const sfBlank = () => ({ min: null, max: null, ram: [], cpu: [], disk: [], layar: [], fav: false });
  let sf = Object.assign(sfBlank(), Store.LS.get(SF_KEY, {}) || {});
  const saveSf = () => Store.LS.set(SF_KEY, sf);
  const ramGB = (it) => { const m = /(\d+)\s*GB/i.exec(App.specVal(it, 'ram')); return m ? +m[1] : 0; };
  function cpuTags(it) {
    const s = (App.specVal(it, 'prosesor') + ' ' + it.nama).toLowerCase(); const out = [];
    [['i3', /\bi3\b|core\s*3\b/], ['i5', /\bi5\b|core\s*(ultra\s*)?5\b/], ['i7', /\bi7\b|core\s*(ultra\s*)?7\b/], ['i9', /\bi9\b|core\s*(ultra\s*)?9\b/],
      ['r3', /ryzen\s*3\b/], ['r5', /ryzen\s*5\b/], ['r7', /ryzen\s*(7|9)\b/], ['low', /celeron|pentium|athlon|atom|\bn\d{3,4}\b/]].forEach(([k, re]) => { if (re.test(s)) out.push(k); });
    return out;
  }
  function diskTags(it) {
    const s = App.specVal(it, 'penyimpanan').toLowerCase(); const out = [];
    if (/ssd|nvme|m\.2|emmc/.test(s)) out.push('ssd');
    if (/hdd|hard\s*dis|harddisk/.test(s)) out.push('hdd');
    let mx = 0; s.replace(/(\d+)\s*(gb|tb)/g, (_, n, u) => { mx = Math.max(mx, +n * (u === 'tb' ? 1024 : 1)); return _; });
    if (mx >= 512) out.push('512');
    return out;
  }
  function layarTag(it) {
    const m = /(\d{2}(?:[.,]\d)?)\s*(?:inch|inci|in\b|"|”|'')/i.exec(App.specVal(it, 'layar') + ' ' + it.nama);
    if (!m) return '';
    const v = parseFloat(m[1].replace(',', '.'));
    return v < 14 ? 's' : v < 15 ? 'm' : 'l';
  }
  const advCount = () => (sf.min != null || sf.max != null ? 1 : 0) + ['ram', 'cpu', 'disk', 'layar'].reduce((n, k) => n + (sf[k].length ? 1 : 0), 0) + (sf.fav ? 1 : 0);
  function passAdv(it) {
    const h = Number(it.harga) || 0;
    if (sf.min != null && h < sf.min) return false;
    if (sf.max != null && h > sf.max) return false;
    if (sf.fav && !it.favorit) return false;
    const specOn = sf.ram.length || sf.cpu.length || sf.disk.length || sf.layar.length;
    if (!specOn) return true;
    if (App.kat(it) !== 'laptop') return false;
    if (sf.ram.length) { const g = ramGB(it); const k = g >= 32 ? '32' : g >= 16 ? '16' : g >= 8 ? '8' : g ? '4' : ''; if (!sf.ram.includes(k)) return false; }
    if (sf.cpu.length && !cpuTags(it).some((k) => sf.cpu.includes(k))) return false;
    if (sf.disk.length) { const d = diskTags(it); if (!sf.disk.every((k) => d.includes(k))) return false; }
    if (sf.layar.length && !sf.layar.includes(layarTag(it))) return false;
    return true;
  }
  const STEP = 100000;
  function priceBounds() {
    const hs = App.Stok.all().map((x) => Number(x.harga) || 0).filter((x) => x > 0);
    if (!hs.length) return [0, 10000000];
    return [Math.floor(Math.min(...hs) / STEP) * STEP, Math.ceil(Math.max(...hs) / STEP) * STEP];
  }
  function renderAdv() {
    const [lo, hi] = priceBounds();
    const mn = $('#sfMin'), mx = $('#sfMax');
    [mn, mx].forEach((el) => { el.min = lo; el.max = hi; el.step = STEP; });
    mn.value = sf.min != null ? Math.max(lo, sf.min) : lo;
    mx.value = sf.max != null ? Math.min(hi, sf.max) : hi;
    $('#sfPriceLbl').textContent = sf.min == null && sf.max == null ? 'semua' : `${rp(sf.min != null ? sf.min : lo)} – ${rp(sf.max != null ? sf.max : hi)}`;
    document.querySelectorAll('#stokAdv .chips[data-f]').forEach((box) => {
      const f = box.dataset.f;
      box.innerHTML = SF_OPT[f].map(([k, l]) => `<button type="button" class="chip-btn ${sf[f].includes(k) ? 'active' : ''}" data-k="${k}">${l}</button>`).join('');
    });
    $('#sfFav').checked = !!sf.fav;
    const n = advCount();
    $('#sfCount').hidden = !n; $('#sfCount').textContent = n;
    $('#stokFilterBtn').classList.toggle('on', !!n);
  }
  function onRange() {
    const [lo, hi] = priceBounds();
    let a = Number($('#sfMin').value), b = Number($('#sfMax').value);
    if (a > b) [a, b] = [b, a];
    sf.min = a > lo ? a : null; sf.max = b < hi ? b : null;
    saveSf(); renderAdv(); render();
  }
  const adv = $('#stokAdv');
  $('#stokFilterBtn').addEventListener('click', () => { adv.open = !adv.open; });
  adv.addEventListener('toggle', () => { $('#stokFilterBtn').setAttribute('aria-expanded', adv.open); $('#stokFilterBtn').classList.toggle('buka', adv.open); });
  $('#sfMin').addEventListener('input', onRange);
  $('#sfMax').addEventListener('input', onRange);
  $('#stokAdv').addEventListener('click', (e) => {
    const b = e.target.closest('.chips[data-f] .chip-btn'); if (!b) return;
    const f = b.closest('[data-f]').dataset.f, k = b.dataset.k;
    sf[f] = sf[f].includes(k) ? sf[f].filter((x) => x !== k) : sf[f].concat(k);
    saveSf(); renderAdv(); render();
  });
  $('#sfFav').addEventListener('change', (e) => { sf.fav = e.target.checked; saveSf(); renderAdv(); render(); });
  $('#sfReset').addEventListener('click', () => { sf = sfBlank(); saveSf(); renderAdv(); render(); });

  // ---------- mode pilih: edit massal & kirim beberapa unit dalam 1 pesan WA ----------
  let sumBuka = false; // ringkasan nilai stok dibuka?
  let selMode = false;
  const selIds = new Set();
  function setSelMode(on) {
    selMode = on; if (!on) selIds.clear();
    $('#stokPilih').classList.toggle('active', on);
    $('#stokPilih').querySelector('span').textContent = on ? 'Selesai' : 'Pilih';
    render();
  }
  function renderBulk() {
    [...selIds].forEach((id) => { if (!App.Stok.get(id)) selIds.delete(id); });
    $('#bulkBar').hidden = !selMode;
    document.body.classList.toggle('bulk-on', selMode);
    $('#bulkN').textContent = `${selIds.size} dipilih`;
    $('#bulkWA').disabled = $('#bulkEdit').disabled = !selIds.size;
  }
  function toggleSel(id) { if (selIds.has(id)) selIds.delete(id); else selIds.add(id); render(); }
  $('#stokPilih').addEventListener('click', () => setSelMode(!selMode));
  $('#bulkX').addEventListener('click', () => setSelMode(false));
  $('#bulkAll').addEventListener('click', () => {
    const all = lastItems.every((x) => selIds.has(x.id));
    lastItems.forEach((x) => (all ? selIds.delete(x.id) : selIds.add(x.id)));
    render();
  });
  App.onBack(() => { if (!selMode || App.currentTab !== 'stok' || document.querySelector('.sheet-wrap')) return false; setSelMode(false); return true; });
  const selItems = () => [...selIds].map((id) => App.Stok.get(id)).filter(Boolean);

  /** satu pesan WA berisi beberapa unit (tanpa harga modal) */
  function multiWAText(items) {
    const L = ['*LAPTOP BENGKULU* ✅', `_${items.length} unit pilihan untuk Anda:_`, ''];
    items.forEach((it, i) => {
      const k = App.kat(it), sp = k === 'part' ? '' : App.spekPendek(it);
      L.push(`*${i + 1}. ${(it.nama || '').toUpperCase()}${it.kondisi ? ' ' + it.kondisi.toUpperCase() : ''}*`);
      if (sp) L.push(`   ${sp}`);
      const g = k === 'laptop' ? (it.garansi === 'non' ? 'Non Garansi (lulus QC)' : App.garansiLabel(it.garansi)) : (it.garansi && it.garansi !== 'non' ? App.garansiLabel(it.garansi) : '');
      L.push(`   💰 *${rp(it.harga)}*${g ? ' • ' + g : ''}${k !== 'laptop' ? ` • stok ${Number(it.qty) || 0}` : ''}${App.tersedia(it) ? '' : ' • _SOLD_'}`);
      L.push('');
    });
    L.push(`📞 Hubungi/WA: ${App.TOKO.wa} (Fast Respon)`, `📱 TikTok & IG: @${App.TOKO.tiktok} | FB: ${App.TOKO.fb}`);
    return L.join('\n');
  }
  $('#bulkWA').addEventListener('click', async () => {
    const items = selItems(); if (!items.length) return;
    if (!(await App.StokBos.pastikan(items.map((x) => x.id)))) return;
    sortItems(items);
    App.openWA(multiWAText(items));
  });

  $('#bulkEdit').addEventListener('click', () => {
    const items = selItems(); if (!items.length) return;
    const nLaptop = items.filter((x) => App.kat(x) === 'laptop').length;
    App.sheet(`Ubah ${items.length} Barang Sekaligus`, `
      <p class="hint">Kolom yang dibiarkan "Tidak diubah" tetap seperti semula. Harga modal tidak disentuh.</p>
      <label>Harga Jual</label>
      <div class="grid2">
        <select id="bmMode"><option value="">Tidak diubah</option><option value="plus">Naikkan Rp</option><option value="minus">Turunkan Rp</option><option value="pplus">Naikkan %</option><option value="pminus">Turunkan %</option><option value="set">Jadikan Rp</option></select>
        <input id="bmVal" type="text" inputmode="numeric" placeholder="nilai">
      </div>
      <p class="hint" id="bmPrev"></p>
      <div class="grid2">
        <div><label>Garansi</label><select id="bmGar"><option value="">Tidak diubah</option><option value="1">Garansi 1 Bulan</option><option value="3">Garansi 3 Bulan</option><option value="non">Non Garansi</option></select></div>
        <div><label>Status${nLaptop < items.length ? ' (laptop saja)' : ''}</label><select id="bmSt" ${nLaptop ? '' : 'disabled'}><option value="">Tidak diubah</option><option value="ready">READY</option><option value="dipesan">DIPESAN (DP)</option><option value="terjual">TERJUAL (SOLD)</option></select></div>
      </div>
      <div class="grid2">
        <div><label>Brand</label><input id="bmBrand" type="text" placeholder="kosong = tidak diubah"></div>
        <div><label>Favorit</label><select id="bmFav"><option value="">Tidak diubah</option><option value="1">⭐ Tandai favorit</option><option value="0">Hapus favorit</option></select></div>
      </div>
      <div class="grid2">
        <div><label>Lokasi Stok</label><select id="bmLok"><option value="">Tidak diubah</option><option value="bos">🏪 Toko Bos</option><option value="sendiri">Stok Sendiri</option></select></div>
        <div><label>&nbsp;</label><label class="check"><input type="checkbox" id="bmCek"> Udah dicek masih ada hari ini</label></div>
      </div>
      <div class="action-row mt">
        <button type="button" class="btn navy" id="bmGo">💾 Terapkan ke ${items.length} barang</button>
        <button type="button" class="btn danger pos-no" id="bmDel">Hapus ${items.length} barang</button>
      </div>`, (root, close) => {
      const q = (s) => root.querySelector(s);
      App.bindRupiahInput(q('#bmVal'), () => prev());
      const newPrice = (h) => {
        const m = q('#bmMode').value, v = num(q('#bmVal').value);
        if (!m || (!v && m !== 'set')) return h;
        let r = h;
        if (m === 'plus') r = h + v; else if (m === 'minus') r = h - v; else if (m === 'set') r = v;
        else if (m === 'pplus') r = Math.round((h * (1 + v / 100)) / 1000) * 1000;
        else if (m === 'pminus') r = Math.round((h * (1 - v / 100)) / 1000) * 1000;
        return Math.max(0, r);
      };
      const prev = () => {
        const it = items[0];
        q('#bmPrev').textContent = q('#bmMode').value ? `Contoh: ${it.nama} ${rp(it.harga)} → ${rp(newPrice(Number(it.harga) || 0))}${/^p/.test(q('#bmMode').value) ? ' (dibulatkan ke ribuan)' : ''}` : '';
      };
      q('#bmMode').addEventListener('change', prev);
      q('#bmGo').addEventListener('click', () => {
        const gar = q('#bmGar').value, st = q('#bmSt').value, brand = q('#bmBrand').value.trim(), fav = q('#bmFav').value;
        const lok = q('#bmLok').value, cek = q('#bmCek').checked, now = Date.now();
        let n = 0;
        items.forEach((it0) => {
          const it = App.Stok.get(it0.id); if (!it) return;
          const before = JSON.stringify(it);
          it.harga = newPrice(Number(it.harga) || 0);
          if (gar) it.garansi = gar;
          if (st && App.kat(it) === 'laptop') { it.status = st === 'terjual' ? 'terjual' : 'ready'; if (st === 'dipesan') { if (!it.dipesanAt) it.dipesanAt = now; } else delete it.dipesanAt; }
          if (brand) it.brand = brand;
          if (fav === '1') it.favorit = true; else if (fav === '0') delete it.favorit;
          if (lok === 'bos') it.lokasi = 'bos'; else if (lok === 'sendiri') { delete it.lokasi; delete it.cekAt; }
          if (cek && App.StokBos.diBos(it)) it.cekAt = now;
          if (JSON.stringify(it) !== before) { App.Stok.upsert(it); n++; }
        });
        close(); setSelMode(false);
        document.dispatchEvent(new CustomEvent('stokchange'));
        toast(n ? `${n} barang diperbarui` : 'Tidak ada yang berubah');
      });
      q('#bmDel').addEventListener('click', () => {
        items.forEach((it) => App.Stok.remove(it.id));
        close(); setSelMode(false);
        document.dispatchEvent(new CustomEvent('stokchange'));
        const ids = items.map((it) => it.id);
        toast(`${ids.length} barang dipindah ke Tempat Sampah`, () => {
          let n = 0; ids.forEach((id) => { const x = Store.Laptops.get(id); if (x && x.deletedAt) { delete x.deletedAt; delete x.purgedAt; App.Stok.upsert(x); n++; } });
          document.dispatchEvent(new CustomEvent('stokchange')); toast(`${n} barang dikembalikan`);
        });
      });
    });
  });

  // ---------- scan SN dari foto (barcode → AI Gemini/Groq) ----------
  function pickSN(codes) {
    const c = codes.map((x) => String(x).trim()).filter((x) => x && !/^https?:/i.test(x));
    const sn = c.filter((x) => /^[A-Z0-9-]{5,30}$/i.test(x)).sort((a, b) => b.length - a.length);
    return sn[0] || c[0] || '';
  }
  async function scanSN(file) {
    App.loading(true, 'Membaca SN / barcode...');
    try {
      if ('BarcodeDetector' in window) {
        try {
          const bmp = await createImageBitmap(file);
          const codes = await new window.BarcodeDetector().detect(bmp);
          const sn = pickSN(codes.map((x) => x.rawValue));
          if (sn) return sn;
        } catch (e) { /* lanjut ke AI */ }
      }
      if (!App.AIKeys.any()) { toast('Barcode tidak terbaca. Isi API Key Gemini/Groq di tab Opsi agar SN bisa dibaca dari foto stiker'); return ''; }
      const r = await App.readPhotoAI('sn', file);
      const first = (r.list || []).find((x) => x && x.sn);
      return first ? String(first.sn).trim() : '';
    } catch (e) { toast('SN tidak terbaca: ' + e.message); return ''; }
    finally { App.loading(false); }
  }
  $('#stokScan').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
    const sn = await scanSN(f); if (!sn) { toast('SN tidak ditemukan di foto'); return; }
    cari.value = sn; if (filter.value === 'ready' || filter.value === 'belumpost') filter.value = 'semua';
    render();
    toast(lastItems.length ? `SN ${sn}: ${lastItems.length} barang cocok` : `SN ${sn} belum ada di stok`);
  });

  // ---------- cari dengan suara ----------
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const voiceOK = !!((App.isApp && window.AndroidBridge.startVoice) || SR);
  $('#stokMic').hidden = !voiceOK;
  const voiceWait = new Map();
  window.__lbVoice = (id, text, err) => { const cb = voiceWait.get(id); voiceWait.delete(id); if (cb) cb({ text, err }); };
  function listen() {
    if (App.isApp && window.AndroidBridge.startVoice) {
      return new Promise((res) => { const id = Store.uid(); voiceWait.set(id, res); window.AndroidBridge.startVoice(id); });
    }
    return new Promise((res) => {
      const r = new SR(); r.lang = 'id-ID'; r.interimResults = false; r.maxAlternatives = 1;
      let done = false;
      r.onresult = (e) => { done = true; res({ text: e.results[0][0].transcript, err: '' }); };
      r.onerror = (e) => { if (!done) { done = true; res({ text: '', err: e.error || 'gagal' }); } };
      r.onend = () => { if (!done) res({ text: '', err: 'batal' }); };
      r.start();
      toast('🎤 Silakan bicara...');
    });
  }
  $('#stokMic').addEventListener('click', async () => {
    const { text, err } = await listen();
    if (!text) { if (err && err !== 'batal') toast('Suara tidak terbaca: ' + err); return; }
    cari.value = text.replace(/[.?!]$/, ''); render();
  });

  function marginHTML(it) {
    const modal = Number(it.hargaModal) || 0, jual = Number(it.harga) || 0;
    if (!modal) return '<div class="mg unk">Modal belum diisi • tekan Edit</div>';
    const m = jual - modal;
    const pct = modal ? Math.round((m / modal) * 1000) / 10 : 0;
    return `<div class="mg ${m < 0 ? 'neg' : ''}">Modal ${rp(modal)} • Laba ${rp(m)} (${pct}%)${App.kat(it) !== 'laptop' ? ' per ' + satuan(it) : ''}${it.hargaMin ? ` • Nego min ${rp(it.hargaMin)}` : ''}${it.sumber && it.sumber.nama ? ` • dari ${esc(it.sumber.nama)}` : ''}</div>`;
  }
  /** keterangan diposting untuk laptop ready ('' untuk barang lain / terjual) */
  function postTag(it) {
    if (App.kat(it) !== 'laptop' || !App.tersedia(it)) return '';
    return it.diposting ? `<span class="pst on">✅ Diposting ${App.postLabel(it)}</span>` : '<span class="pst">📢 Belum diposting</span>';
  }
  function stBadge(it) {
    if (App.kat(it) !== 'laptop') {
      const q = Number(it.qty) || 0;
      return `<span class="badge ${q > 0 ? 'qty' : 'sold'}">Qty ${q}${q > 0 ? '' : ' • HABIS'}</span>`;
    }
    if (it.status === 'terjual') return '<span class="badge sold">TERJUAL</span>';
    return it.dipesanAt ? `<span class="badge dp" title="Dipesan ${tglPendek(it.dipesanAt)}">DIPESAN</span>` : '<span class="badge ready">READY</span>';
  }

  async function render() {
    const all = App.Stok.all();
    const q = cari.value.trim().toLowerCase();
    const f = filter.value;
    const items = all.filter((it) => {
      if (katF && App.kat(it) !== katF) return false;
      if (!cocokFilter(it, f, q)) return false;
      if (!passAdv(it)) return false;
      if (!q) return true;
      return (it.nama + ' ' + (it.kondisi || '') + ' ' + (it.sn || '') + ' ' + App.brandOf(it) + ' ' + specSummary(it)).toLowerCase().includes(q);
    });
    lastItems = items;
    // ringkasan per kategori
    const per = { laptop: 0, printer: 0, part: 0 };
    let nilai = 0, modal = 0, potensi = 0;
    all.filter(App.tersedia).forEach((x) => {
      const k = App.kat(x); const qty = k === 'laptop' ? 1 : Number(x.qty) || 0;
      per[k] += qty; nilai += qty * (Number(x.harga) || 0);
      modal += qty * (Number(x.hargaModal) || 0);
      if (Number(x.hargaModal)) potensi += qty * (Number(x.harga) - Number(x.hargaModal));
    });
    const nArsip = all.filter(isArsip).length;
    const nCek = all.filter(App.StokBos.perluCek).length;
    App.navBadge('stok', nCek, nCek ? `${nCek} unit di toko bos perlu dicek` : '');
    renderFChips(all);
    const notes = [nCek ? `🏪 ${nCek} di toko bos perlu dicek` : '', nArsip ? `${nArsip} di arsip terjual` : '', advCount() ? `${items.length} cocok filter` : ''].filter(Boolean).join(' • ');
    const nUnit = per.laptop + per.printer + per.part;
    const rinci = [['laptop', 'Laptop'], ['printer', 'Printer'], ['part', 'Part']].filter(([k]) => per[k]).map(([k, l]) => `${per[k]} ${l}`).join(' • ') || 'belum ada';
    // ringkas 1 baris; ketuk untuk lihat total modal & rincian
    $('#stokSummary').innerHTML = `<details class="sum-mini"${sumBuka ? ' open' : ''}>
        <summary><span class="sm-l"><small>Nilai jual ${nUnit} stok tersedia</small><b>${rp(nilai)}</b></span>
          <span class="sm-r owner-only"><small>Potensi laba</small><b class="up">${svgI('trend')}${rp(potensi)}</b></span>
          <svg class="i chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></summary>
        <div class="sm-det"><span>${rinci}</span><span class="owner-only">Total modal <b>${rp(modal)}</b></span></div>
      </details>${notes ? `<div class="sum-note">${notes}</div>` : ''}`;
    $('#stokSummary details').addEventListener('toggle', (e) => { sumBuka = e.target.open; });
    // kategori: tampilkan jumlah; sembunyikan yang kosong, dan seluruh baris bila hanya 1 kategori yang ada
    const perAll = { laptop: 0, printer: 0, part: 0 };
    all.forEach((x) => { perAll[App.kat(x)]++; });
    const adaKat = Object.keys(perAll).filter((k) => perAll[k]);
    document.querySelectorAll('#stokKat .chip-btn').forEach((b) => {
      const k = b.dataset.k;
      b.hidden = !!k && !perAll[k] && katF !== k;
      const l = b.dataset.l || (b.dataset.l = b.textContent.trim());
      b.innerHTML = k ? `${l} <small>${perAll[k]}</small>` : l;
    });
    $('#stokKat').hidden = adaKat.length <= 1 && !katF;

    if (!items.length) {
      const cocok = q || katF || f !== 'semua' || advCount();
      list.innerHTML = `<div class="card empty">Belum ada barang${cocok ? ' yang cocok' : ''}.
        <div class="empty-act">${advCount() ? '<button type="button" class="btn ghost small" data-e="reset">Reset Filter</button>'
          : `<button type="button" class="btn navy small" data-e="tambah">＋ Tambah Barang</button><button type="button" class="btn ghost small" data-e="impor">Impor dari foto / teks</button>`}</div></div>`;
      renderBulk();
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
    list.classList.toggle('sel-mode', selMode);
    renderBulk();
    for (const el of list.querySelectorAll('[data-thumb]')) {
      const p = await App.Stok.photo(App.Stok.get(el.dataset.thumb));
      if (p) { el.style.backgroundImage = `url('${p}')`; el.textContent = ''; el.classList.add('has-ph'); }
    }
  }
  // ---------- urut & grup brand ----------
  function sortItems(items) {
    const cmpBaru = (a, b) => (b.created || 0) - (a.created || 0);
    const masuk = (x) => tglMasukOf(x);
    const by = {
      baru: cmpBaru,
      masuk: (a, b) => masuk(b).localeCompare(masuk(a)) || cmpBaru(a, b),
      lama: (a, b) => masuk(a).localeCompare(masuk(b)) || cmpBaru(b, a),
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
    return `<button type="button" class="srow ${App.tersedia(it) ? '' : 'sold'} ${selIds.has(it.id) ? 'picked' : ''}" data-id="${it.id}">
          <span class="ic k-${App.kat(it)}">${selMode ? (selIds.has(it.id) ? '☑' : '☐') : icK(App.kat(it))}</span>${it.favorit ? '<span class="fav-mini">⭐</span>' : ''}
          <span class="nmw"><span class="nm">${esc(it.nama)}${it.kondisi ? ' ' + esc(it.kondisi) : ''}</span>${sp ? `<span class="spk">${esc(sp)}</span>` : ''}${postTag(it)}${App.StokBos.tag(it)}${umurTag(it)}${sepiTag(it)}</span>
          <span class="prw"><span class="pr">${rp(it.harga)}</span>${stBadge(it)}</span><span class="go">${svgI('chev')}</span></button>`;
  }
  function gridHTML(it) {
    const k = App.kat(it), sp = spekOf(it);
    return `<div class="gcard ${App.tersedia(it) ? '' : 'sold'} ${selIds.has(it.id) ? 'picked' : ''}" data-id="${it.id}" data-open="1">
        ${selMode ? `<span class="sel-mark">${selIds.has(it.id) ? '☑' : '☐'}</span>` : `<button type="button" class="fav-btn ${it.favorit ? 'on' : ''}" data-a="fav" aria-label="Favorit">${it.favorit ? '★' : '☆'}</button>`}
        <div class="gph k-${k}" data-thumb="${it.id}">${icK(k)}</div>
        <div class="gbd">${stBadge(it)}</div>
        <div class="gnm">${k !== 'laptop' ? `<span class="kat-tag">${App.KATEGORI[k]}</span> ` : ''}${esc(it.nama)}${it.kondisi ? ' ' + esc(it.kondisi) : ''}</div>
        ${sp ? `<div class="gsp">${esc(sp)}</div>` : ''}
        <div class="gpr">${rp(it.harga)}</div>
        ${postTag(it)}${App.StokBos.tag(it)}${umurTag(it)}${sepiTag(it)}
        ${Number(it.hargaModal) ? `<div class="gmd owner-only">Modal ${rp(it.hargaModal)}</div>` : ''}
        <div class="gact">${k === 'laptop' ? `<button type="button" class="btn red small" data-a="poster" aria-label="Jadikan Poster">${svgI('poster')}</button>` : ''}<button type="button" class="btn green small" data-a="wa" aria-label="Kirim WA">${svgI('wa')}</button><button type="button" class="btn ghost small" data-a="more" aria-label="Lainnya">${svgI('more')}</button></div>
      </div>`;
  }
  function detailHTML(it) {
      const k = App.kat(it);
      const sold = !App.tersedia(it);
      const g = it.garansi === 'non' ? '<span class="badge n">Non Garansi</span>' : `<span class="badge g">Garansi ${it.garansi === '3' ? 3 : 1} Bln</span>`;
      return `<div class="card ${sold ? 'sold' : ''} ${selIds.has(it.id) ? 'picked' : ''}" data-id="${it.id}" ${selMode ? 'data-open="1"' : ''}>
        ${selMode ? `<span class="sel-mark">${selIds.has(it.id) ? '☑' : '☐'}</span>` : `<button type="button" class="fav-btn ${it.favorit ? 'on' : ''}" data-a="fav" aria-label="Favorit">${it.favorit ? '★' : '☆'}</button>`}
        <div class="stok-item">
          <div class="sthumb k-${k}" data-thumb="${it.id}">${icK(k)}</div>
          <div class="info">
            <div class="nm">${k !== 'laptop' ? `<span class="kat-tag">${App.KATEGORI[k]}</span> ` : ''}${esc(it.nama)} ${esc(it.kondisi || '')}</div>
            <div class="sp">${esc(specSummary(it) || it.deskripsi || '')}</div>
            <div class="pr">${rp(it.harga)} ${g} ${stBadge(it)}</div>
            ${it.sn ? `<div class="sn">SN: ${esc(it.sn)}</div>` : ''}
            <div class="msk">Masuk ${tglPendek(tglMasukOf(it))}${it.status === 'terjual' && it.terjualAt ? ` • Terjual ${tglPendek(it.terjualAt)}` : ''}</div>
            ${postTag(it)}${App.StokBos.tag(it)}${umurTag(it)}${sepiTag(it)}
            ${marginHTML(it)}
          </div>
        </div>
        ${selMode ? '' : `<div class="stok-actions">${actionsHTML(it)}</div>`}
      </div>`;
  }
  // ikon garis (stroke) untuk tombol aksi kartu stok
  const AI = {
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    poster: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
    wa: '<path d="M3 21l1.6-4.6A8.5 8.5 0 1 1 8 19.6Z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.2-1.4-2-1-1 .8a4 4 0 0 1-2.1-2.1l.8-1-1-2Z"/>',
    nota: '<path d="M6 2h9l4 4v16H6Z"/><path d="M14 2v5h5"/><path d="M9 12h6M9 16h6"/>',
    status: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    ready: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    dup: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M4 16V5a1 1 0 0 1 1-1h11"/>',
    fav: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1Z"/>',
    riwayat: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>',
    foto: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="m16 6-4-4-4 4"/><path d="M12 2v13"/>',
    bukti: '<path d="M4 2v20l3-2 3 2 3-2 3 2 3-2 1 .7V2l-1 .7-3-2-3 2-3-2-3 2-3-2Z"/><path d="M8 8h8M8 12h8"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    del: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/>',
    more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
    teks: '<path d="M4 6h16M4 12h10M4 18h7"/><path d="m15 19 5-5-2-2-5 5v2Z"/>',
    chev: '<path d="m9 6 6 6-6 6"/>',
    trend: '<path d="m3 17 6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
    k_laptop: '<rect x="4" y="4.5" width="16" height="11" rx="1.6"/><path d="M2 19h20"/>',
    k_printer: '<path d="M6 9V3.5h12V9"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v6.5H7z"/>',
    k_part: '<rect x="6" y="6" width="12" height="12" rx="1.6"/><rect x="9.5" y="9.5" width="5" height="5" rx=".6"/><path d="M9.5 2.5V6M14.5 2.5V6M9.5 18v3.5M14.5 18v3.5M2.5 9.5H6M2.5 14.5H6M18 9.5h3.5M18 14.5h3.5"/>',
  };
  const svgI = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${AI[k]}</svg>`;
  App.stokIcon = svgI;
  // satu baris 5 tombol: aksi yang sering dipakai; sisanya di menu "Lainnya"
  function actionsHTML(it) {
    const k = App.kat(it), sold = it.status === 'terjual';
    const b = (a, ic, t, c) => `<button type="button" class="ab ${c || ''}" data-a="${a}">${svgI(ic)}<span>${t}</span></button>`;
    return b('edit', 'edit', 'Edit')
      + (k === 'laptop' ? b('poster', 'poster', 'Poster', 'red') : b('nota', 'nota', 'Nota'))
      + b('wa', 'wa', 'WA', 'green')
      + (k === 'laptop' ? (sold ? b('status', 'ready', 'READY') : b('status', 'status', 'SOLD', 'sold')) : b('dup', 'dup', 'Duplikat'))
      + b('more', 'more', 'Lainnya');
  }
  function moreSheet(it) {
    const k = App.kat(it);
    const row = (a, ic, t, c) => `<button type="button" class="mn-it ${c || ''}" data-a="${a}">${svgI(ic)}<span>${t}</span></button>`;
    App.sheet(it.nama, `<div class="mn-list">
      ${row('balas', 'wa', 'Balas chat pembeli (jawaban siap salin)')}
      ${k === 'laptop' ? row('nota', 'nota', 'Buat Nota', 'pos-no') : ''}
      ${k === 'laptop' ? row('dup', 'dup', 'Duplikat unit') : ''}
      ${row('fav', 'fav', it.favorit ? 'Hapus dari Favorit' : 'Tandai Favorit')}
      ${k === 'laptop' && it.status !== 'terjual' ? row('dp', 'status', it.dipesanAt ? 'Batalkan pesanan (DP)' : 'Tandai dipesan (DP)') : ''}
      ${App.Katalog && App.Katalog.linkUnit(it) ? row('klink', 'teks', 'Salin link unit di katalog') : ''}
      ${k === 'laptop' && it.status !== 'terjual' ? row('posted', 'ready', it.diposting ? `Batalkan tanda diposting (${App.postTgl(it)})` : 'Tandai sudah diposting') : ''}
      ${row('riwayat', 'riwayat', 'Riwayat unit')}
      ${row('teks', 'teks', 'Teks Jualan (WA / caption / marketplace)')}
      ${it.photoId || (it.photoIds || []).length ? row('foto', 'foto', 'Kirim Foto') : ''}
      ${it.sumber && it.sumber.jenis === 'konsumen' ? row('bukti', 'bukti', 'Bukti Beli', 'owner-only') : ''}
      ${row('calon', 'user', 'Catat yang nanya unit ini')}
      ${row('del', 'del', 'Hapus', 'danger pos-no')}
    </div>`, (root, close) => {
      root.querySelector('.mn-list').addEventListener('click', (e) => { const x = e.target.closest('button[data-a]'); if (x) { close(); act(x.dataset.a, it.id); } });
    });
  }

  // ---------- detail & aksi dari mode List ----------
  function itemSheet(it) {
    const k = App.kat(it);
    App.sheet(it.nama, `
      <div class="stok-item">
        <div class="sthumb k-${k}" id="isThumb">${icK(k)}</div>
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
      if (p) { const t = root.querySelector('#isThumb'); t.style.backgroundImage = `url('${p}')`; t.textContent = ''; t.classList.add('has-ph'); }
    });
  }

  // ---------- tambah / edit ----------
  const blankItem = (k) => ({ id: Store.uid(), kategori: k || 'laptop', status: 'ready', qty: 1, nama: '', kondisi: '', deskripsi: '', garansi: k === 'part' ? 'non' : '1',
    part: 'SSD, LCD, RAM, Baterai', harga: 0, hargaModal: 0, warnaJudul: 'navy',
    specs: k === 'part' ? [] : (k === 'printer' ? [['Tipe', ''], ['Fungsi', ''], ['Kondisi Head/Tinta', '']] : [['Prosesor', ''], ['Grafis', ''], ['RAM', ''], ['Penyimpanan', ''], ['Layar', ''], ['Keyboard/OS', ''], ['Fitur & Port', '']]).map(([label, value]) => ({ label, value, icon: App.iconFor(label) })) });
  function editSheet(it, pre) {
    const isNew = !it;
    it = it ? JSON.parse(JSON.stringify(it)) : blankItem(pre ? 'laptop' : (katF || 'laptop'));
    if (pre) {
      const sp = pre.spek || {};
      Object.keys(pre).forEach((k) => { if (k !== 'spek' && pre[k] != null && pre[k] !== '') it[k] = pre[k]; });
      (it.specs || []).forEach((s) => { if (sp[s.label]) s.value = sp[s.label]; });
    }
    if (!it.kategori) it.kategori = 'laptop';
    const f = (n) => (Number(n) ? Number(n).toLocaleString('id-ID').replace(/,/g, '.') : '');
    App.sheet(isNew ? 'Tambah Barang' : 'Edit Barang', `
      <label>Kategori</label>
      <div class="seg" id="eKat">${Object.entries(App.KATEGORI).map(([k, l]) => `<button type="button" data-k="${k}">${icK(k)} ${l}</button>`).join('')}</div>
      <label>Nama / Tipe Barang</label><input id="eNama" type="text" value="${esc(it.nama)}">
      <label>Brand <small class="muted" id="eBrandAuto"></small></label><input id="eBrand" type="text" value="${esc(it.brand || '')}" placeholder="kosongkan = otomatis dari nama">
      <div class="grid2">
        <div><label>Kondisi</label><input id="eKondisi" type="text" value="${esc(it.kondisi || '')}" placeholder="(2ND) / Baru"></div>
        <div><label>Lama Garansi</label><select id="eGaransi"><option value="1">Garansi 1 Bulan</option><option value="3">Garansi 3 Bulan</option><option value="non">Non Garansi</option></select></div>
      </div>
      <div class="grid2">
        <div><label>Serial Number (SN)</label><div class="sn-row"><input id="eSn" type="text" value="${esc(it.sn || '')}" placeholder="opsional" autocapitalize="characters"><label class="cari-btn" title="Scan SN dari foto">📷<input id="eSnScan" type="file" accept="image/*" hidden></label></div></div>
        <div class="k-laptop"><label>Status Unit</label><select id="eStatus"><option value="ready">READY</option><option value="dipesan">DIPESAN (DP)</option><option value="terjual">TERJUAL (SOLD)</option></select></div>
        <div class="k-qty"><label>Stok (Qty)</label><input id="eQty" type="number" min="0" value="${Number(it.qty) || 0}"></div>
      </div>
      <div class="grid2">
        <div class="pos-no"><label>Harga Modal (Rp)</label><input id="eModal" type="text" inputmode="numeric" value="${f(it.hargaModal)}"></div>
        <div><label>Harga Jual (Rp)</label><input id="eJual" type="text" inputmode="numeric" value="${f(it.harga)}"></div>
      </div>
      <div class="hint pos-no" id="eMargin"></div>
      <div class="hint pos-no auto-jual" id="eAutoJual" hidden></div>
      <div class="owner-only int-box">
        <div class="grid2">
          <div><label>Harga Terendah (nego)</label><input id="eMin" type="text" inputmode="numeric" value="${f(it.hargaMin)}" placeholder="opsional"></div>
          <div><label>&nbsp;</label><button type="button" class="btn ghost small" id="eCalcBtn">🧮 Hitung Harga Jual</button></div>
        </div>
        <div class="calc-box" id="eCalc" hidden>
          <div class="grid2">
            <div><label>Biaya tambahan (part/servis)</label><input id="cBiaya" type="text" inputmode="numeric" placeholder="0"></div>
            <div><label>Target laba</label><div class="sn-row"><input id="cTarget" type="text" inputmode="numeric" value="15"><select id="cMode" class="mini-sel"><option value="pct">%</option><option value="rp">Rp</option></select></div></div>
          </div>
          <div class="calc-out">Saran harga jual: <b id="cOut">–</b> <button type="button" class="btn small green" id="cPakai">Pakai</button></div>
          <p class="hint">Dari modal + biaya tambahan + target laba, dibulatkan ke atas kelipatan Rp 50.000.</p>
        </div>
        <label>Sumber Barang <small class="muted">(internal)</small></label>
        <div class="grid2">
          <select id="eSumber"><option value="">—</option><option value="pemasok">Pemasok / distributor</option><option value="konsumen">Beli dari konsumen</option><option value="lain">Lainnya</option></select>
          <input id="eSumberNama" type="text" list="dlPemasok" placeholder="Nama pemasok / penjual" value="${esc((it.sumber && it.sumber.nama) || '')}">
        </div>
        <input id="eSumberWa" type="tel" class="mt-s" placeholder="No. WA penjual (untuk bukti beli, opsional)" value="${esc((it.sumber && it.sumber.wa) || '')}">
        <datalist id="dlPemasok">${App.StokPlus.namaPemasok().map((x) => `<option value="${esc(x)}">`).join('')}</datalist>
      </div>
      <div class="grid2">
        <div><label>Tanggal Masuk</label><input id="eMasuk" type="date" value="${tglMasukOf(it)}" max="${ymd(Date.now())}"></div>
        <div><label>Lokasi Stok</label><select id="eLokasi"><option value="">Stok Sendiri</option><option value="bos">🏪 Toko Bos</option></select></div>
      </div>
      <label class="check" id="eCekRow" hidden><input type="checkbox" id="eCek"> Udah dicek masih ada hari ini <small class="muted" id="eCekLbl"></small></label>
      <label>Deskripsi / Keterangan</label><textarea id="eDesk" rows="2">${esc(it.deskripsi || '')}</textarea>
      ${cekHTML(it)}
      <div class="k-spec">
        <div class="form-head mt"><h3>Spesifikasi</h3><button type="button" class="btn small navy" id="eAddSp">+ Baris</button></div>
        <div class="action-row ai-spek k-laptop">
          <button type="button" class="btn ghost small" id="eSalinSp">📋 Salin dari Unit Lain</button>
          <button type="button" class="btn ghost small" id="eSpekNama">✨ Isi Spek dari Nama</button>
          <label class="btn ghost small file-btn">📷 Spek dari Foto<input id="eSpekFoto" type="file" accept="image/*" hidden></label>
        </div>
        <div class="salin-box" id="eSalinBox" hidden>
          <input id="eSalinCari" type="search" placeholder="Cari unit lama (nama / SN / prosesor)">
          <div class="salin-list" id="eSalinList"></div>
        </div>
        <div id="eSpecs"></div>
        <label class="check k-laptop"><input type="checkbox" id="eSkor" ${it.tampilSkor ? 'checked' : ''}> ⚡ Tampilkan skor performa di poster <small class="muted" id="eSkorPrev"></small></label>
      </div>
      <div class="k-laptop">
        <label class="mt">Foto Unit</label>
        <div class="photo-pick">
          <div class="thumb" id="ePhoto"><span>Belum ada foto</span></div>
          <div class="photo-btns">
            <button type="button" class="btn navy small" id="eCariFoto">🔎 Cari Foto Produk</button>
            <label class="btn ghost small file-btn">📷 Foto Unit Asli<input id="eFoto" type="file" accept="image/*" hidden></label>
            <button type="button" class="btn ghost small" id="eHapusBg">✂️ Hapus Background</button>
            <button type="button" class="btn ghost small" id="eEditFoto">🔄 Putar &amp; Potong</button>
            <button type="button" class="btn ghost small" id="eHapusFoto">Hapus Foto</button>
          </div>
        </div>
        <p class="ref-note" id="eRefNote" hidden>📌 Foto referensi dari internet. Ganti dengan foto unit asli bila sudah ada (catatan ini tidak tampil di poster).</p>
        <label class="check"><input type="checkbox" id="eRapikan" ${App.StokPlus.autoRapikan.get() ? 'checked' : ''}> ✨ Rapikan foto unit asli otomatis (terang &amp; potong 4:3)</label>
        <label class="mt">Foto Lain (maks. 5) <small class="muted">• untuk dikirim ke pembeli, poster tetap memakai foto utama</small></label>
        <div class="ph-strip" id="ePhotos"></div>
        <div class="action-row"><label class="btn ghost small file-btn">➕ Tambah Foto Lain<input id="eFotoLain" type="file" accept="image/*" multiple hidden></label></div>
      </div>
      <div class="dup-warn" id="eDupWarn" hidden></div>
      <p class="hint k-part">Part kecil disimpan tanpa foto agar penyimpanan & paket WA tetap ringan.</p>
      <div class="action-row mt"><button type="button" class="btn navy" id="eSave">💾 Simpan</button></div>`,
    (root, close) => {
      root.querySelector('#eGaransi').value = it.garansi || '1';
      root.querySelector('#eSnScan').addEventListener('change', async (e) => {
        const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
        const sn = await scanSN(f);
        if (sn) { root.querySelector('#eSn').value = sn; toast('SN terbaca: ' + sn + ' • periksa lagi sebelum simpan'); } else toast('SN tidak ditemukan di foto');
      });
      // brand otomatis
      const brandAuto = () => { root.querySelector('#eBrandAuto').textContent = `(otomatis: ${App.detectBrand(root.querySelector('#eNama').value)})`; };
      root.querySelector('#eNama').addEventListener('input', brandAuto); brandAuto();
      // foto unit (laptop): foto referensi dari internet atau foto asli dari galeri
      let photoData, photoRef = !!it.fotoReferensi, photoChanged = false;
      let bgAsli = null, bgHasil = null; // untuk "Kembalikan Foto Asli" setelah background dihapus
      const thumb = root.querySelector('#ePhoto');
      const drawPhoto = () => {
        root.querySelector('#eHapusBg').textContent = bgAsli && photoData && photoData === bgHasil ? '↩️ Kembalikan Foto Asli' : '✂️ Hapus Background';
        if (photoData) { thumb.style.backgroundImage = `url('${photoData}')`; thumb.innerHTML = ''; } else { thumb.style.backgroundImage = ''; thumb.innerHTML = '<span>Belum ada foto</span>'; }
        root.querySelector('#eRefNote').hidden = !(photoData && photoRef);
        root.querySelector('#eEditFoto').hidden = !photoData;
      };
      App.Stok.photo(it).then((p) => { if (!photoChanged) { photoData = p; drawPhoto(); } });
      root.querySelector('#eCariFoto').addEventListener('click', () => App.ImgSearch.open({
        nama: root.querySelector('#eNama').value,
        onPick: (d) => { photoData = d; photoRef = true; photoChanged = true; drawPhoto(); toast('Foto referensi dipilih • tekan Simpan'); },
      }));
      root.querySelector('#eFoto').addEventListener('change', async (e) => {
        const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
        try {
          App.loading(true, 'Memproses foto...'); photoData = await Store.compressImage(f);
          if (root.querySelector('#eRapikan').checked) { App.loading(true, 'Merapikan foto...'); photoData = await App.StokPlus.rapikanFoto(photoData); }
          photoRef = false; photoChanged = true; drawPhoto();
        }
        catch (err) { toast('Gagal membaca foto: ' + err.message); } finally { App.loading(false); }
      });
      root.querySelector('#eHapusBg').addEventListener('click', async () => {
        if (bgAsli && photoData && photoData === bgHasil) { photoData = bgAsli; bgAsli = bgHasil = null; photoChanged = true; drawPhoto(); toast('Foto asli dikembalikan'); return; }
        const asli = photoData;
        const hasil = await App.HapusBg.jalankan(asli); if (!hasil) return;
        bgAsli = asli; bgHasil = photoData = hasil; photoChanged = true; drawPhoto();
        toast('Background dihapus • tekan Simpan');
      });
      root.querySelector('#eEditFoto').addEventListener('click', async () => {
        if (!photoData) return;
        const asli = photoData;
        const hasil = await App.StokPlus.editFoto(asli);
        if (!hasil) return;
        photoData = hasil; photoChanged = true; bgAsli = bgHasil = null; drawPhoto();
        toast('Foto diputar/dipotong • tekan Simpan', () => { photoData = asli; drawPhoto(); });
      });
      root.querySelector('#eHapusFoto').addEventListener('click', () => { photoData = null; photoRef = false; photoChanged = true; drawPhoto(); });
      root.querySelector('#eRapikan').addEventListener('change', (e) => App.StokPlus.autoRapikan.set(e.target.checked));
      // ---- foto tambahan (lokal perangkat ini) ----
      let extras = [], extrasChanged = false; // [{ id?, data }]
      const stripEl = root.querySelector('#ePhotos');
      const drawExtras = () => {
        stripEl.innerHTML = extras.map((x, i) => `<div class="ph-x" data-i="${i}" style="background-image:url('${x.data}')"><button type="button" data-x="main" title="Jadikan foto utama">⭐</button><button type="button" data-x="del" title="Hapus">✕</button></div>`).join('') || '<span class="hint">Belum ada foto lain.</span>';
      };
      (async () => { for (const id of (it.photoIds || [])) { const d = await Store.LaptopPhotos.get(id); if (d) extras.push({ id, data: d }); } if (!extrasChanged) drawExtras(); })();
      drawExtras();
      root.querySelector('#eFotoLain').addEventListener('change', async (e) => {
        const files = [...(e.target.files || [])]; e.target.value = '';
        if (!files.length) return;
        App.loading(true, 'Memproses foto...');
        try {
          for (const fl of files) {
            if (extras.length >= 5) { toast('Maksimal 5 foto lain'); break; }
            let d = await Store.compressImage(fl);
            if (root.querySelector('#eRapikan').checked) d = await App.StokPlus.rapikanFoto(d);
            extras.push({ data: d });
          }
          extrasChanged = true; drawExtras();
        } catch (err) { toast('Gagal membaca foto: ' + err.message); } finally { App.loading(false); }
      });
      stripEl.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-x]'); if (!b) return;
        const i = +b.closest('.ph-x').dataset.i;
        if (b.dataset.x === 'del') extras.splice(i, 1);
        else { const x = extras[i]; if (photoData) extras[i] = { data: photoData }; else extras.splice(i, 1); photoData = x.data; photoRef = false; photoChanged = true; drawPhoto(); }
        extrasChanged = true; drawExtras();
      });
      // ---- harga terendah, kalkulator harga jual, sumber barang ----
      App.bindRupiahInput(root.querySelector('#eMin'));
      root.querySelector('#eSumber').value = (it.sumber && it.sumber.jenis) || '';
      const calcBox = root.querySelector('#eCalc');
      ['#cBiaya', '#cTarget'].forEach((s) => App.bindRupiahInput(root.querySelector(s), () => calc()));
      const calc = () => {
        const v = App.StokPlus.hargaSaran(num(root.querySelector('#eModal').value), num(root.querySelector('#cBiaya').value), num(root.querySelector('#cTarget').value), root.querySelector('#cMode').value);
        root.querySelector('#cOut').textContent = v ? rp(v) : 'isi harga modal dulu';
        return v;
      };
      root.querySelector('#cMode').addEventListener('change', calc);
      root.querySelector('#eCalcBtn').addEventListener('click', () => { calcBox.hidden = !calcBox.hidden; calc(); });
      root.querySelector('#cPakai').addEventListener('click', () => {
        const v = calc(); if (!v) return;
        const j = root.querySelector('#eJual'); j.value = v.toLocaleString('id-ID').replace(/,/g, '.'); j.dispatchEvent(new Event('input'));
        toast('Harga jual diisi ' + rp(v));
      });
      // ---- spek otomatis (AI) & skor performa ----
      const skorPrev = () => { const s = App.StokPlus.skorPerforma(Object.assign({}, it, { nama: root.querySelector('#eNama').value })); root.querySelector('#eSkorPrev').textContent = s ? `(sekarang ${s.skor}/10 • ${s.cocok})` : '(isi prosesor dulu)'; };
      const applySpek = (r) => {
        const m = App.StokPlus.mergeSpecs(it.specs, r.specs); it.specs = m.specs; drawSpecs(); skorPrev();
        if (r.nama && !root.querySelector('#eNama').value.trim()) root.querySelector('#eNama').value = r.nama;
        toast(m.n ? `${m.n} baris spek diisi oleh ${r.provider} • periksa lagi` : 'Tidak ada baris kosong yang bisa diisi');
      };
      root.querySelector('#eSpekNama').addEventListener('click', async () => {
        try { applySpek(await App.StokPlus.spekDariNama(root.querySelector('#eNama').value)); }
        catch (err) { toast('Spek otomatis gagal: ' + err.message); } finally { App.loading(false); }
      });
      root.querySelector('#eSpekFoto').addEventListener('change', async (e) => {
        const fl = e.target.files && e.target.files[0]; e.target.value = ''; if (!fl) return;
        try { applySpek(await App.StokPlus.spekDariFoto(fl)); }
        catch (err) { toast('Spek dari foto gagal: ' + err.message); } finally { App.loading(false); }
      });
      // ---- lokasi stok (toko bos) & tanggal terakhir dicek ----
      const lokEl = root.querySelector('#eLokasi');
      lokEl.value = isNew ? App.StokBos.lokasiBaru : (it.lokasi === 'bos' ? 'bos' : '');
      const lokUpd = () => {
        root.querySelector('#eCekRow').hidden = isNew || lokEl.value !== 'bos';
        root.querySelector('#eCekLbl').textContent = it.lokasi === 'bos' ? `(terakhir dicek ${App.StokBos.labelCek(it)})` : '';
      };
      lokEl.addEventListener('change', lokUpd); lokUpd();
      let dupConfirm = null, histConfirm = null, labaConfirm = null;
      root.querySelector('#eStatus').value = it.status === 'terjual' ? 'terjual' : it.dipesanAt ? 'dipesan' : 'ready';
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
      cekPasang(root);
      if (App.Kontak) App.Kontak.pasang(root.querySelector('#eSumberNama'), root.querySelector('#eSumberWa'));
      const specsEl = root.querySelector('#eSpecs');
      it.specs = it.specs || [];
      const drawSpecs = () => {
        specsEl.innerHTML = it.specs.map((s, i) => `<div class="sp-edit" data-i="${i}"><input data-k="label" value="${esc(s.label)}" placeholder="Judul"><input data-k="value" value="${esc(s.value)}" placeholder="Isi"><button type="button">✕</button></div>`).join('');
      };
      drawSpecs();
      specsEl.addEventListener('input', (e) => { const r = e.target.closest('.sp-edit'); it.specs[+r.dataset.i][e.target.dataset.k] = e.target.value; skorPrev(); });
      skorPrev();
      specsEl.addEventListener('click', (e) => { if (e.target.tagName !== 'BUTTON') return; it.specs.splice(+e.target.closest('.sp-edit').dataset.i, 1); drawSpecs(); });
      root.querySelector('#eAddSp').addEventListener('click', () => { if (it.specs.length < 9) { it.specs.push({ label: '', value: '' }); drawSpecs(); } });
      // ---- salin spek dari unit lain (tipe sama, SN beda) ----
      const salinBox = root.querySelector('#eSalinBox'), salinCari = root.querySelector('#eSalinCari'), salinList = root.querySelector('#eSalinList');
      const sumberSpek = () => App.Stok.all().filter((x) => x.id !== it.id && App.kat(x) === 'laptop' && (x.specs || []).some((sp) => (sp.value || '').trim()));
      const drawSalin = () => {
        const q = salinCari.value.trim().toLowerCase();
        const kata = q.split(/\s+/).filter(Boolean);
        const cocok = sumberSpek().filter((x) => { const t = `${x.nama} ${x.kondisi || ''} ${x.sn || ''} ${specSummary(x)}`.toLowerCase(); return kata.every((k) => t.includes(k)); })
          .sort((a, b) => (b.updated || b.created || 0) - (a.updated || a.created || 0)).slice(0, 8);
        salinList.innerHTML = cocok.length ? cocok.map((x) => `<button type="button" class="salin-it" data-id="${x.id}"><b>${esc(x.nama)}${x.kondisi ? ' ' + esc(x.kondisi) : ''}</b><small>${esc(App.spekPendek(x) || specSummary(x))}${x.sn ? ' • SN ' + esc(x.sn) : ''}${App.tersedia(x) ? '' : ' • terjual'}</small></button>`).join('')
          : `<p class="hint">${q ? 'Tidak ada unit yang cocok.' : 'Belum ada unit lain yang punya spek.'}</p>`;
      };
      root.querySelector('#eSalinSp').addEventListener('click', () => {
        salinBox.hidden = !salinBox.hidden; if (salinBox.hidden) return;
        // mulai dari nama yang sedang diketik (tipe sama biasanya nama sama)
        salinCari.value = root.querySelector('#eNama').value.trim().split(/\s+/).slice(0, 3).join(' ');
        drawSalin(); if (!salinList.querySelector('.salin-it')) { salinCari.value = ''; drawSalin(); }
        salinCari.focus();
      });
      salinCari.addEventListener('input', drawSalin);
      salinList.addEventListener('click', (e) => {
        const b = e.target.closest('.salin-it'); if (!b) return;
        const src = App.Stok.get(b.dataset.id); if (!src) return;
        const lama = { specs: JSON.parse(JSON.stringify(it.specs)), nama: root.querySelector('#eNama').value, desk: root.querySelector('#eDesk').value, skor: root.querySelector('#eSkor').checked, garansi: root.querySelector('#eGaransi').value };
        it.specs = JSON.parse(JSON.stringify(src.specs || []));
        if (!lama.nama.trim()) { root.querySelector('#eNama').value = src.nama; root.querySelector('#eNama').dispatchEvent(new Event('input')); }
        if (!lama.desk.trim() && src.deskripsi) root.querySelector('#eDesk').value = src.deskripsi;
        if (src.tampilSkor) root.querySelector('#eSkor').checked = true;
        if (isNew && src.garansi) root.querySelector('#eGaransi').value = src.garansi;
        drawSpecs(); skorPrev(); salinBox.hidden = true;
        toast(`Spek dari "${src.nama}" disalin • SN & harga tetap diisi sendiri`, () => {
          it.specs = lama.specs; root.querySelector('#eNama').value = lama.nama; root.querySelector('#eDesk').value = lama.desk;
          root.querySelector('#eSkor').checked = lama.skor; root.querySelector('#eGaransi').value = lama.garansi; drawSpecs(); skorPrev();
        });
      });
      const mEl = root.querySelector('#eMargin');
      const upd = () => {
        const m = num(root.querySelector('#eModal').value), j = num(root.querySelector('#eJual').value);
        const lb = App.cekLaba(j, m, it.kategori);
        const tw = lb.k === 'rugi' ? ' <span class="laba-tag rugi">⚠️ Di bawah modal</span>' : lb.k === 'tipis' ? ' <span class="laba-tag tipis">Untung tipis</span>' : '';
        mEl.innerHTML = m ? `<span class="owner-only">Laba per ${it.kategori === 'laptop' ? 'unit' : satuan(it)}: <b style="color:${j - m < 0 ? '#D90429' : '#137A3C'}">${rp(j - m)}</b> (${Math.round(((j - m) / m) * 1000) / 10}%)${j ? tw : ''}</span>` : '';
      };
      App.bindRupiahInput(root.querySelector('#eModal'), upd);
      App.bindRupiahInput(root.querySelector('#eJual'), upd);
      upd();
      // harga jual otomatis (laptop): modal + untung bawaan dari Opsi, selama harga jual masih kosong / masih hasil otomatis
      let jualAuto = 0;
      const autoEl = root.querySelector('#eAutoJual');
      const autoJual = () => {
        if (it.kategori !== 'laptop' || App.modePosting()) return;
        const j = root.querySelector('#eJual'), cur = num(j.value);
        if (cur && cur !== jualAuto) { autoEl.hidden = true; return; }
        const v = App.hargaOtomatis(num(root.querySelector('#eModal').value));
        if (!v && !cur) return;
        jualAuto = v; j.value = v ? v.toLocaleString('id-ID').replace(/,/g, '.') : ''; upd();
        autoEl.hidden = !v;
        if (v) autoEl.textContent = `Harga jual diisi otomatis: modal + ${App.hargaAutoCfg().persen}%, dibulatkan ke 50 ribu. Ubah aja kalau mau, atau atur di Opsi → Harga Jual Otomatis.`;
      };
      root.querySelector('#eModal').addEventListener('input', autoJual);
      root.querySelector('#eJual').addEventListener('input', () => { if (num(root.querySelector('#eJual').value) !== jualAuto) autoEl.hidden = true; });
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
          // SN pernah terjual (nota) / pernah ada lalu dihapus → konfirmasi sekali
          const jejak = App.StokPlus.snHistory(sn, it.id);
          if (jejak.length && histConfirm !== App.normKey(sn)) {
            histConfirm = App.normKey(sn);
            warn.hidden = false; warn.className = 'dup-warn warn';
            warn.innerHTML = `⚠️ SN "${esc(sn)}" ${jejak.slice(0, 3).map((x) => esc(x.teks)).join('; ')}. Pastikan unit ini memang masuk lagi (mis. tukar tambah / retur), lalu tekan Simpan sekali lagi.`;
            warn.scrollIntoView({ block: 'center' });
            return;
          }
        }
        // harga jual di bawah modal / untung tipis → konfirmasi sekali (hanya saat harga baru / berubah)
        {
          const mm = num(root.querySelector('#eModal').value), jj = num(root.querySelector('#eJual').value);
          const berubah = isNew || mm !== (Number(it.hargaModal) || 0) || jj !== (Number(it.harga) || 0);
          const lb = App.cekLaba(jj, mm, k);
          const sold = k === 'laptop' && root.querySelector('#eStatus').value === 'terjual';
          if (lb.k && berubah && !sold && App.lihatModal() && labaConfirm !== `${mm}|${jj}`) {
            labaConfirm = `${mm}|${jj}`;
            warn.hidden = false; warn.className = 'dup-warn ' + (lb.k === 'rugi' ? 'bad' : 'warn');
            warn.textContent = lb.k === 'rugi'
              ? `⚠️ Harga jual ${rp(jj)} di bawah modal ${rp(mm)}: rugi ${rp(-lb.laba)}. Periksa harganya, atau tekan Simpan sekali lagi untuk tetap menyimpan.`
              : `⚠️ Untungnya cuma ${rp(lb.laba)}. Tekan Simpan sekali lagi kalau harganya memang sudah pas.`;
            warn.scrollIntoView({ block: 'center' });
            return;
          }
        }
        const hargaLama = Number(it.harga) || 0, statusLama = it.status;
        Object.assign(it, {
          nama, kondisi: root.querySelector('#eKondisi').value.trim(), garansi: root.querySelector('#eGaransi').value,
          sn,
          hargaModal: num(root.querySelector('#eModal').value), harga: num(root.querySelector('#eJual').value),
          deskripsi: root.querySelector('#eDesk').value.trim(),
          tglMasuk: root.querySelector('#eMasuk').value || tglMasukOf(it),
          specs: k === 'part' ? [] : it.specs.filter((s) => (s.value || '').trim()).map((s) => ({ label: s.label, value: s.value, icon: s.icon && ICONS.SPEC[s.icon] ? s.icon : App.iconFor(s.label, s.value) })),
        });
        if (k === 'laptop') {
          cekSimpan(root, it);
          const st = root.querySelector('#eStatus').value;
          it.status = st === 'terjual' ? 'terjual' : 'ready';
          if (st === 'dipesan') { if (!it.dipesanAt) it.dipesanAt = Date.now(); } else delete it.dipesanAt;
          delete it.qty;
        } else { it.qty = Math.max(0, parseInt(root.querySelector('#eQty').value, 10) || 0); delete it.status; delete it.dipesanAt; }
        const brand = root.querySelector('#eBrand').value.trim();
        if (brand) it.brand = brand; else delete it.brand;
        if (lokEl.value === 'bos') {
          if (isNew || it.lokasi !== 'bos' || root.querySelector('#eCek').checked) it.cekAt = Date.now();
          it.lokasi = 'bos';
        } else { delete it.lokasi; delete it.cekAt; }
        if (isNew) App.StokBos.lokasiBaru = lokEl.value;
        const hMin = num(root.querySelector('#eMin').value);
        if (hMin) it.hargaMin = hMin; else delete it.hargaMin;
        const sj = root.querySelector('#eSumber').value, snm = root.querySelector('#eSumberNama').value.trim(), swa = root.querySelector('#eSumberWa').value.trim();
        if (sj || snm) it.sumber = Object.assign({ jenis: sj || 'lain', nama: snm }, swa ? { wa: swa } : {}); else delete it.sumber;
        if (k === 'laptop' && root.querySelector('#eSkor').checked) it.tampilSkor = true; else delete it.tampilSkor;
        if (k !== 'part' && extrasChanged) {
          const ids = [];
          for (const x of extras) ids.push(x.id || await Store.LaptopPhotos.add(x.data));
          if (ids.length) it.photoIds = ids; else delete it.photoIds;
        }
        if (k === 'part') { delete it.photoId; delete it.photoHash; delete it.fotoReferensi; delete it.photoIds; } // part kecil tanpa foto
        else if (k === 'laptop' && photoChanged) {
          await App.Stok.setPhoto(it, photoData || null);
          if (photoData && photoRef) it.fotoReferensi = true; else delete it.fotoReferensi;
        }
        const mirip = k === 'laptop' && !sn ? App.stokMirip(it, it.id) : null;
        App.Stok.upsert(it);
        if (k === 'part' || photoChanged || extrasChanged) Store.LaptopPhotos.gc();
        close(); render();
        const pesan = mirip ? `Disimpan sebagai unit terpisah • Mirip dengan "${mirip.nama}" (spek sama, tanpa SN)` : isNew ? 'Barang ditambahkan' : 'Perubahan disimpan';
        const turun = !isNew && k === 'laptop' && it.status !== 'terjual' && statusLama !== 'terjual' && hargaLama && it.harga && it.harga < hargaLama && !it.hargaCoret;
        if (turun) {
          // harga turun: tawarkan harga lama jadi harga coret + label di poster
          toast(`${pesan} • Harga turun ${rp(hargaLama - it.harga)}`, null, { teks: 'Coret harga lama', fn: () => {
            const x = App.Stok.get(it.id); if (!x) return;
            x.hargaCoret = hargaLama; if (!x.promoLabel) x.promoLabel = 'TURUN HARGA';
            App.Stok.upsert(x); render(); document.dispatchEvent(new CustomEvent('stokchange'));
            toast(`Di poster: ${rp(hargaLama)} dicoret + label "${x.promoLabel}"`);
          } });
        } else if (isNew && k === 'laptop' && it.status !== 'terjual') {
          toast(pesan, null, { teks: 'Bikin poster', fn: () => { const x = App.Stok.get(it.id); if (x) { App.show('poster'); App.PosterTab.load(x); } } });
        } else toast(pesan);
        document.dispatchEvent(new CustomEvent('stokchange'));
      });
    });
  }

  /** foto disimpan WebP; dibagikan sebagai PNG (format yang diterima jalur bagikan gambar) */
  function toPng(dataUrl) {
    return new Promise((res) => {
      const img = new Image();
      img.onload = () => { const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0); res(c.toDataURL('image/png')); };
      img.onerror = () => res(dataUrl);
      img.src = dataUrl;
    });
  }
  /** SOLD ⇄ READY. lakuDi: 'sendiri' (lu yang jual) atau 'bos' (laku di toko bos, tidak dihitung penjualan sendiri) */
  function tandaiLaku(id, lakuDi) {
    const it = App.Stok.get(id); if (!it) return;
    const lama = JSON.parse(JSON.stringify(it));
    it.status = it.status === 'terjual' ? 'ready' : 'terjual';
    if (it.status === 'terjual') it.lakuDi = lakuDi || 'sendiri';
    App.Stok.upsert(it); render();
    const sendiri = it.status === 'terjual' && it.lakuDi !== 'bos';
    toast(it.status === 'terjual' ? (sendiri ? 'Ditandai TERJUAL (SOLD)' : 'Ditandai laku di toko bos') : 'Kembali READY', () => {
      App.Stok.upsert(lama); render(); document.dispatchEvent(new CustomEvent('stokchange')); toast('Dibatalkan');
    }, sendiri ? { teks: 'Buat Nota', fn: () => { App.NotaTab.dariStok(App.Stok.get(id) || it); App.show('nota'); } } : null);
    document.dispatchEvent(new CustomEvent('stokchange'));
  }
  async function act(a, id) {
    const it = App.Stok.get(id); if (!it) return;
    // barang di toko bos yang lama tidak dicek: ingatkan dulu sebelum dikirim / diposting
    if (['wa', 'teks', 'foto', 'balas'].includes(a) && !(await App.StokBos.pastikan([id]))) return;
    if (App.modePosting() && ['nota', 'del', 'bukti'].includes(a)) { toast('Bagian ini tertutup di Mode Posting'); return; }
    switch (a) {
      case 'calon': App.Calon.form(it); break;
      case 'balas': App.Balas.buka(it); break;
      case 'edit': editSheet(it); break;
      case 'more': moreSheet(it); break;
      case 'poster': if (App.kat(it) === 'laptop') App.PosterTab.load(it); break;
      case 'wa': App.openWA(App.stokWAText(it)); break;
      case 'nota': App.NotaTab.dariStok(it); App.show('nota'); break;
      case 'status': {
        // unit di toko bos: tanya dulu siapa yang jual, karena yang laku di toko bos bukan penjualan sendiri
        if (it.status !== 'terjual' && it.lokasi === 'bos') {
          App.sheet(`${it.nama} laku`, `<p>Siapa yang jual unit ini?</p>
            <div class="action-row"><button type="button" class="btn navy" data-lk="sendiri">Gue yang jual</button>
            <button type="button" class="btn ghost" data-lk="bos">Laku di toko bos</button></div>
            <p class="hint">Yang laku di toko bos tidak dihitung di rekap penjualan lu.</p>`, (root, close) => {
            root.addEventListener('click', (e) => { const b = e.target.closest('[data-lk]'); if (b) { close(); tandaiLaku(it.id, b.dataset.lk); } });
          });
          break;
        }
        tandaiLaku(id, 'sendiri');
        break;
      }
      case 'riwayat': App.StokPlus.riwayatSheet(it); break;
      case 'dp':
        if (it.status === 'terjual') break;
        if (it.dipesanAt) delete it.dipesanAt; else it.dipesanAt = Date.now();
        App.Stok.upsert(it); render(); document.dispatchEvent(new CustomEvent('stokchange'));
        toast(it.dipesanAt ? '📌 Ditandai dipesan (DP). Di katalog tampil DIPESAN' : 'Pesanan dibatalkan, unit kembali READY');
        break;
      case 'klink': { const l = App.Katalog.linkUnit(it); if (l) App.Katalog.salin(l, 'Link unit disalin, tempel di caption / chat'); break; }
      case 'teks': App.Promo.teksSheet([it]); break;
      case 'bukti': App.openWA(App.StokPlus.buktiBeliText(it), (it.sumber && it.sumber.wa) || ''); break;
      case 'foto': {
        const ids = [it.photoId].concat(it.photoIds || []).filter(Boolean);
        const list = [];
        for (let i = 0; i < ids.length; i++) {
          const d = await Store.LaptopPhotos.get(ids[i]);
          if (d) list.push({ dataUrl: await toPng(d), name: `${App.slug(it.nama)}_${i + 1}.png` });
        }
        if (!list.length) { toast('Foto tidak ditemukan'); break; }
        await App.shareImages(list, App.stokWAText(it));
        break;
      }
      case 'posted':
        App.tandaiPosting([it.id], !it.diposting); render();
        toast(App.Stok.get(it.id).diposting ? 'Ditandai sudah diposting hari ini' : 'Tanda diposting dibatalkan');
        break;
      case 'fav':
        if (it.favorit) delete it.favorit; else it.favorit = true;
        App.Stok.upsert(it); render(); toast(it.favorit ? '⭐ Ditandai favorit' : 'Favorit dihapus');
        break;
      case 'dup': {
        // foto memakai key yang sama (hash isi foto), jadi tidak disalin ulang
        const copy = JSON.parse(JSON.stringify(it)); copy.id = Store.uid(); copy.sn = ''; delete copy.created; delete copy.tglMasuk; delete copy.terjualAt; delete copy.favorit; delete copy.diposting; delete copy.posterSimpan; delete copy.dipesanAt;
        if (App.kat(copy) === 'laptop') copy.status = 'ready';
        App.Stok.upsert(copy);
        render(); toast('Barang diduplikat'); break;
      }
      case 'del':
        // sekali ketuk: langsung ke Tempat Sampah, bisa dibatalkan lewat "Urungkan"
        App.Stok.remove(id); render();
        toast(`"${it.nama}" dipindah ke Tempat Sampah`, () => { if (App.Trash) App.Trash.restore('laptop', id); render(); });
        document.dispatchEvent(new CustomEvent('stokchange'));
        break;
    }
  }
  list.addEventListener('click', (e) => {
    const eb = e.target.closest('[data-e]');
    if (eb) { const t = { tambah: '#btnTambahStok', impor: '#btnImporCepat', reset: '#sfReset' }[eb.dataset.e]; if (t) $(t).click(); return; }
    if (selMode) { const el = e.target.closest('[data-id]'); if (el) toggleSel(el.dataset.id); return; }
    const row = e.target.closest('.srow');
    if (row) { const it = App.Stok.get(row.dataset.id); if (it) itemSheet(it); return; }
    const b = e.target.closest('button[data-a]');
    if (b) { act(b.dataset.a, b.closest('[data-id]').dataset.id); return; }
    // mode Grid: ketuk kartu → aksi lengkap (Edit, Nota, SOLD, Hapus)
    const card = e.target.closest('[data-open]');
    if (card) { const it = App.Stok.get(card.dataset.id); if (it) itemSheet(it); }
  });
  cari.addEventListener('input', render);
  filter.addEventListener('change', render);
  $('#btnTambahStok').addEventListener('click', () => editSheet(null));
  $('#btnCekBos').addEventListener('click', () => App.StokBos.sheet());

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
  // Impor Cepat disembunyikan sampai tombol Impor ditekan, supaya daftar barang langsung kelihatan
  const impWrap = $('#stokImport'), impBtn = $('#btnImporCepat');
  function bukaImpor(on) {
    const d = impWrap.querySelector('details');
    impWrap.hidden = !on; if (d) d.open = on;
    impBtn.classList.toggle('on', on); impBtn.setAttribute('aria-expanded', on);
    if (on && impWrap.scrollIntoView) setTimeout(() => impWrap.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  }
  impBtn.addEventListener('click', () => bukaImpor(impWrap.hidden));
  const impD = impWrap.querySelector('details');
  if (impD) impD.addEventListener('toggle', () => { if (!impD.open) bukaImpor(false); });

  document.addEventListener('tabshow', (e) => { if (e.detail === 'stok') render(); keAtasCek(); });
  // ---------- tombol kembali ke atas (daftar panjang) ----------
  const keAtas = $('#stokKeAtas');
  const keAtasCek = () => { keAtas.hidden = !($('#tab-stok').classList.contains('active') && window.scrollY > 700); };
  window.addEventListener('scroll', keAtasCek, { passive: true });
  keAtas.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  document.addEventListener('stokchange', render);
  document.addEventListener('sepichange', render);
  document.addEventListener('datarestored', render);
  document.addEventListener('syncapplied', render);
  document.addEventListener('stokchange', renderAdv);
  syncControls();
  renderAdv();
  render();
  /** buka detail satu barang (dipakai Cari Semua) */
  App.StokTab = { buka(id) { const it = App.Stok.get(id); if (it) itemSheet(it); }, render, tambahDari(pre) { editSheet(null, pre); },
    /** pintasan "Scan Stok": buka Impor Cepat, tinggal ketuk Baca dari Foto */
    scan() {
      App.show('stok');
      const d = $('#stokImport details') || $('#stokImport .import-box'); if (!d) return;
      bukaImpor(true);
      const f = d.querySelector('.imp-foto'); const lbl = f && f.closest('label');
      if (lbl) { lbl.classList.add('kedip'); setTimeout(() => lbl.classList.remove('kedip'), 2400); }
      toast('Ketuk "Baca dari Foto" untuk scan daftar barang');
    } };
})();
