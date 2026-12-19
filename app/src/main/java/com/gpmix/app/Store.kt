package com.gpmix.app

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

/** Penyimpanan sederhana: setelan kecil di SharedPreferences, preset dan scene sebagai file. */
class Store(private val ctx: Context) {
    val prefs: SharedPreferences = ctx.getSharedPreferences("gpmix", Context.MODE_PRIVATE)

    private val presetRoot: File get() = File(ctx.filesDir, "presets").apply { mkdirs() }

    private fun safe(s: String) = s.replace(Regex("[\\\\/:*?\"<>|]"), "_").ifBlank { "_" }

    fun presetPath(): String = presetRoot.absolutePath

    fun presetList(base: String): String {
        val dir = File(presetRoot, safe(base))
        val names = dir.listFiles { f -> f.isFile && f.name.endsWith(".json") }
            ?.map { it.name.removeSuffix(".json") }
            ?.sortedBy { it.lowercase() }
            ?: emptyList()
        return JSONArray(names).toString()
    }

    fun presetGet(base: String, name: String): String {
        val f = File(File(presetRoot, safe(base)), safe(name) + ".json")
        return if (f.exists()) f.readText() else "null"
    }

    fun presetPut(base: String, name: String, json: String): Boolean = try {
        val dir = File(presetRoot, safe(base)).apply { mkdirs() }
        File(dir, safe(name) + ".json").writeText(json)
        true
    } catch (e: Exception) {
        false
    }

    fun presetDelete(base: String, name: String): Boolean =
        File(File(presetRoot, safe(base)), safe(name) + ".json").delete()

    // ---- Bookmark halaman beranda ----
    fun bookmarks(): JSONArray {
        val raw = prefs.getString("bookmarks", null)
        if (raw != null) {
            try {
                return JSONArray(raw)
            } catch (_: Exception) {
            }
        }
        val seed = JSONArray()
        seed.put(JSONObject().put("t", "YouTube").put("u", "https://m.youtube.com/").put("g", "▶"))
        seed.put(JSONObject().put("t", "Google").put("u", "https://www.google.com/").put("g", "G"))
        seed.put(JSONObject().put("t", "Wikipedia").put("u", "https://id.wikipedia.org/").put("g", "W"))
        saveBookmarks(seed)
        return seed
    }

    fun saveBookmarks(a: JSONArray) {
        prefs.edit().putString("bookmarks", a.toString()).apply()
    }
}
