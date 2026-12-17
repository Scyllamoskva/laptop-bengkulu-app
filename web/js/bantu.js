/* Bantuan pemakai:
 *  1. Mode Posting: tampilan ringkas untuk yang bantu posting ke medsos (Poster, Alat Promosi, Stok).
 *     Harga modal, laba, Nota, CCTV, keuangan, hapus barang & Opsi selain Tampilan disembunyikan.
 *     Kembali ke Lengkap pakai PIN pemilik (terpisah dari kata sandi masuk), atau kode cadangan bila lupa PIN.
 *     Disimpan per HP (dev_), jadi HP pemilik tidak ikut berubah. Ini kunci ringan, bukan pengaman penuh.
 *  2. Calon pembeli: catat yang nanya unit + pengingat follow up.
 *  3. Panduan singkat saat pertama dibuka (bisa dibuka lagi dari Opsi).
 *  4. Tombol "?" kecil: penjelasan singkat tiap bagian. */
(function () {
  const { $, esc, rp, toast } = App;

  // ---------------- 1. Mode Posting ----------------
  const PIN_KEY = 'dev_mode_pin';
  const SALAH_KEY = 'dev_mode_salah';
  const ITER = 150000;
  const enc = new TextEncoder();
  const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  async function derive(teks, salt, iter) {
    const key = await crypto.subtle.importKey('raw', enc.encode(teks), 'PBKDF2', false, ['deriveBits']);
    return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: unb64(salt), iterations: iter, hash: 'SHA-256' }, key, 256));
  }
  async function buatHash(teks) {
    const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    return { salt, iter: ITER, hash: await derive(teks, salt, ITER) };
  }
  const cocokHash = async (teks, h) => !!h && (await derive(teks, h.salt, h.iter || ITER)) === h.hash;
  /** kode cadangan 8 huruf/angka tanpa yang mirip (0/O, 1/I/L) */
  function kodeCadangan() {
    const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    const r = crypto.getRandomValues(new Uint8Array(8));
    const k = [...r].map((x) => A[x % A.length]).join('');
    return k.slice(0, 4) + '-' + k.slice(4);
  }
  const normKode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

  function terapkanMode() {
    const pos = App.modePosting();
    document.body.classList.toggle('mode-posting', pos);
    document.querySelectorAll('#modeSeg button').forEach((b) => b.classList.toggle('active', b.dataset.m === (pos ? 'posting' : 'lengkap')));
    $('#modeInfo').innerHTML = pos
      ? 'Mode Posting aktif di HP ini: hanya Poster, Alat Promosi &amp; Stok. Harga modal, laba, Nota, CCTV &amp; keuangan disembunyikan. Kembali ke Lengkap pakai PIN pemilik.'
      : '<b>Mode Posting</b> buat yang bantu posting ke medsos: cuma Poster, Alat Promosi &amp; Stok, tanpa harga modal, laba, Nota, CCTV &amp; keuangan. Berlaku di HP ini saja.';
    if (pos && !App.bolehTab(App.currentTab)) App.show('poster');
    document.dispatchEvent(new CustomEvent('modechange'));
  }

  function nyalakanSheet() {
    App.sheet('Nyalakan Mode Posting', `
      <p>HP ini akan cuma menampilkan <b>Poster</b>, <b>Alat Promosi</b> &amp; <b>Stok</b>. Harga modal, laba, Nota, CCTV, keuangan, hapus barang &amp; sebagian Opsi disembunyikan.</p>
      <p class="hint">Buat PIN pemilik untuk kembali ke mode Lengkap. Pakai PIN yang <b>beda</b> dari kata sandi masuk aplikasi, dan jangan dikasih tahu ke yang bantu posting.</p>
      <label>PIN pemilik (min. 4 angka)</label><input id="mpPin1" type="password" inputmode="numeric" autocomplete="new-password" maxlength="12">
      <label>Ulangi PIN</label><input id="mpPin2" type="password" inputmode="numeric" autocomplete="new-password" maxlength="12">
      <p class="hint bad" id="mpErr" hidden></p>
      <div class="action-row"><button type="button" class="btn navy" id="mpOk">📢 Nyalakan</button></div>`, (root, close) => {
      const err = (t) => { const e = root.querySelector('#mpErr'); e.hidden = !t; e.textContent = t || ''; };
      root.querySelector('#mpOk').addEventListener('click', async () => {
        const p1 = root.querySelector('#mpPin1').value.trim(), p2 = root.querySelector('#mpPin2').value.trim();
        if (!/^\d{4,12}$/.test(p1)) { err('PIN minimal 4 angka (angka saja).'); return; }
        if (p1 !== p2) { err('PIN kedua tidak sama.'); return; }
        const btn = root.querySelector('#mpOk'); btn.disabled = true; btn.textContent = 'Menyiapkan…';
        const kode = kodeCadangan();
        Store.LS.set(PIN_KEY, { pin: await buatHash(p1), cadangan: await buatHash(normKode(kode)), at: Date.now() });
        Store.LS.del(SALAH_KEY);
        close();
        App.sheet('Simpan kode cadangan', `
          <p>Kalau lupa PIN, mode Lengkap bisa dibuka pakai kode ini:</p>
          <p class="kode-cad">${esc(kode)}</p>
          <p class="hint">Foto atau catat di HP pemilik, jangan di HP ini. Kode ini cuma muncul sekali.</p>
          <div class="action-row"><button type="button" class="btn navy" id="mpLanjut">Sudah dicatat, nyalakan</button></div>`, (r2, close2) => {
          r2.querySelector('#mpLanjut').addEventListener('click', () => {
            close2();
            Store.LS.set(App.MODE_KEY, 'posting');
            terapkanMode();
            toast('Mode Posting aktif di HP ini');
          });
        });
      });
    });
  }

  function matikanSheet() {
    const data = Store.LS.get(PIN_KEY, null);
    App.sheet('Kembali ke mode Lengkap', `
      <div id="mpPinBox"><label>PIN pemilik</label><input id="mpPin" type="password" inputmode="numeric" autocomplete="off" maxlength="12"></div>
      <div id="mpKodeBox" hidden><label>Kode cadangan (8 huruf/angka)</label><input id="mpKode" type="text" autocapitalize="characters" autocomplete="off" maxlength="12" placeholder="XXXX-XXXX"></div>
      <p class="hint bad" id="mpErr" hidden></p>
      <div class="action-row"><button type="button" class="btn navy" id="mpOk">Buka mode Lengkap</button><button type="button" class="linkbtn" id="mpLupa">Lupa PIN?</button></div>`, (root, close) => {
      let pakaiKode = false;
      const err = (t) => { const e = root.querySelector('#mpErr'); e.hidden = !t; e.textContent = t || ''; };
      root.querySelector('#mpLupa').addEventListener('click', () => {
        pakaiKode = !pakaiKode;
        root.querySelector('#mpPinBox').hidden = pakaiKode; root.querySelector('#mpKodeBox').hidden = !pakaiKode;
        root.querySelector('#mpLupa').textContent = pakaiKode ? 'Pakai PIN' : 'Lupa PIN?';
        err(pakaiKode ? 'Masukkan kode cadangan yang muncul waktu Mode Posting dinyalakan.' : '');
      });
      root.querySelector('#mpOk').addEventListener('click', async () => {
        const s = Store.LS.get(SALAH_KEY, null) || { n: 0, t: 0 };
        const tunggu = s.n >= 5 ? Math.ceil((s.t + 60000 - Date.now()) / 1000) : 0;
        if (tunggu > 0) { err(`Terlalu banyak salah. Coba lagi ${tunggu} detik lagi.`); return; }
        const isi = pakaiKode ? normKode(root.querySelector('#mpKode').value) : root.querySelector('#mpPin').value.trim();
        if (!isi) return;
        const ok = data && (pakaiKode ? await cocokHash(isi, data.cadangan) : await cocokHash(isi, data.pin));
        if (!ok) {
          const n = s.n >= 5 ? 1 : s.n + 1;
          Store.LS.set(SALAH_KEY, { n, t: Date.now() });
          err(pakaiKode ? 'Kode cadangan salah.' : n >= 5 ? 'PIN salah 5 kali. Tunggu 1 menit.' : 'PIN salah.');
          return;
        }
        Store.LS.set(SALAH_KEY, null);
        Store.LS.set(PIN_KEY, null);
        Store.LS.set(App.MODE_KEY, 'lengkap');
        close(); terapkanMode();
        toast('Mode Lengkap aktif');
      });
    });
  }

  document.querySelectorAll('#modeSeg button').forEach((b) => b.addEventListener('click', () => {
    const mau = b.dataset.m, pos = App.modePosting();
    if (mau === 'posting' && !pos) nyalakanSheet();
    else if (mau === 'lengkap' && pos) matikanSheet();
  }));
  terapkanMode();

  // ---------------- 2. Calon pembeli + pengingat follow up ----------------
  const CALON_KEY = 'lb_calon';
  const tglISO = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
  const hariIni = () => tglISO(Date.now());
  const semua = () => Store.LS.get(CALON_KEY, []) || [];
  const simpan = (L) => { Store.LS.set(CALON_KEY, L); renderBanner(); };
  const tglPendek = (iso) => { try { return new Date(iso + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }); } catch (e) { return iso; } };

  function form(it) {
    App.sheet('Catat yang nanya', `
      <p class="hint">Unit: <b>${esc(it.nama)}${it.kondisi ? ' ' + esc(it.kondisi) : ''}</b></p>
      <label>Nama</label><input id="clNama" type="text" placeholder="mis. Rina (FB)">
      <label>Nomor WA <small class="muted">opsional</small></label><input id="clWa" type="tel" inputmode="tel" placeholder="08…">
      <label>Catatan</label><input id="clCat" type="text" placeholder="mis. nanya bisa nego, mau lihat Sabtu">
      <label>Ingatkan follow up tanggal</label><input id="clIngat" type="date" value="${tglISO(Date.now() + 2 * 864e5)}">
      <div class="action-row"><button type="button" class="btn navy" id="clOk">Simpan</button></div>`, (root, close) => {
      if (App.Kontak) App.Kontak.pasang(root.querySelector('#clNama'), root.querySelector('#clWa'));
      root.querySelector('#clOk').addEventListener('click', () => {
        const nama = root.querySelector('#clNama').value.trim();
        if (!nama) { toast('Isi nama yang nanya'); return; }
        const L = semua();
        L.unshift({ id: Store.uid(), stokId: it.id, unit: it.nama + (it.kondisi ? ' ' + it.kondisi : ''), nama,
          wa: root.querySelector('#clWa').value.trim(), catatan: root.querySelector('#clCat').value.trim(),
          ingat: root.querySelector('#clIngat').value || hariIni(), dibuat: Date.now(), selesai: false });
        simpan(L); close();
        toast(`Dicatat • diingatkan ${tglPendek(L[0].ingat)}`);
      });
    });
  }
  const unitOf = (c) => (c.stokId ? App.Stok.get(c.stokId) : null);
  const laku = (c) => { const u = unitOf(c); return !u || u.status === 'terjual'; };
  const perlu = () => semua().filter((c) => !c.selesai && (c.ingat <= hariIni() || laku(c)));
  function teksWA(c) {
    const u = unitOf(c);
    if (u && u.status !== 'terjual') {
      return `Halo ${c.nama}, kemarin sempat tanya ${u.nama}${u.kondisi ? ' ' + u.kondisi : ''} di ${App.TOKO.nama}. Unitnya masih ada${u.harga ? `, harganya ${rp(u.harga)}` : ''}. Mau lihat langsung, atau saya kirim foto & videonya dulu? 🙏`;
    }
    return `Halo ${c.nama}, ${c.unit} yang kemarin ditanya sudah laku. Ada beberapa unit lain yang mirip di ${App.TOKO.nama}, mau saya kirim pilihannya? 🙏`;
  }
  function daftarSheet() {
    const L = semua().filter((c) => !c.selesai).sort((a, b) => (laku(b) - laku(a)) || String(a.ingat).localeCompare(String(b.ingat)));
    App.sheet('Calon pembeli', L.length ? `<div class="cl-list">${L.map((c) => {
      const jatuh = c.ingat <= hariIni();
      return `<div class="cl-it" data-id="${esc(c.id)}">
        <div><b>${esc(c.nama)}</b> • ${esc(c.unit)}${laku(c) ? ' <span class="rw-st b">sudah laku</span>' : ''}</div>
        ${c.catatan ? `<div class="hint">${esc(c.catatan)}</div>` : ''}
        <div class="hint">${jatuh ? '🔔 Waktunya follow up' : 'Follow up ' + esc(tglPendek(c.ingat))}</div>
        <div class="cl-act">${c.wa ? '<button type="button" class="btn small green" data-c="wa">💬 WA</button>' : ''}
          <button type="button" class="btn small ghost" data-c="besok">Besok lagi</button>
          <button type="button" class="btn small ghost" data-c="selesai">Selesai</button></div></div>`;
    }).join('')}</div>` : '<p class="hint">Belum ada calon pembeli yang dicatat. Catat dari menu <b>Lainnya</b> di tiap unit Stok.</p>', (root, close) => {
      root.addEventListener('click', (e) => {
        const b = e.target.closest('[data-c]'); if (!b) return;
        const id = b.closest('[data-id]').dataset.id;
        const all = semua(); const c = all.find((x) => x.id === id); if (!c) return;
        if (b.dataset.c === 'wa') { App.openWA(teksWA(c), c.wa); c.ingat = tglISO(Date.now() + 2 * 864e5); simpan(all); return; }
        if (b.dataset.c === 'besok') c.ingat = tglISO(Date.now() + 864e5);
        if (b.dataset.c === 'selesai') c.selesai = true;
        simpan(all); close(); if (perlu().length || semua().some((x) => !x.selesai)) daftarSheet();
      });
    });
  }
  function renderBanner() {
    const el = $('#calonBanner'); if (!el) return;
    const n = perlu().length, buka = semua().filter((c) => !c.selesai).length;
    el.hidden = !buka;
    el.innerHTML = buka ? `<button type="button" class="calon-bn ${n ? 'on' : ''}" id="calonBuka">🔔 ${n ? `${n} calon pembeli perlu di-follow up` : `${buka} calon pembeli dicatat`}<span>Lihat</span></button>` : '';
  }
  $('#calonBanner').addEventListener('click', (e) => { if (e.target.closest('#calonBuka')) daftarSheet(); });
  document.addEventListener('stokchange', renderBanner);
  document.addEventListener('tabshow', (e) => { if (e.detail === 'stok') renderBanner(); });
  document.addEventListener('datarestored', renderBanner);
  document.addEventListener('syncapplied', renderBanner);
  renderBanner();
  App.Calon = { form, daftar: daftarSheet, semua };

  // ---------------- 3. Panduan singkat ----------------
  const TUR_KEY = 'dev_tur_selesai';
  const SLIDE = [
    { ic: '🖼️', t: 'Poster', d: 'Pilih unit dari Stok, poster jadi otomatis. Ada 5 jenis: Satuan, Katalog, Sekaligus, Banding & Testimoni. Simpan ke galeri atau langsung bagikan.' },
    { ic: '📢', t: 'Alat Promosi', d: 'Di bawah poster: Teks Jualan siap salin, Label harga QR, Kartu nama QR, dan Video poster. Kartu "Posting hari ini" di atas menunjukkan unit yang lama tidak diposting.' },
    { ic: '📦', t: 'Stok', d: 'Semua barang ada di sini. Cari, ketuk unit untuk Edit, Poster, WA atau tandai SOLD. Menu Lainnya: catat yang nanya unit itu.' },
    { ic: '🧾', t: 'Nota & Servis', d: 'Bikin nota jual atau servis, kirim ke WA. Riwayat & rekap 7 hari ada di bawahnya.', lengkap: true },
    { ic: '📹', t: 'CCTV', d: 'Bikin penawaran pasang CCTV dari paket 2 / 4 / 8 kamera, atau jasa pasang aja kalau pelanggan beli alat sendiri.', lengkap: true },
    { ic: '⚙️', t: 'Opsi', d: 'Tampilan, backup, sinkron antar HP, dan Mode Posting untuk yang bantu posting.', posting: 'Atur tampilan dan sinkron stok dari HP pemilik.' },
    { ic: '❓', t: 'Bingung?', d: 'Ketuk tombol ? kecil di tiap bagian untuk penjelasan singkat. Panduan ini bisa dibuka lagi dari Opsi.' },
  ];
  function tur() {
    const pos = App.modePosting();
    const S = SLIDE.filter((s) => !(pos && s.lengkap));
    let i = 0;
    const wrap = document.createElement('div');
    wrap.className = 'tur-wrap';
    const tutup = () => { wrap.remove(); Store.LS.set(TUR_KEY, Date.now()); };
    const draw = () => {
      const s = S[i];
      wrap.innerHTML = `<div class="tur" role="dialog" aria-modal="true" aria-label="Panduan singkat">
        <div class="tur-ic">${s.ic}</div><h3>${esc(s.t)}</h3><p>${esc(pos && s.posting ? s.posting : s.d)}</p>
        <div class="tur-dot">${S.map((_, k) => `<span class="${k === i ? 'on' : ''}"></span>`).join('')}</div>
        <div class="tur-act"><button type="button" class="linkbtn" data-t="skip">${i === S.length - 1 ? '' : 'Lewati'}</button>
          <button type="button" class="btn navy small" data-t="next">${i === S.length - 1 ? 'Mulai pakai' : 'Lanjut'}</button></div></div>`;
    };
    wrap.addEventListener('click', (e) => {
      const b = e.target.closest('[data-t]'); if (!b) return;
      if (b.dataset.t === 'skip' || i === S.length - 1) tutup(); else { i++; draw(); }
    });
    draw();
    document.body.appendChild(wrap);
  }
  $('#btnTur').addEventListener('click', tur);
  const turPertama = () => { if (!Store.LS.get(TUR_KEY, 0) && !document.querySelector('.tur-wrap')) setTimeout(() => { if (!document.querySelector('.sheet-wrap')) tur(); else Store.LS.set(TUR_KEY, 0); }, 900); };
  document.addEventListener('unlocked', turPertama);
  if (!App.Auth || App.Auth.unlocked) turPertama();

  // ---------------- 4. Tombol "?" ----------------
  const TANYA = {
    poster: ['Jenis poster', '<b>Satuan</b>: 1 poster untuk 1 laptop.<br><b>Katalog</b>: 2–9 unit dalam 1 gambar.<br><b>Sekaligus</b>: banyak poster satuan dibuat sekali jalan.<br><b>Banding</b>: 2 laptop berdampingan, cocok buat pembeli yang ragu.<br><b>Testimoni</b>: poster ulasan pembeli.<br><b>Servis</b>: poster hasil servis pelanggan, atau daftar jasa & harga.'],
    grid: ['Katalog', 'Pilih 2 sampai 9 unit, jadi 1 gambar katalog. Cocok buat status WA atau postingan "stok minggu ini". Tombol <b>Belum post</b> memilih unit yang belum diposting.'],
    batch: ['Sekaligus', 'Pilih sampai 10 unit, lalu semua poster satuannya dibuat sekali jalan dan bisa langsung disimpan atau dibagikan. Tombol <b>Caption</b> memberi teks siap salin untuk tiap unit.'],
    banding: ['Banding', 'Pilih 2 unit, poster menampilkan keduanya berdampingan dengan spek & harga. Kirim ke pembeli yang masih bingung pilih.'],
    testi: ['Testimoni', 'Tulis atau tempel ulasan pembeli, tambah foto, jadi poster. Bisa juga dari Riwayat Nota: tombol <b>⭐ Testimoni</b> untuk minta ulasan lewat WA.'],
    servis: ['Poster Servis', '<b>Hasil Servis</b>: poster testimoni tiap selesai servis. Isi jenis perbaikan, nama unit, keluhan, lalu foto sebelum & sesudah (atau satu foto aja). Foto dekat opsional tampil di lingkaran. Kata-kata pelanggan ditulis persis ucapannya, kosong = bagian testimoni gak tampil. Daftar layanan jadi kotak Melayani Berbagai Service.<br><b>Daftar Harga</b>: tulis layanan servis dan harganya sendiri, maksimal 10 baris. Harga yang dikosongkan gak muncul di poster.'],
    sinkron: ['Sinkron antar HP', 'Perubahan stok dikemas jadi 1 file lalu dikirim lewat WhatsApp. Di HP pengirim tekan <b>Kirim Update</b>. Di HP penerima, simpan file dari WA, tekan <b>Impor Paket Update</b>, tinjau, lalu terapkan. Harga modal tidak ikut kecuali dinyalakan.'],
    ai: ['Impor via Foto (AI)', 'Foto daftar harga atau spek laptop dibaca AI dan diubah jadi data stok otomatis. Perlu API Key Gemini atau Groq. Tanpa kunci, semua fitur lain tetap jalan.'],
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tanya]'); if (!b) return;
    const t = TANYA[b.dataset.tanya]; if (!t) return;
    e.preventDefault(); e.stopPropagation();
    App.sheet(t[0], `<p class="tanya-tx">${t[1]}</p>`);
  }, true);
  App.Bantu = { tur, terapkanMode };
})();
