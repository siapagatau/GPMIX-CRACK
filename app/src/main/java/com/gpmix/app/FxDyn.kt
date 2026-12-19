package com.gpmix.app

import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sqrt

/** Reduksi kompresor (dB positif) dengan soft knee. */
fun compReductionDb(levelDb: Double, thr: Double, ratio: Double, knee: Double): Double {
    val over = levelDb - thr
    val slope = 1.0 - 1.0 / ratio.coerceAtLeast(1.0)
    return when {
        2.0 * over < -knee -> 0.0
        knee > 0.0 && 2.0 * abs(over) <= knee -> slope * (over + knee / 2.0).pow(2.0) / (2.0 * knee)
        else -> slope * over
    }
}

/** Reduksi expander ke bawah (dB positif), dibatasi range. */
fun expReductionDb(levelDb: Double, thr: Double, ratio: Double, knee: Double, range: Double): Double {
    val under = thr - levelDb
    val slope = ratio.coerceAtLeast(1.0) - 1.0
    val r = when {
        2.0 * under < -knee -> 0.0
        knee > 0.0 && 2.0 * abs(under) <= knee -> slope * (under + knee / 2.0).pow(2.0) / (2.0 * knee)
        else -> slope * under
    }
    return min(r, range)
}

/** Kompresor dengan knee, mix paralel, dan filter high-pass pada jalur deteksi. */
class CompProc(private val sr: Int) : MonoProc {
    private var red = 0f
    private val keyHp = Biquad()
    private val tmp = FloatArray(4096)

    override fun process(buf: FloatArray, n: Int, p: ParamSource) {
        val thr = p.get("Threshold", -18.0)
        val ratio = p.get("Ratio", 4.0)
        val knee = p.get("Knee", 6.0)
        val ca = envCoef(p.get("Attack", 10.0), sr)
        val cr = envCoef(p.get("Release", 120.0), sr)
        val makeup = dbToLin(p.get("Makeup", 0.0))
        val mix = (p.get("Mix", 100.0) / 100.0).toFloat().coerceIn(0f, 1f)
        val keyHz = p.get("Key HP", 20.0)
        val useKey = keyHz > 25.0 && n <= tmp.size
        if (useKey) {
            keyHp.configure(3, sr, keyHz, 0.707, 0.0)
            System.arraycopy(buf, 0, tmp, 0, n)
            keyHp.process(tmp, n)
        }
        for (i in 0 until n) {
            val det = abs(if (useKey) tmp[i] else buf[i])
            val target = compReductionDb(linToDb(det).toDouble(), thr, ratio, knee).toFloat()
            red = if (target > red) ca * red + (1f - ca) * target else cr * red + (1f - cr) * target
            val wet = buf[i] * dbToLin(-red.toDouble()) * makeup
            buf[i] = buf[i] * (1f - mix) + wet * mix
        }
    }
}

/** Limiter puncak: serangan seketika, pelepasan halus, tidak pernah melewati ceiling. */
class LimiterProc(private val sr: Int) : MonoProc {
    private var g = 1f

    override fun process(buf: FloatArray, n: Int, p: ParamSource) {
        val inGain = dbToLin(p.get("Gain", 0.0))
        val ceil = dbToLin(p.get("Ceiling", -0.3))
        val rc = envCoef(max(10.0, p.get("Release", 100.0)), sr)
        for (i in 0 until n) {
            val x = buf[i] * inGain
            val a = abs(x)
            val target = if (a > ceil) ceil / a else 1f
            g = if (target < g) target else rc * g + (1f - rc) * target
            buf[i] = x * g
        }
    }
}

/** Expander ke bawah: threshold, ratio, knee, hold, detektor peak/RMS, filter kunci, mix. */
class ExpanderProc(private val sr: Int) : MonoProc {
    private var red = 0f
    private var hold = 0
    private var peak = 0f
    private var ms = 0f
    private val hp = Biquad()
    private val lp = Biquad()
    private val tmp = FloatArray(4096)

