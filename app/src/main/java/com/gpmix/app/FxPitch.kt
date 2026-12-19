package com.gpmix.app

import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.log10
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt

/** Deteksi nada (YIN) pada sinyal yang didesimasi ke sekitar 16 kHz. Dipanggil dari thread audio. */
class PitchTracker(private val sr: Int) {
    private val dec = max(1, Math.round(sr / 16000.0).toInt())
    private val fs = sr.toDouble() / dec
    private val win = 512
    private val hop = 128
    private val ringSize = 2048
    private val ring = FloatArray(ringSize)
    private var written = 0L
    private var acc = 0f
    private var accN = 0
    private var hopCount = 0
    private val maxTau = (fs / 60.0).toInt() + 2
    private val frame = DoubleArray(win + maxTau + 4)
    private val diff = DoubleArray(maxTau + 2)
    private val cm = DoubleArray(maxTau + 2)

    @Volatile var f0 = 0.0
        private set
    @Volatile var conf = 0.0
        private set

    /** Periode nada dalam sampel pada laju engine, 0 bila tidak bernada. */
    fun periodSamples(): Double = if (f0 > 0.0) sr / f0 else 0.0

    fun push(x: FloatArray, n: Int, minHz: Double, gateDb: Double) {
        for (i in 0 until n) {
            acc += x[i]
            if (++accN >= dec) {
                ring[(written % ringSize).toInt()] = acc / dec
                written++
                acc = 0f
                accN = 0
                if (++hopCount >= hop) { hopCount = 0; analyze(minHz, gateDb) }
            }
        }
    }

    private fun analyze(minHz: Double, gateDb: Double) {
        val tauMax = min(maxTau, (fs / minHz).toInt())
        val tauMin = max(2, (fs / 1000.0).toInt())
        val total = win + tauMax + 2
        val start = written - total
        if (start < 0) return
        for (j in 0 until total) frame[j] = ring[((start + j) % ringSize).toInt()].toDouble()
        var e = 0.0
        for (j in total - win until total) e += frame[j] * frame[j]
        val rmsDb = 10.0 * log10(e / win + 1e-12)
        if (rmsDb < gateDb) { f0 = 0.0; conf = 0.0; return }
        for (tau in 1..tauMax) {
            var s = 0.0
            for (j in 0 until win) { val d = frame[j] - frame[j + tau]; s += d * d }
            diff[tau] = s
        }
        var run = 0.0
        cm[0] = 1.0
        for (tau in 1..tauMax) {
            run += diff[tau]
            cm[tau] = if (run > 0.0) diff[tau] * tau / run else 1.0
        }
        var tau = -1
        var t = tauMin
        while (t < tauMax) {
            if (cm[t] < 0.15) {
                while (t + 1 < tauMax && cm[t + 1] < cm[t]) t++
                tau = t
                break
            }
            t++
        }
        if (tau < 0) {
            var bt = tauMin
            for (k in tauMin until tauMax) if (cm[k] < cm[bt]) bt = k
            if (cm[bt] > 0.5) { f0 = 0.0; conf = 0.0; return }
            tau = bt
        }
        var off = 0.0
        if (tau >= 2 && tau < tauMax) {
            val a = cm[tau - 1]
            val b = cm[tau]
            val c = cm[tau + 1]
            val den = a - 2.0 * b + c
            if (den != 0.0) off = 0.5 * (a - c) / den
        }
        f0 = fs / (tau + off)
        conf = 1.0 - cm[tau]
    }
}

/**
 * Pengubah nada sinkron periode: kepala baca bergeser, lalu meloncat satu atau beberapa periode nada
 * dengan crossfade pendek sehingga sambungan selaras fase dan tidak menimbulkan efek sisir.
 */
class SyncShifter(private val sr: Int) {
    private val size = Integer.highestOneBit(max(1024, (0.2 * sr).toInt())) * 2
    private val mask = size - 1
    private val buf = FloatArray(size)
    private var w = 0
    private val dMin = 0.006 * sr
    private val dMax = 0.030 * sr
    private var d = (dMin + dMax) / 2.0
    private var d2 = d
    private var fade = 1f
    private val xf = max(8, (0.0025 * sr).toInt())

