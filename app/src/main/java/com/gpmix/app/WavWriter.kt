package com.gpmix.app

import java.io.File
import java.io.RandomAccessFile

/** Penulis WAV 24-bit stereo. Header diperbaiki saat ditutup. */
class WavWriter(val file: File, private val sampleRate: Int) {
    private val raf = RandomAccessFile(file, "rw")
    private var dataBytes = 0L
    private var buf = ByteArray(0)

    init {
        raf.setLength(0)
        raf.write(ByteArray(44))
    }

    @Synchronized
    fun write(l: FloatArray, r: FloatArray, n: Int) {
        if (buf.size < n * 6) buf = ByteArray(n * 6)
        var o = 0
        for (i in 0 until n) {
            val a = (l[i].coerceIn(-1f, 1f) * 8388607f).toInt()
            val b = (r[i].coerceIn(-1f, 1f) * 8388607f).toInt()
            buf[o++] = (a and 0xff).toByte()
            buf[o++] = ((a shr 8) and 0xff).toByte()
            buf[o++] = ((a shr 16) and 0xff).toByte()
            buf[o++] = (b and 0xff).toByte()
            buf[o++] = ((b shr 8) and 0xff).toByte()
            buf[o++] = ((b shr 16) and 0xff).toByte()
        }
        raf.write(buf, 0, n * 6)
        dataBytes += n * 6L
    }

    @Synchronized
    fun close() {
        val h = ByteArray(44)
        fun le32(off: Int, v: Long) {
            for (i in 0..3) h[off + i] = ((v shr (8 * i)) and 0xff).toByte()
        }
        fun le16(off: Int, v: Int) {
            h[off] = (v and 0xff).toByte()
            h[off + 1] = ((v shr 8) and 0xff).toByte()
        }
        "RIFF".toByteArray().copyInto(h, 0)
        le32(4, 36 + dataBytes)
        "WAVEfmt ".toByteArray().copyInto(h, 8)
        le32(16, 16)
        le16(20, 1)
        le16(22, 2)
        le32(24, sampleRate.toLong())
        le32(28, sampleRate * 6L)
        le16(32, 6)
        le16(34, 24)
        "data".toByteArray().copyInto(h, 36)
        le32(40, dataBytes)
        raf.seek(0)
        raf.write(h)
        raf.close()
    }
}
