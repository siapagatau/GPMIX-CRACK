package com.gpmix.app

import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioPlaybackCaptureConfiguration
import android.media.AudioRecord
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import androidx.annotation.RequiresApi
import kotlin.math.max

/** Menangkap suara aplikasi lain (AudioPlaybackCapture) dan memasukkannya ke channel Browser. */
object AppCapture {
    @Volatile var on = false
        private set
    var engine: AudioEngine? = null

    private var projection: MediaProjection? = null
    private var rec: AudioRecord? = null
    private var thread: Thread? = null

    fun start(ctx: Context, resultCode: Int, data: Intent): Boolean {
        if (Build.VERSION.SDK_INT < 29) return false
        return try { startApi29(ctx, resultCode, data) } catch (e: Exception) { stop(); false }
    }

    @RequiresApi(29)
    private fun startApi29(ctx: Context, resultCode: Int, data: Intent): Boolean {
        stop()
        val mpm = ctx.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        val proj = mpm.getMediaProjection(resultCode, data) ?: return false
        proj.registerCallback(object : MediaProjection.Callback() {
            override fun onStop() { stop() }
        }, Handler(Looper.getMainLooper()))
        projection = proj
        val cfg = AudioPlaybackCaptureConfiguration.Builder(proj)
            .addMatchingUsage(AudioAttributes.USAGE_MEDIA)
            .addMatchingUsage(AudioAttributes.USAGE_GAME)
            .addMatchingUsage(AudioAttributes.USAGE_UNKNOWN)
            .build()
        val fmt = AudioFormat.Builder()
            .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
            .setSampleRate(48000)
            .setChannelMask(AudioFormat.CHANNEL_IN_STEREO)
            .build()
        val minBuf = AudioRecord.getMinBufferSize(48000, AudioFormat.CHANNEL_IN_STEREO, AudioFormat.ENCODING_PCM_16BIT)
        val r = AudioRecord.Builder()
            .setAudioPlaybackCaptureConfig(cfg)
            .setAudioFormat(fmt)
            .setBufferSizeInBytes(max(minBuf, 48000 * 4 / 5))
            .build()
        if (r.state != AudioRecord.STATE_INITIALIZED) { r.release(); stop(); return false }
        r.startRecording()
        rec = r
        on = true
        thread = Thread({ pump(r) }, "gpmix-appcapture").also { it.start() }
        return true
    }

    private fun pump(r: AudioRecord) {
        val shorts = ShortArray(960) // 10 ms stereo pada 48 kHz
        while (on && rec === r) {
            val got = r.read(shorts, 0, shorts.size)
            if (got <= 0) { if (got < 0) break else continue }
            val bytes = ByteArray(8 + got * 2)
            bytes[0] = (48000 and 0xff).toByte()
            bytes[1] = ((48000 shr 8) and 0xff).toByte()
            bytes[2] = ((48000 shr 16) and 0xff).toByte()
            bytes[3] = 0
            bytes[4] = 1
            var o = 8
            for (i in 0 until got) {
                val v = shorts[i].toInt()
                bytes[o++] = (v and 0xff).toByte()
                bytes[o++] = ((v shr 8) and 0xff).toByte()
            }
            engine?.pushBrowserPcm(bytes)
        }
    }

    fun stop() {
        on = false
        try { rec?.stop() } catch (_: Exception) {}
        try { rec?.release() } catch (_: Exception) {}
        rec = null
        try { projection?.stop() } catch (_: Exception) {}
        projection = null
        thread = null
    }
}
