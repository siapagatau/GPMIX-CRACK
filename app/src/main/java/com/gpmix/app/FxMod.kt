package com.gpmix.app

import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt

/** Garis tunda dengan interpolasi linear. */
class DelayLine(size: Int) {
    private val buf = FloatArray(size)
    private var w = 0

    fun write(x: Float) {
        buf[w] = x
        if (++w >= buf.size) w = 0
    }

    fun read(delaySamples: Double): Float {
        val d = delaySamples.coerceIn(1.0, (buf.size - 2).toDouble())
        var pos = w - d
        if (pos < 0) pos += buf.size
        val i0 = pos.toInt()
        val frac = (pos - i0).toFloat()
        val i1 = if (i0 + 1 >= buf.size) 0 else i0 + 1
        return buf[i0] + (buf[i1] - buf[i0]) * frac
    }
}

/** Gelombang LFO 0..1 dari fase 0..1. shape: 0 sine, 1 triangle, 2 square, 3 saw naik, 4 saw turun. */
fun lfoShape(shape: Int, phase: Double): Double = when (shape) {
    1 -> 1.0 - abs(2.0 * phase - 1.0)
    2 -> if (phase < 0.5) 1.0 else 0.0
    3 -> phase
    4 -> 1.0 - phase
    else -> 0.5 + 0.5 * sin(2.0 * PI * phase)
}

private fun wrap01(x: Double): Double { var v = x % 1.0; if (v < 0) v += 1.0; return v }

/** Echo / Delay: Ping-Pong, Stereo atau Mono; waktu manual atau dari tempo; filter di jalur umpan balik. */
class EchoFx(private val sr: Int) : AuxFx() {
    private val lineL = DelayLine(sr * 2 + 16)
    private val lineR = DelayLine(sr * 2 + 16)
    private val lowCutL = OnePole()
    private val lowCutR = OnePole()
    private val hiCutL = OnePole()
    private val hiCutR = OnePole()

    private fun filt(x: Float, lc: OnePole, hc: OnePole, loA: Float, hiA: Float): Float {
        val hp = x - lc.lowpass(x, loA)
        return hc.lowpass(hp, hiA)
    }

    override fun process(input: FloatArray, outL: FloatArray, outR: FloatArray, n: Int, p: ParamSource) {
        val mode = p.get("Mode", 0.0).toInt()
        var ms = p.get("Time", 375.0)
        val bpm = TempoState.bpm
        if (p.get("Base", 1.0).toInt() == 1 && bpm > 0) {
            ms = noteMs(p.get("Note", 10.0).toInt(), bpm)
            while (ms > 2000.0) ms /= 2.0
        }
        val dl = ms * 0.001 * sr
        val dr = if (mode == 1) dl * p.get("R Ratio", 100.0) / 100.0 else dl
        val fb = (p.get("Feedback", 35.0) / 100.0).toFloat().coerceIn(0f, 0.95f)
        val loA = onePoleCoef(p.get("Lo Cut", 80.0), sr)
        val hiA = onePoleCoef(p.get("Hi Cut", 7000.0), sr)
        val width = (p.get("Width", 100.0) / 100.0).toFloat()
        for (i in 0 until n) {
            val x = input[i]
            val yl = lineL.read(dl)
            val yr = lineR.read(dr)
            val fl = filt(yl, lowCutL, hiCutL, loA, hiA)
            val fr = filt(yr, lowCutR, hiCutR, loA, hiA)
            when (mode) {
                0 -> { lineL.write(x + fr * fb); lineR.write(fl * fb) }
                1 -> { lineL.write(x + fl * fb); lineR.write(x + fr * fb) }
                else -> { lineL.write(x + fl * fb); lineR.write(0f) }
            }
            val l = yl
            val r = if (mode == 2) yl else yr
            val mid = (l + r) * 0.5f
            val side = (l - r) * 0.5f * width
            outL[i] = mid + side
            outR[i] = mid - side
        }
    }
}

private class RvComb(size: Int) {
    private val buf = FloatArray(max(1, size))
    private var idx = 0
    private var store = 0f
    fun tick(x: Float, fb: Float, damp: Float): Float {
        val o = buf[idx]
        store = o * (1f - damp) + store * damp
        buf[idx] = x + store * fb
        if (++idx >= buf.size) idx = 0
        return o
    }
}

