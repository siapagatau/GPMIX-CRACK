package com.gpmix.app

import android.content.Context
import android.webkit.WebResourceResponse
import java.io.ByteArrayInputStream

/**
 * Pemblokir iklan berbasis domain. Membaca aturan "||domain^" dari EasyList, EasyPrivacy dan daftar Peter Lowe.
 * Aturan yang butuh pencocokan pola URL tidak dipakai di sini; skrip YouTube menangani sisanya.
 */
class AdBlocker(private val ctx: Context) {

    @Volatile private var domains: HashSet<String> = HashSet()
    @Volatile var ready = false
        private set
    val count: Int get() = domains.size

    fun loadAsync() {
        Thread({
            val set = HashSet<String>(120000)
            for (f in arrayOf("easylist.txt", "easyprivacy.txt", "peterlowe.txt")) {
                try {
                    ctx.assets.open("adblock/$f").bufferedReader().useLines { lines ->
                        for (raw in lines) parse(raw.trim(), set)
                    }
                } catch (_: Exception) {}
            }
            domains = set
            ready = true
        }, "gpmix-adblock").start()
    }

    private fun parse(line: String, out: HashSet<String>) {
        if (line.isEmpty() || line[0] == '!' || line[0] == '[' || line[0] == '#') return
        if (line.startsWith("@@") || line.contains("##") || line.contains("#@#") || line.contains("#?#")) return
        if (line.startsWith("||")) {
            var rule = line.substring(2)
            val dollar = rule.indexOf('$')
            if (dollar >= 0) {
                val opts = rule.substring(dollar + 1)
                // hanya opsi yang tidak mempersempit jenis permintaan
                if (opts != "third-party" && opts != "3p") return
                rule = rule.substring(0, dollar)
            }
            if (!rule.endsWith("^")) return
            val d = rule.dropLast(1)
            if (d.isEmpty() || d.contains('/') || d.contains('*') || d.contains('^') || d.contains(':') || !d.contains('.')) return
            out.add(d.lowercase())
        } else if (line.startsWith("127.0.0.1 ") || line.startsWith("0.0.0.0 ")) {
            val d = line.substringAfter(' ').trim().lowercase()
            if (d.contains('.') && !d.contains(' ')) out.add(d)
        }
    }

    fun isBlockedHost(host: String?): Boolean {
        if (host == null || !ready) return false
        var h = host.lowercase()
        val set = domains
        while (true) {
            if (set.contains(h)) return true
            val dot = h.indexOf('.')
            if (dot < 0) return false
            h = h.substring(dot + 1)
            if (!h.contains('.')) return false
        }
    }

    fun emptyResponse(): WebResourceResponse =
        WebResourceResponse("text/plain", "utf-8", 204, "No Content", emptyMap(), ByteArrayInputStream(ByteArray(0)))
}
