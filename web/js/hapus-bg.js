/* Hapus background foto produk, offline di perangkat (tanpa internet, tanpa biaya).
 * Model U²-Netp (ai/u2netp.onnx) dijalankan ONNX Runtime Web (wasm). File AI baru dimuat saat tombol dipakai pertama kali.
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

  /** dataUrl foto → { dataUrl: WebP/PNG transparan } ; error bila barang tidak terdeteksi */
  async function hapus(dataUrl) {
    const [ses, img] = await Promise.all([session(), loadImg(dataUrl)]);
    const ort = window.ort;
    const W = img.naturalWidth, H = img.naturalHeight;
    // 1) input 320×320, dinormalisasi seperti saat model dilatih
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
    // 2) masker 320×320 → diperbesar halus ke ukuran foto
    const cm = canvas(S, S), xm = cm.getContext('2d');
    const md = xm.createImageData(S, S);
    for (let p = 0, i = 0; p < N; p++, i += 4) { const v = Math.round(((m[p] - lo) / span) * 255); md.data[i] = md.data[i + 1] = md.data[i + 2] = v; md.data[i + 3] = 255; }
    xm.putImageData(md, 0, 0);
    const cM = canvas(W, H), xM = cM.getContext('2d', { willReadFrequently: true });
    xM.imageSmoothingEnabled = true; xM.imageSmoothingQuality = 'high';
    xM.drawImage(cm, 0, 0, W, H);
    const mask = xM.getImageData(0, 0, W, H).data;
    // 3) terapkan sebagai transparansi; sisa kabut tipis di latar dibuang, tepi tetap halus
    const cO = canvas(W, H), xO = cO.getContext('2d', { willReadFrequently: true });
    xO.drawImage(img, 0, 0);
    const od = xO.getImageData(0, 0, W, H);
    let x1 = W, y1 = H, x2 = -1, y2 = -1;
    for (let y = 0, i = 0; y < H; y++) {
      for (let x = 0; x < W; x++, i += 4) {
        const a = Math.max(0, Math.min(255, Math.round((mask[i] - 30) * 255 / 195)));
        od.data[i + 3] = Math.min(od.data[i + 3], a);
        if (a > 24) { if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y; }
      }
    }
    if (x2 < 0 || (x2 - x1) * (y2 - y1) < W * H * 0.02) throw new Error('Barangnya tidak terdeteksi. Coba foto dengan latar yang lebih polos.');
    xO.putImageData(od, 0, 0);
    // 4) potong pas ke barang (+ sedikit ruang)
    const pad = Math.round(Math.max(x2 - x1, y2 - y1) * 0.03);
    x1 = Math.max(0, x1 - pad); y1 = Math.max(0, y1 - pad); x2 = Math.min(W - 1, x2 + pad); y2 = Math.min(H - 1, y2 + pad);
    const cw = x2 - x1 + 1, ch = y2 - y1 + 1;
    const cC = canvas(cw, ch);
    cC.getContext('2d').drawImage(cO, x1, y1, cw, ch, 0, 0, cw, ch);
    const webp = cC.toDataURL('image/webp', 0.92);
    return { dataUrl: webp.startsWith('data:image/webp') ? webp : cC.toDataURL('image/png') };
  }

  /** dengan layar loading & pesan error; mengembalikan dataUrl hasil atau null bila gagal */
  async function jalankan(dataUrl) {
    if (!dataUrl) { App.toast('Pasang foto dulu'); return null; }
    try {
      App.loading(true, sesP ? 'Menghapus background...' : 'Menyiapkan AI hapus background (pertama kali agak lama)...');
      await session();
      App.loading(true, 'Menghapus background...');
      await new Promise((r) => setTimeout(r, 30)); // beri waktu layar loading tampil sebelum proses berat
      return (await hapus(dataUrl)).dataUrl;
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
