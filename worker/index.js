/* Katalog Online Laptop Bengkulu (Cloudflare Worker)
 *  - File aplikasi (folder web/) tetap dilayani sebagai static assets.
 *  - /k            : halaman katalog publik (link di bio IG/TikTok)
 *  - /u/<kode>     : link satu unit (pratinjau WA/IG pakai foto unit)
 *  - /img/<id>     : foto unit
 *  - /api/katalog  : GET data publik; POST terbitkan dari aplikasi (butuh kunci)
 *  - /api/katalog/img[/<id>] : daftar foto (GET) / unggah foto (PUT), butuh kunci
 *  - /api/katalog/stat : POST catatan pengunjung anonim dari halaman katalog; GET rekap harian (butuh kunci)
 *  - /api/katalog/servis : POST daftar servis aktif dari aplikasi (butuh kunci), tanpa nama & nomor pelanggan
 *  - /jual : form buat orang yang mau jual laptopnya ke toko. /api/katalog/jual: POST tawaran (publik, dibatasi);
 *    GET daftar tawaran & POST /api/katalog/jual/hapus (butuh kunci). Tawaran disimpan sementara (maks. 60 hari) sampai diambil aplikasi.
 *  - /s/<kode>     : halaman cek status servis buat pelanggan (kode acak 10 huruf, tidak diindeks Google)
 *  - /app-<kode>/   : aplikasi web (alamat rahasia, kode = 16 huruf awal hash kunci katalog). Alamat lain → /k
 * Kunci: secret KATALOG_KUNCI bila diisi di Cloudflare; kalau tidak, kunci dari terbitan pertama disimpan (hash) di KV. */
import PAGE from './katalog.html';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Katalog-Kunci',
  'Access-Control-Max-Age': '86400',
};
const MAX_JSON = 2 * 1024 * 1024, MAX_IMG = 3 * 1024 * 1024;
const TGL = /^\d{4}-\d{2}-\d{2}$/;
const IMG_ID = /^ph_[a-f0-9]{24}t?$/, IMG_DASAR = /^ph_[a-f0-9]{24}$/, KODE = /^[a-z0-9]{6,20}$/, SV_KODE = /^[a-z0-9]{10}$/;
const MAX_SERVIS = 300, SV_STATUS = ['ANTRI', 'PROSES', 'SELESAI', 'DIAMBIL'];

const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), {
  status, headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, CORS, extra),
});
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
async function sha256(text) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

/** cek kunci dari aplikasi. Kunci pertama yang dipakai menerbitkan disimpan sebagai pemilik. */
async function cekKunci(req, env, bolehKlaim) {
  const k = req.headers.get('X-Katalog-Kunci') || '';
  if (k.length < 24 || k.length > 128) return false;
  if (env.KATALOG_KUNCI) return k === env.KATALOG_KUNCI;
  const h = await sha256(k);
  const ada = await env.KATALOG.get('kunci');
  if (ada) return ada === h;
  if (!bolehKlaim) return false;
  await env.KATALOG.put('kunci', h);
  return true;
}

/** kebutuhan "Cocok buat" / "Bantu pilihin" (sama dengan aplikasi & halaman katalog) */
const KEB = ['gaming', 'desain', 'coding', 'kantor', 'sekolah', 'harian'];
const KEB_NAMA = { gaming: 'Gaming', desain: 'Desain & Editing', coding: 'Coding', kantor: 'Kantor', sekolah: 'Sekolah & Kuliah', harian: 'Browsing & Nonton' };

function bersihkan(d) {
  // simpan hanya kolom publik yang dikenal (data dari aplikasi tidak boleh membawa modal)
  const s = (v, n) => String(v == null ? '' : v).slice(0, n);
  const angka = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.round(Number(v)) : 0);
  const unit = (u) => {
    const st = ['ready', 'dipesan', 'sold'].includes(u.status) ? u.status : 'ready';
    const o = {
      kode: s(u.kode, 20).toLowerCase(), nama: s(u.nama, 120), spek: s(u.spek, 160), brand: s(u.brand, 40),
      specs: (Array.isArray(u.specs) ? u.specs : []).slice(0, 12).map((x) => ({ label: s(x && x.label, 40), value: s(x && x.value, 120) })).filter((x) => x.value),
      garansi: s(u.garansi, 40), deskripsi: s(u.deskripsi, 1200), status: st,
      imgs: (Array.isArray(u.imgs) ? u.imgs : []).filter((x) => IMG_DASAR.test(x)).slice(0, 5),
      mirip: (Array.isArray(u.mirip) ? u.mirip : []).map((x) => s(x, 20)).slice(0, 3),
    };
    if (st !== 'sold') {
      o.harga = angka(u.harga); if (angka(u.hargaCoret) > o.harga) o.hargaCoret = angka(u.hargaCoret); if (u.promo) o.promo = s(u.promo, 30);
      // "Cocok buat" (dihitung aplikasi dari spek) dan ulasan yang sudah disetujui pemilik
      const ck = [...new Set((Array.isArray(u.cocok) ? u.cocok : []).filter((x) => KEB.includes(x)))];
      if (ck.length) { o.cocok = ck; if (u.cocokTx) o.cocokTx = s(u.cocokTx, 220); if (u.cocokTxEn) o.cocokTxEn = s(u.cocokTxEn, 220); }
      if (u.ulasan) o.ulasan = s(u.ulasan, 600);
      // hasil cek toko: daftar bagian yang normal / ada catatan, kesehatan baterai, catatan bebas
      const c = u.cek && typeof u.cek === 'object' ? u.cek : null;
      if (c) {
        const daftar = (x) => [...new Set((Array.isArray(x) ? x : []).map((y) => s(y, 30).trim()).filter(Boolean))].slice(0, 12);
        const k = { ok: daftar(c.ok), cat: daftar(c.cat) };
        const bat = angka(c.bat); if (bat && bat <= 100) k.bat = bat;
        if (c.catatan) k.catatan = s(c.catatan, 300);
        if (TGL.test(String(c.at || ''))) k.at = c.at;
        if (k.ok.length || k.cat.length || k.bat || k.catatan) o.cek = k;
      }
    }
    if (TGL.test(String(u.masuk || ''))) o.masuk = u.masuk;
    if (st === 'sold' && u.soldAt) o.soldAt = s(u.soldAt, 30);
    // foto yang punya versi latar transparan (ph_…t), buat tema gelap
    const bn = (Array.isArray(u.bening) ? u.bening : []).filter((x) => o.imgs.includes(x));
    if (bn.length) o.bening = bn;
    return o;
  };
  const units = (Array.isArray(d.units) ? d.units : []).slice(0, 500).map(unit).filter((u) => KODE.test(u.kode) && u.nama);
  const arsip = (Array.isArray(d.arsip) ? d.arsip : []).slice(0, 500).map((a) => ({
    kode: s(a.kode, 20).toLowerCase(), nama: s(a.nama, 120), mirip: (Array.isArray(a.mirip) ? a.mirip : []).map((x) => s(x, 20)).slice(0, 3),
  })).filter((a) => KODE.test(a.kode));
  const t = d.toko || {};
  // testimoni pembeli (cuma nama depan & kota)
  const testi = (Array.isArray(d.testi) ? d.testi : []).slice(0, 12).map((x) => ({
    nama: s(x && x.nama, 20).trim().split(/\s+/)[0] || '', kota: s(x && x.kota, 30).trim(), teks: s(x && x.teks, 300).trim(),
    bintang: Math.min(5, Math.max(1, Math.round(Number(x && x.bintang) || 5))), unit: s(x && x.unit, 60).trim(),
  })).filter((x) => x.teks && x.nama);
  return {
    toko: Object.assign({ nama: s(t.nama, 60) || 'Laptop Bengkulu', wa: s(t.wa, 20).replace(/\D/g, ''), waTampil: s(t.waTampil, 30), ig: s(t.ig, 40), tiktok: s(t.tiktok, 40), alamat: s(t.alamat, 160) },
      // DP minimal (persen) yang diterima toko; 0 / kosong = tidak ditampilkan
      (() => { const p = Math.round(Number(t.dp)); return p >= 1 && p <= 90 ? { dp: p } : {}; })()),
    units, arsip, testi, at: new Date().toISOString(),
  };
}

