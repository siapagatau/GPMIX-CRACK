package com.gpmix.app

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.AudioDeviceInfo
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioRecord
import android.media.AudioTrack
import android.media.MediaRecorder
import android.os.Build
import android.os.PerformanceHintManager
import android.os.Process
import org.json.JSONArray
import org.json.JSONObject
import androidx.core.content.ContextCompat
import java.io.File
import java.util.concurrent.ConcurrentHashMap
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin

/**
 * Mesin mixer. Sumber: mic/guest (perangkat input Android), suara browser, pemutar, dan pad.
 * Tiap channel punya rantai insert (urutan dari UI), pan, fader, send ke enam aux, lalu master.
 */
class AudioEngine(private val ctx: Context) {

    companion object {
        const val NCH = 15
        const val MIC1 = 0
        const val MIC2 = 1
        const val BROWSER = 2
        const val PLAYER = 3
        const val MASTER = 4
        const val ECHO = 5
        const val REVERB = 6
        const val HARM = 7
        const val CHORUS = 8
        const val GUEST = 9
        const val PAD = 10
        const val PHASER = 12
        const val FLANGER = 13
        const val GUEST2 = 14
        val NAMES = arrayOf(
            "Mic 1", "Mic 2", "Browser", "Player", "Master", "Echo", "Reverb", "Harm",
            "Chorus", "Guest", "Pad", "SG Link", "Phaser", "Flanger", "Guest 2"
        )
        /** Channel yang menjadi tujuan bus send 0..5 (Echo, Reverb, Harm, Chorus, Phaser, Flanger). */
        val BUS_CH = intArrayOf(ECHO, REVERB, HARM, CHORUS, PHASER, FLANGER)
        private val INPUT_CH = intArrayOf(MIC1, MIC2, GUEST, GUEST2)
        private val SOURCES = intArrayOf(MIC1, MIC2, BROWSER, PLAYER, GUEST, PAD, GUEST2)
        private const val RING = 48000 * 4
    }

    @Volatile var sampleRate = 48000
        private set
    @Volatile var blockFrames = 256
        private set

    // ---- state yang diubah dari UI (thread lain) ----
    private val faderDb = DoubleArray(NCH)
    private val gainDb = DoubleArray(NCH)
    private val mute = BooleanArray(NCH)
    private val solo = BooleanArray(NCH)
    private val pan = DoubleArray(NCH)
    private val spOn = BooleanArray(NCH)
    private val spL = DoubleArray(NCH) { -1.0 }
    private val spR = DoubleArray(NCH) { 1.0 }
    private val sendDb = Array(NCH) { DoubleArray(6) { -60.0 } }
    private val sendMute = Array(NCH) { BooleanArray(6) }
    private val sendPre = Array(NCH) { BooleanArray(6) }
    private val inputSel = intArrayOf(-1, -1, -1, -1) // Mic 1, Mic 2, Guest, Guest 2 -> indeks perangkat
    private val duckKey = IntArray(NCH) { -1 }
    private val insertOn = ConcurrentHashMap<String, Boolean>()
    private val params = ConcurrentHashMap<String, Double>()
    private val orders = ConcurrentHashMap<Int, List<String>>()
    @Volatile private var orderVersion = 0
    @Volatile private var fadeMs = 20.0
    @Volatile private var liveFx = false
    @Volatile private var browserBufMs = 120
    @Volatile private var restartRequested = false
    @Volatile private var devices: List<AudioDeviceInfo> = emptyList()

    // ---- konfigurasi audio (tab Audio) ----
    @Volatile var bufMode = 1
        private set
    @Volatile private var manualBlock = 0
    @Volatile var outBursts = 0
        private set
    @Volatile var micQueue = 0
        private set
    @Volatile var adaptive = true
        private set
    @Volatile var micPreset = 2
        private set
    @Volatile var usageIdx = 0
        private set
    @Volatile var cpuMode = 0
        private set
    var onConfigChange: (() -> Unit)? = null

    // ---- tes latensi dan kalibrasi ----
    @Volatile private var latencyRequest = false
    @Volatile var ltResult = -1.0
        private set
    @Volatile var ltDetail = ""
        private set
    @Volatile var ltOpened = false
        private set
    @Volatile var calRunning = false
        private set
    @Volatile var calStep = 0
        private set
    @Volatile var calTotal = 0
        private set
    @Volatile var calMessage = ""
        private set
    private val calResults = JSONArray()
    @Volatile var calBest: JSONObject? = null
        private set

    private val meterDb = FloatArray(NCH * 2) { -100f }
    @Volatile private var running = false
    private var thread: Thread? = null
    private val psCache = ConcurrentHashMap<String, ParamSource>()

    val pads = PadEngine()

    // ---- ring suara browser ----
    private val ringL = FloatArray(RING)
    private val ringR = FloatArray(RING)
    private var ringW = 0L
    private var ringR0 = 0L
    private val ringLock = Any()
    @Volatile private var lastBrowserAt = 0L

    // ---- ring suara Player ----
    private val pRingL = FloatArray(RING)
    private val pRingR = FloatArray(RING)
    private var pW = 0L
    private var pR = 0L
    private val pLock = Any()
    @Volatile var playerPlaying = false

    // ---- metrik, scope, loudness ----
    @Volatile var cpuLoad = 0.0
        private set
    @Volatile var cpuPeak = 0.0
        private set
    @Volatile var xruns = 0
        private set
    @Volatile var browserDry = 0
        private set
    @Volatile var restartCount = 0
        private set
    @Volatile var lastWhy = "-"
        private set
    @Volatile private var micPeakDb = -100.0
    @Volatile private var scopeSrc = -1
    @Volatile private var loud: LoudnessMeter? = null
    @Volatile private var harmRef: HarmonizerFx? = null
    @Volatile private var musicRef: MusicAnalyzer? = null
    private val scopeL = FloatArray(8192)
    private val scopeR = FloatArray(8192)
    private var scopeW = 0L
    private val scopeLock = Any()
    private val meterSources = intArrayOf(MASTER, MIC1, MIC2, BROWSER, PLAYER)

    // ---- rekam ----
    @Volatile private var wav: WavWriter? = null
    @Volatile private var recTap = MASTER
    @Volatile var recStartedAt = 0L
        private set
    var recFile: File? = null
        private set