private class RvAllpass(size: Int) {
    private val buf = FloatArray(max(1, size))
    private var idx = 0
    fun tick(x: Float): Float {
        val b = buf[idx]
        val o = -x + b
        buf[idx] = x + b * 0.5f
        if (++idx >= buf.size) idx = 0
        return o
    }
}

/** Inti reverb gaya Freeverb. scale mengubah ukuran ruang. */
private class ReverbCore(sr: Int, val scale: Double) {
    private val combT = intArrayOf(1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617)
    private val apT = intArrayOf(556, 441, 341, 225)
    private val k = sr / 44100.0 * scale
    private val combL = combT.map { RvComb((it * k).toInt()) }
    private val combR = combT.map { RvComb(((it + 23) * k).toInt()) }
    private val apL = apT.map { RvAllpass((it * k).toInt()) }
    private val apR = apT.map { RvAllpass(((it + 23) * k).toInt()) }
    var l = 0f
    var r = 0f

    fun tick(x: Float, fb: Float, damp: Float) {
        var a = 0f
        var b = 0f
        for (c in combL) a += c.tick(x, fb, damp)
        for (c in combR) b += c.tick(x, fb, damp)
        for (q in apL) a = q.tick(a)
        for (q in apR) b = q.tick(b)
        l = a
        r = b
    }
}

/** Reverb vokal: Room/Hall/Plate, pre-delay, decay, damping, De-Ess, Duck, lebar, Lo/Hi Cut. */
class ReverbFx(private val sr: Int) : AuxFx() {
    private val cores = arrayOfNulls<ReverbCore>(3)
    private val scales = doubleArrayOf(0.55, 1.3, 0.9)
    private val preLine = DelayLine(sr / 2 + 16)
    private val shelf = Biquad()
    private val tmp = FloatArray(4096)
    private val loL = OnePole()
    private val loR = OnePole()
    private val hiL = OnePole()
    private val hiR = OnePole()
    private var env = 0f
    private var duckRed = 0f

    override fun process(input: FloatArray, outL: FloatArray, outR: FloatArray, n: Int, p: ParamSource) {
        if (n > tmp.size) return
        val mode = p.get("Mode", 2.0).toInt().coerceIn(0, 2)
        var core = cores[mode]
        if (core == null) { core = ReverbCore(sr, scales[mode]); cores[mode] = core }
        val decay = p.get("Decay", 1.8).coerceIn(0.2, 20.0)
        val size = (p.get("Size", 55.0) / 100.0).coerceIn(0.0, 1.0)
        val fb = (10.0.pow(-3.0 * 0.03 * core.scale / decay) * (0.9 + 0.1 * size)).toFloat().coerceIn(0.5f, 0.985f)
        val damp = (p.get("Damping", 45.0) / 100.0).toFloat().coerceIn(0f, 0.95f)
        val preMs = p.get("Pre-Delay", 60.0).coerceIn(0.0, 240.0)
        val preSamples = max(1.0, preMs * 0.001 * sr)
        val deess = p.get("De-Ess", 50.0) / 100.0
        val width = (p.get("Width", 100.0) / 100.0).toFloat()
        val duckDb = p.get("Duck", 6.0)
        val duckRel = envCoef(p.get("Duck Release", 400.0), sr)
        val duckAtk = envCoef(20.0, sr)
        val loA = onePoleCoef(p.get("Lo Cut", 250.0), sr)
        val hiA = onePoleCoef(p.get("Hi Cut", 9000.0), sr)

        System.arraycopy(input, 0, tmp, 0, n)
        shelf.configure(2, sr, 6500.0, 0.7071, -12.0 * deess)
        shelf.process(tmp, n)
        val envDecay = envCoef(60.0, sr)
        for (i in 0 until n) {
            val dry = input[i]
            val a = abs(dry)
            env = if (a > env) a else envDecay * env
            val target = if (linToDb(env) > -45f) duckDb.toFloat() else 0f
            duckRed = if (target > duckRed) duckAtk * duckRed + (1f - duckAtk) * target else duckRel * duckRed + (1f - duckRel) * target
            preLine.write(tmp[i])
            val x = preLine.read(preSamples) * 0.015f
            core.tick(x, fb, damp)
            var l = hiL.lowpass(core.l - loL.lowpass(core.l, loA), hiA)
            var r = hiR.lowpass(core.r - loR.lowpass(core.r, loA), hiA)
            val mid = (l + r) * 0.5f
            val side = (l - r) * 0.5f * width
            val g = dbToLin(-duckRed.toDouble())
            l = (mid + side) * g
            r = (mid - side) * g
            outL[i] = l
            outR[i] = r
        }
    }
}

