/* Penawaran jual laptop (1.38.0): orang yang mau jual laptopnya ngisi form di <katalog>/jual.
 * Aplikasi narik penawaran dari server katalog (pakai kunci katalog), simpan di HP (lb_tawaran, ikut backup),
 * lalu menghapusnya dari server. Foto dikirim penjual lewat WhatsApp, gak lewat server. */
(function () {
  'use strict';
  const K = 'lb_tawaran', K_AT = 'dev_tw_at', JEDA = 10 * 60e3, MAKS = 500;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const rp = (n) => App.rp(n);
  const EN = !!(App.I18n && App.I18n.en);
  // label status ditulis langsung (kata "Batal" di kamus umum = tombol Cancel)
  const ST = EN ? [['baru', 'New'], ['ditawar', 'Offered'], ['dibeli', 'Bought'], ['batal', 'Cancelled']] : [['baru', 'Baru'], ['ditawar', 'Ditawar'], ['dibeli', 'Dibeli'], ['batal', 'Batal']];
  const KONDISI = { mulus: 'Mulus', normal: 'Normal, ada lecet', kendala: 'Ada kendala' };
  const LENGKAP = { charger: 'Charger', dus: 'Dus', nota: 'Nota pembelian' };
  // "lagi jalan": belum diputusin, atau udah dibeli tapi belum dimasukin ke stok
  const aktif = (o) => o.status === 'baru' || o.status === 'ditawar' || (o.status === 'dibeli' && !o.keStok);

  const semua = () => { const l = Store.LS.get(K, []); return Array.isArray(l) ? l : []; };
  const simpan = (l) => { Store.LS.set(K, l.slice(-MAKS)); banner(); };
  const kat = () => (App.Katalog ? App.Katalog : null);
  /** katalog sudah diterbitkan dari HP ini (punya alamat & kunci) */
  const siap = () => { const k = kat(); if (!k) return false; const c = k.cfg(); return !!(k.alamat() && c.kunci && c.at); };
  const linkForm = () => (kat() && kat().alamat() ? kat().alamat() + '/jual' : '');

  async function panggil(path, opt) {
    const res = await fetch(kat().alamat() + path, Object.assign({ cache: 'no-store' }, opt, { headers: Object.assign({ 'X-Katalog-Kunci': kat().cfg().kunci }, (opt && opt.headers) || {}) }));
    let b = null; try { b = await res.json(); } catch (e) { /* bukan JSON */ }
    if (!res.ok) throw new Error(res.status === 404 ? 'Server katalog belum versi terbaru. Deploy ulang worker-nya dulu.' : (b && b.error) || `Server menolak (${res.status}).`);
    return b || {};
  }

  let jalan = null;
  /** tarik penawaran baru dari server; balikin jumlah yang baru masuk */
  function tarik(diam) {
    if (jalan) return jalan;
    if (!siap()) return Promise.resolve(0);
    jalan = (async () => {
      const r = await panggil('/api/katalog/jual');
      const list = Array.isArray(r.list) ? r.list : [];
      const l = semua(), ada = new Set(l.map((x) => x.id));
      let n = 0;
      list.forEach((x) => { if (!x || !x.id || ada.has(x.id)) return; l.push(Object.assign({}, x, { status: 'baru' })); ada.add(x.id); n++; });
      if (n) simpan(l);
      Store.LS.set(K_AT, Date.now());
      // udah aman di HP → hapus dari server
      if (list.length) await panggil('/api/katalog/jual/hapus', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids: list.map((x) => x.id) }) }).catch(() => {});
      if (n && !diam) App.toast(`📥 ${n} penawaran jual laptop baru`);
      return n;
    })().finally(() => { jalan = null; });
    return jalan;
  }
  function tarikKalauPerlu() {
    if (!siap() || (App.modePosting && App.modePosting())) return;
    if (Date.now() - (Number(Store.LS.get(K_AT, 0)) || 0) < JEDA) return;
    tarik().catch(() => { /* offline: coba lagi nanti */ });
  }

  // ---------- banner di tab Stok ----------
  function banner() {
    const b = $('#twBanner'); if (!b) return;
    const l = semua(), nBaru = l.filter((x) => x.status === 'baru').length, nAktif = l.filter(aktif).length;
    b.hidden = !nAktif;
    if (nAktif) b.querySelector('.tj-bn-t').textContent = nBaru ? `${nBaru} penawaran jual laptop baru` : `${nAktif} penawaran jual laptop lagi jalan`;
  }

  // ---------- daftar ----------
  const hariLalu = (t) => { const a = new Date(t), b = new Date(); a.setHours(0, 0, 0, 0); b.setHours(0, 0, 0, 0); const n = Math.round((b - a) / 864e5); return n <= 0 ? 'hari ini' : n === 1 ? 'kemarin' : `${n} hari lalu`; };
  const kode = (o) => 'J-' + String(o.id || '').slice(1).toUpperCase();
  function kartu(o) {
    const spek = [o.prosesor, o.ram, o.simpan].filter(Boolean).join(' • ');
    const ds = [o.kondisi && KONDISI[o.kondisi], (o.lengkap || []).length ? 'Kelengkapan: ' + o.lengkap.map((x) => LENGKAP[x] || x).join(', ') : ''].filter(Boolean).join(' • ');
    const pj = [o.nama, o.kota, hariLalu(o.t), kode(o)].filter(Boolean).map(esc).join(' • ');
    const tawar = o.status === 'ditawar' || o.status === 'dibeli';
    return `<div class="tj-it st-${esc(o.status)}" data-id="${esc(o.id)}">
      <div class="tj-top"><b class="tj-nm">${esc(o.laptop)}</b><span class="tj-st">${esc((ST.find((s) => s[0] === o.status) || ST[0])[1])}</span></div>
      ${spek ? `<div class="tj-sp">${esc(spek)}</div>` : ''}
      ${ds ? `<div class="tj-ds">${esc(ds)}</div>` : ''}
      ${o.minus ? `<div class="tj-ds tj-minus"><b>Kendala:</b> ${esc(o.minus)}</div>` : ''}
      ${o.catatan ? `<div class="tj-ds"><b>Catatan:</b> ${esc(o.catatan)}</div>` : ''}
      <div class="tj-hg">${o.harga ? `Harga minta <b>${esc(rp(o.harga))}</b>` : '<span class="muted">Belum sebut harga</span>'}</div>
      <div class="tj-pj">${pj}</div>
      <div class="tj-seg" role="group" aria-label="Status penawaran">${ST.map(([v, t]) => `<button type="button" data-st="${v}" class="${o.status === v ? 'on' : ''}" aria-pressed="${o.status === v}">${t}</button>`).join('')}</div>
      ${tawar ? `<label class="tj-tw">Harga dari lu <input type="text" inputmode="numeric" data-tawar value="${o.tawar ? esc(Number(o.tawar).toLocaleString('id-ID')) : ''}" placeholder="Rp"></label>` : ''}
      <div class="tj-bt">
        <button type="button" class="btn green small" data-wa>💬 Chat WA</button>
        ${o.status === 'dibeli' ? '<button type="button" class="btn navy small" data-stok>📦 Masukin ke Stok</button>' : ''}
        <button type="button" class="btn ghost small tj-del" data-del aria-label="Hapus penawaran">🗑</button>
      </div>
    </div>`;
  }
  let filter = 'aktif';
  function isi(root) {
    const l = semua().slice().sort((a, b) => (b.t || 0) - (a.t || 0));
    const lihat = filter === 'aktif' ? l.filter(aktif) : l;
    const nA = l.filter(aktif).length;
    root.querySelector('#twChips').innerHTML = `<button type="button" class="chip-btn ${filter === 'aktif' ? 'active' : ''}" data-f="aktif">Lagi jalan (${nA})</button><button type="button" class="chip-btn ${filter === 'semua' ? 'active' : ''}" data-f="semua">Semua (${l.length})</button>`;
    root.querySelector('#twList').innerHTML = lihat.length ? lihat.map(kartu).join('')
      : `<p class="hint tj-kosong">${l.length ? 'Gak ada penawaran yang lagi jalan.' : 'Belum ada penawaran. Bagikan link form jual ke medsos atau status WA.'}</p>`;
  }
  function pesanWA(o) {
    const toko = (App.TOKO && App.TOKO.nama) || 'Laptop Bengkulu';
    const nm = String(o.nama || '').trim().split(/\s+/)[0];
    return o.en
      ? `Hello ${nm}, this is ${toko}. Thank you for offering your ${o.laptop} (code ${kode(o).slice(2)}). Could you send 3–5 photos of it (front, back, screen on, keyboard)? 🙏`
      : `Halo kak ${nm}, saya dari ${toko}. Makasih udah nawarin ${o.laptop} (kode ${kode(o).slice(2)}). Boleh kirim 3–5 foto laptopnya (depan, belakang, layar nyala, keyboard)? 🙏`;
  }
  function keStok(o) {
    if (!App.StokTab || !App.StokTab.tambahDari) return;
    App.closeSheet && App.closeSheet();
    App.show('stok');
    const modal = Number(o.tawar) || 0;
    App.StokTab.tambahDari({ nama: o.laptop, kondisi: '(2ND)', hargaModal: modal, harga: modal && App.hargaOtomatis ? App.hargaOtomatis(modal) : 0,
      sumber: { jenis: 'konsumen', nama: o.nama || '', wa: o.wa || '' }, spek: { Prosesor: o.prosesor || '', RAM: o.ram || '', Penyimpanan: o.simpan || '' } });
  }
  function buka() {
    const link = linkForm();
    App.sheet('📥 Penawaran Jual Laptop', `
      <div class="tj-head"><div class="chips" id="twChips"></div><button type="button" class="btn ghost small" id="twCek" ${siap() ? '' : 'disabled'}>↻ Cek baru</button></div>
      ${siap() ? '' : '<p class="hint">Terbitkan Katalog Online dulu (Opsi → Katalog Online). Form jual ikut alamat katalog lu.</p>'}
      <div id="twList" class="tj-list"></div>
      <div class="tj-link">${link ? `<p class="hint">Link form jual (ada juga di bawah katalog): <b class="tj-url">${esc(link.replace(/^https?:\/\//, ''))}</b></p><div class="action-row"><button type="button" class="btn ghost small" id="twSalin2">🔗 Salin Link Form</button></div>` : ''}
      <p class="hint">Penawaran disimpan di HP ini (ikut backup). Foto laptopnya dikirim penjual lewat WhatsApp.</p></div>`,
    (root) => {
      isi(root);
      const ubah = (id, fn) => { const l = semua(); const o = l.find((x) => x.id === id); if (!o) return; fn(o, l); simpan(l); };
      root.addEventListener('click', (e) => {
        const f = e.target.closest('[data-f]'); if (f) { filter = f.dataset.f; isi(root); return; }
        const it = e.target.closest('.tj-it'); if (!it) return;
        const id = it.dataset.id, o = semua().find((x) => x.id === id); if (!o) return;
        const st = e.target.closest('[data-st]');
        if (st) { if (o.status !== st.dataset.st) { ubah(id, (x) => { x.status = st.dataset.st; x.ubahAt = Date.now(); }); isi(root); } return; }
        if (e.target.closest('[data-wa]')) { App.openWA(pesanWA(o), o.wa); if (o.status === 'baru') { ubah(id, (x) => { x.status = 'ditawar'; }); isi(root); } return; }
        if (e.target.closest('[data-stok]')) { ubah(id, (x) => { x.keStok = Date.now(); }); keStok(o); return; }
        if (e.target.closest('[data-del]')) { if (!confirm(`Hapus penawaran ${o.laptop} dari ${o.nama}?`)) return; simpan(semua().filter((x) => x.id !== id)); isi(root); App.toast('Penawaran dihapus'); }
      });
      root.addEventListener('change', (e) => {
        const inp = e.target.closest('[data-tawar]'); if (!inp) return;
        const id = inp.closest('.tj-it').dataset.id, v = App.num(inp.value);
        ubah(id, (x) => { x.tawar = v || 0; });
        inp.value = v ? v.toLocaleString('id-ID') : '';
      });
      const cek = root.querySelector('#twCek');
      if (cek) cek.addEventListener('click', async () => {
        cek.disabled = true; cek.textContent = 'Ngecek…';
        try { const n = await tarik(true); App.toast(n ? `📥 ${n} penawaran baru` : 'Belum ada penawaran baru'); isi(root); } catch (e) { App.toast(e.message || 'Gagal ngecek penawaran'); }
        cek.disabled = false; cek.textContent = '↻ Cek baru';
      });
      const s2 = root.querySelector('#twSalin2'); if (s2) s2.addEventListener('click', () => kat().salin(linkForm(), 'Link form jual disalin'));
      if (siap()) tarik(true).then((n) => { if (n && root.isConnected) isi(root); }).catch(() => {});
    });
  }

  function init() {
    const b = $('#twBanner'); if (b) b.addEventListener('click', buka);
    const tb = $('#twBuka'); if (tb) tb.addEventListener('click', buka);
    const ts = $('#twSalin');
    if (ts) ts.addEventListener('click', () => { if (linkForm()) kat().salin(linkForm(), 'Link form jual disalin'); else App.toast('Isi alamat katalog & terbitkan dulu'); });
    banner();
    setTimeout(tarikKalauPerlu, 4000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') tarikKalauPerlu(); });
  }
  init();
  App.Tawaran = { buka, tarik, semua, banner, linkForm, KEY: K };
})();
