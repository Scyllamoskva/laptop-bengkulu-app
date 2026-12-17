/* Ambil nama & nomor pelanggan dari kontak HP.
 * APK: aplikasi Kontak bawaan Android (AndroidBridge.pickContact) — tanpa izin baca kontak,
 *      aplikasi cuma nerima satu nomor yang dipilih.
 * Web: Contact Picker API (Chrome di Android). Di browser lain tombolnya gak ditampilkan. */
(function () {
  'use strict';
  const isApp = !!(window.AndroidBridge && window.AndroidBridge.isApp);
  const tunggu = new Map();
  window.__lbKontak = (id, nama, nomor, err) => { const cb = tunggu.get(id); tunggu.delete(id); if (cb) cb({ nama: nama || '', nomor: nomor || '', err: err || '' }); };
  const pakaiApp = () => isApp && typeof window.AndroidBridge.pickContact === 'function';
  const pakaiWeb = () => !isApp && !!(navigator.contacts && navigator.contacts.select) && window.isSecureContext !== false;
  const bisa = () => pakaiApp() || pakaiWeb();

  /** "+62 812-3456-7890" → "081234567890"; nomor luar negeri tetap pakai + */
  function nomorLokal(v) {
    let d = String(v || '').trim().replace(/[^0-9+]/g, '');
    if (d.startsWith('+62')) d = '0' + d.slice(3);
    else if (d.startsWith('+')) return d;
    else if (d.startsWith('62') && d.length >= 10) d = '0' + d.slice(2);
    return d.replace(/\+/g, '');
  }

  /** → { nama, wa } atau null kalau batal / gagal */
  async function pilih() {
    let r = null;
    if (pakaiApp()) {
      r = await new Promise((res) => {
        const id = (window.Store && Store.uid) ? Store.uid() : String(Date.now());
        tunggu.set(id, res);
        try { window.AndroidBridge.pickContact(id); } catch (e) { tunggu.delete(id); res({ err: 'Gagal membuka kontak' }); }
      });
    } else if (pakaiWeb()) {
      try {
        const x = (await navigator.contacts.select(['name', 'tel'], { multiple: false }))[0];
        r = x ? { nama: (x.name || [])[0] || '', nomor: (x.tel || [])[0] || '' } : { err: 'batal' };
      } catch (e) { r = { err: 'Kontak gak bisa dibuka di browser ini' }; }
    } else return null;
    if (!r || r.err) { if (r && r.err && r.err !== 'batal') App.toast(r.err); return null; }
    const wa = nomorLokal(r.nomor), nama = String(r.nama || '').trim();
    if (!wa && !nama) { App.toast('Kontak itu gak ada nomornya'); return null; }
    return { nama, wa };
  }

  const isi = (el, v) => { if (!el || !v) return; el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };

  /** pasang tombol "📇 Kontak" di dekat kolom nomor WA; hasil pilihan ngisi nama & nomor */
  function pasang(namaEl, waEl, opt) {
    if (!waEl || waEl.dataset.kontak || !bisa()) return null;
    waEl.dataset.kontak = '1';
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'k-pick'; b.textContent = '📇 Kontak';
    b.setAttribute('aria-label', 'Ambil nama & nomor dari kontak HP');
    const lbl = waEl.previousElementSibling;
    if (lbl && lbl.tagName === 'LABEL') lbl.appendChild(b);
    else { b.classList.add('baris'); b.textContent = '📇 Ambil dari kontak HP'; waEl.insertAdjacentElement('afterend', b); }
    b.addEventListener('click', async (e) => {
      e.preventDefault(); e.stopPropagation();
      const k = await pilih(); if (!k) return;
      isi(namaEl, k.nama); isi(waEl, k.wa);
      if (opt && opt.setelah) opt.setelah(k);
      App.toast(`Diisi dari kontak: ${k.nama || k.wa}`);
    });
    return b;
  }

  App.Kontak = { bisa, pilih, pasang, nomorLokal };
})();