/** Chorus: 1-4 suara per telinga, LFO bebas atau mengikuti tempo. */
class ChorusFx(private val sr: Int) : AuxFx() {
    private val lineL = DelayLine(sr / 5 + 16)
    private val lineR = DelayLine(sr / 5 + 16)
    private val hiL = OnePole()
    private val hiR = OnePole()
    private var phase = 0.0
    private var fbL = 0f
    private var fbR = 0f

    override fun process(input: FloatArray, outL: FloatArray, outR: FloatArray, n: Int, p: ParamSource) {
        val rate = lfoRate(p, 0.6, 0.0, 15.0).coerceIn(0.01, 30.0)
        val depth = (p.get("Depth", 50.0) / 100.0).coerceIn(0.0, 1.0)
        val voices = p.get("Voices", 3.0).toInt().coerceIn(1, 4)
        val baseMs = p.get("Delay", 14.0).coerceIn(1.0, 40.0)
        val fb = (p.get("Feedback", 0.0) / 100.0).toFloat().coerceIn(0f, 0.6f)
        val spread = p.get("Spread", 100.0) / 100.0
        val hiA = onePoleCoef(p.get("Hi Cut", 14000.0), sr)
        val mix = (p.get("Mix", 50.0) / 100.0).toFloat().coerceIn(0f, 1f)
        val inc = rate / sr
        val norm = 1f / sqrt(voices.toFloat())
        for (i in 0 until n) {
            val x = input[i]
            phase = wrap01(phase + inc)
            var wl = 0f
            var wr = 0f
            for (v in 0 until voices) {
                val ph = phase + v.toDouble() / voices
                val dL = baseMs * (1.0 + 0.5 * depth * sin(2.0 * PI * ph)) * sr / 1000.0
                val dR = baseMs * (1.0 + 0.5 * depth * sin(2.0 * PI * (ph + 0.5 * spread))) * sr / 1000.0
                wl += lineL.read(dL)
                wr += lineR.read(dR)
            }
            wl *= norm
            wr *= norm
            lineL.write(x + fbL * fb)
            lineR.write(x + fbR * fb)
            fbL = wl
            fbR = wr
            wl = hiL.lowpass(wl, hiA)
            wr = hiR.lowpass(wr, hiA)
            outL[i] = x * (1f - mix) + wl * mix
            outR[i] = x * (1f - mix) + wr * mix
        }
    }
}

/** Flanger: delay pendek dengan umpan balik (boleh negatif), Hi Cut pada jalur umpan balik. */
class FlangerFx(private val sr: Int) : AuxFx() {
    private val lineL = DelayLine(sr / 20 + 16)
    private val lineR = DelayLine(sr / 20 + 16)
    private val hiL = OnePole()
    private val hiR = OnePole()
    private var phase = 0.0
    private var fbL = 0f
    private var fbR = 0f

    override fun process(input: FloatArray, outL: FloatArray, outR: FloatArray, n: Int, p: ParamSource) {
        val rate = lfoRate(p, 0.25, 0.0, 15.0).coerceIn(0.01, 30.0)
        val baseMs = p.get("Delay", 2.0).coerceIn(0.2, 8.0)
        val depth = (p.get("Depth", 70.0) / 100.0).coerceIn(0.0, 1.0)
        val fb = (p.get("Feedback", 50.0) / 100.0).toFloat().coerceIn(-0.95f, 0.95f)
        val hiA = onePoleCoef(p.get("Hi Cut", 9000.0), sr)
        val offset = p.get("Spread", 90.0) / 360.0
        val mix = (p.get("Mix", 50.0) / 100.0).toFloat().coerceIn(0f, 1f)
        val inc = rate / sr
        for (i in 0 until n) {
            val x = input[i]
            phase = wrap01(phase + inc)
            val dL = baseMs * (1.0 + depth * 0.9 * sin(2.0 * PI * phase)) * sr / 1000.0
            val dR = baseMs * (1.0 + depth * 0.9 * sin(2.0 * PI * (phase + offset))) * sr / 1000.0
            val yl = lineL.read(dL)
            val yr = lineR.read(dR)
            lineL.write(x + hiL.lowpass(fbL, hiA) * fb)
            lineR.write(x + hiR.lowpass(fbR, hiA) * fb)
            fbL = yl
            fbR = yr
            outL[i] = x * (1f - mix) + yl * mix
            outR[i] = x * (1f - mix) + yr * mix
        }
    }
}