    private fun read(delay: Double): Float {
        var pos = w - delay.coerceIn(1.0, (size - 2).toDouble())
        while (pos < 0) pos += size
        val i0 = pos.toInt()
        val frac = (pos - i0).toFloat()
        val i1 = (i0 + 1) and mask
        return buf[i0] + (buf[i1] - buf[i0]) * frac
    }

    fun process(x: FloatArray, n: Int, ratio: Double, periodSamples: Double) {
        val period = if (periodSamples > 20.0 && periodSamples < 0.0151 * sr) periodSamples else 0.008 * sr
        val jump = period * ceil(0.012 * sr / period)
        val drift = 1.0 - ratio
        for (i in 0 until n) {
            buf[w] = x[i]
            w = (w + 1) and mask
            d += drift
            if (fade < 1f) d2 += drift
            if (fade >= 1f) {
                if (d < dMin) { d2 = d; d += jump; fade = 0f }
                else if (d > dMax) { d2 = d; d -= jump; fade = 0f }
            }
            if (fade < 1f) {
                val g = fade
                x[i] = read(d2) * (1f - g) + read(d) * g
                fade = min(1f, fade + 1f / xf)
            } else {
                x[i] = read(d)
            }
        }
    }
}

object Scales {
    val SCALES = arrayOf(
        intArrayOf(0, 2, 4, 5, 7, 9, 11), intArrayOf(0, 2, 3, 5, 7, 8, 10), intArrayOf(0, 2, 3, 5, 7, 9, 10),
        intArrayOf(0, 2, 4, 5, 7, 9, 10), intArrayOf(0, 2, 4, 6, 7, 9, 11), intArrayOf(0, 1, 3, 5, 7, 8, 10),
        intArrayOf(0, 2, 3, 5, 7, 8, 11), intArrayOf(0, 2, 4, 7, 9), intArrayOf(0, 3, 5, 7, 10), intArrayOf(0, 3, 5, 6, 7, 10)
    )

    fun allowed(root: Int, scaleIdx: Int, chromatic: Boolean): BooleanArray {
        val a = BooleanArray(12)
        if (chromatic) { java.util.Arrays.fill(a, true); return a }
        for (s in SCALES[scaleIdx.coerceIn(0, SCALES.size - 1)]) a[(root + s) % 12] = true
        return a
    }

    fun chordAllowed(root: Int, minor: Boolean): BooleanArray {
        val a = BooleanArray(12)
        a[root % 12] = true
        a[(root + (if (minor) 3 else 4)) % 12] = true
        a[(root + 7) % 12] = true
        return a
    }

    /** Nada MIDI bulat terdekat yang diizinkan. */
    fun nearest(m: Double, allowed: BooleanArray): Double {
        val base = Math.round(m).toInt()
        var best = base
        var bestD = Double.MAX_VALUE
        for (k in -6..6) {
            val c = base + k
            if (allowed[((c % 12) + 12) % 12]) {
                val dist = abs(c - m)
                if (dist < bestD) { bestD = dist; best = c }
            }
        }
        return best.toDouble()
    }

    /** Daftar nada MIDI yang diizinkan, urut naik, dari 24 sampai 108. */
    fun notes(allowed: BooleanArray): IntArray {
        val list = ArrayList<Int>()
        for (m in 24..108) if (allowed[m % 12]) list.add(m)
        return list.toIntArray()
    }

    fun nearestIndex(notes: IntArray, m: Double): Int {
        var best = 0
        var bestD = Double.MAX_VALUE
        for (i in notes.indices) { val dist = abs(notes[i] - m); if (dist < bestD) { bestD = dist; best = i } }
        return best
    }
}