    // ---------------------------------------------------------------- kontrol

    fun setFader(ch: Int, db: Double) { if (ch in 0 until NCH) faderDb[ch] = db }
    fun setGain(ch: Int, db: Double) { if (ch in 0 until NCH) gainDb[ch] = db }
    fun setMute(ch: Int, on: Boolean) { if (ch in 0 until NCH) mute[ch] = on }
    fun setSolo(ch: Int, on: Boolean) { if (ch in 0 until NCH) solo[ch] = on }
    fun setPan(ch: Int, v: Double) {
        if (ch in 0 until NCH) pan[ch] = (if (abs(v) > 1.0) v / 100.0 else v).coerceIn(-1.0, 1.0)
    }
    fun setStereoPan(ch: Int, on: Boolean, l: Double, r: Double) {
        if (ch !in 0 until NCH) return
        spOn[ch] = on
        spL[ch] = (l / 100.0).coerceIn(-1.0, 1.0)
        spR[ch] = (r / 100.0).coerceIn(-1.0, 1.0)
    }
    fun setSend(src: Int, bus: Int, db: Double) { if (src in 0 until NCH && bus in 0..5) sendDb[src][bus] = db }
    fun setSendMute(src: Int, bus: Int, on: Boolean) { if (src in 0 until NCH && bus in 0..5) sendMute[src][bus] = on }
    fun setSendPre(src: Int, bus: Int, on: Boolean) { if (src in 0 until NCH && bus in 0..5) sendPre[src][bus] = on }
    fun setDuckKey(ch: Int, key: Int) { if (ch in 0 until NCH) duckKey[ch] = if (key in 0 until NCH) key else -1 }
    fun setInsertOn(key: String, on: Boolean) { insertOn[key] = on }
    fun setParam(key: String, name: String, v: Double) { params["$key|$name"] = v }
    fun setBrowserBufferMs(ms: Int) { browserBufMs = ms.coerceIn(20, 1000) }
    fun setFadeMs(ms: Double) { fadeMs = ms.coerceIn(1.0, 500.0) }
    fun setLiveFx(on: Boolean) { liveFx = on }

    /** Urutan insert sebuah channel: daftar nama dipisah koma (dari UI). */
    fun setInsertOrder(ch: Int, csv: String) {
        if (ch !in 0 until NCH) return
        val list = csv.split(",").map { it.trim() }.filter { it.isNotEmpty() }
        if (list.isEmpty()) orders.remove(ch) else orders[ch] = list
        orderVersion++
    }

    /** mic 0..3 = Mic 1, Mic 2, Guest, Guest 2; input = indeks perangkat atau -1. */
    fun setInputSource(slot: Int, input: Int) {
        if (slot in 0..3) { inputSel[slot] = input; refreshDevices() }
    }
    fun setMicSource(mic: Int, input: Int) = setInputSource(mic, input)

    fun setSampleRate(sr: Int) {
        if (sr != sampleRate && sr in 8000..192000) {
            sampleRate = sr
            lastWhy = "ganti sample rate"
            restartRequested = true
        }
    }

    fun configure(mode: Int, preset: Int, usage: Int, ob: Int, mq: Int, ad: Boolean, cpu: Int, block: Int) {
        bufMode = mode.coerceIn(0, 3)
        micPreset = preset.coerceIn(0, 3)
        usageIdx = usage.coerceIn(0, 1)
        outBursts = ob.coerceIn(0, 8)
        micQueue = mq.coerceIn(0, 16)
        adaptive = ad
        cpuMode = cpu.coerceIn(0, 3)
        manualBlock = if (block > 0) block else 0
        blockFrames = if (manualBlock > 0) manualBlock.coerceIn(64, 4096) else modeBlock(bufMode)
    }

    private fun modeBlock(m: Int) = intArrayOf(512, 256, 128, 64)[m.coerceIn(0, 3)]

    private fun changed(why: String) {
        lastWhy = why
        restartRequested = true
        onConfigChange?.invoke()
    }

    fun setBufferMode(m: Int) {
        bufMode = m.coerceIn(0, 3)
        if (manualBlock == 0) blockFrames = modeBlock(bufMode)
        changed("ganti mode buffer")
    }

    fun setBufferSamples(n: Int) {
        manualBlock = if (n <= 0) 0 else n.coerceIn(64, 4096)
        blockFrames = if (manualBlock > 0) manualBlock else modeBlock(bufMode)
        changed("ganti ukuran buffer")
    }

    fun setBufferConfig(ob: Int, mq: Int, ad: Boolean) {
        outBursts = ob.coerceIn(0, 8)
        micQueue = mq.coerceIn(0, 16)
        adaptive = ad
        changed("ganti antrean buffer")
    }

    fun setMicPreset(i: Int) { micPreset = i.coerceIn(0, 3); changed("ganti preset mic") }
    fun setUsage(i: Int) { usageIdx = i.coerceIn(0, 1); changed("ganti jalur output") }
    fun setCpuMode(i: Int) { cpuMode = i.coerceIn(0, 3); changed("ganti prioritas CPU") }

    private val calList = ArrayList<JSONObject>()

    fun startCalibration() {
        if (calRunning || !running) return
        calRunning = true
        calBest = null
        calMessage = "Mulai"
        synchronized(calList) { calList.clear() }
        Thread({ runCalibration() }, "gpmix-cal").start()
    }