    override fun process(buf: FloatArray, n: Int, p: ParamSource) {
        val thr = p.get("Threshold", -45.0)
        val ratio = p.get("Ratio", 3.0)
        val range = p.get("Range", 40.0)
        val knee = p.get("Knee", 6.0)
        val ca = envCoef(p.get("Attack", 1.0), sr)
        val cr = envCoef(p.get("Release", 150.0), sr)
        val holdSamples = (p.get("Hold", 30.0) * 0.001 * sr).toInt()
        val rms = p.get("Detector", 1.0) >= 0.5
        val mix = (p.get("Mix", 100.0) / 100.0).toFloat().coerceIn(0f, 1f)
        val keyHp = p.get("Key HP", 20.0)
        val keyLp = p.get("Key LP", 20000.0)
        val filtered = (keyHp > 25.0 || keyLp < 19000.0) && n <= tmp.size
        if (filtered) {
            System.arraycopy(buf, 0, tmp, 0, n)
            if (keyHp > 25.0) { hp.configure(3, sr, keyHp, 0.707, 0.0); hp.process(tmp, n) }
            if (keyLp < 19000.0) { lp.configure(4, sr, keyLp, 0.707, 0.0); lp.process(tmp, n) }
        }
        val msCoef = envCoef(10.0, sr)
        val peakRel = envCoef(20.0, sr)
        for (i in 0 until n) {
            val x = if (filtered) tmp[i] else buf[i]
            val level: Float
            if (rms) {
                ms = msCoef * ms + (1f - msCoef) * x * x
                level = sqrt(ms)
            } else {
                val a = abs(x)
                peak = if (a > peak) a else peakRel * peak
                level = peak
            }
            var target = expReductionDb(linToDb(level).toDouble(), thr, ratio, knee, range).toFloat()
            if (target <= 0.01f) hold = holdSamples
            else if (hold > 0) { hold--; target = 0f }
            red = if (target > red) cr * red + (1f - cr) * target else ca * red + (1f - ca) * target
            val wet = buf[i] * dbToLin(-red.toDouble())
            buf[i] = buf[i] * (1f - mix) + wet * mix
        }
    }
}

/** De-esser: mode Split (hanya pita desis diturunkan) atau Wide (seluruh sinyal), plus Listen. */
class DeEsserProc(private val sr: Int) : MonoProc {
    private val detector = Biquad()
    private val tmp = FloatArray(4096)
    private var env = 0f
    private var red = 0f

    override fun process(buf: FloatArray, n: Int, p: ParamSource) {
        if (n > tmp.size) return
        val thr = p.get("Threshold", -30.0)
        val range = p.get("Range", 12.0)
        val ca = envCoef(p.get("Attack", 0.5), sr)
        val cr = envCoef(p.get("Release", 40.0), sr)
        val wide = p.get("Mode", 0.0) >= 0.5
        val listen = p.get("Listen", 0.0) >= 0.5
        detector.configure(5, sr, p.get("Frequency", 6500.0), p.get("Q", 1.5), 0.0)
        System.arraycopy(buf, 0, tmp, 0, n)
        detector.process(tmp, n)
        val envRel = envCoef(5.0, sr)
        for (i in 0 until n) {
            val a = abs(tmp[i])
            env = if (a > env) a else envRel * env
            val over = linToDb(env) - thr
            val target = if (over > 0) min(range, over).toFloat() else 0f
            red = if (target > red) ca * red + (1f - ca) * target else cr * red + (1f - cr) * target
            val g = dbToLin(-red.toDouble())
            buf[i] = when {
                listen -> tmp[i]
                wide -> buf[i] * g
                else -> buf[i] - tmp[i] * (1f - g)
            }
        }
    }
}

/** Ducking: menurunkan channel ini saat channel kunci cukup keras. keyDb diisi oleh mesin tiap blok. */
class DuckingFx(private val sr: Int) : Fx() {
    @Volatile var keyDb = -100.0
    private var red = 0f

