# Laptop Bengkulu App

Aplikasi Android (WebView) untuk usaha **Laptop Bengkulu & Jasa CCTV**.
WA 0853-6862-5619 • TikTok/IG `laptop.bengkulu` • FB Laptop Bengkulu

## Fitur (4 tab)
| Tab | Isi |
|---|---|
| **Poster** | **Mode A – Poster Satuan**: poster katalog 1 harga (1080x1440) dengan logo LB, badge & teks garansi dinamis (1 Bulan / 3 Bulan / Non Garansi), kapsul deskripsi, foto dari galeri/kamera, 7 baris spesifikasi berikon yang bisa diedit, banner harga merah. **Mode B – Katalog Grid**: 4–9 unit dari stok dalam 1 gambar. Ekspor PNG 2x/3x (html2canvas) langsung ke galeri `Pictures/LaptopBengkulu` atau kirim ke WA. |
| **Stok** | Stok laptop seken (localStorage, foto di IndexedDB): nama, spesifikasi, garansi, **harga modal** & **harga jual**, margin/laba per unit (internal, bisa disembunyikan). Tombol **Edit Harga / Spek**, **Jadikan Poster**, **Kirim Info ke WA**, Nota, Terjual, Duplikat, Hapus. **Impor Cepat** via tempel JSON atau foto (AI). |
| **CCTV** | **Database Produk**: merek, tipe, nama barang, harga modal (K.I.B), harga jual default (USER); impor JSON/foto pricelist. **Kalkulator RAB**: paket cepat dari database (kamera, DVR/NVR otomatis sesuai jumlah, HDD, kabel, konektor, PSU), harga jual per baris bisa diubah, jasa per titik, transport, diskon, ringkasan pemilik (total modal, total jual, laba). Kirim penawaran ke WA (tanpa harga modal), gambar RAB, jadikan nota. |
| **Nota** | Struk penjualan laptop/CCTV, item dari stok atau manual, lunas/DP, garansi, kirim WA, simpan gambar & **PDF** (bisa langsung dikirim ke WA), riwayat banyak transaksi dengan nomor unik `LB-YYMMDD-001`, `002`, dst. **Data & Pengaturan**: Export Backup / Restore Data (stok + foto, database CCTV, RAB, nota) dan API Key opsional untuk impor via foto. |

### Format impor JSON
Stok laptop:
```json
[{"nama":"Lenovo ThinkPad T14 Gen 3","kondisi":"(2ND)","garansi":"3 Bulan","harga_modal":7000000,"harga_jual":8500000,
  "specs":{"Prosesor":"Ryzen 7 PRO 6850U","RAM":"16GB","Penyimpanan":"SSD 256GB"}}]
```
Database CCTV (`kib`/`user` juga diterima):
```json
[{"merek":"Hikvision","tipe":"Kamera","nama_barang":"2MP Outdoor","harga_modal":210000,"harga_jual_default":285000,"satuan":"unit"}]
```

### Impor via foto (opsional)
Atur di **Pengaturan ⚙ → Impor via Foto (AI)**:

- **Gemini API Key** (utama, awalan `AQ.` atau `AIza`, dari https://aistudio.google.com/apikey). Dikirim ke `generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` dengan header `x-goog-api-key` (`gemini-flash-latest` → `gemini-3.8-flash` → `gemini-3.5-flash-lite` bila model tidak ada).
- **Groq API Key** (cadangan, awalan `gsk_`, dari https://console.groq.com/keys). Dipakai otomatis bila Gemini kosong atau gagal (429, 5xx, timeout, JSON tidak valid, dll.) lewat `api.groq.com/openai/v1/chat/completions` (`Authorization: Bearer`). **Model Vision Groq** bisa diganti di Pengaturan (default `qwen/qwen3.8-27b`).
- Foto yang gagal dibaca/dikompres di HP tidak dikirim ke provider mana pun.
- Hasil tampil sebagai pratinjau yang bisa diedit (label provider Gemini/Groq, kolom K.I.B & USER) sebelum disimpan.
- Kunci disimpan terpisah (`sec_*`), tidak pernah ikut Export Backup.

## Struktur
```
.github/workflows/build.yml        # build otomatis app-debug.apk
app/build.gradle.kts
app/src/main/AndroidManifest.xml
app/src/main/java/id/laptopbengkulu/app/MainActivity.kt   # WebView, upload foto, simpan/bagikan PNG
app/src/main/res/...                # ikon, tema, file_paths
app/src/main/assets/index.html     # tampilan aplikasi
app/src/main/assets/css/           # app.css, poster.css, fonts.css
app/src/main/assets/js/            # app, poster, tab-*, data (stok awal & harga CCTV), icons
app/src/main/assets/js/lib/html2canvas.min.js
app/src/main/assets/fonts/         # Oswald, Barlow, Barlow Condensed, Kaushan Script (SIL OFL)
build.gradle.kts, settings.gradle.kts, gradle.properties, gradlew
```

## Ambil APK
1. Buka tab **Actions** di GitHub → workflow **Build APK** → run terbaru.
2. Unduh artifact **app-debug** (berisi `app-debug.apk`), ekstrak, lalu instal di HP
   (izinkan "Instal dari sumber tidak dikenal").

Build lokal: `./gradlew assembleDebug` (butuh JDK 17 + Android SDK).

## Coba di browser
Buka `app/src/main/assets/index.html` lewat server lokal, misalnya
`python3 -m http.server -d app/src/main/assets 8000`, lalu buka `http://localhost:8000`.

## Keamanan, tema & penyimpanan (v1.1)
- **Login akun lokal (offline)**: saat pertama dibuka, buat akun (nama + kata sandi/PIN). Kata sandi disimpan sebagai hash PBKDF2-SHA256 + salt, bukan teks asli. Login berikutnya bisa pakai **sidik jari / wajah** (`BiometricPrompt`, bridge `AndroidBiometric`) atau kata sandi. Salah 5x → jeda bertahap. Kunci otomatis setelah 5 menit di latar belakang. Lupa sandi: reset via biometrik (jika aktif).
- **Pengaturan** (ikon ⚙ di header): ubah kata sandi, sakelar biometrik, Kunci/Logout, tema Terang/Gelap/Ikuti HP, info kapasitas penyimpanan, Export Backup/Restore, API Key.
- **Mode Gelap/Terang**: tombol matahari/bulan di header; warna status bar & navigation bar Android ikut berubah (`AndroidBridge.setSystemBars`). Poster, nota, dan RAB selalu berlatar terang.
- **IndexedDB**: semua data (`kv`) dan foto (`photos`) di IndexedDB HP; data lama dari localStorage dipindah otomatis saat pertama dibuka. Foto dikompres otomatis (JPEG 1280px / WebP untuk gambar transparan). Backup tidak menyertakan akun & API Key.

## Fitur toko (v1.1)
- Status unit **READY / TERJUAL (SOLD)** + stempel **SOLD OUT** di poster satuan & katalog grid. Nota lunas menawarkan ubah status unit jadi TERJUAL.
- **Pelacak garansi** di Riwayat Nota (1 bulan = 30 hari, 3 bulan = 90 hari, Non Garansi = tanpa garansi) dengan badge GARANSI AKTIF (Sisa X Hari) / GARANSI HABIS.
- **Ringkasan Keuangan** bulanan dari nota lunas: omzet, modal keluar, laba bersih, per divisi Laptop Seken dan CCTV & Jasa Instalasi.
- **Paket CCTV 1 klik**: 2 / 4 / 8 kamera.
- **Serial Number (SN)** di stok & item nota; tampil `SN: xxx` di nota gambar/PDF & WA.
