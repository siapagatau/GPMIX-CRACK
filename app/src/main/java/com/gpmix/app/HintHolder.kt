package com.gpmix.app

import android.content.Context
import android.os.PerformanceHintManager
import android.os.Process
import androidx.annotation.RequiresApi

/** Membungkus PerformanceHintManager (Android 12+) agar Android menaikkan frekuensi CPU untuk thread audio. */
@RequiresApi(31)
class HintHolder(ctx: Context, targetNs: Long) {
    private val session: PerformanceHintManager.Session? =
        ctx.getSystemService(PerformanceHintManager::class.java)
            ?.createHintSession(intArrayOf(Process.myTid()), targetNs)

    fun report(ns: Long) { try { session?.reportActualWorkDuration(ns) } catch (_: Exception) {} }
    fun close() { try { session?.close() } catch (_: Exception) {} }
}
