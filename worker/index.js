/* Katalog Online Laptop Bengkulu (Cloudflare Worker)
 *  - File aplikasi (folder web/) tetap dilayani sebagai static assets.
 *  - /k            : halaman katalog publik (link di bio IG/TikTok)
 *  - /u/<kode>     : link satu unit (pratinjau WA/IG pakai foto unit)
 *  - /img/<id>     : foto unit
 *  - /api/katalog  : GET data publik; POST terbitkan dari aplikasi (butuh kunci)
 *  - /api/katalog/img[/<id>] : daftar foto (GET) / unggah foto (PUT), butuh kunci
 *  - /api/katalog/stat : POST catatan pengunjung anonim dari halaman katalog; GET rekap harian (butuh kunci)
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
const IMG_ID = /^ph_[a-f0-9]{24}t?$/, IMG_DASAR = /^ph_[a-f0-9]{24}$/, KODE = /^[a-z0-9]{6,20}$/;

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
      if (ck.length) { o.cocok = ck; if (u.cocokTx) o.cocokTx = s(u.cocokTx, 220); }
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
    toko: { nama: s(t.nama, 60) || 'Laptop Bengkulu', wa: s(t.wa, 20).replace(/\D/g, ''), waTampil: s(t.waTampil, 30), ig: s(t.ig, 40), tiktok: s(t.tiktok, 40), alamat: s(t.alamat, 160) },
    units, arsip, testi, at: new Date().toISOString(),
  };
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

function halaman(data, origin, kode) {
  const d = data || { toko: { nama: 'Laptop Bengkulu' }, units: [], arsip: [] };
  const u = kode ? d.units.find((x) => x.kode === kode) : null;
  const a = kode && !u ? d.arsip.find((x) => x.kode === kode) : null;
  const toko = d.toko.nama || 'Laptop Bengkulu';
  const nReady = d.units.filter((x) => x.status !== 'sold').length;
  let title = `Katalog ${toko}`, desc = `${nReady} unit laptop ready. Pilih unitnya, langsung tanya via WhatsApp.`, img = `${origin}/img/logo-full.png`;
  if (u) {
    title = `${u.status === 'sold' ? 'SOLD • ' : ''}${u.nama} | ${toko}`;
    const ck = u.status !== 'sold' && u.cocok && u.cocok.length ? 'Cocok buat ' + u.cocok.slice(0, 3).map((k) => KEB_NAMA[k] || k).join(', ') : '';
    desc = [u.spek, ck, u.status === 'sold' ? 'Unit ini udah laku, lihat unit mirip yang masih ada.' : u.harga ? 'Rp ' + u.harga.toLocaleString('id-ID') : ''].filter(Boolean).join(' • ');
    if (u.imgs[0]) img = `${origin}/img/${u.imgs[0]}`;
  } else if (a) { title = `${a.nama} (udah laku) | ${toko}`; desc = 'Unit ini udah laku. Lihat unit mirip yang masih ada.'; }
  const url = `${origin}${kode ? '/u/' + kode : '/k'}`;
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
      return new Response(halaman(data, url.origin, kode), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=60' } });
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
    if (p === '/robots.txt') return new Response('User-agent: *\nDisallow: /api/\n', { headers: { 'Content-Type': 'text/plain' } });
    if (ASET_PUBLIK.test(p)) return env.ASSETS.fetch(req);
    // aplikasi web hanya di alamat rahasia; alamat utama & lainnya diarahkan ke katalog
    const awalan = p.startsWith('/app-') ? await awalanApp(env) : '';
    if (awalan && p === awalan) return Response.redirect(`${url.origin}${awalan}/`, 302);
    if (awalan && p.startsWith(awalan + '/')) return bukaAset(req, env, p.slice(awalan.length), awalan);
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Tidak ditemukan', { status: 404 });
    return Response.redirect(`${url.origin}/k`, 302);
  },
};
