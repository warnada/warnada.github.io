# Warnada

Pemutar musik berbasis PWA dengan **lirik tersinkron**, bisa dipasang di HP dan **diputar offline**. Tampilan **"Langit Wada"**: suasana lagu adalah cuaca, dan waktu lagu adalah perjalanan matahari di busur langit. Latar krem hangat (atau ungu malam), huruf bulat (Fredoka + Nunito), dan maskot Wada, kucing berkuping headphone.

## Fitur

- **Pemutar audio** dengan lirik tersinkron (format LRC, pencarian baris biner, ketuk baris untuk lompat), antrean, acak, ulangi, dan kontrol layar kunci lewat Media Session API.
- **Offline**: service worker (Workbox) menyimpan app shell; tombol *Unduh* menyimpan audio + lirik ke Cache Storage. Seek tetap jalan offline berkat dukungan Range request. *Mode offline* hanya memutar lagu yang sudah diunduh.
- **Bekal** (halaman Unduhan): pilih 30 menit, 1 jam, atau 2 jam, lalu Wada mengunduh lagu dari langit yang sering didengar (riwayat dan favorit) dan melengkapinya dari langit lain. Lagu yang gagal diganti lagu lain; bila dibatalkan, internet putus, atau penyimpanan penuh, lagu yang sudah masuk tetap tersimpan. YouTube tidak ikut.
- **Jejak langit** (halaman Pustaka): setiap hari mendengarkan minimal semenit menjadi satu langit di kalender, sesuai langit yang paling lama didengar. Hari yang isinya hanya YouTube ditandai Wada. Bulannya bisa dibagikan sebagai gambar. Disimpan di perangkat (`warnada:trail`) tanpa judul lagu.
- **Bisa dipasang**: web app manifest, ikon maskable, shortcut, banner pasang (Android/desktop) dan petunjuk iOS.
- **Update aman**: versi baru menunggu persetujuan lewat toast "Muat ulang".
- **Cari** (menggantikan Jelajah): satu halaman untuk mencari dan menjelajah. Cari berdasarkan judul, artis, album, genre, atau **potongan lirik** (kata yang cocok disorot); pilih genre lewat chip atau ubin tanpa mengetik, lalu "Putar semua". Menyimpan pencarian terakhir, dan keadaannya ada di URL (`/cari?q=hujan&genre=jazz`) sehingga tombol Back dan tautan bekerja. Tautan lama `/jelajah` dialihkan ke sini.
- **YouTube** (sumber bawaan halaman Cari, `/cari`; Warnada di `/cari?sumber=warnada`): satu kolom untuk mencari lagu atau menempel link video, dan daftar "Lagi ramai di Indonesia" yang baru dimuat saat dibuka. Kolomnya tampil sebelum YouTube disetujui; izin baru diminta saat kata atau link dikirim. Hasil pencarian Warnada punya tombol "Cari di YouTube" yang membawa katanya (hanya saat online), dan Back kembali ke hasil Warnada. Diputar lewat pemutar resmi YouTube. Bisa masuk antrean dan disukai, hanya online, dan video selalu terlihat: di pemutar Wada memegang videonya, dan matahari di busur menunjukkan waktu lagu serta bisa digeser (dijeda saat tertutup lembar atau tab disembunyikan). Lihat bagian Integrasi YouTube.
- **Melanjutkan**: riwayat putar, antrean, dan lagu terakhir (beserta posisinya) dipulihkan saat aplikasi dibuka, dalam keadaan jeda.
- **Pintasan keyboard**: Spasi putar/jeda, ←/→ ±5 detik, N/P berikutnya/sebelumnya, Esc menutup pemutar.
- **Offline yang jelas**: banner saat offline, dan lagu yang belum diunduh diberi keterangan "Belum diunduh".
- **Langit Wada**: tiap genre punya cuaca (Lo-fi hujan senja, Pop cerah, Rock senja membara, Jazz remang ungu, EDM aurora, Akustik padang pagi). Sampul lagu adalah langit mini bergambar SVG, jadi ringan dan tidak perlu gambar.
- **Matahari sebagai penggeser lagu**: di pemutar, matahari (atau bulan pada aurora) bergerak di busur langit sesuai waktu putar. Geser matahari, atau fokuskan lalu tekan ←/→ (±5 dtk), Home, End, untuk melompat. Lirik tampil sebagai awan (baris aktif besar, bisa diketuk); tombol mikrofon membuka lirik penuh.
- **Animasi ringan**: hujan, kelopak, bintang, dan awan hanya memakai `transform`/`opacity` (dikerjakan compositor), dijeda saat lagu berhenti atau langit di luar layar, dan dimatikan bila pengguna memilih gerak dikurangi. Saat lagu berjalan hanya lapisan matahari yang diperbarui (~4x/detik); lapisan awan, bukit, dan partikel tidak dirender ulang.
- **Aksen halus**: enam pilihan (lilac, sage, peach, sky, rose, butter) lewat ikon palet untuk tombol dan sorotan; bila "Ikuti genre lagu" menyala, aksen mengikuti genre.
- **Wada**: maskot kucing yang bernyanyi saat lagu diputar dan tidur saat dijeda.
- **Beranda**: "Lagi ngerasa apa?" Pilih satu dari enam langit (Galau, Ceria, Semangat, Syahdu, Joget, Adem) dan Wada langsung memutar lagunya (`src/lib/mood.ts`). Langit besar mengikuti lagu terakhir, dengan tombol lanjutkan dan "Baru diputar" di bawahnya.
- **Tidur bareng Wada**: timer tidur di Beranda (15, 30, 60 menit, atau akhir lagu). Lagu mengecil selama 5 menit terakhir (akhir lagu: 30 detik), berhenti, lalu volume kembali seperti semula. Hitungannya di `src/lib/sleep.ts`, penggeraknya di `src/audio/sleep.ts`. Timer tidak disimpan saat aplikasi ditutup. iPhone dan iPad tidak mengizinkan web mengatur volume, jadi di sana lagu berhenti tanpa mengecil.
- **Kirim langit**: tombol amplop di pemutar membuat link berisi lagu, nama, dan pesan pendek; penerima membukanya sebagai surat yang dipegang Wada. Tanpa server: isinya ada setelah tanda `#`, diperiksa ulang saat dibuka (`src/lib/letter.ts`). Lagu YouTube tetap menunggu izin penerima. Layarnya di `src/components/Letter.tsx`.
- **Disukai**: ikon hati di setiap lagu; filter "Disukai" di Pustaka. Tersimpan di perangkat.
- **Playlist**: buat dari Pustaka, dari menu titik tiga di setiap lagu, atau dari antrean. Lagunya bisa diurutkan dengan diseret (atau tombol panah), dikeluarkan, diputar berurutan, atau diacak. Paling banyak 100 playlist berisi 500 lagu (`src/lib/playlists.ts`). Tersimpan di perangkat (`warnada:playlists`) sebagai id lagu saja; data lagunya disimpan bersama koleksi.
- **Antrean**: lihat, putar dari, urutkan, dan hapus item antrean (sheet di HP/tablet, tab di panel desktop). "Putar berikutnya" dan "Tambah ke antrean" ada di menu titik tiga. Antrean bisa disimpan jadi playlist, dan diingat saat aplikasi dibuka lagi (`warnada:queue`).
- **Gestur**: geser kiri/kanan pindah menu (Beranda, Cari, Pustaka, Unduhan) seperti carousel HP: keempat halaman tetap terpasang berdampingan (`TabPager`), halaman tetangga sudah tergambar saat diam, dan selama jari bergerak maupun animasi lanjutan hanya transform/opacity 2–3 panel yang berubah (compositor, tanpa render React atau layout). URL baru ditulis setelah animasi selesai, saat layar diam. Di pemutar, geser atas = lagu berikutnya, bawah = sebelumnya; geser kiri/kanan pada mini player pindah lagu. Area yang punya geser sendiri (chip, matahari, lirik penuh) dikecualikan. Blur saat geser tersedia sebagai opsi (Tampilan → Transisi blur, bawaan mati). Tutup pemutar lewat tombol atau Esc.
- **Responsif** mobile-first sampai layar lebar (container query): bottom nav (HP) → rail (tablet) → sidebar + panel lirik (laptop). Pemutar dua kolom (langit + kontrol) di tablet/laptop, dan mode landscape pendek untuk ponsel. Menghormati `prefers-reduced-motion` dan `prefers-reduced-transparency`.