    override fun process(l: FloatArray, r: FloatArray?, n: Int, p: ParamSource) {
        val thr = p.get("Threshold", -24.0)
        val maxRed = -p.get("Range", -12.0).toFloat().coerceAtMost(0f)
        val ca = envCoef(p.get("Attack", 50.0), sr)
        val cr = envCoef(p.get("Release", 1200.0), sr)
        val target = if (keyDb > thr) maxRed else 0f
        for (i in 0 until n) {
            red = if (target > red) ca * red + (1f - ca) * target else cr * red + (1f - cr) * target
            val g = dbToLin(-red.toDouble())
            l[i] *= g
            if (r != null) r[i] *= g
        }
    }
}

/** Kompresor sederhana per pita untuk Multiband. */
private class BandComp(private val sr: Int) {
    private var red = 0f
    fun process(buf: FloatArray, n: Int, thr: Double, ratio: Double, atk: Double, rel: Double, gainDb: Double) {
        val ca = envCoef(atk, sr)
        val cr = envCoef(rel, sr)
        val gain = dbToLin(gainDb)
        for (i in 0 until n) {
            val target = compReductionDb(linToDb(abs(buf[i])).toDouble(), thr, ratio, 0.0).toFloat()
            red = if (target > red) ca * red + (1f - ca) * target else cr * red + (1f - cr) * target
            buf[i] = buf[i] * dbToLin(-red.toDouble()) * gain
        }
    }
}

/** Multiband: crossover Linkwitz-Riley orde 4 membagi empat pita, tiap pita punya kompresor. */
class MultibandProc(private val sr: Int) : MonoProc {
    private val lp1 = arrayOf(Biquad(), Biquad(), Biquad(), Biquad())
    private val hp1 = arrayOf(Biquad(), Biquad(), Biquad(), Biquad())
    private val lp2 = arrayOf(Biquad(), Biquad())
    private val hp2 = arrayOf(Biquad(), Biquad())
    private val lp3 = arrayOf(Biquad(), Biquad())
    private val hp3 = arrayOf(Biquad(), Biquad())
    private val comps = Array(4) { BandComp(sr) }
    private val low = FloatArray(4096)
    private val rest = FloatArray(4096)
    private val lowMid = FloatArray(4096)
    private val rest2 = FloatArray(4096)
    private val mid = FloatArray(4096)
    private val high = FloatArray(4096)
    private val names = arrayOf("Low", "LowMid", "Mid", "High")
    private val defThr = doubleArrayOf(-24.0, -22.0, -20.0, -18.0)
    private val defRatio = doubleArrayOf(2.5, 2.3, 2.0, 1.8)
    private val defAtk = doubleArrayOf(15.0, 10.0, 6.0, 3.0)
    private val defRel = doubleArrayOf(180.0, 150.0, 110.0, 80.0)

    private fun lr(arr: Array<Biquad>, type: Int, f: Double, buf: FloatArray, n: Int) {
        for (b in arr) { b.configure(type, sr, f, 0.7071, 0.0); b.process(buf, n) }
    }

