import { useState } from 'react';
import { dropYoutube } from '@/audio/engine';
import { ISSUES_URL } from '@/config';
import { GOOGLE_PRIVACY_URL, YOUTUBE_TERMS_URL } from '@/lib/youtube';
import { useLibrary } from '@/store/library';
import { useSettings } from '@/store/settings';
import { toast, useUi } from '@/store/ui';

const Out = ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;

/** Urutan penting: izin dicabut dulu (menghentikan pengambilan data yang berjalan), pemutar dilepas, baru datanya dihapus. */
function disableYoutube() {
  useSettings.getState().set({ youtube: false, youtubeRenew: false });
  dropYoutube();
  useLibrary.getState().forgetYoutube();
  toast('YouTube dinonaktifkan dan datanya dihapus.');
}

function YoutubeConsent() {
  const allowed = useSettings((s) => s.youtube);
  const [confirming, setConfirming] = useState(false);
  const renew = useSettings((s) => s.youtubeRenew);
  if (!allowed && !renew) return <p><strong>Status: YouTube tidak aktif.</strong> Warnada tidak menghubungi YouTube.</p>;
  if (!confirming && !allowed) return <>
    <p><strong>Status: menunggu persetujuan baru.</strong> Warnada tidak menghubungi YouTube sampai kamu menyetujui kebijakan yang diperbarui. Lagu yang kamu sukai, playlist, dan riwayatmu tetap tersimpan.</p>
    <div className="btn-row">
      <button type="button" className="wd-btn wd-btn--accent" onClick={() => useUi.setState({ youtubeSheet: true })}>Baca dan setujui</button>
      <button type="button" className="wd-btn wd-btn--ghost" onClick={() => setConfirming(true)}>Hapus data YouTube</button>
    </div>
  </>;
  if (!confirming) return (
    <div className="btn-row"><button type="button" className="wd-btn wd-btn--ghost" onClick={() => setConfirming(true)}>Nonaktifkan YouTube</button></div>
  );
  return (
    <div className="privacy__confirm" role="group" aria-label={allowed ? 'Konfirmasi nonaktifkan YouTube' : 'Konfirmasi hapus data YouTube'}>
      <p>Semua lagu YouTube dihapus dari Disukai, playlist, riwayat, dan antrean di perangkat ini.</p>
      <div className="btn-row">
        <button type="button" className="wd-btn wd-btn--solid" onClick={() => { setConfirming(false); disableYoutube(); }}>{allowed ? 'Ya, nonaktifkan' : 'Ya, hapus'}</button>
        <button type="button" className="wd-btn wd-btn--ghost" onClick={() => setConfirming(false)}>Batal</button>
      </div>
    </div>
  );
}

export function Privacy() {
  return (
    <article className="page privacy">
      <header><h1>Kebijakan Privasi</h1><p className="caption">Berlaku sejak 26 Desember 2026</p></header>
      <p>Warnada tidak punya akun, server sendiri, iklan, atau alat pelacak. Pengelola Warnada tidak menerima data tentang lagu yang kamu putar.</p>

      <section><h2>Yang disimpan di perangkatmu</h2>
        <ul>
          <li>Pengaturan tampilan dan persetujuan YouTube.</li>
          <li>Lagu yang kamu sukai, playlist beserta namanya, antrean terakhir, riwayat putar, pencarian terakhir, dan posisi lagu terakhir.</li>
          <li>Jejak langit: tanggal dan lama mendengarkan per langit, tanpa judul lagu. Gambarnya hanya keluar dari perangkat bila kamu membagikannya.</li>
          <li>Judul dan nama artis dari lagu tersebut, serta lagu yang kamu unduh.</li>
          <li>Bila YouTube aktif: kata yang kamu cari di YouTube beserta hasilnya (24 jam) dan daftar musik populer (6 jam).</li>
          <li>Pilihan lirik menyala atau mati dan geseran waktu lirik per lagu. Liriknya sendiri tidak disimpan.</li>
          <li>Suasana yang kamu pilih sendiri untuk lagu YouTube.</li>
        </ul>
        <p>Nama dan pesan di Kirim langit tidak disimpan Warnada. Isinya ada di dalam link, jadi siapa pun yang memegang link itu bisa membacanya.</p>
        <p>Semua ini hanya ada di peramban kamu. Menghapus data situs di peramban akan menghapus semuanya.</p></section>

      <section><h2>Layanan yang dihubungi</h2>
        <ul>
          <li><strong>GitHub Pages</strong> menayangkan aplikasi ini. Lihat <Out href="https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement">Privasi GitHub</Out>.</li>
          <li><strong>Jamendo</strong> menyediakan lagu, gambar, dan hasil pencarian. Kata yang kamu cari di mode Warnada dikirim ke sana. Lihat <Out href="https://www.jamendo.com/legal/privacy">Privasi Jamendo</Out>.</li>
          <li><strong>YouTube</strong> hanya dihubungi setelah kamu mengaktifkannya.</li>
          <li><strong>LRCLIB</strong> menyediakan lirik lagu YouTube dan hanya dihubungi selama lirik di pemutar dinyalakan. Judul video dan nama kanal lagu yang diputar dikirim ke sana. Lihat <Out href="https://lrclib.net">situs LRCLIB</Out>.</li>
        </ul>
        <p>Seperti situs lain, layanan itu menerima alamat IP dan jenis perambanmu.</p></section>

      <section><h2>YouTube</h2>
        <p>Warnada memakai Layanan API YouTube. Dengan mengaktifkannya, kamu juga menyetujui <Out href={YOUTUBE_TERMS_URL}>Ketentuan Layanan YouTube</Out>. Google mengolah datanya sesuai <Out href={GOOGLE_PRIVACY_URL}>Kebijakan Privasi Google</Out>.</p>
        <ul>
          <li>Kata yang kamu cari di mode YouTube dikirim ke YouTube saat kamu menekan cari, bukan saat mengetik.</li>
          <li>Hasil pencarian dan katanya disimpan di perangkatmu paling lama 24 jam, daftar musik populer 6 jam, supaya YouTube tidak ditanya berulang. Yang lewat masanya dihapus saat Warnada dibuka lagi.</li>
          <li>Link yang kamu tempel dikirim ke YouTube untuk mengambil judul dan nama kanal.</li>
          <li>Gambar dan video dimuat langsung dari YouTube. Pemutarnya bisa menampilkan iklan, membaca data perangkat, dan menyimpan cookie atau data serupa di peramban kamu.</li>
          <li>Judul dan nama kanal disimpan di perangkatmu paling lama 30 hari, lalu diambil ulang bila lagunya masih kamu sukai, ada di playlist, atau ada di riwayat.</li>
        </ul>
        <YoutubeConsent /></section>

      <section><h2>Kontak</h2>
        <p>Pertanyaan soal privasi bisa dikirim lewat <Out href={ISSUES_URL}>halaman Issues Warnada di GitHub</Out>. Halaman itu terbuka untuk umum, jadi jangan tulis data pribadi.</p></section>
    </article>
  );
}