// ---------- cek status servis (buat pelanggan) ----------
/** daftar servis dari aplikasi → cuma kolom publik. Nama & nomor WA pelanggan tidak pernah disimpan. */
function bersihkanServis(d) {
  const s = (v, n) => String(v == null ? '' : v).slice(0, n).trim();
  const angka = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.round(Number(v)) : 0);
  const tgl = (v) => (TGL.test(String(v || '')) ? String(v) : '');
  const out = {};
  (Array.isArray(d && d.list) ? d.list : []).slice(0, MAX_SERVIS).forEach((x) => {
    const k = s(x && x.k, 10).toLowerCase();
    if (!SV_KODE.test(k)) return;
    const total = angka(x.total);
    out[k] = {
      no: s(x.no, 40), perangkat: s(x.perangkat, 20), unit: s(x.unit, 80), keluhan: s(x.keluhan, 300), tindakan: s(x.tindakan, 300),
      status: SV_STATUS.includes(x.status) ? x.status : 'ANTRI', masuk: tgl(x.masuk), selesai: tgl(x.selesai), diambil: tgl(x.diambil),
      total, dibayar: Math.min(total, angka(x.dibayar)), garansi: Math.min(365, angka(x.garansi)),
    };
  });
  return { at: new Date().toISOString(), list: out };
}

const SV_LANGKAH = [['ANTRI', 'Diterima'], ['PROSES', 'Dikerjakan'], ['SELESAI', 'Selesai'], ['DIAMBIL', 'Diambil']];
const SV_LANGKAH_EN = { ANTRI: 'Received', PROSES: 'In progress', SELESAI: 'Done', DIAMBIL: 'Picked up' };
const SV_PESAN_EN = {
  ANTRI: ['We have received your unit', 'It is in the queue to be checked and repaired. We will let you know when there is progress.'],
  PROSES: ['Your unit is being repaired', 'Our technician is working on it. This page updates as soon as the repair is done.'],
  SELESAI: ['Repair done, ready for pick up', 'Please pick up your unit at the store. If you have questions first, chat with us on WhatsApp.'],
  DIAMBIL: ['Unit picked up', 'Thank you for choosing us for your repair. We hope it keeps running well for a long time.'],
};
const SV_PESAN = {
  ANTRI: ['Unit Kakak sudah kami terima', 'Lagi antre buat dicek dan dikerjakan. Kami kabari lagi kalau ada perkembangan.'],
  PROSES: ['Unit Kakak lagi dikerjakan', 'Teknisi kami sedang menangani unitnya. Halaman ini ikut berubah begitu servisnya selesai.'],
  SELESAI: ['Servis selesai, unit siap diambil', 'Silakan ambil unitnya di toko. Kalau mau tanya dulu, chat kami lewat WhatsApp.'],
  DIAMBIL: ['Unit sudah diambil', 'Terima kasih sudah servis di tempat kami. Semoga laptopnya awet dan lancar dipakai.'],
};
const rpTx = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
const tglTx = (t, en) => {
  if (!TGL.test(String(t || ''))) return '';
  const B = en ? ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
    : ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const [y, m, d] = t.split('-').map(Number); return `${d} ${B[m - 1]} ${y}`;
};
/** halaman cek status servis buat pelanggan. en = versi English (link ?lang=en, ada tombol ganti bahasa) */
function halamanServis(toko, r, origin, en) {
  const L = (id, e) => (en ? e : id);
  const nama = (toko && toko.nama) || 'Laptop Bengkulu', wa = (toko && toko.wa) || '';
  const unit = r ? [r.perangkat, r.unit].filter(Boolean).join(' ') || L('Unit servis', 'Service unit') : '';
  const tanya = r ? L(`Halo ${nama}, saya mau tanya status servis ${r.no || unit}.`, `Hello ${nama}, I would like to ask about the status of my repair ${r.no || unit}.`)
    : L(`Halo ${nama}, saya mau tanya status servis saya.`, `Hello ${nama}, I would like to ask about the status of my repair.`);
  const waBtn = wa ? `<a class="wa" href="https://wa.me/${esc(wa)}?text=${esc(encodeURIComponent(tanya))}" target="_blank" rel="noopener">${L('Tanya via WhatsApp', 'Ask on WhatsApp')}</a>` : '';
  let isi;
  if (!r) {
    isi = `<div class="kartu"><h1>${L('Status servis gak ketemu', 'Repair status not found')}</h1><p class="sub">${L('Link ini mungkin salah ketik, atau servisnya sudah lama selesai. Tanyakan langsung ke kami ya.', 'This link may be mistyped, or the repair was finished a long time ago. Please ask us directly.')}</p>${waBtn}</div>`;
  } else {
    const idx = SV_LANGKAH.findIndex((x) => x[0] === r.status);
    const P = en ? SV_PESAN_EN : SV_PESAN;
    const [judul, ket] = P[r.status] || P.ANTRI;
    const langkah = SV_LANGKAH.map(([k, l], i) => `<li class="${i < idx ? 'lewat' : i === idx ? 'kini' : ''}"><i>${i < idx ? '✓' : i + 1}</i><span>${en ? SV_LANGKAH_EN[k] : l}</span></li>`).join('');
    const baris = [];
    if (r.keluhan) baris.push([L('Keluhan', 'Problem'), esc(r.keluhan)]);
    if (r.tindakan) baris.push([L('Pengerjaan', 'Work done'), esc(r.tindakan)]);
    if (r.masuk) baris.push([L('Masuk', 'Received'), tglTx(r.masuk, en)]);
    if (r.selesai) baris.push([L('Selesai', 'Finished'), tglTx(r.selesai, en)]);
    if (r.diambil) baris.push([L('Diambil', 'Picked up'), tglTx(r.diambil, en)]);
    const biaya = L('Biaya', 'Cost');
    if (r.total) baris.push([biaya, r.dibayar >= r.total ? `${rpTx(r.total)} <b class="ok">${L('LUNAS', 'PAID')}</b>` : `${rpTx(r.total)}${r.dibayar ? `<br><small>${L(`sudah dibayar ${rpTx(r.dibayar)}, sisa <b>${rpTx(r.total - r.dibayar)}</b>`, `paid ${rpTx(r.dibayar)}, remaining <b>${rpTx(r.total - r.dibayar)}</b>`)}</small>` : ''}`]);
    else if (r.status === 'ANTRI' || r.status === 'PROSES') baris.push([biaya, L('Dikabari setelah dicek', 'We will tell you after checking')]);
    if (r.garansi) baris.push([L('Garansi servis', 'Repair warranty'), L(`${r.garansi} hari, mulai saat unit diambil`, `${r.garansi} days, starting when the unit is picked up`)]);
    if (r.no) baris.push([L('No. servis', 'Service no.'), esc(r.no)]);
    isi = `<div class="kartu"><p class="unit">${esc(unit)}</p><h1>${judul}</h1><p class="sub">${ket}</p>
      <ol class="langkah">${langkah}</ol>
      <table>${baris.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>${waBtn}</div>`;
  }
  return `<!doctype html><html lang="${en ? 'en' : 'id'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${L('Status Servis', 'Repair Status')} | ${esc(nama)}</title><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#0A2472">
<style>
@font-face{font-family:'Barlow';font-weight:500;font-display:swap;src:url(/fonts/barlow-latin-500-normal.woff2) format('woff2')}
@font-face{font-family:'Barlow';font-weight:700;font-display:swap;src:url(/fonts/barlow-latin-700-normal.woff2) format('woff2')}
@font-face{font-family:'Barlow Condensed';font-weight:700;font-display:swap;src:url(/fonts/barlow-condensed-latin-700-normal.woff2) format('woff2')}
@font-face{font-family:'Oswald';font-weight:700;font-display:swap;src:url(/fonts/oswald-latin-700-normal.woff2) format('woff2')}
:root{--navy:#0A2472;--red:#D90429;--wa:#1DA851;--bg:#F1F4FA;--card:#fff;--line:#DCE2EF;--text:#15183A;--muted:#69718C;--soft:#E9EEF8;--ok:#15803D}
@media(prefers-color-scheme:dark){:root{--bg:#0B1023;--card:#141B36;--line:#26305A;--text:#E8ECFA;--muted:#9AA3C4;--soft:#1C2548;--ok:#4ADE80}}
*{box-sizing:border-box}html,body{margin:0;background:var(--bg);color:var(--text);font:500 16px/1.45 'Barlow',system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif}
.top{background:linear-gradient(160deg,#0A2472,#13318F);color:#fff;padding:16px;display:flex;align-items:center;gap:10px}
.top{padding:14px;gap:12px}.top img{width:46px;height:36px;object-fit:contain;flex:none}.top b{display:block;font:700 21px/1.1 'Oswald','Barlow Condensed',sans-serif;letter-spacing:.4px;text-transform:uppercase}.top small{display:block;opacity:.85;font-size:13.5px;margin-top:3px}
main{max-width:560px;margin:0 auto;padding:16px}
.kartu{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:20px 18px}
.unit{margin:0 0 4px;color:var(--muted);font-weight:700;font-size:14px;text-transform:uppercase;letter-spacing:.03em}
h1{margin:0;font:700 27px/1.12 'Barlow Condensed','Barlow',sans-serif;text-transform:uppercase;letter-spacing:.2px}.sub{margin:8px 0 0;color:var(--muted)}
.langkah{list-style:none;margin:20px 0 18px;padding:0;display:grid;grid-template-columns:repeat(4,1fr);position:relative}
.langkah:before{content:'';position:absolute;left:12.5%;right:12.5%;top:17px;height:3px;background:var(--line)}
.langkah li{position:relative;text-align:center;font-size:13px;color:var(--muted);font-weight:700}
@media(max-width:350px){.langkah li{font-size:11.5px}}
.langkah i{display:flex;align-items:center;justify-content:center;width:36px;height:36px;margin:0 auto 6px;border-radius:50%;background:var(--soft);border:3px solid var(--line);font-style:normal;position:relative}
.langkah li.lewat i{background:var(--navy);border-color:var(--navy);color:#fff}
.langkah li.kini{color:var(--text)}.langkah li.kini i{background:var(--red);border-color:var(--red);color:#fff;box-shadow:0 0 0 5px rgba(217,4,41,.18)}
table{width:100%;border-collapse:collapse;font-size:15px}td{padding:9px 0;border-top:1px solid var(--line);vertical-align:top}
td:first-child{color:var(--muted);width:40%;padding-right:10px}.ok{color:var(--ok)}small{color:var(--muted)}
.wa{display:flex;align-items:center;justify-content:center;min-height:50px;margin-top:18px;border-radius:14px;background:var(--wa);color:#fff;font-weight:700;text-decoration:none;font-size:17px}
.kat{display:block;text-align:center;margin:18px 0 8px;color:var(--muted);font-size:14px}.kat a{color:inherit;font-weight:700}
.top div{flex:1;min-width:0}.bhs{flex:none;min-width:44px;height:38px;padding:0 10px;border-radius:19px;background:rgba(255,255,255,.16);color:#fff;font-weight:700;font-size:14px;letter-spacing:.04em;text-decoration:none;display:flex;align-items:center;justify-content:center}
</style></head><body>
<header class="top"><img src="/img/logo-lb.png" alt=""><div><b>${esc(nama)}</b><small>${L('Cek status servis', 'Check repair status')}</small></div><a class="bhs" href="?lang=${en ? 'id' : 'en'}" aria-label="${en ? 'Ganti ke Bahasa Indonesia' : 'Switch to English'}">${en ? 'ID' : 'EN'}</a></header>
<main>${isi}<p class="kat">${L('Lagi cari laptop?', 'Looking for a laptop?')} <a href="${esc(origin)}/k${en ? '?lang=en' : ''}">${L('Lihat katalog kami', 'See our catalog')}</a></p></main>
</body></html>`;
}

