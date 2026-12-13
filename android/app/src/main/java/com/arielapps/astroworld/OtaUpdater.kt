package com.arielapps.astroworld

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.util.Log
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/**
 * Atomic, SHA-256 verified Over-The-Air (OTA) bundle updater for Astro World.
 *
 * - The APK always keeps a complete offline fallback in assets/www/.
 * - A newer bundle is fetched from the GitHub Pages manifest.json into filesDir/ota_staging/,
 *   every file's SHA-256 is verified, and only then is ota_staging swapped to ota_active.
 * - The WebView origin never changes (https://appassets.androidplatform.net), so
 *   localStorage save data survives every update and rollback.
 *
 * Expected manifest shape: { version, builtAt, files: { "<rel/path>": { sha256, bytes } } }
 */
class OtaUpdater(private val context: Context) {

    companion object {
        private const val TAG = "AstroWorldOta"
        private const val MANIFEST = "manifest.json"
        private const val INDEX = "index.html"
    }

    private val activeDir = File(context.filesDir, "ota_active")
    private val stagingDir = File(context.filesDir, "ota_staging")
    private val backupDir = File(context.filesDir, "ota_prev")

    data class VersionInfo(
        val activeVersion: String,
        val bundledVersion: String,
        val usingOta: Boolean,
        val otaBaseUrl: String,
    )

    sealed class UpdateResult {
        data class Updated(val newVersion: String) : UpdateResult()
        data class UpToDate(val currentVersion: String) : UpdateResult()
        data class Error(val message: String) : UpdateResult()
    }

    /** Which bundle is currently being served (OTA if a verified one is installed, else APK). */
    fun getVersionInfo(): VersionInfo {
        val manifestFile = File(activeDir, MANIFEST)
        if (manifestFile.exists()) {
            try {
                val json = JSONObject(manifestFile.readText(Charsets.UTF_8))
                val v = json.optString("version", "")
                if (v.isNotBlank() && File(activeDir, INDEX).exists()) {
                    return VersionInfo(
                        activeVersion = v,
                        bundledVersion = BuildConfig.BUNDLED_VERSION,
                        usingOta = true,
                        otaBaseUrl = normalizedBaseUrl(),
                    )
                }
            } catch (e: Exception) {
                Log.w(TAG, "Active OTA manifest unreadable; falling back to bundled", e)
            }
        }
        return VersionInfo(
            activeVersion = BuildConfig.BUNDLED_VERSION,
            bundledVersion = BuildConfig.BUNDLED_VERSION,
            usingOta = false,
            otaBaseUrl = normalizedBaseUrl(),
        )
    }

    /** Resolves a relative web asset (nested folders allowed) inside ota_active, or null. */
    fun resolveActiveFile(relativePath: String): File? {
        val clean = sanitizeRelativePath(relativePath) ?: return null
        if (!File(activeDir, MANIFEST).exists()) return null
        val target = File(activeDir, clean)
        val canonicalRoot = activeDir.canonicalPath + File.separator
        if (!target.canonicalPath.startsWith(canonicalRoot)) return null
        return if (target.exists() && target.isFile) target else null
    }

    /** Deletes every OTA directory so the APK's bundled copy is served again. */
    fun rollbackToBundled() {
        activeDir.deleteRecursively()
        stagingDir.deleteRecursively()
        backupDir.deleteRecursively()
    }

