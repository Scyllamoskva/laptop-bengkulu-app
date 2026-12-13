/* Hapus background foto produk, offline di perangkat (tanpa internet, tanpa biaya).
 * Model U²-Netp (ai/u2netp.onnx) dijalankan ONNX Runtime Web (wasm). File AI baru dimuat saat tombol dipakai pertama kali.
 * Foto berlatar polos (putih/satu warna) dipotong tanpa AI, karena AI sering ikut membuang badan laptop perak/putih.
 * Hasil: gambar WebP transparan yang dipotong pas ke barangnya. */
(function () {
  const BASE = 'ai/';
  const S = 320; // ukuran input model
  let sesP = null;

  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = () => rej(new Error('File AI tidak ditemukan'));
      document.head.appendChild(s);
    });
  }
  /** sesi model dibuat sekali, dipakai ulang selama aplikasi terbuka */
  function session() {
    if (!sesP) {
      sesP = (async () => {
        if (!window.ort) await loadScript(BASE + 'ort.wasm.min.js');
        const ort = window.ort;
        const ambil = async (f) => { const r = await fetch(BASE + f); if (!r.ok) throw new Error('File AI tidak ditemukan (' + f + ')'); return r; };
        const [mjs, wasm, model] = await Promise.all([
          ambil('ort-wasm-simd-threaded.mjs').then((r) => r.text()),
          ambil('ort-wasm-simd-threaded.wasm').then((r) => r.arrayBuffer()),
          ambil('u2netp.onnx').then((r) => r.arrayBuffer()),
        ]);
        // modul & wasm diberikan langsung (blob + biner), jadi tidak bergantung pada tipe MIME yang dikirim WebView
        ort.env.wasm.wasmPaths = { mjs: URL.createObjectURL(new Blob([mjs], { type: 'text/javascript' })) };
        ort.env.wasm.wasmBinary = wasm;
        ort.env.wasm.numThreads = 1;
        return ort.InferenceSession.create(new Uint8Array(model), { executionProviders: ['wasm'] });
      })().catch((e) => { sesP = null; throw e; });
    }
    return sesP;
  }

  const loadImg = (src) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('Foto tidak bisa dibaca')); im.src = src; });
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  /* Potong latar polos (putih/rata): isi dari tepi foto, piksel yang warnanya dekat warna latar dan nyambung ke tepi dianggap latar.
   * d: Uint8ClampedArray RGBA, W×H. Hasil: Uint8ClampedArray alpha (W*H), atau null kalau latarnya tidak polos. */
  function potongPolos(d, W, H) {
    const dist = (i, c) => { const r = d[i] - c[0], g = d[i + 1] - c[1], b = d[i + 2] - c[2]; return Math.sqrt(r * r + g * g + b * b); };
    // 1) warna latar = median piksel di bingkai foto
    const tepi = [];
    const t = Math.max(1, Math.round(Math.min(W, H) * 0.01));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (x >= t && x < W - t && y >= t && y < H - t) continue;
      tepi.push((y * W + x) * 4);
    }
    const med = [0, 1, 2].map((k) => { const v = tepi.map((i) => d[i + k]).sort((a, b) => a - b); return v[v.length >> 1]; });
    let cocok = 0;
    for (const i of tepi) if (dist(i, med) < 12) cocok++;
    if (cocok / tepi.length < 0.6) return null; // tepi foto bergradasi/ramai: bukan latar polos, serahkan ke AI
    // 2) isi dari semua piksel tepi yang mirip latar
    const T0 = 10, T = 34; // <T0: latar penuh; T0..T: tepi halus (transparan sebagian)
    const N = W * H, a = new Uint8ClampedArray(N).fill(255), seen = new Uint8Array(N);
    const q = new Int32Array(N); let qh = 0, qt = 0;
    const coba = (p) => {
      if (seen[p]) return; seen[p] = 1;
      const e = dist(p * 4, med);
      if (e >= T) return;
      a[p] = e <= T0 ? 0 : Math.round((e - T0) / (T - T0) * 255);
      q[qt++] = p;
    };
    for (let x = 0; x < W; x++) { coba(x); coba((H - 1) * W + x); }
    for (let y = 0; y < H; y++) { coba(y * W); coba(y * W + W - 1); }
    while (qh < qt) {
      const p = q[qh++], x = p % W;
      if (x > 0) coba(p - 1); if (x < W - 1) coba(p + 1);
      if (p >= W) coba(p - W); if (p < N - W) coba(p + W);
    }
    // 3) tepi dihaluskan sedikit (rata-rata 3×3, hanya boleh mengecil) supaya tidak bergerigi
    const b = new Uint8ClampedArray(a);
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const p = y * W + x; if (a[p] === 0) continue;
      let s = 0; for (let dy = -W; dy <= W; dy += W) s += a[p + dy - 1] + a[p + dy] + a[p + dy + 1];
      b[p] = Math.min(a[p], Math.round(s / 9));
    }
    // 4) piksel tepi: warna latar yang tercampur dibuang, supaya tidak ada pinggiran putih
    for (let p = 0; p < N; p++) {
      const al = b[p]; if (al === 0 || al === 255) continue;
      const f = al / 255, i = p * 4;
      for (let k = 0; k < 3; k++) d[i + k] = Math.max(0, Math.min(255, Math.round((d[i + k] - (1 - f) * med[k]) / f)));
    }
    return b;
  }

  /** masker AI U²-Netp (0–255 per piksel, ukuran foto) */
  async function maskAI(img, W, H) {
    const ses = await session();
    const ort = window.ort;
    // input 320×320, dinormalisasi seperti saat model dilatih
    const c0 = canvas(S, S), x0 = c0.getContext('2d', { willReadFrequently: true });
    x0.drawImage(img, 0, 0, S, S);
    const px = x0.getImageData(0, 0, S, S).data;
    let mx = 1;
    for (let i = 0; i < px.length; i += 4) mx = Math.max(mx, px[i], px[i + 1], px[i + 2]);
    const N = S * S, inp = new Float32Array(3 * N);
    for (let p = 0, i = 0; p < N; p++, i += 4) {
      inp[p] = (px[i] / mx - 0.485) / 0.229;
      inp[N + p] = (px[i + 1] / mx - 0.456) / 0.224;
      inp[2 * N + p] = (px[i + 2] / mx - 0.406) / 0.225;
    }
    const out = await ses.run({ [ses.inputNames[0]]: new ort.Tensor('float32', inp, [1, 3, S, S]) });
    const m = out[ses.outputNames[0]].data;
    let lo = Infinity, hi = -Infinity;
    for (let p = 0; p < N; p++) { lo = Math.min(lo, m[p]); hi = Math.max(hi, m[p]); }
    const span = hi - lo || 1;
    // masker 320×320 → diperbesar halus ke ukuran foto
    const cm = canvas(S, S), xm = cm.getContext('2d');
    const md = xm.createImageData(S, S);
    for (let p = 0, i = 0; p < N; p++, i += 4) { const v = Math.round(((m[p] - lo) / span) * 255); md.data[i] = md.data[i + 1] = md.data[i + 2] = v; md.data[i + 3] = 255; }
    xm.putImageData(md, 0, 0);
    const cM = canvas(W, H), xM = cM.getContext('2d', { willReadFrequently: true });
    xM.imageSmoothingEnabled = true; xM.imageSmoothingQuality = 'high';
    xM.drawImage(cm, 0, 0, W, H);
    const mask = xM.getImageData(0, 0, W, H).data;
    // sisa kabut tipis di latar dibuang, tepi tetap halus
    const a = new Uint8ClampedArray(W * H);
    for (let p = 0; p < a.length; p++) a[p] = Math.round((mask[p * 4] - 30) * 255 / 195);
    return a;
  }

  /** dataUrl foto → { dataUrl: WebP/PNG transparan, cara: 'polos' | 'ai' } ; error bila barang tidak terdeteksi.
   *  Latar polos (putih/rata) dipotong langsung tanpa AI: lebih rapi untuk barang warna perak/putih dan lebih cepat. */
  async function hapus(dataUrl, onAI) {
    const img = await loadImg(dataUrl);
    const W = img.naturalWidth, H = img.naturalHeight;
    const cO = canvas(W, H), xO = cO.getContext('2d', { willReadFrequently: true });
    xO.drawImage(img, 0, 0);
    const od = xO.getImageData(0, 0, W, H);
    let a = potongPolos(od.data, W, H), cara = 'polos';
    if (!a) { cara = 'ai'; if (onAI) await onAI(); a = await maskAI(img, W, H); }
    // terapkan transparansi + cari batas barang (baris/kolom dengan sedikit sekali piksel = bintik, diabaikan)
    const rows = new Int32Array(H), cols = new Int32Array(W);
    for (let y = 0, p = 0; y < H; y++) {
      for (let x = 0; x < W; x++, p++) {
        const i = p * 4;
        od.data[i + 3] = Math.min(od.data[i + 3], a[p]);
        if (od.data[i + 3] > 24) { rows[y]++; cols[x]++; }
      }
    }
    const minR = Math.max(2, W * 0.003), minC = Math.max(2, H * 0.003);
    let y1 = 0, y2 = H - 1, x1 = 0, x2 = W - 1;
    while (y1 < H && rows[y1] < minR) y1++;
    while (y2 >= 0 && rows[y2] < minR) y2--;
    while (x1 < W && cols[x1] < minC) x1++;
    while (x2 >= 0 && cols[x2] < minC) x2--;
    if (x2 < x1 || y2 < y1 || (x2 - x1) * (y2 - y1) < W * H * 0.02) throw new Error('Barangnya tidak terdeteksi. Coba foto dengan latar yang lebih polos.');
    xO.putImageData(od, 0, 0);
    // potong pas ke barang (+ sedikit ruang)
    const pad = Math.round(Math.max(x2 - x1, y2 - y1) * 0.03);
    x1 = Math.max(0, x1 - pad); y1 = Math.max(0, y1 - pad); x2 = Math.min(W - 1, x2 + pad); y2 = Math.min(H - 1, y2 + pad);
    const cw = x2 - x1 + 1, ch = y2 - y1 + 1;
    const cC = canvas(cw, ch);
    cC.getContext('2d').drawImage(cO, x1, y1, cw, ch, 0, 0, cw, ch);
    const webp = cC.toDataURL('image/webp', 0.92);
    return { dataUrl: webp.startsWith('data:image/webp') ? webp : cC.toDataURL('image/png'), cara };
  }

  /** dengan layar loading & pesan error; mengembalikan dataUrl hasil atau null bila gagal */
  async function jalankan(dataUrl) {
    if (!dataUrl) { App.toast('Pasang foto dulu'); return null; }
    try {
      const jeda = () => new Promise((r) => setTimeout(r, 30)); // beri waktu layar loading tampil sebelum proses berat
      App.loading(true, 'Menghapus background...');
      await jeda();
      const r = await hapus(dataUrl, async () => {
        if (!sesP) {
          App.loading(true, 'Menyiapkan AI hapus background (pertama kali agak lama)...');
          await session();
          App.loading(true, 'Menghapus background...');
        }
        await jeda();
      });
      return r.dataUrl;
    } catch (e) {
      console.error(e);
      App.toast('Hapus background gagal: ' + (e && e.message ? e.message : e));
      return null;
    } finally { App.loading(false); }
  }

  App.HapusBg = {
    hapus, jalankan,
    /** sudah pernah dimuat di sesi ini (pemanggilan berikutnya cepat) */
    get siap() { return !!sesP; },
  };
})();