    private fun runCalibration() {
        val savedPreset = micPreset
        val savedUsage = usageIdx
        val savedMode = bufMode
        val presetNames = arrayOf("Unprocessed", "Voice recognition", "Generic", "Camcorder")
        try {
            val combos = ArrayList<IntArray>()
            for (u in 0..1) for (p in 0..3) combos.add(intArrayOf(p, u))
            calTotal = combos.size
            var best: JSONObject? = null
            for ((i, c) in combos.withIndex()) {
                if (!running) break
                calStep = i + 1
                calMessage = "Menguji " + presetNames[c[0]] + " / " + (if (c[1] == 1) "Game" else "Media")
                micPreset = c[0]
                usageIdx = c[1]
                bufMode = 2
                manualBlock = 0
                blockFrames = modeBlock(2)
                lastWhy = "kalibrasi"
                restartRequested = true
                Thread.sleep(1200)
                val xr0 = xruns
                startLatencyTest()
                var waited = 0
                while (ltResult == -1.0 && waited < 12000 && running) { Thread.sleep(100); waited += 100 }
                val delays = ltDetail.split(",").take(4).mapNotNull { it.toDoubleOrNull() }.filter { it > 0.0 }.sorted()
                val rtl = if (delays.isEmpty()) -1.0 else delays[delays.size / 2]
                val ok = ltOpened && ltResult > 0.0 && delays.size >= 3
                val o = JSONObject().put("mode", 2).put("preset", c[0]).put("usage", c[1]).put("rtl", rtl)
                    .put("opened", ltOpened).put("valid", ok).put("hits", delays.size).put("xr", xruns - xr0)
                synchronized(calList) { calList.add(o) }
                val cur = best
                if (ok && (cur == null || rtl < cur.optDouble("rtl", 1e9))) best = o
            }
            val chosen = best
            if (chosen != null) {
                micPreset = chosen.getInt("preset")
                usageIdx = chosen.getInt("usage")
                bufMode = chosen.getInt("mode")
                blockFrames = modeBlock(bufMode)
                calBest = chosen
                calMessage = "Selesai"
            } else {
                micPreset = savedPreset
                usageIdx = savedUsage
                bufMode = savedMode
                blockFrames = if (manualBlock > 0) manualBlock else modeBlock(bufMode)
                calMessage = "Tidak ada kombinasi yang terdengar. Pasang headset dan coba lagi."
            }
            lastWhy = "kalibrasi selesai"
            restartRequested = true
            onConfigChange?.invoke()
        } catch (_: InterruptedException) {
        } finally {
            calRunning = false
        }
    }

    fun calibrationJson(): JSONObject {
        var route = "Mic HP"
        for (d in devices) {
            if (d.type == AudioDeviceInfo.TYPE_USB_DEVICE || d.type == AudioDeviceInfo.TYPE_USB_HEADSET) route = "USB"
            else if (d.type == AudioDeviceInfo.TYPE_WIRED_HEADSET && route != "USB") route = "Headset kabel"
        }
        val arr = JSONArray()
        synchronized(calList) { for (o in calList) arr.put(o) }
        val cfg = JSONObject().put("mode", bufMode).put("preset", micPreset).put("usage", usageIdx)
            .put("outBursts", outBursts).put("micQ", micQueue).put("adaptive", if (adaptive) 1 else 0)
            .put("cushion", micQueue * blockFrames)
        return JSONObject().put("running", calRunning).put("step", calStep).put("total", calTotal)
            .put("message", calMessage).put("route", route).put("results", arr)
            .put("best", calBest ?: JSONObject.NULL).put("config", cfg)
    }

    fun startLatencyTest() { latencyRequest = true; ltResult = -1.0; ltDetail = "" }

    fun restart() { lastWhy = "diminta pengguna"; restartRequested = true }

    fun isInsertOn(key: String): Boolean = insertOn[key] == true
    fun isMuted(ch: Int): Boolean = ch in 0 until NCH && mute[ch]
    fun isSendMuted(src: Int, bus: Int): Boolean = src in 0 until NCH && bus in 0..5 && sendMute[src][bus]

    fun mutes(): String = (0 until NCH).joinToString(",") { if (mute[it]) "1" else "0" }
    fun solos(): String = (0 until NCH).joinToString(",") { if (solo[it]) "1" else "0" }
    fun meters(): String = meterDb.joinToString(",") { String.format(java.util.Locale.US, "%.1f", it) }
    fun isRunning() = running
    fun micActive() = inputSel.any { it >= 0 }
    fun inputCount(): Int { refreshDevices(); return max(1, devices.size) }

    // ---------------------------------------------------------------- perangkat input

    private fun refreshDevices() {
        try {
            val am = ctx.getSystemService(Context.AUDIO_SERVICE) as AudioManager
            val all = am.getDevices(AudioManager.GET_DEVICES_INPUTS).filter {
                it.type == AudioDeviceInfo.TYPE_BUILTIN_MIC || it.type == AudioDeviceInfo.TYPE_WIRED_HEADSET ||
                    it.type == AudioDeviceInfo.TYPE_USB_DEVICE || it.type == AudioDeviceInfo.TYPE_USB_HEADSET ||
                    it.type == AudioDeviceInfo.TYPE_BLUETOOTH_SCO
            }
            // mic bawaan di indeks 0, lalu perangkat lain
            devices = all.sortedBy { if (it.type == AudioDeviceInfo.TYPE_BUILTIN_MIC) 0 else 1 }
        } catch (e: Exception) {
            devices = emptyList()
        }
    }

    private fun deviceIdFor(index: Int): Int {
        val d = devices
        return if (index in d.indices) d[index].id else -1
    }

    private class InStream(val deviceId: Int) {
        var rec: AudioRecord? = null
        val fifo = FloatArray(32768)
        var head = 0
        var count = 0
        var lastTry = 0L
        var primed = false
        val tmp = ShortArray(4096)

        fun push(v: Float) {
            if (count >= fifo.size) { head = (head + 1) % fifo.size; count-- }
            fifo[(head + count) % fifo.size] = v
            count++
        }

        fun take(out: FloatArray, n: Int, prefill: Int): Boolean {
            val keep = n * (3 + prefill)
            if (count > keep) { val drop = count - n * (2 + prefill); head = (head + drop) % fifo.size; count -= drop }
            if (!primed) {
                if (count < n * (1 + prefill)) { java.util.Arrays.fill(out, 0, n, 0f); return false }
                primed = true
            }
            if (count < n) { primed = false; java.util.Arrays.fill(out, 0, n, 0f); return false }
            for (i in 0 until n) out[i] = fifo[(head + i) % fifo.size]
            head = (head + n) % fifo.size
            count -= n
            return true
        }

        fun release() {
            try { rec?.stop() } catch (_: Exception) {}
            try { rec?.release() } catch (_: Exception) {}
            rec = null
        }
    }