    override fun process(buf: FloatArray, n: Int, p: ParamSource) {
        if (n > low.size) return
        val f1 = p.get("Low / Low-Mid", 120.0)
        val f2 = p.get("Low-Mid / Mid", 500.0)
        val f3 = p.get("Mid / High", 3000.0)
        System.arraycopy(buf, 0, low, 0, n)
        System.arraycopy(buf, 0, rest, 0, n)
        lr(lp1, 4, f1, low, n)
        lr(hp1, 3, f1, rest, n)
        System.arraycopy(rest, 0, lowMid, 0, n)
        System.arraycopy(rest, 0, rest2, 0, n)
        lr(lp2, 4, f2, lowMid, n)
        lr(hp2, 3, f2, rest2, n)
        System.arraycopy(rest2, 0, mid, 0, n)
        System.arraycopy(rest2, 0, high, 0, n)
        lr(lp3, 4, f3, mid, n)
        lr(hp3, 3, f3, high, n)
        val bands = arrayOf(low, lowMid, mid, high)
        for (b in 0 until 4) {
            val nm = names[b]
            comps[b].process(
                bands[b], n, p.get("$nm Thresh", defThr[b]), p.get("$nm Ratio", defRatio[b]),
                p.get("$nm Attack", defAtk[b]), p.get("$nm Release", defRel[b]), p.get("$nm Gain", 0.0)
            )
        }
        val mix = (p.get("Mix", 100.0) / 100.0).toFloat().coerceIn(0f, 1f)
        val out = dbToLin(p.get("Output", 0.0))
        for (i in 0 until n) {
            val wet = low[i] + lowMid[i] + mid[i] + high[i]
            buf[i] = (buf[i] * (1f - mix) + wet * mix) * out
        }
    }
}

/** Feedback killer: mendeteksi nada melengking yang menetap dan memasang notch adaptif. */
class FeedbackKillerProc(private val sr: Int) : MonoProc {
    private class Notch(val freq: Double, val bq: Biquad, var idle: Int)

    private val size = 1024
    private val fft = Fft(size)
    private val win = DoubleArray(size) { 0.5 - 0.5 * cos(2.0 * PI * it / size) }
    private val ring = FloatArray(size)
    private var pos = 0
    private var sinceLast = 0
    private val re = DoubleArray(size)
    private val im = DoubleArray(size)
    private val mag = DoubleArray(size / 2)
    private val notches = ArrayList<Notch>()
    private var candBin = -1
    private var candCount = 0
    private var clearedBefore = false

    override fun process(buf: FloatArray, n: Int, p: ParamSource) {
        val sens = p.get("Sensitivity", 1.0).toInt()
        val thrDb = when (sens) { 0 -> 24.0; 2 -> 12.0; else -> 18.0 }
        val maxNotches = p.get("Max Notches", 8.0).toInt().coerceIn(1, 12)
        val q = when (p.get("Width", 0.0).toInt()) { 1 -> 12.0; 2 -> 5.0; else -> 30.0 }
        val depth = p.get("Depth", 12.0)
        val releaseFrames = (p.get("Release", 20.0) * sr / 512.0).toInt()
        val hold = p.get("Hold", 0.0) >= 0.5
        val clear = p.get("Clear All", 0.0) >= 0.5
        if (clear && !clearedBefore) notches.clear()
        clearedBefore = clear

        for (i in 0 until n) {
            ring[pos] = buf[i]
            pos = (pos + 1) % size
            if (++sinceLast >= 512) { sinceLast = 0; analyze(thrDb, maxNotches, q, depth, hold, releaseFrames) }
        }
        for (nt in notches) nt.bq.process(buf, n)
    }

    private fun analyze(thrDb: Double, maxNotches: Int, q: Double, depth: Double, hold: Boolean, releaseFrames: Int) {
        for (j in 0 until size) { re[j] = ring[(pos + j) % size] * win[j]; im[j] = 0.0 }
        fft.transform(re, im, false)
        for (k in 0 until size / 2) mag[k] = 10.0 * Math.log10(re[k] * re[k] + im[k] * im[k] + 1e-12)
        val lo = (200.0 * size / sr).toInt()
        val hi = (8000.0 * size / sr).toInt().coerceAtMost(size / 2 - 22)
        var best = -1
        var bestDb = -1e9
        for (k in lo..hi) if (mag[k] > bestDb) { bestDb = mag[k]; best = k }
        var detected = false
        if (best > 0 && bestDb > -20.0) {
            var sum = 0.0
            var cnt = 0
            for (d in -20..20) {
                if (abs(d) <= 2) continue
                val idx = best + d
                if (idx < 0 || idx >= size / 2) continue
                sum += mag[idx]
                cnt++
            }
            if (cnt > 0 && bestDb - sum / cnt > thrDb) {
                detected = true
                if (best == candBin || abs(best - candBin) <= 1) candCount++ else { candBin = best; candCount = 1 }
            }
        }
        if (!detected) { candCount = 0; candBin = -1 }
        if (detected && candCount >= 3) {
            val f = candBin * sr.toDouble() / size
            val existing = notches.firstOrNull { abs(it.freq - f) < 2.0 * sr.toDouble() / size }
            if (existing != null) existing.idle = 0
            else if (notches.size < maxNotches) {
                val bq = Biquad()
                bq.configure(0, sr, f, q, -depth)
                notches.add(Notch(f, bq, 0))
            }
        }
        if (!hold) {
            val it = notches.iterator()
            while (it.hasNext()) { val nt = it.next(); nt.idle++; if (nt.idle > releaseFrames) it.remove() }
        }
    }
}

