package com.gpmix.app

import kotlin.math.abs
import kotlin.math.exp
import kotlin.math.log10
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow

fun dbToLin(db: Double): Float = 10.0.pow(db / 20.0).toFloat()

fun linToDb(x: Float): Float = if (x < 1e-6f) -100f else (20.0 * log10(x.toDouble())).toFloat()

/** Filter biquad (rumus RBJ). Tipe: 0 bell, 1 low shelf, 2 high shelf, 3 high-pass, 4 low-pass, 5 band-pass. */
class Biquad {
    private var b0 = 1.0
    private var b1 = 0.0
    private var b2 = 0.0
    private var a1 = 0.0
    private var a2 = 0.0
    private var z1 = 0.0
    private var z2 = 0.0

    fun configure(type: Int, sr: Int, freq: Double, q: Double, gainDb: Double) {
        val f = freq.coerceIn(10.0, sr * 0.45)
        val qq = q.coerceIn(0.1, 20.0)
        val w0 = 2.0 * Math.PI * f / sr
        val cw = Math.cos(w0)
        val sw = Math.sin(w0)
        val alpha = sw / (2.0 * qq)
        val a = Math.pow(10.0, gainDb / 40.0)
        val sqa = Math.sqrt(a)
        val nb0: Double
        val nb1: Double
        val nb2: Double
        val na0: Double
        val na1: Double
        val na2: Double
        when (type) {
            1 -> {
                nb0 = a * ((a + 1) - (a - 1) * cw + 2 * sqa * alpha)
                nb1 = 2 * a * ((a - 1) - (a + 1) * cw)
                nb2 = a * ((a + 1) - (a - 1) * cw - 2 * sqa * alpha)
                na0 = (a + 1) + (a - 1) * cw + 2 * sqa * alpha
                na1 = -2 * ((a - 1) + (a + 1) * cw)
                na2 = (a + 1) + (a - 1) * cw - 2 * sqa * alpha
            }
            2 -> {
                nb0 = a * ((a + 1) + (a - 1) * cw + 2 * sqa * alpha)
                nb1 = -2 * a * ((a - 1) + (a + 1) * cw)
                nb2 = a * ((a + 1) + (a - 1) * cw - 2 * sqa * alpha)
                na0 = (a + 1) - (a - 1) * cw + 2 * sqa * alpha
                na1 = 2 * ((a - 1) - (a + 1) * cw)
                na2 = (a + 1) - (a - 1) * cw - 2 * sqa * alpha
            }
            3 -> {
                nb0 = (1 + cw) / 2; nb1 = -(1 + cw); nb2 = (1 + cw) / 2
                na0 = 1 + alpha; na1 = -2 * cw; na2 = 1 - alpha
            }
            4 -> {
                nb0 = (1 - cw) / 2; nb1 = 1 - cw; nb2 = (1 - cw) / 2
                na0 = 1 + alpha; na1 = -2 * cw; na2 = 1 - alpha
            }
            5 -> {
                nb0 = alpha; nb1 = 0.0; nb2 = -alpha
                na0 = 1 + alpha; na1 = -2 * cw; na2 = 1 - alpha
            }
            else -> {
                nb0 = 1 + alpha * a; nb1 = -2 * cw; nb2 = 1 - alpha * a
                na0 = 1 + alpha / a; na1 = -2 * cw; na2 = 1 - alpha / a
            }
        }
        b0 = nb0 / na0
        b1 = nb1 / na0
        b2 = nb2 / na0
        a1 = na1 / na0
        a2 = na2 / na0
    }

    fun process(buf: FloatArray, n: Int) {
        for (i in 0 until n) {
            val x = buf[i].toDouble()
            val y = b0 * x + z1
            z1 = b1 * x - a1 * y + z2
            z2 = b2 * x - a2 * y
            buf[i] = y.toFloat()
        }
    }
}

/** EQ 6 band + high-pass + low-pass. Parameter dibaca lewat fungsi baca(nama, bawaan). */
class EqFx(private val sr: Int) {
    private val bands = Array(6) { Biquad() }
    private val hp = Biquad()
    private val lp = Biquad()
    private val bandFreqDefault = doubleArrayOf(60.0, 200.0, 800.0, 3200.0, 8000.0, 12000.0)

