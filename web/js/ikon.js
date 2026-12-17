/* Ikon garis (SVG) pengganti emoji di judul kartu, tombol, tab, dan ringkasan.
 * Teks tetap ditulis biasa di HTML/JS (mis. "💾 Simpan"); skrip ini menukar emoji di depan teks
 * menjadi ikon SVG yang ikut warna teks, termasuk tombol yang dibuat belakangan (sheet, daftar).
 * Area yang diekspor ke gambar/PDF (nota, RAB, poster) tidak disentuh. */
(function () {
  const P = {
    save: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v5h7V3"/><rect x="8" y="13" width="8" height="6"/>',
    down: '<path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/>',
    up: '<path d="M12 20V9"/><path d="m7 14 5-5 5 5"/><path d="M5 4h14"/>',
    cam: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    receipt: '<path d="M6 2h12v20l-3-2-3 2-3-2-3 2z"/><path d="M9 7h6M9 11h6M9 15h4"/>',
    wrench: '<path d="M14.7 6.3a4 4 0 0 0-5.2 5.2L3 18l3 3 6.5-6.5a4 4 0 0 0 5.2-5.2l-2.6 2.6-2.4-.6-.6-2.4z"/>',
    file: '<path d="M6 2h8l4 4v16H6z"/><path d="M14 2v4h4"/>',
    chart: '<path d="M4 20V11M10 20V5M16 20v-6M2 20h20"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/>',
    contrast: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18a9 9 0 0 0 0-18z" fill="currentColor"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
    cloud: '<path d="M7 18a4.5 4.5 0 0 1-.5-9 6 6 0 0 1 11.5 1.5A4 4 0 0 1 17.5 18z"/>',
    trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/>',
    sync: '<path d="M20 12a8 8 0 1 1-2.3-5.7L20 8"/><path d="M20 3v5h-5"/>',
    share: '<path d="M12 15V3"/><path d="m7 8 5-5 5 5"/><path d="M5 13v7h14v-7"/>',
    inbox: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 15v5h14v-5"/>',
    erase: '<path d="m7 21-4-4L14 6l6 6-9 9z"/><path d="M7 21h13"/>',
    bot: '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 4v4M9.5 13.5h.01M14.5 13.5h.01"/>',
    bank: '<path d="M3 10 12 4l9 6"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    ok: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    check: '<path d="m5 12 5 5 9-10"/>',
    checkbox: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m8 12 3 3 5-6"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
    spark: '<path d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7-4.7-1.8 4.7-1.8z"/><path d="M19 15l.8 2.2 2.2.8-2.2.8L19 21l-.8-2.2-2.2-.8 2.2-.8z"/>',
    calc: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 18.5h8"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    laptop: '<rect x="4" y="4.5" width="16" height="11" rx="1.6"/><path d="M2 19h20"/>',
    video: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 10 6-3v10l-6-3"/>',
    db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
    warn: '<path d="M12 3 2 20h20z"/><path d="M12 10v4.5M12 17.5h.01"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    grid: '<rect x="3" y="3" width="7.5" height="7.5" rx="1.2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.2"/>',
    stack: '<rect x="7" y="3" width="14" height="14" rx="2"/><path d="M3 7v12a2 2 0 0 0 2 2h12"/>',
    scale: '<path d="M12 3v18M7 21h10M5 7h14"/><path d="m5 7-3 7a3.5 3.5 0 0 0 6 0zM19 7l-3 7a3.5 3.5 0 0 0 6 0z"/>',
    star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>',
    note: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    tag: '<path d="M3 3h8l10 10-8 8L3 11z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    idcard: '<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="8" cy="11" r="2"/><path d="M5 16a3 3 0 0 1 6 0M14 10h5M14 14h4"/>',
    film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-1.3-1.3-1.6-1.3-2.8 0-1 .8-1.5 1.8-1.5H17a4 4 0 0 0 4-4C21 6.5 17 3 12 3z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7" r="1"/>',
    box: '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="m3 7.5 9 4.5 9-4.5M12 12v9"/>',
    mega: '<path d="M3 10v4h3l7 4V6L6 10z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    tools: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V4h6v3M3 12h18M10 12v2h4v-2"/>',
    drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
    game: '<path d="M6 8h12a4 4 0 0 1 4 4.5l-.7 4a2.5 2.5 0 0 1-4.3 1.2L15 15.5H9l-2 2.2a2.5 2.5 0 0 1-4.3-1.2l-.7-4A4 4 0 0 1 6 8z"/><path d="M8 11v3M6.5 12.5h3M15.5 12h.01M17.5 13.5h.01"/>',
    shield: '<path d="M12 3 4 6v6c0 4.5 3.4 8.2 8 9 4.6-.8 8-4.5 8-9V6z"/>',
    hourglass: '<path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17.5h.01"/>',
    copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
    chat: '<path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z"/>',
    scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12"/>',
    link: '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
    square: '<rect x="4" y="4" width="16" height="16" rx="2.5"/>',
    wallet: '<path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.7V17c0 .6-.5 1-1 1.2C7.9 18.8 7 20.2 7 22"/><path d="M14 14.7V17c0 .6.5 1 1 1.2 1.1.6 2 2 2 3.8"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  };
  // emoji di depan teks → nama ikon (variation selector U+FE0F diabaikan)
  const MAP = {
    '💾': 'save', '⬇': 'down', '⬆': 'up', '📷': 'cam', '🔎': 'search', '🔍': 'search', '⚡': 'zap', '🧾': 'receipt',
    '🔧': 'wrench', '📄': 'file', '📊': 'chart', '👥': 'users', '🔐': 'lock', '🔒': 'lock', '🔑': 'key', '🌗': 'contrast',
    '☀': 'sun', '🌙': 'moon', '📱': 'phone', '☁': 'cloud', '🗑': 'trash', '🔄': 'sync', '↻': 'sync', '📤': 'share',
    '📥': 'inbox', '🧹': 'erase', '🤖': 'bot', '🏦': 'bank', '👁': 'eye', '✅': 'ok', '✓': 'check', '☑': 'checkbox',
    '🌐': 'globe', '🖼': 'image', '✨': 'spark', '🧮': 'calc', '➕': 'plus', '💻': 'laptop', '📹': 'video', '🗄': 'db',
    'ℹ': 'info', '⚠': 'warn', '+': 'plus',
    '🗂': 'grid', '📚': 'stack', '⚖': 'scale', '⭐': 'star', '📝': 'note', '🏷': 'tag', '🪪': 'idcard', '🎬': 'film', '🎨': 'palette',
    '📦': 'box', '📢': 'mega', '🔔': 'bell', '🧰': 'tools', '💧': 'drop', '🎮': 'game', '🛡': 'shield', '⏳': 'hourglass', '📅': 'calendar',
    '👤': 'user', '❓': 'help', '📋': 'copy', '💬': 'chat', '⬜': 'square',
    '🛠': 'wrench', '🔁': 'sync', '✂': 'scissors', '🔗': 'link', '✍': 'note',
    '💰': 'wallet', '💳': 'wallet', '🏆': 'trophy',
  };
  const SEL = 'h3, .btn, .seg button, summary, .sheet-head b, .st-grid > span, .st-line, .tabs button, .alat-b .ai, .alat-h, .bpick button, .linkbtn, label.check, .opsi-grp, .hi-h';
  const SKIP = '#exportStage, #notaPreview, #rabSheet, .nota, .poster, [data-noicon]';
  const svg = (n) => `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;

  function firstText(el) {
    for (const n of el.childNodes) {
      if (n.nodeType === 3) { if (n.nodeValue.trim()) return n; continue; }
      if (n.nodeType === 1 && n.tagName === 'svg') return null; // sudah berikon
      if (n.nodeType === 1 && !/^(INPUT)$/.test(n.tagName)) return null; // diawali elemen lain (mis. <b>): biarkan
    }
    return null;
  }
  function fix(el) {
    if (!el.matches || !el.matches(SEL) || el.closest(SKIP)) return;
    const t = firstText(el); if (!t) return;
    const s = t.nodeValue, lead = s.match(/^\s*/)[0];
    const ch = String.fromCodePoint(s.codePointAt(lead.length));
    let name = MAP[ch];
    if (!name) return;
    if (ch === '+' && !(el.classList.contains('btn') && /^\s*\+\s/.test(s))) return; // "+" hanya untuk tombol "+ Tambah …"
    const rest = s.slice(lead.length + ch.length).replace(/^️/, '').replace(/^\s+/, '');
    t.nodeValue = ' ' + rest;
    t.parentNode.insertBefore(document.createRange().createContextualFragment(svg(name)), t);
    el.classList.add('has-i');
  }
  function scan(root) {
    if (!root || root.nodeType !== 1) return;
    fix(root);
    root.querySelectorAll(SEL).forEach(fix);
  }
  if (window.App) App.ikon = (n) => (P[n] ? svg(n) : '');
  scan(document.body);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') { const p = m.target.parentElement; if (p) fix(p); continue; }
      fix(m.target);
      m.addedNodes.forEach(scan);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
})();
