/* PR 12 — Alat promosi (tab Poster):
 *  - Teks Jualan: pesan WA, caption medsos (IG/TikTok/FB + hashtag), teks marketplace (judul ≤70 + deskripsi), template sendiri
 *  - Label harga QR (PDF A4, 8 label) untuk etalase: QR membuka chat WA dengan nama unit
 *  - Kartu nama digital QR (gambar + kontak .vcf)
 *  - Video poster (slideshow) dari unit pilihan: MP4 bila perangkat mendukung, selain itu WebM
 * Harga modal / laba / harga terendah TIDAK pernah dipakai di sini. */
(function () {
  const { $, esc, rp, toast } = App;
  const T = App.TOKO;
  const TPL_KEY = 'lb_tpl_jual';

  // =====================================================================
  // TEKS JUALAN
  // =====================================================================
  const garansiTx = (it) => (App.kat(it) !== 'laptop' ? (it.garansi && it.garansi !== 'non' ? `Garansi toko ${it.garansi === '3' ? 3 : 1} bulan` : '')
    : it.garansi === 'non' ? 'Non garansi (cek sepuasnya di tempat)' : `Garansi toko ${it.garansi === '3' ? 3 : 1} bulan (mesin & part: ${it.part || 'SSD, LCD, RAM, Baterai'})`);
  const coretOf = (it) => (Number(it.hargaCoret) > Number(it.harga) ? Number(it.hargaCoret) : 0);
  const specsOf = (it) => (it.specs || []).filter((s) => String(s.value || '').trim());
  const brandTag = (it) => String(App.brandOf ? App.brandOf(it) : '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const seriTag = (it) => {
    const m = /(thinkpad|latitude|elitebook|probook|vivobook|zenbook|ideapad|aspire|swift|pavilion|inspiron|vostro|macbook|tuf|rog|legion|yoga|surface|travelmate|expertbook|nitro)/i.exec(it.nama || '');
    return m ? m[1].toLowerCase() : '';
  };

  function waText(it) { return App.stokWAText(it); }
  function captionText(it) {
    const c = coretOf(it);
    const nm = `${it.nama}${it.kondisi ? ' ' + it.kondisi : ''}`;
    const hook = c ? `🔥 PROMO! ${nm} turun harga jadi ${rp(it.harga)}` : App.kat(it) === 'laptop' ? `💻 ${nm} READY di Laptop Bengkulu!` : `📦 ${nm} ready stok!`;
    const desc = (window.Poster && App.kat(it) === 'laptop' ? Poster.captionOf(it) : it.deskripsi) || '';
    const L = [hook, ''];
    if (desc) L.push(desc, '');
    specsOf(it).slice(0, 6).forEach((s) => L.push(`✅ ${s.value}`));
    L.push('', c ? `💰 Dari ${rp(c)} → ${rp(it.harga)}` : `💰 ${rp(it.harga)}`);
    const g = garansiTx(it); if (g) L.push(`🛡️ ${g}`);
    L.push('', `📲 Order / tanya: WA ${T.wa}`, '📍 Bengkulu • bisa COD & kirim luar kota', '');
    const tags = ['laptopbengkulu', 'laptopsecond', 'laptopmurah', 'bengkulu', 'jualbelilaptop', brandTag(it), seriTag(it), c ? 'promolaptop' : '', App.kat(it) === 'printer' ? 'printer' : ''].filter(Boolean);
    L.push([...new Set(tags)].map((t) => '#' + t).join(' '));
    return L.join('\n');
  }
  function marketJudul(it) {
    const cpu = App.specVal(it, 'prosesor').replace(/\b(Intel|AMD|Processor|Prosesor|CPU|®|™|Core)\b/gi, ' ').replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
    const ram = (/(\d+)\s*GB/i.exec(App.specVal(it, 'ram')) || [])[1];
    const st = /(\d+(?:[.,]\d+)?)\s*(GB|TB)/i.exec(App.specVal(it, 'penyimpanan'));
    const stJ = /hdd|hard/i.test(App.specVal(it, 'penyimpanan')) && !/ssd|nvme/i.test(App.specVal(it, 'penyimpanan')) ? 'HDD' : 'SSD';
    const bekas = /2nd|second|bekas|seken/i.test(it.kondisi || '') ? 'Second' : '';
    const parts = [it.nama, cpu, ram ? `RAM ${ram}GB` : '', st ? `${stJ} ${st[1]}${st[2].toUpperCase()}` : '', bekas, it.garansi && it.garansi !== 'non' ? 'Bergaransi' : ''].filter(Boolean);
    let out = '';
    for (const p of parts) { const n = out ? out + ' ' + p : p; if (n.length > 70) break; out = n; }
    return out || String(it.nama || '').slice(0, 70);
  }
  function marketText(it) {
    const L = [`JUDUL (maks. 70 karakter):`, marketJudul(it), '', 'DESKRIPSI:', `${it.nama}${it.kondisi ? ' ' + it.kondisi : ''}`, ''];
    const desc = (window.Poster && App.kat(it) === 'laptop' ? Poster.captionOf(it) : it.deskripsi) || '';
    if (desc) L.push(desc, '');
    if (specsOf(it).length) { L.push('SPESIFIKASI:'); specsOf(it).forEach((s) => L.push(`- ${s.label ? s.label + ': ' : ''}${s.value}`)); L.push(''); }
    L.push('KONDISI:', `- ${/2nd|second|bekas|seken/i.test(it.kondisi || '') ? 'Second, sudah dicek & lulus QC toko' : it.kondisi || 'Sesuai foto'}`, '');
    if (App.kat(it) === 'laptop') L.push('KELENGKAPAN:', '- Unit + charger', '');
    const g = garansiTx(it); if (g) L.push('GARANSI:', `- ${g}`, '');
    L.push('CATATAN:', '- Silakan chat dulu untuk cek ketersediaan unit sebelum order.', '- Foto asli unit, bisa minta video tambahan.', `- Toko fisik di Bengkulu (${T.nama}).`);
    return L.join('\n');
  }
  /** template buatan sendiri: {nama} {kondisi} {harga} {hargaCoret} {spek} {spekList} {garansi} {deskripsi} {sn} {wa} */
  function fillTpl(tpl, it) {
    const map = {
      nama: it.nama || '', kondisi: it.kondisi || '', harga: rp(it.harga), hargaCoret: coretOf(it) ? rp(coretOf(it)) : '', spek: App.spekPendek(it),
      spekList: specsOf(it).map((s) => `• ${s.label ? s.label + ': ' : ''}${s.value}`).join('\n'), garansi: garansiTx(it),
      deskripsi: (window.Poster && App.kat(it) === 'laptop' ? Poster.captionOf(it) : it.deskripsi) || '', sn: it.sn || '', wa: T.wa,
    };
    return String(tpl || '').replace(/\{(\w+)\}/g, (m, k) => (k in map ? map[k] : m));
  }
  function listText(items) {
    const L = ['*LAPTOP BENGKULU – READY STOK* 💻✅', ''];
    items.forEach((it, i) => {
      const c = coretOf(it);
      L.push(`${i + 1}. *${it.nama}${it.kondisi ? ' ' + it.kondisi : ''}* – ${c ? `~${rp(c)}~ ` : ''}${rp(it.harga)}`);
      const sp = App.spekPendek(it); if (sp) L.push(`    ${sp}`);
    });
    L.push('', `📞 Info & order: ${T.wa}`);
    return L.join('\n');
  }

  function teksSheet(itemsIn) {
    const items = (itemsIn || []).filter((x) => x && String(x.nama || '').trim());
    if (!items.length) { toast('Isi data laptop di form, atau pilih unit dulu'); return; }
    const tpls = () => Store.LS.get(TPL_KEY, []) || [];
    let gaya = 'wa', idx = 0;
    const multi = items.length > 1;
    App.sheet('📝 Teks Jualan', `
      ${multi ? `<label>Unit</label><select id="tjUnit"><option value="all">Semua (${items.length} unit, daftar singkat)</option>${items.map((it, i) => `<option value="${i}">${esc(it.nama)}${it.kondisi ? ' ' + esc(it.kondisi) : ''}</option>`).join('')}</select>` : ''}
      <div class="seg tj-seg" id="tjGaya"><button type="button" data-g="wa" class="active">WhatsApp</button><button type="button" data-g="caption">Caption Medsos</button><button type="button" data-g="market">Marketplace</button><button type="button" data-g="tpl">Template Saya</button></div>
      <div id="tjTplBox" hidden>
        <select id="tjTpl"></select>
        <textarea id="tjTplIsi" rows="5" placeholder="Contoh: Ready {nama} {kondisi}\n{spekList}\nHarga {harga} • {garansi}\nWA {wa}"></textarea>
        <p class="hint">Kode isian: {nama} {kondisi} {harga} {hargaCoret} {spek} {spekList} {garansi} {deskripsi} {sn} {wa}</p>
        <div class="action-row"><input id="tjTplNama" type="text" placeholder="Nama template"><button type="button" class="btn small navy" id="tjTplSave">Simpan</button><button type="button" class="btn small ghost" id="tjTplDel">Hapus</button></div>
      </div>
      <label>Hasil (boleh diedit sebelum dikirim)</label>
      <textarea id="tjOut" rows="12"></textarea>
      <div class="tj-info hint" id="tjInfo"></div>
      <div class="action-row">
        <button type="button" class="btn navy" id="tjCopy">📋 Salin</button>
        <button type="button" class="btn green" id="tjWA">Kirim ke WA</button>
        <button type="button" class="btn ghost" id="tjShare">Bagikan…</button>
      </div>`, (root) => {
      const out = root.querySelector('#tjOut');
      const cur = () => (multi && root.querySelector('#tjUnit').value === 'all' ? null : items[multi ? Number(root.querySelector('#tjUnit').value) : 0]);
      function fillTplSel() {
        const l = tpls();
        root.querySelector('#tjTpl').innerHTML = '<option value="">— template baru —</option>' + l.map((t, i) => `<option value="${i}">${esc(t.nama)}</option>`).join('');
        root.querySelector('#tjTpl').value = l[idx] ? String(idx) : '';
      }
      function gen() {
        const it = cur();
        root.querySelector('#tjTplBox').hidden = gaya !== 'tpl';
        let tx;
        if (!it) tx = gaya === 'tpl' ? items.map((x) => fillTpl(root.querySelector('#tjTplIsi').value, x)).join('\n\n———\n\n') : gaya === 'wa' ? listText(items) : items.map((x) => (gaya === 'caption' ? captionText(x) : marketText(x))).join('\n\n———\n\n');
        else tx = gaya === 'wa' ? waText(it) : gaya === 'caption' ? captionText(it) : gaya === 'market' ? marketText(it) : fillTpl(root.querySelector('#tjTplIsi').value, it);
        out.value = tx;
        root.querySelector('#tjInfo').textContent = gaya === 'market' && it ? `Judul ${marketJudul(it).length}/70 karakter` : `${tx.length} karakter`;
      }
      root.querySelector('#tjGaya').addEventListener('click', (e) => {
        const b = e.target.closest('button[data-g]'); if (!b) return;
        gaya = b.dataset.g; root.querySelectorAll('#tjGaya button').forEach((x) => x.classList.toggle('active', x === b));
        if (gaya === 'tpl') { fillTplSel(); const t = tpls()[idx]; if (t) { root.querySelector('#tjTplIsi').value = t.isi; root.querySelector('#tjTplNama').value = t.nama; } }
        gen();
      });
      if (multi) root.querySelector('#tjUnit').addEventListener('change', gen);
      root.querySelector('#tjTpl').addEventListener('change', (e) => {
        idx = e.target.value === '' ? -1 : Number(e.target.value);
        const t = tpls()[idx];
        root.querySelector('#tjTplIsi').value = t ? t.isi : ''; root.querySelector('#tjTplNama').value = t ? t.nama : '';
        gen();
      });
      root.querySelector('#tjTplIsi').addEventListener('input', gen);
      root.querySelector('#tjTplSave').addEventListener('click', () => {
        const nama = root.querySelector('#tjTplNama').value.trim() || 'Template ' + (tpls().length + 1);
        const isi = root.querySelector('#tjTplIsi').value.trim(); if (!isi) { toast('Isi template dulu'); return; }
        const l = tpls(); const at = l.findIndex((t) => t.nama === nama);
        if (at >= 0) l[at] = { nama, isi }; else l.push({ nama, isi });
        Store.LS.set(TPL_KEY, l); idx = at >= 0 ? at : l.length - 1; fillTplSel(); toast('Template disimpan');
      });
      root.querySelector('#tjTplDel').addEventListener('click', () => {
        const l = tpls(); if (!l[idx]) return;
        if (!confirm(`Hapus template "${l[idx].nama}"?`)) return;
        l.splice(idx, 1); Store.LS.set(TPL_KEY, l); idx = 0; fillTplSel();
        root.querySelector('#tjTplIsi').value = (l[0] || {}).isi || ''; root.querySelector('#tjTplNama').value = (l[0] || {}).nama || ''; gen();
      });
      root.querySelector('#tjCopy').addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(out.value); toast('Teks disalin'); }
        catch (e) { out.select(); document.execCommand('copy'); toast('Teks disalin'); }
      });
      root.querySelector('#tjWA').addEventListener('click', () => App.openWA(out.value));
      root.querySelector('#tjShare').addEventListener('click', async () => {
        if (navigator.share) { try { await navigator.share({ text: out.value }); return; } catch (e) { /* batal */ } }
        if (App.isApp && window.AndroidBridge.shareText) { window.AndroidBridge.shareText(out.value, 'teks-jualan.txt', 'Bagikan teks'); return; }
        App.openWA(out.value);
      });
      gen();
    });
  }

  // =====================================================================
  // QR
  // =====================================================================
  /** gambar QR ke canvas baru (kotak hitam di atas putih, margin 2 modul) */
  function qrCanvas(text, px) {
    const q = qrcode(0, 'M'); q.addData(text); q.make();
    const n = q.getModuleCount(), m = 2, cell = Math.max(1, Math.floor((px || 300) / (n + m * 2)));
    const size = cell * (n + m * 2);
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, size, size); g.fillStyle = '#0A0A22';
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) g.fillRect((k + m) * cell, (r + m) * cell, cell, cell);
    return c;
  }
  const waLink = (text) => `https://wa.me/${T.waIntl}?text=${encodeURIComponent(text)}`;
  const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('gambar gagal dimuat')); i.src = src; });
  /** pecah teks jadi beberapa baris sesuai lebar */
  function wrapText(g, text, maxW, maxLines) {
    const words = String(text || '').split(/\s+/); const lines = []; let cur = '';
    words.forEach((w) => { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; });
    if (cur) lines.push(cur);
    if (lines.length > maxLines) { const l = lines.slice(0, maxLines); l[maxLines - 1] = l[maxLines - 1].replace(/\s*\S*$/, '') + '…'; return l; }
    return lines;
  }

  // ---------- gambar bantu kanvas (label & kartu nama) ----------
  const IC = window.ICONS || {};
  const svgCache = {};
  /** ikon SVG aplikasi → Image (dipakai di kanvas) */
  function svgImg(svg) {
    if (!svg) return Promise.resolve(null);
    if (!svgCache[svg]) svgCache[svg] = loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('width="100%" height="100%"', 'width="96" height="96"'))).catch(() => null);
    return svgCache[svg];
  }
  function rrect(g, x, y, w, h, r) {
    g.beginPath();
    if (g.roundRect) { g.roundRect(x, y, w, h, r); return; }
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  /** foto utuh di dalam kotak (contain), tanpa terpotong */
  function drawContain(g, img, x, y, w, h) {
    const f = Math.min(w / img.width, h / img.height), dw = img.width * f, dh = img.height * f;
    g.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }
  /** kecilkan ukuran huruf sampai teks muat di lebar maxW */
  function fitFont(g, text, maxW, size, min, tpl) {
    let s = size; g.font = tpl.replace('{s}', s);
    while (s > min && g.measureText(text).width > maxW) { s -= 1; g.font = tpl.replace('{s}', s); }
    return s;
  }
  const PIN = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="100%" height="100%"><circle cx="24" cy="24" r="23" fill="#D90429"/><path d="M24 10c-6 0-10.5 4.6-10.5 10.4 0 7.6 10.5 17.6 10.5 17.6s10.5-10 10.5-17.6C34.5 14.6 30 10 24 10z" fill="#fff"/><circle cx="24" cy="20.5" r="4.2" fill="#D90429"/></svg>';
  const specIc = (s) => { const k = String(s.icon || ''); return IC.SPEC ? IC.SPEC[k] || IC.SPEC.fitur : null; };

  // ---------- LABEL HARGA QR (etalase) ----------
  /** isi QR label: 'katalog' = halaman unit di katalog online (kalau unitnya punya link), selain itu chat WhatsApp toko */
  const LQ_KEY = 'lb_label_qr';
  const qrMode = () => { const m = Store.LS.get(LQ_KEY, ''); return m === 'wa' || m === 'katalog' ? m : (App.Katalog && App.Katalog.cfg().at ? 'katalog' : 'wa'); };
  const linkKatalog = (it) => (App.Katalog && App.Katalog.linkUnit ? App.Katalog.linkUnit(it) : '');
  async function labelCanvas(it, logo, foto, mode) {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const W = 950, H = 590;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    // kepala: logo di atas putih (tanpa kotak tempelan) + nama toko
    let hx = 26;
    if (logo) { const lh = 72, lw = logo.width * (lh / logo.height); g.drawImage(logo, 22, 14, lw, lh); hx = 22 + lw + 16; }
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = '#0A2472'; g.font = '700 38px Oswald, Impact, sans-serif'; g.fillText('LAPTOP BENGKULU', hx, 52);
    g.fillStyle = '#D90429'; g.font = '600 21px Barlow, Arial, sans-serif'; g.fillText('Laptop Berkualitas • Harga Bersahabat', hx, 80, W - hx - 300);
    // lencana garansi kanan atas
    const kat = App.kat(it);
    const gtx = kat === 'laptop' ? (it.garansi === 'non' ? 'NON GARANSI' : `GARANSI ${it.garansi === '3' ? 3 : 1} BULAN`) : (it.garansi && it.garansi !== 'non' ? `GARANSI ${it.garansi === '3' ? 3 : 1} BULAN` : (App.KATEGORI[kat] || '').toUpperCase());
    g.font = '600 30px Oswald, Impact, sans-serif';
    const bw = g.measureText(gtx).width + 48, bx = W - 22 - bw;
    rrect(g, bx, 20, bw, 58, 29);
    if (it.garansi === 'non' && kat === 'laptop') { const gr = g.createLinearGradient(bx, 0, bx + bw, 0); gr.addColorStop(0, '#FF6A00'); gr.addColorStop(1, '#D90429'); g.fillStyle = gr; } else g.fillStyle = '#0A2472';
    g.fill();
    g.fillStyle = it.garansi === 'non' ? '#fff' : '#FFC300'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(gtx, bx + bw / 2, 50);
    // garis pemisah biru + merah
    g.fillStyle = '#0A2472'; g.fillRect(0, 100, W, 6);
    g.fillStyle = '#D90429'; g.fillRect(0, 100, 250, 6);

    // QR kanan
    const tile = 222, tx = W - 24 - tile, ty = 124;
    rrect(g, tx, ty, tile, tile, 18); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#0A2472'; g.stroke();
    const lk = (mode || qrMode()) === 'katalog' ? linkKatalog(it) : '';
    const q = qrCanvas(lk || waLink(`Halo ${T.nama}, saya mau tanya unit *${it.nama}${it.kondisi ? ' ' + it.kondisi : ''}*${it.sn ? ' (SN ' + it.sn + ')' : ''} – ${rp(it.harga)}. Masih ada?`), 200);
    g.drawImage(q, tx + 11, ty + 11, 200, 200);
    const wa = lk ? null : await svgImg(IC.BRAND && IC.BRAND.wa);
    g.font = '700 23px Barlow, Arial, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
    const st = lk ? 'Scan: foto & spek' : 'Scan & chat WA', sw = g.measureText(st).width, sx0 = tx + tile / 2 - (sw + (wa ? 38 : 0)) / 2;
    if (wa) g.drawImage(wa, sx0, ty + tile + 14, 30, 30);
    g.fillStyle = '#0A2472'; g.fillText(st, sx0 + (wa ? 38 : 0), ty + tile + 30);
    g.fillStyle = '#D90429'; g.font = '800 25px Barlow, Arial, sans-serif'; g.textAlign = 'center'; g.fillText(T.wa, tx + tile / 2, ty + tile + 64);

    // nama unit
    const L = 24, R = tx - 22, bodyW = R - L;
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = '#0A2472';
    const nmTx = `${it.nama}${it.kondisi ? ' ' + it.kondisi : ''}`.toUpperCase();
    g.font = '800 46px "Barlow Condensed", Arial, sans-serif';
    const nm = wrapText(g, nmTx, bodyW, 2);
    nm.forEach((l, i) => g.fillText(l, L, 160 + i * 46));
    const top = 160 + (nm.length - 1) * 46 + 22, bottom = 454;
    // foto unit (bila ada) di kiri, spek berikon di kanan
    let sx = L;
    if (foto) {
      const fw = 236, fh = Math.min(196, bottom - top);
      rrect(g, L, top, fw, fh, 16); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#D5DDEF'; g.stroke();
      g.save(); rrect(g, L, top, fw, fh, 16); g.clip(); drawContain(g, foto, L + 8, top + 8, fw - 16, fh - 16); g.restore();
      sx = L + fw + 20;
    }
    const sp = specsOf(it).slice(0, 4);
    if (sp.length) {
      const rowH = Math.min(foto ? 50 : 56, (bottom - top) / sp.length), d = Math.round(rowH * 0.74);
      const icons = await Promise.all(sp.map((s) => svgImg(specIc(s))));
      const tw = R - sx - d - 12;
      sp.forEach((s, i) => {
        const cy = top + rowH * i + rowH / 2;
        g.beginPath(); g.arc(sx + d / 2, cy, d / 2, 0, Math.PI * 2); g.fillStyle = '#0A2472'; g.fill();
        if (icons[i]) g.drawImage(icons[i], sx + d * 0.18, cy - d * 0.32, d * 0.64, d * 0.64);
        g.fillStyle = '#0B1A45'; g.textBaseline = 'middle';
        fitFont(g, String(s.value), tw, foto ? 26 : 28, 18, '700 {s}px Barlow, Arial, sans-serif');
        g.fillText(wrapText(g, String(s.value), tw, 1)[0], sx + d + 12, cy + 1);
      });
    }

    // pita harga
    const py = 470, ph = H - py;
    const pg = g.createLinearGradient(0, py, 0, H); pg.addColorStop(0, '#F0142F'); pg.addColorStop(0.55, '#D90429'); pg.addColorStop(1, '#B0021F');
    g.fillStyle = pg; g.fillRect(0, py, W, ph);
    // blok biru miring di kanan: SN / READY
    const nx = W - 290;
    g.beginPath(); g.moveTo(nx + 34, py); g.lineTo(W, py); g.lineTo(W, H); g.lineTo(nx, H); g.closePath(); g.fillStyle = '#0A2472'; g.fill();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (it.sn) {
      g.fillStyle = '#FFC300'; g.font = '600 22px Oswald, Impact, sans-serif'; g.fillText('NOMOR SERI', nx + 160, py + 38);
      g.fillStyle = '#fff'; fitFont(g, it.sn, 230, 32, 18, '700 {s}px Barlow, Arial, sans-serif'); g.fillText(it.sn, nx + 160, py + 76);
    } else { g.fillStyle = '#FFC300'; g.font = '700 38px Oswald, Impact, sans-serif'; g.fillText('READY STOK', nx + 160, py + ph / 2); }
    // harga di tengah area merah (harga coret di atasnya bila promo)
    const c0 = coretOf(it), cx = nx / 2 + 6, pw = nx - 50;
    const pr = 'Rp ' + Poster.rupiah(it.harga);
    g.fillStyle = '#fff';
    if (c0) {
      const ct = 'Rp ' + Poster.rupiah(c0);
      g.font = '600 27px Oswald, Impact, sans-serif'; g.fillStyle = '#FFE1E1'; g.fillText(ct, cx, py + 25);
      const cw = g.measureText(ct).width; g.fillStyle = '#FFD23F'; g.fillRect(cx - cw / 2 - 4, py + 24, cw + 8, 4);
      g.fillStyle = '#fff'; fitFont(g, pr, pw, 62, 34, '700 {s}px Oswald, Impact, sans-serif'); g.fillText(pr, cx, py + 80);
    } else { fitFont(g, pr, pw, 86, 40, '700 {s}px Oswald, Impact, sans-serif'); g.fillText(pr, cx, py + ph / 2 + 2); }
    // bingkai potong
    g.lineWidth = 6; g.strokeStyle = '#0A2472'; g.strokeRect(3, 3, W - 6, H - 6);
    return c;
  }
  /** foto unit (bila ada) sebagai Image untuk label */
  async function fotoOf(it) {
    const d = await Promise.resolve(App.Stok.photo ? App.Stok.photo(it) : null).catch(() => null);
    return d ? loadImg(d).catch(() => null) : null;
  }
  function labelSheet(preIds) {
    const all = App.Stok.all().filter(App.tersedia);
    if (!all.length) { toast('Belum ada stok tersedia'); return; }
    const pre = new Set((preIds || []).filter((id) => all.some((x) => x.id === id)));
    if (!pre.size) all.filter((x) => App.kat(x) === 'laptop').slice(0, 8).forEach((x) => pre.add(x.id));
    App.sheet('Label Harga QR (Etalase)', `
      <p class="hint">Label 95 × 59 mm, 8 per lembar A4. Tempel di etalase / di unit. Harga modal gak pernah ikut.</p>
      <label>QR di label membuka</label>
      <div class="seg lq-mode" id="lqMode"><button type="button" data-m="katalog">🌐 Katalog</button><button type="button" data-m="wa">💬 WhatsApp</button></div>
      <p class="hint" id="lqModeInfo"></p>
      <div class="action-row"><button type="button" class="btn ghost small" id="lqAll">Pilih semua</button><button type="button" class="btn ghost small" id="lqNone">Kosongkan</button><span class="chip" id="lqN"></span></div>
      <div class="lq-list">${all.map((it) => `<label class="check"><input type="checkbox" value="${it.id}" ${pre.has(it.id) ? 'checked' : ''}> ${esc(it.nama)}${it.kondisi ? ' ' + esc(it.kondisi) : ''} <small class="muted">${rp(it.harga)}</small></label>`).join('')}</div>
      <div class="lq-prev" id="lqPrev"></div>
      <div class="action-row mt">
        <button type="button" class="btn navy" id="lqPdf">⬇ Simpan PDF A4</button>
        <button type="button" class="btn green" id="lqShare">Bagikan PDF</button>
        <button type="button" class="btn ghost" id="lqPng">Gambar label 1</button>
      </div>`, (root) => {
      const sel = () => [...root.querySelectorAll('.lq-list input:checked')].map((x) => App.Stok.get(x.value)).filter(Boolean);
      let logo = null, mode = qrMode();
      const modeUI = () => {
        root.querySelectorAll('#lqMode button').forEach((b) => b.classList.toggle('active', b.dataset.m === mode));
        const siap = App.Katalog && App.Katalog.cfg().at, tanpa = sel().filter((it) => !linkKatalog(it)).length;
        root.querySelector('#lqModeInfo').textContent = mode === 'wa' ? 'Pembeli langsung chat WA toko dengan nama unit & harganya.'
          : !siap ? 'Katalog online belum diterbitkan, jadi QR sementara tetap ke chat WhatsApp. Terbitkan dulu di Opsi → Katalog Online.'
            : `Pembeli scan, langsung lihat foto, spek, harga, dan tombol WA unit itu.${tanpa ? ` ${tanpa} barang (printer/part) tetap ke chat WhatsApp karena gak ada di katalog.` : ''}`;
      };
      root.querySelector('#lqMode').addEventListener('click', (e) => { const b = e.target.closest('button[data-m]'); if (!b) return; mode = b.dataset.m; Store.LS.set(LQ_KEY, mode); modeUI(); prev(); });
      const prev = async () => {
        const l = sel(); root.querySelector('#lqN').textContent = `${l.length} label • ${Math.ceil(l.length / 8) || 0} lembar`; modeUI();
        const box = root.querySelector('#lqPrev'); box.innerHTML = '';
        if (!l.length) return;
        if (!logo) logo = await loadImg('img/logo-lb.png').catch(() => null);
        const cv = await labelCanvas(l[0], logo, await fotoOf(l[0]), mode); cv.className = 'lq-cv'; box.appendChild(cv);
      };
      root.querySelector('.lq-list').addEventListener('change', prev);
      root.querySelector('#lqAll').addEventListener('click', () => { root.querySelectorAll('.lq-list input').forEach((x) => { x.checked = true; }); prev(); });
      root.querySelector('#lqNone').addEventListener('click', () => { root.querySelectorAll('.lq-list input').forEach((x) => { x.checked = false; }); prev(); });
      async function pdf() {
        const l = sel(); if (!l.length) throw new Error('Pilih minimal 1 unit');
        if (document.fonts && document.fonts.ready) await document.fonts.ready;
        if (!logo) logo = await loadImg('img/logo-lb.png').catch(() => null);
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ unit: 'mm', format: 'a4' });
        const w = 95, h = 59, x0 = 8, y0 = 13, gx = 4, gy = 9;
        for (let i = 0; i < l.length; i++) {
          if (i && i % 8 === 0) doc.addPage();
          const k = i % 8, col = k % 2, row = Math.floor(k / 2);
          const cv = await labelCanvas(l[i], logo, await fotoOf(l[i]), mode);
          doc.addImage(cv.toDataURL('image/jpeg', 0.92), 'JPEG', x0 + col * (w + gx), y0 + row * (h + gy), w, h);
        }
        return doc.output('datauristring');
      }
      const name = () => `Label_Harga_${App.fileStamp()}.pdf`;
      root.querySelector('#lqPdf').addEventListener('click', async () => { try { App.loading(true, 'Membuat PDF label...'); await App.saveFile(await pdf(), name()); } catch (e) { toast(e.message); } finally { App.loading(false); } });
      root.querySelector('#lqShare').addEventListener('click', async () => { try { App.loading(true, 'Membuat PDF label...'); const d = await pdf(); App.loading(false); await App.shareFile(d, name(), 'Label harga Laptop Bengkulu'); } catch (e) { toast(e.message); } finally { App.loading(false); } });
      root.querySelector('#lqPng').addEventListener('click', async () => {
        const l = sel(); if (!l.length) { toast('Pilih minimal 1 unit'); return; }
        const cv = await labelCanvas(l[0], logo || await loadImg('img/logo-lb.png').catch(() => null), await fotoOf(l[0]), mode);
        await App.saveImage(cv.toDataURL('image/png'), `Label_${App.slug(l[0].nama)}.png`);
      });
      prev();
    });
  }

  // ---------- KARTU NAMA DIGITAL QR ----------
  const KARTU_KEY = 'lb_kartu_nama';
  const kartuDef = () => Object.assign({ nama: '', jabatan: 'Owner', alamat: 'Bengkulu', maps: '', layanan: 'Jual Beli Laptop • Servis • Pasang CCTV' }, Store.LS.get(KARTU_KEY, {}));
  async function kartuCanvas(k) {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const W = 1050, H = 600;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    // panel biru kanan bergelombang + garis merah (gaya poster)
    const wave = (dx) => { g.beginPath(); g.moveTo(712 + dx, 0); g.bezierCurveTo(640 + dx, 150, 790 + dx, 330, 700 + dx, 470); g.bezierCurveTo(668 + dx, 520, 672 + dx, 570, 690 + dx, H); g.lineTo(W, H); g.lineTo(W, 0); g.closePath(); };
    wave(-16); g.fillStyle = '#D90429'; g.fill();
    wave(0); const bg = g.createLinearGradient(700, 0, W, H); bg.addColorStop(0, '#2E6BFF'); bg.addColorStop(0.45, '#0A2FA8'); bg.addColorStop(1, '#0A2472'); g.fillStyle = bg; g.fill();
    // gelombang kecil kiri bawah & titik-titik kiri atas
    g.beginPath(); g.moveTo(0, H - 58); g.bezierCurveTo(26, H - 58, 40, H - 38, 34, H - 18); g.bezierCurveTo(32, H - 8, 38, H - 3, 44, H); g.lineTo(0, H); g.closePath(); g.fillStyle = '#D90429'; g.fill();
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 64); g.bezierCurveTo(16, 50, 14, 24, 30, 0); g.closePath(); g.fillStyle = '#0A2FA8'; g.fill();

    // QR di panel biru
    const qx = 772, qy = 118, qs = 236;
    rrect(g, qx, qy, qs, qs, 22); g.fillStyle = '#fff'; g.fill();
    const q = qrCanvas(waLink(`Halo ${T.nama}, saya mau tanya…`), 208);
    g.drawImage(q, qx + 14, qy + 14, 208, 208);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#FFC300'; g.font = '700 30px Oswald, Impact, sans-serif'; g.fillText('SCAN UNTUK CHAT', qx + qs / 2, qy + qs + 40);
    g.fillStyle = '#fff'; g.font = '600 22px Barlow, Arial, sans-serif'; g.fillText('langsung ke WhatsApp toko', qx + qs / 2, qy + qs + 74);

    // kepala: logo + nama toko + layanan
    const L = 52;
    const logo = await loadImg('img/logo-lb.png').catch(() => null);
    let hx = L;
    if (logo) { const lh = 92, lw = logo.width * (lh / logo.height); g.drawImage(logo, L, 40, lw, lh); hx = L + lw + 20; }
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = '#0A2472'; fitFont(g, T.nama.toUpperCase(), 600 - hx, 58, 34, '700 {s}px Oswald, Impact, sans-serif'); g.fillText(T.nama.toUpperCase(), hx, 98);
    g.fillStyle = '#D90429'; g.font = '600 23px Barlow, Arial, sans-serif';
    const lay = wrapText(g, k.layanan || '', 640 - hx, 2); lay.forEach((l, i) => g.fillText(l, hx, 132 + i * 27));
    const divY = Math.max(176, 132 + (lay.length - 1) * 27 + 26);
    g.fillStyle = '#0A2472'; g.fillRect(L, divY, 590, 3); g.fillStyle = '#D90429'; g.fillRect(L, divY - 1, 130, 5);

    // nama & jabatan (bila diisi)
    let y = divY + 30;
    if (k.nama) {
      g.fillStyle = '#0A0A22'; fitFont(g, k.nama, 590, 46, 28, '800 {s}px Barlow, Arial, sans-serif'); g.fillText(k.nama, L, y + 38);
      if (k.jabatan) { g.fillStyle = '#D90429'; g.font = '700 22px Barlow, Arial, sans-serif'; g.fillText(k.jabatan.toUpperCase().split('').join(String.fromCharCode(8202)), L, y + 70); }
      y += k.jabatan ? 96 : 66;
    }
    // baris kontak berikon
    const rows = [[[IC.BRAND && IC.BRAND.wa], T.wa], [[IC.BRAND && IC.BRAND.instagram, IC.BRAND && IC.BRAND.tiktok], '@' + T.ig], [[IC.BRAND && IC.BRAND.facebook], T.fb]];
    if (k.alamat) rows.push([[PIN], k.alamat]);
    const avail = H - 34 - y, rh = Math.min(k.nama ? 66 : 74, avail / rows.length), d = Math.min(44, rh - 12);
    if (!k.nama) y += Math.max(0, (avail - rh * rows.length) / 2);
    for (let i = 0; i < rows.length; i++) {
      const [ics, val] = rows[i], cy = y + rh * i + rh / 2;
      let x = L;
      for (const s of ics) { const im = await svgImg(s); if (im) g.drawImage(im, x, cy - d / 2, d, d); x += d + 6; }
      g.fillStyle = '#0A2472'; g.textBaseline = 'middle';
      const tw = 640 - x - 10; fitFont(g, val, tw, 30, 18, '700 {s}px Barlow, Arial, sans-serif');
      g.fillText(wrapText(g, val, tw, 1)[0], x + 8, cy + 1);
    }
    return c;
  }
  function vcardToko(k) {
    return ['BEGIN:VCARD', 'VERSION:3.0', `FN:${T.nama}`, `ORG:${T.nama}`, k.nama ? `NOTE:${k.nama}${k.jabatan ? ' (' + k.jabatan + ')' : ''} • ${k.layanan}` : `NOTE:${k.layanan}`,
      `TEL;TYPE=CELL:+${T.waIntl}`, k.alamat ? `ADR;TYPE=WORK:;;${k.alamat};;;;` : '', k.maps ? `URL:${k.maps}` : `URL:https://instagram.com/${T.ig}`, 'END:VCARD'].filter(Boolean).join('\r\n');
  }
  function kartuSheet() {
    const k = kartuDef();
    App.sheet('Kartu Nama Digital', `
      <div class="grid2"><div><label>Nama (opsional)</label><input id="knNama" type="text" value="${esc(k.nama)}" placeholder="nama pemilik / admin"></div>
      <div><label>Jabatan</label><input id="knJab" type="text" value="${esc(k.jabatan)}"></div></div>
      <label>Layanan</label><input id="knLay" type="text" value="${esc(k.layanan)}">
      <label>Alamat toko</label><input id="knAlamat" type="text" value="${esc(k.alamat)}">
      <label>Link Google Maps (opsional, masuk ke kontak .vcf)</label><input id="knMaps" type="url" value="${esc(k.maps)}" placeholder="https://maps.app.goo.gl/...">
      <div class="kn-prev" id="knPrev"></div>
      <div class="action-row mt">
        <button type="button" class="btn navy" id="knSave">⬇ Simpan Gambar</button>
        <button type="button" class="btn green" id="knShare">Kirim ke WA</button>
        <button type="button" class="btn ghost" id="knVcf">Kontak .vcf</button>
      </div>`, (root) => {
      const read = () => ({ nama: root.querySelector('#knNama').value.trim(), jabatan: root.querySelector('#knJab').value.trim(), layanan: root.querySelector('#knLay').value.trim(), alamat: root.querySelector('#knAlamat').value.trim(), maps: root.querySelector('#knMaps').value.trim() });
      let t;
      const prev = () => { clearTimeout(t); t = setTimeout(async () => { const d = read(); Store.LS.set(KARTU_KEY, d); const cv = await kartuCanvas(d); cv.className = 'lq-cv'; const b = root.querySelector('#knPrev'); b.innerHTML = ''; b.appendChild(cv); }, 200); };
      root.addEventListener('input', prev);
      const name = () => `Kartu_Nama_LaptopBengkulu.png`;
      root.querySelector('#knSave').addEventListener('click', async () => App.saveImage((await kartuCanvas(read())).toDataURL('image/png'), name()));
      root.querySelector('#knShare').addEventListener('click', async () => App.shareImage((await kartuCanvas(read())).toDataURL('image/png'), name(), `${T.nama} • ${read().layanan}\nWA ${T.wa}\nIG/TikTok @${T.ig}`));
      root.querySelector('#knVcf').addEventListener('click', () => {
        const v = vcardToko(read());
        const url = 'data:text/vcard;base64,' + btoa(unescape(encodeURIComponent(v)));
        App.shareFile(url, 'LaptopBengkulu.vcf', `Simpan kontak ${T.nama}`);
      });
      prev();
    });
  }

  // =====================================================================
  // VIDEO POSTER (slideshow): canvas + MediaRecorder
  // =====================================================================
  const MIMES = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  const pickMime = () => (window.MediaRecorder ? MIMES.find((m) => MediaRecorder.isTypeSupported(m)) || '' : '');
  let videoJob = null;
  async function makeVideo(urls, opt) {
    const mime = pickMime();
    if (!mime || !HTMLCanvasElement.prototype.captureStream) throw new Error('Perangkat ini belum mendukung pembuatan video. Perbarui Android System WebView / Chrome.');
    const imgs = []; for (const u of urls) imgs.push(await loadImg(u));
    const W = 720, H = Math.round((720 * imgs[0].height) / imgs[0].width / 2) * 2;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    const per = (opt && opt.detik ? opt.detik : 3) * 1000, fade = 500, endMs = 1800;
    const total = imgs.length * per + endMs;
    const stream = c.captureStream(30);
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4e6 });
    const chunks = []; rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    const done = new Promise((res) => { rec.onstop = res; });
    const drawImg = (im, t, a) => {
      const z = 1 + 0.06 * Math.min(1, t / per);
      const f = Math.min(W / im.width, H / im.height) * z;
      const w = im.width * f, h = im.height * f;
      g.globalAlpha = a; g.drawImage(im, (W - w) / 2, (H - h) / 2, w, h); g.globalAlpha = 1;
    };
    const drawEnd = (a) => {
      g.globalAlpha = a; g.fillStyle = '#0A2472'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '700 54px Oswald, Impact, sans-serif'; g.fillText(T.nama.toUpperCase(), W / 2, H / 2 - 70);
      g.fillStyle = '#FFC300'; g.font = '800 44px Barlow, Arial, sans-serif'; g.fillText('WA ' + T.wa, W / 2, H / 2 + 6);
      g.fillStyle = '#fff'; g.font = '600 28px Barlow, Arial, sans-serif'; g.fillText(`IG / TikTok @${T.ig}`, W / 2, H / 2 + 64);
      g.globalAlpha = 1;
    };
    rec.start(500);
    const t0 = performance.now();
    await new Promise((resolve) => {
      const step = () => {
        const t = performance.now() - t0;
        if (videoJob && videoJob.cancel) { resolve(); return; }
        g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
        const i = Math.min(imgs.length - 1, Math.floor(t / per));
        const lt = t - i * per;
        if (t < imgs.length * per) {
          drawImg(imgs[i], lt, 1);
          if (lt > per - fade) { if (i + 1 < imgs.length) drawImg(imgs[i + 1], 0, (lt - (per - fade)) / fade); else drawEnd((lt - (per - fade)) / fade); }
        } else drawEnd(1);
        if (opt && opt.onProgress) opt.onProgress(Math.min(1, t / total));
        if (t >= total) { resolve(); return; }
        setTimeout(step, 1000 / 30);
      };
      step();
    });
    rec.stop(); await done;
    stream.getTracks().forEach((tr) => tr.stop());
    if (videoJob && videoJob.cancel) return null;
    const blob = new Blob(chunks, { type: mime.split(';')[0] });
    const dataUrl = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(blob); });
    return { dataUrl, ext: /mp4/.test(mime) ? 'mp4' : 'webm', size: blob.size };
  }
  /** video sudah jadi: pilih mau dikirim ke mana (WA / TikTok / IG / FB / lainnya); bisa ke beberapa tujuan tanpa bikin ulang */
  function kirimVideo(root, v, name, items) {
    const M = App.Medsos, wa = listText(items);
    const cap = M ? M.tanpaFormatWA(wa).trim() + '\n\n#laptopbengkulu #laptopsecond #laptopmurah #bengkulu #jualbelilaptop' : wa;
    const apps = M ? M.appsDiHP() : null;
    const T = [['wa', 'WhatsApp'], ['tiktok', 'TikTok'], ['ig', 'Instagram'], ['fb', 'Facebook'], ['lain', 'Lainnya']];
    const box = document.createElement('div'); box.className = 'vd-kirim'; box.id = 'vdKirim';
    box.innerHTML = `<label>Kirim video ke</label><div class="vd-kirim-g">${T.map(([k, n]) => `<button type="button" class="btn ghost small${apps && k !== 'lain' && apps[k] === false ? ' md-gak' : ''}" data-k="${k}">${n}</button>`).join('')}</div>
      <p class="hint">Buat TikTok, Instagram & Facebook, caption otomatis disalin. Di aplikasinya tinggal tekan lama → Tempel.</p>`;
    root.querySelector('.action-row').after(box);
    box.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', async () => {
      const k = b.dataset.k;
      if (!M) { await App.shareFile(v.dataUrl, name, wa); return; }
      const sal = k !== 'wa' && k !== 'lain' && await M.salin(cap);
      let h = await M.kirimKe(k, v.dataUrl, name, k === 'wa' ? wa : k === 'lain' ? cap : '');
      if (h === 'NOAPP') { toast(`${b.textContent} belum ada di HP ini, pilih aplikasi lain ya`); h = await M.kirimKe('lain', v.dataUrl, name, cap); }
      else if (sal) toast('Caption udah disalin, tinggal tempel di ' + b.textContent);
    }));
    box.scrollIntoView({ block: 'nearest' });
  }
  function videoSheet() {
    const PT = App.PosterTab;
    const ids = PT.selectedIds().filter((id) => App.Stok.get(id));
    const mime = pickMime();
    App.sheet('🎬 Video Poster', `
      <p class="hint">Video slideshow dari poster unit pilihan (efek zoom + transisi, penutup berisi nomor WA). Unit diambil dari pilihan di mode <b>Katalog Grid / Batch / Banding</b> (sekarang <b>${ids.length} unit</b>${ids.length > 10 ? ', dipakai 10 pertama' : ''}).</p>
      ${ids.length ? '' : '<p class="hint warn">Belum ada unit dipilih. Buka mode <b>Batch Satuan</b>, ketuk beberapa unit, lalu buka menu ini lagi.</p>'}
      <div class="grid2">
        <div><label>Durasi per poster</label><select id="vdDet"><option value="2">2 detik</option><option value="3" selected>3 detik</option><option value="4">4 detik</option></select></div>
        <div><label>Format</label><input type="text" readonly value="${mime ? (/mp4/.test(mime) ? 'MP4' : 'WebM') + ' • ukuran ikut pilihan gambar' : 'tidak didukung'}"></div>
      </div>
      <p class="hint">${mime && !/mp4/.test(mime) ? 'Perangkat ini hanya bisa membuat <b>WebM</b>. WhatsApp chat bisa memutarnya sebagai dokumen; untuk Status WA, buka dulu di galeri / ubah ke MP4 bila perlu.' : 'Video dibuat secara langsung (real-time): durasi pembuatan ≈ durasi video.'}</p>
      <div class="vd-prog" id="vdProg" hidden><div class="bar"><i id="vdBar"></i></div><span id="vdTx"></span> <button type="button" class="btn small ghost" id="vdCancel">Batal</button></div>
      <div class="action-row mt">
        <button type="button" class="btn navy" id="vdSave" ${ids.length && mime ? '' : 'disabled'}>⬇ Buat &amp; Simpan</button>
        <button type="button" class="btn green" id="vdShare" ${ids.length && mime ? '' : 'disabled'}>Buat &amp; Kirim</button>
      </div>`, (root) => {
      async function run(kind) {
        if (videoJob) return;
        videoJob = { cancel: false };
        const prog = root.querySelector('#vdProg'); prog.hidden = false;
        const setP = (p, tx) => { root.querySelector('#vdBar').style.width = Math.round(p * 100) + '%'; root.querySelector('#vdTx').textContent = tx; };
        try {
          const items = ids.slice(0, 10).map((id) => App.Stok.get(id)).filter(Boolean);
          const urls = [];
          for (let i = 0; i < items.length; i++) {
            if (videoJob.cancel) break;
            setP(i / items.length * 0.3, `Membuat poster ${i + 1}/${items.length}...`);
            const st = PT.posterStateOf(items[i]), ph = await App.Stok.photo(items[i]);
            PT.pakaiTema(items[i]);
            try { urls.push(await PT.finalize(await Poster.exportPNG(st, ph, 1))); } finally { PT.pakaiTema(PT.mode === 'satuan' ? PT.state : null); }
          }
          if (videoJob.cancel) { toast('Dibatalkan'); return; }
          const v = await makeVideo(urls, { detik: Number(root.querySelector('#vdDet').value) || 3, onProgress: (p) => setP(0.3 + p * 0.7, `Merekam video ${Math.round(p * 100)}%`) });
          if (!v) { toast('Dibatalkan'); return; }
          const name = `Video_LaptopBengkulu_${App.fileStamp()}.${v.ext}`;
          setP(1, `Selesai (${(v.size / 1048576).toFixed(1)} MB)`);
          if (kind === 'save') await App.saveFile(v.dataUrl, name);
          else kirimVideo(root, v, name, items);
        } catch (e) { toast('Gagal membuat video: ' + e.message); }
        finally { videoJob = null; document.getElementById('exportStage').innerHTML = ''; }
      }
      root.querySelector('#vdSave').addEventListener('click', () => run('save'));
      root.querySelector('#vdShare').addEventListener('click', () => { const k = root.querySelector('#vdKirim'); if (k) k.remove(); run('share'); });
      root.querySelector('#vdCancel').addEventListener('click', () => { if (videoJob) videoJob.cancel = true; });
    });
  }
  App.onBack(() => { if (videoJob) { videoJob.cancel = true; return true; } return false; });

  // ---------- tombol Alat Promosi ----------
  /** unit untuk Teks Jualan: pilihan mode aktif; mode satuan = isi form poster */
  function teksItems() {
    const PT = App.PosterTab;
    if (PT.mode === 'satuan' || !PT.selectedIds().length) return [Object.assign({ kategori: 'laptop' }, PT.state)];
    return PT.selectedIds().map((id) => App.Stok.get(id)).filter(Boolean);
  }
  $('#btnTeksJual').addEventListener('click', () => teksSheet(teksItems()));
  $('#btnLabelQR').addEventListener('click', () => labelSheet(App.PosterTab.selectedIds()));
  $('#btnKartuNama').addEventListener('click', kartuSheet);
  $('#btnVideo').addEventListener('click', videoSheet);

  App.Promo = { kirimVideo, teksSheet, captionText, marketText, marketJudul, fillTpl, listText, qrCanvas, labelSheet, kartuSheet, labelCanvas, kartuCanvas, videoSheet, makeVideo, pickMime };
})();
