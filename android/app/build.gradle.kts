plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Build-time knobs passed by CI: -PotaBaseUrl=… -PbundledVersion=… -PappVersionCode=…
val otaBaseUrl: String = (project.findProperty("otaBaseUrl") as String?) ?: ""
val bundledVersion: String = (project.findProperty("bundledVersion") as String?) ?: "1.0.0"
val appVersionCode: Int = (project.findProperty("appVersionCode") as String?)?.toIntOrNull() ?: 1

// Optional release keystore supplied through the environment (CI secrets).
val releaseKeystorePath: String? = System.getenv("KEYSTORE_FILE")
val hasReleaseKeystore: Boolean =
    !releaseKeystorePath.isNullOrBlank() && file(releaseKeystorePath).exists()

android {
    namespace = "com.arielapps.astroworld"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.arielapps.astroworld"
        minSdk = 26
        targetSdk = 35
        versionCode = appVersionCode
        versionName = bundledVersion

        buildConfigField("String", "OTA_BASE_URL", "\"$otaBaseUrl\"")
        buildConfigField("String", "BUNDLED_VERSION", "\"$bundledVersion\"")
    }

    signingConfigs {
        create("release") {
            if (hasReleaseKeystore) {
                storeFile = file(releaseKeystorePath!!)
                storePassword = System.getenv("KEYSTORE_PASSWORD") ?: ""
                keyAlias = System.getenv("KEY_ALIAS") ?: ""
                keyPassword = System.getenv("KEY_PASSWORD") ?: ""
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            // Debug-signing fallback keeps day-1 CI builds installable before a keystore secret exists.
            signingConfig = if (hasReleaseKeystore) {
                signingConfigs.getByName("release")
            } else {
                signingConfigs.getByName("debug")
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        buildConfig = true
    }

    // Web assets are already compressed/hashed; keep .wasm & fonts uncompressed for fast reads.
    androidResources {
        noCompress += listOf("wasm", "woff2", "woff", "ttf")
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
}
