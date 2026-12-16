/* Balas Cepat: jawaban siap salin buat pertanyaan pembeli yang sering muncul di chat
 * (masih ada?, nego, lokasi, garansi, cara bayar, spek & foto), dengan nama unit & harga sudah terisi.
 * Template bisa diubah (lb_balas, ikut backup). Isian: {nama} {kondisi} {harga} {spek} {spekList} {garansi} {link} {lokasi} {bayar} {mirip} */
(function () {
  const { esc, rp, toast } = App;
  const KEY = 'lb_balas';
  const TOPIK = [['ada', 'Masih ada?'], ['nego', 'Nego'], ['lokasi', 'Lokasi'], ['garansi', 'Garansi'], ['bayar', 'Cara bayar'], ['spek', 'Spek & foto']];
  const DEF = {
    tempat: 'Bengkulu',
    ada: 'Masih ada kak, {nama} {kondisi} ready. Harganya {harga} ({garansi}). Mau lihat langsung, atau saya kirim foto & videonya dulu? 🙏',
    dipesan: 'Maaf kak, {nama} {kondisi} lagi dipesan orang (udah DP). Kalau batal nanti saya kabari ya. Mau saya carikan unit lain yang mirip? 🙏',
    laku: 'Maaf kak, {nama} {kondisi} udah laku. Ada unit lain yang mirip:\n{mirip}\nMau saya kirim foto salah satunya? 🙏',
    lakuKosong: 'Maaf kak, {nama} {kondisi} udah laku. Nanti kalau ada unit serupa saya kabari ya 🙏',
    nego: 'Harga {harga} udah harga pas kak. Tapi kalau kakak serius ambil, boleh ngobrol dikit 😊',
    lokasi: 'Kami di {lokasi} kak. Kalau mau lihat unitnya langsung, kabari dulu jamnya ya biar unitnya disiapin 🙏',
    garansi: '{nama} ini {garansi} kak, dihitung dari tanggal beli di nota. Kalau ada kendala selama masa garansi, langsung hubungi kami ya 🙏',
    garansiNon: '{nama} ini non garansi kak, jadi silakan dicek dulu sebelum dibayar ya 🙏',
    bayar: 'Pembayarannya bisa {bayar} kak 🙏',
    spek: '*{nama} {kondisi}*\n{spekList}\nHarga {harga} ({garansi}){link}',
  };
  const NAMA_TPL = {
    ada: 'Masih ada? (unit ready)', dipesan: 'Masih ada? (unit lagi di-DP)', laku: 'Masih ada? (udah laku, ada unit mirip)', lakuKosong: 'Masih ada? (udah laku, gak ada yang mirip)',
    nego: 'Nego', lokasi: 'Lokasi', garansi: 'Garansi', garansiNon: 'Garansi (unit non garansi)', bayar: 'Cara bayar', spek: 'Spek & foto',
  };
  const cfg = () => Object.assign({}, DEF, Store.LS.get(KEY, {}) || {});

  const garansiKecil = (it) => (it.garansi === 'non' ? 'non garansi' : `garansi ${it.garansi === '3' ? 3 : 1} bulan`);
  function caraBayar() {
    const rk = Store.LS.get('dev_rekening', {}) || {};
    const l = ['tunai', rk.bank ? `transfer ${rk.bank}` : 'transfer bank'];
    if (Store.LS.get('dev_qris_img', '')) l.push('QRIS');
    return l.length > 2 ? `${l.slice(0, -1).join(', ')}, atau ${l[l.length - 1]}` : l.join(' atau ');
  }
  function miripList(it) {
    if (!App.Katalog || !App.Katalog.mirip || App.kat(it) !== 'laptop') return [];
    const ready = App.Stok.all().filter((x) => App.kat(x) === 'laptop' && App.tersedia(x) && !x.dipesanAt);
    const byId = new Map(ready.map((x) => [String(x.id).toLowerCase(), x]));
    return (App.Katalog.mirip(it, ready) || []).map((k) => byId.get(String(k).toLowerCase())).filter(Boolean).slice(0, 3);
  }
  function isi(tpl, it) {
    const link = App.Katalog && App.Katalog.linkUnit ? App.Katalog.linkUnit(it) : '';
    const map = {
      nama: it.nama || '', kondisi: it.kondisi || '', harga: rp(it.harga), spek: App.spekPendek(it) || '',
      spekList: (it.specs || []).filter((s) => s && String(s.value || '').trim()).map((s) => `• ${s.label ? s.label + ': ' : ''}${s.value}`).join('\n'),
      garansi: garansiKecil(it), link: link ? `\nFoto lengkap: ${link}` : '', lokasi: cfg().tempat || DEF.tempat, bayar: caraBayar(),
      mirip: miripList(it).map((x) => `• ${[x.nama, x.kondisi].filter(Boolean).join(' ')} – ${rp(x.harga)}`).join('\n'),
    };
    return String(tpl || '').replace(/\{(\w+)\}/g, (m, k) => (k in map ? map[k] : m)).replace(/[ \t]+\n/g, '\n').replace(/ {2,}/g, ' ').trim();
  }
  /** template yang dipakai untuk topik ini, sesuai keadaan unit */
  function kunciTopik(it, topik) {
    if (topik === 'ada') {
      if (it.status === 'terjual' || (App.kat(it) !== 'laptop' && !App.tersedia(it))) return miripList(it).length ? 'laku' : 'lakuKosong';
      if (it.dipesanAt) return 'dipesan';
      return 'ada';
    }
    if (topik === 'garansi' && it.garansi === 'non') return 'garansiNon';
    return topik;
  }
  const teks = (it, topik) => isi(cfg()[kunciTopik(it, topik)], it);

  function buka(it, topik0) {
    if (!it) return;
    let topik = topik0 || 'ada';
    const negoInfo = () => {
      if (App.modePosting()) return '';
      const min = Number(it.hargaMin) || 0, modal = Number(it.hargaModal) || 0;
      if (!min && !modal) return '';
      return `Catatan buat lu (gak ikut terkirim): ${min ? `harga terendah ${rp(min)}` : ''}${min && modal ? ', ' : ''}${modal ? `modal ${rp(modal)}` : ''}.`;
    };
    App.sheet('💬 Balas Chat: ' + [it.nama, it.kondisi].filter(Boolean).join(' '), `
      <div class="bl-chips" id="blTopik">${TOPIK.map(([k, l]) => `<button type="button" class="chip-btn${k === topik ? ' active' : ''}" data-t="${k}">${l}</button>`).join('')}</div>
      <label>Jawaban (boleh diedit sebelum dikirim)</label>
      <textarea id="blOut" rows="7"></textarea>
      <p class="hint bl-nego owner-only" id="blNego" hidden></p>
      <div class="action-row">
        <button type="button" class="btn navy" id="blCopy">📋 Salin</button>
        <button type="button" class="btn green" id="blWA">Kirim ke WA</button>
      </div>
      <button type="button" class="btn ghost small pos-no" id="blAtur">✏️ Ubah template jawaban</button>`, (root, close) => {
      const out = root.querySelector('#blOut'), ng = root.querySelector('#blNego');
      const gen = () => {
        out.value = teks(it, topik);
        const n = topik === 'nego' ? negoInfo() : '';
        ng.hidden = !n; ng.textContent = n;
        root.querySelectorAll('#blTopik button').forEach((b) => b.classList.toggle('active', b.dataset.t === topik));
      };
      root.querySelector('#blTopik').addEventListener('click', (e) => { const b = e.target.closest('button[data-t]'); if (b) { topik = b.dataset.t; gen(); } });
      root.querySelector('#blCopy').addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(out.value); toast('Jawaban disalin, tempel di chat'); } catch (e) { out.select(); toast('Tekan lama teksnya lalu Salin'); }
      });
      root.querySelector('#blWA').addEventListener('click', () => App.openWA(out.value));
      root.querySelector('#blAtur').addEventListener('click', () => { close(); atur(() => buka(App.Stok.get(it.id) || it, topik)); });
      gen();
    });
  }

  function atur(balik) {
    const c = cfg();
    const urut = ['ada', 'dipesan', 'laku', 'lakuKosong', 'nego', 'lokasi', 'garansi', 'garansiNon', 'bayar', 'spek'];
    App.sheet('✏️ Template Balas Chat', `<div class="bl-atur">
      <p class="hint">Kode isian: {nama} {kondisi} {harga} {spek} {spekList} {garansi} {link} {lokasi} {bayar} {mirip}. {bayar} diambil dari Info Rekening &amp; QRIS, {link} dari Katalog Online.</p>
      <label>Lokasi toko (isi {lokasi})</label><input id="blTempat" type="text" value="${esc(c.tempat || '')}" placeholder="mis. Pondok Kelapa, Bengkulu Tengah">
      ${urut.map((k) => `<h4>${esc(NAMA_TPL[k])}</h4><textarea data-k="${k}" rows="3">${esc(c[k])}</textarea>`).join('')}
      <div class="action-row"><button type="button" class="btn navy" id="blSimpan">💾 Simpan</button><button type="button" class="btn ghost" id="blReset">Kembalikan bawaan</button></div>
    </div>`, (root, close) => {
      root.querySelector('#blSimpan').addEventListener('click', () => {
        const baru = { tempat: root.querySelector('#blTempat').value.trim() || DEF.tempat };
        root.querySelectorAll('textarea[data-k]').forEach((t) => { const v = t.value.trim(); if (v && v !== DEF[t.dataset.k]) baru[t.dataset.k] = v; });
        if (baru.tempat === DEF.tempat) delete baru.tempat;
        if (Object.keys(baru).length) Store.LS.set(KEY, baru); else Store.LS.del(KEY);
        toast('Template balas chat disimpan'); close(); if (balik) balik();
      });
      root.querySelector('#blReset').addEventListener('click', () => {
        if (!window.confirm('Kembalikan semua template balas chat ke bawaan?')) return;
        Store.LS.del(KEY); toast('Template dikembalikan ke bawaan'); close(); if (balik) balik();
      });
    });
  }

  App.Balas = { buka, atur, teks, isi, kunciTopik, caraBayar, cfg, DEF, TOPIK, KEY };
})();