// ---------- form jual laptop (orang yang mau jual laptopnya ke toko) ----------
const JUAL_KONDISI = ['mulus', 'normal', 'kendala'];
const JUAL_LENGKAP = ['charger', 'dus', 'nota'];
const MAX_JUAL = 300, JUAL_TTL = 60 * 86400, JUAL_ID = /^j[a-z0-9]{6}$/;
const potong = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
/** bersihkan isian form jual; null kalau isian wajib kosong / gak masuk akal */
function bersihkanJual(d) {
  if (!d || typeof d !== 'object') return null;
  const wa = String(d.wa || '').replace(/[^\d]/g, '').replace(/^0/, '62');
  const r = {
    nama: potong(d.nama, 60), wa, kota: potong(d.kota, 40), laptop: potong(d.laptop, 80),
    prosesor: potong(d.prosesor, 60), ram: potong(d.ram, 20), simpan: potong(d.simpan, 30),
    kondisi: JUAL_KONDISI.includes(d.kondisi) ? d.kondisi : '', minus: String(d.minus == null ? '' : d.minus).replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, 400),
    lengkap: Array.isArray(d.lengkap) ? JUAL_LENGKAP.filter((x) => d.lengkap.includes(x)) : [],
    harga: Number(d.harga) || 0, catatan: String(d.catatan == null ? '' : d.catatan).replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, 400),
    en: d.en === true,
  };
  if (r.harga > 0 && r.harga < 1000) r.harga *= 1e6; // "4,5" jt diketik tanpa nol
  r.harga = r.harga > 0 && r.harga <= 200e6 ? Math.round(r.harga) : 0;
  if (!r.nama || !r.laptop || r.wa.length < 9 || r.wa.length > 15) return null;
  return r;
}
function halamanJual(toko, origin, en) {
  const L = (id, e) => (en ? e : id);
  const nama = (toko && toko.nama) || 'Laptop Bengkulu', wa = (toko && toko.wa) || '';
  const kondisi = [['mulus', L('Mulus', 'Like new'), L('Gak ada lecet berarti', 'No real scratches')], ['normal', L('Normal', 'Normal'), L('Ada lecet pemakaian', 'Some wear and scuffs')], ['kendala', L('Ada kendala', 'Has issues'), L('Ada yang rusak / gak normal', 'Something is broken')]];
  const lengkap = [['charger', 'Charger'], ['dus', L('Dus / box', 'Box')], ['nota', L('Nota pembelian', 'Purchase receipt')]];
  const T = {
    salah: L('Isi nama, nomor WhatsApp, dan merek/tipe laptopnya dulu ya.', 'Please fill in your name, WhatsApp number and laptop model.'),
    gagal: L('Penawaran belum kekirim. Coba lagi, atau kirim lewat WhatsApp.', 'The offer was not sent. Try again, or send it on WhatsApp.'),
    banyak: L('Terlalu banyak penawaran dari jaringan ini. Coba lagi nanti, atau kirim lewat WhatsApp.', 'Too many offers from this network. Try again later, or send it on WhatsApp.'),
    kirim: L('Kirim penawaran', 'Send offer'), proses: L('Mengirim…', 'Sending…'),
    halo: L('Halo ' + nama + ', saya mau jual laptop', 'Hello ' + nama + ', I would like to sell my laptop'),
    kode: L('kode', 'code'), foto: L('Ini fotonya:', 'Here are the photos:'),
    k: { mulus: L('Mulus', 'Like new'), normal: L('Normal, ada lecet pemakaian', 'Normal, some wear'), kendala: L('Ada kendala', 'Has issues') },
    lb: { harga: L('Harga yang diminta', 'Asking price'), kondisi: L('Kondisi', 'Condition'), minus: L('Kendala / minus', 'Issues'), lengkap: L('Kelengkapan', 'Included'), kota: L('Kota', 'City'), spek: L('Spek', 'Specs'), catatan: L('Catatan', 'Notes') },
    lengkapNama: { charger: 'Charger', dus: L('Dus', 'Box'), nota: L('Nota', 'Receipt') },
  };
  const boot = JSON.stringify({ wa, T, en: !!en }).replace(/</g, '\\u003c');
  return `<!doctype html><html lang="${en ? 'en' : 'id'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${L('Jual Laptop', 'Sell Your Laptop')} | ${esc(nama)}</title><meta name="theme-color" content="#0A2472">
<meta name="description" content="${esc(L(`Mau jual laptop bekas? Isi form, ${nama} taksir harganya lewat WhatsApp.`, `Want to sell your used laptop? Fill in the form and ${nama} will quote you on WhatsApp.`))}">
<meta property="og:title" content="${esc(L('Jual laptop kamu ke ', 'Sell your laptop to ') + nama)}"><meta property="og:image" content="${esc(origin)}/img/logo-full.png">
<style>
@font-face{font-family:'Barlow';font-weight:500;font-display:swap;src:url(/fonts/barlow-latin-500-normal.woff2) format('woff2')}
@font-face{font-family:'Barlow';font-weight:700;font-display:swap;src:url(/fonts/barlow-latin-700-normal.woff2) format('woff2')}
@font-face{font-family:'Barlow Condensed';font-weight:700;font-display:swap;src:url(/fonts/barlow-condensed-latin-700-normal.woff2) format('woff2')}
@font-face{font-family:'Oswald';font-weight:700;font-display:swap;src:url(/fonts/oswald-latin-700-normal.woff2) format('woff2')}
:root{--navy:#0A2472;--red:#D90429;--wa:#1DA851;--bg:#F1F4FA;--card:#fff;--line:#DCE2EF;--text:#15183A;--muted:#69718C;--soft:#E9EEF8;--ok:#15803D;--in:#fff;--pilih:#E6ECFA;--navy-tx:#0A2472}
@media(prefers-color-scheme:dark){:root{--bg:#0B1023;--card:#141B36;--line:#26305A;--text:#E8ECFA;--muted:#9AA3C4;--soft:#1C2548;--ok:#4ADE80;--in:#0F1630;--pilih:#1F2B52;--navy-tx:#9DB4FF}}
*{box-sizing:border-box}html,body{margin:0;background:var(--bg);color:var(--text);font:500 16px/1.45 'Barlow',system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif}
.top{background:linear-gradient(160deg,#0A2472,#13318F);color:#fff;padding:16px;display:flex;align-items:center;gap:10px}
.top{padding:14px;gap:12px}.top img{width:46px;height:36px;object-fit:contain;flex:none}.top b{display:block;font:700 21px/1.1 'Oswald','Barlow Condensed',sans-serif;letter-spacing:.4px;text-transform:uppercase}.top small{display:block;opacity:.85;font-size:13.5px;margin-top:3px}
.top div{flex:1;min-width:0}.bhs{flex:none;min-width:44px;height:38px;padding:0 10px;border-radius:19px;background:rgba(255,255,255,.16);color:#fff;font-weight:700;font-size:14px;letter-spacing:.04em;text-decoration:none;display:flex;align-items:center;justify-content:center}
main{max-width:560px;margin:0 auto;padding:16px 16px 40px}
.kartu{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:20px 18px}
h1{margin:0;font:700 28px/1.1 'Barlow Condensed','Barlow',sans-serif;text-transform:uppercase;letter-spacing:.2px}.sub{margin:6px 0 0;color:var(--muted)}
.langkah{margin:14px 0 4px;padding:0;list-style:none;display:grid;gap:6px;font-size:14.5px;color:var(--muted)}
.langkah li{display:flex;gap:9px;align-items:flex-start}.langkah b{flex:none;width:22px;height:22px;border-radius:50%;background:var(--pilih);color:var(--navy-tx);font-size:13px;display:flex;align-items:center;justify-content:center;margin-top:1px}
fieldset{border:0;margin:18px 0 0;padding:0;min-width:0}legend,label.l{display:block;font-weight:700;font-size:15px;margin:0 0 6px;padding:0}
.l small,legend small{font-weight:500;color:var(--muted)}
.f{margin-top:14px}
input,textarea{width:100%;font:inherit;font-size:16px;color:var(--text);background:var(--in);border:1.5px solid var(--line);border-radius:12px;padding:12px 13px;outline:none}
textarea{min-height:76px;resize:vertical}input:focus,textarea:focus{border-color:#3D5BD9}
.dua{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.pil{display:grid;gap:8px}.pil label{display:flex;align-items:center;gap:11px;padding:11px 13px;border:1.5px solid var(--line);border-radius:12px;cursor:pointer;background:var(--in)}
.pil input{width:20px;height:20px;flex:none;margin:0;padding:0;accent-color:#0A2472}.pil span{min-width:0}.pil b{display:block;font-size:15px}.pil small{display:block;color:var(--muted);font-size:13px;line-height:1.3}
.pil label:has(input:checked){border-color:#3D5BD9;background:var(--pilih)}
.cek{display:flex;flex-wrap:wrap;gap:8px}.cek label{display:flex;align-items:center;gap:8px;padding:9px 13px;border:1.5px solid var(--line);border-radius:22px;cursor:pointer;background:var(--in);font-size:15px}
.cek label{white-space:nowrap}.cek input{width:18px;height:18px;flex:none;margin:0;padding:0;accent-color:#0A2472}.cek label:has(input:checked){border-color:#3D5BD9;background:var(--pilih)}
.rp{position:relative}.rp span{position:absolute;left:13px;top:50%;transform:translateY(-50%);color:var(--muted);font-weight:700}.rp input{padding-left:42px}
.hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
.kirim{width:100%;min-height:52px;margin-top:20px;border:0;border-radius:14px;background:var(--navy);color:#fff;font:700 19px 'Barlow Condensed','Barlow',system-ui,sans-serif;text-transform:uppercase;letter-spacing:.5px;cursor:pointer;display:flex;align-items:center;justify-content:center}
html .kirim:disabled{opacity:.6}
.err{margin:12px 0 0;color:var(--red);font-weight:700;font-size:15px}
.priv{margin:12px 0 0;color:var(--muted);font-size:13.5px;line-height:1.4}
.wa{display:flex;align-items:center;justify-content:center;gap:8px;min-height:50px;margin-top:14px;border-radius:14px;background:var(--wa);color:#fff;font-weight:700;text-decoration:none;font-size:17px;padding:0 12px;text-align:center}
.ok-ic{width:56px;height:56px;border-radius:50%;background:var(--ok);color:#fff;display:flex;align-items:center;justify-content:center;font-size:30px;margin:0 0 12px}
.kode{display:inline-block;margin-top:10px;padding:4px 10px;border-radius:8px;background:var(--soft);font-weight:700;letter-spacing:.06em}
.kat{display:block;text-align:center;margin:18px 0 8px;color:var(--muted);font-size:14px}.kat a{color:inherit;font-weight:700}
@media(max-width:360px){.dua{grid-template-columns:1fr}h1{font-size:25px}}
</style></head><body>
<header class="top"><img src="/img/logo-lb.png" alt=""><div><b>${esc(nama)}</b><small>${L('Jual laptop kamu ke kami', 'Sell your laptop to us')}</small></div><a class="bhs" href="?lang=${en ? 'id' : 'en'}" aria-label="${en ? 'Ganti ke Bahasa Indonesia' : 'Switch to English'}">${en ? 'ID' : 'EN'}</a></header>
<main><div class="kartu" id="kartu">
<h1>${L('Mau jual laptop?', 'Want to sell your laptop?')}</h1>
<p class="sub">${L('Isi data laptopnya, nanti kami taksir harganya lewat WhatsApp. Gratis dan gak ada kewajiban jual.', 'Tell us about your laptop and we will send you a price on WhatsApp. Free, and you are not obliged to sell.')}</p>
<ol class="langkah"><li><b>1</b><span>${L('Isi form di bawah', 'Fill in the form below')}</span></li><li><b>2</b><span>${L('Kirim foto laptopnya lewat WhatsApp', 'Send photos of the laptop on WhatsApp')}</span></li><li><b>3</b><span>${L('Kami kabari harga tawarannya', 'We reply with our offer')}</span></li></ol>
<form id="form" novalidate autocomplete="on">
<div class="f"><label class="l" for="nama">${L('Nama kamu', 'Your name')}</label><input id="nama" name="nama" maxlength="60" autocomplete="name" required></div>
<div class="f"><label class="l" for="wa">${L('Nomor WhatsApp', 'WhatsApp number')}</label><input id="wa" name="wa" type="tel" inputmode="tel" maxlength="20" autocomplete="tel" placeholder="08xxxxxxxxxx" required></div>
<div class="f"><label class="l" for="kota">${L('Kota', 'City')} <small>(${L('opsional', 'optional')})</small></label><input id="kota" name="kota" maxlength="40" placeholder="${L('mis. Bengkulu', 'e.g. Bengkulu')}"></div>
<div class="f"><label class="l" for="laptop">${L('Merek & tipe laptop', 'Laptop brand & model')}</label><input id="laptop" name="laptop" maxlength="80" placeholder="${L('mis. Asus Vivobook 14 A416JA', 'e.g. Asus Vivobook 14 A416JA')}" required></div>
<div class="f"><label class="l" for="prosesor">${L('Prosesor', 'Processor')} <small>(${L('kalau tahu', 'if you know')})</small></label><input id="prosesor" name="prosesor" maxlength="60" placeholder="${L('mis. Core i5-8250U', 'e.g. Core i5-8250U')}"></div>
<div class="f dua"><div><label class="l" for="ram">RAM</label><input id="ram" name="ram" maxlength="20" placeholder="${L('mis. 8 GB', 'e.g. 8 GB')}"></div><div><label class="l" for="simpan">${L('Penyimpanan', 'Storage')}</label><input id="simpan" name="simpan" maxlength="30" placeholder="${L('mis. SSD 256 GB', 'e.g. SSD 256 GB')}"></div></div>
<fieldset><legend>${L('Kondisi', 'Condition')}</legend><div class="pil">${kondisi.map(([v, a, b]) => `<label><input type="radio" name="kondisi" value="${v}"><span><b>${a}</b><small>${b}</small></span></label>`).join('')}</div></fieldset>
<div class="f"><label class="l" for="minus">${L('Kendala atau minus', 'Issues or flaws')} <small>(${L('opsional', 'optional')})</small></label><textarea id="minus" name="minus" maxlength="400" placeholder="${L('mis. baterai cuma tahan 1 jam, engsel kiri goyang', 'e.g. battery lasts 1 hour, left hinge is loose')}"></textarea></div>
<fieldset><legend>${L('Kelengkapan', 'What is included')}</legend><div class="cek">${lengkap.map(([v, a]) => `<label><input type="checkbox" name="lengkap" value="${v}">${a}</label>`).join('')}</div></fieldset>
<div class="f"><label class="l" for="harga">${L('Harga yang kamu minta', 'Your asking price')} <small>(${L('kosongin kalau belum tahu', 'leave empty if unsure')})</small></label><div class="rp"><span>Rp</span><input id="harga" name="harga" inputmode="numeric" maxlength="14" placeholder="${L('mis. 3.500.000', 'e.g. 3,500,000')}"></div></div>
<div class="f"><label class="l" for="catatan">${L('Catatan', 'Notes')} <small>(${L('opsional', 'optional')})</small></label><textarea id="catatan" name="catatan" maxlength="400" placeholder="${L('mis. beli 2022, masih garansi resmi', 'e.g. bought in 2022, still under warranty')}"></textarea></div>
<div class="hp" aria-hidden="true"><label>Website<input name="situs" tabindex="-1" autocomplete="off"></label></div>
<p class="err" id="err" role="alert" hidden></p>
<button class="kirim" id="kirim" type="submit">${L('Kirim penawaran', 'Send offer')}</button>
<p class="priv">${L(`Nomor kamu cuma dipakai ${esc(nama)} buat membalas penawaran ini.`, `Your number is only used by ${esc(nama)} to reply to this offer.`)}</p>
</form></div>
<p class="kat">${L('Lagi cari laptop?', 'Looking for a laptop?')} <a href="${esc(origin)}/k${en ? '?lang=en' : ''}">${L('Lihat katalog kami', 'See our catalog')}</a></p></main>
<script>
(function () {
  var B = ${boot}, T = B.T, f = document.getElementById('form'), err = document.getElementById('err'), btn = document.getElementById('kirim'), t0 = Date.now();
  function v(n) { var e = f.elements[n]; return e ? String(e.value || '').trim() : ''; }
  function rpAngka(s) { s = String(s || '').toLowerCase().replace(/\\s/g, ''); var jt = /jt|juta/.test(s); s = s.replace(/[^\\d.,]/g, ''); if (jt) return Math.round(parseFloat(s.replace(',', '.')) * 1e6) || 0; return parseInt(s.replace(/[.,]/g, ''), 10) || 0; }
  function fmt(n) { return 'Rp ' + Number(n).toLocaleString(B.en ? 'en-US' : 'id-ID'); }
  function data() {
    var k = f.querySelector('input[name=kondisi]:checked');
    return { nama: v('nama'), wa: v('wa'), kota: v('kota'), laptop: v('laptop'), prosesor: v('prosesor'), ram: v('ram'), simpan: v('simpan'),
      kondisi: k ? k.value : '', minus: v('minus'), lengkap: [].map.call(f.querySelectorAll('input[name=lengkap]:checked'), function (x) { return x.value; }),
      harga: rpAngka(v('harga')), catatan: v('catatan'), situs: v('situs'), lama: Date.now() - t0, en: B.en };
  }
  function teksWa(d, kode) {
    var spek = [d.prosesor, d.ram, d.simpan].filter(Boolean).join(' / ');
    var b = [T.halo + (kode ? ' (' + T.kode + ' ' + kode + ')' : '') + ':', '', '*' + d.laptop + '*'];
    if (spek) b.push(T.lb.spek + ': ' + spek);
    if (d.kondisi) b.push(T.lb.kondisi + ': ' + T.k[d.kondisi]);
    if (d.minus) b.push(T.lb.minus + ': ' + d.minus);
    if (d.lengkap.length) b.push(T.lb.lengkap + ': ' + d.lengkap.map(function (x) { return T.lengkapNama[x]; }).join(', '));
    if (d.harga) b.push(T.lb.harga + ': ' + fmt(d.harga));
    if (d.kota) b.push(T.lb.kota + ': ' + d.kota);
    if (d.catatan) b.push(T.lb.catatan + ': ' + d.catatan);
    b.push('', T.foto);
    return b.join('\\n');
  }
  function waUrl(teks) { return 'https://wa.me/' + B.wa + '?text=' + encodeURIComponent(teks); }
  function salah(m, d) {
    err.hidden = false; err.textContent = m;
    var a = err.nextElementSibling && err.nextElementSibling.classList.contains('wa') ? err.nextElementSibling : null;
    if (d && B.wa) { if (!a) { a = document.createElement('a'); a.className = 'wa'; a.target = '_blank'; a.rel = 'noopener'; err.after(a); } a.href = waUrl(teksWa(d, '')); a.textContent = ${JSON.stringify(L('Kirim lewat WhatsApp', 'Send on WhatsApp'))}; }
  }
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    var d = data();
    if (!d.nama || !d.laptop || d.wa.replace(/\\D/g, '').length < 9) { salah(T.salah); (f.elements[!d.nama ? 'nama' : d.wa.replace(/\\D/g, '').length < 9 ? 'wa' : 'laptop']).focus(); return; }
    err.hidden = true; btn.disabled = true; btn.textContent = T.proses;
    fetch('/api/katalog/jual', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) })
      .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }); })
      .then(function (x) {
        if (!x.j || !x.j.ok) { btn.disabled = false; btn.textContent = T.kirim; salah(x.s === 429 ? T.banyak : T.gagal, d); return; }
        var kode = x.j.kode || '';
        var k = document.getElementById('kartu');
        k.innerHTML = '<div class="ok-ic">✓</div><h1>' + ${JSON.stringify(L('Penawaran terkirim', 'Offer sent'))} + '</h1><p class="sub">' + ${JSON.stringify(L('Makasih! Biar harganya bisa cepat kami taksir, kirim 3–5 foto laptopnya (depan, belakang, layar nyala, keyboard) lewat WhatsApp.', 'Thank you! So we can price it quickly, send 3–5 photos of the laptop (front, back, screen on, keyboard) on WhatsApp.'))} + '</p>'
          + (kode ? '<span class="kode">' + T.kode.toUpperCase() + ' ' + kode + '</span>' : '')
          + (B.wa ? '<a class="wa" target="_blank" rel="noopener" href="' + waUrl(teksWa(d, kode)).replace(/"/g, '&quot;') + '">' + ${JSON.stringify(L('Kirim foto lewat WhatsApp', 'Send photos on WhatsApp'))} + '</a>' : '');
        window.scrollTo(0, 0);
      })
      .catch(function () { btn.disabled = false; btn.textContent = T.kirim; salah(T.gagal, d); });
  });
})();
</script>
</body></html>`;
}

