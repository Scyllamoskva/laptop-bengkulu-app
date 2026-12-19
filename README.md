# Laptop Bengkulu App

Aplikasi Android (WebView) untuk usaha **Laptop Bengkulu & Jasa CCTV**.
WA 0853-6862-5619 • TikTok/IG `laptop.bengkulu` • FB Laptop Bengkulu

## Fitur (5 tab: Poster, Stok, CCTV, Nota, Opsi)
| Tab | Isi |
|---|---|
| **Poster** | **Mode A – Poster Satuan**: poster katalog 1 harga (1080x1440) dengan logo LB, badge & teks garansi dinamis (1 Bulan / 3 Bulan / Non Garansi), kapsul deskripsi, foto dari galeri/kamera, 7 baris spesifikasi berikon yang bisa diedit, banner harga merah. **Mode B – Katalog Grid**: 4–9 unit dari stok dalam 1 gambar. Ekspor PNG 2x/3x (html2canvas) langsung ke galeri `Pictures/LaptopBengkulu` atau kirim ke WA. |
| **Stok** | Stok **laptop / printer / part** (IndexedDB; filter cepat per kategori, tampilan **Detail/List**): nama, spesifikasi, garansi, **harga modal** & **harga jual**, margin/laba per unit (internal, bisa disembunyikan). Tombol **Edit Harga / Spek**, **Jadikan Poster**, **Kirim Info ke WA**, Nota, Terjual, Duplikat, Hapus. **Impor Cepat** via tempel JSON atau foto (AI). |
| **CCTV** | **Database Produk**: merek, kode, tipe, nama barang, harga modal (K.I.B), harga jual default (USER); impor JSON/foto pricelist. **Kalkulator RAB**: paket cepat dari database (kamera, DVR/NVR otomatis sesuai jumlah, HDD, kabel, konektor, PSU), harga jual per baris bisa diubah, jasa per titik, transport, diskon, ringkasan pemilik (total modal, total jual, laba). Kirim penawaran ke WA (tanpa harga modal), gambar RAB, jadikan nota. |
| **Nota** | **Nota Jual** dan **Nota Servis**. Struk penjualan laptop/CCTV, item dari stok atau manual, lunas/DP, garansi, kirim WA, simpan gambar & **PDF** (bisa langsung dikirim ke WA), riwayat banyak transaksi dengan nomor unik `LB-YYMMDD-HP-001`, `002`, dst. (kode per perangkat). |
| **Opsi** | Sinkron HP ⇄ PC, Export Backup / Restore, API Key (impor foto), akun & biometrik, tema, **Kosongkan Semua Data Toko**. |

### Format impor JSON
Boleh array biasa atau objek pembungkus (`{"items":[...]}`, `data`, `produk`, `stok`), pagar ```` ```json ```` dari AI lain otomatis dibuang. Hasil tempel masuk ke pratinjau yang sama dengan impor foto (tanda DUPLIKAT, gabung per merek|tipe / merek|kode).
Alias diterima: `kategori/jenis`, `qty/stok/jumlah`, `modal/harga_modal/hargaModal/modal_kib`, `jual/harga_jual/hargaJual/harga_user`.

Stok laptop (tanpa `kategori` = laptop):
```json
[{"nama":"Lenovo ThinkPad T14 Gen 3","kondisi":"(2ND)","garansi":"3 Bulan","harga_modal":7000000,"harga_jual":8500000,
  "specs":{"Prosesor":"Ryzen 7 PRO 6850U","RAM":"16GB","Penyimpanan":"SSD 256GB"}}]
```
Printer / part:
```json
[{"kategori":"printer","nama":"Canon G2010","qty":2,"harga_modal":1500000,"harga_jual":1850000},
 {"kategori":"part","nama":"SSD 256GB","qty":5,"sn":"","harga_modal":270000,"harga_jual":350000}]
