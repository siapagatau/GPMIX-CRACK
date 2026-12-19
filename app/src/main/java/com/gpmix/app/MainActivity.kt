package com.gpmix.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.AlertDialog
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Typeface
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.net.Uri
import android.os.Bundle
import android.util.Base64
import android.util.TypedValue
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.view.inputmethod.EditorInfo
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.File

class MainActivity : AppCompatActivity(), Host {

    private lateinit var store: Store
    private lateinit var engine: AudioEngine
    private lateinit var player: PlayerCtl
    private lateinit var adblock: AdBlocker
    private lateinit var bridge: EngineBridge

    private lateinit var root: FrameLayout
    private lateinit var browser: WebView
    private lateinit var mixer: WebView
    private lateinit var urlField: EditText
    private lateinit var adButton: TextView
    private lateinit var dock: DockView

    private var customView: View? = null
    private var customCb: WebChromeClient.CustomViewCallback? = null
    private var mixerOpen = false
    private var pickKind = "lyrics"

    @Volatile private var currentHost: String = ""
    private val assetCache = HashMap<String, String>()
    private var micRec: AudioRecord? = null

    private val homeUrl = "file:///android_asset/home.html"

    // ---------------------------------------------------------------- pemilih file
    private val audioPicker = registerForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris ->
        if (uris.isNotEmpty()) {
            for (u in uris) {
                try { contentResolver.takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION) } catch (_: Exception) {}
            }
            Thread { player.addUris(uris) }.start()
        }
    }
    private val folderPicker = registerForActivityResult(ActivityResultContracts.OpenDocumentTree()) { uri ->
        if (uri != null) Thread { player.addTree(uri) }.start()
    }
    private val padPicker = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) {
            try { contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION) } catch (_: Exception) {}
            dock.onPadPicked(uri)
        }
    }
    private val recTreePicker = registerForActivityResult(ActivityResultContracts.OpenDocumentTree()) { uri ->
        if (uri != null) {
            try {
                contentResolver.takePersistableUriPermission(
                    uri, Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                )
            } catch (_: Exception) {}
            store.prefs.edit().putString("rec_tree", uri.toString()).apply()
            runJs("window.AM&&AM.recFolderDone&&AM.recFolderDone(1)")
        } else runJs("window.AM&&AM.recFolderDone&&AM.recFolderDone(0)")
    }
    private val projectionLauncher = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        val data = res.data
        if (res.resultCode == RESULT_OK && data != null) {
            val i = Intent(this, KeepAliveService::class.java)
            i.action = KeepAliveService.ACTION_CAPTURE_START
            i.putExtra("code", res.resultCode)
            i.putExtra("data", data)
            ContextCompat.startForegroundService(this, i)
            browser.visibility = View.GONE
            root.postDelayed({ reloadMixer() }, 800)
            openMixer()
        } else toast("Izin rekam layar tidak diberikan")
    }
    private val textPicker = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) {
            try {
                val text = contentResolver.openInputStream(uri)?.use { it.readBytes().take(2_000_000).toByteArray().toString(Charsets.UTF_8) } ?: ""
                val q = JSONObject.quote(text)
                if (pickKind == "lyrics") runJs("window.onLyrics&&window.onLyrics($q)")
                else runJs("window.AM&&AM.sceneImported&&AM.sceneImported($q)")
            } catch (e: Exception) {
                toast("Gagal membaca file")
            }
        }
    }

    // ---------------------------------------------------------------- siklus hidup
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        store = Store(this)
        engine = AudioEngine(this)
        player = PlayerCtl(this, this, engine)
        adblock = AdBlocker(this)
        adblock.loadAsync()

        AppCapture.engine = engine
        val pf = store.prefs
        engine.configure(
            pf.getInt("cfg_mode", 1), pf.getInt("cfg_preset", 2), pf.getInt("cfg_usage", 0), pf.getInt("cfg_ob", 0),
            pf.getInt("cfg_mq", 0), pf.getInt("cfg_ad", 1) == 1, pf.getInt("cfg_cpu", 0), pf.getInt("cfg_block", 0)
        )
        engine.onConfigChange = {
            pf.edit().putInt("cfg_mode", engine.bufMode).putInt("cfg_preset", engine.micPreset)
                .putInt("cfg_usage", engine.usageIdx).putInt("cfg_ob", engine.outBursts).putInt("cfg_mq", engine.micQueue)
                .putInt("cfg_ad", if (engine.adaptive) 1 else 0).putInt("cfg_cpu", engine.cpuMode).apply()
        }
        engine.setSampleRate(store.prefs.getInt("sr", 48000))
        engine.setBrowserBufferMs(when (store.prefs.getInt("browserbuf", 0)) { 0 -> 80; 1 -> 160; 2 -> 300; else -> 500 })

        bridge = EngineBridge(this, engine, store, player, this)

        buildUi()
        engine.start()
        ensureMicPermission()
        startKeepAlive()

        val startUrl = intent?.data?.toString()
        if (startUrl != null) browser.loadUrl(startUrl) else browser.loadUrl(homeUrl)

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                when {
                    customView != null -> hideCustom()
                    mixerOpen -> closeMixer()
                    browser.canGoBack() -> browser.goBack()
                    else -> finish()
                }
            }
        })
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        intent.data?.toString()?.let { browser.loadUrl(it) }
    }

    override fun onDestroy() {
        dock.stop()
        stopService(Intent(this, KeepAliveService::class.java))
        stopMicTap()
        engine.stop()
        player.shutdown()
        try { browser.destroy() } catch (_: Exception) {}
        try { mixer.destroy() } catch (_: Exception) {}
        super.onDestroy()
    }

    private fun ensureMicPermission() {
        val need = ArrayList<String>()
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            need.add(Manifest.permission.RECORD_AUDIO)
        }
        if (android.os.Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            need.add(Manifest.permission.POST_NOTIFICATIONS)
        }
        if (need.isNotEmpty()) ActivityCompat.requestPermissions(this, need.toTypedArray(), 1)
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        startKeepAlive() // jenis service menyesuaikan izin mikrofon yang baru diberikan
    }

    private fun startKeepAlive() {
        try {
            ContextCompat.startForegroundService(this, Intent(this, KeepAliveService::class.java))
        } catch (_: Exception) {
        }
    }

    // ---------------------------------------------------------------- UI
    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()

    private fun barButton(label: String, minW: Int = 40, onClick: () -> Unit): TextView {
        val t = TextView(this)
        t.text = label
        t.setTextColor(Color.WHITE)
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
        t.gravity = Gravity.CENTER
        t.setTypeface(null, Typeface.BOLD)
        t.minWidth = dp(minW)
        t.setPadding(dp(8), 0, dp(8), 0)
        t.setBackgroundColor(Color.parseColor("#4A4A50"))
        val lp = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(36))
        lp.setMargins(dp(3), 0, dp(3), 0)
        t.layoutParams = lp
        t.setOnClickListener { onClick() }
        return t
    }

    @SuppressLint("SetJavaScriptEnabled", "ClickableViewAccessibility")
    private fun buildUi() {
        root = FrameLayout(this)
        root.setBackgroundColor(Color.parseColor("#38383C"))

        val column = LinearLayout(this)
        column.orientation = LinearLayout.VERTICAL

        val bar = LinearLayout(this)
        bar.orientation = LinearLayout.HORIZONTAL
        bar.gravity = Gravity.CENTER_VERTICAL
        bar.setBackgroundColor(Color.parseColor("#2D2D31"))
        bar.setPadding(dp(4), dp(6), dp(4), dp(6))

        bar.addView(barButton("◀", 36) { if (browser.canGoBack()) browser.goBack() })
        bar.addView(barButton("⌂", 36) { browser.loadUrl(homeUrl) })

        urlField = EditText(this)
        urlField.setSingleLine(true)
        urlField.setTextColor(Color.WHITE)
        urlField.setHintTextColor(Color.parseColor("#909098"))
        urlField.hint = "Cari atau ketik alamat"
        urlField.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
        urlField.setBackgroundColor(Color.parseColor("#1E1E22"))
        urlField.setPadding(dp(10), 0, dp(10), 0)
        urlField.imeOptions = EditorInfo.IME_ACTION_GO
        urlField.inputType = android.text.InputType.TYPE_CLASS_TEXT or android.text.InputType.TYPE_TEXT_VARIATION_URI
        urlField.layoutParams = LinearLayout.LayoutParams(0, dp(36), 1f).also { it.setMargins(dp(3), 0, dp(3), 0) }
        urlField.setOnEditorActionListener { _, actionId, event ->
            if (actionId == EditorInfo.IME_ACTION_GO || (event != null && event.keyCode == KeyEvent.KEYCODE_ENTER)) {
                go(urlField.text.toString()); true
            } else false
        }
        bar.addView(urlField)

        bar.addView(barButton("★", 34) { addBookmark() })
        adButton = barButton("AD", 38) { toggleAdblock() }
        bar.addView(adButton)
        bar.addView(barButton("MIXER", 60) { openMixer() })

        column.addView(bar, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))

        browser = WebView(this)
        setupBrowser(browser)
        column.addView(browser, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        dock = DockView(this, engine, store)
        column.addView(dock.view, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        root.addView(column, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))

        mixer = WebView(this)
        setupMixer(mixer)
        mixer.visibility = View.GONE
        root.addView(mixer, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))

        setContentView(root)
        refreshAdButton()
    }

    // ---------------------------------------------------------------- browser
    @SuppressLint("SetJavaScriptEnabled")
    private fun setupBrowser(w: WebView) {
        val s = w.settings
        s.javaScriptEnabled = true
        s.domStorageEnabled = true
        s.mediaPlaybackRequiresUserGesture = false
        s.loadWithOverviewMode = true
        s.useWideViewPort = true
        s.setSupportZoom(true)
        s.builtInZoomControls = true
        s.displayZoomControls = false
        s.mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
        s.userAgentString = s.userAgentString.replace("; wv", "").replace("Version/4.0 ", "")
        w.addJavascriptInterface(GpkJs(), "GPNativeGpk")

        w.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                val url = request.url
                val path = url.path ?: ""
                if (path.startsWith("/__gpk_")) return gpkResponse(url)
                if (!request.isForMainFrame && adblockOn(currentHost) && adblock.isBlockedHost(url.host)) {
                    return adblock.emptyResponse()
                }
                return null
            }

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val u = request.url
                if (u.scheme == "gpmark") {
                    handleMark(u)
                    return true
                }
                if (u.scheme == "http" || u.scheme == "https" || u.scheme == "file" || u.scheme == "about") return false
                return try {
                    startActivity(Intent(Intent.ACTION_VIEW, u)); true
                } catch (_: Exception) { true }
            }

            override fun onPageStarted(view: WebView, url: String, favicon: Bitmap?) {
                currentHost = Uri.parse(url).host ?: ""
                if (!url.startsWith("file:")) urlField.setText(url)
                refreshAdButton()
                injectScripts(view, url)
            }

            override fun onPageFinished(view: WebView, url: String) {
                if (url.startsWith(homeUrl)) {
                    urlField.setText("")
                    view.evaluateJavascript("gpkMarks(${store.bookmarks()})", null)
                } else {
                    injectScripts(view, url)
                }
            }
        }

        w.webChromeClient = object : WebChromeClient() {
            override fun onShowCustomView(view: View, callback: WebChromeClient.CustomViewCallback) {
                if (customView != null) { callback.onCustomViewHidden(); return }
                customView = view
                customCb = callback
                root.addView(view, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
                window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_FULLSCREEN or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                if (mixerOpen) mixer.bringToFront()
            }

            override fun onHideCustomView() { hideCustom() }
        }
    }

    private fun hideCustom() {
        val v = customView ?: return
        root.removeView(v)
        customView = null
        customCb?.onCustomViewHidden()
        customCb = null
        window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_VISIBLE
    }

    private fun asset(name: String): String = synchronized(assetCache) {
        assetCache.getOrPut(name) {
            try { assets.open(name).bufferedReader().use { it.readText() } } catch (_: Exception) { "" }
        }
    }

    private fun injectScripts(view: WebView, url: String) {
        if (url.startsWith("file:") || url.startsWith("about:")) return
        val host = Uri.parse(url).host ?: ""
        val list = ArrayList<String>()
        list += "gpk_shim.js"
        list += "browser_kb.js"
        list += "browser_limiter.js"
        list += "browser_audio_hook.js"
        list += "browser_mic.js"
        if (host == "youtube.com" || host.endsWith(".youtube.com")) {
            list += "youtube_keepalive.js"
            if (adblockOn(host)) list += "youtube_adblock.js"
        }
        for (n in list) {
            val code = asset(n)
            if (code.isNotEmpty()) view.evaluateJavascript(code, null)
        }
    }

    private fun gpkResponse(url: Uri): WebResourceResponse {
        val p = url.path ?: ""
        return when (p) {
            "/__gpk_ping" -> textResp("gpk1")
            "/__gpk_pcm" -> {
                val d = url.getQueryParameter("d")
                if (d != null) {
                    try { engine.pushBrowserPcm(Base64.decode(d, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)) } catch (_: Exception) {}
                }
                textResp("gpk1")
            }
            "/__gpk_worklet.js" -> textResp(asset("browser_worklet.js"), "application/javascript")
            "/__gpk_sender.js" -> textResp(asset("browser_limiter.js") + "\n" + asset("browser_sender.js"), "application/javascript")
            "/__gpk_mic" -> micResponse(url)
            else -> WebResourceResponse("text/plain", "utf-8", 404, "Not Found", corsHeaders(), ByteArrayInputStream(ByteArray(0)))
        }
    }

    private fun corsHeaders(): Map<String, String> =
        mapOf("Access-Control-Allow-Origin" to "*", "Cache-Control" to "no-store")

    private fun textResp(body: String, mime: String = "text/plain"): WebResourceResponse =
        WebResourceResponse(mime, "utf-8", 200, "OK", corsHeaders(), ByteArrayInputStream(body.toByteArray(Charsets.UTF_8)))

    @Synchronized
    private fun micResponse(url: Uri): WebResourceResponse {
        if (url.getQueryParameter("stop") != null) {
            stopMicTap()
            return textResp("ok")
        }
        val denied = WebResourceResponse("text/plain", "utf-8", 403, "Forbidden", corsHeaders(), ByteArrayInputStream(ByteArray(0)))
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) return denied
        if (micRec == null) {
            try {
                val min = AudioRecord.getMinBufferSize(48000, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
                @SuppressLint("MissingPermission")
                val r = AudioRecord(MediaRecorder.AudioSource.MIC, 48000, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, maxOf(min, 19200))
                if (r.state != AudioRecord.STATE_INITIALIZED) { r.release(); return denied }
                r.startRecording()
                micRec = r
            } catch (_: Exception) {
                return denied
            }
        }
        val rec = micRec ?: return denied
        val buf = ShortArray(4800)
        val n = rec.read(buf, 0, buf.size, AudioRecord.READ_NON_BLOCKING).coerceAtLeast(0)
        val bytes = ByteArray(n * 2)
        for (i in 0 until n) {
            bytes[i * 2] = (buf[i].toInt() and 0xff).toByte()
            bytes[i * 2 + 1] = ((buf[i].toInt() shr 8) and 0xff).toByte()
        }
        return WebResourceResponse("application/octet-stream", null, 200, "OK", corsHeaders(), ByteArrayInputStream(bytes))
    }

    @Synchronized
    private fun stopMicTap() {
        try { micRec?.stop(); micRec?.release() } catch (_: Exception) {}
        micRec = null
    }

    /** Jalur cadangan: PCM dikirim sebagai teks "pcm:<base64>". */
    inner class GpkJs {
        @JavascriptInterface
        fun postMessage(msg: String) {
            if (msg.startsWith("pcm:")) {
                try { engine.pushBrowserPcm(Base64.decode(msg.substring(4), Base64.DEFAULT)) } catch (_: Exception) {}
            }
        }
    }

    // ---------------------------------------------------------------- adblock per situs
    private fun adblockOff(): MutableSet<String> =
        HashSet(store.prefs.getStringSet("adblock_off", emptySet()) ?: emptySet())

    private fun adblockOn(host: String) = host.isEmpty() || !adblockOff().contains(host)

    private fun toggleAdblock() {
        val h = currentHost
        if (h.isEmpty()) { toast("Buka sebuah situs dulu"); return }
        val set = adblockOff()
        if (set.contains(h)) set.remove(h) else set.add(h)
        store.prefs.edit().putStringSet("adblock_off", set).apply()
        refreshAdButton()
        toast(if (set.contains(h)) "Pemblokir iklan mati di $h" else "Pemblokir iklan nyala di $h")
        browser.reload()
    }

    private fun refreshAdButton() {
        val on = adblockOn(currentHost)
        adButton.setBackgroundColor(Color.parseColor(if (on) "#2E7D32" else "#A02828"))
    }

    // ---------------------------------------------------------------- navigasi dan bookmark
    private fun go(input: String) {
        val t = input.trim()
        if (t.isEmpty()) return
        val url = when {
            t.startsWith("http://") || t.startsWith("https://") -> t
            !t.contains(' ') && t.contains('.') -> "https://$t"
            else -> "https://www.google.com/search?q=" + Uri.encode(t)
        }
        browser.loadUrl(url)
        urlField.clearFocus()
    }

    private fun addBookmark() {
        val url = browser.url ?: return
        if (url.startsWith("file:")) { toast("Buka sebuah situs dulu"); return }
        val title = (browser.title ?: Uri.parse(url).host ?: "Situs").take(24)
        val a = store.bookmarks()
        a.put(JSONObject().put("t", title).put("u", url).put("g", title.take(1).uppercase()))
        store.saveBookmarks(a)
        toast("Ditambahkan ke beranda")
    }

    private fun handleMark(u: Uri) {
        val segs = u.pathSegments
        when (u.host) {
            "edit" -> segs.firstOrNull()?.toIntOrNull()?.let { editMark(it) }
            "move" -> if (segs.size >= 2) {
                val from = segs[0].toIntOrNull()
                val to = segs[1].toIntOrNull()
                if (from != null && to != null) moveMark(from, to)
            }
        }
    }

    private fun moveMark(from: Int, to: Int) {
        val a = store.bookmarks()
        val list = ArrayList<JSONObject>()
        for (i in 0 until a.length()) list.add(a.getJSONObject(i))
        if (from !in list.indices || to !in list.indices) return
        list.add(to, list.removeAt(from))
        store.saveBookmarks(JSONArray(list))
        browser.evaluateJavascript("gpkMarks(${store.bookmarks()})", null)
    }

    private fun editMark(i: Int) {
        val a = store.bookmarks()
        if (i !in 0 until a.length()) return
        val o = a.getJSONObject(i)
        val box = LinearLayout(this)
        box.orientation = LinearLayout.VERTICAL
        box.setPadding(dp(20), dp(8), dp(20), 0)
        val name = EditText(this).also { it.setText(o.optString("t")); it.hint = "Nama" }
        val addr = EditText(this).also { it.setText(o.optString("u")); it.hint = "Alamat" }
        box.addView(name)
        box.addView(addr)
        AlertDialog.Builder(this)
            .setTitle("Ubah bookmark")
            .setView(box)
            .setPositiveButton("Simpan") { _, _ ->
                val t = name.text.toString().trim().ifEmpty { o.optString("t") }
                val u = addr.text.toString().trim()
                if (u.startsWith("http://") || u.startsWith("https://")) {
                    o.put("t", t).put("u", u).put("g", t.take(1).uppercase())
                    store.saveBookmarks(a)
                    browser.evaluateJavascript("gpkMarks(${store.bookmarks()})", null)
                } else toast("Alamat harus diawali http:// atau https://")
            }
            .setNeutralButton("Hapus") { _, _ ->
                val list = ArrayList<JSONObject>()
                for (k in 0 until a.length()) if (k != i) list.add(a.getJSONObject(k))
                store.saveBookmarks(JSONArray(list))
                browser.evaluateJavascript("gpkMarks(${store.bookmarks()})", null)
            }
            .setNegativeButton("Batal", null)
            .show()
    }

    // ---------------------------------------------------------------- mixer
    @SuppressLint("SetJavaScriptEnabled")
    private fun setupMixer(w: WebView) {
        val s = w.settings
        s.javaScriptEnabled = true
        s.domStorageEnabled = true
        s.allowFileAccess = true
        s.allowFileAccessFromFileURLs = false
        s.allowUniversalAccessFromFileURLs = false
        w.setBackgroundColor(Color.TRANSPARENT)
        w.addJavascriptInterface(bridge, "GPNative")
        w.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean = true
            override fun onPageFinished(view: WebView, url: String) {
                view.evaluateJavascript("window.__gpkHidden=${!mixerOpen}", null)
            }
        }
        w.loadUrl("file:///android_asset/mixer/app.html")
    }

    private fun openMixer() {
        ensureMicPermission()
        mixerOpen = true
        mixer.visibility = View.VISIBLE
        mixer.bringToFront()
        mixer.evaluateJavascript("window.__gpkHidden=false", null)
        mixer.requestFocus()
    }

    // ---------------------------------------------------------------- Host
    override fun toast(msg: String) {
        runOnUiThread { Toast.makeText(this, msg, Toast.LENGTH_SHORT).show() }
    }

    override fun closeMixer() {
        runOnUiThread {
            mixerOpen = false
            mixer.visibility = View.GONE
            mixer.evaluateJavascript("window.__gpkHidden=true", null)
        }
    }

    override fun runJs(code: String) {
        runOnUiThread { mixer.evaluateJavascript(code, null) }
    }

    override fun pickAudio() {
        runOnUiThread { audioPicker.launch(arrayOf("audio/*")) }
    }

    private fun reloadMixer() {
        mixer.loadUrl("file:///android_asset/mixer/app.html")
    }

    override fun pickRecFolder() {
        runOnUiThread { recTreePicker.launch(null) }
    }

    override fun setAppCapture(on: Boolean) {
        runOnUiThread {
            if (on) {
                if (android.os.Build.VERSION.SDK_INT < 29) { toast("App Capture butuh Android 10 atau lebih baru"); return@runOnUiThread }
                AlertDialog.Builder(this)
                    .setTitle("App Capture")
                    .setMessage(
                        "Suara aplikasi lain (misalnya pemutar musik) akan masuk ke mixer lewat channel Browser. " +
                            "Android akan meminta izin rekam layar, tetapi hanya suaranya yang dipakai; layar tidak direkam.\n\n" +
                            "Kecilkan volume media HP supaya suara aplikasi tidak terdengar dobel."
                    )
                    .setPositiveButton("Lanjut") { _, _ ->
                        val mpm = getSystemService(MEDIA_PROJECTION_SERVICE) as android.media.projection.MediaProjectionManager
                        projectionLauncher.launch(mpm.createScreenCaptureIntent())
                    }
                    .setNegativeButton("Batal", null)
                    .show()
            } else {
                val i = Intent(this, KeepAliveService::class.java)
                i.action = KeepAliveService.ACTION_CAPTURE_STOP
                ContextCompat.startForegroundService(this, i)
                AppCapture.stop()
                browser.visibility = View.VISIBLE
                root.postDelayed({ reloadMixer(); startKeepAlive() }, 500)
            }
        }
    }

    /** Setelah rekaman berhenti: tanya nama (bila diminta), lalu pindahkan ke folder pilihan. */
    override fun finishRecording(path: String, ask: Boolean) {
        runOnUiThread {
            val file = File(path)
            if (!file.exists()) return@runOnUiThread
            if (!ask) { exportRecording(file); return@runOnUiThread }
            val input = EditText(this)
            input.setText(file.nameWithoutExtension)
            AlertDialog.Builder(this)
                .setTitle("Simpan rekaman sebagai")
                .setView(input)
                .setCancelable(false)
                .setPositiveButton("Simpan") { _, _ ->
                    val clean = input.text.toString().trim().replace(Regex("[\\\\/:*?\"<>|]"), "_")
                    var target = file
                    if (clean.isNotEmpty() && clean != file.nameWithoutExtension) {
                        val dest = File(file.parentFile, "$clean.wav")
                        if (!dest.exists() && file.renameTo(dest)) target = dest
                    }
                    exportRecording(target)
                }
                .setNegativeButton("Nama bawaan") { _, _ -> exportRecording(file) }
                .show()
        }
    }

    private fun exportRecording(file: File) {
        val tree = store.prefs.getString("rec_tree", null)
        if (tree == null) { toast("Tersimpan: ${file.name}"); return }
        Thread {
            try {
                val treeUri = Uri.parse(tree)
                val parent = android.provider.DocumentsContract.buildDocumentUriUsingTree(
                    treeUri, android.provider.DocumentsContract.getTreeDocumentId(treeUri)
                )
                val doc = android.provider.DocumentsContract.createDocument(contentResolver, parent, "audio/wav", file.name)
                    ?: throw java.io.IOException("tidak bisa membuat file")
                contentResolver.openOutputStream(doc)?.use { out -> file.inputStream().use { it.copyTo(out) } }
                file.delete()
                toast("Tersimpan di folder pilihan: ${file.name}")
            } catch (e: Exception) {
                toast("Gagal menyalin ke folder pilihan; file ada di folder app")
            }
        }.start()
    }

    fun pickPadFile() {
        runOnUiThread { padPicker.launch(arrayOf("audio/*")) }
    }

    override fun dockInserts(json: String) {
        runOnUiThread { dock.setInserts(json) }
    }

    override fun pickAudioFolder() {
        runOnUiThread { folderPicker.launch(null) }
    }

    override fun pickText(kind: String) {
        pickKind = kind
        runOnUiThread { textPicker.launch(arrayOf("*/*")) }
    }

    override fun shareFile(path: String, mime: String, title: String) {
        runOnUiThread {
            try {
                val uri = FileProvider.getUriForFile(this, "$packageName.files", File(path))
                val i = Intent(Intent.ACTION_SEND)
                i.type = mime
                i.putExtra(Intent.EXTRA_STREAM, uri)
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                startActivity(Intent.createChooser(i, title))
            } catch (e: Exception) {
                toast("Tidak bisa membagikan file")
            }
        }
    }

    override fun openFile(path: String, mime: String) {
        runOnUiThread {
            try {
                val uri = FileProvider.getUriForFile(this, "$packageName.files", File(path))
                val i = Intent(Intent.ACTION_VIEW)
                i.setDataAndType(uri, mime)
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                startActivity(i)
            } catch (e: Exception) {
                toast("Tidak ada aplikasi pemutar")
            }
        }
    }
}