    private fun hasMicPermission() =
        ContextCompat.checkSelfPermission(ctx, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED

    private fun openStream(s: InStream, sr: Int, frames: Int) {
        if (!hasMicPermission()) return
        val now = System.currentTimeMillis()
        if (now - s.lastTry < 1000) return
        s.lastTry = now
        val minBuf = AudioRecord.getMinBufferSize(sr, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
        if (minBuf <= 0) return
        val wanted = when (micPreset) {
            0 -> MediaRecorder.AudioSource.UNPROCESSED
            1 -> MediaRecorder.AudioSource.VOICE_COMMUNICATION
            3 -> MediaRecorder.AudioSource.CAMCORDER
            else -> MediaRecorder.AudioSource.MIC
        }
        for (source in intArrayOf(wanted, MediaRecorder.AudioSource.MIC)) {
            try {
                @Suppress("MissingPermission")
                val r = AudioRecord(
                    source, sr, AudioFormat.CHANNEL_IN_MONO,
                    AudioFormat.ENCODING_PCM_16BIT, max(minBuf, frames * 2 * 4)
                )
                if (r.state != AudioRecord.STATE_INITIALIZED) { r.release(); continue }
                if (s.deviceId >= 0) {
                    val info = devices.firstOrNull { it.id == s.deviceId }
                    if (info != null) r.setPreferredDevice(info)
                }
                r.startRecording()
                s.rec = r
                s.primed = false
                return
            } catch (e: Exception) {
                s.rec = null
            }
        }
    }

    private fun pump(s: InStream) {
        val r = s.rec ?: return
        for (k in 0 until 4) {
            val got = r.read(s.tmp, 0, s.tmp.size, AudioRecord.READ_NON_BLOCKING)
            if (got <= 0) break
            for (i in 0 until got) s.push(s.tmp[i] / 32768f)
            if (got < s.tmp.size) break
        }
    }

    // ---------------------------------------------------------------- browser

    /** Data: int32 rate, int32 src, lalu int16 stereo berselang-seling (little endian). */
    fun pushBrowserPcm(data: ByteArray) {
        if (data.size < 12) return
        fun i32(o: Int) = (data[o].toInt() and 0xff) or ((data[o + 1].toInt() and 0xff) shl 8) or
            ((data[o + 2].toInt() and 0xff) shl 16) or ((data[o + 3].toInt() and 0xff) shl 24)
        val rate = i32(0).takeIf { it in 8000..192000 } ?: 48000
        val frames = (data.size - 8) / 4
        val step = rate.toDouble() / sampleRate
        val outFrames = (frames / step).toInt()
        synchronized(ringLock) {
            for (k in 0 until outFrames) {
                val pos = k * step
                val i0 = pos.toInt().coerceAtMost(frames - 1)
                val i1 = (i0 + 1).coerceAtMost(frames - 1)
                val fr = (pos - i0).toFloat()
                fun s(i: Int, c: Int): Float {
                    val o = 8 + i * 4 + c * 2
                    return ((data[o].toInt() and 0xff) or (data[o + 1].toInt() shl 8)).toShort() / 32768f
                }
                val l = s(i0, 0) + (s(i1, 0) - s(i0, 0)) * fr
                val r = s(i0, 1) + (s(i1, 1) - s(i0, 1)) * fr
                val w = (ringW % RING).toInt()
                ringL[w] = l
                ringR[w] = r
                ringW++
            }
            if (ringW - ringR0 > RING) ringR0 = ringW - RING / 2
            lastBrowserAt = System.nanoTime()
        }
    }

    private fun pullBrowser(l: FloatArray, r: FloatArray, n: Int): Boolean {
        synchronized(ringLock) {
            val avail = (ringW - ringR0).toInt()
            val target = sampleRate * browserBufMs / 1000
            if (avail > target * 4 + n) ringR0 = ringW - target - n
            val have = (ringW - ringR0).toInt()
            if (have < n) return false
            for (i in 0 until n) {
                val p0 = (ringR0 % RING).toInt()
                l[i] = ringL[p0]
                r[i] = ringR[p0]
                ringR0++
            }
            return true
        }
    }

    fun playerPush(l: FloatArray, r: FloatArray, n: Int) {
        synchronized(pLock) {
            for (i in 0 until n) {
                val w = (pW % RING).toInt()
                pRingL[w] = l[i]
                pRingR[w] = r[i]
                pW++
            }
            if (pW - pR > RING) pR = pW - RING
        }
    }

    fun playerBuffered(): Int = synchronized(pLock) { (pW - pR).toInt() }

    fun playerClear() { synchronized(pLock) { pR = pW } }

    private fun pullPlayer(l: FloatArray, r: FloatArray, n: Int): Boolean {
        if (!playerPlaying) return false
        synchronized(pLock) {
            val avail = (pW - pR).toInt()
            if (avail <= 0) return false
            val m = if (avail < n) avail else n
            for (i in 0 until m) {
                val p0 = (pR % RING).toInt()
                l[i] = pRingL[p0]
                r[i] = pRingR[p0]
                pR++
            }
            for (i in m until n) { l[i] = 0f; r[i] = 0f }
            return true
        }
    }

    // ---------------------------------------------------------------- scope, loudness, info

    fun setScopeSrc(item: Int) { scopeSrc = if (item in meterSources.indices) item else -1 }
    fun setLoudnessOn(on: Boolean) { if (!on) loud = null }
    fun loudnessCsv(): String = loud?.csv() ?: "0,-100.0,-100.0,-100.0"
    fun loudnessReset() { loud?.reset() }
    fun micPeak(): Double = micPeakDb
    fun browserHook(): String = if (System.nanoTime() - lastBrowserAt < 1_500_000_000L) "aktif" else "menunggu"

    fun scopeBase64(n: Int): String {
        val count = n.coerceIn(0, scopeL.size)
        if (count == 0 || scopeSrc < 0) return ""
        val bytes = ByteArray(count * 4)
        synchronized(scopeLock) {
            for (i in 0 until count) {
                val pos = ((scopeW - count + i) % scopeL.size + scopeL.size).toInt() % scopeL.size
                val l = (scopeL[pos].coerceIn(-1f, 1f) * 32767f).toInt()
                val r = (scopeR[pos].coerceIn(-1f, 1f) * 32767f).toInt()
                bytes[i * 4] = (l and 0xff).toByte()
                bytes[i * 4 + 1] = ((l shr 8) and 0xff).toByte()
                bytes[i * 4 + 2] = (r and 0xff).toByte()
                bytes[i * 4 + 3] = ((r shr 8) and 0xff).toByte()
            }
        }
        return android.util.Base64.encodeToString(bytes, android.util.Base64.NO_WRAP)
    }

    private fun scopePush(l: FloatArray, r: FloatArray, n: Int) {
        synchronized(scopeLock) {
            for (i in 0 until n) {
                val w = (scopeW % scopeL.size).toInt()
                scopeL[w] = l[i]
                scopeR[w] = r[i]
                scopeW++
            }
        }
    }

    /** Format: root,minor,auto,conf,chord,q,music,voiced,midi,note,t1..t4,chroma x12 (untuk layar Harmonizer). */
    fun harmonyCsv(): String {
        val h = harmRef ?: return ""
        val m = musicRef ?: return ""
        val keyAuto = params["Harm|Key Mode"] ?: 1.0
        val auto = keyAuto >= 0.5
        val root = if (auto && m.present) m.keyRoot else (params["Harm|Key"] ?: 0.0).toInt()
        val minor = if (auto && m.present) m.keyMinor else (params["Harm|Scale"] ?: 0.0).toInt() == 1
        val sb = StringBuilder()
        sb.append(root).append(',').append(if (minor) 1 else 0).append(',').append(if (auto) 1 else 0).append(',')
        sb.append(String.format(java.util.Locale.US, "%.2f", m.keyConf.coerceIn(0.0, 1.0))).append(',')
        sb.append(if (m.present && m.chordConf > 0.35) m.chordRoot else -1).append(',')
        sb.append(if (m.chordMinor) 1 else 0).append(',')
        sb.append(if (m.present) 1 else 0).append(',').append(if (h.voiced) 1 else 0).append(',')
        sb.append(String.format(java.util.Locale.US, "%.2f", h.midiNow)).append(',')
        sb.append((((Math.round(h.midiNow).toInt()) % 12) + 12) % 12)
        for (i in 0 until 4) sb.append(',').append(String.format(java.util.Locale.US, "%.2f", if (h.voiced) h.targets[i] else 0.0))
        for (c in m.chromaNorm()) sb.append(',').append(String.format(java.util.Locale.US, "%.2f", c))
        return sb.toString()
    }

    // ---------------------------------------------------------------- rekam

    fun startRecording(tapChannel: Int, dir: File): File? {
        if (wav != null) return recFile
        dir.mkdirs()
        val stamp = java.text.SimpleDateFormat("yyyyMMdd-HHmmss", java.util.Locale.US).format(java.util.Date())
        val f = File(dir, "GPMix-$stamp.wav")
        return try {
            recTap = tapChannel.coerceIn(0, NCH - 1)
            wav = WavWriter(f, sampleRate)
            recFile = f
            recStartedAt = System.currentTimeMillis()
            f
        } catch (e: Exception) {
            null
        }
    }

    fun stopRecording(): File? {
        val w = wav ?: return null
        wav = null
        try { w.close() } catch (_: Exception) {}
        return recFile
    }

    fun isRecording() = wav != null

    // ---------------------------------------------------------------- hidup/mati

    fun start() {
        if (running) return
        running = true
        thread = Thread({ loop() }, "gpmix-audio").also { it.start() }
    }

    fun stop() {
        running = false
        try { thread?.join(800) } catch (_: InterruptedException) {}
        thread = null
        stopRecording()
    }

    private fun buildTrack(sr: Int, frames: Int): AudioTrack {
        val minBuf = AudioTrack.getMinBufferSize(sr, AudioFormat.CHANNEL_OUT_STEREO, AudioFormat.ENCODING_PCM_FLOAT)
        val initialFrames = frames * (2 + outBursts + (if (bufMode == 0) 2 else 0))
        val capacityBytes = max(minBuf, frames * 16 * 8)
        val usage = if (usageIdx == 1) AudioAttributes.USAGE_GAME else AudioAttributes.USAGE_MEDIA
        val b = AudioTrack.Builder()
            .setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(usage)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build()
            )
            .setAudioFormat(
                AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_FLOAT)
                    .setSampleRate(sr).setChannelMask(AudioFormat.CHANNEL_OUT_STEREO).build()
            )
            .setBufferSizeInBytes(capacityBytes)
            .setTransferMode(AudioTrack.MODE_STREAM)
        if (Build.VERSION.SDK_INT >= 26) b.setPerformanceMode(AudioTrack.PERFORMANCE_MODE_LOW_LATENCY)
        val t = b.build()
        try { t.bufferSizeInFrames = min(t.bufferCapacityInFrames, max(frames * 2, initialFrames)) } catch (_: Exception) {}
        return t
    }

