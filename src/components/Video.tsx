import { useEffect, useRef } from 'react';
import { pauseVideo, resumeVideo, toggle, usePlayer } from '@/audio/engine';
import { setYoutubeHost } from '@/audio/youtube';
import { sheetOpen, useUi } from '@/store/ui';
import { thumbUrl, videoIdOf, watchUrl } from '@/lib/youtube';
import type { Track } from '@/lib/types';
import { Icon } from './Icon';

/** Lama video terus mengejar tempatnya setelah pindah: halaman pemutar masuk dengan animasi. */
const SETTLE_MS = 600;

/**
 * Satu-satunya tempat iframe YouTube. Dipasang di luar Routes dan tidak pernah dipindah di DOM (memindah iframe = memuat ulang video);
 * yang berubah hanya posisinya: menutupi VideoSlot di halaman, atau menempel di bawah bila halaman tidak punya slot.
 */
export function VideoStage() {
  const video = usePlayer((s) => s.video);
  const slot = useUi((s) => s.videoSlot);
  const covered = useUi(sheetOpen);
  const box = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => { setYoutubeHost(host.current); return () => setYoutubeHost(null); }, []);

  useEffect(() => { // lembar menutupi video, jadi video dijeda selama lembar terbuka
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
  const mode = video === 'off' ? 'off' : slot ? 'slot' : video === 'playing' || video === 'loading' ? 'dock' : 'off';
  return <div ref={box} className={`vstage vstage--${mode}`}><div ref={host} className="vstage__host" /></div>;
}

/** Tempat video di sebuah halaman. Sebelum video dimuat berisi gambar video untuk mulai memutar. */
export function VideoSlot({ track }: { track: Track }) {
  const ref = useRef<HTMLDivElement>(null);
  const off = usePlayer((s) => s.video === 'off');
  const videoId = videoIdOf(track.id);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const release = () => { if (useUi.getState().videoSlot === el) useUi.setState({ videoSlot: null }); };
    // panel kanan disembunyikan lewat CSS di layar sempit: slot tanpa ukuran tidak dipakai
    const update = () => { if (el.offsetWidth > 0) useUi.setState({ videoSlot: el }); else release(); };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => { ro.disconnect(); release(); };
  }, []);
  return (
    <div ref={ref} className="vslot">
      {off && videoId && (
        <button type="button" className="vslot__poster" aria-label={`Putar video ${track.title}`} onClick={toggle}>
          <img src={thumbUrl(videoId)} alt="" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.hidden = true; }} />
          <span className="vslot__play" aria-hidden="true"><Icon name="play" /></span>
        </button>
      )}
    </div>
  );
}

/** Ikon resmi YouTube ukuran kecil. Warna dan bentuknya tidak boleh diubah. */
export const YoutubeMark = () => <img className="ytmark" src={`${import.meta.env.BASE_URL}icons/youtube.svg`} alt="" width={20} height={20} />;

/** Sumber video: wajib tampil di dekat pemutar. */
export function YoutubeSource({ track }: { track: Track }) {
  const videoId = videoIdOf(track.id);
  if (!videoId) return null;
  return <p className="ytsource caption"><YoutubeMark /><span><a href={watchUrl(videoId)} target="_blank" rel="noopener noreferrer">Buka di YouTube</a> · hanya online</span></p>;
}
