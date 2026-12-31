import { useEffect, useRef, useState, type ReactNode } from 'react';
import { getTime, pauseVideo, resumeVideo, toggle, usePlayer } from '@/audio/engine';
import { canMini, closeMini, toggleMini } from '@/audio/mini';
import { setYoutubeHost } from '@/audio/youtube';
import { useUi, videoCovered } from '@/store/ui';
import { thumbUrl, videoIdOf, watchUrl } from '@/lib/youtube';
import type { Track } from '@/lib/types';
import { Icon } from './Icon';

/** Lama video terus mengejar tempatnya setelah pindah: halaman pemutar masuk dengan animasi. */
const SETTLE_MS = 600;

/**
 * Satu-satunya tempat iframe YouTube. Dipasang di luar Routes dan tidak pernah dipindah di DOM (memindah iframe = memuat ulang video);
 * yang berubah hanya posisinya: menutupi VideoSlot di lembar atau halaman, atau menempel di bawah bila tidak ada slot.
 */
export function VideoStage() {
  const video = usePlayer((s) => s.video);
  const sheetSlot = useUi((s) => s.sheetSlot);
  const slot = useUi((s) => s.sheetSlot ?? s.videoSlot);
  const mini = useUi((s) => !!s.mini);
  const covered = useUi((s) => !s.mini && videoCovered(s));
  const box = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => { setYoutubeHost(host.current); return () => setYoutubeHost(null); }, []);

  useEffect(() => { // video dijeda selama tertutup lembar izin, layar tidur, atau surat
    if (!covered || !pauseVideo()) return;
    return resumeVideo;
  }, [covered]);

  useEffect(() => {
    const el = box.current;
    if (!el || !slot) return;
    const follow = () => {
      const r = slot.getBoundingClientRect();
      el.style.left = `${r.left}px`; el.style.top = `${r.top}px`; el.style.width = `${r.width}px`; el.style.height = `${r.height}px`;
    };
    let raf = 0;
    const settle = () => {
      cancelAnimationFrame(raf);
      const until = performance.now() + SETTLE_MS;
      const loop = () => { follow(); if (performance.now() < until) raf = requestAnimationFrame(loop); };
      loop();
    };
    settle();
    const ro = new ResizeObserver(settle);
    ro.observe(slot); ro.observe(document.documentElement);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); el.removeAttribute('style'); };
  }, [slot]);

  // menempel di bawah hanya selama diputar; saat dijeda daftar lagu kembali lega dan mini player tetap ada
  const mode = video === 'off' || mini ? 'off' : sheetSlot ? 'sheet' : slot ? 'slot' : video === 'playing' || video === 'loading' ? 'dock' : 'off';
  return <div ref={box} className={`vstage vstage--${mode}`}><div ref={host} className="vstage__host" /></div>;
}

/** Daftarkan elemen sebagai tempat video selama ia punya ukuran. */
function useSlot(key: 'videoSlot' | 'sheetSlot') {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const release = () => { if (useUi.getState()[key] === el) useUi.setState({ [key]: null }); };
    // panel kanan disembunyikan lewat CSS di layar sempit: slot tanpa ukuran tidak dipakai
    const update = () => { if (el.offsetWidth > 0) useUi.setState({ [key]: el }); else release(); };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => { ro.disconnect(); release(); };
  }, [key]);
  return ref;
}

/** Lembar yang terbuka perlu menampilkan video: sejak video berputar, dan tetap begitu saat dijeda supaya isi lembar tidak melompat. */
export function useSheetVideo(): boolean {
  const video = usePlayer((s) => s.video);
  const [shown, setShown] = useState(false);
  const mini = useUi((s) => !!s.mini);
  const next = video !== 'off' && !mini && (shown || video === 'playing' || video === 'loading');
  if (next !== shown) setShown(next);
  return next;
}

/** Tempat video di atas isi lembar, supaya musik tidak berhenti selama lembar terbuka. */
export const SheetVideo = () => <div ref={useSlot('sheetSlot')} className="vslot" />;

/** Gambar video sekaligus tombol putar, selama pemutarnya belum dimuat. */
export function VideoPoster({ track }: { track: Track }) {
  const videoId = videoIdOf(track.id);
  if (!videoId) return null;
  return (
    <button type="button" className="vslot__poster" aria-label={`Putar video ${track.title}`} onClick={toggle}>
      <img src={thumbUrl(videoId)} alt="" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.hidden = true; }} />
      <span className="vslot__play" aria-hidden="true"><Icon name="play" /></span>
    </button>
  );
}

/** Tempat video di sebuah halaman. Sebelum video dimuat berisi gambar video untuk mulai memutar. */
export function VideoSlot({ track }: { track: Track }) {
  const ref = useSlot('videoSlot');
  const off = usePlayer((s) => s.video === 'off');
  const mini = useUi((s) => !!s.mini);
  return (
    <div ref={ref} className="vslot">
      {mini
        ? <div className="vslot__mini"><Icon name="mini" /><span>Video tampil di jendela mini</span><button type="button" className="wd-btn wd-btn--accent" onClick={closeMini}>Kembalikan ke sini</button></div>
        : off && <VideoPoster track={track} />}
    </div>
  );
}

/** Ikon resmi YouTube ukuran kecil. Warna dan bentuknya tidak boleh diubah. */
export const YoutubeMark = () => <img className="ytmark" src={`${import.meta.env.BASE_URL}icons/youtube.svg`} alt="" width={20} height={20} />;

/** Tautan ke videonya di YouTube, mulai dari detik yang sedang diputar. */
export function YoutubeLink({ track, className, children }: { track: Track; className?: string; children: ReactNode }) {
  const videoId = videoIdOf(track.id);
  if (!videoId) return null;
  // detik terakhir baru diketahui saat link disentuh
  const keepTime = (e: React.SyntheticEvent<HTMLAnchorElement>) => { e.currentTarget.href = watchUrl(videoId, getTime()); };
  return <a href={watchUrl(videoId)} className={className} aria-label="Buka di YouTube" onPointerDown={keepTime} onClick={keepTime} target="_blank" rel="noopener noreferrer">{children}</a>;
}

/** Sumber video: wajib tampil di dekat pemutar. */
export function YoutubeSource({ track }: { track: Track }) {
  const mini = useUi((s) => !!s.mini);
  if (!videoIdOf(track.id)) return null;
  return <p className="ytsource caption"><YoutubeMark /><span><YoutubeLink track={track}>Buka di YouTube</YoutubeLink></span>{canMini && <button type="button" className="ytsource__mini" aria-label="Jendela mini" title="Jendela mini" aria-pressed={mini} onClick={toggleMini}><Icon name="mini" /><span>Jendela mini</span></button>}</p>;
}