    fun isWifiConnected(): Boolean {
        return try {
            val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
                ?: return false
            val network = cm.activeNetwork ?: return false
            val caps = cm.getNetworkCapabilities(network) ?: return false
            (caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) ||
                caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)) &&
                caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
        } catch (e: Exception) {
            Log.w(TAG, "Connectivity check failed", e)
            false
        }
    }

    /**
     * Checks the remote manifest and, if its version differs from the active one,
     * downloads + verifies the whole bundle and swaps it in atomically.
     * Must be called off the main thread. [onProgress] receives (state, englishMessage).
     */
    fun checkAndApply(
        onProgress: (state: String, message: String) -> Unit,
    ): UpdateResult {
        val baseUrl = normalizedBaseUrl()
        if (baseUrl.isBlank() || !baseUrl.startsWith("https://")) {
            return UpdateResult.Error("Updates are not configured for this build.")
        }

        return try {
            onProgress("checking", "Checking for updates…")
            val manifestUrl = "$baseUrl/$MANIFEST?t=${System.currentTimeMillis()}"
            val manifestText = fetchString(manifestUrl)
            val manifest = JSONObject(manifestText)
            val remoteVersion = manifest.optString("version", "").trim()
            if (remoteVersion.isBlank()) {
                return UpdateResult.Error("The update manifest is invalid.")
            }

            val current = getVersionInfo()
            if (remoteVersion == current.activeVersion) {
                return UpdateResult.UpToDate(current.activeVersion)
            }

            val filesObj = manifest.optJSONObject("files")
                ?: return UpdateResult.Error("The update has no file list.")

            val fileKeys = filesObj.keys().asSequence().toList()
            if (fileKeys.isEmpty() || !fileKeys.contains(INDEX)) {
                return UpdateResult.Error("The update is missing index.html.")
            }

            // Fresh staging folder for this attempt.
            stagingDir.deleteRecursively()
            stagingDir.mkdirs()

            fileKeys.forEachIndexed { idx, relRaw ->
                val rel = sanitizeRelativePath(relRaw)
                    ?: throw IllegalArgumentException("Invalid file path in manifest: $relRaw")
                val meta = filesObj.getJSONObject(relRaw)
                val expectedSha = meta.optString("sha256", "").lowercase()
                if (expectedSha.length != 64) {
                    throw IllegalArgumentException("Missing SHA-256 for $rel")
                }

                onProgress(
                    "downloading",
                    "Downloading update ${idx + 1}/${fileKeys.size} (v$remoteVersion)…"
                )

                val outFile = File(stagingDir, rel)
                val stagingRoot = stagingDir.canonicalPath + File.separator
                if (!outFile.canonicalPath.startsWith(stagingRoot)) {
                    throw SecurityException("Path escapes staging dir: $rel")
                }
                outFile.parentFile?.mkdirs()
                val actualSha = downloadAndHash("$baseUrl/${encodePath(rel)}?v=$remoteVersion", outFile)
                if (actualSha != expectedSha) {
                    throw SecurityException("Checksum mismatch for $rel")
                }
            }

            // Persist the verified manifest last; its presence marks the bundle as complete.
            File(stagingDir, MANIFEST).writeText(manifestText, Charsets.UTF_8)

            // Atomic directory swap: active -> backup, staging -> active, drop backup.
            backupDir.deleteRecursively()
            if (activeDir.exists() && !activeDir.renameTo(backupDir)) {
                throw IllegalStateException("Could not move the current bundle aside.")
            }
            if (!stagingDir.renameTo(activeDir)) {
                if (backupDir.exists()) backupDir.renameTo(activeDir)
                throw IllegalStateException("Could not activate the new bundle.")
            }
            backupDir.deleteRecursively()

            Log.i(TAG, "OTA updated ${current.activeVersion} -> $remoteVersion")
            UpdateResult.Updated(remoteVersion)
        } catch (e: Exception) {
            Log.w(TAG, "OTA update failed", e)
            stagingDir.deleteRecursively()
            UpdateResult.Error("Could not update right now (no Wi-Fi or server unavailable). The game keeps working offline.")
        }
    }

    private fun normalizedBaseUrl(): String =
        BuildConfig.OTA_BASE_URL.trim().trimEnd('/')

    /** Rejects traversal and backslashes; keeps nested forward-slash paths like vendor/jsm/x.js. */
    private fun sanitizeRelativePath(raw: String): String? {
        val trimmed = raw.trim().trimStart('/')
        if (trimmed.isEmpty() || trimmed.contains("\\")) return null
        if (trimmed.split('/').any { it.isEmpty() || it == "." || it == ".." }) return null
        return trimmed
    }

    /** Percent-encodes each path segment so spaces or unusual characters still fetch correctly. */
    private fun encodePath(rel: String): String =
        rel.split('/').joinToString("/") { seg ->
            java.net.URLEncoder.encode(seg, "UTF-8").replace("+", "%20")
        }

    private fun openConnection(urlStr: String, connectMs: Int, readMs: Int): HttpURLConnection =
        (URL(urlStr).openConnection() as HttpURLConnection).apply {
            connectTimeout = connectMs
            readTimeout = readMs
            useCaches = false
            instanceFollowRedirects = true
            setRequestProperty("Cache-Control", "no-cache")
            setRequestProperty("User-Agent", "AstroWorld-OTA/${BuildConfig.BUNDLED_VERSION}")
        }

    private fun fetchString(urlStr: String): String {
        val conn = openConnection(urlStr, 10_000, 15_000)
        try {
            if (conn.responseCode !in 200..299) {
                throw IllegalStateException("HTTP ${conn.responseCode}")
            }
            return conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
        } finally {
            conn.disconnect()
        }
    }

    private fun downloadAndHash(urlStr: String, dest: File): String {
        val conn = openConnection(urlStr, 12_000, 30_000)
        try {
            if (conn.responseCode !in 200..299) {
                throw IllegalStateException("HTTP ${conn.responseCode}")
            }
            val digest = MessageDigest.getInstance("SHA-256")
            val buf = ByteArray(32 * 1024)
            conn.inputStream.use { input ->
                FileOutputStream(dest).use { output ->
                    while (true) {
                        val read = input.read(buf)
                        if (read <= 0) break
                        digest.update(buf, 0, read)
                        output.write(buf, 0, read)
                    }
                }
            }
            return digest.digest().joinToString("") { "%02x".format(it) }
        } finally {
            conn.disconnect()
        }
    }
}
