package com.arielapps.astroworld

import android.annotation.SuppressLint
import android.os.Build
import android.os.Bundle
import android.util.Log
import android.view.View
import android.view.WindowManager
import android.webkit.ConsoleMessage
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.io.FileInputStream

/**
 * Full-screen landscape tablet wrapper for Astro World (a 3D platformer for a young child).
 *
 * - Serves the game 100% offline from the fixed origin https://appassets.androidplatform.net/
 * - 2-tier resolver: verified OTA bundle (filesDir/ota_active) -> APK fallback (assets/www)
 * - Kid-safe sandbox: navigation to any other host is blocked
 * - Android Back is routed into window.__handleAndroidBack(); double-back exits
 * - Key events are NOT intercepted so the WebView sees gamepads/keyboards
 */
class MainActivity : AppCompatActivity() {

    companion object {
        private const val TAG = "AstroWorld"
        private const val WEB_TAG = "AstroWorldWeb"
        private const val APP_HOST = "appassets.androidplatform.net"
        private const val HOME_URL = "https://$APP_HOST/index.html"
        private const val SILENT_CHECK_DELAY_MS = 4_000L
        private const val RELOAD_AFTER_UPDATE_MS = 1_500L
        private const val DOUBLE_BACK_WINDOW_MS = 2_000L
    }

    private lateinit var webView: WebView
    private lateinit var otaUpdater: OtaUpdater
    private val ioScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var lastBackPressMs = 0L

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // It's a game: never dim or lock the screen while it is in front.
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        enterImmersiveFullscreen()
        otaUpdater = OtaUpdater(applicationContext)

        try {
            WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        } catch (e: Exception) {
            Log.w(TAG, "WebView debugging flag unavailable", e)
        }

        val assetLoader = WebViewAssetLoader.Builder()
            .setDomain(APP_HOST)
            .addPathHandler("/", TwoTierAssetPathHandler())
            .build()

        webView = WebView(this).apply {
            isLongClickable = false
            setOnLongClickListener { true }
            isHapticFeedbackEnabled = false
            overScrollMode = View.OVER_SCROLL_NEVER
            isFocusable = true
            isFocusableInTouchMode = true
            setBackgroundColor(0xFF0B1030.toInt())

            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                mediaPlaybackRequiresUserGesture = false
                setSupportMultipleWindows(false)
                javaScriptCanOpenWindowsAutomatically = false
                setSupportZoom(false)
                builtInZoomControls = false
                displayZoomControls = false
                allowFileAccess = false
                allowContentAccess = false
                cacheMode = WebSettings.LOAD_NO_CACHE
                mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                useWideViewPort = true
                loadWithOverviewMode = true
            }

