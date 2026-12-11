plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Satu sumber versi untuk APK & PWA: web/version.json (dibaca juga oleh tab Opsi).
// versionName = "version", versionCode = "build". Naikkan di setiap PR.
val webVersion = groovy.json.JsonSlurper().parse(rootProject.file("web/version.json")) as Map<*, *>
val appVersionName = webVersion["version"].toString()
val appVersionCode = (webVersion["build"] as Number).toInt()

// Kunci tanda tangan TETAP (GitHub Secrets → file sementara di runner CI). Tanpa kunci ini Gradle memakai
// kunci debug acak per mesin build, sehingga APK baru tidak bisa dipasang menimpa APK lama.
// Env: LB_KEYSTORE_FILE (path .jks), LB_KEYSTORE_PASSWORD, LB_KEY_ALIAS (opsional, default "laptopbengkulu").
val lbKeystore = System.getenv("LB_KEYSTORE_FILE")?.takeIf { it.isNotBlank() }?.let { file(it) }?.takeIf { it.exists() }
val lbKeystorePass = System.getenv("LB_KEYSTORE_PASSWORD").orEmpty()

android {
    namespace = "id.laptopbengkulu.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "id.laptopbengkulu.app"
        minSdk = 26
        targetSdk = 35
        versionCode = appVersionCode
        versionName = appVersionName
    }

    signingConfigs {
        if (lbKeystore != null && lbKeystorePass.isNotEmpty()) {
            create("tetap") {
                storeFile = lbKeystore
                storePassword = lbKeystorePass
                keyAlias = System.getenv("LB_KEY_ALIAS")?.takeIf { it.isNotBlank() } ?: "laptopbengkulu"
                keyPassword = lbKeystorePass
            }
        }
    }

    buildTypes {
        debug {
            signingConfigs.findByName("tetap")?.let { signingConfig = it }
        }
        release {
            signingConfigs.findByName("tetap")?.let { signingConfig = it }
            isMinifyEnabled = false
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }

    androidResources {
        // Jangan kompres font/gambar di assets agar WebView memuatnya cepat
        noCompress += listOf("woff2", "png", "jpg")
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.biometric:biometric:1.1.0")
}

// Satu basis kode: aplikasi web ada di folder /web (juga dipakai PWA desktop di GitHub Pages).
// Saat build Android, isi /web disalin otomatis ke src/main/assets agar dimuat WebView.
val syncWebAssets by tasks.registering(Sync::class) {
    from(rootProject.layout.projectDirectory.dir("web")) {
        exclude("sw.js", "manifest.webmanifest")
    }
    into(layout.projectDirectory.dir("src/main/assets"))
}
tasks.named("preBuild") { dependsOn(syncWebAssets) }