```
Database CCTV (`kib`/`user`/`modal_kib`/`harga_user` juga diterima; kolom `tipe` berisi kode produk dibaca sebagai `kode`):
```json
[{"merek":"Hikvision","tipe":"Kamera","nama_barang":"2MP Outdoor","harga_modal":210000,"harga_jual_default":285000,"satuan":"unit"}]
```

### Impor via foto (opsional)
Atur di **tab Opsi → Impor via Foto (AI)**:

- **Gemini API Key** (utama, awalan `AQ.` atau `AIza`, dari https://aistudio.google.com/apikey). Dikirim ke `generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` dengan header `x-goog-api-key` (`gemini-flash-latest` → `gemini-3.8-flash` → `gemini-3.5-flash-lite` bila model tidak ada).
- **Groq API Key** (cadangan, awalan `gsk_`, dari https://console.groq.com/keys). Dipakai otomatis bila Gemini kosong atau gagal (429, 5xx, timeout, JSON tidak valid, dll.) lewat `api.groq.com/openai/v1/chat/completions` (`Authorization: Bearer`). **Model Vision Groq** bisa diganti di Opsi (default `qwen/qwen3.8-27b`).
- Foto yang gagal dibaca/dikompres di HP tidak dikirim ke provider mana pun.
- Hasil tampil sebagai pratinjau yang bisa diedit (label provider Gemini/Groq, kolom Kode, K.I.B & USER) sebelum disimpan. Judul & tombol simpan tetap di tempat, hanya daftar baris yang di-scroll.
- **Foto stok**: harga yang terbaca masuk ke **harga modal**, harga jual dibiarkan kosong.
- **Foto pricelist CCTV**: produk digabung berdasarkan kunci `MEREK|KODE` (huruf besar, spasi dirapikan, tanda `-` tetap). Baris berkunci sama ditandai **DUPLIKAT** (dipakai baris terakhir yang dicentang); filter **Cuma yang perlu dicek** = USER kosong atau DUPLIKAT. Kolom kosong tidak menimpa nilai lama. Batas waktu Gemini 60 detik untuk tabel padat; tabel panjang sebaiknya difoto per 25–30 baris.
- Kunci disimpan terpisah (`sec_*`), tidak pernah ikut Export Backup.

## Struktur (satu kode untuk APK & web)
```
web/                               # SATU-SATUNYA sumber kode tampilan (HTML/CSS/JS), dipakai APK & versi web
web/index.html, css/, js/, img/, fonts/
web/js/sync.js                     # paket update WhatsApp (.lbupdate.json) + layar Tinjau Update
web/version.json                   # SATU sumber versi: label di tab Opsi + versionName/versionCode APK (naikkan tiap PR)
web/manifest.webmanifest, web/sw.js  # PWA (hanya versi web)
app/build.gradle.kts               # tugas syncWebAssets: salin web/ → app/src/main/assets/ otomatis sebelum build
app/src/main/java/id/laptopbengkulu/app/MainActivity.kt   # WebView, bridge simpan/bagikan, biometrik
app/src/main/res/...                # ikon adaptif, tema, file_paths
.github/workflows/build.yml        # build otomatis app-debug.apk
wrangler.jsonc, worker/            # Cloudflare: Katalog Online (/k) + aplikasi web di alamat rahasia
```
`app/src/main/assets/` tidak lagi disimpan di git (dibuat otomatis saat build). Ubah kode hanya di `web/`.

## Ambil APK
1. Buka tab **Actions** di GitHub → workflow **Build APK** → run terbaru.
2. Unduh artifact **app-debug** (berisi `app-debug.apk`), ekstrak, lalu instal di HP
   (izinkan "Instal dari sumber tidak dikenal").

Build lokal: `./gradlew assembleDebug` (butuh JDK 17 + Android SDK).

## Versi web / desktop (PWA)
- Lokal: `python3 -m http.server -d web 8000`, lalu buka `http://localhost:8000`.
- Online: Cloudflare Workers men-deploy otomatis dari `main`. Alamat utama membuka **Katalog Online** (`/k`); aplikasi web hanya di alamat rahasia `/app-<kode>/` yang tampil di Opsi → Katalog Online setelah katalog diterbitkan. GitHub Pages tidak dipakai lagi. Statistik pengunjung katalog (anonim: kunjungan, asal, unit dilihat, klik WA, kata dicari) disimpan di Durable Object `Statistik` dan dibaca dari Opsi → Katalog Online → Statistik Pengunjung. Tiap unit dapat label **Cocok buat** (dihitung aplikasi dari spek), ulasan unit ditulis AI sebagai draf dan baru tampil setelah disetujui di Opsi → Katalog Online → Ulasan Unit, dan pengunjung bisa pakai **Bantu pilihin** (kebutuhan + budget → unit yang pas + pesan WA; link langsung `/k#bantu`). Unit yang sering dibuka di katalog tapi belum ada yang klik WA (≥ 5x dalam 14 hari) diberi tanda **👀 Sepi chat** di Stok. Tombol **Link Pilihan** (Stok, atau Opsi → Katalog Online → Link Siap Kirim) bikin link katalog yang langsung kesaring: `/k?butuh=sekolah&budget=3-5&maks=5&merk=Lenovo&cari=i5`. Statistik juga nampilin **dicari pembeli vs stok** (yang sering dicari tapi stok ready-nya kosong atau tipis).
- Layar lebar (≥ 900px): menu samping + tata letak 2 kolom (pratinjau di kanan). Ukuran gambar ekspor (poster 1080×1440, nota, RAB) tetap sama.
- Folder `web/` bisa di-host di mana saja (Cloudflare Workers/Pages static assets, server statis lain) tanpa build step.
- Bisa di-*install* sebagai aplikasi (PWA). Service worker **network-first** untuk file statis (online selalu dapat versi terbaru, offline pakai cache); permintaan ke Gemini/Groq tidak pernah di-cache.
- Fitur khusus Android dideteksi otomatis; di browser: login kata sandi/PIN, simpan file = unduhan biasa.