            addJavascriptInterface(AstroWorldBridge(), "AstroWorldAndroid")

            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest,
                ): WebResourceResponse? {
                    return assetLoader.shouldInterceptRequest(request.url)
                }

                override fun shouldOverrideUrlLoading(
                    view: WebView,
                    request: WebResourceRequest,
                ): Boolean {
                    // Kid-safe sandbox: anything that is not our local origin is swallowed.
                    val blocked = request.url.host != APP_HOST
                    if (blocked) Log.i(TAG, "Blocked navigation to ${request.url}")
                    return blocked
                }
            }

            // Forward console output to Logcat so the game can be debugged over adb.
            webChromeClient = object : WebChromeClient() {
                override fun onConsoleMessage(message: ConsoleMessage): Boolean {
                    val text = "${message.message()} (${message.sourceId()}:${message.lineNumber()})"
                    when (message.messageLevel()) {
                        ConsoleMessage.MessageLevel.ERROR -> Log.e(WEB_TAG, text)
                        ConsoleMessage.MessageLevel.WARNING -> Log.w(WEB_TAG, text)
                        ConsoleMessage.MessageLevel.DEBUG -> Log.d(WEB_TAG, text)
                        else -> Log.i(WEB_TAG, text)
                    }
                    return true
                }
            }
        }

        setContentView(webView)
        webView.loadUrl(HOME_URL)
        webView.requestFocus()

        // Route the Back gesture/button into the game first; otherwise double-back to exit.
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript(
                    "(function(){ try { return typeof window.__handleAndroidBack === 'function' " +
                        "? Boolean(window.__handleAndroidBack()) : false; } catch (e) { return false; } })()"
                ) { result ->
                    if (result == "true") return@evaluateJavascript
                    val now = System.currentTimeMillis()
                    if (now - lastBackPressMs < DOUBLE_BACK_WINDOW_MS) {
                        finish()
                    } else {
                        lastBackPressMs = now
                        Toast.makeText(
                            this@MainActivity,
                            R.string.press_back_again,
                            Toast.LENGTH_SHORT
                        ).show()
                    }
                }
            }
        })

        // Silent Wi-Fi-only OTA check shortly after launch. Never reloads mid-play:
        // a freshly downloaded bundle is simply used on the next launch.
        ioScope.launch {
            delay(SILENT_CHECK_DELAY_MS)
            if (!otaUpdater.isWifiConnected()) return@launch
            val res = otaUpdater.checkAndApply { _, _ -> }
            if (res is OtaUpdater.UpdateResult.Updated) {
                notifyOta(
                    "updated_background",
                    "Update ${res.newVersion} downloaded — it will be used next time"
                )
            }
        }
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) enterImmersiveFullscreen()
    }

    override fun onPause() {
        webView.onPause()
        super.onPause()
    }

    override fun onResume() {
        super.onResume()
        webView.onResume()
    }

    override fun onDestroy() {
        ioScope.cancel()
        webView.destroy()
        super.onDestroy()
    }

    private fun enterImmersiveFullscreen() {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            // Draw into the camera notch area too (edge-to-edge in landscape).
            window.attributes = window.attributes.apply {
                layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            }
        }
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        controller.hide(WindowInsetsCompat.Type.systemBars())
    }

    /** Calls window.__onOtaStatus(state, message) on the UI thread if the page defines it. */
    private fun notifyOta(state: String, message: String) {
        val js = "window.__onOtaStatus && window.__onOtaStatus(" +
            "${JSONObject.quote(state)}, ${JSONObject.quote(message)});"
        runOnUiThread {
            if (!isFinishing && !isDestroyed) webView.evaluateJavascript(js, null)
        }
    }

    /** 2-tier offline resolver: verified OTA directory first -> baked APK assets/www/ fallback. */
    private inner class TwoTierAssetPathHandler : WebViewAssetLoader.PathHandler {
        override fun handle(path: String): WebResourceResponse? {
            // Strip query/fragment defensively; WebViewAssetLoader normally hands us a bare path.
            val bare = path.substringBefore('?').substringBefore('#')
            val cleanPath = bare.trimStart('/').ifEmpty { "index.html" }
            if (cleanPath.split('/').any { it == ".." }) return null
            val mime = guessMimeType(cleanPath)
            // Text types are UTF-8; binary types get no charset.
            val encoding = if (mime.startsWith("text/") || mime.endsWith("json") ||
                mime.endsWith("xml") || mime.endsWith("svg+xml")) "UTF-8" else null

            // Tier 1: verified OTA bundle in private app storage
            otaUpdater.resolveActiveFile(cleanPath)?.let { otaFile ->
                return WebResourceResponse(mime, encoding, FileInputStream(otaFile))
            }

            // Tier 2: guaranteed offline fallback baked into APK assets/www/ (nested dirs OK)
            return try {
                WebResourceResponse(mime, encoding, assets.open("www/$cleanPath"))
            } catch (_: Exception) {
                Log.w(TAG, "Asset not found: $cleanPath")
                null
            }
        }

        private fun guessMimeType(path: String): String {
            val ext = path.substringAfterLast('.', "").lowercase()
            return when (ext) {
                "html", "htm" -> "text/html"
                "js", "mjs" -> "text/javascript"
                "css" -> "text/css"
                "json", "map" -> "application/json"
                "webmanifest" -> "application/manifest+json"
                "svg" -> "image/svg+xml"
                "png" -> "image/png"
                "jpg", "jpeg" -> "image/jpeg"
                "webp" -> "image/webp"
                "gif" -> "image/gif"
                "ico" -> "image/x-icon"
                "woff2" -> "font/woff2"
                "woff" -> "font/woff"
                "ttf" -> "font/ttf"
                "otf" -> "font/otf"
                "wasm" -> "application/wasm"
                "mp3" -> "audio/mpeg"
                "ogg" -> "audio/ogg"
                "wav" -> "audio/wav"
                "txt" -> "text/plain"
                "md" -> "text/markdown"
                "xml" -> "application/xml"
                else -> "application/octet-stream"
            }
        }
    }

    /** JS bridge exposed to the game as window.AstroWorldAndroid. */
    private inner class AstroWorldBridge {

        /** JSON: {activeVersion, bundledVersion, usingOta, otaBaseUrl, appVersionName, appVersionCode} */
        @JavascriptInterface
        fun getVersionInfo(): String {
            val info = otaUpdater.getVersionInfo()
            return JSONObject().apply {
                put("activeVersion", info.activeVersion)
                put("bundledVersion", info.bundledVersion)
                put("usingOta", info.usingOta)
                put("otaBaseUrl", info.otaBaseUrl)
                put("appVersionName", BuildConfig.VERSION_NAME)
                put("appVersionCode", BuildConfig.VERSION_CODE)
            }.toString()
        }

        /** Explicit check from the settings screen; reports progress via window.__onOtaStatus. */
        @JavascriptInterface
        fun checkForUpdates() {
            ioScope.launch {
                val res = otaUpdater.checkAndApply { state, msg -> notifyOta(state, msg) }
                when (res) {
                    is OtaUpdater.UpdateResult.Updated -> {
                        notifyOta("updated", "Updated to version ${res.newVersion}! Reloading…")
                        delay(RELOAD_AFTER_UPDATE_MS)
                        runOnUiThread { if (!isFinishing) webView.loadUrl(HOME_URL) }
                    }
                    is OtaUpdater.UpdateResult.UpToDate ->
                        notifyOta("up_to_date", "You already have the latest version (${res.currentVersion})")
                    is OtaUpdater.UpdateResult.Error ->
                        notifyOta("error", res.message)
                }
            }
        }

        /** Discards any OTA bundle and serves the APK's built-in copy again, then reloads. */
        @JavascriptInterface
        fun rollbackToBundled() {
            ioScope.launch {
                otaUpdater.rollbackToBundled()
                notifyOta("rolled_back", "Restored the built-in version (${BuildConfig.BUNDLED_VERSION}). Reloading…")
                delay(RELOAD_AFTER_UPDATE_MS)
                runOnUiThread { if (!isFinishing) webView.loadUrl(HOME_URL) }
            }
        }

        @JavascriptInterface
        fun reload() {
            runOnUiThread { if (!isFinishing) webView.loadUrl(HOME_URL) }
        }

        @JavascriptInterface
        fun exitApp() {
            runOnUiThread { finish() }
        }

        @JavascriptInterface
        fun isWifiConnected(): Boolean = otaUpdater.isWifiConnected()
    }
}