    private fun loop() {
        try { Process.setThreadPriority(Process.THREAD_PRIORITY_URGENT_AUDIO) } catch (_: Exception) {}
        while (running) {
            if (restartRequested) restartCount++
            restartRequested = false
            runStream()
        }
    }

    // ---------------------------------------------------------------- pipeline

    private fun ps(key: String): ParamSource = psCache.getOrPut(key) {
        ParamSource { nm, def ->
            if (liveFx && nm == "Latency" && key.startsWith("Denoise")) 3.0 else (params["$key|$nm"] ?: def)
        }
    }

    private fun isMic(ch: Int) = ch == MIC1 || ch == MIC2

    private fun defaultTokens(ch: Int): List<String> {
        val list = ArrayList<String>()
        if (isMic(ch)) list.add("Vocal") else for (s in PluginNames.STRIP) list.add("$s 7")
        for (e in PluginNames.EXTRA) list.add(e)
        return list
    }

    private class ChainItem(val key: String, val base: String, val stage: Stage)

    private class ChannelDsp(sr: Int) {
        val stages = HashMap<String, Stage>()
        var chain: List<ChainItem> = emptyList()
        var version = -1
        val autoPan = AutoPanLfo(sr)
        var wider: Stage? = null
    }

    private inner class Pipeline(val sr: Int, val n: Int) {
        val music = MusicAnalyzer(sr)
        val factory = PluginFactory(sr, music)
        val dsp = Array(NCH) { ChannelDsp(sr) }
        val aux = Array(6) { factory.createAux(it) }
        val sigL = Array(NCH) { FloatArray(n) }
        val sigR = Array(NCH) { FloatArray(n) }
        val stereo = BooleanArray(NCH)
        val active = BooleanArray(NCH)
        val outL = Array(NCH) { FloatArray(n) }
        val outR = Array(NCH) { FloatArray(n) }
        val preMono = Array(NCH) { FloatArray(n) }
        val keyDb = DoubleArray(NCH) { -100.0 }
        val busIn = Array(6) { FloatArray(n) }
        val busHold = IntArray(6)
        val inBlock = Array(4) { FloatArray(n) }
        val inGot = BooleanArray(4)
        val musicMono = FloatArray(n)
        val auxL = FloatArray(n)
        val auxR = FloatArray(n)
        val streams = HashMap<Int, InStream>()
        val fadeStep: Float get() = 1f / max(1f, (fadeMs * 0.001 * sr).toFloat())
        val tempoParams = ParamSource { nm, def -> params["Tempo|$nm"] ?: def }

        init { harmRef = aux[2] as HarmonizerFx; musicRef = music }

        // ---------------- tes latensi: klik lewat speaker, didengar mic ----------------
        private var ltPhase = 0
        private var ltStream: InStream? = null
        private val ltBuf = FloatArray(n)
        private var ltSettle = 0
        private var ltNoise = 0f
        private var ltNoiseBlocks = 0
        private var ltClickFrame = 0L
        private var ltThr = 0.01f
        private var ltWatch = 0
        private var ltCool = 0
        private var ltK = 0
        private var framesWritten = 0L
        private var framesConsumed = 0L
        private val ltDelays = DoubleArray(4) { -1.0 }

        private fun ltStart() {
            ltPhase = 1
            ltK = 0
            for (i in 0..3) ltDelays[i] = -1.0
            ltSettle = (0.4 * sr / n).toInt() + 1
            val st = InStream(-1)
            if (hasMicPermission()) openStream(st, sr, n)
            ltStream = st
            ltOpened = st.rec != null
            framesConsumed = framesWritten
            if (!ltOpened) { ltFinish(); return }
        }

        private fun ltFinish() {
            ltStream?.release()
            ltStream = null
            ltPhase = 0
            val valid = ltDelays.filter { it > 0.0 }.sorted()
            ltDetail = ltDelays.joinToString(",") { String.format(java.util.Locale.US, "%.1f", it) } + ",0,0"
            if (valid.size >= 2) {
                val med = valid[valid.size / 2]
                ltResult = if (valid.last() - valid.first() <= max(3.0, med * 0.25)) med else -2.0
            } else ltResult = -2.0
        }

        fun latencyBlock(oL: FloatArray, oR: FloatArray) {
            if (ltPhase == 0 && latencyRequest) { latencyRequest = false; ltStart() }
            val st = ltStream
            if (ltPhase == 0 || st == null) { framesWritten += n; return }
            pump(st)
            st.take(ltBuf, n, 0)
            var peak = 0f
            for (i in 0 until n) { val a = abs(ltBuf[i]); if (a > peak) peak = a }
            when (ltPhase) {
                1 -> if (--ltSettle <= 0) { ltPhase = 2; ltNoise = 0f; ltNoiseBlocks = (0.1 * sr / n).toInt() + 1 }
                2 -> {
                    if (peak > ltNoise) ltNoise = peak
                    if (--ltNoiseBlocks <= 0) {
                        val len = min(n, (0.003 * sr).toInt())
                        for (i in 0 until len) {
                            val v = (0.9 * sin(2.0 * PI * 2500.0 * i / sr) * Math.exp(-i / (0.0008 * sr))).toFloat()
                            oL[i] = (oL[i] + v).coerceIn(-1f, 1f)
                            oR[i] = (oR[i] + v).coerceIn(-1f, 1f)
                        }
                        ltClickFrame = framesWritten
                        ltThr = max(0.01f, ltNoise * 4f)
                        ltWatch = (0.6 * sr / n).toInt() + 1
                        ltPhase = 3
                    }
                }
                3 -> {
                    var found = -1
                    for (i in 0 until n) if (abs(ltBuf[i]) > ltThr) { found = i; break }
                    if (found >= 0) {
                        ltDelays[ltK++] = (framesConsumed + found - ltClickFrame) * 1000.0 / sr
                        ltPhase = 4
                        ltCool = (0.5 * sr / n).toInt() + 1
                    } else if (--ltWatch <= 0) {
                        ltDelays[ltK++] = -1.0
                        ltPhase = 4
                        ltCool = (0.5 * sr / n).toInt() + 1
                    }
                }
                4 -> if (--ltCool <= 0) {
                    if (ltK >= 4) ltFinish()
                    else { ltPhase = 2; ltNoise = 0f; ltNoiseBlocks = (0.1 * sr / n).toInt() + 1 }
                }
            }
            framesConsumed += n
            framesWritten += n
        }

        fun close() { for (s in streams.values) s.release() }

        fun audible(ch: Int, anySolo: Boolean) = !mute[ch] && (!anySolo || solo[ch])

        fun buildChain(ch: Int) {
            val d = dsp[ch]
            val name = NAMES[ch]
            val tokens = orders[ch] ?: defaultTokens(ch)
            val items = ArrayList<ChainItem>()
            fun add(key: String, base: String) {
                var st = d.stages[key]
                if (st == null) {
                    val fx = factory.create(base) ?: return
                    st = Stage(fx)
                    d.stages[key] = st
                }
                items.add(ChainItem(key, base, st))
            }
            for (t in tokens) {
                if (t == "Vocal") { for (s in PluginNames.STRIP) add("$s@$name", s); continue }
                val base = t.removeSuffix(" 7")
                if (PluginNames.AUX.contains(base) || base == PluginNames.WIDER || base == PluginNames.AUTOPAN) continue
                add("$t@$name", base)
            }
            d.chain = items
            d.version = orderVersion
        }

        fun padDuckActive(ch: Int): Boolean = insertOn["Ducking@Pad"] == true && duckKey[ch] == PAD

        /** Menjalankan rantai insert channel; mengembalikan true bila sinyal menjadi stereo. */
        fun runChain(ch: Int) {
            val d = dsp[ch]
            if (d.version != orderVersion) buildChain(ch)
            val step = fadeStep
            for (item in d.chain) {
                var on = insertOn[item.key] == true
                if (item.base == "Ducking") {
                    on = on || padDuckActive(ch)
                    val k = duckKey[ch]
                    (item.stage.fx as DuckingFx).keyDb = if (k in 0 until NCH) keyDb[k] else -100.0
                }
                if (!on && !item.stage.active) continue
                if (item.stage.fx.needsStereo && !stereo[ch]) {
                    System.arraycopy(sigL[ch], 0, sigR[ch], 0, n)
                    stereo[ch] = true
                }
                item.stage.run(on, sigL[ch], if (stereo[ch]) sigR[ch] else null, n, ps(item.key), step)
            }
        }

        fun fillSources(anySolo: Boolean) {
            for (k in 0..3) {
                inGot[k] = false
                val sel = inputSel[k]
                if (sel < 0) continue
                val id = deviceIdFor(sel)
                val s = streams.getOrPut(id) { InStream(id) }
                if (s.rec == null) openStream(s, sr, n)
                pump(s)
                inGot[k] = s.take(inBlock[k], n, micQueue)
            }
            // tutup stream yang tidak dipakai lagi
            val needed = (0..3).filter { inputSel[it] >= 0 }.map { deviceIdFor(inputSel[it]) }.toSet()
            val iter = streams.entries.iterator()
            while (iter.hasNext()) { val e = iter.next(); if (!needed.contains(e.key)) { e.value.release(); iter.remove() } }

            for (ch in 0 until NCH) { active[ch] = false; stereo[ch] = false }
            for (k in 0..3) {
                val ch = INPUT_CH[k]
                if (inputSel[k] < 0 || !inGot[k]) continue
                System.arraycopy(inBlock[k], 0, sigL[ch], 0, n)
                active[ch] = true
            }
            if (pullBrowser(sigL[BROWSER], sigR[BROWSER], n)) { active[BROWSER] = true; stereo[BROWSER] = true }
            else if (System.nanoTime() - lastBrowserAt < 1_000_000_000L) browserDry++
            if (pullPlayer(sigL[PLAYER], sigR[PLAYER], n)) { active[PLAYER] = true; stereo[PLAYER] = true }
            java.util.Arrays.fill(sigL[PAD], 0, n, 0f)
            java.util.Arrays.fill(sigR[PAD], 0, n, 0f)
            if (pads.mix(sigL[PAD], sigR[PAD], n)) { active[PAD] = true; stereo[PAD] = true }
            for (ch in SOURCES) {
                if (!active[ch]) { keyDb[ch] = -100.0; continue }
                val g = dbToLin(gainDb[ch])
                var acc = 0.0
                for (i in 0 until n) {
                    sigL[ch][i] *= g
                    if (stereo[ch]) sigR[ch][i] *= g
                    val m = if (stereo[ch]) (sigL[ch][i] + sigR[ch][i]) * 0.5f else sigL[ch][i]
                    acc += m.toDouble() * m
                }
                keyDb[ch] = 10.0 * Math.log10(acc / n + 1e-12)
            }
        }

        fun panAndFade(ch: Int, anySolo: Boolean) {
            val d = dsp[ch]
            val name = NAMES[ch]
            val f = if (audible(ch, anySolo)) dbToLin(faderDb[ch]) else 0f
            var basePan = pan[ch]
            if (insertOn["AutoPan@$name"] == true) basePan = (basePan + d.autoPan.next(n, ps("AutoPan@$name"))).coerceIn(-1.0, 1.0)
            val l = sigL[ch]
            val oL = outL[ch]
            val oR = outR[ch]
            if (spOn[ch]) {
                val r = if (stereo[ch]) sigR[ch] else sigL[ch]
                val aL = (spL[ch] + 1.0) * PI / 4.0
                val aR = (spR[ch] + 1.0) * PI / 4.0
                val cl = cos(aL).toFloat() * f
                val sl = sin(aL).toFloat() * f
                val cr = cos(aR).toFloat() * f
                val sr2 = sin(aR).toFloat() * f
                for (i in 0 until n) { oL[i] = l[i] * cl + r[i] * cr; oR[i] = l[i] * sl + r[i] * sr2 }
            } else {
                val gl = f * (if (basePan > 0) (1.0 - basePan).toFloat() else 1f)
                val gr = f * (if (basePan < 0) (1.0 + basePan).toFloat() else 1f)
                if (stereo[ch]) {
                    val r = sigR[ch]
                    for (i in 0 until n) { oL[i] = l[i] * gl; oR[i] = r[i] * gr }
                } else {
                    for (i in 0 until n) { oL[i] = l[i] * gl; oR[i] = l[i] * gr }
                }
            }
            // Stereo Wider berjalan setelah pan
            val wk = "${PluginNames.WIDER}@$name"
            val on = insertOn[wk] == true
            var w = d.wider
            if (w == null && on) { w = factory.create(PluginNames.WIDER)?.let { Stage(it) }; d.wider = w }
            if (w != null && (on || w.active)) w.run(on, oL, oR, n, ps(wk), fadeStep)
        }

        fun sends(anySolo: Boolean) {
            for (b in 0..5) java.util.Arrays.fill(busIn[b], 0, n, 0f)
            for (ch in SOURCES) {
                if (!active[ch]) continue
                var preReady = false
                for (b in 0..5) {
                    val db = sendDb[ch][b]
                    if (db <= -59.5 || sendMute[ch][b]) continue
                    val pre = sendPre[ch][b]
                    if (!pre && !audible(ch, anySolo)) continue
                    val g = dbToLin(db)
                    val dst = busIn[b]
                    if (pre) {
                        if (!preReady) {
                            for (i in 0 until n) preMono[ch][i] = if (stereo[ch]) (sigL[ch][i] + sigR[ch][i]) * 0.5f else sigL[ch][i]
                            preReady = true
                        }
                        for (i in 0 until n) dst[i] += preMono[ch][i] * g
                    } else {
                        for (i in 0 until n) dst[i] += (outL[ch][i] + outR[ch][i]) * 0.5f * g
                    }
                }
            }
        }

        fun auxReturns(anySolo: Boolean) {
            for (b in 0..5) {
                val ch = BUS_CH[b]
                var e = 0f
                for (i in 0 until n) { val a = abs(busIn[b][i]); if (a > e) e = a }
                if (e > 1e-5f) busHold[b] = sr * 5 else if (busHold[b] > 0) busHold[b] -= n
                if (busHold[b] <= 0) {
                    java.util.Arrays.fill(outL[ch], 0, n, 0f)
                    java.util.Arrays.fill(outR[ch], 0, n, 0f)
                    continue
                }
                aux[b].process(busIn[b], auxL, auxR, n, ps(PluginNames.AUX[b]))
                val f = if (audible(ch, anySolo)) dbToLin(faderDb[ch]) else 0f
                for (i in 0 until n) { outL[ch][i] = auxL[i] * f; outR[ch][i] = auxR[i] * f }
            }
        }

        fun master(anySolo: Boolean) {
            val oL = outL[MASTER]
            val oR = outR[MASTER]
            java.util.Arrays.fill(oL, 0, n, 0f)
            java.util.Arrays.fill(oR, 0, n, 0f)
            for (c in 0 until NCH) {
                if (c == MASTER) continue
                val l = outL[c]
                val r = outR[c]
                for (i in 0 until n) { oL[i] += l[i]; oR[i] += r[i] }
            }
            val g = dbToLin(gainDb[MASTER])
            for (i in 0 until n) { oL[i] *= g; oR[i] *= g }
            sigL[MASTER] = oL
            sigR[MASTER] = oR
            stereo[MASTER] = true
            runChain(MASTER)
            val f = if (mute[MASTER]) 0f else dbToLin(faderDb[MASTER])
            for (i in 0 until n) {
                oL[i] = (oL[i] * f).coerceIn(-1f, 1f)
                oR[i] = (oR[i] * f).coerceIn(-1f, 1f)
            }
            latencyBlock(oL, oR)
        }

        fun block() {
            val anySolo = solo.any { it }
            fillSources(anySolo)

            if (active[BROWSER] || active[PLAYER]) {
                for (i in 0 until n) {
                    var m = 0f
                    if (active[BROWSER]) m += (sigL[BROWSER][i] + sigR[BROWSER][i]) * 0.5f
                    if (active[PLAYER]) m += (sigL[PLAYER][i] + sigR[PLAYER][i]) * 0.5f
                    musicMono[i] = m
                }
                music.push(musicMono, n, tempoParams)
            }

            for (ch in SOURCES) {
                if (!active[ch]) {
                    java.util.Arrays.fill(outL[ch], 0, n, 0f)
                    java.util.Arrays.fill(outR[ch], 0, n, 0f)
                    continue
                }
                runChain(ch)
                panAndFade(ch, anySolo)
            }
            sends(anySolo)
            auxReturns(anySolo)
            master(anySolo)
        }
    }