## Keamanan, tema & penyimpanan (v1.1)
- **Login akun lokal (offline)**: saat pertama dibuka, buat akun (nama + kata sandi/PIN). Kata sandi disimpan sebagai hash PBKDF2-SHA256 + salt, bukan teks asli. Login berikutnya bisa pakai **sidik jari / wajah** (`BiometricPrompt`, bridge `AndroidBiometric`) atau kata sandi. Salah 5x → jeda bertahap. Kunci otomatis setelah 5 menit di latar belakang. Lupa sandi: reset via biometrik (jika aktif).
- **Opsi** (tab ke-5; sebelumnya ikon ⚙ di header): ubah kata sandi, sakelar biometrik, Kunci/Logout, tema Terang/Gelap/Ikuti HP, info kapasitas penyimpanan, Export Backup/Restore, API Key.
- **Mode Gelap/Terang**: tombol matahari/bulan di header; warna status bar & navigation bar Android ikut berubah (`AndroidBridge.setSystemBars`). Poster, nota, dan RAB selalu berlatar terang.
- **IndexedDB** (`laptop-bengkulu` v3): `kv` (data toko & pengaturan), `laptops` (1 record per unit), `laptop_photos` (foto WebP, key = hash isi foto). Hapus unit = *soft delete* (`deletedAt`); foto hanya dihapus bila tidak dipakai unit aktif, draf poster, atau paket yang sedang ditinjau. Opsi menampilkan perkiraan kapasitas.
- **Backup** (v4) berisi data toko + stok + foto; tidak menyertakan akun login, API Key/model Groq (`sec_`), dan status perangkat/sinkron (`dev_`). Backup versi lama tetap bisa di-restore.