## Stack

React 19 · Vite · TypeScript (strict) · React Router · Zustand · vite-plugin-pwa/Workbox · Vitest · ESLint. Font Fredoka dan Nunito di-host sendiri (Fontsource) agar jalan offline dan tanpa request ke pihak ketiga. Pemutar penuh dimuat malas.

## Menjalankan

```bash
npm ci
npm run dev        # pengembangan (service worker nonaktif)
npm run build      # produksi + 404.html untuk SPA fallback GitHub Pages
npm run preview    # uji PWA/offline di http://localhost:4173
npm test && npm run lint
```

## Integrasi Jamendo (musik nyata)

Katalog demo digabung dengan lagu Creative Commons dari [Jamendo](https://devportal.jamendo.com): populer per genre saat aplikasi dibuka, dan pencarian langsung ke Jamendo di halaman Cari.

- Atur `VITE_JAMENDO_CLIENT_ID` (lihat `.env.example`; lokal di `.env.local`). Kosong = hanya katalog demo.
- Di CI, isi **Settings → Secrets and variables → Actions → Variables**: `JAMENDO_CLIENT_ID` dan (opsional) `JAMENDO_LICENSE_POLICY`.
- `VITE_JAMENDO_LICENSE_POLICY`: `all` (bawaan; Warnada non-komersial, jadi lagu CC-NC ikut) atau `commercial` (membuang lagu NC). **Ganti ke `commercial` sebelum menambah iklan atau langganan.** Atribusi lisensi selalu ditampilkan.
- Atribusi (penyedia + lisensi CC, tertaut) tampil di layar pemutar. Lagu yang melarang unduhan tidak bisa diunduh.
- Respons Jamendo diperlakukan sebagai data tidak tepercaya (`src/lib/jamendo.ts`): entri rusak dilewati, URL audio/gambar hanya dari domain Jamendo lewat HTTPS. Domain yang sama harus tercantum di CSP (`vite.config.ts`) dan service worker (`src/sw/sw.ts`).
- Lirik lagu YouTube berasal dari [LRCLIB](https://lrclib.net) (`src/lib/lrclib.ts`), hanya diminta saat pengguna menyalakan tombol lirik di pemutar, dan hanya disimpan di memori. Dipilih versi yang judulnya cocok dengan durasi terdekat; waktunya bisa digeser per lagu.
- Suasana lagu YouTube (`src/lib/songMood.ts`) menentukan langit dan ekspresi Wada. Ditebak dari kata irama di judul, lirik yang sedang tampil, kata perasaan di judul, lalu topik musik dari YouTube. Tebakannya bisa diganti per lagu lewat menu titik tiga.
- Lirik tersinkron tidak disediakan Jamendo, jadi lagu Jamendo menampilkan "Lirik belum tersedia".
- Client ID Jamendo memang publik (ikut terkirim ke browser); jangan gunakan kredensial rahasia di sini.

## Integrasi YouTube

- Tidak ada permintaan ke YouTube sebelum pengguna setuju (`ConsentSheet`). Izin dicabut di `/privasi`, yang juga menghapus semua data YouTube di perangkat.
- Teks izin berubah berarti izin lama tidak berlaku: naikkan `version` di `src/store/settings.ts` dan atur `youtubeRenew` di `migrateSettings`, supaya YouTube berhenti sampai pengguna setuju lagi tanpa kehilangan lagu yang disukai.
- **Pencarian dan daftar populer** memakai YouTube Data API v3 (`src/lib/youtubeApi.ts`). Atur `VITE_YOUTUBE_API_KEY` (lokal di `.env.local`; di CI variable `YOUTUBE_API_KEY`). Kosong = kolomnya hanya menerima link.
- Key ini terlihat di browser, jadi batasi di Google Cloud: hanya YouTube Data API v3 dan hanya domain Warnada. Pakai key terpisah untuk localhost.
- Jatahnya **100 pencarian per hari untuk semua pengunjung**, dibuka lagi tengah malam waktu Pasifik (14.00 atau 15.00 WIB). Karena itu pencarian hanya dikirim saat pengguna menekan cari, link yang rusak ditolak tanpa mencari (`readYoutubeInput`), dan hasilnya disimpan di perangkat (`src/lib/youtubeCache.ts`): pencarian 24 jam, daftar populer 6 jam. Satu pencarian mengambil 50 lagu; menggulir sampai ujung mengambil 50 berikutnya dengan satu jatah lagi, paling banyak 200 lagu (4 jatah) per kata.
- Hasil cari tidak masuk koleksi. Lagunya baru ditambahkan saat diputar, disukai, atau masuk playlist (`adoptTrack` di `src/audio/engine.ts`, `keepTracks` di `src/components/ListSheet.tsx`).
- Judul dan kanal dari link diambil lewat oEmbed (`src/lib/youtube.ts`), tanpa key dan tanpa jatah. Data lagu disimpan paling lama 30 hari, lalu diambil ulang bila lagunya masih dipakai.
- Satu iframe (`VideoStage`) dipasang di luar router dan hanya dipindah posisinya lewat CSS; memindahnya di DOM akan memuat ulang video.
- Aturan YouTube yang membentuk tampilan: pemutar minimal 200x200 px dan tidak tertutup, gambar pemicu putar minimal 120x70 px, tanpa unduhan atau putar di latar belakang. Video dijeda saat aplikasi tidak terlihat (termasuk tertutup penuh oleh jendela lain) dan dilanjutkan saat dibuka lagi; antrean dan warna aksen menampilkan video di atas isinya supaya musik tidak berhenti.
- **Jendela mini** (`src/audio/mini.ts`, `MiniWindow`): Document Picture-in-Picture, hanya Chrome dan Edge desktop. Video dimuat ulang di `public/mini.html` karena YouTube menolak pemutar tanpa alamat asal (error 153), dan API-nya dimuat di jendela yang sama dengan pemutarnya. Chrome meminta satu klik di jendela mini sebelum videonya boleh bersuara (klik di halaman utama tidak dihitung); setelah itu lagu berikutnya jalan sendiri sampai jendelanya ditutup. Ukurannya 240x300; bila digeser sebagian keluar layar, judul dan tombol menyempit ke bagian yang masih terlihat (`src/lib/miniEdge.ts`).
- Genre lagu YouTube tidak diketahui. Nilai `pop` hanya untuk warna, jadi pakai `hasGenre()` untuk filter genre. Langitnya dipilih dari id lagu (`weatherOf()`), sama di semua layar, dan hanya hiasan, jadi tidak ikut pilihan langit di Beranda (`moodOf()`).
- Domain YouTube tercantum di CSP (`vite.config.ts`).

## Katalog & audio demo

`public/catalog.json` berisi 8 lagu demo (satu per genre). Audio **disintesis** oleh `scripts/generate-audio.mjs` dan liriknya karangan sendiri (`scripts/tracks.mjs`), sehingga bebas hak cipta. Jalankan `npm run gen:audio` untuk membuat ulang.

Untuk katalog/backend sungguhan, cukup implementasikan `CatalogSource` di `src/lib/catalog.ts` (mis. REST); UI tidak perlu berubah.

## Deploy

Workflow `.github/workflows/deploy.yml` men-deploy ke GitHub Pages dari `main`. Aktifkan sekali di **Settings → Pages → Source: GitHub Actions**.
