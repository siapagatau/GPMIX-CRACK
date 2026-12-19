package com.gpmix.app

import android.net.Uri

/** Hal-hal yang hanya bisa dilakukan Activity. */
interface Host {
    fun toast(msg: String)
    fun closeMixer()
    fun runJs(code: String)
    fun pickAudio()
    fun pickAudioFolder()
    fun pickText(kind: String) // "lyrics" atau "scene"
    fun shareFile(path: String, mime: String, title: String)
    fun openFile(path: String, mime: String)
    fun dockInserts(json: String)
    fun pickRecFolder()
    fun finishRecording(path: String, ask: Boolean)
    fun setAppCapture(on: Boolean)
}
