# GPMix (dibangun ulang dari assets)

Aplikasi mixer Android: UI web (folder `app/src/main/assets/mixer`), browser bawaan dengan pemblokir iklan,
dan lapisan native Kotlin yang ditulis baru karena kode aslinya hilang.

## Build lewat GitHub (tanpa Android Studio)
1. Buat repo baru di GitHub, unggah seluruh isi folder ini (termasuk `.github/`).
2. Buka tab **Actions** -> **Build Debug APK** -> **Run workflow** (juga jalan otomatis tiap push ke `main`/`master`).
3. Setelah hijau, unduh artefak **gpmix-debug-apk** (isinya `app-debug.apk`), pasang di HP.
4. Bila merah, unduh artefak **build-reports** atau salin log langkah "Build debug APK" dan kirim ke saya.

Versi: JDK 17, Gradle 8.7, AGP 8.5.2, Kotlin 1.9.24, compileSdk/targetSdk 34, minSdk 24. Tanpa NDK.

## Struktur
- `MainActivity.kt` - bilah browser, WebView browser, WebView mixer (naik di atas browser lewat tombol MIXER).
- `EngineBridge.kt` - kontrak `AndroidEngine` (112 method). JS memanggil lewat `mixer/shim.js` -> `GPNative.call(nama, argsJson)`.
- `AudioEngine.kt`, `Dsp.kt` - mesin audio: mic -> gate/kompresor/limiter -> fader/pan -> send Echo/Reverb -> master.
- `PlayerCtl.kt` - pemutar file lokal (decoder MediaCodec -> channel Player). `WavWriter.kt` - rekam WAV. `AdBlocker.kt` - filter domain EasyList/EasyPrivacy/Peter Lowe.
- `assets/` - UI mixer, skrip browser (`browser_*.js`, `youtube_*.js`), `home.html`, daftar filter.

## Status fitur
Semua fitur di bawah ini ada kodenya dan lolos pemeriksaan di komputer, tetapi belum pernah dicoba di HP.

Mixer dan audio:
- Input: Mic 1, Mic 2, Guest, Guest 2 dari perangkat input Android (mic HP, headset, USB); pilihan preset mic, jalur output Media/Game.
- Strip: Denoise spektral, Expander, EQ 6 band + HP/LP, De-Esser, Comp, Limiter; urutan insert mengikuti UI; bypass memakai crossfade.
- Plug-in: Transposer, Pitch Corrector, Distortion, Megaphone, Unyson, Tremolo, AutoPan, Hum Remover, Feedback Killer,
  Bass Booster, Multiband, Ducking (termasuk ducking Pad), Stereo Wider.
- Aux (send pre/post): Echo, Reverb, Harmonizer, Chorus, Phaser, Flanger; sinkron tempo musik.
- Analisis musik otomatis: kunci, akor, dan tempo dari Browser + Player.
- Pan mono dan stereo, solo, mute, master limiter, meter, loudness (LUFS), scope.
- Suara halaman browser dan App Capture (suara aplikasi lain, Android 10+) masuk ke channel Browser.
- Pemutar file lokal lewat mixer; 16 sample pad (maks 15 detik) dan 16 tombol kontrol di dock, kit pad bisa disimpan.
- Rekam WAV 24-bit, folder tujuan pilihan, tanya nama sebelum menyimpan.
- Tab Audio: mode buffer, antrean mic, buffer adaptif, prioritas CPU (PerformanceHint), tes latensi nyata, kalibrasi otomatis 8 kombinasi.
- Service latar belakang agar audio tidak mati saat layar padam.

Tidak ada (dan tidak mungkin tanpa komponen tambahan): USB audio langsung (butuh driver USB sendiri), kontrol dari komputer
(butuh aplikasi pendamping), SG Link dan akun/lisensi (butuh server). UI-nya sudah dihapus atau disembunyikan.
Catatan: Harmonizer mengikuti kunci/akor yang terdeteksi; di musik yang rumit hasil deteksi bisa meleset, kunci manual tersedia.

## Dihapus
Akun/lisensi/QRIS (`account.js`) dan SG Link (`sglink.js`) beserta saklarnya; semua fitur terbuka.

## Kondisi file JavaScript
File di `app/src/main/assets` berasal dari hasil decode APK lama, lalu dibersihkan:
- Sisa pengacak alur (`switch` datar, predikat palsu) dibuang.
- Pola hasil decode yang merusak perilaku diperbaiki: guard `if (void x)` yang membuat blok kode tidak pernah jalan
  (sekitar 25 tempat) dan ekspresi yang "terlipat" menjadi angka nol (bilah progres pemutar, pencarian lewat keyboard,
  sinkron lirik, saklar USB langsung dan buffer adaptif).
- Nama variabel generik (`arg0`, `list20`, `createElementFn`) diganti nama yang diturunkan dari cara pemakaiannya.
  Penamaan dilakukan otomatis, jadi sebagian nama masih umum (misalnya `value12`).
- `i18n.js` dan `manual.js` adalah tabel teks dan tidak diubah.

## Uji perilaku UI (tanpa HP)
`tools/` berisi DOM tiruan yang menjalankan seluruh UI mixer di Node dengan mesin audio palsu:

    node tools/run_ui.js app/src/main/assets/mixer /tmp/jejak.txt 600

Uji ini dipakai untuk memastikan perenaman variabel tidak mengubah perilaku (jejak 1 juta baris identik) dan
untuk menemukan error JavaScript. Perenaman: `WRITE=1 node --expose-internals tools/rename.js <file.js>`.
