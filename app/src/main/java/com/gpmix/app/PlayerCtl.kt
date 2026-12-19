package com.gpmix.app

import android.content.Context
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.provider.DocumentsContract
import android.provider.OpenableColumns
import org.json.JSONArray
import org.json.JSONObject
import java.nio.ByteBuffer
import java.nio.ByteOrder

/**
 * Pemutar file audio lokal. File didekode (MediaCodec) lalu dimasukkan ke channel Player di mesin,
 * sehingga fader, EQ, send, dan rekaman mixer berlaku juga untuk pemutar.
 */
class PlayerCtl(private val ctx: Context, private val host: Host, private val engine: AudioEngine) {

    private class Item(val uri: Uri, val name: String, val durSec: Int)

    private val list = ArrayList<Item>()
    private var cur = -1
    private var dec: Decoder? = null
    private var playing = false
    private var repeat = false
    private var shuffle = false
    private var fade = false

    // ---------------------------------------------------------------- daftar lagu

    private fun nameOf(uri: Uri): String {
        try {
            ctx.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use {
                if (it.moveToFirst()) return it.getString(0)
            }
        } catch (_: Exception) {}
        return uri.lastPathSegment ?: "audio"
    }

    private fun durOf(uri: Uri): Int = try {
        val r = MediaMetadataRetriever()
        r.setDataSource(ctx, uri)
        val ms = r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 0L
        r.release()
        (ms / 1000).toInt()
    } catch (_: Exception) { 0 }

    @Synchronized
    fun addUris(uris: List<Uri>) {
        for (u in uris) list.add(Item(u, nameOf(u), durOf(u)))
        if (cur < 0 && list.isNotEmpty()) cur = 0
    }

    fun addTree(tree: Uri) {
        val out = ArrayList<Uri>()
        try {
            walk(tree, DocumentsContract.getTreeDocumentId(tree), out, 0)
        } catch (_: Exception) {}
        out.sortBy { it.toString() }
        addUris(out)
        if (out.isEmpty()) host.toast("Tidak ada file audio di folder itu")
    }

    private fun walk(tree: Uri, docId: String, out: MutableList<Uri>, depth: Int) {
        if (depth > 4) return
        val children = DocumentsContract.buildChildDocumentsUriUsingTree(tree, docId)
        ctx.contentResolver.query(
            children,
            arrayOf(DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_MIME_TYPE),
            null, null, null
        )?.use { c ->
            while (c.moveToNext()) {
                val id = c.getString(0)
                val mime = c.getString(1) ?: ""
                if (mime == DocumentsContract.Document.MIME_TYPE_DIR) walk(tree, id, out, depth + 1)
                else if (mime.startsWith("audio/")) out.add(DocumentsContract.buildDocumentUriUsingTree(tree, id))
            }
        }
    }

    // ---------------------------------------------------------------- perintah

    @Synchronized
    fun command(cmd: String, arg: Double) {
        when (cmd) {
            "toggle" -> toggle()
            "next" -> step(1)
            "prev" -> step(-1)
            "add" -> host.pickAudio()
            "addfolder" -> host.pickAudioFolder()
            "play" -> play(arg.toInt())
            "remove" -> remove(arg.toInt())
            "seek" -> seek(arg)
            "repeat" -> repeat = arg != 0.0
            "shuffle" -> shuffle = arg != 0.0
            "fade" -> fade = arg != 0.0
        }
    }

    private fun toggle() {
        if (dec != null) {
            playing = !playing
            engine.playerPlaying = playing
        } else if (cur in list.indices) play(cur)
        else if (list.isNotEmpty()) play(0)
        else host.pickAudio()
    }

    private fun step(d: Int) {
        if (list.isEmpty()) return
        val n = if (shuffle) list.indices.random() else (cur + d + list.size) % list.size
        play(n)
    }

    private fun seek(frac: Double) {
        val d = dec ?: return
        val durUs = if (d.durUs > 0) d.durUs else (list.getOrNull(cur)?.durSec ?: 0) * 1_000_000L
        if (durUs > 0) d.seekToUs = (durUs * frac.coerceIn(0.0, 1.0)).toLong()
    }