/** Denoise spektral: STFT dengan taksiran derau minimum-statistik dan penguatan Wiener. */
class DenoiseProc(private val sr: Int) : MonoProc {
    private var quality = -1
    private var size = 512
    private var hop = 128
    private var bins = 257
    private var fft = Fft(512)
    private var win = DoubleArray(512)
    private var inRing = FloatArray(512)
    private var accum = DoubleArray(512)
    private var re = DoubleArray(512)
    private var im = DoubleArray(512)
    private var t = 0L
    private var smooth = DoubleArray(257)
    private var cur = DoubleArray(257)
    private var subs = Array(8) { DoubleArray(257) }
    private var curFrames = 0
    private var gainPrev = DoubleArray(257)
    private var gainNow = DoubleArray(257)
    private var first = true
    private var learned: DoubleArray? = null
    private var learnAcc = DoubleArray(257)
    private var learnCount = 0
    private var wasLearn = false
    // jalur latensi nol
    private var zEnv = 0f
    private var zFloor = 1e-3f
    private var zGain = 1f

    private fun setup(q: Int) {
        quality = q
        size = when (q) { 0 -> 1024; 2 -> 256; else -> 512 }
        hop = size / 4
        bins = size / 2 + 1
        fft = Fft(size)
        win = DoubleArray(size) { sqrt(0.5 - 0.5 * cos(2.0 * PI * it / size)) }
        inRing = FloatArray(size)
        accum = DoubleArray(size)
        re = DoubleArray(size)
        im = DoubleArray(size)
        t = 0
        smooth = DoubleArray(bins)
        cur = DoubleArray(bins) { Double.MAX_VALUE }
        subs = Array(8) { DoubleArray(bins) { Double.MAX_VALUE } }
        curFrames = 0
        gainPrev = DoubleArray(bins) { 1.0 }
        gainNow = DoubleArray(bins)
        first = true
        learnAcc = DoubleArray(bins)
        learnCount = 0
        learned = null
    }

    override fun process(buf: FloatArray, n: Int, p: ParamSource) {
        val q = p.get("Latency", 1.0).toInt().coerceIn(0, 3)
        val amount = p.get("Amount", 70.0) / 100.0
        val rangeDb = p.get("Range", 24.0)
        if (q == 3) { zeroLatency(buf, n, amount, rangeDb, p); return }
        if (q != quality) setup(q)
        val learn = p.get("Learn", 0.0) >= 0.5
        if (learn && !wasLearn) { java.util.Arrays.fill(learnAcc, 0.0); learnCount = 0 }
        if (!learn && wasLearn && learnCount > 0) {
            learned = DoubleArray(bins) { learnAcc[it] / learnCount }
        }
        wasLearn = learn
        val beta = 1.0 + 2.0 * amount
        val gmin = 10.0.pow(-rangeDb / 20.0)
        val frameMs = hop * 1000.0 / sr
        val ca = Math.exp(-frameMs / max(0.1, p.get("Attack", 10.0)))
        val cr = Math.exp(-frameMs / max(0.1, p.get("Release", 250.0)))
        val subFrames = max(2, Math.round(200.0 / frameMs).toInt())
        for (i in 0 until n) {
            inRing[(t % size).toInt()] = buf[i]
            if ((t + 1) % hop == 0L && t >= size - 1) frame(beta, gmin, ca, cr, subFrames, learn)
            val o = t - (size - 1)
            var out = 0f
            if (o >= 0) {
                val oi = (o % size).toInt()
                out = (accum[oi] * 0.5).toFloat()
                accum[oi] = 0.0
            }
            buf[i] = out
            t++
        }
    }

