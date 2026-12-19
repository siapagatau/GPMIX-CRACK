package com.gpmix.app

import android.content.Context
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.net.Uri
import java.nio.ByteBuffer
import java.nio.ByteOrder

/** 16 sample pad. Sampel disimpan sebagai float stereo pada sample rate mesin. */
class PadEngine {
    class Sample(val l: FloatArray, val r: FloatArray, val name: String)

    private class Voice(val slot: Int, val sample: Sample) { var pos = 0 }

    private val lock = Any()
    private val samples = arrayOfNulls<Sample>(16)
    private val voices = ArrayList<Voice>()

    fun setSample(slot: Int, s: Sample?) {
        if (slot !in 0..15) return
        synchronized(lock) {
            samples[slot] = s
            voices.removeAll { it.slot == slot }
        }
    }

    fun sample(slot: Int): Sample? = if (slot in 0..15) synchronized(lock) { samples[slot] } else null

    fun trigger(slot: Int) {
        if (slot !in 0..15) return
        synchronized(lock) {
            val s = samples[slot] ?: return
            voices.removeAll { it.slot == slot }
            voices.add(Voice(slot, s))
        }
    }

    fun stop(slot: Int) { synchronized(lock) { voices.removeAll { it.slot == slot } } }
    fun stopAll() { synchronized(lock) { voices.clear() } }
    fun isPlaying(slot: Int): Boolean = synchronized(lock) { voices.any { it.slot == slot } }
    fun anyPlaying(): Boolean = synchronized(lock) { voices.isNotEmpty() }

    /** Menambahkan suara semua pad yang aktif ke l/r; mengembalikan true bila ada yang berbunyi. */
    fun mix(l: FloatArray, r: FloatArray, n: Int): Boolean {
        synchronized(lock) {
            if (voices.isEmpty()) return false
            val it = voices.iterator()
            while (it.hasNext()) {
                val v = it.next()
                val len = v.sample.l.size
                val count = minOf(n, len - v.pos)
                for (i in 0 until count) {
                    l[i] += v.sample.l[v.pos + i]
                    r[i] += v.sample.r[v.pos + i]
                }
                v.pos += count
                if (v.pos >= len) it.remove()
            }
            return true
        }
    }

    companion object {
        /** Dekode file audio (maks maxSeconds) menjadi stereo float pada targetSr. */
        fun decode(ctx: Context, uri: Uri, targetSr: Int, maxSeconds: Double): Array<FloatArray>? {
            var extractor: MediaExtractor? = null
            var codec: MediaCodec? = null
            try {
                val ex = MediaExtractor()
                extractor = ex
                ex.setDataSource(ctx, uri, null)
                var track = -1
                var fmt: MediaFormat? = null
                for (i in 0 until ex.trackCount) {
                    val f = ex.getTrackFormat(i)
                    if ((f.getString(MediaFormat.KEY_MIME) ?: "").startsWith("audio/")) { track = i; fmt = f; break }
                }
                if (track < 0 || fmt == null) return null
                ex.selectTrack(track)
                val mime = fmt.getString(MediaFormat.KEY_MIME) ?: return null
                val c = MediaCodec.createDecoderByType(mime)
                codec = c
                c.configure(fmt, null, null, 0)
                c.start()
                var rate = fmt.getInteger(MediaFormat.KEY_SAMPLE_RATE)
                var channels = fmt.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
                val maxFrames = (maxSeconds * rate).toInt()
                var left = FloatArray(maxFrames)
                var right = FloatArray(maxFrames)
                var total = 0
                val info = MediaCodec.BufferInfo()
                var inputDone = false
                var outputDone = false
                var spins = 0
                while (!outputDone && total < maxFrames && spins < 20000) {
                    spins++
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
                        val ob = c.getOutputBuffer(out)
                        if (ob != null && info.size > 0) {
                            ob.position(info.offset)
                            ob.limit(info.offset + info.size)
                            val sb = ob.order(ByteOrder.nativeOrder()).asShortBuffer()
                            val frames = info.size / 2 / channels
                            var i = 0
                            while (i < frames && total < maxFrames) {
                                val a = sb.get(i * channels) / 32768f
                                left[total] = a
                                right[total] = if (channels > 1) sb.get(i * channels + 1) / 32768f else a
                                total++
                                i++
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
                if (total <= 0) return null
                val step = rate.toDouble() / targetSr
                val outLen = (total / step).toInt()
                val outL = FloatArray(outLen)
                val outR = FloatArray(outLen)
                for (k in 0 until outLen) {
                    val pos = k * step
                    val i0 = pos.toInt().coerceAtMost(total - 1)
                    val i1 = (i0 + 1).coerceAtMost(total - 1)
                    val fr = (pos - i0).toFloat()
                    outL[k] = left[i0] + (left[i1] - left[i0]) * fr
                    outR[k] = right[i0] + (right[i1] - right[i0]) * fr
                }
                // fade pendek di ujung agar tidak ada klik
                val fade = minOf(outLen, (0.005 * targetSr).toInt())
                for (k in 0 until fade) {
                    val g = k / fade.toFloat()
                    outL[outLen - 1 - k] *= g
                    outR[outLen - 1 - k] *= g
                }
                return arrayOf(outL, outR)
            } catch (e: Exception) {
                return null
            } finally {
                try { codec?.stop() } catch (_: Exception) {}
                try { codec?.release() } catch (_: Exception) {}
                try { extractor?.release() } catch (_: Exception) {}
            }
        }
    }
}