/** Phaser: rantai allpass orde satu yang frekuensinya dimodulasi LFO. */
class PhaserFx(private val sr: Int) : AuxFx() {
    private val zL = DoubleArray(12)
    private val zR = DoubleArray(12)
    private var phase = 0.0
    private var fbL = 0.0
    private var fbR = 0.0
    private val stageTable = intArrayOf(2, 4, 6, 8, 12)

    private fun chain(x: Double, a: Double, z: DoubleArray, stages: Int): Double {
        var v = x
        for (s in 0 until stages) {
            val y = a * v + z[s]
            z[s] = v - a * y
            v = y
        }
        return v
    }

    override fun process(input: FloatArray, outL: FloatArray, outR: FloatArray, n: Int, p: ParamSource) {
        val rate = lfoRate(p, 0.4, 0.0, 15.0).coerceIn(0.01, 30.0)
        val stages = stageTable[p.get("Stages", 1.0).toInt().coerceIn(0, stageTable.size - 1)]
        val freq = p.get("Freq", 800.0).coerceIn(50.0, 8000.0)
        val depth = (p.get("Depth", 70.0) / 100.0).coerceIn(0.0, 1.0)
        val fb = (p.get("Feedback", 40.0) / 100.0).coerceIn(-0.95, 0.95)
        val offset = p.get("Spread", 90.0) / 360.0
        val mix = (p.get("Mix", 50.0) / 100.0).toFloat().coerceIn(0f, 1f)
        val inc = rate / sr
        for (i in 0 until n) {
            val x = input[i].toDouble()
            phase = wrap01(phase + inc)
            val fl = (freq * 2.0.pow(depth * 2.0 * sin(2.0 * PI * phase))).coerceIn(20.0, sr * 0.45)
            val fr = (freq * 2.0.pow(depth * 2.0 * sin(2.0 * PI * (phase + offset)))).coerceIn(20.0, sr * 0.45)
            val tl = Math.tan(PI * fl / sr)
            val tr = Math.tan(PI * fr / sr)
            val yl = chain(x + fbL * fb, (tl - 1.0) / (tl + 1.0), zL, stages)
            val yr = chain(x + fbR * fb, (tr - 1.0) / (tr + 1.0), zR, stages)
            fbL = yl.coerceIn(-4.0, 4.0)
            fbR = yr.coerceIn(-4.0, 4.0)
            outL[i] = (x * (1f - mix) + yl * mix).toFloat()
            outR[i] = (x * (1f - mix) + yr * mix).toFloat()
        }
    }
}

/** Unyson: penebal unison, beberapa suara tunda termodulasi dengan detune dan sebaran stereo. */
class UnysonFx(private val sr: Int) : Fx() {
    override val needsStereo: Boolean get() = true

    private val line = DelayLine(sr / 5 + 16)
    private val hiL = OnePole()
    private val hiR = OnePole()
    private val phases = DoubleArray(8) { (it * 0.37) % 1.0 }

