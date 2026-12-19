package com.gpmix.app

import android.app.AlertDialog
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.SeekBar
import android.widget.TextView
import org.json.JSONArray
import org.json.JSONObject

/**
 * Dock di bawah browser: 16 tombol kontrol (mute, plug-in, send, kunci, semua efek) dan 16 sample pad.
 * Tap menjalankan, tekan lama membuka pilihan.
 */
class DockView(
    private val act: MainActivity,
    private val engine: AudioEngine,
    private val store: Store
) {
    val view = LinearLayout(act)

    private val grid = LinearLayout(act)
    private val buttons = ArrayList<TextView>()
    private val handler = Handler(Looper.getMainLooper())
    private var page = 0 // 0 kontrol, 1 pad
    private var expanded = false
    private var ctl = JSONArray()
    private var inserts = JSONArray()
    private lateinit var pageBtn: TextView
    private lateinit var toggleBtn: TextView
    private val padNames = arrayOfNulls<String>(16)
    private val padUris = arrayOfNulls<String>(16)
    var pendingPadSlot = -1

    private val onColor = Color.parseColor("#2E7D32")
    private val offColor = Color.parseColor("#4A4A50")
    private val mutedColor = Color.parseColor("#A02828")
    private val playColor = Color.parseColor("#C98A1B")

    private fun dp(v: Int) = (v * act.resources.displayMetrics.density).toInt()

    private fun bg(color: Int): GradientDrawable {
        val g = GradientDrawable()
        g.setColor(color)
        g.cornerRadius = dp(6).toFloat()
        return g
    }

    private val refresher = object : Runnable {
        override fun run() {
            refresh()
            if (expanded) handler.postDelayed(this, 250)
        }
    }

    init {
        view.orientation = LinearLayout.VERTICAL
        view.setBackgroundColor(Color.parseColor("#2D2D31"))
        loadControls()
        loadPadsAsync()

        val header = LinearLayout(act)
        header.orientation = LinearLayout.HORIZONTAL
        header.gravity = Gravity.CENTER_VERTICAL
        header.setPadding(dp(6), dp(4), dp(6), dp(4))

        toggleBtn = headerButton("▲ Dock") { toggle() }
        pageBtn = headerButton("PAD") { switchPage() }
        header.addView(toggleBtn)
        header.addView(pageBtn)

        val label = TextView(act)
        label.text = "Musik"
        label.setTextColor(Color.WHITE)
        label.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
        label.setPadding(dp(10), 0, dp(6), 0)
        header.addView(label)

        val seek = SeekBar(act)
        seek.max = 66 // -60 dB .. +6 dB
        seek.progress = 60
        seek.layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        seek.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(sb: SeekBar, progress: Int, fromUser: Boolean) {
                if (!fromUser) return
                val db = progress - 60
                act.runJs("window.AM&&AM.p&&AM.p('FADER|Browser',${if (db <= -60) -100 else db})")
            }
            override fun onStartTrackingTouch(sb: SeekBar) {}
            override fun onStopTrackingTouch(sb: SeekBar) {}
        })
        header.addView(seek)
        view.addView(header)

        grid.orientation = LinearLayout.VERTICAL
        grid.visibility = View.GONE
        for (row in 0 until 4) {
            val r = LinearLayout(act)
            r.orientation = LinearLayout.HORIZONTAL
            for (col in 0 until 4) {
                val idx = row * 4 + col
                val b = TextView(act)
                b.gravity = Gravity.CENTER
                b.setTextColor(Color.WHITE)
                b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                b.maxLines = 2
                b.setPadding(dp(2), 0, dp(2), 0)
                val lp = LinearLayout.LayoutParams(0, dp(42), 1f)
                lp.setMargins(dp(3), dp(3), dp(3), dp(3))
                b.layoutParams = lp
                b.setOnClickListener { onTap(idx) }
                b.setOnLongClickListener { onHold(idx); true }
                buttons.add(b)
                r.addView(b)
            }
            grid.addView(r, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        }
        view.addView(grid)
        refresh()
    }

    private fun headerButton(text: String, onClick: () -> Unit): TextView {
        val t = TextView(act)
        t.text = text
        t.setTextColor(Color.WHITE)
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
        t.gravity = Gravity.CENTER
        t.setPadding(dp(10), 0, dp(10), 0)
        t.background = bg(offColor)
        val lp = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(32))
        lp.setMargins(dp(3), 0, dp(3), 0)
        t.layoutParams = lp
        t.setOnClickListener { onClick() }
        return t
    }

    private fun toggle() {
        expanded = !expanded
        grid.visibility = if (expanded) View.VISIBLE else View.GONE
        toggleBtn.text = if (expanded) "▼ Dock" else "▲ Dock"
        handler.removeCallbacks(refresher)
        if (expanded) handler.post(refresher)
    }

    private fun switchPage() {
        page = 1 - page
        pageBtn.text = if (page == 0) "PAD" else "KONTROL"
        refresh()
    }

    fun setInserts(json: String) {
        inserts = try { JSONArray(json) } catch (e: Exception) { JSONArray() }
    }

    fun stop() { handler.removeCallbacks(refresher) }

    // ---------------------------------------------------------------- kontrol

    private fun defaultControls(): JSONArray {
        val a = JSONArray()
        fun mute(ch: String) = JSONObject().put("t", "mute").put("c", ch).put("l", ch)
        a.put(mute("Mic 1")).put(mute("Mic 2")).put(mute("Browser")).put(mute("Player"))
        a.put(JSONObject().put("t", "fx").put("l", "Semua efek"))
        a.put(JSONObject().put("t", "key").put("v", -1).put("c", "Mic 1").put("l", "Kunci −1"))
        a.put(JSONObject().put("t", "key").put("v", 0).put("c", "Mic 1").put("l", "Kunci 0"))
        a.put(JSONObject().put("t", "key").put("v", 1).put("c", "Mic 1").put("l", "Kunci +1"))
        while (a.length() < 16) a.put(JSONObject())
        return a
    }

    private fun loadControls() {
        ctl = try { JSONArray(store.prefs.getString("dock_ctl", null) ?: "") } catch (e: Exception) { defaultControls() }
        if (ctl.length() < 16) ctl = defaultControls()
    }

    private fun saveControls() { store.prefs.edit().putString("dock_ctl", ctl.toString()).apply() }

    private fun chIndex(name: String): Int = AudioEngine.NAMES.indexOf(name)

    private fun q(s: String) = JSONObject.quote(s)

    private fun onTap(i: Int) {
        if (page == 1) {
            if (engine.pads.sample(i) == null) onHold(i) else engine.pads.trigger(i)
            refresh()
            return
        }
        val o = ctl.optJSONObject(i) ?: return
        when (o.optString("t")) {
            "mute" -> act.runJs("(function(){var k='MUTE|'+${q(o.optString("c"))};AM.p(k,AM.g(k,0)?0:1);})()")
            "insert" -> act.runJs("window.AM&&AM.dockInsert&&AM.dockInsert(${q(o.optString("u"))})")
            "smute" -> act.runJs("(function(){var k=${q("SMUTE|" + o.optString("c"))};AM.p(k,AM.g(k,0)?0:1);})()")
            "fx" -> act.runJs(
                "(function(){var n=['Echo','Reverb','Harm','Chorus','Phaser','Flanger'];var on=!AM.g('MUTE|Echo',0);" +
                    "n.forEach(function(x){AM.p('MUTE|'+x,on?1:0);});})()"
            )
            "key" -> {
                val ch = o.optString("c", "Mic 1")
                val v = o.optInt("v", 0)
                act.runJs(
                    "(function(){var k='Transposer@'+${q(ch)}+'|Transpose';var cur=+(AM.ST[k]||0);" +
                        "var nv=${if (v == 0) "0" else "cur+($v)"};nv=Math.max(-12,Math.min(12,nv));" +
                        "AM.dockKeySet(${q(ch)},nv,true);})()"
                )
            }
        }
        handler.postDelayed({ refresh() }, 120)
    }

    private fun onHold(i: Int) {
        if (page == 1) { padMenu(i); return }
        val options = ArrayList<String>()
        val actions = ArrayList<() -> Unit>()
        fun add(label: String, f: () -> Unit) { options.add(label); actions.add(f) }
        add("Kosongkan") { ctl.put(i, JSONObject()); saveControls(); refresh() }
        for (ch in arrayOf("Mic 1", "Mic 2", "Guest", "Guest 2", "Browser", "Player", "Pad", "Master")) {
            add("Mute $ch") { ctl.put(i, JSONObject().put("t", "mute").put("c", ch).put("l", ch)); saveControls(); refresh() }
        }
        for (k in 0 until inserts.length()) {
            val e = inserts.optJSONArray(k) ?: continue
            val label = e.optString(0)
            add("Plug-in: $label") {
                ctl.put(i, JSONObject().put("t", "insert").put("k", e.optString(1)).put("u", e.optString(2)).put("l", label))
                saveControls(); refresh()
            }
        }
        for (ch in arrayOf("Mic 1", "Mic 2")) for (bus in PluginNames.AUX) {
            add("Send $ch → $bus") {
                ctl.put(i, JSONObject().put("t", "smute").put("c", "$ch|$bus").put("l", "$ch\n→ $bus"))
                saveControls(); refresh()
            }
        }
        add("Kunci −1") { ctl.put(i, JSONObject().put("t", "key").put("v", -1).put("c", "Mic 1").put("l", "Kunci −1")); saveControls(); refresh() }
        add("Kunci +1") { ctl.put(i, JSONObject().put("t", "key").put("v", 1).put("c", "Mic 1").put("l", "Kunci +1")); saveControls(); refresh() }
        add("Kunci reset") { ctl.put(i, JSONObject().put("t", "key").put("v", 0).put("c", "Mic 1").put("l", "Kunci 0")); saveControls(); refresh() }
        add("Semua efek") { ctl.put(i, JSONObject().put("t", "fx").put("l", "Semua efek")); saveControls(); refresh() }
        AlertDialog.Builder(act).setTitle("Tombol ${i + 1}")
            .setItems(options.toTypedArray()) { _, which -> actions[which]() }
            .setNegativeButton("Batal", null).show()
    }

    // ---------------------------------------------------------------- pad

    private fun loadPadsAsync() {
        val raw = store.prefs.getString("pad_current", null) ?: return
        Thread {
            try {
                val a = JSONArray(raw)
                for (i in 0 until min16(a.length())) {
                    val o = a.optJSONObject(i) ?: continue
                    val uri = o.optString("u")
                    if (uri.isNotEmpty()) decodeInto(i, Uri.parse(uri), o.optString("n"))
                }
            } catch (_: Exception) {}
        }.start()
    }

    private fun min16(n: Int) = if (n > 16) 16 else n

    private fun decodeInto(slot: Int, uri: Uri, name: String): Boolean {
        val pcm = PadEngine.decode(act, uri, engine.sampleRate, 15.0) ?: return false
        engine.pads.setSample(slot, PadEngine.Sample(pcm[0], pcm[1], name))
        padNames[slot] = name
        padUris[slot] = uri.toString()
        return true
    }

    /** Dipanggil Activity setelah pengguna memilih file untuk pad. */
    fun onPadPicked(uri: Uri) {
        val slot = pendingPadSlot
        pendingPadSlot = -1
        if (slot !in 0..15) return
        Thread {
            var name = uri.lastPathSegment ?: "pad"
            try {
                act.contentResolver.query(uri, arrayOf(android.provider.OpenableColumns.DISPLAY_NAME), null, null, null)?.use {
                    if (it.moveToFirst()) name = it.getString(0)
                }
            } catch (_: Exception) {}
            if (decodeInto(slot, uri, name)) {
                savePads()
                handler.post { refresh() }
            } else act.toast("Gagal membaca file untuk pad (maksimal 15 detik)")
        }.start()
    }

    private fun savePads() {
        val a = JSONArray()
        for (i in 0 until 16) {
            val o = JSONObject()
            if (padUris[i] != null) o.put("u", padUris[i]).put("n", padNames[i] ?: "")
            a.put(o)
        }
        store.prefs.edit().putString("pad_current", a.toString()).apply()
    }

    private fun padMenu(slot: Int) {
        val items = arrayOf("Pilih file…", "Hapus pad ini", "Hentikan semua pad", "Simpan kit…", "Muat kit…")
        AlertDialog.Builder(act).setTitle("Pad ${slot + 1}")
            .setItems(items) { _, which ->
                when (which) {
                    0 -> { pendingPadSlot = slot; act.pickPadFile() }
                    1 -> { engine.pads.setSample(slot, null); padNames[slot] = null; padUris[slot] = null; savePads(); refresh() }
                    2 -> { engine.pads.stopAll(); refresh() }
                    3 -> saveKit()
                    4 -> loadKit()
                }
            }.setNegativeButton("Batal", null).show()
    }

    private fun saveKit() {
        val input = EditText(act)
        input.hint = "Nama kit"
        AlertDialog.Builder(act).setTitle("Simpan kit pad").setView(input)
            .setPositiveButton("Simpan") { _, _ ->
                val name = input.text.toString().trim()
                if (name.isEmpty()) return@setPositiveButton
                val kits = try { JSONObject(store.prefs.getString("pad_kits", null) ?: "{}") } catch (e: Exception) { JSONObject() }
                val a = JSONArray()
                for (i in 0 until 16) {
                    val o = JSONObject()
                    if (padUris[i] != null) o.put("u", padUris[i]).put("n", padNames[i] ?: "")
                    a.put(o)
                }
                kits.put(name, a)
                store.prefs.edit().putString("pad_kits", kits.toString()).apply()
                act.toast("Kit \"$name\" tersimpan")
            }.setNegativeButton("Batal", null).show()
    }

    private fun loadKit() {
        val kits = try { JSONObject(store.prefs.getString("pad_kits", null) ?: "{}") } catch (e: Exception) { JSONObject() }
        val names = ArrayList<String>()
        val iter = kits.keys()
        while (iter.hasNext()) names.add(iter.next())
        if (names.isEmpty()) { act.toast("Belum ada kit tersimpan"); return }
        AlertDialog.Builder(act).setTitle("Muat kit pad")
            .setItems(names.toTypedArray()) { _, which ->
                val a = kits.optJSONArray(names[which]) ?: return@setItems
                engine.pads.stopAll()
                Thread {
                    for (i in 0 until 16) {
                        val o = a.optJSONObject(i)
                        val u = o?.optString("u") ?: ""
                        if (u.isEmpty()) { engine.pads.setSample(i, null); padNames[i] = null; padUris[i] = null }
                        else decodeInto(i, Uri.parse(u), o?.optString("n") ?: "")
                    }
                    savePads()
                    handler.post { refresh() }
                }.start()
            }.setNegativeButton("Batal", null).show()
    }

    // ---------------------------------------------------------------- tampilan

    fun refresh() {
        for (i in 0 until 16) {
            val b = buttons[i]
            if (page == 1) {
                val name = padNames[i]
                b.text = if (name == null) "Pad ${i + 1}\n+" else name.substringBeforeLast('.')
                b.background = bg(if (engine.pads.isPlaying(i)) playColor else if (name == null) Color.parseColor("#38383C") else offColor)
            } else {
                val o = ctl.optJSONObject(i) ?: JSONObject()
                val t = o.optString("t")
                b.text = if (t.isEmpty()) "–" else o.optString("l")
                var color = offColor
                when (t) {
                    "mute" -> { val ch = chIndex(o.optString("c")); color = if (engine.isMuted(ch)) mutedColor else onColor }
                    "insert" -> color = if (engine.isInsertOn(o.optString("k"))) onColor else offColor
                    "smute" -> {
                        val parts = o.optString("c").split("|")
                        val src = chIndex(parts[0])
                        val bus = if (parts.size > 1) PluginNames.AUX.indexOf(parts[1]) else -1
                        color = if (engine.isSendMuted(src, bus)) mutedColor else onColor
                    }
                    "fx" -> {
                        var all = true
                        for (ch in AudioEngine.BUS_CH) if (!engine.isMuted(ch)) all = false
                        color = if (all) mutedColor else onColor
                    }
                    "" -> color = Color.parseColor("#38383C")
                }
                b.background = bg(color)
            }
        }
    }
}
