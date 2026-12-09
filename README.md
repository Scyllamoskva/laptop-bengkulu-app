# Laptop Bengkulu App

Aplikasi Android (WebView) untuk usaha **Laptop Bengkulu & Jasa CCTV**.
WA 0853-6862-5619 • TikTok/IG `laptop.bengkulu` • FB Laptop Bengkulu

## Fitur (4 tab)
| Tab | Isi |
|---|---|
| **Poster** | Generator poster katalog 1 harga (1080x1440, ekspor PNG 2x/3x dengan html2canvas). Foto dari galeri/kamera, 1–9 baris spesifikasi dengan ikon, badge & teks garansi otomatis (1 Bulan / 3 Bulan / Non Garansi). |
| **Stok** | Database lokal laptop seken (localStorage, foto di IndexedDB). Tiap unit punya tombol **Buat Poster**, **Kirim Info WA**, Nota, Terjual, Duplikat, Hapus. Backup & pulihkan JSON. Berisi 20 unit awal dari poster contoh. |
| **CCTV** | Kalkulator RAB: sistem analog/IP, jumlah kamera indoor/outdoor, DVR/NVR otomatis, HDD, kabel, jasa per titik, transport, diskon. Daftar harga bisa diubah. Kirim ke WA, simpan gambar, atau jadikan nota. |
| **Nota** | Struk penjualan laptop/CCTV: item manual atau dari stok, diskon, DP/lunas, garansi. Kirim ke WA, simpan gambar, riwayat nota. Unit di nota otomatis ditandai terjual saat nota disimpan. |

Gambar tersimpan di **Pictures/LaptopBengkulu**, backup di **Download/LaptopBengkulu**.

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
