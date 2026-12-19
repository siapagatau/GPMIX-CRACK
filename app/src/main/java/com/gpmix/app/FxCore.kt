package com.gpmix.app

import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin

/** Sumber nilai parameter sebuah plug-in (nama parameter -> nilai, dengan bawaan). */
fun interface ParamSource {
    fun get(name: String, def: Double): Double
}

/** Plug-in yang memproses satu atau dua buffer di tempat. r = null berarti sinyal mono. */
abstract class Fx {
    /** True bila plug-in menghasilkan suara stereo dari sumber mono (mesin menyediakan buffer kanan). */
    open val needsStereo: Boolean get() = false

    abstract fun process(l: FloatArray, r: FloatArray?, n: Int, p: ParamSource)
}

/** Pengolah mono sederhana. */
interface MonoProc {
    fun process(buf: FloatArray, n: Int, p: ParamSource)
}

/** Membungkus MonoProc: satu instance untuk kiri dan satu lagi (dibuat saat perlu) untuk kanan. */
class DualMono(private val make: () -> MonoProc) : Fx() {
    private val left = make()
    private var right: MonoProc? = null

    override fun process(l: FloatArray, r: FloatArray?, n: Int, p: ParamSource) {
        left.process(l, n, p)
        if (r != null) {
            var rp = right
            if (rp == null) { rp = make(); right = rp }
            rp.process(r, n, p)
        }
    }
}

/** Efek aux: masuk mono, keluar stereo. */
abstract class AuxFx {
    abstract fun process(input: FloatArray, outL: FloatArray, outR: FloatArray, n: Int, p: ParamSource)
}

/** Tempo musik terdeteksi (BPM), 0 bila belum diketahui. */
object TempoState {
    @Volatile var bpm = 0.0
}

/** Panjang nilai not dalam ketukan seperempat, urutan sama dengan daftar "Note" di UI. */
val NOTE_BEATS = doubleArrayOf(
    0.03125, 0.0625, 0.125, 1.0 / 6.0, 0.25, 1.0 / 3.0, 0.375, 0.5, 2.0 / 3.0, 0.75, 1.0,
    4.0 / 3.0, 1.5, 2.0, 3.0, 4.0, 8.0, 16.0, 32.0, 64.0, 128.0, 256.0
)

fun noteMs(index: Int, bpm: Double): Double {
    val b = NOTE_BEATS[index.coerceIn(0, NOTE_BEATS.size - 1)]
    return b * 60000.0 / bpm
}

/** Frekuensi LFO: bebas (Hz) atau mengikuti tempo (satu siklus per panjang not). */
fun lfoRate(p: ParamSource, freeDefault: Double, syncDefault: Double, noteDefault: Double): Double {
    val sync = p.get("Sync", syncDefault).toInt()
    val bpm = TempoState.bpm
    return if (sync == 1 && bpm > 0) 1000.0 / noteMs(p.get("Note", noteDefault).toInt(), bpm) else p.get("Rate", freeDefault)
}

/** Crossfade saat plug-in dinyalakan/dimatikan supaya tidak ada bunyi klik. */
class Stage(val fx: Fx) {
    private var mix = 0f
    val active: Boolean get() = mix > 0f
    private var dryL = FloatArray(0)
    private var dryR = FloatArray(0)

    fun run(on: Boolean, l: FloatArray, r: FloatArray?, n: Int, p: ParamSource, step: Float) {
        val target = if (on) 1f else 0f
        if (mix == target) {
            if (on) fx.process(l, r, n, p)
            return
        }
        if (dryL.size < n) { dryL = FloatArray(n); dryR = FloatArray(n) }
        System.arraycopy(l, 0, dryL, 0, n)
        if (r != null) System.arraycopy(r, 0, dryR, 0, n)
        fx.process(l, r, n, p)
        for (i in 0 until n) {
            mix = if (mix < target) min(target, mix + step) else max(target, mix - step)
            l[i] = dryL[i] * (1f - mix) + l[i] * mix
            if (r != null) r[i] = dryR[i] * (1f - mix) + r[i] * mix
        }
    }
}

/** FFT radix-2 kompleks (in-place) dengan tabel putar yang sudah dihitung. */
class Fft(val size: Int) {
    private val cosT = DoubleArray(size / 2)
    private val sinT = DoubleArray(size / 2)
    private val rev = IntArray(size)

    init {
        for (i in 0 until size / 2) {
            val a = -2.0 * PI * i / size
            cosT[i] = cos(a)
            sinT[i] = sin(a)
        }
        val bits = Integer.numberOfTrailingZeros(size)
        for (i in 0 until size) rev[i] = Integer.reverse(i) ushr (32 - bits)
    }

    fun transform(re: DoubleArray, im: DoubleArray, inverse: Boolean) {
        for (i in 0 until size) {
            val j = rev[i]
            if (j > i) {
                val tr = re[i]; re[i] = re[j]; re[j] = tr
                val ti = im[i]; im[i] = im[j]; im[j] = ti
            }
        }
        var len = 2
        while (len <= size) {
            val half = len / 2
            val step = size / len
            var i = 0
            while (i < size) {
                for (k in 0 until half) {
                    val wr = cosT[k * step]
                    val wi = if (inverse) -sinT[k * step] else sinT[k * step]
                    val a = i + k
                    val b = a + half
                    val tr = re[b] * wr - im[b] * wi
                    val ti = re[b] * wi + im[b] * wr
                    re[b] = re[a] - tr
                    im[b] = im[a] - ti
                    re[a] += tr
                    im[a] += ti
                }
                i += len
            }
            len = len shl 1
        }
        if (inverse) {
            val inv = 1.0 / size.toDouble()
            for (n in 0 until size) { re[n] = re[n] * inv; im[n] = im[n] * inv }
        }
    }
}

/** Penyaring satu kutub (low-pass / high-pass) murah untuk jalur umpan balik. */
class OnePole {
    private var z = 0f
    fun lowpass(x: Float, a: Float): Float { z += a * (x - z); return z }
    fun reset() { z = 0f }
}

fun onePoleCoef(freq: Double, sr: Int): Float {
    val f = freq.coerceIn(10.0, sr * 0.45)
    return (1.0 - Math.exp(-2.0 * PI * f / sr)).toFloat()
}

fun clamp01(x: Double) = x.coerceIn(0.0, 1.0)
fun absf(x: Float) = abs(x)

/** Koefisien penghalus eksponensial untuk waktu ms. */
fun envCoef(ms: Double, sr: Int): Float = Math.exp(-1.0 / (max(0.01, ms) * 0.001 * sr)).toFloat()
