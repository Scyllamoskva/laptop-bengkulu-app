/* Sinkronisasi 2 arah lewat file paket WhatsApp (*.lbupdate.json) — tanpa server/cloud.
 *  - Setiap perubahan dicatat di dev_changes (App.Changes). "Kirim Update" mengemas perubahan sejak paket terakhir
 *    (atau Paket Penuh) + foto WebP yang baru/berubah (cek photoHash) + checksum SHA-256.
 *  - Paket masuk SELALU ditinjau dulu (layar Tinjau Update) sebelum diterapkan; nilai yang bentrok dipilih manual.
 *  - Tidak pernah ikut: API key Gemini/Groq, model Groq, akun/kata sandi (semua itu bukan bagian dari dev_changes). */
(function () {
  const { $, esc, rp, toast } = App;
  const FORMAT = 1;
  const EXT = '.lbupdate.json';
  const K = { state: 'dev_sync_state', log: 'dev_sync_log', peers: 'dev_peers', recv: 'dev_received_ids', pending: 'dev_pending_photos' };
  const HIST_KEY = 'lb_nota_riwayat';
  const MODAL_FIELDS = ['hargaModal', 'modal_kib'];
  const PRICE_FIELDS = ['harga', 'hargaModal', 'modal_kib', 'harga_user', 'total', 'sub'];
  const TYPES = ['TAMBAH', 'UBAH_HARGA', 'UBAH_STATUS', 'UBAH_SPEK', 'HAPUS', 'NOTA_BARU', 'NOTA_VOID'];

  const st = () => Object.assign({ seq: 0, lastN: 0, sentPhotos: [] }, Store.LS.get(K.state, {}));
  const norm = (v) => JSON.stringify(v == null || v === '' ? null : v);
  const same = (a, b) => norm(a) === norm(b);
  const clone = (o) => JSON.parse(JSON.stringify(o));

  // ---------------- akses data per entitas ----------------
  const notas = () => Store.LS.get(HIST_KEY, []);
  const Ent = {
    laptop: {
      get: (id) => Store.Laptops.get(id) || null,
      all: () => Store.Laptops.all(),
      title: (x) => [x.nama, x.kondisi].filter(Boolean).join(' '),
      apply(id, fields) {
        const rec = Store.Laptops.get(id) || { id, created: Date.now(), status: 'ready' };
        fields.forEach(({ field, after }) => {
          if (after == null) delete rec[field]; else rec[field] = clone(after);
          if (field === 'photoHash') { if (after) rec.photoId = after; else delete rec.photoId; }
        });
        rec.updated = Date.now();
        Store.Laptops.put(rec);
      },
    },
    cctv: {
      get: (id) => { const x = App.CctvDB.raw().find((y) => y.id === id); return x ? App.CctvDB.view(x) : null; },
      all: () => App.CctvDB.raw(),
      view: (x) => App.CctvDB.view(x),
      title: (x) => App.CctvDB.title(x),
      apply(id, fields) {
        const MAP = { modal_kib: 'modal', harga_user: 'jual' };
        const rec = App.CctvDB.raw().find((y) => y.id === id) || { id, tipe: 'Lainnya', satuan: 'unit' };
        fields.forEach(({ field, after }) => { const f = MAP[field] || field; if (after == null) delete rec[f]; else rec[f] = clone(after); });
        App.CctvDB.upsert(rec, { silent: true });
      },
    },
    nota: {
      get: (id) => notas().find((x) => x.id === id) || null,
      all: () => notas(),
      title: (x) => x.no,
      apply(id, fields) {
        const hist = notas();
        let rec = hist.find((x) => x.id === id);
        if (!rec) { rec = { id }; hist.push(rec); }
        fields.forEach(({ field, after }) => { if (after == null) delete rec[field]; else rec[field] = clone(after); });
        hist.sort((a, b) => (b.saved || 0) - (a.saved || 0));
        Store.LS.set(HIST_KEY, hist);
      },
    },
  };
  const viewOf = (entity, x) => (entity === 'cctv' ? Ent.cctv.view(x) : x);

  // ---------------- base64 & checksum ----------------
  function toDataUrl(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return 'data:application/json;base64,' + btoa(bin);
  }
  async function checksumOf(packet) {
    const copy = Object.assign({}, packet, { checksum: '' });
    return Store.sha256(JSON.stringify(copy));
  }

  // ---------------- buat paket ----------------
  /** perubahan sintetis untuk Paket Penuh: semua data saat ini */
  function fullChanges() {
    const out = []; let i = 0;
    const now = new Date().toISOString();
    const mk = (entity, x, updateType, view) => {
      const diff = Object.keys(view).filter((k) => !['id', 'created', 'updated', 'photoId'].includes(k) && view[k] != null && view[k] !== '')
        .map((k) => ({ field: k, before: null, after: view[k] }));
      out.push({ changeId: 'full-' + (++i), entity, entityId: x.id, itemTitle: Ent[entity].title(x), updateType,
        changedAt: x.updated ? new Date(x.updated).toISOString() : (x.saved ? new Date(x.saved).toISOString() : now), diff });
    };
    Ent.laptop.all().forEach((x) => (x.deletedAt
      ? out.push({ changeId: 'full-' + (++i), entity: 'laptop', entityId: x.id, itemTitle: Ent.laptop.title(x), updateType: 'HAPUS', changedAt: x.deletedAt, diff: [{ field: 'deletedAt', before: null, after: x.deletedAt }] })
      : mk('laptop', x, 'TAMBAH', x)));
    Ent.cctv.all().forEach((x) => (x.deletedAt
      ? out.push({ changeId: 'full-' + (++i), entity: 'cctv', entityId: x.id, itemTitle: Ent.cctv.title(x), updateType: 'HAPUS', changedAt: x.deletedAt, diff: [{ field: 'deletedAt', before: null, after: x.deletedAt }] })
      : mk('cctv', x, 'TAMBAH', Ent.cctv.view(x))));
    notas().slice().reverse().forEach((x) => mk('nota', x, 'NOTA_BARU', x));
    return out;
  }
  /** buang harga modal bila "Sertakan Harga Modal" mati */
  function stripModal(c) {
    c = clone(c);
    c.diff = c.diff.filter((d) => !MODAL_FIELDS.includes(d.field));
    c.diff.forEach((d) => {
      if (c.entity === 'nota' && d.field === 'items') ['before', 'after'].forEach((k) => { if (Array.isArray(d[k])) d[k].forEach((it) => { delete it.modal; }); });
    });
    return c.diff.length || c.updateType === 'HAPUS' ? c : null;
  }
  function pendingChanges() { const s = st(); return App.Changes.all().filter((c) => c.n > s.lastN); }

  async function buildPacket(full, includeModal) {
    const s = st();
    const dev = App.Device.info();
    const raw = full ? fullChanges() : pendingChanges();
    const maxN = App.Changes.all().reduce((m, c) => Math.max(m, c.n || 0), s.lastN);
    let changes = raw.map((c) => { const o = clone(c); delete o.n; return o; });
    if (!includeModal) changes = changes.map(stripModal).filter(Boolean);
    if (!changes.length) return null;
    // foto: hanya yang baru/berubah (photoHash belum pernah dikirim); Paket Penuh = semua foto unit aktif
    const sent = new Set(s.sentPhotos || []);
    const want = new Set();
    changes.forEach((c) => c.entity === 'laptop' && c.diff.forEach((d) => { if (d.field === 'photoHash' && d.after && (full || !sent.has(d.after))) want.add(d.after); }));
    const photos = {};
    for (const h of want) { const p = await Store.LaptopPhotos.get(h); if (p) photos[h] = p; }
    const packet = {
      formatVersion: FORMAT, app: 'laptop-bengkulu', packetId: (window.crypto && crypto.randomUUID ? crypto.randomUUID() : Store.uid() + Store.uid()),
      senderDeviceId: dev.deviceId, senderLabel: dev.label, seq: s.seq + 1, createdAt: new Date().toISOString(),
      full: !!full, includeModal: !!includeModal, changes, photos, checksum: '',
    };
    packet.checksum = await checksumOf(packet);
    // catat sebagai terkirim
    Store.LS.set(K.state, { seq: packet.seq, lastN: maxN, sentPhotos: [...new Set([...(s.sentPhotos || []), ...Object.keys(photos)])].slice(-5000) });
    addLog({ dir: 'out', at: packet.createdAt, packetId: packet.packetId, peer: dev.label, seq: packet.seq, changes: changes.length, photos: Object.keys(photos).length, full: !!full, modal: !!includeModal });
    return packet;
  }
  function addLog(e) { const l = Store.LS.get(K.log, []); l.unshift(e); Store.LS.set(K.log, l.slice(0, 100)); }

  async function exportFlow() {
    const full = $('#syFull').checked, modal = $('#syModal').checked;
    App.loading(true, 'Menyiapkan paket update...');
    let packet;
    try { packet = await buildPacket(full, modal); }
    catch (e) { toast('Gagal membuat paket: ' + e.message); return; }
    finally { App.loading(false); }
    if (!packet) { toast('Tidak ada perubahan baru sejak paket terakhir. Centang "Paket Penuh" untuk mengirim semua data.'); return; }
    const json = JSON.stringify(packet);
    const name = `LB_${App.slug(packet.senderLabel)}_${String(packet.seq).padStart(4, '0')}_${App.fileStamp()}${EXT}`;
    const url = toDataUrl(json);
    const nPh = Object.keys(packet.photos).length;
    const text = `Paket update Laptop Bengkulu dari ${packet.senderLabel} (#${packet.seq}, ${packet.changes.length} perubahan). Buka aplikasi → Pengaturan → Impor Paket Update.`;
    renderSync();
    App.sheet('Paket Update Siap', `
      <div class="sy-sum"><b>${esc(name)}</b><br>${packet.full ? 'Paket Penuh' : 'Perubahan baru'} • ${packet.changes.length} perubahan • ${nPh} foto • ${Store.fmtBytes(json.length)}
      <br>${packet.includeModal ? '⚠️ <b>Harga modal IKUT</b> dalam paket ini' : '🔒 Harga modal tidak ikut'}</div>
      <div class="action-row mt">
        <button class="btn green" id="syShare" type="button">📤 Bagikan (WhatsApp)</button>
        <button class="btn ghost" id="syDl" type="button">💾 ${App.isApp ? 'Simpan ke Download' : 'Unduh File'}</button>
      </div>
      <p class="hint">Penerima membuka file ini lewat <b>Pengaturan → Impor Paket Update</b> di aplikasi/web Laptop Bengkulu.</p>`,
    (root) => {
      root.querySelector('#syShare').addEventListener('click', () => App.shareFile(url, name, text));
      root.querySelector('#syDl').addEventListener('click', () => App.saveFile(url, name));
    });
  }

  // ---------------- impor & tinjau ----------------
  async function readPacket(file) {
    const text = await file.text();
    let p;
    try { p = JSON.parse(text); } catch (e) { throw new Error('File bukan paket update (JSON rusak)'); }
    if (!p || p.app !== 'laptop-bengkulu' || !Array.isArray(p.changes)) throw new Error('File bukan paket update Laptop Bengkulu');
    if (Number(p.formatVersion) > FORMAT) throw new Error('Paket dibuat oleh versi aplikasi yang lebih baru. Perbarui aplikasi dulu.');
    if (!p.checksum || p.checksum !== await checksumOf(p)) throw new Error('Checksum tidak cocok: file rusak atau sudah diubah');
    if (p.senderDeviceId === App.Device.info().deviceId) throw new Error('Paket ini dibuat oleh perangkat ini sendiri');
    return p;
  }

  /** analisis tiap perubahan terhadap data lokal: baru / ok / sama / bentrok / hilang */
  function analyze(p) {
    const self = App.Device.info();
    const virt = new Map(); // keadaan data seandainya perubahan sebelumnya di paket ini diterapkan (mis. NOTA_BARU lalu NOTA_VOID)
    return p.changes.filter((c) => Ent[c.entity] && Array.isArray(c.diff) && TYPES.includes(c.updateType)).map((c, idx) => {
      const vk = c.entity + ':' + c.entityId;
      const real = Ent[c.entity].get(c.entityId);
      const lv = virt.has(vk) ? virt.get(vk) : real ? viewOf(c.entity, real) : null;
      const local = lv;
      const creates = c.updateType === 'TAMBAH' || c.updateType === 'NOTA_BARU';
      const fields = c.diff.map((d) => {
        const cur = lv ? lv[d.field] : undefined;
        let s;
        if (!lv) s = 'ok';
        else if (same(cur, d.after) || (d.field === 'deletedAt' && cur && d.after)) s = 'sama';
        else if (same(cur, d.before) || (creates && (cur == null || cur === '' || cur === 0) && !local.deletedAt)) s = 'ok';
        else s = 'bentrok';
        return Object.assign({}, d, { local: cur === undefined ? null : cur, s });
      });
      // data masuk masih aktif, tapi di perangkat ini sudah dihapus → pilih manual
      if (creates && local && local.deletedAt) fields.push({ field: 'deletedAt', before: null, after: null, local: local.deletedAt, s: 'bentrok' });
      if (lv || creates) { const nv = Object.assign({}, lv || {}); c.diff.forEach((d) => { nv[d.field] = d.after; }); virt.set(vk, nv); }
      let status;
      if (!lv && !creates) status = 'hilang';
      else if (fields.every((f) => f.s === 'sama')) status = 'sama';
      else if (fields.some((f) => f.s === 'bentrok')) status = 'bentrok';
      else status = lv ? 'ok' : 'baru';
      return { idx, c, local: lv, fields, status, self };
    });
  }

  const LABEL = { nama: 'Nama', kondisi: 'Kondisi', harga: 'Harga Jual', hargaModal: 'Harga Modal', modal_kib: 'Modal K.I.B', harga_user: 'Harga USER',
    status: 'Status', sn: 'SN', specs: 'Spesifikasi', deskripsi: 'Deskripsi', garansi: 'Garansi', part: 'Part Garansi', photoHash: 'Foto', deletedAt: 'Dihapus',
    merek: 'Merek', kode: 'Kode', tipe: 'Tipe', satuan: 'Satuan', no: 'No. Nota', tanggal: 'Tanggal', total: 'Total', sub: 'Subtotal', items: 'Item',
    voidedAt: 'Dibatalkan', voidReason: 'Alasan', lunas: 'Lunas', bayar: 'Dibayar', metode: 'Metode', wa: 'WA', alamat: 'Alamat', diskon: 'Diskon', catatan: 'Catatan' };
  const HIDE_IN_REVIEW = ['warnaJudul', 'nonText', 'zoom', 'geserY', 'stokIds', 'saved', 'editingId'];
  const UT_LABEL = { TAMBAH: 'TAMBAH', UBAH_HARGA: 'UBAH HARGA', UBAH_STATUS: 'UBAH STATUS', UBAH_SPEK: 'UBAH SPEK', HAPUS: 'HAPUS', NOTA_BARU: 'NOTA BARU', NOTA_VOID: 'NOTA VOID' };
  const ENT_IC = { laptop: '💻', cctv: '📹', nota: '🧾' };
  const tgl = (iso) => { const d = new Date(iso); return isNaN(d) ? '-' : d.toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
  function fv(field, v) {
    if (v == null || v === '') return '<i>kosong</i>';
    if (PRICE_FIELDS.includes(field) || field === 'diskon' || field === 'bayar') return rp(v);
    if (field === 'specs' && Array.isArray(v)) return esc(v.map((s) => s.value).filter(Boolean).join(' • ').slice(0, 120));
    if (field === 'items' && Array.isArray(v)) return esc(v.map((x) => `${x.qty || 1}× ${x.nama}`).join(', ').slice(0, 140));
    if (field === 'photoHash') return '📷 foto ' + esc(String(v).slice(3, 9));
    if (field === 'deletedAt' || field === 'voidedAt') return esc(tgl(v));
    if (field === 'status') return v === 'terjual' ? 'TERJUAL' : 'READY';
    if (typeof v === 'boolean') return v ? 'Ya' : 'Tidak';
    if (typeof v === 'object') return esc(JSON.stringify(v).slice(0, 100));
    return esc(String(v).slice(0, 140));
  }

  function reviewSheet(p, rows, warns) {
    const cnt = (s) => rows.filter((r) => r.status === s).length;
    const top = `<div class="sy-from">
        <div><small>Pengirim</small><b>${esc(p.senderLabel || '-')}</b></div>
        <div><small>Dibuat</small><b>${esc(tgl(p.createdAt))}</b></div>
        <div><small>Paket</small><b>#${esc(p.seq)}${p.full ? ' • Penuh' : ''}</b></div>
      </div>
      ${warns.map((w) => `<div class="sy-warn">⚠️ ${w}</div>`).join('')}
      <div class="sy-counts">${rows.length} perubahan • <span class="ok">${cnt('baru') + cnt('ok')} siap</span>${cnt('bentrok') ? ` • <span class="bt">${cnt('bentrok')} BENTROK</span>` : ''}${cnt('sama') ? ` • ${cnt('sama')} sudah sama` : ''}${cnt('hilang') ? ` • ${cnt('hilang')} data tidak ada` : ''} • ${Object.keys(p.photos || {}).length} foto${p.includeModal ? ' • termasuk harga modal' : ''}</div>`;
    const body = rows.length ? rows.map((r) => {
      const c = r.c;
      const shown = r.fields.filter((f) => !HIDE_IN_REVIEW.includes(f.field) && (r.status !== 'baru' || f.after != null));
      const fl = (c.updateType === 'NOTA_BARU' && r.status === 'baru'
        ? shown.filter((f) => ['no', 'tanggal', 'nama', 'items', 'total', 'lunas', 'voidedAt'].includes(f.field)) : shown).map((f) => {
        const lbl = LABEL[f.field] || f.field;
        if (f.s === 'bentrok') {
          return `<div class="sy-f bentrok"><span class="fl">${esc(lbl)} <em>BENTROK</em></span>
            <div class="sy-bt"><div>Lokal: <b>${fv(f.field, f.local)}</b></div><div>Masuk: <b>${fv(f.field, f.after)}</b></div>
            ${f.before != null ? `<div class="muted">sebelumnya di pengirim: ${fv(f.field, f.before)}</div>` : ''}</div>
            <div class="sy-choice">
              <label><input type="radio" name="b${r.idx}_${f.field}" value="masuk"> Pakai Paket Masuk</label>
              <label><input type="radio" name="b${r.idx}_${f.field}" value="lokal" checked> Pertahankan Lokal</label>
            </div></div>`;
        }
        return `<div class="sy-f ${f.s}"><span class="fl">${esc(lbl)}</span><span class="fv">${r.status === 'baru' || f.before == null && c.updateType === 'TAMBAH' ? fv(f.field, f.after) : `${fv(f.field, f.before)} <span class="ar">→</span> <b>${fv(f.field, f.after)}</b>`}${f.s === 'sama' ? ' <span class="muted">(sudah sama)</span>' : ''}${f.s === 'nofoto' ? ' <span class="muted">(file foto tidak ikut paket, dilewati)</span>' : ''}</span></div>`;
      }).join('');
      const on = r.status !== 'sama' && r.status !== 'hilang';
      return `<div class="sy-item st-${r.status}" data-i="${r.idx}">
        <label class="sy-h"><input type="checkbox" data-on ${on ? 'checked' : ''} ${r.status === 'sama' ? 'disabled' : ''}>
          <span class="ut ut-${c.updateType}">${UT_LABEL[c.updateType]}</span>
          <span class="tt">${ENT_IC[c.entity] || ''} ${esc(c.itemTitle || c.entityId)}</span></label>
        <div class="sy-meta">diubah ${esc(tgl(c.changedAt))}${r.status === 'hilang' ? ' • <b>data ini belum ada di perangkat ini</b> (minta Paket Penuh)' : ''}${r.status === 'sama' ? ' • sudah sama, dilewati' : ''}</div>
        ${fl}</div>`;
    }).join('') : '<p class="hint">Paket ini tidak berisi perubahan.</p>';
    const foot = `<button class="btn navy" id="syApply" type="button">✅ Terapkan yang Dicentang</button><button class="btn ghost" id="syCancel" type="button">Batal</button>`;
    let applied = false;
    const cleanup = async () => { if (!applied) { Store.LS.set(K.pending, []); await Store.LaptopPhotos.gc(); } };
    App.sheet('Tinjau Update', body, (root, close) => {
      const wrap = root.closest('.sheet-wrap');
      // pastikan foto sementara dibersihkan saat dialog ditutup tanpa diterapkan
      new MutationObserver((m, obs) => { if (!document.body.contains(wrap)) { obs.disconnect(); cleanup(); } }).observe(document.body, { childList: true });
      root.querySelector('#syCancel').addEventListener('click', close);
      root.querySelector('#syApply').addEventListener('click', async () => {
        let nApplied = 0, nFields = 0, nSkip = 0;
        App.loading(true, 'Menerapkan update...');
        try {
          for (const r of rows) {
            const el = root.querySelector(`.sy-item[data-i="${r.idx}"]`);
            if (!el || !el.querySelector('[data-on]').checked) { nSkip++; continue; }
            const fields = r.fields.filter((f) => {
              if (f.s === 'sama' || f.s === 'nofoto') return false;
              if (f.s === 'bentrok') { const ch = root.querySelector(`input[name="b${r.idx}_${f.field}"]:checked`); return ch && ch.value === 'masuk'; }
              return true;
            });
            const creates = r.c.updateType === 'TAMBAH' || r.c.updateType === 'NOTA_BARU';
            if (!fields.length || (!creates && !Ent[r.c.entity].get(r.c.entityId))) { nSkip++; continue; }
            Ent[r.c.entity].apply(r.c.entityId, fields);
            nApplied++; nFields += fields.length;
          }
          applied = true;
          const peers = Store.LS.get(K.peers, {});
          const pr = peers[p.senderDeviceId] || {};
          peers[p.senderDeviceId] = { label: p.senderLabel, lastSeq: Math.max(Number(pr.lastSeq) || 0, Number(p.seq) || 0), lastAt: new Date().toISOString() };
          Store.LS.set(K.peers, peers);
          Store.LS.set(K.recv, [p.packetId].concat(Store.LS.get(K.recv, [])).slice(0, 500));
          addLog({ dir: 'in', at: new Date().toISOString(), packetId: p.packetId, peer: p.senderLabel, seq: p.seq, changes: rows.length, applied: nApplied, skipped: nSkip, photos: Object.keys(p.photos || {}).length, full: !!p.full });
          Store.LS.set(K.pending, []);
          await Store.LS.flush();
          await Store.LaptopPhotos.gc();
          close();
          document.dispatchEvent(new CustomEvent('stokchange'));
          document.dispatchEvent(new CustomEvent('syncapplied'));
          renderSync();
          toast(`${nApplied} perubahan diterapkan dari ${p.senderLabel}` + (nSkip ? `, ${nSkip} dilewati` : ''));
        } catch (e) { toast('Gagal menerapkan: ' + e.message); }
        finally { App.loading(false); }
      });
    }, { top, foot, cls: 'sheet-sync' });
  }

  async function importFlow(file) {
    App.loading(true, 'Memeriksa paket...');
    let p;
    try { p = await readPacket(file); }
    catch (e) { App.loading(false); toast('Gagal impor: ' + e.message); return; }
    try {
      const warns = [];
      if (Store.LS.get(K.recv, []).includes(p.packetId)) warns.push('<b>Paket ini sudah pernah diimpor</b> (packetId sama). Menerapkan ulang biasanya tidak perlu.');
      const peer = Store.LS.get(K.peers, {})[p.senderDeviceId];
      if (peer && peer.lastSeq) {
        if (Number(p.seq) > peer.lastSeq + 1 && !p.full) warns.push(`Nomor paket melompat: terakhir diterima #${peer.lastSeq}, ini #${p.seq}. ${p.seq - peer.lastSeq - 1} paket dari ${esc(p.senderLabel)} mungkin terlewat. Minta paket yang terlewat atau Paket Penuh.`);
        else if (Number(p.seq) <= peer.lastSeq) warns.push(`Paket lama: #${p.seq} tidak lebih baru dari paket terakhir yang diterima (#${peer.lastSeq}).`);
      } else if (!p.full && Number(p.seq) > 1) warns.push(`Paket pertama dari ${esc(p.senderLabel)} yang diterima adalah #${p.seq}. Bila data belum pernah disamakan, minta <b>Paket Penuh</b>.`);
      // simpan foto sementara (ditandai pending agar tidak dibersihkan selama ditinjau)
      const pend = [];
      for (const [h, data] of Object.entries(p.photos || {})) {
        if (!/^ph_[0-9a-f]{24}$/.test(h) || typeof data !== 'string' || !data.startsWith('data:image/')) continue;
        if ('ph_' + (await Store.sha256(data)).slice(0, 24) !== h) continue; // foto rusak
        pend.push(h);
      }
      Store.LS.set(K.pending, pend);
      for (const h of pend) await Store.LaptopPhotos.put(h, p.photos[h]);
      const rows = analyze(p);
      // foto yang dirujuk tapi tidak ada di paket maupun di HP
      for (const r of rows) {
        const ph = r.fields.find((f) => f.field === 'photoHash' && f.after);
        if (ph && ph.s !== 'sama' && !pend.includes(ph.after) && !(await Store.LaptopPhotos.get(ph.after))) ph.s = 'nofoto';
      }
      App.loading(false);
      reviewSheet(p, rows, warns);
    } catch (e) { App.loading(false); toast('Gagal membaca paket: ' + e.message); }
  }

  // ---------------- kartu Pengaturan ----------------
  function renderSync() {
    const dev = App.Device.info();
    if (document.activeElement !== $('#syLabel')) $('#syLabel').value = dev.label;
    if (document.activeElement !== $('#syCode')) $('#syCode').value = dev.code;
    const n = pendingChanges().length;
    $('#syPending').innerHTML = n ? `<b>${n}</b> perubahan belum dikirim` : 'Semua perubahan sudah dikirim';
    const log = Store.LS.get(K.log, []);
    $('#syLog').innerHTML = log.length ? log.slice(0, 15).map((e) => `<div class="sy-log ${e.dir}">
      <span class="d">${e.dir === 'out' ? '⬆ Kirim' : '⬇ Terima'}</span>
      <span class="w">${esc(tgl(e.at))} • ${e.dir === 'out' ? 'sebagai ' : 'dari '}<b>${esc(e.peer || '-')}</b> #${esc(e.seq)}${e.full ? ' (penuh)' : ''}</span>
      <span class="c">${e.dir === 'out' ? `${e.changes} perubahan • ${e.photos} foto${e.modal ? ' • +modal' : ''}` : `${e.applied}/${e.changes} diterapkan • ${e.photos} foto`}</span></div>`).join('')
      : '<p class="hint">Belum ada paket dikirim/diterima.</p>';
  }
  $('#sySaveDev').addEventListener('click', () => {
    const d = App.Device.set($('#syLabel').value, $('#syCode').value);
    renderSync(); toast(`Perangkat: ${d.label} • kode nota ${d.code}`);
  });
  $('#syExport').addEventListener('click', exportFlow);
  $('#syImport').addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = '';
    if (f) importFlow(f);
  });
  document.addEventListener('tabshow', (e) => { if (e.detail === 'setelan') renderSync(); });
  renderSync();
  // bersihkan foto paket yang tertinggal (mis. aplikasi ditutup saat meninjau)
  if ((Store.LS.get(K.pending, []) || []).length) { Store.LS.set(K.pending, []); Store.LaptopPhotos.gc(); }

  App.Sync = { buildPacket, readPacket, analyze, importFlow, pendingChanges };
})();