    fun process(buf: FloatArray, n: Int, read: (String, Double) -> Double) {
        if (read("HP On", 0.0) > 0.5) {
            hp.configure(3, sr, read("HP Freq", 25.0), 0.707, 0.0)
            hp.process(buf, n)
        }
        for (b in 0 until 6) {
            val tag = "B${b + 1}"
            if (read("$tag On", 0.0) < 0.5) continue
            val shape = read("$tag Shape", 0.0).toInt()
            val type = when (shape) { 1 -> 1; 2 -> 2; else -> 0 }
            bands[b].configure(type, sr, read("$tag Freq", bandFreqDefault[b]), read("$tag Q", 0.71), read("$tag Gain", 0.0))
            bands[b].process(buf, n)
        }
        if (read("LP On", 0.0) > 0.5) {
            lp.configure(4, sr, read("LP Freq", 20000.0), 0.707, 0.0)
            lp.process(buf, n)
        }
        val out = dbToLin(read("Out Gain", 0.0))
        if (out != 1f) for (i in 0 until n) buf[i] *= out
    }
}

/** Pengubah nada: dua tap delay yang digeser dan di-crossfade (jendela 50 ms). */
class PitchShiftFx(private val sr: Int) {
    private val w = max(512, (sr * 0.05).toInt())
    private val line = FloatArray(w * 2 + 8)
    private var wr = 0
    private var ph = 0.0

    private fun tap(delay: Double): Float {
        var pos = wr - delay
        if (pos < 0) pos += line.size
        val i0 = pos.toInt()
        val frac = (pos - i0).toFloat()
        val i1 = if (i0 + 1 >= line.size) 0 else i0 + 1
        return line[i0] + (line[i1] - line[i0]) * frac
    }

    fun process(buf: FloatArray, n: Int, semitones: Double, mix: Float) {
        val ratio = Math.pow(2.0, semitones / 12.0)
        val inc = (1.0 - ratio) / w
        for (i in 0 until n) {
            val dry = buf[i]
            line[wr] = dry
            val pa = ph
            var pb = ph + 0.5
            if (pb >= 1.0) pb -= 1.0
            val a = tap(pa * w)
            val b = tap(pb * w)
            val wa = (0.5 - 0.5 * Math.cos(2.0 * Math.PI * pa)).toFloat()
            val wet = a * wa + b * (1f - wa)
            buf[i] = dry * (1f - mix) + wet * mix
            if (++wr >= line.size) wr = 0
            ph += inc
            if (ph >= 1.0) ph -= 1.0 else if (ph < 0.0) ph += 1.0
        }
    }
}

/** Distorsi: mode 0 Tube, 1 Hard, 2 Fuzz, 3 Fold, 4 Crush. */
class DistortionFx(private val sr: Int) {
    private var lp = 0f
    private var dc = 0f
    private var held = 0f
    private var holdCount = 0

    fun process(
        buf: FloatArray, n: Int, mode: Int, driveDb: Double, bias: Double, tone: Double,
        bits: Int, down: Int, outDb: Double, mix: Double
    ) {
        val drive = dbToLin(driveDb)
        val offset = (bias / 100.0).toFloat() * 0.5f
        val cutoff = 1500.0 + (tone / 100.0).coerceIn(0.0, 1.0) * 10500.0
        val a = Math.exp(-2.0 * Math.PI * cutoff / sr).toFloat()
        val out = dbToLin(outDb)
        val m = (mix / 100.0).toFloat().coerceIn(0f, 1f)
        val levels = Math.pow(2.0, (bits.coerceIn(2, 16) - 1).toDouble()).toFloat()
        val hold = down.coerceIn(1, 32)
        for (i in 0 until n) {
            val dry = buf[i]
            val x = dry * drive + offset
            var y = when (mode) {
                1 -> x.coerceIn(-1f, 1f) * 0.8f
                2 -> Math.tanh(x * 4.0).toFloat() * 0.7f
                3 -> Math.sin(x * 1.5).toFloat() * 0.8f
                4 -> {
                    if (holdCount <= 0) {
                        val t = Math.tanh(x.toDouble()).toFloat()
                        held = Math.round(t * levels) / levels
                        holdCount = hold
                    }
                    holdCount--
                    held
                }
                else -> Math.tanh(x.toDouble()).toFloat()
            }
            dc += 0.0005f * (y - dc)
            y -= dc
            lp = (1f - a) * y + a * lp
            buf[i] = dry * (1f - m) + lp * out * m
        }
    }
}

/** Penghilang dengung listrik: takik pada frekuensi jala-jala dan harmoniknya. */
class HumFx(private val sr: Int) {
    private val notches = Array(8) { Biquad() }

