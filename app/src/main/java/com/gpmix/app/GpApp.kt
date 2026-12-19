package com.gpmix.app

import android.app.Application
import java.io.File
import java.io.PrintWriter
import java.io.StringWriter

class GpApp : Application() {
    override fun onCreate() {
        super.onCreate()
        val previous = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { t, e ->
            try {
                val sw = StringWriter()
                e.printStackTrace(PrintWriter(sw))
                File(filesDir, "crash.txt").writeText(
                    "GPMix ${BuildConfigVersion.name(this)} thread=${t.name}\n$sw"
                )
            } catch (_: Exception) {
            }
            previous?.uncaughtException(t, e)
        }
    }
}