    override fun process(l: FloatArray, r: FloatArray?, n: Int, p: ParamSource) {
        if (r == null) return
        val voices = p.get("Voices", 4.0).toInt().coerceIn(2, 8)
        val detune = p.get("Detune", 14.0).coerceIn(0.0, 50.0)
        val baseMs = p.get("Delay", 12.0).coerceIn(1.0, 40.0)
        val spread = (p.get("Spread", 80.0) / 100.0).coerceIn(0.0, 1.0)
        val hiA = onePoleCoef(p.get("Hi Cut", 12000.0), sr)
        val mix = (p.get("Mix", 50.0) / 100.0).toFloat().coerceIn(0f, 1f)
        val out = dbToLin(p.get("Output", 0.0))
        val norm = 1f / sqrt(voices.toFloat())
        val ratio = 2.0.pow(detune / 1200.0) - 1.0
        val gl = FloatArray(voices)
        val gr = FloatArray(voices)
        val rates = DoubleArray(voices)
        val depthMs = DoubleArray(voices)
        for (v in 0 until voices) {
            val pos = spread * ((v.toDouble() / (voices - 1)) * 2.0 - 1.0) * (if (v % 2 == 0) 1.0 else -1.0)
            val ang = (pos + 1.0) * PI / 4.0
            gl[v] = Math.cos(ang).toFloat()
            gr[v] = Math.sin(ang).toFloat()
            rates[v] = 0.2 + 0.13 * v
            depthMs[v] = min(baseMs * 0.9, ratio / (2.0 * PI * rates[v]) * 1000.0)
        }
        for (i in 0 until n) {
            val x = (l[i] + r[i]) * 0.5f
            line.write(x)
            var wl = 0f
            var wr = 0f
            for (v in 0 until voices) {
                phases[v] = wrap01(phases[v] + rates[v] / sr)
                val d = (baseMs + depthMs[v] * sin(2.0 * PI * phases[v])) * sr / 1000.0
                val y = line.read(d)
                wl += y * gl[v]
                wr += y * gr[v]
            }
            wl = hiL.lowpass(wl * norm * 1.4f, hiA)
            wr = hiR.lowpass(wr * norm * 1.4f, hiA)
            l[i] = (l[i] * (1f - mix) + wl * mix) * out
            r[i] = (r[i] * (1f - mix) + wr * mix) * out
        }
    }
}

/** Tremolo: gain bergelombang; Stereo mengatur selisih fase kiri/kanan, Smooth menghaluskan sudut. */
class TremoloFx(private val sr: Int) : Fx() {
    private var phase = 0.0
    private var smoothL = 1f
    private var smoothR = 1f
    private var holdL = 0.5
    private var holdR = 0.5
    private var rng = 12345

    private fun random01(): Double {
        rng = rng * 1103515245 + 12345
        return ((rng shr 16) and 0x7fff) / 32767.0
    }

    override fun process(l: FloatArray, r: FloatArray?, n: Int, p: ParamSource) {
        val rate = lfoRate(p, 5.0, 1.0, 7.0).coerceIn(0.01, 40.0)
        val shape = p.get("Shape", 0.0).toInt()
        val depth = (p.get("Depth", 60.0) / 100.0).coerceIn(0.0, 1.0)
        val stereo = p.get("Stereo", 0.0) / 360.0
        val phaseOff = p.get("Phase", 0.0) / 360.0
        val smoothC = envCoef(max(0.1, p.get("Smooth", 2.0)), sr)
        val inc = rate / sr
        for (i in 0 until n) {
            val prev = phase
            phase = wrap01(phase + inc)
            if (phase < prev) { holdL = random01(); holdR = random01() }
            val pl = wrap01(phase + phaseOff)
            val pr = wrap01(phase + phaseOff + stereo)
            val lfoL = if (shape == 5) holdL else lfoShape(shape, pl)
            val lfoR = if (shape == 5) holdR else lfoShape(shape, pr)
            smoothL = smoothC * smoothL + (1f - smoothC) * lfoL.toFloat()
            l[i] *= 1f - (depth * (1.0 - smoothL)).toFloat()
            if (r != null) {
                smoothR = smoothC * smoothR + (1f - smoothC) * lfoR.toFloat()
                r[i] *= 1f - (depth * (1.0 - smoothR)).toFloat()
            }
        }
    }
}

/** AutoPan: menghasilkan posisi pan (-1..1) per blok; mesin memakainya sebagai tambahan pan channel. */
class AutoPanLfo(private val sr: Int) {
    private var phase = 0.0
    private var smoothed = 0.0
    private var held = 0.0
    private var rng = 777

    private fun random() : Double {
        rng = rng * 1103515245 + 12345
        return (((rng shr 16) and 0x7fff) / 32767.0) * 2.0 - 1.0
    }

