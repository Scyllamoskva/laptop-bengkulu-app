/* Tab CCTV: kalkulator RAB paket/titik kamera + jasa instalasi */
(function () {
  const { $, esc, num, rp, toast } = App;
  const HARGA_KEY = 'lb_cctv_harga';
  const FORM_KEY = 'lb_cctv_form';
  const clone = (o) => JSON.parse(JSON.stringify(o));
  let H = Object.assign(clone(window.DEFAULT_CCTV_HARGA), Store.LS.get(HARGA_KEY, {}));
  let extras = Store.LS.get(FORM_KEY, {}).extras || [];

  const el = {
    nama: $('#cNama'), wa: $('#cWa'), lokasi: $('#cLokasi'), sistem: $('#cSistem'), tipe: $('#cTipe'),
    indoor: $('#cIndoor'), outdoor: $('#cOutdoor'), hdd: $('#cHdd'), kabel: $('#cKabel'),
    monitor: $('#cMonitor'), online: $('#cOnline'), jasa: $('#cJasa'), transport: $('#cTransport'), diskon: $('#cDiskon'),
  };

  function fillTipe() {
    const sys = H[el.sistem.value];
    const cur = el.tipe.value;
    el.tipe.innerHTML = Object.entries(sys.kamera).map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join('');
    if (sys.kamera[cur]) el.tipe.value = cur;
  }

  function recorderCh(n) { return n <= 4 ? 4 : n <= 8 ? 8 : n <= 16 ? 16 : 32; }

  /** Hitung rincian RAB */
  function hitung() {
    const sysKey = el.sistem.value;
    const sys = H[sysKey];
    const tp = sys.kamera[el.tipe.value] || Object.values(sys.kamera)[0];
    const nIn = Math.max(0, parseInt(el.indoor.value) || 0);
    const nOut = Math.max(0, parseInt(el.outdoor.value) || 0);
    const n = nIn + nOut;
    const rows = [];
    const add = (nama, qty, harga, sat = 'unit') => { if (qty > 0) rows.push({ nama, qty, sat, harga, total: qty * harga }); };
    add(`Kamera Indoor ${tp.label}`, nIn, tp.indoor);
    add(`Kamera Outdoor ${tp.label}`, nOut, tp.outdoor);
    if (n > 0) {
      const ch = recorderCh(n);
      add(`${sys.recorderNama} ${ch} Channel`, 1, sys.recorder[ch] || 0);
      if (el.hdd.value) add(`Hardisk ${el.hdd.value} (khusus CCTV)`, 1, H.hdd[el.hdd.value] || 0);
      const m = n * Math.max(0, parseInt(el.kabel.value) || 0);
      add(sys.kabelNama.replace(/ \(per meter\)/, ''), m, sys.kabel, 'meter');
      add(sys.konektorNama.replace(/ \(per kamera\)/, ''), n, sys.konektor, 'set');
      add(sys.powerNama.replace(/ \(per 8 kamera\)/, ''), Math.ceil(n / 8), sys.power);
      add('Box, Pipa & Klem (per titik)', n, H.aksesoris, 'titik');
      if (el.monitor.checked) add('Monitor LED 19"', 1, H.monitor);
      if (el.jasa.checked) add('Jasa Instalasi (per titik kamera)', n, H.jasaPerTitik, 'titik');
      if (el.online.checked) add('Setting Online ke HP (Android/iPhone)', 1, H.settingOnline, 'paket');
    }
    extras.forEach((x) => { if ((x.nama || '').trim()) add(x.nama, Math.max(1, Number(x.qty) || 1), num(x.harga)); });
    const transport = num(el.transport.value);
    if (transport) add('Biaya Transport', 1, transport, 'kali');
    const subtotal = rows.reduce((a, r) => a + r.total, 0);
    const diskon = num(el.diskon.value);
    return { sysKey, sys, tp, nIn, nOut, n, rows, subtotal, diskon, total: Math.max(0, subtotal - diskon) };
  }

  function tanggal() {
    return new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  function render() {
    const r = hitung();
    $('#rabCard').innerHTML = `<div class="rab-sheet" id="rabSheet">
      <div class="rab-head">
        <div class="lg">${ICONS.LOGO_MARK}</div>
        <div><div class="t">LAPTOP BENGKULU</div><div class="s">Jasa Pemasangan CCTV • WA ${App.TOKO.wa}</div></div>
        <div class="tag">RAB CCTV</div>
      </div>
      <div class="rab-meta">
        <b>Pelanggan:</b> ${esc(el.nama.value || '-')}${el.wa.value ? ' (' + esc(el.wa.value) + ')' : ''}<br>
        <b>Lokasi:</b> ${esc(el.lokasi.value || '-')}<br>
        <b>Paket:</b> ${r.n} Kamera ${esc(r.sys.label)} – ${esc(r.tp.label)}<br>
        <b>Tanggal:</b> ${tanggal()}
      </div>
      <table class="tbl">
        <thead><tr><th>Item</th><th class="c">Qty</th><th class="r">Harga</th><th class="r">Jumlah</th></tr></thead>
        <tbody>${r.rows.length ? r.rows.map((x) => `<tr><td>${esc(x.nama)}</td><td class="c">${x.qty} ${x.sat === 'unit' ? '' : esc(x.sat)}</td><td class="r">${rp(x.harga)}</td><td class="r">${rp(x.total)}</td></tr>`).join('')
          : '<tr><td colspan="4" class="c">Isi jumlah kamera dulu</td></tr>'}</tbody>
        <tfoot>
          <tr><td colspan="3">Subtotal</td><td class="r">${rp(r.subtotal)}</td></tr>
          ${r.diskon ? `<tr><td colspan="3">Diskon</td><td class="r">- ${rp(r.diskon)}</td></tr>` : ''}
          <tr class="grand"><td colspan="3">TOTAL BIAYA</td><td class="r">${rp(r.total)}</td></tr>
        </tfoot>
      </table>
      <div class="rab-note">• Harga sudah termasuk pemasangan & setting sesuai rincian di atas.<br>• Panjang kabel menyesuaikan kondisi lokasi, kelebihan kabel dihitung per meter.<br>• Garansi unit kamera & perangkat sesuai garansi resmi, garansi instalasi 1 bulan.</div>
      <div class="rab-foot"><span>📞 ${App.TOKO.wa}</span><span>TikTok/IG @${App.TOKO.tiktok}</span></div>
    </div>`;
    Store.LS.set(FORM_KEY, {
      nama: el.nama.value, wa: el.wa.value, lokasi: el.lokasi.value, sistem: el.sistem.value, tipe: el.tipe.value,
      indoor: el.indoor.value, outdoor: el.outdoor.value, hdd: el.hdd.value, kabel: el.kabel.value,
      monitor: el.monitor.checked, online: el.online.checked, jasa: el.jasa.checked,
      transport: el.transport.value, diskon: el.diskon.value, extras,
    });
    return r;
  }

  function waText() {
    const r = hitung();
    const L = [];
    L.push('*RAB PEMASANGAN CCTV*');
    L.push('*LAPTOP BENGKULU* 📹');
    L.push('');
    if (el.nama.value) L.push(`👤 Pelanggan: ${el.nama.value}`);
    if (el.lokasi.value) L.push(`📍 Lokasi: ${el.lokasi.value}`);
    L.push(`📦 Paket: ${r.n} Kamera ${r.sys.label} – ${r.tp.label}`);
    L.push(`🗓️ Tanggal: ${tanggal()}`);
    L.push('');
    L.push('*Rincian:*');
    r.rows.forEach((x, i) => L.push(`${i + 1}. ${x.nama}\n    ${x.qty} ${x.sat} x ${rp(x.harga)} = *${rp(x.total)}*`));
    L.push('');
    L.push(`Subtotal: ${rp(r.subtotal)}`);
    if (r.diskon) L.push(`Diskon: - ${rp(r.diskon)}`);
    L.push(`*TOTAL: ${rp(r.total)}*`);
    L.push('');
    L.push('_Panjang kabel menyesuaikan kondisi lokasi. Garansi instalasi 1 bulan._');
    L.push(`📞 Info & order: ${App.TOKO.wa}`);
    return L.join('\n');
  }

  // ---------- item tambahan ----------
  function renderExtras() {
    $('#cExtras').innerHTML = extras.map((x, i) => `<div class="extra-row" data-i="${i}">
      <input data-k="nama" type="text" placeholder="Nama item" value="${esc(x.nama)}">
      <input data-k="qty" type="number" min="1" value="${x.qty || 1}">
      <input data-k="harga" type="text" inputmode="numeric" placeholder="Harga" value="${esc(x.harga)}">
      <button type="button" data-del>✕</button></div>`).join('') || '<p class="hint">Contoh: Bracket, Stop kontak, Mikrofon, dll.</p>';
  }
  $('#cExtras').addEventListener('input', (e) => {
    const row = e.target.closest('.extra-row'); if (!row) return;
    extras[+row.dataset.i][e.target.dataset.k] = e.target.value; render();
  });
  $('#cExtras').addEventListener('click', (e) => {
    if (!e.target.closest('[data-del]')) return;
    extras.splice(+e.target.closest('.extra-row').dataset.i, 1); renderExtras(); render();
  });
  $('#cAddExtra').addEventListener('click', () => { extras.push({ nama: '', qty: 1, harga: '' }); renderExtras(); });

  // ---------- daftar harga ----------
  function renderHargaForm() {
    const f = (path, label, val) => `<label>${esc(label)}</label><input type="text" inputmode="numeric" data-path="${path}" value="${Number(val).toLocaleString('id-ID').replace(/,/g, '.')}">`;
    let h = '<div class="harga-grid">';
    ['analog', 'ip'].forEach((s) => {
      const S = H[s];
      h += `<div class="sec">${esc(S.label)}</div>`;
      Object.entries(S.kamera).forEach(([k, v]) => {
        h += f(`${s}.kamera.${k}.indoor`, `Kamera ${v.label} – Indoor`, v.indoor);
        h += f(`${s}.kamera.${k}.outdoor`, `Kamera ${v.label} – Outdoor`, v.outdoor);
      });
      Object.entries(S.recorder).forEach(([ch, v]) => (h += f(`${s}.recorder.${ch}`, `${S.recorderNama} ${ch} Channel`, v)));
      h += f(`${s}.kabel`, S.kabelNama, S.kabel);
      h += f(`${s}.konektor`, S.konektorNama, S.konektor);
      h += f(`${s}.power`, S.powerNama, S.power);
    });
    h += '<div class="sec">Lainnya</div>';
    Object.entries(H.hdd).forEach(([k, v]) => (h += f(`hdd.${k}`, `Hardisk ${k}`, v)));
    h += f('aksesoris', 'Box, Pipa & Klem (per titik)', H.aksesoris);
    h += f('monitor', 'Monitor LED 19"', H.monitor);
    h += f('jasaPerTitik', 'Jasa Instalasi (per titik)', H.jasaPerTitik);
    h += f('settingOnline', 'Setting Online ke HP', H.settingOnline);
    h += '</div>';
    $('#cHargaForm').innerHTML = h;
  }
  $('#cHargaForm').addEventListener('input', (e) => {
    const p = e.target.dataset.path; if (!p) return;
    const keys = p.split('.'); let o = H;
    keys.slice(0, -1).forEach((k) => (o = o[k]));
    o[keys[keys.length - 1]] = num(e.target.value);
    Store.LS.set(HARGA_KEY, H); render();
  });
  $('#cHargaForm').addEventListener('change', (e) => {
    if (e.target.dataset.path) e.target.value = num(e.target.value).toLocaleString('id-ID').replace(/,/g, '.');
  });
  $('#cResetHarga').addEventListener('click', () => {
    H = clone(window.DEFAULT_CCTV_HARGA); Store.LS.del(HARGA_KEY); renderHargaForm(); fillTipe(); render(); toast('Harga dikembalikan ke awal');
  });

  // ---------- events ----------
  document.querySelectorAll('#tab-cctv .stepper').forEach((st) => {
    const inp = st.querySelector('input');
    const [minus, plus] = st.querySelectorAll('button');
    minus.addEventListener('click', () => { inp.value = Math.max(0, (parseInt(inp.value) || 0) - 1); render(); });
    plus.addEventListener('click', () => { inp.value = (parseInt(inp.value) || 0) + 1; render(); });
  });
  ['nama', 'wa', 'lokasi', 'indoor', 'outdoor', 'kabel'].forEach((k) => el[k].addEventListener('input', render));
  ['tipe', 'hdd', 'monitor', 'online', 'jasa'].forEach((k) => el[k].addEventListener('change', render));
  el.sistem.addEventListener('change', () => { fillTipe(); render(); });
  App.bindRupiahInput(el.transport, render);
  App.bindRupiahInput(el.diskon, render);

  $('#cKirimWa').addEventListener('click', () => {
    if (!hitung().rows.length) { toast('Isi jumlah kamera dulu'); return; }
    App.openWA(waText(), el.wa.value);
  });
  $('#cSimpanGambar').addEventListener('click', async () => {
    App.loading(true, 'Membuat gambar RAB...');
    try {
      const url = await App.elementToPNG($('#rabSheet'));
      await App.saveImage(url, `RAB_CCTV_${App.slug(el.nama.value || 'Pelanggan')}_${App.fileStamp()}.png`);
    } catch (e) { toast('Gagal: ' + e.message); }
    finally { App.loading(false); }
  });
  $('#cJadikanNota').addEventListener('click', () => {
    const r = hitung();
    if (!r.rows.length) { toast('Isi jumlah kamera dulu'); return; }
    App.NotaTab.fromCCTV({
      nama: el.nama.value, wa: el.wa.value, alamat: el.lokasi.value,
      items: r.rows.map((x) => ({ nama: x.nama, qty: x.qty, harga: x.harga })), diskon: r.diskon,
    });
    App.show('nota');
  });

  // ---------- mulai ----------
  (function init() {
    const s = Store.LS.get(FORM_KEY, null);
    if (s) {
      ['nama', 'wa', 'lokasi', 'indoor', 'outdoor', 'hdd', 'kabel', 'transport', 'diskon'].forEach((k) => { if (s[k] != null) el[k].value = s[k]; });
      if (s.sistem) el.sistem.value = s.sistem;
      ['monitor', 'online', 'jasa'].forEach((k) => { if (s[k] != null) el[k].checked = s[k]; });
    }
    fillTipe();
    if (s && s.tipe && H[el.sistem.value].kamera[s.tipe]) el.tipe.value = s.tipe;
    renderExtras(); renderHargaForm(); render();
  })();
})();
