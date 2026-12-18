/* Kalimat keunggulan poster dari AI (dipakai kalau kotak "Deskripsi Keunggulan" dikosongkan).
 * AI diminta menulis ciri khas tipe/seri laptopnya (bodi, bobot, keyboard, layar, kelas, cocok buat apa),
 * bukan cuma RAM & SSD. Hasil disimpan per tipe laptop di lb_tagline_ai (ikut backup), jadi tipe yang sama
 * gak nanya AI lagi. Tanpa API Key AI / AI gagal → tetap pakai kalimat otomatis biasa (Poster.autoTagline). */
(function () {
  const KEY = 'lb_tagline_ai', MAKS = 300;
  // sama seperti ulasan katalog: hal yang gak boleh dikarang AI
  const RAWAN = /baterai|battery|\d+\s*jam\b|fps|valorant|pubg|gta|genshin|mobile legends?|free ?fire|dota|minecraft|mulus|lecet|segel|like new|seperti baru|masih baru|garansi|rp\.?\s*\d|harga|murah|promo|diskon|charger|dus\b|box\b|kelengkapan/i;
  const db = () => { const v = window.Store && Store.LS.get(KEY, null); return v && typeof v === 'object' ? v : {}; };
  const simpan = (d) => {
    const ks = Object.keys(d);
    if (ks.length > MAKS) ks.sort((a, b) => (d[a].t || 0) - (d[b].t || 0)).slice(0, ks.length - MAKS).forEach((k) => { delete d[k]; });
    Store.LS.set(KEY, d);
  };
  /** kunci tipe laptop: nama tanpa kondisi/kata pasaran, huruf besar, spasi rapat */
  function kunci(s) {
    const n = String((s && s.nama) || '').toUpperCase()
      .replace(/\((2ND|SECOND|BEKAS|SEKEN|NEW|BARU)\)/g, ' ').replace(/\b(LAPTOP|NOTEBOOK|SECOND|2ND|BEKAS|SEKEN)\b/g, ' ')
      .replace(/[^A-Z0-9+ ]/g, ' ').replace(/\s+/g, ' ').trim();
    return n.length >= 3 ? n : '';
  }
  const bersih = (t) => String(t || '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/\s+/g, ' ').trim().replace(/^\s*(?:[-•*]|\d+[.)])\s+/, '').replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').trim();
  /** kalimat layak pakai: 4–14 kata, gak nyebut hal rawan */
  function layak(t) {
    const k = t.split(/\s+/).filter(Boolean).length;
    return k >= 4 && k <= 14 && t.length <= 110 && !RAWAN.test(t);
  }
  function spekRingkas(s) {
    return ((s && s.specs) || []).filter((x) => String(x.value || '').trim() && /prosesor|cpu|grafis|gpu|vga|layar|display/i.test(x.label || ''))
      .map((x) => `${x.label}: ${x.value}`).join('; ').slice(0, 220);
  }
  function prompt(s, hindari) {
    const sp = spekRingkas(s);
    return `Kamu copywriter toko laptop. Tulis 3 kalimat keunggulan singkat untuk kapsul poster jualan laptop "${String(s.nama || '').trim()}"${sp ? ` (${sp})` : ''}.
Aturan:
- Tiap kalimat 6 sampai 12 kata, bahasa Indonesia santai tapi meyakinkan. Tanpa emoji, tanpa tanda kutip.
- Tonjolkan ciri khas tipe atau seri laptop ini yang memang dikenal orang, misalnya bahan dan kekokohan bodi, bobot atau ketipisan, keyboard, layar, desain, kelasnya (bisnis, gaming, kreator, pelajar), dan cocok dipakai buat apa.
- Jangan cuma menyebut RAM dan SSD. Boleh menyinggung prosesor atau kartu grafis kalau itu kelebihan utamanya.
- 3 kalimat harus beda sudut pandang dan beda pola kalimat.
- Kalau kamu gak yakin ciri khas seri ini, tulis kelebihan umum kelas laptopnya. Jangan mengarang fitur yang belum tentu ada.
- Jangan menyebut harga, promo, garansi, kondisi fisik, kelengkapan, baterai, lama pemakaian dalam jam, nama game, atau FPS.${hindari && hindari.length ? `
- Jangan mengulang kalimat ini: ${hindari.map((x) => `"${x}"`).join('; ')}` : ''}
Kembalikan HANYA JSON array: [{"teks":"..."},{"teks":"..."},{"teks":"..."}]`;
  }
  /** kalimat AI yang lagi dipakai buat tipe ini (null kalau belum ada) */
  function get(s) {
    const k = kunci(s); if (!k) return null;
    const r = db()[k];
    return r && Array.isArray(r.list) && r.list.length ? r.list[(r.i || 0) % r.list.length] : null;
  }
  const jalan = new Map(); // tipe yang lagi ditanyakan (biar gak dobel)
  /** minta kalimat ke AI tanpa layar loading. baru=true → minta set kalimat baru (tombol "Kalimat lain"). */
  function minta(s, baru) {
    const k = kunci(s);
    if (!k || !window.App || !App.AIKeys || !App.AIKeys.any() || !App.askAI) return Promise.resolve(null);
    if (jalan.has(k)) return jalan.get(k);
    const lama = db()[k];
    const hindari = baru && lama && Array.isArray(lama.list) ? lama.list : [];
    const p = App.askAI(prompt(s, hindari), { diam: true }).then((res) => {
      const list = [];
      ((res && res.list) || []).forEach((x) => {
        const t = bersih(typeof x === 'string' ? x : x && (x.teks || x.text || x.kalimat));
        if (t && layak(t) && !list.includes(t) && !hindari.includes(t)) list.push(t);
      });
      if (!list.length) return null;
      const d = db(); d[k] = { list: list.slice(0, 3), i: 0, t: Date.now() }; simpan(d);
      return list[0];
    }).catch(() => null).finally(() => { jalan.delete(k); });
    jalan.set(k, p);
    return p;
  }
  /** pastikan tipe ini punya kalimat AI (pakai simpanan kalau ada) */
  function pastikan(s) { const t = get(s); return t ? Promise.resolve(t) : minta(s, false); }
  /** ganti ke kalimat berikutnya; habis → minta set baru ke AI */
  function lain(s) {
    const k = kunci(s); if (!k) return Promise.resolve(null);
    const d = db(), r = d[k];
    if (r && Array.isArray(r.list) && (r.i || 0) + 1 < r.list.length) {
      r.i = (r.i || 0) + 1; r.t = Date.now(); simpan(d); return Promise.resolve(r.list[r.i]);
    }
    return minta(s, true);
  }
  const sibuk = (s) => jalan.has(kunci(s));
  window.TaglineAI = { kunci, get, pastikan, lain, sibuk, layak };
})();