## Fitur toko (v1.1)
- Status unit **READY / TERJUAL (SOLD)** + stempel **SOLD OUT** di poster satuan & katalog grid. Nota lunas menawarkan ubah status unit jadi TERJUAL.
- **Pelacak garansi** di Riwayat Nota (1 bulan = 30 hari, 3 bulan = 90 hari, Non Garansi = tanpa garansi) dengan badge GARANSI AKTIF (Sisa X Hari) / GARANSI HABIS.
- **Ringkasan Keuangan** bulanan dari nota lunas: omzet, modal keluar, laba bersih, per divisi Laptop Seken dan CCTV & Jasa Instalasi. Pengeluaran kecil toko (bensin antar, iklan, pulsa) dicatat di kartu ini dan mengurangi laba bersih & rekap 7 hari.
- **Garansi Pembeli Mau Habis** di tab Nota: garansi yang habis dalam 7 hari, dengan tombol WA buat nawarin cek unit.
- **Tukar Tambah** di form nota: isi laptop lama pembeli, aplikasi nyari unit mirip di stok (termasuk yang udah laku) dan ngasih taksiran harga jual − 20% (persen bisa diubah). Harga yang disepakati jadi baris "Tukar Tambah" di nota (ngurangin yang dibayar, bukan diskon, jadi laba tetap), dan laptop lamanya bisa langsung masuk Stok dengan modal = harga tukar.
- **Tarik ke bawah buat nutup**: semua lembar di aplikasi dan detail unit di katalog online bisa ditutup dengan tarik ke bawah (dari judul, atau dari isi kalau lagi di paling atas).
- **Tema gelap katalog**: otomatis gelap kalau HP pembeli pakai mode gelap; pembeli bisa ganti sendiri lewat tombol 🌙/☀️ di pojok atas (pilihannya diingat).
- **Foto nyatu sama tema gelap**: foto yang latarnya udah dihapus ikut dikirim versi transparannya, jadi di katalog mode gelap gak ada kotak putih lagi (sama kayak di aplikasi). Foto biasa tetap berlatar putih. Pratinjau link di WA/FB tetap pakai foto berlatar putih.
- **Bandingin 2 unit (katalog online)**: di detail unit ada tombol ⚖️ Bandingin; spek dua unit tampil sebelahan (baris yang beda ditebalkan), unit kanan bisa diganti, dan tombol WA nanya dua-duanya sekaligus.
- **Tawarin stok ke pembeli lama** (Nota → Konsumen): tiap konsumen nampilin barang yang terakhir dibeli; tombol 🏷️ Tawarin stok milih maks 3 laptop ready yang mirip (prosesor, RAM, harga), bikin pesan WA yang bisa diubah, dan nyatet kapan terakhir ditawarin biar gak kebanyakan.
- **Baru masuk (katalog online)**: unit yang masuk ≤ 5 hari dapet label BARU, dan urutan bisa diganti ke **Terbaru masuk** (dari Tanggal Masuk di stok).
- **Testimoni di katalog**: dari Poster → Testimoni tekan 🌐 Tampilkan di katalog; tampil di bagian *Kata pembeli* (nama depan + kota aja, maks 12 terbaru). Kelola/hapus di Opsi → Katalog Online → ⭐ Testimoni di Katalog.
- **Unit favorit ❤ (katalog online)**: pengunjung bisa nyimpen unit (disimpan di HP mereka) lalu buka lagi lewat chip ❤️ Disimpan. Statistik Pengunjung nampilin unit paling sering disimpan.
- **Hasil cek unit**: di form edit laptop ada ✅ Hasil Cek Unit (baterai, layar, keyboard, touchpad, port, kamera, speaker, WiFi, charger: Normal / Ada catatan, plus kesehatan baterai % dan catatan). Tampil di detail unit katalog sebagai *Hasil cek toko* dan ikut di Bandingin 2 unit.
- **Ambil dari kontak HP**: tombol 📇 Kontak di samping kolom No. WA (Nota, RAB CCTV, Catat yang nanya, penjual di form stok) ngisi nama & nomor dari aplikasi Kontak. Di APK tanpa izin baca kontak (cuma nomor yang dipilih yang kebaca); di versi web cuma muncul di Chrome Android.
- **Tanda tangan di nota**: tombol ✍️ di bawah pratinjau nota. Gambar tanda tangan pakai jari, atau pakai foto tanda tangan di kertas (latar dibuang otomatis). Disimpan sekali (lb_ttd, ikut backup) dan muncul di kolom Hormat Kami di gambar & PDF nota.
- **Poster hasil servis** (1.33.0, bawaan mode 🛠️ Servis → ✅ Hasil Servis): poster testimoni 1080x1620; sejak 1.33.1 kepalanya sama dengan poster laptop (headerHTML: TESTIMONI / SERVICE LAPTOP, titik, pesawat, badge oranye HASIL NYATA). Isi jenis perbaikan, nama unit, keluhan (opsional). Dua versi: 🔁 Sebelum & Sesudah (2 foto wajib + lingkaran detail opsional) atau 📷 Satu Foto (foto unit wajib). Ulasan pelanggan harus kata-kata asli; kosong = bagian testimoni gak tampil. Ada 5 keunggulan tetap dan kotak Melayani (6 layanan teratas, tanpa harga). Foto di LaptopPhotos servis-sebelum/sesudah/zoom-*/unit/avatar.
- **Poster jasa servis** (📋 Daftar Harga): menu Poster → 🛠️ Servis. Tulis sendiri layanan & harganya (maks 10 baris, harga kosong gak ditampilkan), judul, tulisan pita, catatan bawah, plus gambar hiasan di samping daftar (bawaan img/servis-hiasan.webp dari Aldi, bisa diganti atau dihapus). Tersimpan di lb_poster_servis.
- **Tanda tangan pembeli** (1.37.0): tombol ✍️ Minta tanda tangan pembeli (servis: pelanggan) di bawah pratinjau nota. Pembeli tanda tangan pakai jari di HP toko, hasilnya masuk kolom Pembeli/Pelanggan di nota (gambar & PDF) dan ikut tersimpan di riwayat nota itu. Nota yang dibuka sebagai salinan mulai tanpa tanda tangan. Tidak pernah ikut ke katalog atau link status.
- **Bahasa Inggris** (1.38.0): Opsi → Tampilan → Bahasa aplikasi (per HP) bikin menu, tombol & pesan aplikasi pakai bahasa Inggris (kamus di `web/js/i18n-en.js`, mesin di `web/js/i18n.js`; poster & teks yang diketik tetap apa adanya). Nota punya pilihan bahasa sendiri per nota (gambar, PDF, teks WA, link status). Katalog online & halaman status servis bisa dibuka `?lang=en` atau tombol EN/ID.
- **Posting ke medsos** (1.40.0): tab Poster → 📲 Posting ke IG / TikTok / FB. Pilih tujuan (Instagram Feed 4:5, Instagram Story/Reels 9:16, TikTok 9:16, Facebook 4:5, Status WA 9:16, atau aplikasi lain): poster dibuat dengan ukuran itu, caption + hashtag disalin ke papan klip, lalu aplikasinya langsung kebuka (`AndroidBridge.shareTo`, paket di `MainActivity.medsosPkgs`). Aplikasi yang gak ada di HP ditandai dan jatuh ke menu Bagikan. Tombol posting tetap ditekan sendiri. Video Poster juga bisa dikirim ke WA, TikTok, Instagram, Facebook atau lainnya setelah jadi.
- **Form jual laptop** (1.38.0): halaman `/jual` di alamat katalog (tombol "Mau jual laptop kamu?" di bagian atas katalog sejak 1.39.0, ID/EN). Orang isi data laptopnya, datanya masuk lewat `POST /api/katalog/jual` (anti-spam: isian jebakan, minimal 3 detik ngisi, 5 kali/jam per IP, maks 300 antrean, hapus otomatis 60 hari), lalu dia diarahkan kirim foto lewat WA dengan kode penawaran. Di aplikasi: Opsi → Katalog Online → 📥 Penawaran Jual Laptop (juga banner di tab Stok) narik penawaran (tiap 10 menit pas aplikasi dibuka), nyimpen di HP (`lb_tawaran`, ikut backup), lalu ngehapus dari server. Status Baru/Ditawar/Dibeli/Batal, Chat WA (bahasa ngikut bahasa form), Masukin ke Stok ngisi form stok dengan sumber konsumen. Worker perlu di-deploy ulang.
- **Kalimat keunggulan AI** (1.39.0): kalau kotak "Deskripsi Keunggulan" di Poster dikosongkan dan ada API Key, AI diam-diam bikin 3 kalimat soal ciri khas tipe laptopnya (bodi, bobot, keyboard, layar, kelas, cocok buat apa), bukan cuma RAM/SSD (`web/js/tagline-ai.js`, disimpan per tipe di `lb_tagline_ai`, ikut backup). Tombol "✨ Kalimat lain" ganti kalimat; hal yang gak boleh dikarang (baterai, harga, garansi, kondisi, game) disaring. Tanpa API Key tetap pakai kalimat otomatis lama.
- **Jenis huruf** (1.39.0): Opsi → Tampilan → Jenis huruf aplikasi: Barlow (bawaan), Condensed, Oswald, atau Bawaan HP (`lb_jenis_huruf`). Poster, nota, RAB & gambar yang dikirim tetap pakai hurufnya sendiri. Katalog, form jual & status servis sekarang pakai font poster (Oswald + Barlow Condensed) dan logo yang sama. Bisa juga pasang font sendiri dari file .ttf/.otf/.woff di HP (`dev_font_sendiri`, disimpan di perangkat itu saja, gak ikut backup).
- **Masukan 7 poin** (1.36.0): kotak Foto Laptop jadi preview besar dengan 4 tombol kecil sebaris (kotak kosong bisa diketuk buat pilih foto), mode poster jadi 6 ikon sebaris dengan nama mode di petunjuk, tombol Modal Tampil di CCTV jadi ikon di samping pilihan RAB/Database, cap toko (logo LB bergaya bekas stempel tinta warna logo (biru dan pink), miring & bertekstur) di kolom Hormat Kami nota, bisa dimatikan lewat centang Cap toko, pilihan AI yang dipakai duluan (Gemini atau Groq) di Opsi, dan Opsi cuma buka satu bagian sekaligus.
- **Tampilan dirapiin** (1.35.1): ikon di tombol (mis. Link status) gak lagi melebar dan dorong teksnya ke kanan, tombol VOID jadi garis tipis merah, nota VOID cuma tombol Buka ukuran biasa, kolom cari yang di luar form dapat gaya kotak isian, 6 mode poster jadi 3 kolom x 2 baris di HP, pilihan bulan & tahun Ringkasan Keuangan turun ke bawah judul di HP.
- **Paket CCTV WiFi** (1.35.0): Paket Instalasi 1 Klik punya jalur ketiga, WiFi. Pilih posisi Indoor/Outdoor, lalu paket diisi kamera WiFi (merek utama dulu, lalu yang termurah), memory card per kamera (utamakan 64GB, merek kamera dulu) dan bracket kalau kameranya Ezviz. Gak pakai DVR, HDD, PSU, atau kabel. Kamera 4G/Solar gak dipilih otomatis. Mode jasa pasang aja tetap ngitung memory card. Baris ⚠️ kamera yang diganti produk dari database tetap dihitung sebagai titik.
- **Status servis mundur** (1.34.2): kalau status servis diubah mundur (mis. DIAMBIL → SELESAI → PROSES), `tglDiambil`/`tglSelesai` dan `lunasAt` yang udah gak berlaku ikut dihapus, jadi halaman `/s/` dan garansi gak nampilin tanggal lama. Servis langsung DIAMBIL tanpa lewat SELESAI tetap dapet tanggal selesai. Servis VOID yang dibuka lagi dari pencarian = servis baru dengan kode cek status baru.
- **Riwayat rapi di HP** (1.34.1): di Riwayat Nota & Servis info nota selebar kartu dan tombolnya (Kabari WA, Link status, Buka, VOID) di bawahnya, 2 per baris. Kalau jumlahnya ganjil tombol pertama selebar baris, jadi Buka + VOID selalu sepasang. Kartu Tagihan sama sheet Link Status ikut begitu.
- **Cek status servis buat pelanggan** (1.34.0): tiap servis punya kode acak 10 huruf (`cekKode`). Riwayat servis → 🔗 Link status kirim link `/s/<kode>` ke WA pelanggan. Halaman nampilin unit, keluhan, pengerjaan, tahap (Diterima → Dikerjakan → Selesai → Diambil), tanggal, biaya & sisa. Nama dan nomor pelanggan gak dikirim ke server. Daftar servis aktif (plus yang diambil ≤ 14 hari) dikirim ke `POST /api/katalog/servis` tiap servis disimpan, butuh Katalog Online udah terbit.
- **Tagihan belum lunas** (1.34.0, tab Nota): nota jual DP / belum lunas dan servis yang udah diambil tapi belum lunas, total sisa, tombol Ingetin (WA sopan) dan ✓ Lunas (dicatat `NOTA_LUNAS` / `SERVIS_UPDATE` buat sinkron).
- **Laptop paling laku** (1.34.0, tab Nota): dari laptop terjual per merek & kisaran harga jual, jumlah dan rata-rata hari dari masuk stok sampai laku, plus 3 unit paling cepat laku. Periode 3/6/12 bulan atau semua; laku di toko bos bisa ikut dihitung.
- **Label QR ke katalog** (1.34.0): Label Harga QR bisa milih QR membuka halaman unit di katalog (`/u/<id>`) atau chat WhatsApp.
- **Contoh DP di katalog** (1.34.0): Opsi → Katalog Online → DP minimal (%). Halaman unit ready nampilin "Bisa DP mulai Rp X, sisanya Rp Y" (DP dibulatkan ke atas per Rp 10.000). Kosong = gak tampil.
- **Paket CCTV 1 klik**: 2 / 4 / 8 kamera.
- **Serial Number (SN)** di stok & item nota; tampil `SN: xxx` di nota gambar/PDF & WA.
- **Nomor nota** `LB-YYMMDD-<KODE>-001` (KODE = kode perangkat, mis. HP / PC) agar nota dari dua perangkat tidak bentrok. Riwayat nota hanya bertambah; pembatalan = **VOID** (+ alasan), tidak dihapus. Rekap keuangan hanya menghitung nota aktif & lunas.