/** Analisis musik terus-menerus: kunci, akor, dan tempo dari campuran Browser + Player. */
class MusicAnalyzer(private val sr: Int) {
    private val size = 4096
    private val fft = Fft(size)
    private val win = DoubleArray(size) { 0.5 - 0.5 * cos(2.0 * PI * it / size) }
    private val ring = FloatArray(size)
    private var pos = 0
    private var sinceHop = 0
    private val re = DoubleArray(size)
    private val im = DoubleArray(size)
    private val mag = DoubleArray(size / 2 + 1)
    private val chromaLong = DoubleArray(12)
    private val chromaShort = DoubleArray(12)
    private val frameChroma = DoubleArray(12)
    private val majProfile = doubleArrayOf(6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88)
    private val minProfile = doubleArrayOf(6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17)
    private var energy = 0.0
    private var energyN = 0

    @Volatile var keyRoot = 0
        private set
    @Volatile var keyMinor = false
        private set
    @Volatile var keyConf = 0.0
        private set
    @Volatile var chordRoot = 0
        private set
    @Volatile var chordMinor = false
        private set
    @Volatile var chordConf = 0.0
        private set
    @Volatile var present = false
        private set

    // tempo
    private val envHop = 512
    private val envFs = sr.toDouble() / envHop
    private val envLen = (8.0 * envFs).toInt()
    private val env = DoubleArray(envLen)
    private var envW = 0
    private var envFilled = 0
    private var envAcc = 0.0
    private var envN = 0
    private var envSince = 0
    private val recentTempo = DoubleArray(3)
    private var recentIdx = 0
    private var lowConfFrames = 0

    fun chromaNorm(): DoubleArray {
        val out = DoubleArray(12)
        var mx = 1e-9
        for (i in 0 until 12) if (chromaShort[i] > mx) mx = chromaShort[i]
        for (i in 0 until 12) out[i] = chromaShort[i] / mx
        return out
    }

    fun push(x: FloatArray, n: Int, tempoParams: ParamSource) {
        for (i in 0 until n) {
            val v = x[i]
            ring[pos] = v
            pos = (pos + 1) % size
            energy += v.toDouble() * v
            energyN++
            envAcc += v.toDouble() * v
            if (++envN >= envHop) { envPush(sqrt(envAcc / envHop)); envAcc = 0.0; envN = 0; envSince++ }
            if (++sinceHop >= 2048) { sinceHop = 0; analyzeFrame() }
        }
        if (envSince >= (envFs).toInt()) { envSince = 0; estimateTempo(tempoParams) }
    }

    private fun envPush(v: Double) {
        env[envW] = v
        envW = (envW + 1) % envLen
        if (envFilled < envLen) envFilled++
    }

    private fun analyzeFrame() {
        for (j in 0 until size) { re[j] = ring[(pos + j) % size] * win[j]; im[j] = 0.0 }
        val rms = sqrt(energy / max(1, energyN))
        energy = 0.0
        energyN = 0
        present = rms > 0.002
        fft.transform(re, im, false)
        var maxMag = 1e-9
        for (k in 0..size / 2) { mag[k] = sqrt(re[k] * re[k] + im[k] * im[k]); if (mag[k] > maxMag) maxMag = mag[k] }
        java.util.Arrays.fill(frameChroma, 0.0)
        val kLo = max(2, (100.0 * size / sr).toInt())
        val kHi = min(size / 2 - 2, (1000.0 * size / sr).toInt())
        for (k in kLo..kHi) {
            if (mag[k] > mag[k - 1] && mag[k] >= mag[k + 1] && mag[k] > 0.05 * maxMag) {
                val a = Math.log(mag[k - 1] + 1e-9)
                val b = Math.log(mag[k] + 1e-9)
                val c = Math.log(mag[k + 1] + 1e-9)
                val den = a - 2.0 * b + c
                val off = if (den != 0.0) 0.5 * (a - c) / den else 0.0
                val f = (k + off) * sr / size
                val pc = (((Math.round(12.0 * Math.log(f / 440.0) / Math.log(2.0) + 9.0).toInt()) % 12) + 12) % 12
                frameChroma[pc] += sqrt(mag[k])
            }
        }
        if (!present) return
        for (i in 0 until 12) {
            chromaLong[i] = chromaLong[i] * 0.995 + frameChroma[i]
            chromaShort[i] = chromaShort[i] * 0.85 + frameChroma[i]
        }
        estimateKey()
        estimateChord()
    }

