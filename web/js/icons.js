/* Ikon SVG inline (atribut langsung di elemen agar ikut terender oleh html2canvas) */
(function () {
  const S = 'fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"';
  const svg = (body, vb = '0 0 48 48') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="100%" height="100%">${body}</svg>`;

  // Ikon spesifikasi (garis putih, ditaruh di dalam lingkaran biru tua)
  const SPEC = {
    cpu: svg(`<g ${S}><rect x="13" y="13" width="22" height="22" rx="2"/><rect x="18.5" y="18.5" width="11" height="11" rx="1"/>
      <path d="M18 7v6M24 7v6M30 7v6M18 35v6M24 35v6M30 35v6M7 18h6M7 24h6M7 30h6M35 18h6M35 24h6M35 30h6"/></g>`),
    gpu: svg(`<g ${S}><rect x="6" y="14" width="36" height="20" rx="2"/><circle cx="30" cy="24" r="6"/><path d="M30 18v12M24 24h12M26 20l8 8M34 20l-8 8"/>
      <rect x="10" y="19" width="9" height="10" rx="1"/><path d="M6 14V10M12 34v4h20v-4"/></g>`),
    ram: svg(`<g ${S}><rect x="5" y="15" width="38" height="16" rx="2"/><rect x="10" y="19" width="7" height="7"/><rect x="20.5" y="19" width="7" height="7"/><rect x="31" y="19" width="7" height="7"/>
      <path d="M9 31v4M14 31v4M19 31v4M24 31v4M29 31v4M34 31v4M39 31v4"/></g>`),
    ssd: svg(`<g ${S}><rect x="6" y="11" width="36" height="26" rx="4"/></g><text x="24" y="29.5" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="12" fill="#fff">SSD</text>`),
    hdd: svg(`<g ${S}><rect x="6" y="11" width="36" height="26" rx="4"/></g><text x="24" y="29.5" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="11" fill="#fff">HDD</text>`),
    layar: svg(`<g ${S}><rect x="6" y="9" width="36" height="24" rx="2.5"/><path d="M24 33v6M16 40h16"/></g>`),
    keyboard: svg(`<g ${S}><rect x="4" y="13" width="40" height="22" rx="3"/></g><g fill="#fff"><rect x="9" y="18" width="4" height="3.5" rx=".6"/><rect x="15" y="18" width="4" height="3.5" rx=".6"/><rect x="21" y="18" width="4" height="3.5" rx=".6"/><rect x="27" y="18" width="4" height="3.5" rx=".6"/><rect x="33" y="18" width="6" height="3.5" rx=".6"/>
      <rect x="9" y="23.5" width="6" height="3.5" rx=".6"/><rect x="17" y="23.5" width="4" height="3.5" rx=".6"/><rect x="23" y="23.5" width="4" height="3.5" rx=".6"/><rect x="29" y="23.5" width="4" height="3.5" rx=".6"/><rect x="35" y="23.5" width="4" height="3.5" rx=".6"/>
      <rect x="14" y="29" width="20" height="3" rx=".6"/></g>`),
    os: svg(`<g fill="#fff"><path d="M8 12.5l13-1.8V23H8z"/><path d="M23.5 10.4L40 8v15H23.5z"/><path d="M8 25h13v12.3L8 35.5z"/><path d="M23.5 25H40v15l-16.5-2.3z"/></g>`),
    kamera: svg(`<g ${S}><path d="M7 16h8l3-5h12l3 5h8v20H7z"/><circle cx="24" cy="25.5" r="7"/></g>`),
    webcam: svg(`<g ${S}><circle cx="24" cy="20" r="11"/><circle cx="24" cy="20" r="4.5"/><path d="M17 31l-3 7h20l-3-7"/></g>`),
    port: svg(`<g ${S}><path d="M8 24h28"/><path d="M36 24l-5-4v8z" fill="#fff"/><circle cx="10" cy="24" r="3" fill="#fff"/><path d="M17 24l5-7h6M22 24l4 7h5"/><circle cx="29.5" cy="17" r="2.2"/><rect x="31" y="29.5" width="4" height="4" fill="#fff"/></g>`),
    finger: svg(`<g ${S}><path d="M14 18a11 11 0 0 1 20 0"/><path d="M12 26c0-7 5-12 12-12s12 5 12 12"/><path d="M17 33c-1-2-1.5-4.5-1.5-7a8.5 8.5 0 0 1 17 0c0 3 0 6-1 8"/><path d="M21 37c-1-3-1.5-6-1.5-11a4.5 4.5 0 0 1 9 0c0 4-.5 8-2 11"/><path d="M24 26c0 5 .5 9-1 14"/></g>`),
    wifi: svg(`<g ${S}><path d="M7 19a24 24 0 0 1 34 0M12.5 25a16 16 0 0 1 23 0M18 31a8 8 0 0 1 12 0"/><circle cx="24" cy="36" r="2" fill="#fff"/></g>`),
    baterai: svg(`<g ${S}><rect x="6" y="15" width="32" height="18" rx="3"/><path d="M38 21h4v6h-4"/></g><g fill="#fff"><rect x="10" y="19" width="6" height="10"/><rect x="18" y="19" width="6" height="10"/><rect x="26" y="19" width="6" height="10"/></g>`),
    fitur: svg(`<g fill="#fff"><path d="M24 7l5 10.5 11.5 1.5-8.4 8 2.1 11.5L24 33l-10.2 5.5 2.1-11.5-8.4-8L19 17.5z"/></g>`),
    touch: svg(`<g ${S}><path d="M20 26V12a3 3 0 0 1 6 0v11l8 1.5c2.5.5 4 2.5 3.6 5L36 38H21l-6-8c-1.5-2 1-4.5 3-3z"/><path d="M14 13a9 9 0 0 1 18 0"/></g>`),
  };

  const SPEC_LIST = [
    ['cpu', 'Prosesor'], ['gpu', 'Grafis/VGA'], ['ram', 'RAM'], ['ssd', 'SSD'], ['hdd', 'HDD'],
    ['layar', 'Layar'], ['keyboard', 'Keyboard'], ['os', 'Windows/OS'], ['kamera', 'Kamera'],
    ['webcam', 'Webcam'], ['port', 'Port/USB'], ['finger', 'Fingerprint'], ['wifi', 'WiFi'],
    ['baterai', 'Baterai'], ['touch', 'Touchscreen'], ['fitur', 'Bintang/Fitur'],
  ];

  // Ikon keunggulan di footer poster
  const FEAT = {
    original: svg(`<circle cx="24" cy="24" r="23" fill="#D90429"/><path d="M24 9l11 4v9c0 8-5 14-11 17-6-3-11-9-11-17v-9z" fill="none" stroke="#fff" stroke-width="2.8" stroke-linejoin="round"/><path d="M18.5 23.5l4 4 7.5-8" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`),
    kualitas: svg(`<path d="M15 30l-5 15 7-3 4 5 4-12z" fill="#0A2472"/><path d="M33 30l5 15-7-3-4 5-4-12z" fill="#0A2472"/>
      <path d="M24 2l4 3.2 5-.6 2 4.6 4.6 2-.6 5 3.2 4-3.2 4 .6 5-4.6 2-2 4.6-5-.6L24 39l-4-3.2-5 .6-2-4.6-4.6-2 .6-5L5.8 20.8l3.2-4-.6-5 4.6-2 2-4.6 5 .6z" fill="#D90429"/>
      <circle cx="24" cy="20.8" r="11" fill="#fff"/><circle cx="24" cy="20.8" r="9" fill="#D90429"/><path d="M24 14.3l2 4.2 4.5.6-3.3 3.1.8 4.5-4-2.2-4 2.2.8-4.5-3.3-3.1 4.5-.6z" fill="#fff"/>`),
    harga: svg(`<circle cx="24" cy="24" r="23" fill="#0A2472"/><path d="M12 22h6v14h-6z" fill="#fff"/><path d="M20 22l5-9c1.5-2.5 4.5-1.5 4.3 1.2L28.6 20H35c2 0 3.2 1.8 2.8 3.6l-2.3 10c-.4 1.5-1.6 2.4-3.1 2.4H20z" fill="#fff"/>`),
    pelayanan: svg(`<circle cx="24" cy="24" r="23" fill="#0A2472"/><path d="M12 27v-4a12 12 0 0 1 24 0v4" fill="none" stroke="#fff" stroke-width="3"/><rect x="9.5" y="24" width="6" height="10" rx="2.5" fill="#fff"/><rect x="32.5" y="24" width="6" height="10" rx="2.5" fill="#fff"/><path d="M35.5 34c0 3-3 4.5-7 4.5" fill="none" stroke="#fff" stroke-width="2.4"/><rect x="24" y="36.5" width="6" height="4" rx="2" fill="#fff"/>`),
  };

  const BRAND = {
    wa: svg(`<path d="M24 3a21 21 0 0 0-18 31.8L3 45l10.5-2.8A21 21 0 1 0 24 3z" fill="#25D366"/><path d="M24 6.5a17.5 17.5 0 0 0-14.8 26.8l.4.7-1.7 6.3 6.5-1.7.6.4A17.5 17.5 0 1 0 24 6.5z" fill="#25D366" stroke="#fff" stroke-width="2.4"/>
      <path d="M17.6 14.5c-.5-1-1-1-1.4-1h-1.2c-.4 0-1.1.2-1.7.8s-2.2 2.1-2.2 5.2 2.2 6 2.6 6.4c.3.4 4.3 6.9 10.7 9.4 5.3 2.1 6.4 1.7 7.5 1.6 1.2-.1 3.7-1.5 4.2-3s.5-2.7.4-3c-.2-.3-.6-.4-1.2-.7l-4.2-2c-.6-.2-1-.3-1.4.3l-1.9 2.4c-.4.4-.7.4-1.3.1-.6-.3-2.6-1-5-3.1-1.8-1.6-3-3.6-3.4-4.2-.4-.6 0-.9.3-1.2l.9-1.1c.3-.4.4-.6.6-1 .2-.4.1-.8 0-1.1z" fill="#fff"/>`),
    tiktok: svg(`<rect x="2" y="2" width="44" height="44" rx="10" fill="#000"/><path d="M27.5 11h5c.4 3.4 2.5 5.6 6 5.9v5.1c-2.3.1-4.3-.6-6-1.8v9.6c0 5.6-4.2 9.2-9.1 9.2a8.9 8.9 0 0 1-1.4-17.7v5.3a3.8 3.8 0 1 0 2.9 3.7V11z" fill="#25F4EE" transform="translate(-1.2,-1)"/><path d="M27.5 11h5c.4 3.4 2.5 5.6 6 5.9v5.1c-2.3.1-4.3-.6-6-1.8v9.6c0 5.6-4.2 9.2-9.1 9.2a8.9 8.9 0 0 1-1.4-17.7v5.3a3.8 3.8 0 1 0 2.9 3.7V11z" fill="#FE2C55" transform="translate(1.2,1)"/><path d="M27.5 11h5c.4 3.4 2.5 5.6 6 5.9v5.1c-2.3.1-4.3-.6-6-1.8v9.6c0 5.6-4.2 9.2-9.1 9.2a8.9 8.9 0 0 1-1.4-17.7v5.3a3.8 3.8 0 1 0 2.9 3.7V11z" fill="#fff"/>`),
    instagram: svg(`<defs><linearGradient id="igG" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#FEDA75"/><stop offset=".35" stop-color="#FA7E1E"/><stop offset=".6" stop-color="#D62976"/><stop offset=".8" stop-color="#962FBF"/><stop offset="1" stop-color="#4F5BD5"/></linearGradient></defs>
      <rect x="2" y="2" width="44" height="44" rx="12" fill="url(#igG)"/><rect x="11" y="11" width="26" height="26" rx="8" fill="none" stroke="#fff" stroke-width="3"/><circle cx="24" cy="24" r="6.3" fill="none" stroke="#fff" stroke-width="3"/><circle cx="31.7" cy="16.3" r="1.9" fill="#fff"/>`),
    facebook: svg(`<rect x="2" y="2" width="44" height="44" rx="10" fill="#1877F2"/><path d="M26.5 46V29.5h5.3l.8-6.3h-6.1v-4c0-1.8.5-3 3.1-3h3.3v-5.6c-.6-.1-2.5-.3-4.7-.3-4.7 0-7.9 2.9-7.9 8.1v4.7h-5.3v6.3h5.3V46z" fill="#fff"/>`),
  };

  // Logo LB LAPTOP BENGKULU
  // Logo resmi LB (huruf L merah, B biru kehijauan)
  const LOGO_MARK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="385 366 545 418" width="100%" height="100%"><path d="M393 372H458V730H522L570 778H393Z" fill="#DE5F6E"/><path d="M590 374H778C845 374 888 422 888 482C888 515 875 542 852 560C897 585 922 627 922 668C922 730 872 778 800 778H590Z" fill="#289EB8"/><path d="M655 425H775C805 425 826 450 826 484C826 517 805 543 775 543H708L685 585H775C822 585 858 615 858 655C858 668 853 678 846 686H655Z" fill="#FFFFFF"/><path d="M585 686H846L816 712H585Z" fill="#FFFFFF"/><path d="M585 722H766L754 732H585Z" fill="#FFFFFF"/><path d="M585 732H592L634 778H585Z" fill="#FFFFFF"/><path d="M466 372H477V712H758L790 686H808L765 722H466Z" fill="#289EB8"/><path d="M661 443H672V688H661Z" fill="#DE5F6E"/><path d="M560 731H577L627 778H608Z" fill="#DE5F6E"/></svg>`;

  // Logo resmi transparan (PNG dari Aldi): lengkap dengan teks & monogram LB
  const LOGO_FULL = '<img class="logo-img" src="img/logo-full.png" alt="Laptop Bengkulu" draggable="false">';
  const LOGO_LB = '<img class="logo-img" src="img/logo-lb.png" alt="LB" draggable="false">';
  window.ICONS = { SPEC, SPEC_LIST, FEAT, BRAND, LOGO_MARK, LOGO_FULL, LOGO_LB };
})();
