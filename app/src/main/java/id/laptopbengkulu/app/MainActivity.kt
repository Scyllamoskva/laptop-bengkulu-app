package id.laptopbengkulu.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.ContentUris
import android.content.ContentValues
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.media.MediaScannerConnection
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.ContactsContract
import android.provider.MediaStore
import android.speech.RecognizerIntent
import android.util.Base64
import android.view.Gravity
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var statusScrim: View
    private lateinit var navScrim: View
    private lateinit var insetsController: WindowInsetsControllerCompat
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var cameraUri: Uri? = null

    /** Waktu tombol Kembali terakhir ditekan (keluar aplikasi = tekan 2x dalam 2 detik). */
    private var lastBackAt = 0L

    /** true bila Activity sedang RESUMED & jendela fokus (dipakai untuk memunculkan biometrik otomatis). */
    @Volatile
    private var foreground = false

    /** Isi file paket update yang dibuka dari WhatsApp / file manager, menunggu diambil halaman. */
    @Volatile private var openedFile: String? = null
    /** pintasan ikon aplikasi yang belum diambil halaman: nota / poster / stok */
    @Volatile private var pendingShortcut: String? = null

    /** Ambil foto dari galeri HP */
    private val pickImage =
        registerForActivityResult(ActivityResultContracts.GetContent()) { uri: Uri? ->
            deliverFile(uri)
        }

    /** Pilih file selain gambar (backup JSON) */
    private val pickAnyFile =
        registerForActivityResult(ActivityResultContracts.GetContent()) { uri: Uri? ->
            deliverFile(uri)
        }

    /** Ambil foto langsung dari kamera HP */
    private val takePicture =
        registerForActivityResult(ActivityResultContracts.TakePicture()) { ok: Boolean ->
            deliverFile(if (ok) cameraUri else null)
        }

    /** Cari dengan suara: layar pengenal suara bawaan Android (Google), hasil dikirim ke window.__lbVoice */
    private var voiceReqId: String? = null
    private val voiceLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
            val id = voiceReqId ?: return@registerForActivityResult
            voiceReqId = null
            val text = res.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull().orEmpty()
            sendVoice(id, text, if (res.resultCode == android.app.Activity.RESULT_OK && text.isNotBlank()) "" else "batal")
        }

    private fun sendVoice(id: String, text: String, err: String) {
        val js = "window.__lbVoice && window.__lbVoice(${JSONObject.quote(id)}, ${JSONObject.quote(text)}, ${JSONObject.quote(err)})"
        runOnUiThread { webView.evaluateJavascript(js, null) }
    }

    /**
     * Pilih kontak pelanggan: layar Kontak bawaan Android, tanpa izin baca kontak
     * (aplikasi cuma dapat akses sementara ke satu nomor yang dipilih). Hasil ke window.__lbKontak.
     */
    private var kontakReqId: String? = null
    private val kontakLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
            val id = kontakReqId ?: return@registerForActivityResult
            kontakReqId = null
            val uri = res.data?.data
            if (res.resultCode != android.app.Activity.RESULT_OK || uri == null) {
                sendKontak(id, "", "", "batal")
                return@registerForActivityResult
            }
            var nama = ""
            var nomor = ""
            try {
                contentResolver.query(
                    uri,
                    arrayOf(ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME, ContactsContract.CommonDataKinds.Phone.NUMBER),
                    null, null, null
                )?.use { c ->
                    if (c.moveToFirst()) {
                        nama = c.getString(0) ?: ""
                        nomor = c.getString(1) ?: ""
                    }
                }
            } catch (_: Exception) {
            }
            sendKontak(id, nama, nomor, if (nama.isBlank() && nomor.isBlank()) "Kontak tidak terbaca" else "")
        }

    private fun sendKontak(id: String, nama: String, nomor: String, err: String) {
        val js = "window.__lbKontak && window.__lbKontak(${JSONObject.quote(id)}, ${JSONObject.quote(nama)}, ${JSONObject.quote(nomor)}, ${JSONObject.quote(err)})"
        runOnUiThread { if (::webView.isInitialized) webView.evaluateJavascript(js, null) }
    }

    /** Izin penyimpanan khusus Android 8/9 */
    private val requestStoragePermission =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            toast(
                if (granted) "Izin diberikan. Tekan tombol simpan sekali lagi."
                else "Izin penyimpanan ditolak, gambar tidak bisa disimpan."
            )
        }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Asset dilayani dari https://appassets.androidplatform.net/assets/...
        // agar localStorage, IndexedDB, dan font berjalan normal.
        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView = WebView(this)

        // Android 15+ (targetSdk 35) memaksa tampilan edge-to-edge: konten tergambar di bawah
        // status bar & navigation bar. WebView diberi jarak sesuai tinggi system bar (dan keyboard),
        // sementara dua panel warna (statusScrim & navScrim) mengisi area di belakang system bar.
        // Warnanya diatur dari JavaScript (AndroidBridge.setSystemBars) mengikuti Mode Terang/Gelap.
        val navy = ContextCompat.getColor(this, R.color.navy)
        statusScrim = View(this).apply { setBackgroundColor(navy) }
        navScrim = View(this).apply { setBackgroundColor(Color.WHITE) }
        val root = FrameLayout(this).apply {
            setBackgroundColor(navy)
            addView(statusScrim, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, 0, Gravity.TOP))
            addView(navScrim, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, 0, Gravity.BOTTOM))
            addView(
                webView,
                FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT,
                    FrameLayout.LayoutParams.MATCH_PARENT
                )
            )
        }
        setContentView(root)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        insetsController = WindowInsetsControllerCompat(window, root).apply {
            isAppearanceLightStatusBars = false      // ikon status bar putih di atas header biru
            isAppearanceLightNavigationBars = true   // ikon navigasi gelap di atas navigasi bawah putih
        }
        ViewCompat.setOnApplyWindowInsetsListener(root) { _, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            val bottom = maxOf(bars.bottom, ime.bottom)
            (webView.layoutParams as FrameLayout.LayoutParams).apply {
                setMargins(bars.left, bars.top, bars.right, bottom)
                webView.layoutParams = this
            }
            (statusScrim.layoutParams as FrameLayout.LayoutParams).apply {
                height = bars.top; statusScrim.layoutParams = this
            }
            (navScrim.layoutParams as FrameLayout.LayoutParams).apply {
                height = bottom; navScrim.layoutParams = this
            }
            WindowInsetsCompat.CONSUMED
        }

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = false
            allowContentAccess = true
            loadWithOverviewMode = true
            useWideViewPort = true
            mediaPlaybackRequiresUserGesture = false
            cacheMode = WebSettings.LOAD_DEFAULT
            textZoom = 100
        }

        webView.addJavascriptInterface(AndroidBridge(), "AndroidBridge")
        webView.addJavascriptInterface(BiometricBridge(), "AndroidBiometric")

        webView.webViewClient = object : WebViewClientCompat() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest
            ): WebResourceResponse? = assetLoader.shouldInterceptRequest(request.url)

            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest
            ): Boolean {
                val url = request.url
                if (url.host == APP_HOST) return false
                openExternal(url.toString())
                return true
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                view: WebView,
                callback: ValueCallback<Array<Uri>>,
                params: FileChooserParams
            ): Boolean {
                filePathCallback?.onReceiveValue(null)
                filePathCallback = callback
                val accept = params.acceptTypes.joinToString(",").trim()
                if (accept.isEmpty() || accept.contains("image")) {
                    showImageSourceDialog()
                } else {
                    // contoh: file backup .json saat "Pulihkan"
                    pickAnyFile.launch("*/*")
                }
                return true
            }
        }

        // Tautan unduhan data:image/png;base64 (cadangan jika JS bridge tidak dipakai)
        webView.setDownloadListener { url, _, _, mimeType, _ ->
            if (url.startsWith("data:")) {
                val base64 = url.substringAfter("base64,", "")
                val ext = if (mimeType.contains("jpeg")) "jpg" else "png"
                val msg = saveBase64Image(base64, "LaptopBengkulu_${System.currentTimeMillis()}.$ext")
                toast(msg)
            } else {
                openExternal(url)
            }
        }

        // Tombol Kembali: halaman HTML menutup modal/pratinjau/dialog yang terbuka (handled = true).
        // Tidak ada modal -> TIDAK menelusuri riwayat tab (tanpa webView.goBack());
        // keluar hanya bila ditekan 2x dalam 2 detik.
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript(
                    "(function(){try{return (window.handleAndroidBack && window.handleAndroidBack()) ? '1' : '0'}catch(e){return '0'}})()"
                ) { result ->
                    if (result?.contains("1") == true) return@evaluateJavascript
                    val now = System.currentTimeMillis()
                    if (now - lastBackAt < 2000) {
                        finish()
                    } else {
                        lastBackAt = now
                        Toast.makeText(this@MainActivity, "Tekan kembali sekali lagi untuk keluar", Toast.LENGTH_SHORT).show()
                    }
                }
            }
        })

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
        } else {
            webView.loadUrl("https://$APP_HOST/assets/index.html")
            handleOpenFile(intent)
        }
        handleShortcut(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleOpenFile(intent)
        handleShortcut(intent)
    }

    /** Tekan lama ikon aplikasi → Nota Baru / Poster Baru / Scan Stok (res/xml/shortcuts.xml). */
    private fun handleShortcut(intent: Intent?) {
        if (intent?.action != ACTION_PINTASAN) return
        val ke = intent.getStringExtra("ke") ?: return
        if (ke !in setOf("nota", "poster", "stok")) return
        setIntent(Intent(Intent.ACTION_MAIN))
        pendingShortcut = ke
        if (::webView.isInitialized) webView.evaluateJavascript("window.__lbPintasan && window.__lbPintasan()", null)
    }

    /**
     * "Buka dengan Laptop Bengkulu" untuk file paket update (*.lbupdate.json) dari WhatsApp / file manager.
     * Isi file dibaca di latar belakang lalu diambil halaman lewat AndroidBridge.takeOpenedFile();
     * halaman selalu menampilkan layar Tinjau Update dulu, tidak ada yang langsung diterapkan.
     */
    private fun handleOpenFile(intent: Intent?) {
        if (intent?.action != Intent.ACTION_VIEW) return
        val uri = intent.data ?: return
        setIntent(Intent(Intent.ACTION_MAIN))
        Thread {
            val text = try {
                contentResolver.openInputStream(uri)?.use { input ->
                    val out = ByteArrayOutputStream()
                    val buf = ByteArray(64 * 1024)
                    var total = 0L
                    while (true) {
                        val n = input.read(buf)
                        if (n < 0) break
                        total += n
                        if (total > MAX_OPEN_BYTES) throw IllegalStateException("file terlalu besar")
                        out.write(buf, 0, n)
                    }
                    out.toString("UTF-8")
                } ?: "ERR:file tidak bisa dibaca"
            } catch (e: Exception) {
                "ERR:" + (e.message ?: "file tidak bisa dibaca")
            }
            openedFile = text
            runOnUiThread {
                if (::webView.isInitialized) webView.evaluateJavascript("window.__lbOpenFile && window.__lbOpenFile()", null)
            }
        }.start()
    }

    /** Beri tahu halaman saat aplikasi ke latar belakang / kembali (untuk kunci otomatis). */
    override fun onStop() {
        super.onStop()
        if (::webView.isInitialized) webView.evaluateJavascript("window.__lbBg && window.__lbBg(true)", null)
    }

    override fun onStart() {
        super.onStart()
        if (::webView.isInitialized) webView.evaluateJavascript("window.__lbBg && window.__lbBg(false)", null)
    }

    override fun onResume() {
        super.onResume()
        if (hasWindowFocus()) setForeground(true)
    }

    override fun onPause() {
        super.onPause()
        setForeground(false)
    }

    /** Biometrik otomatis baru dipanggil saat Activity benar-benar aktif & jendela fokus. */
    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        setForeground(hasFocus && lifecycle.currentState.isAtLeast(androidx.lifecycle.Lifecycle.State.RESUMED))
    }

    private fun setForeground(on: Boolean) {
        if (foreground == on) return
        foreground = on
        if (::webView.isInitialized) {
            webView.evaluateJavascript("window.__lbFocus && window.__lbFocus(" + (if (on) "true" else "false") + ")", null)
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    // ---------------------------------------------------------------------
    // Upload foto (galeri / kamera)
    // ---------------------------------------------------------------------

    private fun showImageSourceDialog() {
        var handled = false
        AlertDialog.Builder(this)
            .setTitle("Ambil foto laptop dari")
            .setItems(arrayOf("Galeri", "Kamera")) { _, which ->
                handled = true
                if (which == 0) {
                    pickImage.launch("image/*")
                } else {
                    launchCamera()
                }
            }
            .setOnDismissListener {
                if (!handled) deliverFile(null)
            }
            .show()
    }

    private fun launchCamera() {
        try {
            val dir = File(cacheDir, "camera").apply { mkdirs() }
            val file = File(dir, "foto_${System.currentTimeMillis()}.jpg")
            val uri = FileProvider.getUriForFile(this, "$packageName.fileprovider", file)
            cameraUri = uri
            takePicture.launch(uri)
        } catch (e: Exception) {
            toast("Kamera tidak bisa dibuka: ${e.message}")
            deliverFile(null)
        }
    }

    private fun deliverFile(uri: Uri?) {
        filePathCallback?.onReceiveValue(if (uri != null) arrayOf(uri) else null)
        filePathCallback = null
    }

    // ---------------------------------------------------------------------
    // Simpan & bagikan gambar
    // ---------------------------------------------------------------------

    private fun cleanBase64(data: String): String =
        if (data.startsWith("data:")) data.substringAfter("base64,", "") else data

    private fun safeName(name: String, defExt: String): String {
        var n = name.replace(Regex("[^A-Za-z0-9._-]"), "_").ifBlank { "LaptopBengkulu" }
        if (!n.contains('.')) n += ".$defExt"
        return n
    }

    /** Menyimpan gambar base64 ke Pictures/LaptopBengkulu. Mengembalikan pesan untuk pengguna. */
    private fun saveBase64Image(data: String, fileName: String): String {
        return try {
            val bytes = Base64.decode(cleanBase64(data), Base64.DEFAULT)
            val name = safeName(fileName, "png")
            val mime = if (name.endsWith(".jpg") || name.endsWith(".jpeg")) "image/jpeg" else "image/png"

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val values = ContentValues().apply {
                    put(MediaStore.Images.Media.DISPLAY_NAME, name)
                    put(MediaStore.Images.Media.MIME_TYPE, mime)
                    put(MediaStore.Images.Media.RELATIVE_PATH, "${Environment.DIRECTORY_PICTURES}/$FOLDER")
                    put(MediaStore.Images.Media.IS_PENDING, 1)
                }
                val resolver = contentResolver
                val uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values)
                    ?: return "Gagal membuat file gambar."
                resolver.openOutputStream(uri)?.use { it.write(bytes) }
                values.clear()
                values.put(MediaStore.Images.Media.IS_PENDING, 0)
                resolver.update(uri, values, null, null)
            } else {
                val granted = ContextCompat.checkSelfPermission(
                    this, Manifest.permission.WRITE_EXTERNAL_STORAGE
                ) == PackageManager.PERMISSION_GRANTED
                if (!granted) {
                    runOnUiThread {
                        requestStoragePermission.launch(Manifest.permission.WRITE_EXTERNAL_STORAGE)
                    }
                    return "Izinkan akses penyimpanan dulu, lalu simpan lagi."
                }
                @Suppress("DEPRECATION")
                val dir = File(
                    Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES),
                    FOLDER
                ).apply { mkdirs() }
                val file = File(dir, name)
                FileOutputStream(file).use { it.write(bytes) }
                MediaScannerConnection.scanFile(this, arrayOf(file.absolutePath), arrayOf(mime), null)
            }
            "Tersimpan di Galeri: Pictures/$FOLDER/$name"
        } catch (e: Exception) {
            "Gagal menyimpan: ${e.message}"
        }
    }

    /** Menyimpan file (backup JSON, PDF nota) ke folder Download/LaptopBengkulu. */
    private fun saveDownloadFile(bytes: ByteArray, fileName: String, mime: String, defExt: String): String {
        return try {
            val name = safeName(fileName, defExt)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val values = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, name)
                    put(MediaStore.Downloads.MIME_TYPE, mime)
                    put(MediaStore.Downloads.RELATIVE_PATH, "${Environment.DIRECTORY_DOWNLOADS}/$FOLDER")
                }
                val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                    ?: return "Gagal membuat file."
                contentResolver.openOutputStream(uri)?.use { it.write(bytes) }
            } else {
                val granted = ContextCompat.checkSelfPermission(
                    this, Manifest.permission.WRITE_EXTERNAL_STORAGE
                ) == PackageManager.PERMISSION_GRANTED
                if (!granted) {
                    runOnUiThread {
                        requestStoragePermission.launch(Manifest.permission.WRITE_EXTERNAL_STORAGE)
                    }
                    return "Izinkan akses penyimpanan dulu, lalu coba lagi."
                }
                @Suppress("DEPRECATION")
                val dir = File(
                    Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS),
                    FOLDER
                ).apply { mkdirs() }
                FileOutputStream(File(dir, name)).use { it.write(bytes) }
            }
            "OK"
        } catch (e: Exception) {
            "Gagal menyimpan file: ${e.message}"
        }
    }

    /** Backup otomatis harian ke Download/LaptopBengkulu/AutoBackup. File hari yang sama ditimpa,
     *  lalu hanya [keep] file AutoBackup_ terbaru (urut nama = urut tanggal) yang disimpan. Tanpa toast. */
    private fun saveAutoBackupFile(bytes: ByteArray, fileName: String, keep: Int): String {
        return try {
            val name = safeName(fileName, "json")
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val base = MediaStore.Downloads.EXTERNAL_CONTENT_URI
                val rel = "${Environment.DIRECTORY_DOWNLOADS}/$FOLDER/$AUTO_DIR/"
                val found = mutableListOf<Pair<Long, String>>()
                contentResolver.query(
                    base, arrayOf(MediaStore.MediaColumns._ID, MediaStore.MediaColumns.DISPLAY_NAME),
                    "${MediaStore.MediaColumns.RELATIVE_PATH}=? AND ${MediaStore.MediaColumns.DISPLAY_NAME} LIKE ?",
                    arrayOf(rel, "AutoBackup_%"), null
                )?.use { c ->
                    while (c.moveToNext()) found.add(c.getLong(0) to (c.getString(1) ?: ""))
                }
                val same = found.firstOrNull { it.second == name }
                val uri = if (same != null) ContentUris.withAppendedId(base, same.first) else {
                    val values = ContentValues().apply {
                        put(MediaStore.Downloads.DISPLAY_NAME, name)
                        put(MediaStore.Downloads.MIME_TYPE, "application/json")
                        put(MediaStore.Downloads.RELATIVE_PATH, rel)
                    }
                    contentResolver.insert(base, values) ?: return "Gagal membuat file."
                }
                (contentResolver.openOutputStream(uri, "wt") ?: return "Gagal membuka file.").use { it.write(bytes) }
                if (same == null) found.add(-1L to name)
                found.sortedByDescending { it.second }.drop(keep.coerceAtLeast(1)).forEach { (id, _) ->
                    if (id >= 0) try { contentResolver.delete(ContentUris.withAppendedId(base, id), null, null) } catch (_: Exception) {}
                }
            } else {
                val granted = ContextCompat.checkSelfPermission(
                    this, Manifest.permission.WRITE_EXTERNAL_STORAGE
                ) == PackageManager.PERMISSION_GRANTED
                if (!granted) return "Izin penyimpanan belum diberikan."
                @Suppress("DEPRECATION")
                val dir = File(
                    Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS),
                    "$FOLDER/$AUTO_DIR"
                ).apply { mkdirs() }
                FileOutputStream(File(dir, name)).use { it.write(bytes) }
                (dir.listFiles { f -> f.name.startsWith("AutoBackup_") } ?: emptyArray())
                    .sortedByDescending { it.name }.drop(keep.coerceAtLeast(1)).forEach { it.delete() }
            }
            "OK"
        } catch (e: Exception) {
            "Gagal: ${e.message}"
        }
    }

    private fun mimeOf(name: String): String = when {
        name.endsWith(".pdf") -> "application/pdf"
        name.endsWith(".jpg") || name.endsWith(".jpeg") -> "image/jpeg"
        name.endsWith(".json") -> "application/json"
        name.endsWith(".vcf") -> "text/x-vcard"
        name.endsWith(".mp4") -> "video/mp4"
        name.endsWith(".webm") -> "video/webm"
        else -> "image/png"
    }

    /** Bagikan gambar/PDF ke WhatsApp (atau aplikasi lain bila WA tidak ada). */
    private fun shareBase64File(data: String, fileName: String, text: String): String {
        return try {
            val bytes = Base64.decode(cleanBase64(data), Base64.DEFAULT)
            val dir = File(cacheDir, "shared").apply { mkdirs() }
            dir.listFiles()?.forEach { it.delete() }
            val file = File(dir, safeName(fileName, "png"))
            FileOutputStream(file).use { it.write(bytes) }
            val uri = FileProvider.getUriForFile(this, "$packageName.fileprovider", file)

            val base = Intent(Intent.ACTION_SEND).apply {
                type = mimeOf(file.name)
                putExtra(Intent.EXTRA_STREAM, uri)
                if (text.isNotBlank()) putExtra(Intent.EXTRA_TEXT, text)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            runOnUiThread {
                val waPackages = listOf("com.whatsapp", "com.whatsapp.w4b")
                val installed = waPackages.filter { isInstalled(it) }
                if (installed.size == 1) {
                    try {
                        startActivity(Intent(base).setPackage(installed[0]))
                        return@runOnUiThread
                    } catch (_: ActivityNotFoundException) { }
                }
                startActivity(Intent.createChooser(base, "Kirim lewat"))
            }
            "OK"
        } catch (e: Exception) {
            "Gagal membagikan: ${e.message}"
        }
    }

    /** Bagikan file teks (mis. backup .json) lewat menu Bagikan Android SELALU dengan pilihan aplikasi
     *  (Google Drive, Gmail, WA, dll.), tidak langsung ke WhatsApp. */
    private fun shareTextFile(text: String, fileName: String, title: String): String {
        return try {
            val dir = File(cacheDir, "shared_doc").apply { mkdirs() }
            dir.listFiles()?.forEach { it.delete() }
            val file = File(dir, safeName(fileName, "json"))
            FileOutputStream(file).use { it.write(text.toByteArray(Charsets.UTF_8)) }
            val uri = FileProvider.getUriForFile(this, "$packageName.fileprovider", file)
            val base = Intent(Intent.ACTION_SEND).apply {
                type = mimeOf(file.name)
                putExtra(Intent.EXTRA_STREAM, uri)
                putExtra(Intent.EXTRA_SUBJECT, file.name)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            runOnUiThread { startActivity(Intent.createChooser(base, title.ifBlank { "Simpan / bagikan ke" })) }
            "OK"
        } catch (e: Exception) {
            "Gagal membagikan: ${e.message}"
        }
    }

    /** Paket aplikasi medsos tujuan "Posting ke medsos" (yang pertama terpasang dipakai). */
    private val medsosPkgs = mapOf(
        "ig" to listOf("com.instagram.android"),
        "tiktok" to listOf("com.zhiliaoapp.musically", "com.ss.android.ugc.trill"),
        "fb" to listOf("com.facebook.katana", "com.facebook.lite"),
        "wa" to listOf("com.whatsapp", "com.whatsapp.w4b"),
    )

    private fun medsosTerpasang(): String =
        medsosPkgs.entries.joinToString(",", "{", "}") { (k, l) -> "\"$k\":${l.any { isInstalled(it) }}" }

    /**
     * Bagikan 1 file (gambar / video) langsung ke aplikasi medsos [target] (ig, tiktok, fb, wa).
     * "lain" atau target tak dikenal = menu Bagikan Android. Hasil "NOAPP" kalau aplikasinya gak ada di HP.
     */
    private fun shareBase64To(data: String, fileName: String, text: String, target: String): String {
        val pkg = medsosPkgs[target]?.firstOrNull { isInstalled(it) }
        if (target in medsosPkgs && pkg == null) return "NOAPP"
        return try {
            val bytes = Base64.decode(cleanBase64(data), Base64.DEFAULT)
            val dir = File(cacheDir, "shared").apply { mkdirs() }
            dir.listFiles()?.forEach { it.delete() }
            val file = File(dir, safeName(fileName, "png"))
            FileOutputStream(file).use { it.write(bytes) }
            val uri = FileProvider.getUriForFile(this, "$packageName.fileprovider", file)
            val base = Intent(Intent.ACTION_SEND).apply {
                type = mimeOf(file.name)
                putExtra(Intent.EXTRA_STREAM, uri)
                if (text.isNotBlank()) putExtra(Intent.EXTRA_TEXT, text)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            runOnUiThread {
                try {
                    if (pkg != null) startActivity(Intent(base).setPackage(pkg))
                    else startActivity(Intent.createChooser(base, "Posting ke"))
                } catch (_: ActivityNotFoundException) {
                    startActivity(Intent.createChooser(base, "Posting ke"))
                }
            }
            "OK"
        } catch (e: Exception) {
            "Gagal membagikan: ${e.message}"
        }
    }

    /** Bagikan banyak gambar sekaligus (Batch Poster) lewat ACTION_SEND_MULTIPLE. */
    private fun shareBatchFiles(text: String): String {
        return try {
            val dir = File(cacheDir, "shared_batch")
            val files = dir.listFiles()?.filter { it.isFile }?.sortedBy { it.lastModified() } ?: emptyList()
            if (files.isEmpty()) return "Tidak ada gambar untuk dibagikan."
            val uris = ArrayList<Uri>(files.map { FileProvider.getUriForFile(this, "$packageName.fileprovider", it) })
            val base = Intent(Intent.ACTION_SEND_MULTIPLE).apply {
                type = "image/png"
                putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris)
                if (text.isNotBlank()) putExtra(Intent.EXTRA_TEXT, text)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            runOnUiThread {
                val installed = listOf("com.whatsapp", "com.whatsapp.w4b").filter { isInstalled(it) }
                if (installed.size == 1) {
                    try {
                        startActivity(Intent(base).setPackage(installed[0]))
                        return@runOnUiThread
                    } catch (_: ActivityNotFoundException) { }
                }
                startActivity(Intent.createChooser(base, "Kirim ${files.size} poster lewat"))
            }
            "OK"
        } catch (e: Exception) {
            "Gagal membagikan: ${e.message}"
        }
    }

    /** Ambil URL https di thread latar (tanpa batasan CORS WebView) untuk fitur Cari Foto Produk.
     *  Hasil dikirim ke window.__lbHttp(reqId, status, mime, base64). Maks. 8 MB. */
    private fun httpFetch(reqId: String, url: String, headersJson: String) {
        Thread {
            var status = 0
            var mime = ""
            var b64 = ""
            try {
                val u = URL(url)
                if (u.protocol != "https") throw IllegalArgumentException("hanya https")
                val con = u.openConnection() as HttpURLConnection
                con.connectTimeout = 15000
                con.readTimeout = 20000
                con.instanceFollowRedirects = true
                con.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android) LaptopBengkuluApp")
                if (headersJson.isNotBlank()) {
                    val h = JSONObject(headersJson)
                    h.keys().forEach { k -> con.setRequestProperty(k, h.optString(k)) }
                }
                status = con.responseCode
                mime = con.contentType ?: ""
                val input = if (status in 200..299) con.inputStream else con.errorStream
                if (input != null) {
                    val out = ByteArrayOutputStream()
                    val buf = ByteArray(16384)
                    input.use {
                        while (true) {
                            val n = it.read(buf)
                            if (n < 0) break
                            out.write(buf, 0, n)
                            if (out.size() > 8 * 1024 * 1024) throw IllegalStateException("file terlalu besar")
                        }
                    }
                    b64 = Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
                }
                con.disconnect()
            } catch (e: Exception) {
                if (status in 200..299 || status == 0) status = -1
                mime = "error/" + (e.message ?: "gagal")
                b64 = ""
            }
            val js = "window.__lbHttp && window.__lbHttp(" + jsString(reqId) + "," + status + "," + jsString(mime) + ",\"" + b64 + "\")"
            runOnUiThread { if (::webView.isInitialized) webView.evaluateJavascript(js, null) }
        }.start()
    }

    private fun isInstalled(pkg: String): Boolean = try {
        packageManager.getPackageInfo(pkg, 0)
        true
    } catch (_: Exception) {
        false
    }

    private fun openExternal(url: String) {
        runOnUiThread {
            try {
                val intent = if (url.startsWith("intent:")) {
                    Intent.parseUri(url, Intent.URI_INTENT_SCHEME)
                } else {
                    Intent(Intent.ACTION_VIEW, Uri.parse(url))
                }
                startActivity(intent)
            } catch (_: Exception) {
                toast("Aplikasi untuk membuka tautan ini tidak ditemukan.")
            }
        }
    }

    private fun toast(msg: String) {
        runOnUiThread { Toast.makeText(this, msg, Toast.LENGTH_LONG).show() }
    }

    /** Fungsi yang bisa dipanggil dari JavaScript: window.AndroidBridge.xxx() */
    inner class AndroidBridge {
        @JavascriptInterface
        fun isApp(): Boolean = true

        /** Ambil (sekali) isi file paket yang dibuka dari luar aplikasi; "" bila tidak ada. */
        /** Ambil (sekali) pintasan ikon yang dipilih; "" bila tidak ada. */
        @JavascriptInterface
        fun takeShortcut(): String {
            val t = pendingShortcut ?: return ""
            pendingShortcut = null
            return t
        }

        @JavascriptInterface
        fun takeOpenedFile(): String {
            val t = openedFile ?: return ""
            openedFile = null
            return t
        }

        @JavascriptInterface
        fun saveImage(base64: String, fileName: String): String {
            val msg = saveBase64Image(base64, fileName)
            toast(msg)
            return msg
        }

        @JavascriptInterface
        fun shareImage(base64: String, fileName: String, text: String): String {
            val msg = shareBase64File(base64, fileName, text)
            if (msg != "OK") toast(msg)
            return msg
        }

        @JavascriptInterface
        fun saveText(text: String, fileName: String): String {
            val msg = saveDownloadFile(text.toByteArray(Charsets.UTF_8), fileName, "application/json", "json")
            toast(if (msg == "OK") "Backup tersimpan di Download/$FOLDER" else msg)
            return msg
        }

        /** Backup otomatis harian (diam-diam, tanpa toast); simpan [keep] file terakhir. */
        @JavascriptInterface
        fun saveAutoBackup(text: String, fileName: String, keep: Int): String =
            saveAutoBackupFile(text.toByteArray(Charsets.UTF_8), fileName, keep)

        /** Simpan file biner (mis. PDF nota) dari base64 ke Download/LaptopBengkulu. */
        @JavascriptInterface
        fun saveFile(base64: String, fileName: String): String {
            val msg = try {
                val bytes = Base64.decode(cleanBase64(base64), Base64.DEFAULT)
                val name = safeName(fileName, "pdf")
                saveDownloadFile(bytes, name, mimeOf(name), "pdf")
            } catch (e: Exception) {
                "Gagal menyimpan file: ${e.message}"
            }
            toast(if (msg == "OK") "Tersimpan di Download/$FOLDER" else msg)
            return msg
        }

        @JavascriptInterface
        fun shareFile(base64: String, fileName: String, text: String): String {
            val msg = shareBase64File(base64, fileName, text)
            if (msg != "OK") toast(msg)
            return msg
        }

        /** Cari dengan suara (bahasa Indonesia). Hasil: window.__lbVoice(id, teks, error). */
        @JavascriptInterface
        fun startVoice(id: String) {
            runOnUiThread {
                try {
                    voiceReqId = id
                    voiceLauncher.launch(Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                        putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                        putExtra(RecognizerIntent.EXTRA_LANGUAGE, "id-ID")
                        putExtra(RecognizerIntent.EXTRA_PROMPT, "Sebutkan nama / tipe / SN barang")
                        putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
                    })
                } catch (_: ActivityNotFoundException) {
                    voiceReqId = null
                    sendVoice(id, "", "Pengenal suara Google tidak ada di HP ini")
                }
            }
        }

        /** Ambil nama & nomor pelanggan dari Kontak HP. Hasil: window.__lbKontak(id, nama, nomor, error). */
        @JavascriptInterface
        fun pickContact(id: String) {
            runOnUiThread {
                try {
                    kontakReqId = id
                    kontakLauncher.launch(Intent(Intent.ACTION_PICK, ContactsContract.CommonDataKinds.Phone.CONTENT_URI))
                } catch (_: ActivityNotFoundException) {
                    kontakReqId = null
                    sendKontak(id, "", "", "Aplikasi Kontak tidak ditemukan di HP ini")
                }
            }
        }

        /** Aplikasi medsos yang ada di HP: {"ig":true,"tiktok":false,...} */
        @JavascriptInterface
        fun medsosApps(): String = medsosTerpasang()

        /** Posting ke medsos: kirim file langsung ke aplikasi tujuan (ig, tiktok, fb, wa, lain). */
        @JavascriptInterface
        fun shareTo(base64: String, fileName: String, text: String, target: String): String {
            val msg = shareBase64To(base64, fileName, text, target)
            if (msg != "OK" && msg != "NOAPP") toast(msg)
            return msg
        }

        /** Salin teks (caption) ke papan klip, cadangan kalau navigator.clipboard ditolak WebView. */
        @JavascriptInterface
        fun copyText(text: String): String = try {
            val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            cm.setPrimaryClip(ClipData.newPlainText("Caption", text))
            "OK"
        } catch (e: Exception) {
            "Gagal menyalin: ${e.message}"
        }

        /** Backup ke Google Drive dll.: menu Bagikan Android dengan pilihan aplikasi. */
        @JavascriptInterface
        fun shareText(text: String, fileName: String, title: String): String {
            val msg = shareTextFile(text, fileName, title)
            if (msg != "OK") toast(msg)
            return msg
        }

        @JavascriptInterface
        fun openUrl(url: String) = openExternal(url)

        /** Batch poster: kosongkan folder bagikan sementara. */
        @JavascriptInterface
        fun beginShareBatch(): String {
            val dir = File(cacheDir, "shared_batch").apply { mkdirs() }
            dir.listFiles()?.forEach { it.delete() }
            return "OK"
        }

        /** Batch poster: tulis 1 gambar PNG ke folder bagikan sementara (dipanggil per poster agar string tidak raksasa). */
        @JavascriptInterface
        fun addShareFile(base64: String, fileName: String): String = try {
            val dir = File(cacheDir, "shared_batch").apply { mkdirs() }
            val bytes = Base64.decode(cleanBase64(base64), Base64.DEFAULT)
            FileOutputStream(File(dir, safeName(fileName, "png"))).use { it.write(bytes) }
            "OK"
        } catch (e: Exception) {
            "Gagal: ${e.message}"
        }

        /** Batch poster: bagikan semua gambar sekaligus (Intent.ACTION_SEND_MULTIPLE, image/png). */
        @JavascriptInterface
        fun commitShareBatch(text: String): String {
            val msg = shareBatchFiles(text)
            if (msg != "OK") toast(msg)
            return msg
        }

        /** Fetch https tanpa CORS (Cari Foto Produk). Hasil asinkron ke window.__lbHttp. */
        @JavascriptInterface
        fun httpGet(reqId: String, url: String, headersJson: String) = httpFetch(reqId, url, headersJson)

        /** Activity RESUMED & jendela fokus? */
        @JavascriptInterface
        fun isForeground(): Boolean = foreground

        @JavascriptInterface
        fun showToast(msg: String) = toast(msg)

        /** Warna status bar & navigation bar mengikuti Mode Terang/Gelap aplikasi. */
        @JavascriptInterface
        fun setSystemBars(top: String, bottom: String, statusDarkIcons: Boolean, navDarkIcons: Boolean) {
            runOnUiThread {
                try {
                    statusScrim.setBackgroundColor(Color.parseColor(top))
                    navScrim.setBackgroundColor(Color.parseColor(bottom))
                    (statusScrim.parent as? View)?.setBackgroundColor(Color.parseColor(top))
                    insetsController.isAppearanceLightStatusBars = statusDarkIcons
                    insetsController.isAppearanceLightNavigationBars = navDarkIcons
                } catch (_: IllegalArgumentException) { }
            }
        }
    }

    // ---------------------------------------------------------------------
    // Login biometrik (sidik jari / wajah) — 100% offline lewat BiometricPrompt
    // ---------------------------------------------------------------------

    private val bioAuthenticators = BiometricManager.Authenticators.BIOMETRIC_STRONG or
        BiometricManager.Authenticators.BIOMETRIC_WEAK

    private fun sendBioResult(status: String, message: String) {
        val js = "window.__lbBio && window.__lbBio(" + jsString(status) + "," + jsString(message) + ")"
        runOnUiThread { webView.evaluateJavascript(js, null) }
    }

    private fun jsString(v: String): String =
        "\"" + v.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", " ") + "\""

    inner class BiometricBridge {
        /** ok | none (tidak ada sensor) | notenrolled (belum daftar sidik jari/wajah) | unavailable */
        @JavascriptInterface
        fun status(): String = when (BiometricManager.from(this@MainActivity).canAuthenticate(bioAuthenticators)) {
            BiometricManager.BIOMETRIC_SUCCESS -> "ok"
            BiometricManager.BIOMETRIC_ERROR_NO_HARDWARE -> "none"
            BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED -> "notenrolled"
            else -> "unavailable"
        }

        /** Tampilkan dialog sidik jari / wajah. Hasil dikirim ke window.__lbBio(status, pesan). */
        @JavascriptInterface
        fun authenticate(title: String, subtitle: String) {
            runOnUiThread {
                try {
                    val prompt = BiometricPrompt(
                        this@MainActivity,
                        ContextCompat.getMainExecutor(this@MainActivity),
                        object : BiometricPrompt.AuthenticationCallback() {
                            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                                sendBioResult("success", "")
                            }

                            override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                                val cancel = errorCode == BiometricPrompt.ERROR_NEGATIVE_BUTTON ||
                                    errorCode == BiometricPrompt.ERROR_USER_CANCELED ||
                                    errorCode == BiometricPrompt.ERROR_CANCELED
                                sendBioResult(if (cancel) "cancel" else "error", errString.toString())
                            }
                        }
                    )
                    val info = BiometricPrompt.PromptInfo.Builder()
                        .setTitle(title.ifBlank { "Masuk Laptop Bengkulu" })
                        .setSubtitle(subtitle)
                        .setNegativeButtonText("Pakai Kata Sandi / PIN")
                        .setAllowedAuthenticators(bioAuthenticators)
                        .build()
                    prompt.authenticate(info)
                } catch (e: Exception) {
                    sendBioResult("error", e.message ?: "Biometrik tidak tersedia")
                }
            }
        }
    }

    companion object {
        private const val APP_HOST = "appassets.androidplatform.net"
        private const val FOLDER = "LaptopBengkulu"
        private const val AUTO_DIR = "AutoBackup"
        private const val MAX_OPEN_BYTES = 80L * 1024 * 1024
        private const val ACTION_PINTASAN = "id.laptopbengkulu.app.PINTASAN"
    }
}