    private fun pearson(a: DoubleArray, b: DoubleArray, shift: Int): Double {
        var ma = 0.0
        var mb = 0.0
        for (i in 0 until 12) { ma += a[i]; mb += b[(i - shift + 12) % 12] }
        ma /= 12.0
        mb /= 12.0
        var num = 0.0
        var da = 0.0
        var db = 0.0
        for (i in 0 until 12) {
            val x = a[i] - ma
            val y = b[(i - shift + 12) % 12] - mb
            num += x * y
            da += x * x
            db += y * y
        }
        return if (da <= 0.0 || db <= 0.0) 0.0 else num / sqrt(da * db)
    }

    private fun estimateKey() {
        var best = -9.0
        var bestRoot = 0
        var bestMinor = false
        for (r in 0 until 12) {
            val cMaj = pearson(chromaLong, majProfile, r)
            if (cMaj > best) { best = cMaj; bestRoot = r; bestMinor = false }
            val cMin = pearson(chromaLong, minProfile, r)
            if (cMin > best) { best = cMin; bestRoot = r; bestMinor = true }
        }
        keyRoot = bestRoot
        keyMinor = bestMinor
        keyConf = best
    }

    private fun estimateChord() {
        var total = 0.0
        for (i in 0 until 12) total += chromaShort[i]
        if (total <= 1e-9) { chordConf = 0.0; return }
        var best = -9.0
        var bestRoot = 0
        var bestMinor = false
        for (r in 0 until 12) {
            for (q in 0..1) {
                val third = if (q == 1) 3 else 4
                val inside = chromaShort[r] * 1.2 + chromaShort[(r + third) % 12] + chromaShort[(r + 7) % 12]
                val outside = total - (chromaShort[r] + chromaShort[(r + third) % 12] + chromaShort[(r + 7) % 12])
                val score = (inside - 0.6 * outside) / total
                if (score > best) { best = score; bestRoot = r; bestMinor = q == 1 }
            }
        }
        chordRoot = bestRoot
        chordMinor = bestMinor
        chordConf = best
    }

    private fun estimateTempo(p: ParamSource) {
        if (envFilled < envLen / 2 || !present) {
            if (++lowConfFrames > 4) TempoState.bpm = 0.0
            return
        }
        val lo = p.get("Min", 60.0)
        val hi = p.get("Max", 200.0)
        val m = envFilled
        val o = DoubleArray(m)
        var mean = 0.0
        for (i in 1 until m) {
            val a = env[(envW - m + i + envLen) % envLen]
            val b = env[(envW - m + i - 1 + envLen) % envLen]
            o[i] = max(0.0, a - b)
            mean += o[i]
        }
        mean /= m
        var ac0 = 0.0
        for (i in 0 until m) { o[i] -= mean; ac0 += o[i] * o[i] }
        if (ac0 <= 1e-12) return
        var bestV = 0.0
        var bestBpm = 0.0
        var bpm = lo
        while (bpm <= hi) {
            val lag = envFs * 60.0 / bpm
            val i0 = lag.toInt()
            val fr = lag - i0
            if (i0 + 1 < m) {
                var s = 0.0
                for (i in 0 until m - i0 - 1) s += o[i] * (o[i + i0] * (1.0 - fr) + o[i + i0 + 1] * fr)
                val ln = ln2(bpm / 110.0)
                s *= 1.0 + 0.1 * exp(-ln * ln)
                if (s > bestV) { bestV = s; bestBpm = bpm }
            }
            bpm += 0.5
        }
        val conf = bestV / ac0
        if (conf > 0.2 && bestBpm > 0.0) {
            lowConfFrames = 0
            recentTempo[recentIdx] = bestBpm
            recentIdx = (recentIdx + 1) % recentTempo.size
            val sorted = recentTempo.sortedArray()
            val median = if (sorted[1] > 0.0) sorted[1] else bestBpm
            TempoState.bpm = Math.round(median * 10.0) / 10.0
        } else if (++lowConfFrames > 4) TempoState.bpm = 0.0
    }

    private fun ln2(x: Double) = Math.log(x) / Math.log(2.0)
}