## Sinkron HP ⇄ PC lewat WhatsApp (v1.2)
Tanpa server/cloud. Opsi → **Sinkron HP ⇄ PC lewat WhatsApp**:
1. Beri nama & kode tiap perangkat (mis. `HP-Pemilik`/`HP`, `PC-Toko`/`PC`).
2. **Kirim Update** → file `*.lbupdate.json` berisi perubahan sejak paket terakhir (atau **Paket Penuh**), foto WebP yang baru/berubah saja, dan checksum SHA-256. Bagikan ke WhatsApp atau simpan ke Download. **Sertakan Harga Modal** default mati; selama mati, harga modal, harga terendah, sumber barang, harga toko bos, dan potongan dari bos tidak ikut paket.
3. Di perangkat lain: **Impor Paket Update** → layar **Tinjau Update** (pengirim, waktu, jenis perubahan, nilai lama → baru). Peringatan bila nomor paket melompat/paket ganda. Nilai yang **BENTROK** dipilih: *Pakai Paket Masuk* atau *Pertahankan Lokal*.
4. Riwayat paket masuk/keluar tampil di kartu yang sama.

Jenis perubahan: `TAMBAH`, `UBAH_HARGA`, `UBAH_STATUS` (status & qty), `UBAH_SPEK`, `HAPUS`, `NOTA_BARU`, `NOTA_VOID`, `SERVIS_BARU`, `SERVIS_UPDATE`. Paket tidak pernah berisi API Key, model Groq, atau akun login.