// ---------- statistik pengunjung (anonim) ----------
// Tidak ada IP, nomor, nama, atau identitas pengunjung yang disimpan. Yang dicatat cuma hitungan per hari
// (zona WIB): kunjungan, asal (IG/TikTok/FB/WA/Google/langsung), unit dilihat, klik WA, kata dicari, filter, kebutuhan di "Bantu pilihin".
// Disimpan di Durable Object "Statistik" (SQLite, termasuk paket gratis) supaya tidak memakai jatah tulis KV katalog.
const SUMBER = ['ig', 'tt', 'fb', 'wa', 'google', 'lain', 'langsung'];
const BUDGET = ['lt3', '3-5', '5-8', 'gt8'];
const MAX_STAT = 4096, MAX_EV = 40, MAX_KUNCI = 300, SIMPAN_HARI = 120;
const hariWIB = (ms) => new Date((ms == null ? Date.now() : ms) + 7 * 3600e3).toISOString().slice(0, 10);
const kataCari = (v) => String(v == null ? '' : v).toLowerCase().replace(/[^a-z0-9 .+\-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
/** saring event dari halaman: hanya bentuk yang dikenal, sisanya dibuang */
function saringEvent(list) {
  const out = []; let v = 0;
  (Array.isArray(list) ? list : []).slice(0, MAX_EV).forEach((e) => {
    if (!e || typeof e !== 'object') return;
    if (e.t === 'v' && !v) { v = 1; out.push({ t: 'v', s: SUMBER.includes(e.s) ? e.s : 'langsung' }); }
    else if ((e.t === 'u' || e.t === 'w' || e.t === 's') && KODE.test(String(e.k || ''))) out.push({ t: e.t, k: String(e.k) });
    else if (e.t === 'c') out.push({ t: 'c' });
    else if (e.t === 'k' && KEB.includes(e.k)) out.push({ t: 'k', k: e.k });
    else if (e.t === 'q') { const q = kataCari(e.q); if (q.length >= 2) out.push({ t: 'q', q, n0: !!e.n0 }); }
    else if (e.t === 'f') {
      const f = String(e.f || '');
      if (BUDGET.includes(f)) out.push({ t: 'f', f });
      else if (/^b:[\w .-]{1,30}$/.test(f)) out.push({ t: 'f', f: f.slice(0, 32) });
    }
  });
  return out;
}
/** tambahkan event ke rekap satu hari */
function rekapTambah(r, evs) {
  const naik = (obj, k) => { if (k in obj) obj[k]++; else if (Object.keys(obj).length < MAX_KUNCI) obj[k] = 1; };
  ['src', 'u', 'w', 's', 'q', 'q0', 'f', 'k'].forEach((k) => { r[k] = r[k] || {}; });
  r.v = r.v || 0; r.c = r.c || 0;
  evs.forEach((e) => {
    if (e.t === 'v') { r.v++; naik(r.src, e.s); }
    else if (e.t === 'u') naik(r.u, e.k);
    else if (e.t === 'w') naik(r.w, e.k);
    else if (e.t === 's') naik(r.s, e.k);
    else if (e.t === 'c') r.c++;
    else if (e.t === 'q') naik(e.n0 ? r.q0 : r.q, e.q);
    else if (e.t === 'f') naik(r.f, e.f);
    else if (e.t === 'k') naik(r.k, e.k);
  });
  return r;
}
/** Durable Object penyimpan rekap harian (satu instance "utama" untuk seluruh katalog) */
export class Statistik {
  constructor(state) { this.st = state.storage; }
  async fetch(req) {
    const u = new URL(req.url);
    if (req.method === 'POST') {
      const { hari, ev } = await req.json();
      const key = 'd:' + hari;
      const r = rekapTambah((await this.st.get(key)) || {}, ev);
      await this.st.put(key, r);
      if ((await this.st.get('bersih')) !== hari) {
        const batas = 'd:' + hariWIB(Date.now() - SIMPAN_HARI * 864e5);
        const lama = await this.st.list({ prefix: 'd:', end: batas });
        if (lama.size) await this.st.delete([...lama.keys()].slice(0, 128));
        await this.st.put('bersih', hari);
      }
      return new Response('{"ok":true}');
    }
    const n = Math.min(90, Math.max(1, parseInt(u.searchParams.get('hari'), 10) || 30));
    const dari = 'd:' + hariWIB(Date.now() - (n - 1) * 864e5);
    const isi = await this.st.list({ prefix: 'd:', start: dari });
    const hasil = [];
    isi.forEach((r, k) => hasil.push(Object.assign({ d: k.slice(2) }, r)));
    return new Response(JSON.stringify({ hari: hasil }), { headers: { 'Content-Type': 'application/json' } });
  }
}
const stub = (env) => env.STAT.get(env.STAT.idFromName('utama'));

/** file yang dipakai halaman katalog (boleh dibuka siapa saja) */
const ASET_PUBLIK = /^\/(fonts\/[\w.-]+\.woff2|img\/(logo-lb|logo-full|icon-192)\.png|robots\.txt)$/;
/** awalan alamat rahasia aplikasi web: /app- + 16 huruf awal hash kunci katalog ('' bila katalog belum pernah terbit) */
async function awalanApp(env) {
  if (!env.KATALOG) return '';
  const h = env.KATALOG_KUNCI ? await sha256(env.KATALOG_KUNCI) : await env.KATALOG.get('kunci');
  return h ? '/app-' + h.slice(0, 16) : '';
}
async function bukaAset(req, env, path, awalan) {
  const u = new URL(req.url); u.pathname = path;
  const res = await env.ASSETS.fetch(new Request(u.toString(), req));
  const h = new Headers(res.headers);
  h.set('X-Robots-Tag', 'noindex, nofollow');
  const loc = h.get('Location');
  if (loc && loc.startsWith('/')) h.set('Location', awalan + loc);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
}

async function bacaData(env) { return (await env.KATALOG.get('data', 'json')) || null; }

const KEB_NAMA_EN = { gaming: 'Gaming', desain: 'Design & Editing', coding: 'Coding', kantor: 'Office', sekolah: 'School & College', harian: 'Browsing & Streaming' };
function halaman(data, origin, kode, en) {
  const d = data || { toko: { nama: 'Laptop Bengkulu' }, units: [], arsip: [] };
  const u = kode ? d.units.find((x) => x.kode === kode) : null;
  const a = kode && !u ? d.arsip.find((x) => x.kode === kode) : null;
  const toko = d.toko.nama || 'Laptop Bengkulu';
  const nReady = d.units.filter((x) => x.status !== 'sold').length;
  const L = (id, e) => (en ? e : id);
  let title = L(`Katalog ${toko}`, `${toko} Catalog`), desc = L(`${nReady} unit laptop ready. Pilih unitnya, langsung tanya via WhatsApp.`, `${nReady} laptops in stock. Pick one and ask us on WhatsApp.`), img = `${origin}/img/logo-full.png`;
  if (u) {
    title = `${u.status === 'sold' ? 'SOLD • ' : ''}${u.nama} | ${toko}`;
    const KN = en ? KEB_NAMA_EN : KEB_NAMA;
    const ck = u.status !== 'sold' && u.cocok && u.cocok.length ? L('Cocok buat ', 'Good for ') + u.cocok.slice(0, 3).map((k) => KN[k] || k).join(', ') : '';
    desc = [u.spek, ck, u.status === 'sold' ? L('Unit ini udah laku, lihat unit mirip yang masih ada.', 'This unit is sold, see similar units still available.') : u.harga ? 'Rp ' + u.harga.toLocaleString('id-ID') : ''].filter(Boolean).join(' • ');
    if (u.imgs[0]) img = `${origin}/img/${u.imgs[0]}`;
  } else if (a) { title = `${a.nama} ${L('(udah laku)', '(sold)')} | ${toko}`; desc = L('Unit ini udah laku. Lihat unit mirip yang masih ada.', 'This unit is sold. See similar units still available.'); }
  const url = `${origin}${kode ? '/u/' + kode : '/k'}${en ? '?lang=en' : ''}`;
  const og = `<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website"><meta property="og:url" content="${esc(url)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(img)}"><meta name="twitter:card" content="summary_large_image">`;
  const boot = JSON.stringify({ data: d, fokus: kode || '' }).replace(/</g, '\\u003c');
  return PAGE.replace('<!--OG-->', () => og).replace('/*BOOT*/null', () => boot);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const p = url.pathname;
    const api = p === '/api/katalog' || p.startsWith('/api/katalog/');
    if (api && req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const siap = !!env.KATALOG;

    // ---------- halaman publik ----------
    if (p === '/k' || p === '/k/' || p === '/katalog' || p === '/katalog/' || p.startsWith('/u/')) {
      const kode = p.startsWith('/u/') ? decodeURIComponent(p.slice(3)).replace(/\/$/, '').toLowerCase() : '';
      if (kode && !KODE.test(kode)) return Response.redirect(`${url.origin}/k`, 302);
      const data = siap ? await bacaData(env) : null;
      return new Response(halaman(data, url.origin, kode, url.searchParams.get('lang') === 'en'), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=60' } });
    }
    if (p === '/jual' || p === '/jual/') {
      const d = siap ? await bacaData(env) : null;
      return new Response(halamanJual(d && d.toko, url.origin, url.searchParams.get('lang') === 'en'), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
    }
    if (p.startsWith('/s/')) {
      const kode = decodeURIComponent(p.slice(3)).replace(/\/$/, '').toLowerCase();
      let rec = null, toko = null;
      if (siap && SV_KODE.test(kode)) {
        const sv = await env.KATALOG.get('servis', 'json');
        rec = (sv && sv.list && sv.list[kode]) || null;
      }
      if (siap) { const d = await bacaData(env); toko = d && d.toko; }
      return new Response(halamanServis(toko, rec, url.origin, url.searchParams.get('lang') === 'en'), { status: rec ? 200 : 404,
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
    }
    if (p.startsWith('/img/ph_')) {
      const id = p.slice(5);
      if (!siap || !IMG_ID.test(id)) return new Response('Tidak ada', { status: 404 });
      const { value, metadata } = await env.KATALOG.getWithMetadata('img:' + id, 'arrayBuffer');
      if (!value) return new Response('Tidak ada', { status: 404 });
      return new Response(value, { headers: { 'Content-Type': (metadata && metadata.type) || 'image/webp', 'Cache-Control': 'public, max-age=31536000, immutable' } });
    }

    // ---------- API ----------
    if (api) {
      if (p === '/api/katalog/stat' && req.method === 'POST') {
        // dari halaman katalog (sendBeacon). Selalu 204 supaya pengunjung tidak pernah melihat error.
        if (!env.STAT) return new Response(null, { status: 204, headers: CORS });
        const txt = await req.text();
        if (txt.length > MAX_STAT) return new Response(null, { status: 204, headers: CORS });
        let d; try { d = JSON.parse(txt); } catch (e) { return new Response(null, { status: 204, headers: CORS }); }
        const ev = saringEvent(d && d.e);
        if (ev.length) await stub(env).fetch('https://stat/catat', { method: 'POST', body: JSON.stringify({ hari: hariWIB(), ev }) });
        return new Response(null, { status: 204, headers: CORS });
      }
      if (!siap) return json({ error: 'Katalog belum disetel di Cloudflare (KV KATALOG belum ada).' }, 503);
      if (p === '/api/katalog/jual' && req.method === 'POST') {
        // dari halaman /jual (publik). Dibatasi: ukuran, isian jebakan, waktu isi minimal, 5 tawaran per jam per jaringan, maks. 300 tersimpan.
        const txt = await req.text();
        if (txt.length > 8192) return json({ ok: false, error: 'Data terlalu besar.' }, 413);
        let d; try { d = JSON.parse(txt); } catch (e) { return json({ ok: false, error: 'Data tidak valid.' }, 400); }
        if (d && (d.situs || (Number(d.lama) || 0) < 3000)) return json({ ok: true, kode: '' }); // bot: pura-pura berhasil
        const r = bersihkanJual(d);
        if (!r) return json({ ok: false, error: 'Isian belum lengkap.' }, 400);
        const ipKey = 'jl_rl:' + (await sha256('jual|' + (req.headers.get('CF-Connecting-IP') || ''))).slice(0, 20);
        const n = parseInt(await env.KATALOG.get(ipKey), 10) || 0;
        if (n >= 5) return json({ ok: false, error: 'Terlalu banyak.' }, 429);
        const ada = await env.KATALOG.list({ prefix: 'jual:', limit: MAX_JUAL });
        if (ada.keys.length >= MAX_JUAL) return json({ ok: false, error: 'Penuh.' }, 503);
        const acak = [...crypto.getRandomValues(new Uint8Array(6))].map((x) => 'abcdefghjkmnpqrstuvwxyz23456789'[x % 31]).join('');
        const id = 'j' + acak;
        r.id = id; r.t = Date.now();
        await env.KATALOG.put('jual:' + id, JSON.stringify(r), { expirationTtl: JUAL_TTL });
        await env.KATALOG.put(ipKey, String(n + 1), { expirationTtl: 3600 });
        return json({ ok: true, kode: acak.toUpperCase() });
      }
      if (p === '/api/katalog/jual' && req.method === 'GET') {
        if (!(await cekKunci(req, env, false))) return json({ error: 'Kunci katalog salah.' }, 403);
        const list = []; let cursor;
        do {
          const r = await env.KATALOG.list({ prefix: 'jual:', cursor });
          for (const k of r.keys) { const v = await env.KATALOG.get(k.name, 'json'); if (v) list.push(v); }
          cursor = r.list_complete ? null : r.cursor;
        } while (cursor);
        list.sort((a, b) => a.t - b.t);
        return json({ list }, 200, { 'Cache-Control': 'no-store' });
      }
      if (p === '/api/katalog/jual/hapus' && req.method === 'POST') {
        if (!(await cekKunci(req, env, false))) return json({ error: 'Kunci katalog salah.' }, 403);
        let d; try { d = JSON.parse(await req.text()); } catch (e) { return json({ error: 'Data tidak valid.' }, 400); }
        const ids = (Array.isArray(d && d.ids) ? d.ids : []).filter((x) => JUAL_ID.test(x)).slice(0, MAX_JUAL);
        for (const x of ids) await env.KATALOG.delete('jual:' + x);
        return json({ ok: true, n: ids.length });
      }
      if (p === '/api/katalog/stat' && req.method === 'GET') {
        if (!(await cekKunci(req, env, false))) return json({ error: 'Kunci katalog salah.' }, 403);
        if (!env.STAT) return json({ error: 'Statistik belum aktif di Cloudflare. Tunggu deploy terbaru selesai.' }, 503);
        const n = Math.min(90, Math.max(1, parseInt(url.searchParams.get('hari'), 10) || 30));
        const r = await stub(env).fetch('https://stat/ambil?hari=' + n);
        return json(await r.json(), 200, { 'Cache-Control': 'no-store' });
      }
      if (p === '/api/katalog' && req.method === 'GET') return json((await bacaData(env)) || { units: [], arsip: [] }, 200, { 'Cache-Control': 'public, max-age=30' });
      if (p === '/api/katalog' && req.method === 'POST') {
        if (!(await cekKunci(req, env, true))) return json({ error: 'Kunci katalog salah.' }, 403);
        const txt = await req.text();
        if (txt.length > MAX_JSON) return json({ error: 'Data terlalu besar.' }, 413);
        let d; try { d = JSON.parse(txt); } catch (e) { return json({ error: 'Data tidak valid.' }, 400); }
        const data = bersihkan(d);
        await env.KATALOG.put('data', JSON.stringify(data));
        // foto yang tidak dipakai lagi dihapus
        const pakai = new Set();
        data.units.forEach((u) => { u.imgs.forEach((x) => pakai.add(x)); (u.bening || []).forEach((x) => pakai.add(x + 't')); });
        let hapus = 0;
        const list = await env.KATALOG.list({ prefix: 'img:' });
        for (const k of list.keys) { if (!pakai.has(k.name.slice(4))) { await env.KATALOG.delete(k.name); hapus++; } }
        return json({ ok: true, at: data.at, units: data.units.length, hapusFoto: hapus });
      }
      if (p === '/api/katalog/servis' && req.method === 'POST') {
        if (!(await cekKunci(req, env, false))) return json({ error: 'Kunci katalog salah.' }, 403);
        const txt = await req.text();
        if (txt.length > 512 * 1024) return json({ error: 'Data terlalu besar.' }, 413);
        let d; try { d = JSON.parse(txt); } catch (e) { return json({ error: 'Data tidak valid.' }, 400); }
        const sv = bersihkanServis(d);
        await env.KATALOG.put('servis', JSON.stringify(sv));
        return json({ ok: true, n: Object.keys(sv.list).length });
      }
      if (p === '/api/katalog/img' && req.method === 'GET') {
        if (!(await cekKunci(req, env, false))) return json({ error: 'Kunci katalog salah.' }, 403);
        const ada = []; let cursor;
        do { const r = await env.KATALOG.list({ prefix: 'img:', cursor }); r.keys.forEach((k) => ada.push(k.name.slice(4))); cursor = r.list_complete ? null : r.cursor; } while (cursor);
        return json({ ada });
      }
      if (p.startsWith('/api/katalog/img/') && req.method === 'PUT') {
        const id = p.slice('/api/katalog/img/'.length);
        if (!IMG_ID.test(id)) return json({ error: 'ID foto tidak valid.' }, 400);
        if (!(await cekKunci(req, env, true))) return json({ error: 'Kunci katalog salah.' }, 403);
        const type = (req.headers.get('Content-Type') || '').split(';')[0];
        if (!/^image\/(webp|jpeg|png)$/.test(type)) return json({ error: 'Format foto tidak didukung.' }, 415);
        const buf = await req.arrayBuffer();
        if (!buf.byteLength || buf.byteLength > MAX_IMG) return json({ error: 'Ukuran foto tidak valid.' }, 413);
        await env.KATALOG.put('img:' + id, buf, { metadata: { type } });
        return json({ ok: true });
      }
      return json({ error: 'Tidak ditemukan.' }, 404);
    }
    if (p === '/robots.txt') return new Response('User-agent: *\nDisallow: /api/\nDisallow: /s/\n', { headers: { 'Content-Type': 'text/plain' } });
    if (ASET_PUBLIK.test(p)) return env.ASSETS.fetch(req);
    // aplikasi web hanya di alamat rahasia; alamat utama & lainnya diarahkan ke katalog
    const awalan = p.startsWith('/app-') ? await awalanApp(env) : '';
    if (awalan && p === awalan) return Response.redirect(`${url.origin}${awalan}/`, 302);
    if (awalan && p.startsWith(awalan + '/')) return bukaAset(req, env, p.slice(awalan.length), awalan);
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Tidak ditemukan', { status: 404 });
    return Response.redirect(`${url.origin}/k`, 302);
  },
};
