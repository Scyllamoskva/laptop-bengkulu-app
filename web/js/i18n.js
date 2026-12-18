/* Bahasa aplikasi (1.38.0): menu, tombol & pesan aplikasi bisa bahasa Inggris (pilihan per perangkat, Opsi → Tampilan).
 * Cara kerja: teks Indonesia di layar diganti lewat kamus (i18n-en.js) begitu muncul, jadi kode tab lain gak perlu diubah.
 * Yang TIDAK diterjemahkan: isi nota (punya pilihan bahasa sendiri), poster, teks yang diketik pengguna, dan pesan WA ke pelanggan. */
(function () {
  const KEY = 'dev_bhs_app';
  const EN = !!(window.Store && Store.LS && Store.LS.get(KEY, '') === 'en');
  const D = window.I18N_EN || {};
  const P = window.I18N_EN_POLA || [];
  const SKIP = '#exportStage, #notaPreview, #rabSheet, [data-noicon], .nota, .poster, .preview-scaler, .no-i18n, script, style, textarea, code, pre, [contenteditable=true]';
  const ATTR = ['placeholder', 'title', 'aria-label'];
  const has = Object.prototype.hasOwnProperty;
  // nama bulan Indonesia yang beda di bahasa Inggris (dalam hasil pola, mis. "Added 1 Des 2026")
  const BLN = { Januari: 'January', Februari: 'February', Maret: 'March', Mei: 'May', Juni: 'June', Juli: 'July', Agustus: 'August', Oktober: 'October', Desember: 'December', Agu: 'Aug', Okt: 'Oct', Des: 'Dec' };
  const reBln = new RegExp('(\\d{1,2}) (' + Object.keys(BLN).join('|') + ')\\b', 'g');
  const reThn = new RegExp('\\b(' + Object.keys(BLN).join('|') + ') (\\d{4})\\b', 'g');
  // potongan yang sering ikut tergabung di hasil pola
  const FRAG = [[/(\d+) belum lunas \/ DP/g, '$1 unpaid / down payment'], [/(\d+) nota VOID/g, '$1 VOID receipts'], [/^(Included: .*)\bDus\b/, '$1Box'], [/^(Included: .*)\bNota pembelian\b/, '$1Purchase receipt']];
  const bulan = (s) => FRAG.reduce((a, [re, r]) => a.replace(re, r), s.replace(reBln, (x, d, b) => d + ' ' + BLN[b]).replace(reThn, (x, b, y) => BLN[b] + ' ' + y));
  function cari(core, dalam) {
    const k = core.replace(/\s+/g, ' ');
    if (has.call(D, k)) return D[k];
    for (const [re, rep] of P) if (re.test(k)) return bulan(k.replace(re, rep));
    // beberapa bagian digabung " • " (mis. "3 unit di brosur • 1 baru"): terjemahkan per bagian
    if (!dalam && k.includes(' • ')) {
      let ubah = false;
      const t = k.split(' • ').map((x) => { const y = cari(x, true); if (y != null) { ubah = true; return y; } return x; });
      if (ubah) return t.join(' • ');
    }
    return null;
  }
  /** terjemahkan satu teks; null = gak ada di kamus (biarkan apa adanya) */
  function tr(s) {
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(String(s)); const core = m[2];
    if (!core || !/[A-Za-z]/.test(core)) return null;
    let t = cari(core);
    if (t == null) { // emoji/simbol di depan, titik dua/tanda baca di belakang
      const lead = /^[^A-Za-z0-9<>≤≥(“"'«]*/.exec(core)[0];
      let rest = core.slice(lead.length);
      const tail = /[\s:…›»!?.]*$/.exec(rest)[0];
      rest = rest.slice(0, rest.length - tail.length);
      if (rest && (lead || tail)) { const t2 = cari(rest); if (t2 != null) t = lead + t2 + tail; }
    }
    return t == null || t === core ? null : m[1] + t + m[3];
  }
  const sudah = new WeakMap();
  function teks(n) {
    if (sudah.get(n) === n.nodeValue) return;
    const p = n.parentElement;
    if (p && !p.closest(SKIP)) { const t = tr(n.nodeValue); if (t != null) n.nodeValue = t; }
    sudah.set(n, n.nodeValue);
  }
  function atribut(e) {
    if (e.closest(SKIP)) return;
    for (const a of ATTR) if (e.hasAttribute(a)) { const t = tr(e.getAttribute(a)); if (t != null) e.setAttribute(a, t); }
  }
  function jalan(root) {
    if (root.nodeType === 3) { teks(root); return; }
    if (root.nodeType !== 1 || root.closest(SKIP)) return;
    atribut(root);
    root.querySelectorAll('[placeholder],[title],[aria-label]').forEach(atribut);
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let x; while ((x = tw.nextNode())) teks(x);
  }
  const trMsg = (s) => (s == null ? s : (tr(s) || s));
  if (EN) {
    document.documentElement.lang = 'en';
    jalan(document.body);
    new MutationObserver((ms) => {
      for (const m of ms) {
        if (m.type === 'characterData') teks(m.target);
        else if (m.type === 'attributes') atribut(m.target);
        else m.addedNodes.forEach(jalan);
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTR });
    ['alert', 'confirm', 'prompt'].forEach((k) => { const f = window[k]; if (typeof f === 'function') window[k] = function (msg, ...r) { return f.call(window, trMsg(msg), ...r); }; });
  }
  // pilihan di Opsi → Tampilan
  const seg = document.getElementById('bhsSeg');
  if (seg) {
    seg.querySelectorAll('button').forEach((b) => b.classList.toggle('active', (b.dataset.b === 'en') === EN));
    seg.addEventListener('click', (ev) => {
      const b = ev.target.closest('button[data-b]'); if (!b || (b.dataset.b === 'en') === EN) return;
      Store.LS.set(KEY, b.dataset.b);
      if (window.App && App.toast) App.toast(b.dataset.b === 'en' ? 'Switching to English…' : 'Ganti ke bahasa Indonesia…');
      setTimeout(() => location.reload(), 400);
    });
  }
  window.App = window.App || {};
  App.I18n = { en: EN, tr: trMsg, KEY };
})();