    private fun remove(i: Int) {
        if (i !in list.indices) return
        if (i == cur) stopDecoder()
        list.removeAt(i)
        cur = if (list.isEmpty()) -1 else (if (i < cur) cur - 1 else cur).coerceAtMost(list.size - 1)
    }

    private fun stopDecoder() {
        dec?.stopFlag = true
        dec = null
        playing = false
        engine.playerPlaying = false
        engine.playerClear()
    }

    private fun play(i: Int) {
        if (i !in list.indices) return
        stopDecoder()
        cur = i
        playing = true
        engine.playerPlaying = true
        val d = Decoder(list[i])
        dec = d
        d.start()
    }

    /** Dipanggil dari thread decoder saat lagu habis. */
    @Synchronized
    private fun onTrackEnd(from: Decoder) {
        if (dec !== from) return
        if (repeat && list.size == 1) play(cur)
        else if (cur < list.size - 1 || repeat || shuffle) step(1)
        else stopDecoder()
    }

    @Synchronized
    fun state(): String {
        val o = JSONObject()
        val a = JSONArray()
        for (item in list) a.put(JSONObject().put("name", item.name).put("dur", item.durSec * 1000L))
        var pos = 0.0 // milidetik, sesuai harapan UI
        var dur = 0.0
        val d = dec
        if (d != null) {
            dur = if (d.durUs > 0) d.durUs / 1000.0 else (list.getOrNull(cur)?.durSec ?: 0) * 1000.0
            pos = (d.posUs / 1000.0 - engine.playerBuffered() * 1000.0 / engine.sampleRate).coerceAtLeast(0.0)
            if (dur > 0 && pos > dur) pos = dur
        }
        o.put("list", a).put("cur", cur).put("playing", playing && d != null)
        o.put("pos", pos).put("dur", dur).put("p", if (dur > 0) pos / dur else 0.0)
        o.put("repeat", if (repeat) 1 else 0).put("shuffle", if (shuffle) 1 else 0).put("fade", if (fade) 1 else 0)
        return o.toString()
    }

    fun shutdown() {
        stopDecoder()
    }

    // ---------------------------------------------------------------- decoder