/** Menentukan kunci (root, skala) dari parameter atau dari analisis musik. */
fun resolveKey(p: ParamSource, music: MusicAnalyzer): IntArray {
    val auto = p.get("Key Mode", 1.0) >= 0.5
    if (auto && music.present && music.keyConf > 0.35) return intArrayOf(music.keyRoot, if (music.keyMinor) 1 else 0)
    return intArrayOf(p.get("Key", 0.0).toInt().coerceIn(0, 11), p.get("Scale", 0.0).toInt())
}

/** Pengubah nada dasar (Transposer): semiton + sen, memakai pelacak nada untuk periode. */
class TransposerProc(private val sr: Int) : MonoProc {
    private val tracker = PitchTracker(sr)
    private val shifter = SyncShifter(sr)
    private val dry = FloatArray(4096)

    override fun process(buf: FloatArray, n: Int, p: ParamSource) {
        if (n > dry.size) return
        val semi = p.get("Transpose", 0.0) + p.get("Fine", 0.0) / 100.0
        if (abs(semi) < 0.01) return
        val mix = (p.get("Mix", 100.0) / 100.0).toFloat().coerceIn(0f, 1f)
        tracker.push(buf, n, 65.0, -55.0)
        System.arraycopy(buf, 0, dry, 0, n)
        shifter.process(buf, n, 2.0.pow(semi / 12.0), tracker.periodSamples())
        if (mix < 1f) for (i in 0 until n) buf[i] = dry[i] * (1f - mix) + buf[i] * mix
    }
}

/** Pitch Corrector: mengoreksi nada nyanyian ke tangga nada/akor (Natural, Hard Tune, Robot). */
class PitchCorrectorProc(private val sr: Int, private val music: MusicAnalyzer) : MonoProc {
    private val tracker = PitchTracker(sr)
    private val shifter = SyncShifter(sr)
    private val dry = FloatArray(4096)
    private var shift = 0.0

    override fun process(buf: FloatArray, n: Int, p: ParamSource) {
        if (n > dry.size) return
        val minHz = when (p.get("Range", 1.0).toInt()) { 0 -> 65.0; 2 -> 140.0; else -> 90.0 }
        tracker.push(buf, n, minHz, -50.0)
        val f0 = tracker.f0
        val voiced = f0 > 0.0 && tracker.conf > 0.6
        val style = p.get("Style", 1.0).toInt()
        val amount = p.get("Amount", 100.0) / 100.0
        val mix = (p.get("Mix", 100.0) / 100.0).toFloat().coerceIn(0f, 1f)
        val blockMs = n * 1000.0 / sr
        var desired = 0.0
        if (voiced) {
            val midi = 69.0 + 12.0 * Math.log(f0 / 440.0) / Math.log(2.0)
            val key = resolveKey(p, music)
            val scaleIdx = p.get("Scale", 0.0).toInt()
            val auto = p.get("Key Mode", 1.0) >= 0.5
            val chromatic = !auto && scaleIdx == 2
            val snap = p.get("Snap to", 2.0).toInt()
            val allowedScale = Scales.allowed(key[0], key[1], chromatic)
            val allowed = if (snap == 1 && music.present && music.chordConf > 0.35)
                Scales.chordAllowed(music.chordRoot, music.chordMinor) else allowedScale
            val target = Scales.nearest(midi, allowed)
            desired = (target - midi) * amount
            if (style == 0 && abs(desired) < 0.12) desired = 0.0
        }
        val retune = max(1.0, p.get("Retune", 25.0) * (if (style == 0) 3.0 else if (style == 2) 0.2 else 1.0))
        val c = exp(-blockMs / retune)
        shift = c * shift + (1.0 - c) * desired
        System.arraycopy(buf, 0, dry, 0, n)
        shifter.process(buf, n, 2.0.pow(shift / 12.0), tracker.periodSamples())
        if (mix < 1f) for (i in 0 until n) buf[i] = dry[i] * (1f - mix) + buf[i] * mix
    }
}