    fun next(n: Int, p: ParamSource): Double {
        val rate = lfoRate(p, 1.0, 1.0, 10.0).coerceIn(0.01, 30.0)
        val shape = p.get("Shape", 0.0).toInt()
        val depth = (p.get("Depth", 100.0) / 100.0).coerceIn(0.0, 1.0)
        val centre = (p.get("Centre", 0.0) / 100.0).coerceIn(-1.0, 1.0)
        val phaseOff = p.get("Phase", 0.0) / 360.0
        val prev = phase
        phase = wrap01(phase + rate * n / sr)
        if (phase < prev) held = random()
        val lfo = if (shape == 5) held else lfoShape(shape, wrap01(phase + phaseOff)) * 2.0 - 1.0
        val target = (centre + depth * lfo).coerceIn(-1.0, 1.0)
        val c = Math.exp(-n * 1000.0 / sr / max(0.5, p.get("Smooth", 8.0)))
        smoothed = c * smoothed + (1.0 - c) * target
        return smoothed
    }
}

/** Stereo Wider: lebar via mid/side, gain, Mono dan tukar kiri/kanan. Dijalankan setelah pan. */
class StereoWiderFx : Fx() {
    override fun process(l: FloatArray, r: FloatArray?, n: Int, p: ParamSource) {
        if (r == null) return
        val width = (p.get("Width", 100.0) / 100.0).toFloat()
        val gain = dbToLin(p.get("Gain", 0.0))
        val mono = p.get("Mono", 0.0) >= 0.5
        val swap = p.get("Swap L / R", 0.0) >= 0.5
        for (i in 0 until n) {
            var a = l[i]
            var b = r[i]
            val mid = (a + b) * 0.5f
            val side = (a - b) * 0.5f * width
            a = mid + side
            b = mid - side
            if (mono) { a = mid; b = mid }
            if (swap) { val t = a; a = b; b = t }
            l[i] = a * gain
            r[i] = b * gain
        }
    }
}

/** Bass Booster: mode Octave (sub-oktaf dari sumber) atau Boost (peak rendah), harmonik untuk speaker HP. */
class BassBoosterProc(private val sr: Int) : MonoProc {
    private val source = Biquad()
    private val subLp = Biquad()
    private val boost = Biquad()
    private val infra = Biquad()
    private val harmLp = Biquad()
    private val tmp = FloatArray(4096)
    private var flip = 1f
    private var prev = 0f
    private var env = 0f
    private var limG = 1f

    override fun process(buf: FloatArray, n: Int, p: ParamSource) {
        if (n > tmp.size) return
        val mode = p.get("Mode", 0.0).toInt()
        val amount = (p.get("Amount", 50.0) / 100.0).toFloat()
        val harmonics = (p.get("Harmonics", 25.0) / 100.0).toFloat()
        val out = dbToLin(p.get("Output", 0.0))
        val safe = p.get("Safe", 1.0) >= 0.5
        infra.configure(3, sr, p.get("Infrasonic Cut", 28.0), 0.707, 0.0)
        System.arraycopy(buf, 0, tmp, 0, n)
        if (mode == 0) {
            source.configure(4, sr, p.get("Source Freq", 120.0), 0.707, 0.0)
            subLp.configure(4, sr, p.get("Sub Freq", 50.0), 0.707, 0.0)
            source.process(tmp, n)
            val rel = envCoef(p.get("Tight", 60.0), sr)
            for (i in 0 until n) {
                val x = tmp[i]
                if (prev <= 0f && x > 0f) flip = -flip
                prev = x
                val a = abs(x)
                env = if (a > env) a else rel * env
                tmp[i] = flip * env
            }
            subLp.process(tmp, n)
            for (i in 0 until n) buf[i] += tmp[i] * amount * 2f
        } else {
            boost.configure(0, sr, p.get("Boost Freq", 55.0), p.get("Boost Q", 1.0), 12.0 * amount)
            boost.process(buf, n)
        }
        if (harmonics > 0f) {
            System.arraycopy(buf, 0, tmp, 0, n)
            harmLp.configure(4, sr, 160.0, 0.707, 0.0)
            harmLp.process(tmp, n)
            for (i in 0 until n) buf[i] += Math.tanh((tmp[i] * 3f).toDouble()).toFloat() * harmonics * 0.3f
        }
        infra.process(buf, n)
        for (i in 0 until n) {
            var y = buf[i] * out
            if (safe) {
                val a = abs(y)
                val target = if (a > 0.98f) 0.98f / a else 1f
                limG = if (target < limG) target else 0.9995f * limG + 0.0005f * target
                y *= limG
            }
            buf[i] = y
        }
    }
}