    private fun frame(beta: Double, gmin: Double, ca: Double, cr: Double, subFrames: Int, learn: Boolean) {
        val start = t - size + 1
        for (j in 0 until size) {
            re[j] = inRing[((start + j) % size).toInt()] * win[j]
            im[j] = 0.0
        }
        fft.transform(re, im, false)
        val lp = learned
        for (k in 0 until bins) {
            val pw = re[k] * re[k] + im[k] * im[k]
            smooth[k] = if (first) pw else 0.85 * smooth[k] + 0.15 * pw
            if (smooth[k] < cur[k]) cur[k] = smooth[k]
            if (learn) learnAcc[k] += pw
        }
        if (learn) learnCount++
        first = false
        curFrames++
        if (curFrames >= subFrames) {
            val last = subs[7]
            for (u in 7 downTo 1) subs[u] = subs[u - 1]
            subs[0] = last
            System.arraycopy(cur, 0, subs[0], 0, bins)
            java.util.Arrays.fill(cur, Double.MAX_VALUE)
            curFrames = 0
        }
        for (k in 0 until bins) {
            val pw = re[k] * re[k] + im[k] * im[k]
            var noise: Double
            if (lp != null) noise = lp[k] * 1.3
            else {
                var m = min(cur[k], smooth[k])
                for (u in 0 until 8) if (subs[u][k] < m) m = subs[u][k]
                noise = 1.7 * m
            }
            val pm = 0.5 * pw + 0.5 * smooth[k]
            val g = (1.0 - beta * noise / max(pm, 1e-12)).coerceIn(gmin, 1.0)
            val c = if (g > gainPrev[k]) ca else cr
            gainPrev[k] = c * gainPrev[k] + (1.0 - c) * g
        }
        for (k in 0 until bins) {
            val a = gainPrev[if (k > 0) k - 1 else 0]
            val b = gainPrev[k]
            val c = gainPrev[if (k < bins - 1) k + 1 else bins - 1]
            gainNow[k] = 0.25 * a + 0.5 * b + 0.25 * c
        }
        for (k in 0 until bins) { re[k] *= gainNow[k]; im[k] *= gainNow[k] }
        for (k in 1 until size / 2) { re[size - k] *= gainNow[k]; im[size - k] *= gainNow[k] }
        fft.transform(re, im, true)
        for (j in 0 until size) accum[((start + j) % size).toInt()] += re[j] * win[j]
    }

    /** Mode latensi nol: gate adaptif dengan lantai derau yang dilacak. */
    private fun zeroLatency(buf: FloatArray, n: Int, amount: Double, rangeDb: Double, p: ParamSource) {
        val gmin = dbToLin(-rangeDb * amount.coerceIn(0.2, 1.0))
        val ca = envCoef(p.get("Attack", 10.0), sr)
        val cr = envCoef(p.get("Release", 250.0), sr)
        for (i in 0 until n) {
            val a = abs(buf[i])
            zEnv = 0.995f * zEnv + 0.005f * a
            zFloor = if (zEnv < zFloor) zEnv else zFloor * 1.00002f
            val target = if (zEnv > zFloor * 4f) 1f else gmin
            zGain = if (target > zGain) ca * zGain + (1f - ca) * target else cr * zGain + (1f - cr) * target
            buf[i] *= zGain
        }
    }
}
