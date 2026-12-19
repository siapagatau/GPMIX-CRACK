package com.gpmix.app

/** Adaptor plug-in lama (kelas di Dsp.kt) ke antarmuka MonoProc. */
class EqProc(sr: Int) : MonoProc {
    private val eq = EqFx(sr)
    override fun process(buf: FloatArray, n: Int, p: ParamSource) {
        eq.process(buf, n) { nm, def -> p.get(nm, def) }
    }
}

class DistortionProc(sr: Int) : MonoProc {
    private val fx = DistortionFx(sr)
    override fun process(buf: FloatArray, n: Int, p: ParamSource) {
        fx.process(
            buf, n, p.get("Mode", 0.0).toInt(), p.get("Drive", 14.0), p.get("Bias", 0.0), p.get("Tone", 65.0),
            p.get("Bits", 8.0).toInt(), p.get("Down", 4.0).toInt(), p.get("Output", -6.0), p.get("Mix", 100.0)
        )
    }
}

class HumProc(sr: Int) : MonoProc {
    private val fx = HumFx(sr)
    override fun process(buf: FloatArray, n: Int, p: ParamSource) {
        val mains = if (p.get("Mains", 2.0).toInt() == 1) 60.0 else 50.0 // "Auto" memakai 50 Hz
        fx.process(buf, n, mains, p.get("Harmonics", 5.0).toInt(), p.get("Depth", 30.0))
    }
}

class MegaphoneProc(sr: Int) : MonoProc {
    private val fx = MegaphoneFx(sr)
    override fun process(buf: FloatArray, n: Int, p: ParamSource) {
        fx.process(
            buf, n, p.get("Low Cut", 450.0), p.get("High Cut", 3200.0), p.get("Horn Freq", 1400.0),
            p.get("Resonance", 6.0), p.get("Drive", 55.0), p.get("Hiss", 0.0), p.get("Mix", 100.0), p.get("Output", 0.0)
        )
    }
}

/** Nama plug-in yang diproses setelah pan (butuh sinyal stereo) atau lewat jalur khusus. */
object PluginNames {
    const val WIDER = "Stereo Wider"
    const val AUTOPAN = "AutoPan"
    val AUX = arrayOf("Echo", "Reverb", "Harm", "Chorus", "Phaser", "Flanger")
    val STRIP = arrayOf("Denoise", "Expander", "EQ", "De-Esser", "Comp", "Limiter")
    val EXTRA = arrayOf(
        "Transposer", "Pitch Corrector", "EQ", "Distortion", "Megaphone", "Unyson", "Tremolo", "Hum Remover",
        "Feedback Killer", "Bass Booster", "Multiband", "Ducking", "Limiter"
    )
}

/** Membuat instance plug-in berdasarkan nama. */
class PluginFactory(private val sr: Int, private val music: MusicAnalyzer) {
    fun create(name: String): Fx? = when (name) {
        "Denoise" -> DualMono { DenoiseProc(sr) }
        "Expander" -> DualMono { ExpanderProc(sr) }
        "EQ" -> DualMono { EqProc(sr) }
        "De-Esser" -> DualMono { DeEsserProc(sr) }
        "Comp" -> DualMono { CompProc(sr) }
        "Limiter" -> DualMono { LimiterProc(sr) }
        "Transposer" -> DualMono { TransposerProc(sr) }
        "Pitch Corrector" -> DualMono { PitchCorrectorProc(sr, music) }
        "Distortion" -> DualMono { DistortionProc(sr) }
        "Megaphone" -> DualMono { MegaphoneProc(sr) }
        "Hum Remover" -> DualMono { HumProc(sr) }
        "Feedback Killer" -> DualMono { FeedbackKillerProc(sr) }
        "Bass Booster" -> DualMono { BassBoosterProc(sr) }
        "Multiband" -> DualMono { MultibandProc(sr) }
        "Unyson" -> UnysonFx(sr)
        "Tremolo" -> TremoloFx(sr)
        "Ducking" -> DuckingFx(sr)
        PluginNames.WIDER -> StereoWiderFx()
        else -> null
    }

    fun createAux(index: Int): AuxFx = when (index) {
        0 -> EchoFx(sr)
        1 -> ReverbFx(sr)
        2 -> HarmonizerFx(sr, music)
        3 -> ChorusFx(sr)
        4 -> PhaserFx(sr)
        else -> FlangerFx(sr)
    }
}