    fun process(buf: FloatArray, n: Int, mainsHz: Double, harmonics: Int, depthDb: Double) {
        val count = harmonics.coerceIn(1, 8)
        for (h in 1..count) {
            val f = mainsHz * h
            if (f >= sr * 0.45) break
            notches[h - 1].configure(0, sr, f, 25.0, -depthDb.coerceIn(0.0, 60.0))
            notches[h - 1].process(buf, n)
        }
    }
}

/** Megafon: pita sempit, resonansi corong, distorsi, desis. */
class MegaphoneFx(private val sr: Int) {
    private val hp = Biquad()
    private val lp = Biquad()
    private val horn = Biquad()
    private val dry = FloatArray(4096)
    private var seed = 12345

    fun process(
        buf: FloatArray, n: Int, lowCut: Double, highCut: Double, hornFreq: Double, resDb: Double,
        drive: Double, hiss: Double, mix: Double, outDb: Double
    ) {
        if (n > dry.size) return
        System.arraycopy(buf, 0, dry, 0, n)
        hp.configure(3, sr, lowCut, 0.8, 0.0)
        lp.configure(4, sr, highCut, 0.8, 0.0)
        horn.configure(0, sr, hornFreq, 2.0, resDb)
        hp.process(buf, n)
        lp.process(buf, n)
        horn.process(buf, n)
        val g = 1f + (drive / 100.0).toFloat() * 12f
        val noise = (hiss / 100.0).toFloat() * 0.05f
        val out = dbToLin(outDb)
        val m = (mix / 100.0).toFloat().coerceIn(0f, 1f)
        for (i in 0 until n) {
            seed = seed * 1103515245 + 12345
            val r = ((seed shr 16) and 0x7fff) / 16384f - 1f
            val wet = Math.tanh((buf[i] * g).toDouble()).toFloat() * 0.8f + r * noise
            buf[i] = dry[i] * (1f - m) + wet * out * m
        }
    }
}

/**
 * Meter loudness gaya ITU-R BS.1770: K-weighting, momentary (400 ms) dan short-term (3 s) dalam LUFS,
 * serta puncak sampel sejak reset.
 */
class LoudnessMeter(private val sr: Int, private val blockFrames: Int) {
    private val shelf = arrayOf(Biquad(), Biquad())
    private val highpass = arrayOf(Biquad(), Biquad())
    private val tmp = Array(2) { FloatArray(blockFrames) }
    private val ring = DoubleArray((3.0 * sr / blockFrames).toInt() + 2)
    private var idx = 0
    private var filled = 0
    private var peak = 0f

    init {
        for (c in 0..1) {
            shelf[c].configure(2, sr, 1681.97, 0.70717, 3.99984)
            highpass[c].configure(3, sr, 38.1355, 0.5003, 0.0)
        }
    }

    @Synchronized
    fun process(l: FloatArray, r: FloatArray, n: Int) {
        if (n > blockFrames) return
        System.arraycopy(l, 0, tmp[0], 0, n)
        System.arraycopy(r, 0, tmp[1], 0, n)
        var sum = 0.0
        for (c in 0..1) {
            shelf[c].process(tmp[c], n)
            highpass[c].process(tmp[c], n)
            var acc = 0.0
            for (i in 0 until n) { val v = tmp[c][i].toDouble(); acc += v * v }
            sum += acc / n
        }
        for (i in 0 until n) {
            val a = abs(l[i]); if (a > peak) peak = a
            val b = abs(r[i]); if (b > peak) peak = b
        }
        ring[idx] = sum
        idx = (idx + 1) % ring.size
        if (filled < ring.size) filled++
    }

    private fun lufs(seconds: Double): Double {
        val blocks = Math.min(filled, Math.max(1, (seconds * sr / blockFrames).toInt()))
        if (blocks <= 0) return -100.0
        var acc = 0.0
        for (k in 1..blocks) acc += ring[(idx - k + ring.size) % ring.size]
        val ms = acc / blocks
        return if (ms < 1e-10) -100.0 else -0.691 + 10.0 * Math.log10(ms)
    }

    @Synchronized
    fun csv(): String {
        val peakDb = if (peak < 1e-5f) -100.0 else 20.0 * Math.log10(peak.toDouble())
        return String.format(java.util.Locale.US, "0,%.1f,%.1f,%.1f", lufs(0.4), lufs(3.0), peakDb)
    }

    @Synchronized
    fun reset() {
        java.util.Arrays.fill(ring, 0.0)
        filled = 0
        idx = 0
        peak = 0f
    }
}