    private inner class Decoder(private val item: Item) : Thread("gpmix-decode") {
        @Volatile var stopFlag = false
        @Volatile var seekToUs = -1L
        @Volatile var posUs = 0L
        @Volatile var durUs = 0L

        private var resPos = 0.0
        private var prevL = 0f
        private var prevR = 0f

        override fun run() {
            var extractor: MediaExtractor? = null
            var codec: MediaCodec? = null
            try {
                val ex = MediaExtractor()
                extractor = ex
                ex.setDataSource(ctx, item.uri, null)
                var track = -1
                var fmt: MediaFormat? = null
                for (i in 0 until ex.trackCount) {
                    val f = ex.getTrackFormat(i)
                    if ((f.getString(MediaFormat.KEY_MIME) ?: "").startsWith("audio/")) { track = i; fmt = f; break }
                }
                if (track < 0 || fmt == null) { host.toast("Format audio tidak didukung"); return }
                ex.selectTrack(track)
                if (fmt.containsKey(MediaFormat.KEY_DURATION)) durUs = fmt.getLong(MediaFormat.KEY_DURATION)

                val mime = fmt.getString(MediaFormat.KEY_MIME) ?: return
                val c = MediaCodec.createDecoderByType(mime)
                codec = c
                c.configure(fmt, null, null, 0)
                c.start()

                var rate = fmt.getInteger(MediaFormat.KEY_SAMPLE_RATE)
                var channels = fmt.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
                val info = MediaCodec.BufferInfo()
                var inputDone = false
                var outputDone = false

                while (!stopFlag && !outputDone) {
                    val st = seekToUs
                    if (st >= 0) {
                        seekToUs = -1
                        ex.seekTo(st, MediaExtractor.SEEK_TO_CLOSEST_SYNC)
                        c.flush()
                        engine.playerClear()
                        inputDone = false
                        posUs = st
                        resPos = 0.0
                    }
                    if (engine.playerBuffered() > engine.sampleRate) { sleep(10); continue }

                    if (!inputDone) {
                        val idx = c.dequeueInputBuffer(5000)
                        if (idx >= 0) {
                            val buf = c.getInputBuffer(idx)
                            val size = if (buf != null) ex.readSampleData(buf, 0) else -1
                            if (size < 0) {
                                c.queueInputBuffer(idx, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
                                inputDone = true
                            } else {
                                c.queueInputBuffer(idx, 0, size, ex.sampleTime, 0)
                                ex.advance()
                            }
                        }
                    }

                    val out = c.dequeueOutputBuffer(info, 5000)
                    if (out >= 0) {
                        if (info.size > 0) {
                            val ob = c.getOutputBuffer(out)
                            if (ob != null) {
                                ob.position(info.offset)
                                ob.limit(info.offset + info.size)
                                pushPcm(ob, info.size, rate, channels)
                                posUs = info.presentationTimeUs
                            }
                        }
                        c.releaseOutputBuffer(out, false)
                        if ((info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) outputDone = true
                    } else if (out == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                        val nf = c.outputFormat
                        rate = nf.getInteger(MediaFormat.KEY_SAMPLE_RATE)
                        channels = nf.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
                    }
                }

                if (!stopFlag) {
                    while (!stopFlag && engine.playerBuffered() > 0) sleep(20)
                    if (!stopFlag) onTrackEnd(this)
                }
            } catch (e: Exception) {
                if (!stopFlag) host.toast("Gagal memutar file")
            } finally {
                try { codec?.stop() } catch (_: Exception) {}
                try { codec?.release() } catch (_: Exception) {}
                try { extractor?.release() } catch (_: Exception) {}
            }
        }

        /** PCM 16-bit dari decoder -> stereo float pada sample rate mesin. */
        private fun pushPcm(ob: ByteBuffer, size: Int, rate: Int, channels: Int) {
            if (stopFlag || channels < 1) return
            val sb = ob.order(ByteOrder.nativeOrder()).asShortBuffer()
            val frames = size / 2 / channels
            if (frames <= 0) return
            val inL = FloatArray(frames)
            val inR = FloatArray(frames)
            for (i in 0 until frames) {
                val l = sb.get(i * channels) / 32768f
                val r = if (channels > 1) sb.get(i * channels + 1) / 32768f else l
                inL[i] = l
                inR[i] = r
            }
            if (fade && durUs > 3_000_000L) {
                val t = posUs / 1e6
                val total = durUs / 1e6
                val gIn = Math.min(1.0, t / 1.2)
                val gOut = Math.min(1.0, Math.max(0.0, total - t) / 1.5)
                val g = (gIn * gOut).toFloat()
                if (g < 0.999f) for (i in 0 until frames) { inL[i] *= g; inR[i] *= g }
            }
            val step = rate.toDouble() / engine.sampleRate
            if (step == 1.0) {
                engine.playerPush(inL, inR, frames)
                return
            }
            val maxOut = (frames / step).toInt() + 2
            val outL = FloatArray(maxOut)
            val outR = FloatArray(maxOut)
            var count = 0
            var pos = resPos
            while (count < maxOut) {
                val i0 = Math.floor(pos).toInt()
                if (i0 + 1 >= frames) break
                val frac = (pos - i0).toFloat()
                val aL = if (i0 < 0) prevL else inL[i0]
                val aR = if (i0 < 0) prevR else inR[i0]
                outL[count] = aL + (inL[i0 + 1] - aL) * frac
                outR[count] = aR + (inR[i0 + 1] - aR) * frac
                count++
                pos += step
            }
            resPos = pos - frames
            prevL = inL[frames - 1]
            prevR = inR[frames - 1]
            engine.playerPush(outL, outR, count)
        }
    }
}
