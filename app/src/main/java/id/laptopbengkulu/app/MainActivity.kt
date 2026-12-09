package id.laptopbengkulu.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.ContentValues
import android.content.Intent
import android.content.pm.PackageManager
import android.media.MediaScannerConnection
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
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
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat
import java.io.File
import java.io.FileOutputStream

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var cameraUri: Uri? = null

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
        // status bar & navigation bar. Bungkus WebView dengan FrameLayout yang diberi padding
        // sesuai tinggi system bar (dan keyboard), sehingga header aplikasi tidak tertimpa.
        val root = FrameLayout(this).apply {
            setBackgroundColor(ContextCompat.getColor(this@MainActivity, R.color.navy))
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
        WindowInsetsControllerCompat(window, root).apply {
            isAppearanceLightStatusBars = false      // ikon status bar putih di atas biru tua
            isAppearanceLightNavigationBars = false
        }
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            v.setPadding(bars.left, bars.top, bars.right, maxOf(bars.bottom, ime.bottom))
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

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                // Biarkan halaman HTML menangani tombol kembali (tutup dialog / pindah tab)
                webView.evaluateJavascript("(window.appBack && window.appBack()) ? '1' : '0'") { result ->
                    if (result?.contains("1") != true) {
                        if (webView.canGoBack()) webView.goBack() else finish()
                    }
                }
            }
        })

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
        } else {
            webView.loadUrl("https://$APP_HOST/assets/index.html")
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

    private fun mimeOf(name: String): String = when {
        name.endsWith(".pdf") -> "application/pdf"
        name.endsWith(".jpg") || name.endsWith(".jpeg") -> "image/jpeg"
        name.endsWith(".json") -> "application/json"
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

        @JavascriptInterface
        fun openUrl(url: String) = openExternal(url)

        @JavascriptInterface
        fun showToast(msg: String) = toast(msg)
    }

    companion object {
        private const val APP_HOST = "appassets.androidplatform.net"
        private const val FOLDER = "LaptopBengkulu"
    }
}