## v1.3
- **5 tab bawah**: Poster, Stok, CCTV, Nota, Opsi (menu samping desktop sama).
- **Kategori stok** laptop / printer / part. Printer & part punya **Qty**, SN opsional, modal & harga jual; part tanpa foto. Jadikan Poster hanya untuk laptop. `kategori` & `qty` ikut paket `.lbupdate.json`. Data lama otomatis dianggap laptop.
- **Tampilan Detail / List** dan tombol mata **Sembunyikan Modal** (Stok & CCTV): pilihan lokal per perangkat (`dev_`), tidak ikut paket/backup.
- **Nota Servis** (`SV-YYMMDD-<KODE>-NNN`): perangkat, keluhan, tindakan, part terpakai, biaya jasa, status kerja ANTRI/PROSES/SELESAI/DIAMBIL, status bayar BELUM/DP/LUNAS, garansi servis 0/7/30 hari (dihitung dari tanggal diambil). Satu record diperbarui (`SERVIS_UPDATE`), tidak pernah dihapus. Rekap bulanan punya kelompok **Servis** terpisah; hanya transaksi LUNAS yang dihitung.
- Nota lunas berisi printer/part **menawarkan** pengurangan qty (tidak otomatis), dengan peringatan bila qty ≤ 0.
- **Paket sinkron**: *Kirim Update* hanya menyiapkan draf. Nomor paket, kursor & Riwayat Paket baru berubah setelah **Bagikan** atau **Unduh**; Tutup = batal. **Kirim Ulang Paket Terakhir** memakai packetId & nomor yang sama. Tinjau Update & Riwayat Paket menampilkan hitungan diterapkan / dilewati / konflik / gagal.
- **Database kosong**: instalasi baru tidak berisi contoh stok/CCTV/nota (tab Poster tetap menampilkan contoh di layar). Update APK/PWA tidak menghapus data IndexedDB yang ada.
- **Kosongkan Semua Data Toko** (Opsi, konfirmasi 2 langkah + ketik `KOSONGKAN`): menghapus stok, foto, CCTV, RAB, nota/servis & riwayat paket; akun login, API Key, tema, serta nama/kode perangkat tetap.
