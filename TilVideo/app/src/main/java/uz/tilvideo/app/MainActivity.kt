package uz.tilvideo.app

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.speech.tts.TextToSpeech
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import java.util.concurrent.Executors

/**
 * Ilova interfeysi assets/www ichidagi HTML/JS da yozilgan.
 * Bu Activity WebView'ni ochadi va JS uchun "Native" ko'prigini beradi:
 * CORS cheklovisiz HTTP so'rovlar (YouTube subtitrlari, tarjima) shu orqali bajariladi.
 */
class MainActivity : Activity() {

    private lateinit var web: WebView
    private val pool = Executors.newFixedThreadPool(4)
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private var fullscreenView: View? = null
    private var pendingShared: String? = null
    private var tts: TextToSpeech? = null
    private var ttsReady = false

    companion object {
        private const val FILE_REQ = 41
        private const val HOME = "https://appassets.androidplatform.net/assets/www/index.html"
        private const val UA =
            "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36"
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        web = WebView(this)
        val root = FrameLayout(this)
        root.addView(web)
        setContentView(root)

        with(web.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            userAgentString = UA
        }

        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                loader.shouldInterceptRequest(request.url)

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val host = request.url.host ?: return false
                // Asosiy oynadagi tashqi havolalarni brauzerda ochamiz
                if (request.isForMainFrame && host != "appassets.androidplatform.net") {
                    startActivity(Intent(Intent.ACTION_VIEW, request.url))
                    return true
                }
                return false
            }

            override fun onPageFinished(view: WebView, url: String) {
                pendingShared?.let { deliverShared(it) }
                pendingShared = null
            }
        }

        web.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                webView: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams
            ): Boolean {
                fileCallback?.onReceiveValue(null)
                fileCallback = callback
                val i = Intent(Intent.ACTION_GET_CONTENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "*/*"
                }
                startActivityForResult(Intent.createChooser(i, "Subtitr fayli"), FILE_REQ)
                return true
            }

            override fun onShowCustomView(view: View, callback: CustomViewCallback) {
                fullscreenView = view
                (web.parent as FrameLayout).addView(view, FrameLayout.LayoutParams(-1, -1))
            }

            override fun onHideCustomView() {
                fullscreenView?.let { (web.parent as FrameLayout).removeView(it) }
                fullscreenView = null
            }
        }

        web.addJavascriptInterface(Bridge(), "Native")

        tts = TextToSpeech(this) { status -> ttsReady = status == TextToSpeech.SUCCESS }

        intent?.let { readShared(it) }
        web.loadUrl(HOME)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        readShared(intent)?.let { deliverShared(it); pendingShared = null }
    }

    private fun readShared(i: Intent): String? {
        if (i.action == Intent.ACTION_SEND) {
            pendingShared = i.getStringExtra(Intent.EXTRA_TEXT)
        }
        return pendingShared
    }

    private fun deliverShared(text: String) {
        web.evaluateJavascript("window.onSharedText && window.onSharedText(${JSONObject.quote(text)})", null)
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode == FILE_REQ) {
            val uri = data?.data
            fileCallback?.onReceiveValue(if (resultCode == RESULT_OK && uri != null) arrayOf(uri) else null)
            fileCallback = null
        } else {
            @Suppress("DEPRECATION")
            super.onActivityResult(requestCode, resultCode, data)
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (fullscreenView != null) {
            web.webChromeClient?.onHideCustomView(); return
        }
        web.evaluateJavascript("window.onBack ? window.onBack() : false") { r ->
            if (r != "true") {
                @Suppress("DEPRECATION")
                super.onBackPressed()
            }
        }
    }

    override fun onPause() {
        super.onPause()
        web.evaluateJavascript("window.onAppPause && window.onAppPause()", null)
    }

    override fun onDestroy() {
        pool.shutdownNow()
        tts?.shutdown()
        web.destroy()
        super.onDestroy()
    }

    inner class Bridge {
        /**
         * Asinxron HTTP so'rov. Natija window.__nativeCb(id, ok, status, body) orqali qaytadi.
         * headersJson: {"Header":"qiymat"}; body bo'sh bo'lmasa POST yuboriladi.
         */
        @JavascriptInterface
        fun request(id: String, url: String, method: String, headersJson: String?, body: String?) {
            pool.execute {
                var ok = false
                var status = 0
                var text: String
                try {
                    val conn = URL(url).openConnection() as HttpURLConnection
                    conn.connectTimeout = 15000
                    conn.readTimeout = 20000
                    conn.requestMethod = method.ifBlank { "GET" }
                    conn.setRequestProperty("User-Agent", UA)
                    conn.setRequestProperty("Accept-Language", "en-US,en;q=0.9")
                    if (!headersJson.isNullOrBlank()) {
                        val h = JSONObject(headersJson)
                        h.keys().forEach { k -> conn.setRequestProperty(k, h.getString(k)) }
                    }
                    if (!body.isNullOrEmpty()) {
                        conn.doOutput = true
                        conn.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
                    }
                    status = conn.responseCode
                    val stream = if (status in 200..299) conn.inputStream else conn.errorStream
                    text = stream?.let { s ->
                        BufferedReader(InputStreamReader(s, Charsets.UTF_8)).use { it.readText() }
                    } ?: ""
                    ok = status in 200..299
                    conn.disconnect()
                } catch (e: Exception) {
                    text = e.toString()
                }
                val js = "window.__nativeCb(${JSONObject.quote(id)},$ok,$status,${JSONObject.quote(text)})"
                web.post { web.evaluateJavascript(js, null) }
            }
        }

        /** So'zni talaffuz qilish (Android TextToSpeech) */
        @JavascriptInterface
        fun speak(text: String, lang: String) {
            runOnUiThread {
                val t = tts ?: return@runOnUiThread
                if (!ttsReady) return@runOnUiThread
                t.language = Locale.forLanguageTag(lang)
                t.speak(text, TextToSpeech.QUEUE_FLUSH, null, "w")
            }
        }

        @JavascriptInterface
        fun openExternal(url: String) {
            runOnUiThread { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
        }
    }
}