/** Harmonizer (efek aux): hingga empat suara mengikuti nada nyanyian di tangga nada, akor, atau interval tetap. */
class HarmonizerFx(private val sr: Int, private val music: MusicAnalyzer) : AuxFx() {
    private val tracker = PitchTracker(sr)
    private val shifters = Array(4) { SyncShifter(sr) }
    private val shiftNow = DoubleArray(4)
    private val voiceBuf = Array(4) { FloatArray(4096) }
    private var voiceGain = 0f
    private var lastIdx = -1

    @Volatile var voiced = false
        private set
    @Volatile var midiNow = 0.0
        private set
    @Volatile var autoKey = true
        private set
    val targets = DoubleArray(4)

    override fun process(input: FloatArray, outL: FloatArray, outR: FloatArray, n: Int, p: ParamSource) {
        if (n > 4096) return
        java.util.Arrays.fill(outL, 0, n, 0f)
        java.util.Arrays.fill(outR, 0, n, 0f)
        val minHz = when (p.get("Range", 1.0).toInt()) { 0 -> 65.0; 2 -> 140.0; else -> 90.0 }
        tracker.push(input, n, minHz, p.get("Gate", -50.0))
        val f0 = tracker.f0
        val isVoiced = f0 > 0.0 && tracker.conf > 0.65
        voiced = isVoiced
        autoKey = p.get("Key Mode", 1.0) >= 0.5
        val voices = p.get("Voices", 2.0).toInt().coerceIn(1, 4)
        val mode = p.get("Mode", 0.0).toInt()
        val blockMs = n * 1000.0 / sr
        val glide = exp(-blockMs / 30.0)

        if (isVoiced) {
            val midi = 69.0 + 12.0 * Math.log(f0 / 440.0) / Math.log(2.0)
            midiNow = midi
            val key = resolveKey(p, music)
            val notes: IntArray = if (mode == 1) {
                val useChord = music.present && music.chordConf > 0.35
                val root = if (useChord) music.chordRoot else key[0]
                val minor = if (useChord) music.chordMinor else key[1] == 1
                Scales.notes(Scales.chordAllowed(root, minor))
            } else Scales.notes(Scales.allowed(key[0], key[1], false))
            if (lastIdx < 0 || lastIdx >= notes.size || abs(midi - notes[lastIdx]) > 0.9) lastIdx = Scales.nearestIndex(notes, midi)
            for (v in 0 until voices) {
                val interval = p.get("V${v + 1} Interval", doubleArrayOf(2.0, 4.0, -3.0, 7.0)[v]).toInt()
                val target = if (mode == 2) midi + interval else notes[(lastIdx + interval).coerceIn(0, notes.size - 1)].toDouble()
                targets[v] = target
                val desired = target - midi
                shiftNow[v] = glide * shiftNow[v] + (1.0 - glide) * desired
            }
        }
        val period = tracker.periodSamples()
        val anySolo = (1..voices).any { p.get("V$it Solo", 0.0) >= 0.5 }
        val targetGain = if (isVoiced) 1f else 0f
        val gl = FloatArray(voices)
        val gr = FloatArray(voices)
        for (v in 0 until voices) {
            System.arraycopy(input, 0, voiceBuf[v], 0, n)
            shifters[v].process(voiceBuf[v], n, 2.0.pow(shiftNow[v] / 12.0), period)
            val muted = p.get("V${v + 1} Mute", 0.0) >= 0.5 || (anySolo && p.get("V${v + 1} Solo", 0.0) < 0.5)
            val level = if (muted) 0f else dbToLin(p.get("V${v + 1} Level", -4.0))
            val pan = (p.get("V${v + 1} Pan", 0.0) / 100.0).coerceIn(-1.0, 1.0)
            val ang = (pan + 1.0) * PI / 4.0
            gl[v] = level * cos(ang).toFloat()
            gr[v] = level * sin(ang).toFloat()
        }
        val fade = 1f / (0.01f * sr)
        for (i in 0 until n) {
            voiceGain = if (voiceGain < targetGain) min(targetGain, voiceGain + fade) else max(targetGain, voiceGain - fade)
            var l = 0f
            var r = 0f
            for (v in 0 until voices) {
                val s = voiceBuf[v][i]
                l += s * gl[v]
                r += s * gr[v]
            }
            outL[i] = l * voiceGain
            outR[i] = r * voiceGain
        }
    }
}
