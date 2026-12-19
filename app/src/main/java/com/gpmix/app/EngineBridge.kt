package com.gpmix.app

import android.content.Context
import android.net.Uri
import android.os.Environment
import android.webkit.JavascriptInterface
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

/**
 * Implementasi kontrak AndroidEngine. JS memanggil GPNative.call(nama, argsJson) lewat shim.js;
 * hasilnya selalu teks JSON (nilai tunggal), jadi tipe argumen tidak bergantung konversi WebView.
 */
class EngineBridge(
    private val ctx: Context,
    private val engine: AudioEngine,
    private val store: Store,
    private val player: PlayerCtl,
    private val host: Host
) {
    private val prefs get() = store.prefs

    private val recSources = intArrayOf(4, 0, 1, 9, 2, 3, 10, 14) // urutan daftar di tab Rekam
    private val recDir: File
        get() = File(ctx.getExternalFilesDir(Environment.DIRECTORY_MUSIC) ?: ctx.filesDir, "GPMix").apply { mkdirs() }

    private fun chOf(v: Any?): Int = (v as? Number)?.toInt() ?: -1
    private fun dbl(a: JSONArray, i: Int, def: Double = 0.0): Double {
        if (a.isNull(i)) return def
        val v = a.opt(i)
        return when (v) {
            is Number -> v.toDouble()
            is String -> v.toDoubleOrNull() ?: def
            is Boolean -> if (v) 1.0 else 0.0
            else -> def
        }
    }
    private fun bool(a: JSONArray, i: Int): Boolean {
        if (a.isNull(i)) return false
        val v = a.opt(i)
        return when (v) {
            is Boolean -> v
            is Number -> v.toDouble() != 0.0
            is String -> v == "1" || v == "true"
            else -> false
        }
    }
    private fun str(a: JSONArray, i: Int): String = if (a.isNull(i)) "" else a.optString(i, "")

    private fun out(v: Any?): String = when (v) {
        null -> "null"
        is String -> JSONObject.quote(v)
        is Boolean, is Number -> v.toString()
        else -> JSONObject.quote(v.toString())
    }

    @JavascriptInterface
    fun call(name: String, argsJson: String): String {
        return try {
            out(dispatch(name, JSONArray(argsJson)))
        } catch (e: Exception) {
            "null"
        }
    }

    private fun dispatch(name: String, a: JSONArray): Any? {
        when (name) {
            // ------------------------------------------------ mixer inti
            "setFader" -> engine.setFader(a.optInt(0), dbl(a, 1))
            "setGain" -> engine.setGain(a.optInt(0), dbl(a, 1))
            "setMute" -> engine.setMute(a.optInt(0), bool(a, 1))
            "setSolo" -> engine.setSolo(a.optInt(0), bool(a, 1))
            "setPan" -> engine.setPan(a.optInt(0), dbl(a, 1))
            "setStereoPan" -> engine.setStereoPan(a.optInt(0), bool(a, 1), dbl(a, 2, -100.0), dbl(a, 3, 100.0))
            "setSendDb" -> engine.setSend(a.optInt(0), a.optInt(1), dbl(a, 2, -60.0))
            "setSendMute" -> engine.setSendMute(a.optInt(0), a.optInt(1), bool(a, 2))
            "setSendPre" -> engine.setSendPre(a.optInt(0), a.optInt(1), bool(a, 2))
            "setMicSource" -> engine.setMicSource(a.optInt(0), a.optInt(1, -1))
            "setInsertOn" -> engine.setInsertOn(str(a, 0), bool(a, 1))
            "setParam" -> engine.setParam(str(a, 0), str(a, 1), dbl(a, 2))
            "setInsertOrder" -> engine.setInsertOrder(a.optInt(0), str(a, 1))
            "setDuckKey" -> engine.setDuckKey(a.optInt(0), a.optInt(1, -1))
            "setFadeMs" -> engine.setFadeMs(dbl(a, 0, 20.0))
            "setLiveFx" -> engine.setLiveFx(bool(a, 0))
            "setGuestInput" -> engine.setInputSource(2, a.optInt(0, -1))
            "setGuest2Input" -> engine.setInputSource(3, a.optInt(0, -1))
            "setDockInserts" -> host.dockInserts(str(a, 0))
            "addInsert", "setInsertRemoved", "setHarmKey", "setAuxNames", "setRoomSend", "faderLocks",
            "setUndoState", "panelState", "sendMutes_", "browserFaderChanged", "padFaderChanged" -> {}
            "playerFaderChanged" -> {}
            "mutes" -> return engine.mutes()
            "sendMutes" -> return ""
            "solos" -> return engine.solos()
            "meters" -> return engine.meters()
            "harmony" -> return engine.harmonyCsv()
            "maxInputs" -> return engine.inputCount()
            "tempo" -> return TempoState.bpm
            "remoteOut" -> {}

            // ------------------------------------------------ audio / perangkat
            "setSampleRate" -> { engine.setSampleRate(a.optInt(0, 48000)); prefs.edit().putInt("sr", a.optInt(0, 48000)).apply() }
            "sampleRateInfo" -> return JSONObject().put("sel", engine.sampleRate)
                .put("list", JSONArray(listOf(44100, 48000))).toString()
            "setBufferSamples" -> engine.setBufferSamples(a.optInt(0, 0))
            "setBuffer" -> engine.setBufferConfig(a.optInt(0, 0), a.optInt(1, 0), bool(a, 2))
            "bufferMode" -> return engine.bufMode
            "restartAudio" -> { if (a.length() > 0 && !a.isNull(0)) engine.setBufferMode(a.optInt(0, 1)) else engine.restart() }
            "stats" -> return statsJson()
            "calStatus" -> return calJson()
            "calibrate" -> engine.startCalibration()
            "startLatencyTest" -> engine.startLatencyTest()
            "usbSettings" -> return usbJson()
            "setCpuPriority" -> engine.setCpuMode(a.optInt(0, 0))
            "setPreset" -> engine.setMicPreset(a.optInt(0, 0))
            "setUsage" -> engine.setUsage(a.optInt(0, 0))
            "setUsbDirect", "setUsbAuto", "setUsbLock", "setOutPairs", "setGuestPairs",
            "setMaonoRoute" -> {}
            "setBrowserBuf" -> {
                prefs.edit().putInt("browserbuf", a.optInt(0)).apply()
                engine.setBrowserBufferMs(browserBufMs(a.optInt(0)))
            }
            "getBrowserBuf" -> return prefs.getInt("browserbuf", 0)

            // ------------------------------------------------ meter
            "loudness" -> return engine.loudnessCsv()
            "loudnessReset" -> engine.loudnessReset()
            "setLoudnessOn" -> engine.setLoudnessOn(bool(a, 0))
            "setScopeSrc" -> engine.setScopeSrc(a.optInt(0, -1))
            "scope" -> return engine.scopeBase64(a.optInt(0, 4096))

            // ------------------------------------------------ pemutar
            "playerCmd" -> player.command(str(a, 0), dbl(a, 1))
            "playerState" -> return player.state()
            "pickLyrics" -> host.pickText("lyrics")

            // ------------------------------------------------ preset dan scene
            "presetPath" -> return store.presetPath()
            "presetList" -> return store.presetList(str(a, 0))
            "presetGet" -> return store.presetGet(str(a, 0), str(a, 1))
            "presetPut" -> return store.presetPut(str(a, 0), str(a, 1), str(a, 2))
            "presetDelete" -> return store.presetDelete(str(a, 0), str(a, 1))
            "sceneApplied" -> {}
            "sceneReset" -> {}
            "sceneExport" -> exportScene(str(a, 0), str(a, 1))
            "sceneImport" -> host.pickText("scene")
            "dockLayout" -> return prefs.getString("dock", "") ?: ""
            "setDockLayout" -> prefs.edit().putString("dock", str(a, 0)).apply()

            // ------------------------------------------------ rekam
            "recStart" -> return recStart(a.optInt(0))
            "recStop" -> return recStop()
            "recStatus" -> return recStatusJson()
            "recFolder" -> return recFolderJson()
            "recSetAsk" -> prefs.edit().putBoolean("recask", bool(a, 0)).apply()
            "recPickFolder" -> host.pickRecFolder()
            "recClearFolder" -> {
                prefs.edit().remove("rec_tree").apply()
                host.runJs("window.AM&&AM.recFolderDone&&AM.recFolderDone(1)")
            }
            "recHistory" -> return recHistory()
            "recTrash" -> return renameRec(str(a, 0), true)
            "recUndo" -> return renameRec(str(a, 0), false)
            "recPlayLast" -> {
                val f = engine.recFile
                if (f != null && f.exists()) { host.openFile(f.absolutePath, "audio/wav"); return true }
                return false
            }

            // ------------------------------------------------ setelan aplikasi
            "getLang" -> return prefs.getString("lang", "id") ?: "id"
            "setLang" -> prefs.edit().putString("lang", str(a, 0)).apply()
            "appVersion" -> return BuildConfigVersion.name(ctx)
            "firstRunDone" -> prefs.edit().putBoolean("firstrun", true).apply()
            "toast" -> host.toast(str(a, 0))
            "copyText" -> {
                val cm = ctx.getSystemService(Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager
                cm.setPrimaryClip(android.content.ClipData.newPlainText("GPMix", str(a, 0)))
                host.toast("Tersalin")
            }
            "closeMixer" -> host.closeMixer()
            "uiReady" -> {}
            "appCaptureOn" -> return AppCapture.on
            "appCapture" -> host.setAppCapture(bool(a, 0))

            // ------------------------------------------------ filter iklan, pembaruan, remote, crash
            "filterStatus" -> return JSONObject().put("auto", false).put("running", false).put("last", 0).toString()
            "setFilterAuto", "filterUpdateNow" -> host.toast("Daftar filter dibundel di dalam app")
            "updateStatus" -> return JSONObject().put("state", "none").put("running", false).put("msg", "").toString()
            "updateCheckNow", "updateOpen" -> host.toast("Pembaruan lewat GitHub Releases")
            "remoteInfo" -> return JSONObject().put("on", false).put("running", false).put("auto", false)
                .put("clients", 0).put("code", "").put("ip", "").put("port", 0).toString()
            "remoteSet", "remoteForget" -> host.toast("Kontrol dari komputer belum tersedia")
            "crashInfo" -> return crashText()
            "crashClear" -> File(ctx.filesDir, "crash.txt").delete()
            "crashShare" -> {
                val f = File(ctx.filesDir, "crash.txt")
                if (f.exists()) host.shareFile(f.absolutePath, "text/plain", "Log crash GPMix") else host.toast("Tidak ada log crash")
            }
        }
        return null
    }

    private fun browserBufMs(mode: Int) = when (mode) { 0 -> 80; 1 -> 160; 2 -> 300; else -> 500 }

    private var recSrcIdx = 0
    private var lastRec: JSONObject? = null

    private fun recStart(idx: Int): Boolean {
        recSrcIdx = idx
        val tap = recSources.getOrElse(idx) { 4 }
        val f = engine.startRecording(tap, recDir)
        if (f == null) host.toast("Gagal mulai merekam")
        return f != null
    }

    private fun recStop(): String {
        val started = engine.recStartedAt
        val f = engine.stopRecording() ?: return JSONObject().toString()
        val secs = ((System.currentTimeMillis() - started) / 1000).toInt()
        val info = JSONObject().put("name", f.name).put("secs", secs).put("where", "Music/GPMix")
            .put("full", false).put("err", false).put("dropped", 0)
        lastRec = info
        val tree = prefs.getString("rec_tree", null)
        if (tree != null) info.put("where", treeName(tree))
        host.finishRecording(f.absolutePath, prefs.getBoolean("recask", false))
        return info.toString()
    }

    private fun recStatusJson(): String {
        val on = engine.isRecording()
        val o = JSONObject().put("on", on).put("src", recSrcIdx).put("dropped", 0)
        o.put("secs", if (on) ((System.currentTimeMillis() - engine.recStartedAt) / 1000).toInt() else 0)
        lastRec?.let { o.put("last", it) }
        return o.toString()
    }

    private fun treeName(tree: String): String = try {
        val id = android.provider.DocumentsContract.getTreeDocumentId(Uri.parse(tree))
        id.substringAfter(':', id).ifEmpty { "Penyimpanan" }
    } catch (e: Exception) { "Folder pilihan" }

    private fun recFolderJson(): String {
        val tree = prefs.getString("rec_tree", null)
        val o = JSONObject().put("ask", prefs.getBoolean("recask", false))
        if (tree != null) o.put("name", treeName(tree)).put("custom", true)
        else o.put("name", "Music/GPMix (folder app)").put("custom", false)
        return o.toString()
    }

    private fun statsJson(): String {
        val sr = engine.sampleRate
        val buf = engine.blockFrames
        val ms = buf * 1000.0 / sr
        val pk = engine.micPeak()
        val pm = ctx.getSystemService(Context.POWER_SERVICE) as android.os.PowerManager
        val prof = JSONArray()
        for (i in 0 until 5) prof.put(0)
        prof.put(engine.cpuLoad)
        return JSONObject()
            .put("sr", sr).put("buf", buf).put("burst", buf).put("inCh", 1)
            .put("lat", ms * 2).put("engLat", ms).put("xrun", engine.xruns)
            .put("restarts", engine.restartCount).put("why", engine.lastWhy).put("ign", 0)
            .put("usbOn", false).put("usbInfo", "").put("usbMsg", "Mati: lewat jalur Android")
            .put("cpu", engine.cpuLoad).put("cpuPeak", engine.cpuPeak)
            .put("cpuMode", engine.cpuMode).put("boost", 0).put("boostMask", 0)
            .put("perf", 2).put("share", 1).put("mmapIn", false).put("mmapOut", false)
            .put("test", engine.ltResult).put("testDetail", engine.ltDetail).put("lp", "").put("fxl", "")
            .put("powerSave", pm.isPowerSaveMode).put("thermal", 0).put("bt", false).put("speaker", false)
            .put("dryM", 0).put("dryB", engine.browserDry).put("hook", engine.browserHook())
            .put("inPk", JSONArray().put(pk).put(pk)).put("prof", prof)
            .toString()
    }

    private fun calJson(): String = engine.calibrationJson().toString()

    private fun usbJson(): String = JSONObject().put("on", false).put("lock", false).put("maxOut", 2)
        .put("pairs", 1).put("gpairs", 0).put("maono", false).put("maonoOn", false).put("auto", false)
        .put("autoNote", "").put("present", false).put("urbMs", 2).put("urbs", 5)
        .put("block", 0).toString()

    private fun recHistory(): String {
        val arr = JSONArray()
        recDir.listFiles { f -> f.isFile && f.name.endsWith(".wav") }
            ?.sortedByDescending { it.lastModified() }
            ?.take(30)
            ?.forEach { arr.put(JSONObject().put("n", it.name).put("u", it.absolutePath)) }
        return arr.toString()
    }

    private fun renameRec(path: String, trash: Boolean): Boolean {
        val dirPath = recDir.absolutePath
        val f = File(path)
        if (!f.absolutePath.startsWith(dirPath)) return false
        return if (trash) f.renameTo(File(path + ".trash")) else File(path + ".trash").renameTo(f)
    }

    private fun exportScene(name: String, json: String) {
        try {
            val dir = File(ctx.cacheDir, "scenes").apply { mkdirs() }
            val safe = name.replace(Regex("[\\\\/:*?\"<>|]"), "_").ifBlank { "scene" }
            val f = File(dir, "$safe.json")
            f.writeText(json)
            host.shareFile(f.absolutePath, "application/json", "Scene $safe")
        } catch (e: Exception) {
            host.toast("Gagal mengekspor scene")
        }
    }

    private fun crashText(): String {
        val f = File(ctx.filesDir, "crash.txt")
        return if (f.exists()) f.readText().take(1500) else "Belum ada crash"
    }
}

object BuildConfigVersion {
    fun name(ctx: Context): String = try {
        ctx.packageManager.getPackageInfo(ctx.packageName, 0).versionName ?: "1.0"
    } catch (e: Exception) { "1.0" }
}