    private fun runStream() {
        val sr = sampleRate
        val n = blockFrames
        refreshDevices()
        val track = try { buildTrack(sr, n) } catch (e: Exception) { running = false; return }
        val pipe = Pipeline(sr, n)
        psCache.clear()
        val outBuf = FloatArray(n * 2)
        var blockCount = 0
        var lastXr = 0
        var hint: HintHolder? = null
        if (Build.VERSION.SDK_INT >= 31 && cpuMode != 2) {
            try { hint = HintHolder(ctx, (n * 1e9 / sr).toLong()) } catch (_: Exception) {}
        }
        try {
            track.play()
            while (running && !restartRequested) {
                val tStart = System.nanoTime()
                pipe.block()
                var pk = 0f
                val inMic = pipe.sigL[MIC1]
                if (pipe.active[MIC1]) for (i in 0 until n) { val a = abs(inMic[i]); if (a > pk) pk = a }
                micPeakDb = if (pipe.active[MIC1]) linToDb(pk).toDouble() else -100.0

                val oL = pipe.outL[MASTER]
                val oR = pipe.outR[MASTER]
                for (i in 0 until n) { outBuf[i * 2] = oL[i]; outBuf[i * 2 + 1] = oR[i] }

                val busyNs = System.nanoTime() - tStart
                val load = busyNs * 100.0 / (n * 1e9 / sr)
                cpuLoad = cpuLoad * 0.9 + load * 0.1
                cpuPeak = if (load > cpuPeak) load else cpuPeak * 0.999
                hint?.report(busyNs)
                track.write(outBuf, 0, n * 2, AudioTrack.WRITE_BLOCKING)
                if ((++blockCount and 31) == 0) {
                    val x = track.underrunCount
                    if (adaptive && x > lastXr) {
                        try { track.bufferSizeInFrames = min(track.bufferCapacityInFrames, track.bufferSizeInFrames + n) } catch (_: Exception) {}
                    }
                    lastXr = x
                    xruns = x
                }

                for (c in 0 until NCH) updateMeter(c, pipe.outL[c], pipe.outR[c], n)
                val src = scopeSrc
                if (src >= 0) {
                    val ch = meterSources[src]
                    scopePush(pipe.outL[ch], pipe.outR[ch], n)
                    var lm = loud
                    if (lm == null) { lm = LoudnessMeter(sr, n); loud = lm }
                    lm.process(pipe.outL[ch], pipe.outR[ch], n)
                } else loud = null
                wav?.write(pipe.outL[recTap], pipe.outR[recTap], n)
            }
        } finally {
            pipe.close()
            hint?.close()
            try { track.stop(); track.release() } catch (_: Exception) {}
            harmRef = null
            musicRef = null
        }
    }

    private fun updateMeter(ch: Int, l: FloatArray, r: FloatArray, n: Int) {
        var pl = 0f
        var pr = 0f
        for (i in 0 until n) {
            val a = abs(l[i]); if (a > pl) pl = a
            val b = abs(r[i]); if (b > pr) pr = b
        }
        val dl = linToDb(pl)
        val dr = linToDb(pr)
        meterDb[ch * 2] = max(dl, meterDb[ch * 2] - 3f)
        meterDb[ch * 2 + 1] = max(dr, meterDb[ch * 2 + 1] - 3f)
    }
}
